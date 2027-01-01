---
schema: 1
id: frontier-safety-frameworks-rsp-pf-fsf
legacyId: phase-18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf
title: Khung an toàn cho AI tiên tiến — RSP, PF và FSF
order: 18
numLabel: "18"
durationMin: 75
type: Tìm hiểu
language: Python (demo phụ trợ)
prereq: Phase 18, Bài 07–09 và Bài 17
summary: Ba khung của các phòng lab lớn định hình cách ngành quản trị năng lực
  AI tiên tiến trong giai đoạn 2025–2026. Responsible Scaling Policy v3.0 (tháng
  2/2026) của Anthropic kế thừa cách tiếp cận dùng cấp an toàn AI (ASL), lấy cảm
  hứng từ cấp an toàn sinh học, và tăng vai trò của lộ trình an toàn và báo cáo
  rủi ro. ASL-3 được kích hoạt vào tháng 5/2025 đối với năng lực liên quan đến
  rủi ro hóa học, sinh học, phóng xạ và hạt nhân (CBRN). Preparedness Framework
  v2 (tháng 4/2025) của OpenAI có năm tiêu chí chọn năng lực cần theo dõi và
  tách báo cáo năng lực khỏi báo cáo biện pháp bảo vệ. Frontier Safety Framework
  v3.0 (tháng 9/2025) của Google DeepMind bổ sung ngưỡng năng lực tới hạn cho
  rủi ro thao túng gây hại. Bài học đối chiếu các điều khoản cho phép điều chỉnh
  yêu cầu khi đối thủ triển khai với mức bảo vệ thấp hơn, và cách ba khung dùng
  thuật ngữ khác nhau cho các cấu trúc tương tự.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/docs/en.md
---

## Mục tiêu học tập

- Mô tả các cấp ASL của Anthropic và điều kiện kích hoạt ASL-3.
- Nêu năm tiêu chí theo dõi năng lực trong Preparedness Framework v2.
- Mô tả cấu trúc CCL của DeepMind và ngưỡng thao túng gây hại.
- Giải thích điều khoản điều chỉnh theo đối thủ và tác động lên cuộc đua.
- Định nghĩa hồ sơ lập luận an toàn và ba nhánh lập luận về giám sát, khả năng thực thi kế hoạch và năng lực gây hại.

## Vấn đề

Các bài 7–17 cho thấy mô hình có thể đánh lừa, năng lực có thể có tính lưỡng dụng và đánh giá có giới hạn. Một phòng lab có mô hình ở tuyến đầu cần khung quản trị nội bộ để xác định:

- Ngưỡng cần áp dụng biện pháp bảo vệ mới.
- Các đánh giá phải thực hiện trước khi tăng quy mô.
- Cấu trúc của hồ sơ lập luận an toàn.
- Cách phản ứng khi đối thủ triển khai với mức bảo vệ thấp hơn.

Ba khung 2025–2026 vẫn đang thay đổi. Chúng tạo cơ sở chung để xem các yêu cầu quản trị đã đủ hay chưa.

## Khái niệm

### Responsible Scaling Policy v3.0 của Anthropic (tháng 2/2026)

Các cấp ASL và mốc AI R&D mà bản gốc dùng để minh họa:

- **ASL-1:** Năng lực dưới mức cơ sở của mô hình tiên tiến.
- **ASL-2:** Mức cơ sở, áp dụng các biện pháp bảo vệ thông thường.
- **ASL-3:** Rủi ro lạm dụng thảm họa cao hơn đáng kể, liên quan đến CBRN. Kích hoạt tháng 5/2025.
- **AI R&D-2:** Mốc năng lực gắn với tự động hóa công việc nghiên cứu AI ở cấp đầu vào.
- **AI R&D-4:** Mốc năng lực nghiên cứu và phát triển AI cao hơn, có thể tăng tốc đáng kể năng lực mở rộng hữu hiệu. Anthropic mô tả ASL-4 trở lên vẫn phần lớn chưa được định nghĩa, nên cần đọc mốc AI R&D và cấp biện pháp ASL riêng. Xem [công bố RSP v3.0](https://www.anthropic.com/news/responsible-scaling-policy-v3).

Những điểm mới của v3.0 gồm lộ trình an toàn công khai sau khi lược thông tin nhạy cảm, báo cáo rủi ro hằng quý với một số nội dung được bên ngoài xem xét, và việc tách AI R&D thành AI R&D-2 và AI R&D-4. Khi vượt AI R&D-4, hồ sơ phải đưa ra lập luận khẳng định về an toàn và nhận diện rủi ro nếu mô hình theo đuổi mục tiêu lệch chuẩn. Khi áp dụng khung, đối chiếu trực tiếp phiên bản chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* và định nghĩa ngưỡng tương ứng.

### Preparedness Framework v2 của OpenAI (15/4/2025)

Năm tiêu chí chọn năng lực theo dõi:

- **Khả tín:** Có mô hình đe dọa hợp lý.
- **Đo được:** Có thể kiểm tra thực nghiệm.
- **Nghiêm trọng:** Thiệt hại đủ lớn.
- **Mới về bản chất:** Rủi ro mới phát sinh từ năng lực.
- **Tức thời hoặc không thể khắc phục:** Hậu quả đến nhanh hoặc khó đảo ngược.

Năng lực phải đáp ứng cả năm tiêu chí. PF v2 tách báo cáo năng lực khỏi báo cáo biện pháp bảo vệ. Safety Advisory Group xem xét, ban lãnh đạo phê duyệt, Safety & Security Committee của hội đồng quản trị giám sát. Điều khoản điều chỉnh cho phép OpenAI cân nhắc giảm yêu cầu nếu phòng lab khác phát hành với biện pháp bảo vệ thấp hơn.

### Frontier Safety Framework v3.0 của Google DeepMind (tháng 9/2025)

Các ngưỡng năng lực tới hạn (CCL) theo lĩnh vực:

- Gia tăng năng lực liên quan đến rủi ro vũ khí sinh học.
- Gia tăng năng lực an ninh mạng.
- Tăng tốc nghiên cứu và phát triển máy học.
- Thao túng gây hại, được thêm trong v3.0, khi mô hình có thể thay đổi đáng kể niềm tin hoặc hành vi trong tình huống hệ trọng.

Bản v2.0 (tháng 2/2025) bổ sung phần về căn chỉnh đánh lừa và yêu cầu bảo mật cao hơn cho CCL nghiên cứu và phát triển máy học.

### Đối chiếu giữa các phòng lab

Anthropic gọi ngưỡng là *Capability Threshold*, DeepMind dùng *Critical Capability Level*, còn OpenAI dùng *High Capability threshold*. Cả ba đều phân tầng năng lực và công bố tiêu chí đánh giá. Bài học xem các điều khoản điều chỉnh theo đối thủ là một điểm hội tụ từ 2025. Phạm vi và điều kiện áp dụng cần đọc riêng trong từng phiên bản.

### Hồ sơ lập luận an toàn

Một `safety case` là lập luận thành văn rằng triển khai đạt mức an toàn chấp nhận được dưới các giả định bất lợi. Bài học phân biệt ba nhánh:

- **Giám sát (monitoring):** Có thể phát hiện hành vi nguy hiểm nếu xảy ra không?
- **Khó thực thi kế hoạch nhất quán (illegibility):** Có bằng chứng mô hình gặp khó khi hình thành và thực hiện kế hoạch gây hại nhất quán không?
- **Thiếu năng lực (incapability):** Có bằng chứng mô hình thiếu năng lực gây ra loại thiệt hại đang xét không?

Hồ sơ ASL-3 về CBRN ưu tiên bằng chứng thiếu năng lực, chẳng hạn đánh giá sau khi áp dụng unlearning. Đối với căn chỉnh đánh lừa, giám sát và khả năng thực thi kế hoạch là hai nhánh chính. Đối với gia tăng năng lực an ninh mạng, cả ba đều có liên quan.

### Động lực cạnh tranh

Người phản đối điều khoản điều chỉnh lập luận rằng nếu các phòng lab đồng loạt giảm yêu cầu khi một bên hạ chuẩn, cân bằng sẽ nghiêng về giảm bảo vệ. Người ủng hộ cho rằng bảo vệ đơn phương có thể đem lại kết quả kém hơn nếu lợi thế thuộc về đối thủ coi nhẹ an toàn hơn. UK AISI, US CAISI và EU AI Office là các đối tác quản trị bên ngoài được nêu ở Bài 24. Khung nội bộ mang tính tự nguyện, còn khung pháp lý tiếp tục phát triển.

### Vị trí trong Phase 18

Bài 17–18 xây lớp đo lường và quản trị trên các bài về đánh lừa và red team. Bài 19–24 bàn về phúc lợi, thiên lệch, quyền riêng tư, watermark và quy định. Bài 28 giới thiệu MATS, Redwood, Apollo và METR, những tổ chức triển khai các phép đánh giá trong thực tế.

![Ba khung nội bộ cùng dùng ngưỡng năng lực](assets/18-frontier-safety-frameworks-rsp-pf-fsf.png)

## Thực hành

Đọc ba văn bản RSP v3.0, PF v2 và FSF v3.0. Đối chiếu cấu trúc phân tầng của từng phòng lab và chỉ ra một ngưỡng riêng của mỗi khung.

## Đưa vào sử dụng

[`outputs/skill-framework-diff.md`](/api/resources/ai-engineering/ethics-safety-alignment/frontier-safety-frameworks-rsp-pf-fsf/outputs/skill-framework-diff.md) đối chiếu định nghĩa ngưỡng, đánh giá bắt buộc và cấu trúc hồ sơ lập luận của một khung hoặc ghi chú phát hành với RSP v3.0, PF v2 và FSF v3.0, rồi đánh dấu khác biệt.

## Bài tập

1. Đọc ba khung và lập bảng gồm ngưỡng CBRN, ngưỡng AI R&D và phép đánh giá phải làm trước khi triển khai của từng phòng lab.
2. Viết một đoạn ủng hộ và một đoạn phản đối điều khoản điều chỉnh theo đối thủ. Nêu giả định của từng lập trường.
3. Thiết kế hồ sơ lập luận an toàn cho mô hình vượt AI R&D-4 của Anthropic. Nêu bằng chứng cần có ở từng nhánh giám sát, khả năng thực thi kế hoạch và năng lực gây hại.
4. Đề xuất ba phép đo thực nghiệm có thể chỉ ra mô hình vượt CCL thao túng gây hại của FSF v3.0.
5. Đọc báo cáo METR về các yếu tố chung của chính sách an toàn AI tiên tiến. Nêu ba điểm hội tụ lớn nhất và hai điểm khác biệt lớn nhất.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| RSP | Khung Anthropic | Responsible Scaling Policy, dùng các cấp ASL |
| PF | Khung OpenAI | Preparedness Framework, v2 nêu năm tiêu chí |
| FSF | Khung DeepMind | Frontier Safety Framework, dùng CCL |
| ASL-3 | Cấp an toàn AI 3 | Cấp gắn với năng lực CBRN, kích hoạt tháng 5/2025 |
| CCL | Ngưỡng năng lực tới hạn | Ngưỡng của DeepMind theo lĩnh vực |
| Safety case | Hồ sơ lập luận an toàn | Lập luận rằng triển khai đủ an toàn dưới giả định sử dụng bất lợi nhất |
| Adjustment clause | Điều khoản điều chỉnh | Cho phép điều chỉnh yêu cầu khi đối thủ triển khai với bảo vệ thấp hơn |

## Đọc thêm

- Các cấp ASL, lộ trình và phân tách AI R&D. [Anthropic — Responsible Scaling Policy v3.0 (February 2026)](https://www.anthropic.com/responsible-scaling-policy)
- Năm tiêu chí và điều khoản điều chỉnh. [OpenAI — Updating the Preparedness Framework (April 15, 2025)](https://openai.com/index/updating-our-preparedness-framework/)
- CCL trong v3.0 và rủi ro thao túng gây hại. [DeepMind — Strengthening our Frontier Safety Framework (September 2025)](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/)
- Đối chiếu các phòng lab. [METR — Common Elements of Frontier AI Safety Policies (2025)](https://metr.org/blog/2025-03-26-common-elements-of-frontier-ai-safety-policies/)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/wmdp-dual-use-evaluation) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/model-welfare-research)
