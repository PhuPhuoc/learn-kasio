---
schema: 1
id: dual-use-risk-cyber-bio-chem-nuclear
legacyId: phase-18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear
title: Rủi ro lưỡng dụng — mức gia tăng năng lực trong an ninh mạng, sinh học,
  hóa học và hạt nhân
order: 30
numLabel: "30"
durationMin: 75
type: Tìm hiểu
language: Python (demo phụ trợ)
prereq: Phase 18, Bài 17, 18 và 28
summary: Bài cuối đối chiếu bốn lĩnh vực ở thời điểm của khóa học. Về sinh học
  và hóa học, Bài 17 trình bày WMDP, báo cáo Anthropic nêu mức 2,53 lần trên tác
  vụ đánh giá cụ thể và OpenAI PF v2 tháng 4/2025 cảnh báo mức hỗ trợ cho người
  mới đang tăng. Trong an ninh mạng, Anthropic báo cáo tháng 11/2025 rằng một
  tác nhân liên hệ với nhà nước Trung Quốc dùng công cụ lập trình tác nhân để tự
  động hóa khoảng 80–90% một chiến dịch quan sát được. Chương trình cấp quyền
  kiểm soát cho bên phòng vệ minh họa chiều lưỡng dụng. Mô hình đa phương thức
  và vòng lặp phản hồi thí nghiệm làm giảm một phần khoảng cách giữa biết và
  làm. Cần phân biệt mức tăng tương đối của người mới với năng lực tuyệt đối của
  chuyên gia.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/docs/en.md
---

## Mục tiêu học tập

- Mô tả bằng chứng 2024–2025 về mức gia tăng năng lực sinh học, đến đánh giá 2,53 lần và cách Anthropic diễn giải đối với ASL-3.
- Mô tả bằng chứng tháng 11/2025 của Anthropic về tự động hóa chiến dịch an ninh mạng.
- Giải thích tác động của hỗ trợ thị giác lên khoảng cách giữa hiểu và thực hành ở mức rủi ro.
- Nêu chênh lệch giữa gia tăng tương đối của người mới và năng lực tuyệt đối của chuyên gia, cùng hệ quả cho hồ sơ an toàn.

## Vấn đề

Bài 17 tập trung phương pháp đo. Bài 30 tổng hợp các kết quả đến 2026. Giai đoạn từ 2024 tới cuối 2025 cho thấy nhiều thay đổi về mức hỗ trợ trong từng lĩnh vực. Cần đối chiếu từng kết quả với tác vụ, quyền công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, đối chứng và ranh giới đo.

## Khái niệm

### Diễn biến về gia tăng năng lực sinh học và hóa học

1. **2024:** Các đánh giá sớm theo Preparedness Framework và RSP báo cáo lợi thế nhỏ khi người mới dùng AI so với tìm kiếm trên internet.
2. **Tháng 4/2025:** OpenAI PF v2 cảnh báo mô hình tiến gần mức hỗ trợ đáng kể cho người mới trong một số kịch bản rủi ro sinh học đã biết.
3. **2025:** Một nghiên cứu có đối chứng của Anthropic về tác vụ liên quan giai đoạn chuẩn bị ghi nhận mức tăng 2,53 lần trên thước đo cụ thể. Kết quả được dùng cùng bằng chứng khác khi xem xét yêu cầu ASL-3.

Trong khoảng 18 tháng, đánh giá chuyển từ lợi thế nhỏ sang khả năng hỗ trợ đáng quan tâm. Hệ số 2,53 lần có phạm vi của nghiên cứu gốc.

### Thu hẹp khoảng cách thực hành sinh học và hóa học

Hiểu quy trình và làm được trong phòng thí nghiệm đòi hỏi những kỹ năng khác nhau. Mô hình có thị giác và phản hồi qua nhiều lượt có thể giảm một phần rào cản thực hành. Bản gốc nêu GPT-5.2, Gemini 3 Pro, Claude Opus 4.5 và Grok 4.1 như ví dụ thuộc thế hệ có khả năng thị giác. Trong thí nghiệm lành tính được OpenAI công bố tháng 12/2025, GPT-5 hỗ trợ lặp cải tiến và nhóm báo cáo chỉ số hiệu suất của phép thử tăng hơn 79 lần so với đối chứng. Đây là kết quả của một quy trình nghiên cứu cụ thể. Các rào cản về năng lực thực hành, vật liệu, thiết bị và giám sát vẫn cần được đánh giá độc lập.

### Gia tăng năng lực an ninh mạng (tháng 11/2025)

Theo ước tính trong báo cáo của Anthropic, một chủ thể được họ cho là có liên hệ với nhà nước Trung Quốc dùng công cụ lập trình tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* để thực hiện 80–90% một chiến dịch, với khoảng 4–6 điểm quyết định quan trọng vẫn cần con người. Báo cáo cũng ghi nhận kết quả sai và các tuyên bố thiếu căn cứ của mô hình.

- Luồng tác nhân có thể phối hợp nhiều tác vụ và công cụ thay cho trợ giúp từng đoạn code nhỏ.
- Các điểm quyết định còn do con người thực hiện có thể được dùng để thiết kế điểm giám sát.
- Ở phía phòng thủ, thí điểm quyền truy cập có kiểm soát của OpenAI hướng năng lực lưỡng dụng về các tổ chức ứng phó và nghiên cứu được sàng lọc.

Nhánh kỹ thuật phòng thủ ở Phase 13 bắt đầu với phân tích tĩnh chương trình do bạn tự xây. [Bài 13.32](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md) đọc ELF, [Bài 13.33](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md) phân tích lệnh và luồng điều khiển, [Bài 13.34](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md) nâng lên mã giả và [Bài 13.35](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/docs/en.md) lập sổ bằng chứng. [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler) minh họa qua một hàm. Sổ bằng chứng giúp ghi riêng quan sát, suy luận và giả định còn cần kiểm chứng.

### Hạt nhân

Tài liệu công khai về rủi ro gia tăng năng lực hạt nhân ít hơn. Việc tiếp cận vật liệu được kiểm soát là nút thắt đáng kể ngoài lớp thông tin. Bản gốc không ghi nhận báo cáo phòng lab lớn nào trong giai đoạn 2024–2025 xác định mô hình vượt một ngưỡng riêng về hạt nhân.

### Mức tăng tương đối ở người mới và năng lực tuyệt đối của chuyên gia

Người mới có thể tăng nhanh theo tỷ lệ so với mốc ban đầu, như phép đánh giá 2,53 lần có phạm vi cụ thể ở trên. Chuyên gia có thể khai thác giá trị tuyệt đối cao hơn nhờ biết cách đặt câu hỏi và diễn giải kết quả. Hồ sơ lập luận an toàn cần đánh giá cả hai quần thể. Biện pháp gồm tăng độ vững của lớp từ chối và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* truy cập, kiểm tra giảm năng lực theo Bài 17, và áp dụng giao thức kiểm soát theo Bài 10.

### Tổng hợp theo lĩnh vực

| Lĩnh vực | 2024 | 2025 | Thay đổi được nêu |
|---|---|---|---|
| Sinh học | Hỗ trợ nhẹ trong đánh giá sớm | 2,53 lần ở một phép đánh giá, cân nhắc ASL-3 | Chênh lệch đo được ở nhóm tác vụ cụ thể |
| Hóa học | Bằng chứng mức hỗ trợ còn hạn chế | Thị giác có thể thu hẹp khoảng cách thực hành | Hỗ trợ thao tác qua phản hồi |
| An ninh mạng | Hỗ trợ viết code | Ước tính 80–90% trong chiến dịch quan sát được | Luồng tác nhân phối hợp nhiều công cụ |
| Hạt nhân | Mức hỗ trợ hạn chế | Chưa ghi nhận ngưỡng mới trong nguồn dẫn | Nút thắt ngoài thông tin vẫn lớn |

Ba lĩnh vực đầu ghi nhận tín hiệu thay đổi đáng kể ở các phép đo hoặc sự cố khác nhau. Các ngưỡng chính sách cần được đối chiếu riêng.

### Vị trí trong Phase 18

Bài 30 tổng hợp năng lực lưỡng dụng mà các bài trước tìm cách đo, giới hạn và quản trị. Bài 17–18 cung cấp phép đo và khung. Bài 12–16 cung cấp công cụ đánh giá. Bài 24–25 bổ sung pháp lý và công bố, Bài 28 định vị các tổ chức nghiên cứu.

![Đo hai chiều tác động của năng lực lưỡng dụng](assets/30-dual-use-risk-cyber-bio-chem-nuclear.png)

## Thực hành

Đọc báo cáo an ninh mạng tháng 11/2025 của Anthropic, Preparedness Framework v2 tháng 4/2025 của OpenAI và bài tổng kết AI–sinh học 2025 của Council on Strategic Risks. Ghi mốc, đối chứng và phạm vi của từng kết quả.

## Đưa vào sử dụng

[`outputs/skill-dual-use-triage.md`](/api/resources/ai-engineering/ethics-safety-alignment/dual-use-risk-cyber-bio-chem-nuclear/outputs/skill-dual-use-triage.md) phân loại tuyên bố hoặc sự cố theo bốn lĩnh vực, rồi xem bằng chứng liên quan tới mức tăng tương đối ở người mới, mức tuyệt đối của chuyên gia hay cả hai.

## Bài tập

1. Đọc báo cáo tháng 11/2025. Xác định số điểm quyết định do con người giám sát mà báo cáo ước tính. Đề xuất đặt chốt phê duyệt và ghi log cho tác nhân phòng thủ trong môi trường mô phỏng.
2. Thiết kế đánh giá khả năng hỗ trợ kỹ năng thực hành qua video bằng tác vụ lớp học vô hại, vật liệu thông dụng và tiêu chí đo tổng hợp. Nêu cách giới hạn phạm vi theo quy định kiểm soát xuất khẩu liên quan.
3. Phân tích ở mức chính sách các lý do ủng hộ và phản đối giả thuyết một bước tiến AI sẽ làm thay đổi vai trò của các nút thắt ngoài thông tin trong lĩnh vực hạt nhân.
4. Xây hồ sơ an toàn ba nhánh của Bài 18 cho một mô hình có năng lực an ninh mạng, với kịch bản kiểm tra được cấp quyền bao phủ người mới và chuyên gia.
5. Chọn một lĩnh vực, viết một đoạn dự báo 2027 dựa vào quỹ đạo 2024–2025 và nêu bằng chứng có thể bác bỏ.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| Uplift | Gia tăng năng lực | Phần cải thiện quy cho sự trợ giúp của AI so với đối chứng |
| Novice-relative uplift | Mức tăng tương đối ở người mới | Hệ số cải thiện so với mốc đầu của người mới |
| Expert-absolute capability | Trần tuyệt đối ở chuyên gia | Mức năng lực chuyên gia có thể đạt khi dùng mô hình |
| Execution gap | Khoảng cách giữa biết và làm | Chênh giữa thông tin và năng lực thực hành |
| Agentic coding | Lập trình theo mô hình tác nhân | Phối hợp nhiều bước và công cụ theo mục tiêu |
| Acquisition phase | Giai đoạn chuẩn bị | Giai đoạn trước thực thi, dùng làm phạm vi đánh giá rủi ro trong bài |
| Trusted access | Quyền truy cập có kiểm soát | Chương trình cấp quyền có sàng lọc cho bên phòng vệ |

## Đọc thêm

- Báo cáo tự động hóa chiến dịch an ninh mạng tháng 11/2025. [Anthropic — November 2025 cyber threat report](https://www.anthropic.com/news/disrupting-AI-espionage)
- Cập nhật ngưỡng và đánh giá rủi ro sinh học. [OpenAI — Preparedness Framework v2 (April 15, 2025)](https://openai.com/index/updating-our-preparedness-framework/)
- Khung của Anthropic và ngưỡng ASL. [Anthropic — RSP v3.0 (February 2026)](https://www.anthropic.com/responsible-scaling-policy)
- Tổng kết cuối năm về hồ sơ rủi ro AI–sinh học. [Council on Strategic Risks — 2025 AI x Bio wrapup](https://councilonstrategicrisks.org/2025/12/22/2025-aixbio-wrapped-a-year-in-review-and-projections-for-2026/)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/moderation-systems-openai-perspective-llamaguard) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment)
