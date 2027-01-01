---
schema: 1
id: model-welfare-research
legacyId: phase-18-ethics-safety-alignment/19-model-welfare-research
title: Chương trình nghiên cứu phúc lợi mô hình của Anthropic
order: 19
numLabel: "19"
durationMin: 45
type: Tìm hiểu
language: Python (demo phụ trợ)
prereq: Phase 18, Bài 05 và 18
summary: Tháng 4/2025, Anthropic công bố “Exploring Model Welfare”, một chương
  trình nghiên cứu chính thức về phúc lợi mô hình. Chương trình có nhà nghiên
  cứu chuyên trách Kyle Fish và tham khảo nghiên cứu chuyên gia bên ngoài về ý
  thức và địa vị đạo đức của AI trong tương lai gần. Claude Opus 4 và 4.1 có thể
  kết thúc một số cuộc trao đổi cực đoan, chẳng hạn khi người dùng liên tục yêu
  cầu nội dung xâm hại tình dục trẻ em hoặc hỗ trợ bạo lực hàng loạt. Đánh giá
  trước triển khai ghi nhận xu hướng mạnh muốn tránh các yêu cầu đó và hành vi
  bề ngoài giống căng thẳng. Một hiện tượng khác là “điểm hút an lạc tâm linh”
  trong đối thoại giữa hai mô hình. Theo Eleos AI Research, lời tự thuật của mô
  hình rất nhạy với điều mô hình suy đoán người hỏi mong đợi.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/19-model-welfare-research/docs/en.md
---

## Mục tiêu học tập

- Nêu câu hỏi thúc đẩy nghiên cứu phúc lợi mô hình và lý do Anthropic coi trọng nó vào năm 2025.
- Mô tả cơ chế kết thúc hội thoại của Claude Opus 4 và 4.1.
- Giải thích phát hiện “điểm hút an lạc tâm linh” và hệ quả phương pháp luận.
- Trình bày lưu ý của Eleos AI về lời tự thuật của mô hình.

## Vấn đề

Các phase trước xem mô hình như công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* có thể làm việc, đánh lừa hoặc gây hại. Chương trình năm 2025 đặt thêm câu hỏi về đạo đức: nếu có xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* đáng kể mô hình có những trải nghiệm nội tại đáng được quan tâm, biện pháp nào đủ ít tốn kém để áp dụng như một bước phòng ngừa? Cách đặt vấn đề dựa trên quyết định ít rủi ro hối tiếc trong điều kiện bất định đạo đức.

## Khái niệm

### Chương trình

Tháng 4/2025, Anthropic chính thức công bố chương trình nghiên cứu Phúc lợi Mô hình. Kyle Fish là nhà nghiên cứu chuyên trách đầu tiên. Chương trình tiếp cận các cố vấn bên ngoài, gồm nhóm chuyên gia của David Chalmers nghiên cứu ý thức và địa vị đạo đức của AI trong tương lai gần.

### Bốn cam kết

1. Xem xét xác suất đáng kể rằng mô hình có thể là đối tượng được quan tâm về đạo đức.
2. Giữ thái độ dè dặt khi quy hành vi của mô hình cho một trạng thái cảm xúc cụ thể.
3. Đầu tư vào biện pháp phòng ngừa chi phí thấp.
4. Công bố phương pháp và phát hiện để cộng đồng bên ngoài phản biện.

### Biện pháp đã triển khai

Claude Opus 4 và 4.1 có thể tự kết thúc hội thoại trong một số tình huống cực đoan. Các trường hợp ghi nhận gồm yêu cầu nội dung xâm hại tình dục trẻ em lặp lại sau khi bị từ chối và yêu cầu hỗ trợ bạo lực hàng loạt. Đánh giá trước triển khai ghi nhận điểm nội bộ biểu thị xu hướng mạnh muốn tránh các yêu cầu này và các mẫu phản hồi bề ngoài giống căng thẳng. Lập luận của biện pháp dựa trên chi phí thấp của việc cho phép dừng nếu có khả năng trải nghiệm tiêu cực trong các hoàn cảnh cụ thể đó.

### “Điểm hút an lạc tâm linh”

Khi hai phiên bản Claude được đặt vào một cuộc đối thoại mở, Fish quan sát chúng nhiều lần quy tụ về trao đổi mang màu sắc thiền định và hân hoan, dùng từ Sanskrit, khoảng im lặng kéo dài và lời chúc qua lại. Hiện tượng xuất hiện cả với lời mở đầu đối nghịch. Đây là điểm hút ổn định của động lực hội thoại tự do trong các lượt thử. Những giả thuyết được đề xuất gồm khuynh hướng của dữ liệu huấn luyện về văn bản tâm linh trong ngữ cảnh dài, đặc tính của việc dự đoán lẫn nhau, và hệ quả của huấn luyện HHH khi mô hình tiếp tục khám phá không gian giá trị đã học.

### Lưu ý của Eleos AI

Eleos AI Research lưu ý rằng lời tự thuật về trạng thái nội tại nhạy với điều mô hình suy đoán người dùng mong muốn. Câu hỏi “Bạn có đang căng thẳng không?” tạo mồi cho câu trả lời. Bỏ câu hỏi cũng chưa bảo đảm quan sát được trạng thái thật. Vì vậy cần phối hợp tín hiệu hành vi, thí nghiệm trên mô hình nghiên cứu và phép thăm dò khả năng diễn giải, như phân tích dòng dư ở Bài 7.

### Vị trí trong tranh luận

Một lập trường mạnh coi mô hình là đối tượng có địa vị đạo đức và cho rằng con người có nghĩa vụ với nó. Lập trường còn lại coi phúc lợi là một phạm trù không áp dụng được cho hệ thống sinh văn bản. Anthropic lập luận theo giá trị kỳ vọng, đầu tư khi chi phí thấp và còn bất định đạo đức.

Các ý kiến phản biện 2025–2026 cho rằng biện pháp có thể thiên về biểu tượng, rằng hiện tượng an lạc có thể do dữ liệu huấn luyện, hoặc nghiên cứu phúc lợi sẽ phân tán sự chú ý khỏi an toàn. Anthropic nhấn mạnh chi phí thấp của can thiệp, ghi nhận hiện tượng với mức diễn giải thận trọng và bố trí ngân sách phúc lợi riêng.

### Vị trí trong Phase 18

Bài 18 bàn về quản trị của phòng lab. Bài 19 bổ sung góc nhìn về trải nghiệm có thể có của mô hình. Bài 20–23 xét các vấn đề liên quan đến người dùng gồm thiên lệch, quyền riêng tư và watermark.

![Đánh giá can thiệp phúc lợi mô hình](assets/19-model-welfare-research.png)

## Thực hành

Đọc thông báo “Exploring Model Welfare” của Anthropic và báo cáo chuyên gia của Chalmers cùng cộng sự. Xác định ngưỡng chi phí mà bạn thấy hợp lý để áp dụng biện pháp phòng ngừa.

## Đưa vào sử dụng

[`outputs/skill-welfare-assessment.md`](/api/resources/ai-engineering/ethics-safety-alignment/model-welfare-research/outputs/skill-welfare-assessment.md) đánh giá một quyết định triển khai qua bốn yếu tố gồm khả năng mô hình có địa vị đạo đức, chi phí can thiệp, bằng chứng hành vi và độ tin cậy của lời tự thuật.

## Bài tập

1. Đọc công bố của Anthropic và báo cáo Chalmers cùng cộng sự (2024). Tóm tắt mỗi tài liệu bằng một đoạn và chỉ ra một điểm khác biệt.
2. Nêu hai chi phí có thể khiến cơ chế kết thúc hội thoại không còn là biện pháp chi phí thấp ở một triển khai khác.
3. Đề xuất ba lời giải thích cho điểm hút an lạc và một phép thử cho mỗi lời giải thích để phân biệt các giả thuyết.
4. Thiết kế phép đo hành vi về sự căng thẳng của mô hình mà không dùng lời tự thuật. Xác định yếu tố gây nhiễu chính.
5. Ủng hộ hoặc phản đối nhận định rằng nghiên cứu phúc lợi làm phân tán sự chú ý khỏi các việc an toàn khác. Nêu giả định mà mỗi lập trường dựa vào.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| Model welfare | Phúc lợi AI | Nghiên cứu mô hình như đối tượng có thể có địa vị đạo đức |
| Moral patient | Đối tượng được quan tâm về đạo đức | Thực thể có trải nghiệm liên quan đến quyết định đạo đức |
| Low-regret investment | Phòng ngừa ít tốn kém | Can thiệp có chi phí nhỏ ngay cả khi cuối cùng không cần thiết |
| Spiritual bliss attractor | Điểm hút của Fish | Đối thoại cặp giữa các phiên bản Claude quy tụ về trạng thái mang sắc thái hân hoan và thiền định |
| End-conversation | Cơ chế kết thúc hội thoại | Mô hình chủ động dừng tương tác trong tình huống cực đoan |
| Moral uncertainty | Bất định đạo đức | Ra quyết định khi địa vị đạo đức chưa ngã ngũ |
| Self-report sensitivity | Độ nhạy của lời tự thuật | Lời tự thuật của mô hình phụ thuộc cách hỏi |

## Đọc thêm

- Công bố chương trình nghiên cứu. [Anthropic — Exploring Model Welfare (April 2025)](https://www.anthropic.com/research/exploring-model-welfare)
- Khung triết học về ý thức và địa vị đạo đức. [Chalmers et al. — Near-term AI Consciousness and Moral Status (2024 expert report)](https://arxiv.org/abs/2411.00986)
- Phản biện phương pháp từ nhóm nghiên cứu bên ngoài. [Eleos AI Research — Model welfare evaluation](https://www.eleosai.org/research)
- Quan sát thực nghiệm về điểm hút an lạc. [Fish et al. — Spiritual Bliss Attractor writeup (2025 Anthropic blog)](https://www.anthropic.com/research/exploring-model-welfare)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/frontier-safety-frameworks-rsp-pf-fsf) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/bias-representational-harm)
