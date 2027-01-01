---
schema: 1
id: sglang-radixattention
legacyId: phase-17-infrastructure-and-production/06-sglang-radixattention
title: Phục vụ với cache tiền tố — RadixAttention và tái sử dụng KV
order: 6
numLabel: "06"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng cây radix và lập lịch theo cache)
prereq: Phase 17 · 04 (Bên trong engine phục vụ), Phase 14 (RAG tác nhân ).
summary: Khi giữ KV cache dưới dạng cây radix, bộ lập lịch có thể ưu tiên yêu
  cầu chia sẻ tiền tố dài. Duyệt ưu tiên theo nhánh giữ nhánh nóng trong HBM,
  trong khi FCFS phục vụ theo thứ tự đến. SGLang lấy ý tưởng này làm nền cho
  phục vụ. Với Llama 3.1 8B và prompt kiểu ShareGPT cỡ 1K, bài đối chiếu khoảng
  16.200 token/giây ở SGLang với 12.500 ở vLLM, chênh khoảng 29%.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/06-sglang-radixattention/docs/en.md
---

Với RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* có nhiều tiền tố chung, bài dẫn mức tăng tới 6,4 lần. Với tải có đặc điểm như nhân bản giọng nói, tỷ lệ trúng cache vượt 86%. Bản gốc ghi SGLang triển khai trên hơn 400.000 GPU ở xAI, LinkedIn, Cursor, Oracle, GCP, Azure và AWS trong năm 2026. Lợi ích 6,4 lần có thể mất khi thứ tự thành phần prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* thiếu nhất quán.



## Mục tiêu học tập

- Vẽ RadixAttention, cho thấy cách lưu tiền tố trong cây radix và chia sẻ block KV giữa các chuỗi đi qua cùng nhánh.
- Giải thích lập lịch nhận biết cache và giới hạn của FCFS khi nhiều yêu cầu dùng chung tiền tố.
- Tính mức tăng tốc kỳ vọng từ tỷ lệ trúng cache tiền tố và phân phối độ dài prompt.
- Nêu quy tắc sắp xếp prompt giúp giữ lợi ích của tiền tố dùng chung.

## Vấn đề

Phục vụ kiểu cũ coi prompt của từng yêu cầu là độc lập. Nếu 5.000 yêu cầu RAG đều mở đầu bằng 2.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* hệ thống và đoạn dẫn truy xuất giống nhau, engine thiếu tái sử dụng vẫn chạy prefill đoạn đó 5.000 lần.

Prompt của tác nhân và RAG thường có phần lặp như system prompt, schema công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, ví dụ few-shot, tiêu đề truy xuất và lịch sử hội thoại. Có thể tính KV của phần chung một lần rồi dùng lại.

RadixAttention đánh chỉ mục token trong cây radix. Mỗi nút giữ các block KV tương ứng với đoạn token trên đường đi. Yêu cầu mới đi dọc từ gốc, dùng lại block ở phần khớp, rồi prefill phần hậu tố mới.

Giả sử hai yêu cầu chia sẻ 2.000 token, yêu cầu thứ ba chỉ chia sẻ 200. Xử lý hai yêu cầu đầu gần nhau giữ nhánh dài trong HBM. FCFS có thể đưa yêu cầu thứ ba vào trước và làm mất nhánh dài khi cần giải phóng cache.

## Khái niệm

### Cây radix làm chỉ mục KV

Cây radix là trie nén lưu các chuỗi token. Một nút giữ một đoạn token và KV tương ứng, các nút con kéo dài chuỗi.

![Tiền tố chung, câu hỏi mới](assets/06-sglang-radixattention-1.png)

Khi có system prompt + «Context: <doc A>» + «Question: Carol», phần hệ thống khớp và dùng lại 124 block, sau đó nhánh tài liệu A khớp thêm 31 block. Chỉ cần cấp mới bốn block cho câu hỏi Carol. Ví dụ làm tròn khoảng 160 block cho prefill toàn bộ, gấp khoảng 40 lần số block mới. Đây là tỷ lệ công việc prefill trong ví dụ, còn tăng tốc toàn ứng dụng phụ thuộc phần việc khác.

### Lập lịch nhận biết cache

Tái sử dụng theo cây có ích khi tránh thay liên tục nhánh nóng. Hai chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*:

1. **Phát việc ưu tiên theo nhánh sâu.** Khi lấy yêu cầu tiếp theo, ưu tiên yêu cầu cùng nhánh với các chuỗi đang chạy để ghim phần cache đang dùng.
2. **LRU theo nhánh.** Thu hồi từ các lá ít được dùng gần đây để giữ cấu trúc cache nhất quán với cây radix.

Với FCFS, yêu cầu chia sẻ 2.000 token có thể đợi sau yêu cầu chỉ chia sẻ 50. Áp lực cache của yêu cầu đến trước có thể buộc thu hồi nhánh dài.

### Số liệu benchmark cần nhớ

- Llama 3.1 8B, H100, prompt ShareGPT 1K, khoảng 16.200 token/giây SGLang so với 12.500 vLLM, lợi thế khoảng 29% trong phép đo được dẫn.
- RAG dùng hệ thống và tài liệu giống nhau, đổi câu hỏi, đạt đến 6,4 lần trên SGLang trong ví dụ.
- Tải nhân bản giọng nói có tỷ lệ trúng cache tiền tố 86,4%.
- Tỷ lệ trúng cache của khách hàng SGLang từ 50 đến 99% tùy quy tắc dựng prompt.
- Bài gốc dẫn hơn 400.000 GPU triển khai năm 2026.

### Bẫy thứ tự prompt

Mức 6,4 lần cần template có thứ tự ổn định. Nếu có yêu cầu dùng `[system, tools, context, history, question]` và yêu cầu khác dùng `[system, context, tools, history, question]`, chuỗi token chung bị cắt ở vị trí đảo thứ tự.

Template quyết định phần khóa tiền tố. Đặt nội dung bất biến như system, công cụ và schema trước, đoạn truy xuất sau đó và câu hỏi người dùng cuối. Tách nội dung thường đổi ra khỏi phần cache được. Một ca nghiên cứu tăng tỷ lệ trúng từ 7% lên 74% chỉ nhờ thay đổi vị trí nội dung động.

### RadixAttention hữu ích ở đâu

Có lợi với:

- RAG có đoạn dẫn truy xuất giống nhau và câu hỏi thay đổi.
- Tác nhân có cùng schema công cụ, khác truy vấn.
- Chat với system prompt dài.
- Tải thoại hoặc thị giác có phần mở đầu lặp.

Lợi thế giảm với:

- Sinh một lượt có prompt riêng, ví dụ hoàn thiện code hoặc chat mở ít system prompt chung.
- Prompt động chèn nội dung riêng vào đầu tiền tố ở mỗi yêu cầu.

### Vai trò của bộ lập lịch

Kernel có thể tái sử dụng KV khi block nằm sẵn trong cache. Nhưng chính sách chỉ dùng lại nếu tình cờ có sẵn dễ làm cache biến động trên tải hỗn hợp. Bộ lập lịch của SGLang đọc cây radix để giữ nhánh nóng. Bài gốc dùng đây để giải thích chênh lệch thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* 29% trong phép so cụ thể.

### Đối chiếu với vLLM

vLLM có prefix caching (`--enable-prefix-caching`) và router nhận biết cache như vLLM Router viết bằng Rust theo bài. Khoảng cách phụ thuộc phiên bản, cấu hình và tải. SGLang lấy cây radix làm cấu trúc trung tâm, còn vLLM tích hợp prefix cache vào kiến trúc sẵn có. Bài gợi ý thử SGLang cho tiền tố lặp nhiều và thử vLLM cho tải chung, rồi đối chiếu trên lưu lượng thật.

![Cây radix giữ KV dùng lại theo nhánh](assets/06-sglang-radixattention.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/sglang-radixattention/code/main.py) dựng cache KV dạng cây và so FCFS với lập lịch nhận biết cache trên cùng tải, in tỷ lệ trúng tiền tố và thông lượng. Sau đó xáo trật tự prompt để quan sát lợi ích giảm.

[Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=4096) minh họa trên L4. Bốn nhóm có system prompt 4.096 token riêng. Yêu cầu đầu tính prompt. Khi cache còn giữ prompt, yêu cầu sau chỉ tính câu hỏi 128 token. Tắt radix cache, TTFT trung vị trong lượt đo được dẫn tăng từ 479 ms lên 14.706 ms.

## Đưa vào dự án

[`outputs/skill-radix-scheduler-advisor.md`](/api/resources/ai-engineering/infrastructure-and-production/sglang-radixattention/outputs/skill-radix-scheduler-advisor.md) nhận cấu trúc template, mẫu truy xuất và số tenant đồng thời, rồi đề xuất thứ tự prompt và cho biết có nên thử SGLang hay không.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/sglang-radixattention/code/main.py). So FCFS và lập lịch nhận biết cache trên cùng tải. Chênh lệch đến từ tiết kiệm prefill, decode hay giảm chờ hàng đợi?
2. Cho tải hoán vị ngẫu nhiên `[system, tools, context]` rồi chạy lại. Tỷ lệ trúng thay đổi thế nào và vì sao?
3. Tính HBM để giữ system prompt 2.000 token thành một nhánh radix trên Llama 3.1 8B. So với batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 16 chuỗi không tái sử dụng tiền tố.
4. Đọc bài RadixAttention của SGLang. Viết ba câu về lý do LRU theo cây có thể tốt hơn LRU theo block với tải nặng tiền tố.
5. Khách hàng báo trúng cache chỉ 8%. Nêu ba nguyên nhân có thể và cách chẩn đoán từng nguyên nhân.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| RadixAttention | Cơ chế của SGLang | Dùng cây radix đánh chỉ mục KV, tái sử dụng block khi chung tiền tố |
| Radix tree | Trie nén | Nút giữ một dải token và block KV tương ứng |
| Cache-aware scheduler | Ưu tiên nhánh nóng | Ưu tiên yêu cầu chia sẻ nhánh còn lưu trong cache |
| Prefix-cache hit rate | Tỷ lệ dùng lại tiền tố | Phần token prompt được phục vụ bằng KV đã có trong cách đo của bài |
| FCFS | Đến trước phục vụ trước | Lập lịch theo thời điểm đến, có thể làm mất tính cục bộ tiền tố |
| Branch-level LRU | Thu hồi từ lá | Thu hồi các nhánh ít dùng gần đây theo cấu trúc cây |
| Prompt template ordering | Thứ tự khóa cache | Thứ tự thành phần quyết định dãy token có thể chia sẻ |
| System prompt pinning | Ghim tiền tố hệ thống | Giữ đoạn bất biến trong cache để tránh thu hồi rồi nạp liên tục |

## Đọc thêm

- Mã nguồn và tài liệu SGLang. [SGLang GitHub](https://github.com/sgl-project/sglang)
- Chi tiết RadixAttention và lập lịch. [SGLang documentation](https://sgl-project.github.io/)
- Bài báo thiết kế SGLang. [SGLang paper — Efficiently Programming Large Language Models (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104)
- Benchmark và lý do chọn chính sách lập lịch. [LMSYS blog — SGLang with RadixAttention](https://www.lmsys.org/blog/2024-01-17-sglang/)
- Cách vLLM triển khai prefix caching. [vLLM — Prefix Caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/eagle3-speculative-decoding) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/tensorrt-llm-blackwell)
