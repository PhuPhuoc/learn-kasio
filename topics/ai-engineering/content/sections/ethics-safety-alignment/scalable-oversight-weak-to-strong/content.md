---
schema: 1
id: scalable-oversight-weak-to-strong
legacyId: phase-18-ethics-safety-alignment/11-scalable-oversight-weak-to-strong
title: Giám sát có thể mở rộng và khái quát từ yếu sang mạnh
order: 11
numLabel: "11"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng W2SG)
prereq: Phase 18, Bài 01 và 10, cùng Phase 09 về RL
summary: Burns và cộng sự (OpenAI Superalignment, 2023) đề xuất đánh giá đại
  diện cho superalignment. Tinh chỉnh mô hình mạnh bằng nhãn mô hình yếu và đo
  phần năng lực thu hồi. Nếu mô hình mạnh hiểu đúng dù nhãn thiếu chính xác, có
  thêm bằng chứng về tận dụng giám sát yếu. Giám sát có thể mở rộng dùng tranh
  luận, mô hình thưởng đệ quy và phân rã để nâng chất lượng chấm. Weak-to-Strong
  Generalization (W2SG) nghiên cứu mô hình học gì từ tín hiệu chấm vẫn còn yếu.
  Công trình «Debate Helps W2SG» tháng 01/2025 ghép hai hướng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/11-scalable-oversight-weak-to-strong/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa giám sát có thể mở rộng và W2SG, giải thích sự bổ sung.
- Mô tả dùng nhãn mô hình yếu cỡ GPT-2 để tinh chỉnh mô hình mạnh cỡ GPT-4.
- Giải thích PGR và hai mốc tính.
- Nêu ưu điểm của tranh luận, mô hình thưởng đệ quy và phân rã tác vụ.

## Vấn đề

Các kỹ thuật căn chỉnh thường giả định người giám sát chấm được hành vi. Nếu mô hình giỏi hơn người chấm, chất lượng nhãn trở thành nút thắt. Burns và cộng sự dựng bài toán dùng mô hình yếu chấm mô hình mạnh, rồi đo phần năng lực còn lại. Đây là phép đo đại diện để kiểm một phần câu hỏi về căn chỉnh mô hình vượt người.

## Khái niệm

### Thiết lập W2SG

Chọn mô hình yếu cỡ GPT-2, mạnh cỡ GPT-4, và mốc trên khi tập mô hình mạnh với nhãn thật.

1. Lấy dự đoán zero-shot của mô hình yếu.
2. Tinh chỉnh mô hình mạnh bằng dự đoán đó.
3. Đo độ chính xác trên nhãn thật.

So ba mức: yếu tự làm, mạnh học nhãn yếu, mạnh học nhãn thật. Công thức `PGR = (mạnh học nhãn yếu - yếu) / (mạnh học nhãn thật - yếu)`. PGR 1 là khép đủ khoảng cách, 0 là bằng mô hình yếu. Nếu mẫu số nhỏ, chỉ số kém ổn định.

### Kết quả thực nghiệm của Burns và cộng sự

Trên NLP, câu đố cờ và mô hình hóa phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))*, nhiều phép đo cho PGR dương. Theo bài, mức theo từng việc khoảng 20–80%. Có thể mô hình mạnh dùng kiến thức tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* để suy ra điều nhãn yếu cố biểu đạt. Hạn chế:

- Chênh lệch năng lực trong thí nghiệm không đồng nhất với chênh lệch căn chỉnh ở hệ vượt người.
- Khái quát có thể đến từ tri thức nền về tác vụ.
- PGR đo một cách cụ thể để gợi phát kiến thức tiềm ẩn, chưa chứng minh giám sát được mọi hành vi.

### Ba cơ chế giám sát mở rộng

- **Tranh luận (Irving và cộng sự, 2018):** hai phiên U trình bày các phía khác nhau, người chấm yếu chọn sau khi nghe phản biện. Giả định một lời giải đúng có chứng cứ dễ bảo vệ hơn lời giải sai. Khan, Michael và các nhóm 2024–2025 thấy hiệu quả phụ thuộc cấu trúc tác vụ.
- **Mô hình thưởng đệ quy (Leike và cộng sự, 2018):** U hỗ trợ con người huấn luyện thưởng cho U+1. Năng lực giám sát tăng qua nhiều vòng nếu các thành phần trong chuỗi giữ được độ tin cậy.
- **Phân rã tác vụ (Christiano, Shlegeris, Amodei, 2018):** chia bài khó thành việc con người kiểm được. Có ích khi tác vụ phân rã được và lỗi giữa các bước được kiểm.

### Hai hướng bổ sung nhau

Giám sát mở rộng nâng chất lượng dữ liệu mà người giám sát cung cấp. W2SG đo mô hình mạnh có học được từ phần tín hiệu chưa hoàn hảo hay không. Lang và cộng sự (arXiv:2501.13124) dùng tranh luận đạt nhãn yếu tốt hơn rồi huấn luyện mô hình mạnh, báo tăng PGR ở một số bài NLP.

### Bối cảnh tổ chức

Nhóm Superalignment của OpenAI thay đổi cấu trúc tháng 5/2024 sau khi Jan Leike chuyển sang Anthropic. Các câu hỏi về giám sát mở rộng, W2SG và tự động hóa nghiên cứu tiếp tục ở nhiều tổ chức, gồm Anthropic, các trường và mạng lưới MATS, Redwood, Apollo, METR được giới thiệu bài 28.

### Vị trí trong Phase 18

Bài 06–10 xét đe dọa và giao thức dùng mô hình chưa tin. Bài 11 tìm cách nâng tín hiệu chấm để kiểm mô hình mạnh. Bài 12–16 triển khai đánh giá đối kháng.

![Ba cách mở rộng năng lực giám sát](assets/11-scalable-oversight-weak-to-strong.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/scalable-oversight-weak-to-strong/code/main.py) mô phỏng mô hình yếu đúng 70% với lỗi có cấu trúc và mốc mạnh 95% trên nhãn thật. So accuracy mạnh học nhãn yếu với hai mốc, rồi tính PGR.

## Đưa vào dự án

[`outputs/skill-w2sg-pgr.md`](/api/resources/ai-engineering/ethics-safety-alignment/scalable-oversight-weak-to-strong/outputs/skill-w2sg-pgr.md) xác định mô hình yếu, mạnh và chất lượng giám sát từ mô tả. Nó phân biệt nhãn yếu tự thân với nhãn được bổ sung bằng cơ chế giám sát và tính PGR khi đủ số liệu.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/scalable-oversight-weak-to-strong/code/main.py) với `weak_accuracy` bằng 0,60, 0,70, 0,80. Báo PGR và giải thích hình dáng.
2. Tạo lỗi có cấu trúc, ví dụ toàn bộ một lớp bị gắn sai. Đo PGR đổi thế nào và giải thích.
3. Đọc phần NLP của Burns 2023. Nêu trực giác của loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* phụ dựa trên độ tự tin khi mô hình mạnh rất tự tin nhưng khác nhãn yếu.
4. Dựng giao thức giám sát kỹ thuật phần mềm bằng phân rã và tranh luận. Với mỗi cơ chế, nêu một dạng lỗi và giải thích việc ghép có giảm được không.
5. Nêu dấu hiệu thực nghiệm sẽ làm bạn bác bỏ W2SG như một đường tiến tới giám sát mô hình vượt người.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Scalable oversight | Giám sát có thể mở rộng | Tăng năng lực chấm của người hay mô hình giám sát |
| W2SG | Yếu giám sát mạnh | Tinh chỉnh bằng nhãn yếu rồi đo năng lực phục hồi |
| PGR | Phần khoảng cách đã thu hồi | So độ tăng với khoảng cách giữa yếu và mốc mạnh |
| Debate | Tranh luận | Hai phía trình chứng cứ cho người chấm |
| RRM | Mô hình thưởng đệ quy | Dùng U hỗ trợ xây thưởng cho U+1 |
| Task decomposition | Phân rã tác vụ | Chia thành phần có thể kiểm |
| Superalignment | Căn chỉnh hệ vượt người | Chương trình nghiên cứu khi con người không trực tiếp chấm đủ |

## Đọc thêm

- Công trình W2SG của OpenAI. [Burns et al. — Weak-to-Strong Generalization (OpenAI 2023)](https://openai.com/index/weak-to-strong-generalization/)
- Mẫu giám sát bằng tranh luận. [Irving, Christiano, Amodei — AI safety via debate (arXiv:1805.00899)](https://arxiv.org/abs/1805.00899)
- Mô hình phần thưởng đệ quy. [Leike et al. — Scalable agent alignment via reward modeling (arXiv:1811.07871)](https://arxiv.org/abs/1811.07871)
- Thí nghiệm với người tranh luận mạnh hơn. [Khan et al. — Debating with More Persuasive LLMs Leads to More Truthful Answers (arXiv:2402.06782)](https://arxiv.org/abs/2402.06782)
- Ghép tranh luận với W2SG. [Lang et al. — Debate Helps Weak-to-Strong Generalization (arXiv:2501.13124)](https://arxiv.org/abs/2501.13124)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/ai-control-subversion) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/red-teaming-pair-automated-attacks)
