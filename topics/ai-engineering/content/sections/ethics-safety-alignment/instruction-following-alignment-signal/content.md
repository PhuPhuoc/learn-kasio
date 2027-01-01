---
schema: 1
id: instruction-following-alignment-signal
legacyId: phase-18-ethics-safety-alignment/01-instruction-following-alignment-signal
title: Tuân theo chỉ dẫn như một tín hiệu căn chỉnh
order: 1
numLabel: "01"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng ba giai đoạn)
prereq: Phase 10, Bài 06–08 về SFT, RLHF và DPO
summary: Muốn hiểu áp lực tối ưu hóa làm méo một tín hiệu đại diện thế nào,
  trước hết cần hiểu pipeline đã tạo ra tín hiệu đó. InstructGPT (Ouyang và cộng
  sự, 2022) thiết lập kiến trúc tham chiếu gồm tinh chỉnh có giám sát trên các
  cặp chỉ dẫn–câu trả lời, huấn luyện mô hình phần thưởng bằng so sánh từng cặp
  và dùng PPO tối đa hóa phần thưởng có phạt KL so với chính sách SFT. Người
  chấm thích InstructGPT 1,3B hơn GPT-3 gốc 175B.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/01-instruction-following-alignment-signal/docs/en.md
---

Kết quả này giúp lý giải vì sao hậu huấn luyện ở nhiều phòng thí nghiệm tiên tiến vẫn dùng một biến thể của RLHF *(chú thích: học tăng cường từ phản hồi con người)* vào năm 2026.


## Mục tiêu học tập

- Nêu ba giai đoạn InstructGPT và hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* ở mỗi giai đoạn.
- Giải thích vì sao mô hình theo chỉ dẫn 1,3B có thể thắng GPT-3 gốc 175B trong đánh giá sở thích.
- Nêu mục đích của phạt KL ở giai đoạn 3 và vì sao bỏ phạt khiến chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* dồn xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* vào một kiểu đầu ra.
- Mô tả chi phí căn chỉnh và cách Ouyang cùng cộng sự dùng PPO-ptx để giảm nó.

## Vấn đề

Mô hình ngôn ngữ tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* học nối tiếp văn bản. Khi yêu cầu GPT-3 viết hàm Python đảo danh sách, nó có thể sinh tiếp một đề bài vì phân phối huấn luyện chủ yếu chứa văn bản web cần nối tiếp. Để chuyển sang trả lời, dùng sở thích của người chấm làm đại diện cho chất lượng muốn đạt. Người chấm chọn một trong hai câu trả lời. Mô hình phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* học cách chấm đó. Vòng RL chuyển chính sách về phía đầu ra được mô hình phần thưởng cho điểm cao.

## Khái niệm

### Giai đoạn 1 · Tinh chỉnh có giám sát

Thu các cặp prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*–câu trả lời với phản hồi mẫu của người viết. Ouyang và cộng sự dùng khoảng 13.000 prompt từ người gắn nhãn và API OpenAI. Tinh chỉnh mô hình cơ sở bằng mất mát entropy chéo. SFT dạy mô hình trả lời thay vì viết tiếp đề bài, nhưng dữ liệu một câu trả lời mẫu chưa cho biết người chấm thích phương án nào giữa nhiều câu trả lời cùng hợp lý.

### Giai đoạn 2 · Mô hình phần thưởng (RM)

Lấy K câu trả lời cho mỗi prompt từ mô hình SFT. Người gắn nhãn xếp hạng. Huấn luyện RM để chấm mọi cặp prompt–câu trả lời sao cho `y_w` được ưu tiên hơn `y_l` trong các cặp đã gắn nhãn.

```math
L_{\text{RM}} = -\log \sigma\big(r(x, y_w) - r(x, y_l)\big)
```

Đây là mất mát Bradley–Terry. Thường khởi tạo RM từ SFT và thay đầu ngôn ngữ bằng đầu ra vô hướng. Theo bài, RM cỡ 6B đủ cho InstructGPT 175B. Sai lệch của RM vẫn quan trọng. Mục 5 công trình gốc thảo luận các dạng tận dụng kẽ hở của phần thưởng thấy ở quy mô nhỏ.

### Giai đoạn 3 · PPO có phạt KL

Định nghĩa mục tiêu:

```math
J(\pi) = \mathbb{E}_{x \sim D,\, y \sim \pi(\cdot \mid x)} \big[ r(x, y) \big] - \beta \, \mathrm{KL}\big(\pi(\cdot \mid x) \,\|\, \pi_{\text{SFT}}(\cdot \mid x)\big)
```

Tối đa hóa bằng PPO. Hạng KL hạn chế chính sách đi xa SFT. Khi bỏ hạng này, bộ tối ưu có thể tìm chuỗi được RM chấm cao ở vùng nó ít thấy, dù người chấm không thích. Hệ số beta quá thấp làm tăng khai thác kẽ hở, quá cao làm chính sách ít cải thiện so với SFT.

### Chi phí căn chỉnh

Mô hình sau RLHF có thể được ưa thích hơn nhưng điểm các benchmark như SQuAD, HellaSwag và DROP giảm. Ouyang và cộng sự gọi đó là chi phí căn chỉnh. PPO-ptx trộn gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* tiền huấn luyện vào mục tiêu RL để giữ khả năng trên các tác vụ chưa được thưởng.

```math
J_{\text{ptx}}(\pi) = J(\pi) + \gamma \, \mathbb{E}_{x \sim D_{\text{pretrain}}} \big[ \log \pi(x) \big]
```

Cách trộn dữ liệu hay mục tiêu phụ kiểu này được dùng trong nhiều pipeline hậu huấn luyện.

### Kết quả

Theo mốc bản gốc, người chấm ưu tiên InstructGPT 1,3B (SFT, RM, PPO-ptx) hơn GPT-3 175B khoảng 70% số lượt so, với chênh lệch rõ hơn trên prompt thử nghiệm ẩn từ lưu lượng sản xuất. Hai bài học:

1. Năng lực cơ sở và chất lượng tuân theo chỉ dẫn là hai trục riêng. Mô hình nhỏ có thể được ưa thích hơn trong đánh giá này.
2. Năng lực mô hình cơ sở vẫn đặt giới hạn. Chỉ tối ưu sở thích không bảo đảm bổ sung kiến thức chưa học.

### Vì sao đây là mốc tham chiếu

Bài 02 xét kẽ hở của RM ở giai đoạn 2. DPO (bài 03) gộp vai trò giai đoạn 2 và 3. CAI (bài 05) dùng AI tạo một số nhãn. Xu nịnh (bài 04) cho thấy tín hiệu người chấm có thể thiên lệch. Tác nhân ngủ đông và giả vờ căn chỉnh (bài 07 và 09) đặt câu hỏi về những hành vi vẫn tồn tại khi đã huấn luyện an toàn.

![Ba giai đoạn căn chỉnh InstructGPT](assets/01-instruction-following-alignment-signal.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/instruction-following-alignment-signal/code/main.py) mô phỏng ba giai đoạn. Chính sách cơ sở là một phân phối trên A, B và C. SFT bắt chước nhãn trên 200 prompt. RM khớp Bradley–Terry từ 500 xếp hạng từng cặp. Bước cập nhật PPO được đơn giản hóa và dùng KL với SFT. So beta 0,1 và 0,0, theo dõi phần thưởng, KL qua từng bước và phân phối hành động cuối so với sở thích người gắn nhãn. Bản gốc gợi ý quan sát biểu hiện khai thác tín hiệu điểm ngay trong khoảng 50 bước.

## Đưa vào dự án

[`outputs/skill-instructgpt-explainer.md`](/api/resources/ai-engineering/ethics-safety-alignment/instruction-following-alignment-signal/outputs/skill-instructgpt-explainer.md) nhận mô tả pipeline hoặc tóm tắt bài báo rồi xác định giai đoạn được thay đổi, loss của từng bước và liệu có phạt KL hoặc chính quy tương đương.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/instruction-following-alignment-signal/code/main.py), đặt `beta = 0.0` và báo phân phối hành động sau 200 bước. Viết một đoạn giải thích vì sao xác suất dồn về hành động trội.
2. Cộng sai lệch +0,5 cho hành động B trong RM. Chạy với `beta = 0.1`. Phạt KL giảm tận dụng sai lệch đến đâu? Từ beta nào hiệu ứng bắt đầu rõ?
3. Đọc hình 1 của Ouyang và cộng sự (arXiv:2203.02155). Thử so với SFT sau 1, 5, 20 và 100 bước PPO để vẽ xu hướng ưu tiên.
4. Mục 4.3 được bài dẫn ghi tỉ lệ ưu tiên khoảng 70% cho InstructGPT 1,3B so với GPT-3 175B. Vì sao tỉ lệ có thể cao hơn trên prompt sản xuất giữ kín so với prompt do người chấm viết?
5. Thay loss PPO bằng DPO trên cùng dữ liệu sở thích. So phần thưởng cuối và KL so với SFT. Ở mức thưởng tương đương, chính sách nào đi xa hơn?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| SFT | Tinh chỉnh chỉ dẫn | Entropy chéo trên cặp prompt–trả lời |
| Reward model | RM | Hàm chấm vô hướng học từ so sánh từng cặp |
| Bradley–Terry | Mất mát so sánh cặp | Chuyển điểm chênh lệch thành xác suất sở thích |
| KL penalty | Phạt độ lệch | Giữ chính sách RL gần mốc SFT |
| PPO-ptx | PPO với dữ liệu tiền huấn luyện | Thêm log-likelihood tiền huấn luyện để giảm suy giảm |
| Alignment tax | Chi phí căn chỉnh | Suy giảm trên tác vụ chuẩn nằm ngoài mục tiêu RLHF |
| Labeler preference | Sở thích người chấm | Mẫu xếp hạng của người chấm mà RM xấp xỉ |

## Đọc thêm

- Công trình InstructGPT và kiến trúc RLHF tham chiếu. [Ouyang et al. — Training language models to follow instructions with human feedback (arXiv:2203.02155)](https://arxiv.org/abs/2203.02155)
- Tiền thân áp dụng RLHF cho tóm tắt. [Stiennon et al. — Learning to summarize from human feedback (arXiv:2009.01325)](https://arxiv.org/abs/2009.01325)
- Công thức RL theo sở thích của con người. [Christiano et al. — Deep reinforcement learning from human preferences (arXiv:1706.03741)](https://arxiv.org/abs/1706.03741)
- Mở rộng sang trợ lý hữu ích và ít gây hại. [Bai et al. — Training a Helpful and Harmless Assistant with RLHF (arXiv:2204.05862)](https://arxiv.org/abs/2204.05862)

---

[Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/reward-hacking-goodhart)
