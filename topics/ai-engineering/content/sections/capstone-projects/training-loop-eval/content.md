---
schema: 1
id: training-loop-eval
legacyId: phase-19-capstone-projects/36-training-loop-eval
title: Vòng lặp huấn luyện và đánh giá
order: 34
numLabel: "36"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 30 đến 35
summary: "Một vòng lặp không đo lường là một vòng lặp nói dối. Bài này xây dựng
  vòng lặp huấn luyện dẫn dắt mô hình GPT: AdamW với việc tách weight decay,
  lịch tốc độ học warmup cộng cosine, một helper `calc_loss_batch`, một lượt
  `evaluate_model` trên dữ liệu giữ lại, một phép thăm dò định tính
  `generate_and_print_sample` mỗi K bước, và một nhật ký JSONL các giá trị mất
  mát mà bạn có thể vẽ đồ thị sau đó. Cùng bộ khung đó huấn luyện mọi LLM
  decoder bạn sẽ từng xây."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/36-training-loop-eval/docs/en.md
---

## Mục tiêu học tập

- Xây dựng một vòng lặp huấn luyện tính mất mát cross entropy với căn chỉnh đầu vào và mục tiêu đúng cho dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kế tiếp.
- Cấu hình AdamW với weight decay áp dụng cho các tensor trọng số và không áp dụng cho LayerNorm hay các tensor bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*.
- Cài đặt một lịch tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* với warmup tuyến tính và suy giảm cosine, và đọc được đường tốc độ học (LR) theo thời gian.
- Đánh giá trên một phần dữ liệu giữ lại bằng `evaluate_model` để mất mát đánh giá so sánh được giữa các lần chạy.
- Sinh một mẫu định tính mỗi K bước bằng `generate_and_print_sample` để bắt phát tán trước khi đường cung mất mát kịp lộ ra.
- Lưu mất mát theo từng bước vào JSONL để bạn có thể nạp lại, vẽ đồ thị, và giao nhật ký huấn luyện như một sản phẩm.

## Vấn đề

Một script huấn luyện chỉ in mất mát mà không làm gì khác thất bại theo ba cách. Nó không cho bạn biết mất mát có đang giảm vì lý do đúng hay không (mô hình có thể quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* tập huấn luyện và chẳng học được gì). Nó không cho bạn biết liệu sự phát tán có đang bắt đầu hay không (mất mát có thể vọt lên một bước rồi hồi phục, hoặc vọt một bước rồi sụp hẳn). Nó không cho bạn biết mô hình đã học được gì (mất mát là một số vô hướng; mẫu được sinh ra là một đoạn văn). Cả ba thất bại đều bị che giấu trừ khi vòng lặp đo lường.

Vòng lặp trong bài này đo lường theo ba cách. Mất mát trên batch *(chú thích: nhóm mẫu xử lý cùng lúc)* huấn luyện ở mỗi bước. Mất mát trên một batch giữ lại mỗi K bước. Một phần tiếp nối được sinh từ một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* cố định mỗi K bước. Nhật ký huấn luyện rơi vào JSONL để sản phẩm đó là lời khai của vòng lặp.

## Khái niệm

```mermaid
flowchart TB
  D[(Token tensor<br/>train + val)] --> B[Make batches<br/>input + target shift by one]
  B --> F[Forward<br/>logits]
  F --> L[Cross entropy<br/>flatten over batch and time]
  L --> Bw[Backward]
  Bw --> Cg[Clip grad norm]
  Cg --> Step[AdamW step]
  Step --> Sched[Cosine LR schedule]
  Sched --> JL[Append step record<br/>to losses.jsonl]
  JL --> Probe{Step is a probe step?}
  Probe -- yes --> Eval[evaluate_model on val]
  Probe -- yes --> Sample[generate_and_print_sample]
  Probe -- no --> Next[Next step]
  Eval --> Next
  Sample --> Next
```

Hai mảnh không hiển nhiên là căn chỉnh mất mát và việc tách decay của AdamW.

### Căn chỉnh mất mát

Mô hình dự đoán token kế tiếp ở mọi vị trí. Nếu batch đầu vào là các token `[t0, t1, t2, t3]`, batch mục tiêu phải là `[t1, t2, t3, t4]`. Cross entropy được tính trên hình dạng phẳng `(batch * seq, vocab)` so với mục tiêu phẳng `(batch * seq,)`. Quên phép dịch và bạn huấn luyện mô hình dự đoán chính nó, hội tụ về mất mát bằng không trong khi chẳng học được gì hữu ích.

### Tách decay của AdamW

Weight decay chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* các tensor trọng số nhưng không chính quy hóa scale chuẩn hóa hay bias. Đặt decay lên scale của LayerNorm sẽ từ từ đẩy scale về không và phá vỡ chuẩn hóa. Đặt decay lên bias là vô hại về mặt toán học nhưng lãng phí chu kỳ tính toán. Cách tách tiêu chuẩn là: các tensor có hình dạng ma trận (trọng số tuyến tính, bảng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*) nhận decay, bất cứ thứ gì giống scale hoặc shift thì không.

### Lịch warmup cộng cosine

Warmup tăng tốc độ học từ không lên mục tiêu trong vài trăm bước để trạng thái bộ tối ưu có thời gian được lấp đầy. Suy giảm cosine giảm tốc độ học trở lại về gần không trong các bước còn lại để giai đoạn cuối tinh chỉnh trọng số với bước đi nhỏ. Sự kết hợp này là lịch phổ biến nhất trong huấn luyện LLM trọng số mở vì nó loại bỏ phần lớn thời điểm dễ vỡ trong nghìn bước đầu và nghìn bước cuối.

### Đánh giá trên dữ liệu giữ lại

`evaluate_model` chạy một số batch cố định từ phần dữ liệu xác thực, tích lũy mất mát, chia cho số batch, và trả về. Không gradient. Không dropout. Con số này tái lập được giữa các lần chạy với cùng hạt giống và cùng phần chia. Báo cáo mất mát trên dữ liệu giữ lại cạnh mất mát huấn luyện là cách bạn phát hiện quá khớp.

### Lấy mẫu định tính như tín hiệu sớm

Một mô hình có mất mát huấn luyện giảm đẹp nhưng các mẫu sinh ra đều là cùng một token là mô hình hỏng. Một mô hình có đường cung mất mát trông phẳng nhưng các mẫu sinh ra sắc nét thành những từ mạch lạc là đang học. Phép thăm dò định tính chạy nhanh hơn đọc toàn bộ đường cong và bắt được những chế độ mà số vô hướng bỏ sót.

![Sơ đồ minh họa](assets/cap-training-loop.png)

## Xây dựng

`code/main.py` cài đặt:

- `make_batches(token_ids, batch_size, context_length)` cắt một tensor token dài thành các cặp đầu vào và mục tiêu.
- `calc_loss_batch(model, inputs, targets)` thực hiện forward, làm phẳng, và trả về cross entropy vô hướng.
- `evaluate_model(model, val_loader, max_batches)` lặp qua một số batch xác thực cố định không gradient và trả về mất mát trung bình.
- `generate_and_print_sample(model, prompt, max_new_tokens)` chạy hàm sinh văn bản của bài 35 trên một prompt cố định và in kết quả.
- `build_param_groups(model, weight_decay)` tạo danh sách tham số AdamW hai nhóm.
- `cosine_with_warmup(step, warmup_steps, total_steps, max_lr, min_lr)` trả về tốc độ học tại một bước cho trước.
- `train(...)` chạy vòng lặp, lưu `outputs/losses.jsonl`, và in mất mát đánh giá cùng một mẫu mỗi `eval_every` bước.
- Một demo huấn luyện một mô hình tí hon trên dữ liệu tổng hợp trong một số bước nhỏ, ghi một nhật ký JSONL, và in mất mát đánh giá cùng một mẫu tại các điểm thăm dò. Demo chạy xong trong chưa đầy một phút trên CPU.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: dòng mất mát theo từng bước, mất mát đánh giá mỗi bước thăm dò, một mẫu được sinh mỗi bước thăm dò, và một tệp `outputs/losses.jsonl` cuối cùng mà bạn có thể nạp bằng `json.loads` theo từng dòng.

## Stack

- `torch` cho autograd, bộ tối ưu, và các module.
- `main.py` cài đặt lại `GPTModel` của bài 35 và các module hỗ trợ ngay tại chỗ.

## Các mẫu thiết kế trong thực tế

Ba mẫu biến vòng lặp sách giáo khoa thành thứ bạn có thể để chạy qua đêm.

**Cắt chuẩn gradient là bắt buộc.** Một batch xấu (dữ liệu bất thường, LR vọt, một trường hợp biên số học) tạo ra một gradient khổng lồ xóa sạch hàng giờ huấn luyện. `torch.nn.utils.clip_grad_norm_(params, max_norm=1.0)` sau `backward` và trước `step` giữ bộ tối ưu trong khoảng an toàn. Giá trị cắt là một tham số tự do; một là mặc định trụ được trong hầu hết các thiết lập.

**Ghi nhật ký JSONL có thể tiếp tục, không phải trạng thái pickle.** Bản ghi mất mát theo từng bước dạng `{"step": int, "train_loss": float, "lr": float}` thành các dòng JSONL là bền vững: bất kỳ sự cố nào cũng để lại một sản phẩm đọc được, bạn có thể grep, bạn có thể vẽ đồ thị bằng ba mươi dòng Python, và bạn có thể tiếp tục huấn luyện bằng cách đọc bước cuối. Trạng thái pickle trói bạn vào đúng bố cục module đã tạo ra tệp, thứ dễ vỡ qua các lần tái cấu trúc.

**Các batch đánh giá lấy từ một phần cố định.** Các token xác thực được cắt thành batch lúc khởi chạy script, không phải trên đường chạy. Tính tái lập phụ thuộc vào việc các batch đánh giá giống hệt nhau giữa các lần chạy; nếu không, so sánh mất mát đánh giá giữa hai lần chạy đo lường cả thứ tự xáo trộn batch chứ không chỉ mô hình.

## Sử dụng

- Vòng lặp trong bài này là cùng bộ khung huấn luyện một mô hình 124M trên dữ liệu thật. Thay tensor token tổng hợp bằng một bộ tải kiểu `datasets` và vòng lặp chạy không đổi.
- Nhật ký JSONL là sản phẩm biến một lần chạy huấn luyện thành bằng chứng. Bài tiếp theo dùng nó để so sánh một điểm lưu vừa huấn luyện với một cái đã huấn luyện sẵn.
- Phép thăm dò mẫu định tính là cái lưới bắt tất cả mà mất mát vô hướng không thay thế được.

## Bài tập

1. Thêm unit test cho `weight_decay_groups()` xác nhận các tham số scale và bias rơi vào nhóm không decay và trọng số tuyến tính, embedding rơi vào nhóm decay.
2. Thay token ngẫu nhiên tổng hợp bằng byte từ một tệp văn bản nhỏ để demo huấn luyện trên thứ đọc được. Xác minh mẫu được sinh dùng các ký tự có trong tệp.
3. Thêm sàn `min_lr` bằng 10 phần trăm `max_lr` vào lịch cosine và vẽ lại đồ thị.
4. Lưu một điểm lưu mỗi `eval_every` bước bên cạnh nhật ký JSONL. Thêm cờ `resume_from` nạp lại trạng thái mô hình và trạng thái bộ tối ưu.
5. Ghi thông lượng theo từng bước (token mỗi giây) cạnh mất mát và xác nhận nó giữ trong một dải ổn định.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|-----------|-------------------|-----------------|
| Căn chỉnh mất mát | "Dịch một" | Token đầu vào ở vị trí 0..T-1, token mục tiêu ở vị trí 1..T; cross entropy được tính trên các hình dạng đã làm phẳng |
| Tách decay | "Hai nhóm" | AdamW nhận các tensor hình dạng ma trận với weight decay và các tensor scale hoặc bias không có |
| Warmup | "Ramp" | Tốc độ học leo từ không lên mục tiêu trong một số bước cố định để trạng thái bộ tối ưu được lấp đầy |
| Batch đánh giá | "Batch giữ lại" | Một phần cố định của tensor token xác thực, được cắt một lần lúc khởi chạy script, được dùng giống hệt nhau mỗi lần thăm dò |
| Thăm dò định tính | "In mẫu" | Một đoạn sinh ngắn từ một prompt cố định được in mỗi K bước để bắt những chế độ thất bại mà chỉ mất mát che giấu |

## Đọc thêm

- Phase 19 bài 35 cho mô hình mà vòng lặp này dẫn dắt.
- Phase 19 bài 37 cho việc nạp trọng số đã huấn luyện sẵn vào cùng mô hình.
- Phase 10 bài 04 (tiền huấn luyện mini GPT) cho quy trình trên dữ liệu thật.
- Phase 10 bài 10 (đánh giá) cho bề mặt đánh giá rộng hơn ngoài mất mát cross entropy.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/gpt-model-assembly) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/loading-pretrained-weights)
