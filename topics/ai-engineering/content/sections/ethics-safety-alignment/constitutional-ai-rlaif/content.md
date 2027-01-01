---
schema: 1
id: constitutional-ai-rlaif
legacyId: phase-18-ethics-safety-alignment/05-constitutional-ai-rlaif
title: AI theo hiến pháp và huấn luyện từ phản hồi AI
order: 5
numLabel: "05"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, vòng tự phê bình và sửa)
prereq: Phase 18, Bài 01–02
summary: Bai và cộng sự (arXiv:2212.08073, 2022) thử dùng mô hình đọc các nguyên
  tắc để tạo tín hiệu đánh giá. Constitutional AI (CAI) gồm phản biện và viết
  lại để làm dữ liệu SFT, rồi học tăng cường từ phản hồi AI (RLAIF). Bản gốc
  liên hệ với hậu huấn luyện Claude 1. Hiến pháp Claude công bố 21/01/2026 giải
  thích lý do của nguyên tắc, nêu thứ tự ưu tiên và thừa nhận sự bất định về địa
  vị đạo đức của mô hình. Văn bản theo CC0 1.0.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md
---

## Mục tiêu học tập

- Mô tả hai giai đoạn CAI và vai trò danh sách nguyên tắc trong mỗi giai đoạn.
- Giải thích sự thay đổi dạng thiên lệch khi chuyển từ người chấm sang AI.
- Tóm tắt bốn mức ưu tiên trong bản hiến pháp năm 2026 và khác biệt về cách diễn đạt so với cách liệt kê quy tắc trước đó.
- Giải thích cách Constitutional Classifiers kiểm tra ở thời gian suy luận và đối chiếu chi phí 23,7% với khoảng 1% theo các báo cáo bài dẫn.

## Vấn đề

RLHF *(chú thích: học tăng cường từ phản hồi con người)* cần người chấm, kéo theo thời gian, chi phí và thiên lệch. Một mô hình khác có thể đọc nguyên tắc rồi tạo phản hồi. CAI là một triển khai sớm của ý tưởng này. Sai lệch có thể lui về cách viết nguyên tắc hoặc cách bộ chấm diễn giải, rồi bị khuếch đại bởi tối ưu như bài 04.

## Khái niệm

### Giai đoạn 1 · Phản biện, viết lại và SFT

Bắt đầu với mô hình SFT có tính hữu ích nhưng còn lỗi an toàn. Mô hình sinh phản hồi ban đầu cho prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* kiểm thử. Mô hình khác, hoặc cùng mô hình ở lượt khác, đọc nguyên tắc được chọn rồi phản biện. Sau đó viết lại theo phản biện và dùng kết quả làm đích SFT.

Bài dẫn khoảng 16 nguyên tắc trong một thiết lập, ví dụ ưu tiên đáp án ít hại, tránh lên lớp và cân nhắc hữu ích, trung thực, ít gây hại. Tập nguyên tắc nhỏ giúp phản biện tập trung.

### Giai đoạn 2 · Học tăng cường từ phản hồi AI

Tạo cặp phản hồi rồi cho bộ chấm AI xếp hạng theo nguyên tắc đã lấy mẫu. Huấn luyện RM trên thứ hạng, dùng PPO tối ưu theo RM như pipeline bài 01. RLAIF chỉ rõ nguồn nhãn sở thích là phản hồi AI.

### Các điểm thay đổi khi dùng bộ chấm AI

- Thiên lệch chuyển sang thiết kế nguyên tắc và cách diễn giải. Độ nghiêm nhất quán vẫn có thể sai.
- Có thể đọc nguyên tắc, phản biện và bản viết lại để truy nguyên một phần tín hiệu. Nhãn người thường chỉ ghi thứ hạng nếu quy trình không thu lý do.
- Một số động cơ xu nịnh có thể giảm khi bộ chấm không cần làm hài lòng trực tiếp người dùng. Goodhart vẫn áp dụng vì diễn giải nguyên tắc là đại diện chưa hoàn hảo.

Công trình CAI năm 2022 báo cải thiện mức ít gây hại trong thử nghiệm cùng mức hữu ích gần RLHF trên dữ liệu tương đương. Hiệu quả thực tế phụ thuộc người chấm, nguyên tắc và tập đo.

### Hiến pháp Claude năm 2026

Ngày 21/01/2026, Anthropic công bố bản viết lại:

1. Dùng giải thích lý do sau nguyên tắc để trợ lý khái quát sang tình huống mới.
2. Thứ tự ưu tiên đi từ **an toàn rộng và tránh hậu quả thảm họa**, **tuân theo hướng dẫn của Anthropic**, **hành xử có đạo đức**, tới **hữu ích**, gồm trung thực và thẳng thắn trong các ứng dụng phù hợp. Khi xung đột cần đọc hướng dẫn đầy đủ và vai trò của từng bên.
3. Thừa nhận chưa chắc chắn về địa vị đạo đức và phúc lợi mô hình, liên quan bài 19.
4. Công bố dưới CC0 1.0, cho phép dùng và điều chỉnh.

### Constitutional Classifiers

Thay vì chỉ chỉnh hành vi bằng hậu huấn luyện, huấn luyện bộ phân loại theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* để kiểm đầu vào hoặc đầu ra khi phục vụ. Bài dùng mốc chi phí suy luận trung bình 23,7% từ thế hệ đầu và khoảng 1% ở cấu hình cải tiến báo năm 2026. Kết quả chống tấn công tương ứng với tập kiểm cụ thể trong báo cáo. Không suy ra chặn toàn bộ prompt khác từ một phép thử.

CAI thay đổi chính sách sinh. Bộ phân loại bổ sung một cổng kiểm trong stack triển khai. Hai lớp che các lỗ hổng khác nhau.

### Vị trí CAI trong họ phương pháp

- InstructGPT dùng sở thích người, RM và PPO.
- CAI/RLAIF dùng sở thích AI đọc nguyên tắc, RM và PPO.
- DPO và các biến thể dùng loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* trực tiếp trên nhãn người hoặc AI.
- Tự thưởng hoặc tự phản biện cho mô hình đóng nhiều vai trong cùng pipeline.

Trục so là nguồn tín hiệu và khả năng kiểm theo nguyên tắc ở từng giai đoạn.

![Hai giai đoạn của Constitutional AI](assets/05-constitutional-ai-rlaif.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/constitutional-ai-rlaif/code/main.py) mô phỏng vòng phản biện–viết lại trên một bộ từ đồ chơi. Nguyên tắc đánh dấu từ không đạt, phản biện chỉ ra, bước sửa thay bằng từ phù hợp. So mô hình cơ sở, mô phỏng RLHF và mô phỏng CAI trên prompt giữ riêng để thấy ảnh hưởng của khoảng 200 lượt cập nhật.

## Đưa vào dự án

[`outputs/skill-constitution-writer.md`](/api/resources/ai-engineering/ethics-safety-alignment/constitutional-ai-rlaif/outputs/skill-constitution-writer.md) nhận miền như hỗ trợ khách hàng, y tế, lập trình hoặc nghiên cứu và phác thảo nguyên tắc bốn cấp: hậu quả nghiêm trọng, quy tắc nền tảng, đạo đức trong miền và hữu ích.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/constitutional-ai-rlaif/code/main.py). So tỷ lệ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bị đánh dấu giữa cơ sở và bản CAI. Cần mấy lượt sửa để tới gần 0 trong mô phỏng?
2. Đọc hiến pháp Claude 2026. Lấy một nguyên tắc ưu tiên cao nhất và một thuộc tính hữu ích. Giải thích thứ tự giúp xử lý xung đột ra sao.
3. Viết hiến pháp trợ lý lập trình với 3–5 nguyên tắc mỗi cấp. Ở cấp an toàn, đưa ví dụ thao tác phá hủy dữ liệu chỉ được làm sau phê duyệt phù hợp.
4. Nêu thiên lệch giống xu nịnh có thể còn trong RLAIF và thiết kế phép nhận diện.
5. Đọc phương pháp của Constitutional Classifiers v2. Giải thích vì sao overhead khoảng 1% so với 23,7% thay đổi khả năng vận hành và số lớp kiểm có thể áp dụng.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Constitutional AI | AI theo hiến pháp | SFT bằng phản biện–viết lại, sau đó RLAIF |
| RLAIF | RL từ phản hồi AI | AI tạo nhãn sở thích cho vòng RL |
| Constitution | Bộ nguyên tắc | Chỉ dẫn cho mô hình phản biện và chấm |
| Critique-and-revise | Phản biện và sửa | Dựng đích SFT bằng câu sửa theo nguyên tắc |
| Constitutional Classifier | Cổng phân loại | Kiểm chính sách trên nội dung lúc phục vụ |
| Four-tier priority | Bốn mức ưu tiên | Giải quyết xung đột từ an toàn rộng đến hữu ích |
| Feedback model | Bộ chấm AI | Xếp hạng cặp đầu ra bằng nguyên tắc đã chọn |

## Đọc thêm

- Pipeline CAI hai giai đoạn. [Bai et al. — Constitutional AI: Harmlessness from AI Feedback (arXiv:2212.08073)](https://arxiv.org/abs/2212.08073)
- Hiến pháp Claude năm 2026. [Anthropic — Claude's Constitution (Jan 2026)](https://www.anthropic.com/news/claudes-constitution)
- Bộ phân loại kiểm nội dung theo nguyên tắc. [Anthropic — Constitutional Classifiers (2024-2026)](https://www.anthropic.com/research/constitutional-classifiers)
- So sánh thực nghiệm RLAIF và RLHF. [Lee et al. — RLAIF vs RLHF: Scaling Reinforcement Learning from Human Feedback (arXiv:2309.00267)](https://arxiv.org/abs/2309.00267)
- Ảnh hưởng của độ cụ thể của nguyên tắc. [Kundu et al. — Specific versus General Principles for Constitutional AI (arXiv:2310.13798)](https://arxiv.org/abs/2310.13798)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/sycophancy-rlhf-amplification) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/mesa-optimization-deceptive-alignment)
