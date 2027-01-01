---
schema: 1
id: compliance-frameworks
legacyId: phase-17-infrastructure-and-production/26-compliance-frameworks
title: Tuân thủ — SOC 2, HIPAA, GDPR, PCI-DSS, EU AI Act, ISO 42001
order: 26
numLabel: "26"
durationMin: 60
type: Học
language: (Python tùy chọn — tuân thủ là chính sách + quy trình, không phải mã)
prereq: Phase 17 · 25 (Bảo mật), Phase 17 · 13 (Khả năng quan sát)
summary: "Bao phủ đa khung là yêu cầu tối thiểu (table stakes) cho các thương vụ
  doanh nghiệp năm 2026. **EU AI Act**: có hiệu lực từ ngày 1 tháng 8 năm 2024.
  Hầu hết các yêu cầu rủi ro cao được thực thi từ ngày 2 tháng 8 năm 2026. Mức
  phạt lên tới €15M hoặc 3% doanh thu toàn cầu hằng năm cho các nghĩa vụ hệ
  thống rủi ro cao (Điều 99(4)); lên tới €35M hoặc 7% cho các hành vi AI bị cấm
  (Điều 99(3)). Áp dụng toàn cầu nếu phục vụ người dùng EU. **Colorado AI Act**:
  có hiệu lực ngày 30 tháng 6 năm 2026 (bị hoãn từ tháng 2 năm 2026 bởi
  SB25B-004) — đánh giá tác động cho hệ thống rủi ro cao, quyền kháng nghị quyết
  định AI. Virginia tương tự cho tín dụng/việc làm/nhà ở/giáo dục. **SOC 2 Type
  II**: yêu cầu thực tế (de facto) của doanh nghiệp B2B về AI (Type II, không
  phải Type I, đối với fintech). **GDPR**: khoản phạt đặc thù AI lớn nhất được
  ghi nhận là €30,5M đối với Clearview AI (cơ quan bảo vệ dữ liệu Hà Lan, tháng
  9 năm 2024); Garante của Ý đã ban hành mức phạt €15M đối với OpenAI vào tháng
  12 năm 2024 (sau đó bị lật lại khi kháng cáo vào tháng 3 năm 2026). Việc biên
  tập thông tin cá nhân (PII) theo thời gian thực tại tầng suy luận là tiêu
  chuẩn có thể bào chữa được; dọn dẹp sau xử lý không đủ. **HIPAA**: ràng buộc
  trong lĩnh vực y tế — không thể gửi PHI tới các dịch vụ AI bên ngoài nếu không
  có BAA. **PCI-DSS**: việc bao phủ tầng tương tác AI đòi hỏi cấu hình + thỏa
  thuận hợp đồng, không tự động có. **ISO 42001**: tiêu chuẩn quản trị AI đang
  nổi lên, ngày càng là yêu cầu mua sắm song hành với ISO 27001. Hồ sơ tham
  chiếu: OpenAI duy trì SOC 2 Type 2, ISO/IEC 27001:2022, ISO/IEC 27701:2019,
  GDPR/CCPA/HIPAA (BAA)/FERPA, PCI-DSS cho các thành phần thanh toán của
  ChatGPT. Ánh xạ đa khung giúp giảm sự mệt mỏi khi kiểm toán: kiểm soát truy
  cập ánh xạ qua ISO 27001 A.5.15-5.18, GDPR Điều 32, HIPAA §164.312(a)."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md
---

## Mục tiêu học tập

- Liệt kê bảy khung năm 2026 liên quan đến sản phẩm LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và ghép mỗi khung với một phân khúc khách hàng.
- Trích dẫn mốc thời gian thực thi EU AI Act (có hiệu lực tháng 8 năm 2024; thực thi rủi ro cao tháng 8 năm 2026) và mức trần phạt hai tầng (€15M / 3% cho nghĩa vụ rủi ro cao, €35M / 7% cho hành vi bị cấm).
- Giải thích vì sao dọn dẹp PII sau xử lý không đủ cho GDPR và nêu việc biên tập theo thời gian thực ở tầng suy luận là tiêu chuẩn có thể bào chữa được.
- Mô tả ánh xạ kiểm soát giữa các khung (ví dụ: kiểm soát truy cập ánh xạ tới ISO 27001 A.5.15-5.18 + GDPR Điều 32 + HIPAA §164.312(a)).

## Vấn đề

Bộ phận mua sắm của một khách hàng doanh nghiệp yêu cầu SOC 2 Type II, GDPR, HIPAA BAA, ISO 27001 và "tuyên bố tuân thủ EU AI Act." Nhóm của bạn có SOC 2 Type I. Bạn còn sáu tháng nữa là đến Type II và chưa bắt đầu hồ sơ Điều 30 GDPR.

Bao phủ đa khung không phải là vấn đề của LLM — đó là vấn đề của doanh nghiệp phần mềm dạng dịch vụ (SaaS), với các lớp bổ sung đặc thù cho LLM. Các nhóm mua sắm năm 2026 muốn một ma trận *(chú thích: bảng số xếp theo hàng và cột)* với mỗi hàng là một khung và mỗi cột là một kiểm soát, không phải một tệp PDF.

## Khái niệm

### Bảy khung

| Khung | Phạm vi | Yêu cầu đặc thù cho LLM |
|-----------|-------|--------------------------|
| SOC 2 Type II | Chuẩn cơ sở B2B SaaS | Kiểm soát quy trình được kiểm toán trong 6-12 tháng |
| HIPAA | Y tế Hoa Kỳ | Yêu cầu BAA; PHI không thể rời khỏi hạ tầng nếu không có thỏa thuận đã ký |
| GDPR | Người dùng EU | Biên tập PII theo thời gian thực; quyền của chủ thể dữ liệu; hồ sơ Điều 30 |
| PCI-DSS | Dữ liệu thanh toán | Cấu hình + hợp đồng cho AI tiếp xúc với thanh toán |
| EU AI Act | Phục vụ người dùng EU | Phân loại tầng rủi ro; hệ thống rủi ro cao: đánh giá hợp quy, tài liệu, ghi nhật ký |
| Colorado AI Act | Phục vụ cư dân CO | Đánh giá tác động; quyền kháng nghị |
| ISO 42001 | Quản trị AI | Đang nổi lên; đi kèm với ISO 27001 |

### Mốc thời gian EU AI Act

- 1 tháng 8 năm 2024: có hiệu lực.
- 2 tháng 2 năm 2025: thực thi đối với các hành vi AI bị cấm.
- 2 tháng 8 năm 2026: thực thi đối với hệ thống rủi ro cao (đánh giá hợp quy, tài liệu, ghi nhật ký).
- Tháng 8 năm 2027: hệ thống rủi ro cao trong các sản phẩm thuộc pháp luật hài hòa.

Các tầng rủi ro: Không thể chấp nhận (bị cấm), Rủi ro cao (hợp quy + ghi nhật ký), Rủi ro hạn chế (minh bạch), Rủi ro tối thiểu (không ràng buộc). Hầu hết SaaS LLM B2B thuộc rủi ro hạn chế; rủi ro cao xuất hiện trong lĩnh vực việc làm, tín dụng, giáo dục, thực thi pháp luật, di cư và các dịch vụ thiết yếu.

Mức phạt (Điều 99): lên tới €15M hoặc 3% doanh thu toàn cầu hằng năm cho vi phạm nghĩa vụ hệ thống rủi ro cao (Điều 99(4)); lên tới €35M hoặc 7% cho các hành vi AI bị cấm (Điều 99(3)); áp dụng mức cao hơn.

### GDPR — biên tập theo thời gian thực là tiêu chuẩn

Dọn dẹp sau xử lý (biên tập PII sau khi LLM đã thấy dữ liệu) không phải là lập trường có thể bào chữa được — mô hình đã thấy dữ liệu rồi. Biên tập theo thời gian thực ở tầng suy luận là tiêu chuẩn năm 2026:

- Nhận dạng thực thể trước lời gọi LLM.
- Phân token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* nhất quán (cách tiếp cận của Mesh) giữ nguyên ngữ nghĩa.
- Chỉ lưu prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* đã biên tập + dữ liệu thô có sự đồng ý.

Thực thi gần đây: €30,5M đối với Clearview AI (cơ quan bảo vệ dữ liệu Hà Lan, tháng 9 năm 2024) là khoản phạt GDPR đặc thù AI lớn nhất được ghi nhận cho đến nay; €15M đối với OpenAI (Garante của Ý, tháng 12 năm 2024) là khoản phạt đặc thù LLM lớn nhất, dù đã bị lật lại khi kháng cáo vào tháng 3 năm 2026 và phán quyết vẫn đang được xem xét thêm. Các tuyên bố về xử lý sau cùng đã thất bại trong kiểm toán.

### HIPAA — BAA không phải tùy chọn

Bạn không thể gửi PHI tới các dịch vụ AI bên ngoài nếu không có Thỏa thuận Đối tác Kinh doanh (Business Associate Agreement) đã ký. Cả ba nền tảng LLM của các nhà cung cấp đám mây lớn (Bedrock, Azure OpenAI, Vertex) đều cung cấp BAA. API trực tiếp của OpenAI cung cấp BAA. API trực tiếp của Anthropic cung cấp BAA. Hãy xác nhận trước khi gửi PHI.

### SOC 2 Type II

Type I: kiểm soát được thiết kế và ghi nhận thành tài liệu.
Type II: kiểm soát vận hành hiệu quả trong 6-12 tháng.

Mua sắm B2B năm 2026 mặc định yêu cầu Type II. Type I là bước khởi đầu; Type II là cánh cổng.

Các yếu tố thúc đẩy kiểm toán phổ biến: nhật ký truy cập (ai đã thấy gì), quản lý thay đổi (cách thức triển khai), đánh giá rủi ro (hằng quý), ứng phó sự cố (đã được kiểm thử chưa?). Nhật ký kiểm toán từ Phase 17 · 25 có thể tái sử dụng trực tiếp.

### Ánh xạ đa khung

Một chính sách kiểm soát truy cập thỏa mãn nhiều kiểm soát của các khung:

| Kiểm soát | Các khung |
|---------|-----------|
| Ghi nhật ký truy cập | ISO 27001 A.5.15-5.18, GDPR Điều 32, HIPAA §164.312(a) |
| Quản lý thay đổi | ISO 27001 A.8.32, PCI DSS Yêu cầu 6, phạm vi thông báo vi phạm HIPAA |
| Mã hóa khi truyền | ISO 27001 A.8.24, GDPR Điều 32, HIPAA §164.312(e) |
| Quản lý bí mật | ISO 27001 A.8.19, PCI DSS Yêu cầu 8, SOC 2 CC6.1 |

Các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tuân thủ (Drata, Vanta, Secureframe) tự động hóa ánh xạ này. Ở quy mô lớn, chi phí là đáng bỏ ra.

### ISO 42001 — đang nổi lên

Được công bố cuối năm 2023. Ngày càng là yêu cầu mua sắm song hành với ISO 27001. Khung quản trị AI bao gồm quản lý rủi ro, chất lượng dữ liệu, tính minh bạch và giám sát của con người.

### Hồ sơ tham chiếu của OpenAI

OpenAI duy trì SOC 2 Type 2, ISO/IEC 27001:2022, ISO/IEC 27701:2019, GDPR/CCPA/HIPAA (BAA)/FERPA, PCI-DSS cho các thành phần thanh toán của ChatGPT. Đó gần như là yêu cầu tối thiểu cho doanh nghiệp năm 2026.

### Những con số bạn nên nhớ

- Mức phạt EU AI Act: lên tới €15M / 3% (nghĩa vụ rủi ro cao, Điều 99(4)); lên tới €35M / 7% (hành vi bị cấm, Điều 99(3)).
- Thực thi EU AI Act với rủi ro cao: 2 tháng 8 năm 2026.
- Khoản phạt GDPR đặc thù AI lớn nhất được ghi nhận: €30,5M, Clearview AI (cơ quan bảo vệ dữ liệu Hà Lan, tháng 9 năm 2024).
- Khoản phạt GDPR đặc thù LLM lớn nhất: €15M, OpenAI (Garante của Ý, tháng 12 năm 2024; bị lật lại khi kháng cáo tháng 3 năm 2026).
- Thời gian SOC 2 Type II: 6-12 tháng vận hành các kiểm soát.
- Ngày hiệu lực Colorado AI Act: 30 tháng 6 năm 2026 (bị hoãn từ tháng 2 năm 2026 bởi SB25B-004).

![Sơ đồ minh họa](assets/26-compliance-frameworks.png)

## Dùng thử

`code/main.py` là một bảng tính ánh xạ tuân thủ bằng Python — đưa vào một kiểm soát, nó liệt kê các khung mà kiểm soát đó thỏa mãn.

## Triển khai

Bài học này tạo ra `outputs/skill-compliance-matrix.md`. Đưa vào phân khúc khách hàng và khu vực địa lý, nó chỉ rõ các khung và kiểm soát bắt buộc.

## Bài tập

1. Khách hàng doanh nghiệp đầu tiên của bạn yêu cầu SOC 2 Type II, HIPAA BAA và tuyên bố EU AI Act. Đâu là trạng thái tuân thủ tối thiểu khả thi để thắng thương vụ?
2. Phân loại ba sản phẩm LLM giả định theo các tầng rủi ro EU AI Act. Điều gì thay đổi ở mức rủi ro cao?
3. Bạn vô tình gửi PHI tới một nhà cung cấp không có BAA. Hãy trình bày các bước ứng phó sự cố.
4. Lập luận xem ISO 42001 có "cần thiết vào năm 2026" đối với một nhà cung cấp AI tầm trung hay không.
5. Ánh xạ các trường nhật ký kiểm toán LLM của bạn (Phase 17 · 25) tới ít nhất ba kiểm soát của các khung.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Ý nghĩa thực sự |
|------|----------------|------------------------|
| SOC 2 Type II | "kiểm soát được kiểm toán" | Các kiểm soát vận hành trong 6-12 tháng, được bên độc lập xác nhận |
| HIPAA BAA | "hợp đồng y tế" | Thỏa thuận Đối tác Kinh doanh; bắt buộc đối với PHI |
| GDPR | "quyền riêng tư EU" | Biên tập PII theo thời gian thực là tiêu chuẩn có thể bào chữa được năm 2026 |
| EU AI Act | "các quy tắc AI của EU" | Thực thi rủi ro cao tháng 8 năm 2026; €15M / 3% (nghĩa vụ rủi ro cao) — €35M / 7% (hành vi bị cấm) |
| Colorado AI Act | "luật AI cấp bang của Hoa Kỳ" | Có hiệu lực ngày 30 tháng 6 năm 2026 (bị hoãn bởi SB25B-004); đánh giá tác động |
| ISO 42001 | "quản trị AI" | Khung đang nổi lên cho rủi ro AI + tính minh bạch |
| ISO 27001 | "ISMS bảo mật" | Chuẩn cơ sở của Hệ thống Quản lý An toàn Thông tin |
| Đánh giá hợp quy | "bộ tài liệu EU AI" | Yêu cầu rủi ro cao: tài liệu, kiểm thử, ghi nhật ký |
| Ánh xạ đa khung | "một kiểm soát, nhiều khung" | Một chính sách thỏa mãn nhiều kiểm soát của các khung |

## Đọc thêm

- [OpenAI Security and Privacy](https://openai.com/security-and-privacy/) — hồ sơ tuân thủ tham chiếu.
- [GuardionAI — LLM Compliance 2026: ISO 42001, EU AI Act, SOC 2, GDPR](https://guardion.ai/blog/llm-compliance-guide-iso-42001-eu-ai-act-soc2-gdpr-2026)
- [Dsalta — SOC 2 Type 2 Audit Guide 2026: 10 AI Controls](https://www.dsalta.com/resources/ai-compliance/soc-2-type-2-audit-guide-2026-10-ai-powered-controls-every-saas-team-needs)
- [EU AI Act official text](https://eur-lex.europa.eu/eli/reg/2024/1689/oj) — nguồn chính.
- [Colorado AI Act](https://leg.colorado.gov/bills/sb24-205) — nguồn chính.
- [ISO/IEC 42001:2023](https://www.iso.org/standard/81230.html) — tiêu chuẩn hệ thống quản lý AI.

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/security-secrets-audit) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/finops-llms)
