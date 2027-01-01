---
schema: 1
id: regulatory-frameworks-eu-us-uk-korea
legacyId: phase-18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea
title: Khung pháp lý — EU, Hoa Kỳ, Anh và Hàn Quốc
order: 24
numLabel: "24"
durationMin: 75
type: Tìm hiểu
language: Python (demo phụ trợ)
prereq: Phase 18, Bài 18 và 27
summary: Bài học so sánh bốn khu vực. Đạo luật AI EU có hiệu lực từ 1/8/2024,
  với các mốc riêng cho thực hành bị cấm và năng lực hiểu biết AI, mô hình AI đa
  dụng (GPAI), minh bạch Điều 50, mô hình GPAI cũ và hệ thống rủi ro cao. Bộ Quy
  tắc Thực hành GPAI công bố 10/7/2025 gồm minh bạch, bản quyền và an toàn–an
  ninh. Anh đổi tên AI Safety Institute thành AI Security Institute vào tháng
  2/2025, Hoa Kỳ tái lập AISI dưới tên CAISI thuộc NIST vào tháng 6/2025, và Đạo
  luật Cơ bản về AI của Hàn Quốc có hiệu lực 22/1/2026. Phần dưới phản ánh cập
  nhật lịch EU sau thời điểm viết bài gốc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md
---

## Mục tiêu học tập

- Mô tả nhóm nghĩa vụ EU đối với thực hành bị cấm, hệ thống rủi ro cao, GPAI và minh bạch. Phân biệt các mốc 2025–2028.
- Nêu ba chương trong Bộ Quy tắc Thực hành GPAI và nhóm nhà cung cấp tương ứng.
- Mô tả thay đổi tại AISI của Anh và CAISI của Hoa Kỳ năm 2025 và ý nghĩa về định hướng.
- Nêu các điều khoản chính của Đạo luật Cơ bản về AI của Hàn Quốc.

## Vấn đề

Khung phòng lab ở Bài 18 mang tính tự nguyện. Luật tạo nghĩa vụ bắt buộc trong phạm vi áp dụng. Giai đoạn 2024–2026 đánh dấu đợt đầu các quy định AI toàn diện có hiệu lực. Đơn vị triển khai cần ánh xạ từng kiểm soát kỹ thuật vào từng nghĩa vụ tương ứng với vai trò, tác vụ và thị trường.

## Khái niệm

### Đạo luật AI EU

Luật có hiệu lực từ 1/8/2024. Các nhóm nghĩa vụ chính:

- **Thực hành bị cấm theo Điều 5:** Ví dụ, một số hình thức chấm điểm xã hội, nhận dạng sinh trắc học từ xa theo thời gian thực nơi công cộng với ngoại lệ thực thi pháp luật, và thao túng lợi dụng nhóm dễ tổn thương.
- **Hệ thống rủi ro cao:** Phụ lục III bao gồm một số ứng dụng trong việc làm, giáo dục, tín dụng, tư pháp, thực thi pháp luật và di cư. Nghĩa vụ gồm đánh giá sự phù hợp, quản lý rủi ro, ghi log và minh bạch. Một số sản phẩm theo Phụ lục I cũng có thể thuộc nhóm rủi ro cao.
- **GPAI:** Nhà cung cấp có nghĩa vụ về tài liệu, bản quyền và minh bạch dữ liệu huấn luyện theo phạm vi luật. GPAI có rủi ro hệ thống có nghĩa vụ bổ sung. Mức tính toán huấn luyện trên $10^{25}$ FLOP là ngưỡng suy đoán theo luật.
- **Minh bạch Điều 50:** Thông báo khi tương tác với một số hệ thống AI, đánh dấu ở dạng máy đọc được và dán nhãn cho nội dung thuộc phạm vi điều khoản.

| Mốc | Nghĩa vụ hoặc cập nhật |
|---|---|
| 2/2/2025 | Thực hành bị cấm và năng lực hiểu biết AI |
| 2/8/2025 | Các nghĩa vụ GPAI và cơ cấu quản trị bắt đầu áp dụng |
| 2/8/2026 | Các quy tắc chung và Điều 50 bắt đầu áp dụng, với các mốc riêng theo loại nghĩa vụ |
| 2/12/2026 | Mốc chuyển tiếp cho một số hệ thống có sẵn thuộc nghĩa vụ đánh dấu và phát hiện ở Điều 50(2) |
| 2/8/2027 | Tuân thủ đối với GPAI đưa ra thị trường trước 2/8/2025 |
| 2/12/2027 | Quy định về hệ thống AI rủi ro cao độc lập |
| 2/8/2028 | Quy định về hệ thống AI rủi ro cao tích hợp trong sản phẩm |

Mức phạt tùy loại vi phạm. Chẳng hạn, một số vi phạm nghĩa vụ GPAI có trần 15 triệu EUR hoặc 3% doanh thu toàn cầu hằng năm. Vi phạm về thực hành bị cấm có trần cao hơn. Mốc rủi ro cao đã thay đổi sau đề xuất sửa đổi năm 2025. Xem [quyết định thông qua của Hội đồng EU ngày 29/6/2026](https://www.consilium.europa.eu/en/press/press-releases/2026/06/29/artificial-intelligence-council-gives-final-green-light-to-simplify-and-streamline-rules/).

### Bộ Quy tắc Thực hành GPAI

Công bố 10/7/2025. Chương **Minh bạch** và **Bản quyền** dành cho nhà cung cấp GPAI trong phạm vi áp dụng. Chương **An toàn và An ninh** dành cho nhà cung cấp GPAI có rủi ro hệ thống. Bài gốc tóm tắt 12 cam kết và việc AI Office điều phối thực hiện. Tham gia bộ quy tắc là một cách tự nguyện để chứng minh tuân thủ; nghĩa vụ trong luật có hiệu lực độc lập, và quyền thực thi với GPAI bắt đầu từ 2/8/2026.

### Bộ quy tắc minh bạch cho Điều 50

Dự thảo đầu tiên công bố 17/12/2025, dự thảo hai vào tháng 3/2026, bản hoàn chỉnh công bố 10/6/2026. Bộ quy tắc hỗ trợ đánh dấu và gắn nhãn nội dung do AI tạo, gồm deepfake trong phạm vi Điều 50. Watermark ở Bài 23 là một trong các biện pháp kỹ thuật có thể dùng. Xem [công bố của Ủy ban châu Âu](https://digital-strategy.ec.europa.eu/en/news/commission-publishes-code-practice-marking-and-labelling-ai-generated-content).

### AI Security Institute của Anh (tháng 2/2025)

Viện đổi tên từ AI Safety Institute. Định hướng tên mới nhấn mạnh rủi ro an ninh từ AI tiên tiến. Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đánh giá Inspect được mở mã nguồn tháng 5/2024. Viện hợp tác với Redwood về hồ sơ lập luận an toàn dựa trên kiểm soát, liên hệ Bài 10.

### CAISI của Hoa Kỳ (tháng 6/2025)

Bộ Thương mại tái lập AISI thuộc NIST dưới tên Center for AI Standards and Innovation (CAISI). Bài gốc liên hệ định hướng với phát biểu thúc đẩy tăng trưởng AI tại hội nghị Paris của Phó Tổng thống Vance. CAISI nhấn mạnh tiêu chuẩn, đổi mới và đo lường an ninh, đồng thời tiếp tục các hoạt động đánh giá. Xem [NIST về công tác đánh giá và tiêu chuẩn](https://www.nist.gov/news-events/news/2026/02/international-network-advanced-ai-measurement-evaluation-and-science).

### Đạo luật Cơ bản về AI của Hàn Quốc

Luật được thông qua tháng 12/2024, ban hành tháng 1/2025 và có hiệu lực 22/1/2026. Bản gốc nêu rằng luật hợp nhất 19 dự luật liên quan. Điều 12 tạo cơ sở cho viện an toàn AI dưới Bộ Khoa học và ICT (MSIT). Khung đặt ra điều kiện cử đại diện trong nước đối với một số nhà cung cấp nước ngoài, thủ tục và nghĩa vụ cho hệ thống AI tác động cao, và yêu cầu minh bạch đối với AI tác động cao hoặc AI tạo sinh. Yêu cầu an toàn phụ thuộc loại hệ thống và điều kiện áp dụng. Đọc [hướng dẫn minh bạch của MSIT](https://www.msit.go.kr/eng/bbs/view.do?bbsSeqNo=42&nttSeqNo=1215&sCode=eng).

### Đối chiếu giữa các khu vực

- **EU:** Khung phân tầng rủi ro với các mốc tuân thủ và xử phạt riêng.
- **Hoa Kỳ:** Định hướng đổi mới và quản trị phân tán, với vai trò của các tiểu bang như California (AB 2013, Bài 27).
- **Anh:** Tập trung an ninh mô hình tiên tiến và cơ sở hạ tầng đánh giá.
- **Hàn Quốc:** Quản trị do MSIT dẫn dắt, có điều kiện riêng cho nhà cung cấp nước ngoài.

Một hệ thống đa thị trường cần thỏa các nghĩa vụ áp dụng ở từng nơi. Biện pháp đáp ứng một khung có thể vẫn cần bổ sung để đáp ứng khung khác.

### Vị trí trong Phase 18

Bài 18 nói về quản trị tự nguyện của phòng lab. Bài 24 thêm lớp pháp lý. Bài 25 nghiên cứu CVE cho hệ thống AI. Bài 26–27 bàn về tài liệu và quản trị dữ liệu huấn luyện.

![Mốc áp dụng chính của Đạo luật AI EU](assets/24-regulatory-frameworks-eu-us-uk-korea.png)

## Thực hành

Đọc văn bản EU, Bộ Quy tắc Thực hành GPAI và tài liệu Inspect của Anh. Ánh xạ tình huống triển khai của bạn theo vai trò, khu vực và nghĩa vụ tương ứng.

## Đưa vào sử dụng

[`outputs/skill-regulatory-map.md`](/api/resources/ai-engineering/ethics-safety-alignment/regulatory-frameworks-eu-us-uk-korea/outputs/skill-regulatory-map.md) chuyển mô tả triển khai thành danh sách khu vực, phân loại hệ thống, nghĩa vụ theo khu vực và mốc thời hạn.

## Bài tập

1. Đọc Quy định 2024/1689 và Bộ Quy tắc Thực hành GPAI. Nêu ba nghĩa vụ áp dụng chung cho nhà cung cấp GPAI và ba nghĩa vụ tăng thêm đối với GPAI rủi ro hệ thống.
2. Một công ty Hoa Kỳ vận hành hệ thống trên hạ tầng EU và phục vụ người dùng Hàn Quốc. Xác định điều kiện áp dụng quy định ở ba nơi và nghĩa vụ cho từng vấn đề.
3. Viết lập luận ủng hộ và phản đối phạm vi tập trung an ninh của viện Anh. Nêu giả định chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* của từng lập luận.
4. Xác định hai thay đổi chính sách định lượng được nếu Hoa Kỳ ưu tiên định hướng tăng trưởng của CAISI so với giai đoạn 2022–2024.
5. Xác định khi nào nhà cung cấp vùng Vịnh San Francisco có thể phải cử đại diện tại Hàn Quốc và điều đó ảnh hưởng thế nào đến vận hành.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| EU AI Act | Đạo luật AI EU | Khung chung phân loại rủi ro, có hiệu lực tháng 8/2024 |
| GPAI | AI đa dụng | Nhóm mô hình đa dụng, có nghĩa vụ bổ sung khi mang rủi ro hệ thống |
| Article 50 | Nghĩa vụ minh bạch | Thông báo, đánh dấu và gắn nhãn theo phạm vi điều khoản |
| UK AISI | AI Security Institute | Viện của Anh đổi tên tháng 2/2025 |
| CAISI | Trung tâm tiêu chuẩn và đổi mới AI | Cơ quan tại NIST được tái lập tháng 6/2025 |
| Korean AI Framework Act | Đạo luật Cơ bản về AI của Hàn Quốc | Luật do MSIT thực hiện, có hiệu lực tháng 1/2026 |
| Systemic-risk GPAI | GPAI có rủi ro hệ thống | Nhóm có nghĩa vụ tăng thêm, với ngưỡng suy đoán trên $10^{25}$ FLOP |

## Đọc thêm

- Văn bản và lịch của Đạo luật AI EU. [EU AI Act text (Regulation 2024/1689)](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai)
- Ba chương của bộ quy tắc GPAI. [GPAI Code of Practice (10 July 2025)](https://digital-strategy.ec.europa.eu/en/library/final-version-general-purpose-ai-code-practice)
- Trang chính thức của viện tại Anh. [UK AI Security Institute (renamed Feb 2025)](https://www.gov.uk/government/organisations/ai-security-institute)
- Phân tích khung Hàn Quốc. [CSET — South Korea AI Framework Act Analysis (2025)](https://cset.georgetown.edu/publication/south-korea-ai-law-2025/)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/watermarking-synthid-stable-signature-c2pa) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/echoleak-cves-for-ai)
