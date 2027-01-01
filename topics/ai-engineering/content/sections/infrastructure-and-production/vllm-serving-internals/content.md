---
schema: 1
id: vllm-serving-internals
legacyId: phase-17-infrastructure-and-production/04-vllm-serving-internals
title: Bên trong engine phục vụ — PagedAttention, continuous batching và chunked
  prefill
order: 4
numLabel: "04"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng continuous batching)
prereq: Phase 17 · 01 (Phục vụ mô hình), Phase 11 (Kỹ thuật LLM ).
summary: Thông lượng của engine hiện đại dựa trên ba kỹ thuật phối hợp.
  PagedAttention là cách cấp KV mặc định. Continuous batching đưa yêu cầu mới
  vào batch giữa các vòng decode. Chunked prefill chia nhỏ prompt dài để các
  luồng decode vẫn sinh token. Theo cấu hình minh họa trong bài, Llama 3.3 70B
  FP8 trên một H100 SXM5, 128 yêu cầu đồng thời, đạt 2.200–2.400 token/giây khi
  dùng cả ba, tăng khoảng 25% so với cấu hình so sánh của vLLM và nhanh gấp 3–4
  lần vòng PyTorch đơn giản.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/04-vllm-serving-internals/docs/en.md
---

Bài đọc bộ lập lịch và attention kernel của vLLM ở mức có thể vẽ lại cơ chế, rồi mô phỏng cách xếp prefill và decode bằng continuous batcher trong [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/vllm-serving-internals/code/main.py).



## Mục tiêu học tập

- Giải thích cách cấp KV cache của PagedAttention qua block, bảng block và mức phân mảnh dưới 4% ở tải sản xuất trong ví dụ.
- Vẽ continuous batching theo từng vòng, cho thấy chuỗi xong rời batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và chuỗi mới vào khi batch chưa chạy hết.
- Tóm tắt chunked prefill trong một câu và chỉ ra chỉ số độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* được bảo vệ, cụ thể là đuôi ITL của các decode chạy cùng lúc.
- Kiểm tra tổ hợp tính năng bằng ma trận *(chú thích: bảng số xếp theo hàng và cột)* tương thích đúng phiên bản vLLM trước khi bật đồng thời.

## Vấn đề

Vòng phục vụ PyTorch đơn giản xử lý từng yêu cầu, từ tokenize, prefill, decode đến EOS rồi trả kết quả. Với một người thì ổn. Một trăm người tạo hàng đợi dài. Static batching là một bước cải thiện nhưng phải đệm tới prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* dài nhất và độ dài đầu ra dự kiến dài nhất. Cả batch đợi chuỗi chậm nhất, tốn phép tính cho phần đệm và làm yêu cầu ngắn phải chờ.

vLLM xử lý đồng thời ba điểm. PagedAttention giảm phần GPU bị lãng phí do cấp KV liên tục, vốn có thể lên 60–80% theo bài. Continuous batching đổi thành phần batch giữa hai vòng decode để GPU luôn làm việc có ích. Chunked prefill chia prompt 32K token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thành lát cỡ 512 token để xen với decode, tránh khóa toàn bộ luồng sinh token. Bài xem cả ba là mặc định sản xuất năm 2026 và tập trung giải thích lỗi từ bộ lập lịch.

## Khái niệm

### PagedAttention như bộ nhớ ảo

KV cache mỗi chuỗi có kích thước `num_layers × 2 × num_heads × head_dim × seq_len × bytes_per_element`. Với Llama 3.3 70B ở 8.192 token trong BF16, bài ước tính khoảng 1,25 GB mỗi chuỗi. Nếu dành sẵn 8.192 chỗ nhưng yêu cầu trung bình dùng 1.500 token, khoảng 82% dung lượng đã dành bị bỏ trống.

PagedAttention mượn ý tưởng bộ nhớ ảo. KV của một chuỗi nằm trên các block kích thước cố định, ví dụ 16 token. Bảng block của mỗi chuỗi ánh xạ vị trí token logic sang ID block vật lý. Chuỗi dài thêm thì cấp thêm block, chuỗi xong thì trả block về pool.

Bài đối chiếu phân mảnh 60–80% khi cấp liền mạch với dưới 4% khi dùng PagedAttention. vLLM dùng cơ chế cấp theo block sẵn có. `--gpu-memory-utilization` mặc định 0,9 dùng để đặt phần ngân sách bộ nhớ GPU của engine, từ đó xác định phần còn lại cho KV sau trọng số và activation.

### Continuous batching theo từng vòng

Dynamic batching kiểu cũ chờ một cửa sổ, chẳng hạn 10 ms, để gom batch, rồi chạy prefill và các bước decode tới khi tất cả chuỗi xong. Sau khi chuỗi ngắn hoàn tất, phần năng lực đó còn rảnh đến hết batch.

Continuous batching lập lịch giữa hai bước decode. Gọi danh sách đang chạy là `RUNNING`. Mỗi vòng:

1. Bỏ chuỗi đã gặp EOS hoặc đạt `max_tokens`.
2. Xem hàng đợi. Nếu còn block KV, nhận chuỗi mới để prefill hoặc khôi phục chuỗi bị tạm dừng.
3. Chạy forward trên phần việc hiện tại. Mỗi chuỗi decode có thể sinh một token mới.

Batch không phải đệm đến một số chuỗi cố định. Nhiều chuỗi ở các vị trí đầu ra khác nhau dùng chung lượt forward hợp nhất. Bài gọi đây là `V1 scheduler` trong vLLM. Bất biến cần nhớ là scheduler quyết định ở từng vòng decode.

### Chunked prefill bảo vệ đuôi ITL

Prefill bị giới hạn bởi tính toán. Bài ước tính prefill prompt 32K token cho Llama 3.3 70B mất khoảng 800 ms trên một H100. Trong lúc đó, các luồng decode khác phải đợi, nên TTFT của một prompt dài có thể trở thành một khoảng ITL đột biến của hàng chục người dùng khác.

Chunked prefill chia prefill thành lát và xếp lịch từng lát, ví dụ 512 token. Giữa các lát, scheduler tiến decode thêm một token. Đổi thêm vài ms mỗi lát ở tổng thời gian prefill lấy ít dao động khi decode. Benchmark được dẫn ghi ITL P99 trên tải hỗn hợp giảm khoảng 50 xuống 15 ms.

### Ba kỹ thuật hỗ trợ lẫn nhau

PagedAttention cung cấp tài nguyên KV hạt mịn để scheduler phân bổ. Continuous batching có thể nhận chuỗi mới mà không sắp xếp lại bộ nhớ toàn cục. Chunked prefill là chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* trên cùng danh sách `RUNNING`.

Scheduler nhắm tới goodput trong giới hạn block KV và ngân sách token của các lát prefill. Hiểu quan hệ đó trước khi chọn cờ.

### Kiểm tra ma trận tương thích

Tổ hợp tính năng có thể thay đổi theo phiên bản. Ma trận vLLM v0.18.0 trong bài đánh dấu speculative decoding tương thích với chunked prefill và prefix caching. Tài liệu về speculative decoding ghi các giới hạn đã biết với pipeline parallelism đến v0.15.0 và suy đoán bằng model nháp đến v0.10.0. Kiểm tra đúng phương pháp và đúng bản đang triển khai.

Bài 05 giải thích EAGLE-3, phương pháp draft thường dùng trong bối cảnh năm 2026, chọn bằng `"method": "eagle3"`.

### Số liệu cần nhớ

- Llama 3.3 70B FP8, H100 SXM5, 128 yêu cầu đồng thời và cả ba kỹ thuật, khoảng 2.200–2.400 token/giây trong cấu hình bài dẫn.
- Cùng mô hình, cấu hình vLLM so sánh tắt chunked prefill, khoảng 1.800 token/giây.
- Vòng forward PyTorch đơn giản, khoảng 600 token/giây.
- Phần KV bị phân mảnh trong ví dụ PagedAttention dưới 4%.
- ITL P99 của tải hỗn hợp khoảng 15 ms có chunked prefill và 50 ms khi tắt.

Kích thước lát, block và số đo phụ thuộc engine, phiên bản, phần cứng và tải. Đọc các giá trị trên như cấu hình của ví dụ.

### Bộ lập lịch có dạng gì

```
while True:
    finished = [s for s in RUNNING if s.is_done()]
    for s in finished: release_blocks(s); RUNNING.remove(s)

    while WAITING and have_free_blocks_for(WAITING[0]):
        s = WAITING.pop(0)
        allocate_initial_blocks(s)
        RUNNING.append(s)
    # schedule prefill chunks + decode in one batch
    batch = []
    for s in RUNNING:
        if s.in_prefill:
            batch.append(next_prefill_chunk(s))   # e.g. 512 tokens
        else:
            batch.append(decode_one_token(s))     # 1 token

    run_forward(batch)                            # one fused GPU call
```

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/vllm-serving-internals/code/main.py) mô phỏng vòng này bằng thư viện chuẩn Python với số token và độ trễ forward giả lập. Khi prefill kéo dài, chunked prefill giữ các chuỗi decode tiến triển đều hơn.

![Một vòng lập lịch vLLM](assets/04-vllm-serving-internals.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/vllm-serving-internals/code/main.py) mô phỏng bộ lập lịch kiểu vLLM với bốn chế độ bật tắt được:

- `NAIVE` xử lý một yêu cầu mỗi lần.
- `STATIC` đệm, chạy và đợi cả batch.
- `CONTINUOUS` nhận và giải phóng chuỗi theo từng vòng.
- `CONTINUOUS + CHUNKED` xen lát prefill với decode.

Kết quả in tổng thông lượng (token trên mỗi giây ảo), trung bình TTFT và ITL P99. Bài gốc kỳ vọng `CONTINUOUS + CHUNKED` có lợi trên tải hỗn hợp. So từng chỉ số trong demo vì giảm đuôi ITL có thể đánh đổi TTFT.

## Đưa vào dự án

[`outputs/skill-vllm-scheduler-reader.md`](/api/resources/ai-engineering/infrastructure-and-production/vllm-serving-internals/outputs/skill-vllm-scheduler-reader.md) nhận cấu hình phục vụ gồm batch size, mức dùng KV, lát prefill và speculative decoding. Kết quả nêu kỹ thuật nào đang tạo nút thắt và thông số nào cần chỉnh.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/vllm-serving-internals/code/main.py). So `STATIC` với `CONTINUOUS` trên tải trộn yêu cầu ngắn và dài. Chênh lệch thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* đến từ hiệu quả prefill, decode hay độ trễ đuôi?
2. Thêm `--max-num-batched-tokens` cho bộ lập lịch mẫu. Chọn giá trị cho H100 chạy Llama 3.3 70B FP8. Gợi ý xét kích thước block KV và số block còn trống, cùng ngân sách bộ nhớ của engine.
3. Đọc ghi chú phát hành vLLM v0.18.0. Liệt kê các tổ hợp cờ loại trừ nhau.
4. Với dấu vết 1.000 yêu cầu, trung bình 1.500 token đầu ra, độ lệch chuẩn 600, tính lãng phí KV theo hai cách. Cách a cấp liên tục 8.192 vị trí mỗi yêu cầu. Cách b dùng block PagedAttention 16 token.
5. Viết một đoạn giải thích vì sao chunked prefill cải thiện ITL P99 nhưng xét riêng nó có thể thiếu lợi ích thông lượng. Trong hệ thực tế, phần tăng thông lượng đến từ đâu?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| PagedAttention | Cấp KV theo trang | Cấp block KV kích thước cố định, giảm phân mảnh |
| Block table | Bảng trang | Ánh xạ vị trí token logic sang block KV vật lý theo chuỗi |
| Continuous batching | Gom batch liên tục | Nhận và giải phóng chuỗi ở mỗi vòng decode |
| Chunked prefill | Chia prefill | Lát prefill, ví dụ 512 token, xen với decode |
| TTFT | Thời gian đến token đầu | Gồm chờ, mạng và prefill, prompt dài thường chịu chi phí prefill |
| ITL | Độ trễ giữa token | Thời gian giữa hai token liên tiếp, bị ảnh hưởng bởi batch |
| Goodput | Thông lượng đạt SLO | Yêu cầu/giây đạt TTFT và ITL mục tiêu. Bài 08 cũng báo tỷ lệ yêu cầu đạt |
| V1 scheduler | Scheduler V1 | Bộ lập lịch vLLM cho continuous batching và chunked prefill |
| `--gpu-memory-utilization` | Ngân sách bộ nhớ | Phần bộ nhớ dành cho engine để tính dung lượng KV sau trọng số và activation |

## Đọc thêm

- Tài liệu chính thức về tương thích speculative decoding và chunked prefill. [vLLM documentation — Speculative Decoding](https://docs.vllm.ai/en/latest/features/spec_decode/)
- Nhịp phát hành năm 2026 và hành vi theo phiên bản. [vLLM Release Notes (NVIDIA)](https://docs.nvidia.com/deeplearning/frameworks/vllm-release-notes/index.html)
- Bài giới thiệu cách cấp block KV ban đầu. [vLLM Blog — PagedAttention](https://blog.vllm.ai/2023/06/20/vllm.html)
- Phân tích phân mảnh và thiết kế scheduler. [PagedAttention paper (arXiv:2309.06180)](https://arxiv.org/abs/2309.06180)
- Giải thích chi tiết scheduler V1 với flame graph. [Aleksa Gordic — Inside vLLM](https://www.aleksagordic.com/blog/vllm)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/gpu-autoscaling-kubernetes) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/eagle3-speculative-decoding)
