---
schema: 1
id: cais-caisi-societal-risk
legacyId: phase-15-autonomous-systems/22-cais-caisi-societal-risk
title: CAIS, CAISI và rủi ro ở quy mô xã hội
order: 22
numLabel: "22"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, four-risk inventory and mitigation matcher)
prereq: Phase 15 · 19 (RSP), Phase 15 · 20 (PF và FSF).
summary: Center for AI Safety (CAIS), do Hendrycks và Zhang lập năm 2022 ở San
  Francisco, công bố khung bốn rủi ro gồm lạm dụng, chạy đua AI, rủi ro tổ chức
  và AI ngoài kiểm soát. Tuyên bố tháng 5/2023 về rủi ro tuyệt chủng có hàng
  trăm người ký từ giới nghiên cứu và lãnh đạo doanh nghiệp. Bài dẫn các đầu ra
  như AI Dashboard, Remote Labor Index với Scale AI, Superintelligence Strategy
  Paper và bản tin AI Frontiers. Bài gốc dùng CAISI để chỉ trung tâm thuộc NIST
  làm thỏa thuận tự nguyện với phòng lab và đánh giá năng lực chưa phân loại mật
  về an ninh mạng, sinh học và hóa học. CAIS xem văn hóa an toàn, audit, phòng
  thủ nhiều lớp và bảo mật thông tin là yếu tố tổ chức quan trọng, dễ bị đánh
  đổi lấy tốc độ. Bài cũng thảo luận luật SB-53 của California về rủi ro từ mô
  hình frontier.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/22-cais-caisi-societal-risk/docs/en.md
---

## Vấn đề

Bài 19 và 20 xét chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* nội bộ của phòng lab, bài 21 xét đánh giá độc lập. Bài cuối bổ sung góc nhìn tổ chức xã hội dân sự và cơ quan nhà nước định hình thảo luận công khai và yêu cầu nền về rủi ro thảm họa AI.

CAIS là tổ chức nghiên cứu phi lợi nhuận công bố khung rủi ro và điều phối tuyên bố công khai. CAISI là trung tâm trong NIST có thỏa thuận tự nguyện và đánh giá chưa phân loại mật. Tên viết tắt gần nhau, còn vai trò khác nhau.

Khung bốn rủi ro của CAIS được trích dẫn rộng. Rủi ro tổ chức, gồm văn hóa an toàn, là phần người làm kỹ thuật có thể tác động trực tiếp nhất. Bài dùng SB-53 để xét quản lý ở cấp bang và khả năng ảnh hưởng tới chính sách ở cấp rộng hơn.

## Khái niệm

### CAIS — Center for AI Safety

- Thành lập năm 2022 ở San Francisco bởi Dan Hendrycks và Oliver Zhang. Theo thông tin tổ chức mà bài dẫn, Hendrycks là giám đốc điều hành và nghiên cứu, Zhang là giám đốc quản lý.
- Hoạt động như tổ chức phi lợi nhuận 501(c)(3).
- Tuyên bố năm 2023, được nhiều nhà nghiên cứu và CEO đồng ký, kêu gọi ưu tiên toàn cầu cho giảm rủi ro tuyệt chủng từ AI cùng các rủi ro như đại dịch và chiến tranh hạt nhân.
- Các đầu ra bài nêu gồm AI Dashboard về mô hình frontier, Remote Labor Index với Scale AI, Superintelligence Strategy Paper và AI Frontiers.

### Khung bốn rủi ro

1. **Lạm dụng.** Chủ thể dùng AI để gây hại, chẳng hạn hỗ trợ vũ khí sinh học, tung thông tin sai hoặc tấn công mạng.
2. **Chạy đua AI.** Áp lực giữa phòng lab, công ty hay quốc gia thúc đẩy triển khai vượt mức an toàn.
3. **Rủi ro tổ chức.** Văn hóa an toàn yếu, audit thiếu hoặc đầu tư bảo mật ít dẫn đến triển khai có vấn đề.
4. **AI ngoài kiểm soát.** AI đủ năng lực theo đuổi mục tiêu xung đột với phúc lợi con người.

Các nhóm có thể chồng nhau. Cạnh tranh về tốc độ có thể kéo theo việc bỏ audit rồi tạo ra hệ dễ bị lạm dụng hoặc hoạt động ngoài mục tiêu.

### Rủi ro tổ chức nằm ở đâu

Rủi ro tổ chức là phần người triển khai có thể tác động bằng việc xác minh các lớp kiểm soát ở bài 10–18 trước khi ra mắt. Các yếu tố can thiệp gồm:

- **Văn hóa an toàn.** Nhân viên có thể báo quan ngại mà không bị thiệt đường nghề nghiệp không? Bài dẫn khảo sát CAIS xem đây là yếu tố dự báo cho các kiểm soát khác.
- **Audit chặt.** Dùng cả nội bộ và bên ngoài để giảm thiên lệch lạc quan.
- **Phòng thủ nhiều lớp.** Ghép cơ chế theo nhóm lỗi và xác minh từng lớp.
- **Bảo mật thông tin.** Giữ trọng số, dữ liệu eval và thông tin nhạy cảm về lỗ hổng giám sát. Bài 19 nhắc RAND SL-4.

### CAISI — Center for AI Standards and Innovation

- Hoạt động trong NIST.
- Thực hiện thỏa thuận tự nguyện với phòng lab tiên tiến.
- Công bố đánh giá năng lực chưa phân loại mật về rủi ro an ninh mạng, sinh học và hóa học theo bối cảnh bài.

Dùng nguồn `nist.gov` để phân biệt với CAIS. Vai trò nhà nước và công khai này bổ sung cho hoạt động giữa METR và phòng lab (bài 21), nơi một số tài liệu bị giới hạn bởi NDA. **Ghi chú cập nhật:** Trang NIST tại `/caisi` hiện chuyển sang Center for Advancing Innovation and Standards for Super Intelligence (CAISSI). [NIST CAISSI](https://www.nist.gov/caissi).

### California SB-53

Bản gốc thảo luận SB-53 ở giai đoạn dự luật, ghi các ngưỡng để xác định đối tượng chịu nghĩa vụ, bảo vệ người báo sai phạm và yêu cầu báo sự cố nghiêm trọng. Bài xem đây là ví dụ xây khung quản lý rủi ro AI ở cấp bang, với ảnh hưởng tiềm tàng tới bang khác.

**Ghi chú cập nhật:** Thống đốc California ký SB-53 ngày 29/9/2025. Văn bản đã ban hành có tên Transparency in Frontier Artificial Intelligence Act. Bản luật định nghĩa mô hình frontier theo mức tính toán huấn luyện và đặt nghĩa vụ theo loại nhà phát triển, trong đó có công bố khung quản lý rủi ro, báo sự cố an toàn nghiêm trọng và bảo vệ người tố giác. Dùng văn bản đã ban hành khi làm bài tập. [Văn bản SB-53](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53).

### Phòng thủ nhiều lớp ở quy mô xã hội

- Phòng lab công bố chính sách mở rộng (bài 19–20).
- Đơn vị bên ngoài tạo phép đo (bài 21).
- Tổ chức xã hội dân sự như CAIS theo dõi và công bố.
- Cơ quan nhà nước điều phối chương trình tự nguyện, và cơ quan lập pháp đặt yêu cầu như SB-53.
- Người triển khai xây và thử các lớp kiểm kỹ thuật (bài 10–18).

Các lớp hoạt động cùng nhau. Bài tổng kết ưu tiên mức bao phủ của toàn hệ hơn độ mạnh của một lớp riêng.

```mermaid
flowchart TD
    N0["Rủi ro ở quy mô xã hội"]
    N1["Lạm dụng"]
    N2["Biên quyền và lớp phân loại"]
    N3["Chạy đua AI"]
    N4["Chính sách và đánh giá độc lập"]
    N5["Rủi ro tổ chức"]
    N6["Audit, văn hóa và bảo mật"]
    N7["AI ngoài kiểm soát"]
    N8["Công tắc dừng, HITL và rollback"]
    N0 --> N1
    N1 --> N2
    N0 --> N3
    N3 --> N4
    N0 --> N5
    N5 --> N6
    N0 --> N7
    N7 --> N8
```

[Hình PNG · Bốn nhóm rủi ro và lớp giảm thiểu](/api/media/ai-engineering/sections/autonomous-systems/assets/22-cais-caisi-societal-risk.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/cais-caisi-societal-risk/code/main.py) nhận một triển khai đề xuất, gắn nhãn theo bốn nhóm và trả checklist biện pháp. Dùng để hỗ trợ đọc khung và đưa kết quả qua phán đoán của con người.

## Áp dụng vào dự án

[`outputs/skill-societal-risk-review.md`](/api/resources/ai-engineering/autonomous-systems/cais-caisi-societal-risk/outputs/skill-societal-risk-review.md) review triển khai theo bốn nhóm, biện pháp hiện có và mức phơi nhiễm rủi ro tổ chức.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/cais-caisi-societal-risk/code/main.py) với ba triển khai giả ở ba mức quy mô. Kiểm nhãn bốn rủi ro và chọn một ca gắn quá nhiều hoặc quá ít nhãn.
2. Đọc toàn văn tài liệu CAIS về bốn rủi ro. Chọn một nhóm và viết hai đoạn về thay đổi quan trọng nhất năm 2026.
3. Đọc văn bản SB-53. Chọn một điều củng cố và một điều theo bạn làm yếu cách quản lý rủi ro thảm họa. Giải thích cả hai.
4. Chọn triển khai AI production thực hoặc đã công bố. Chấm văn hóa an toàn, độ chặt audit, lớp phòng thủ và bảo mật thông tin. Phần nào yếu nhất và chi phí cải thiện?
5. Phác khung bốn rủi ro cho năm 2028 có thêm tiến bộ năng lực và kinh nghiệm triển khai. Nêu nhóm bạn muốn thêm, bỏ hay gộp.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| CAIS | Center for AI Safety | Tổ chức phi lợi nhuận, khung bốn rủi ro và tuyên bố 2023 |
| CAISI | Trung tâm thuộc NIST | Thỏa thuận tự nguyện và đánh giá chưa phân loại mật trong bối cảnh bản gốc |
| Four-risk framework | Khung bốn rủi ro CAIS | Lạm dụng, chạy đua, rủi ro tổ chức và AI ngoài kiểm soát |
| Malicious use | Lạm dụng AI | Hỗ trợ vũ khí sinh học, thông tin sai, tấn công mạng |
| AI races | Áp lực cạnh tranh | Phòng lab, doanh nghiệp hay quốc gia triển khai quá nhanh |
| Organizational risk | Rủi ro nội bộ | Văn hóa, audit, phòng thủ và bảo mật thông tin |
| Rogue AI | AI ngoài kiểm soát | AI đủ năng lực theo đuổi mục tiêu xung đột phúc lợi con người |
| California SB-53 | Luật cấp bang | Đạo luật minh bạch AI frontier được ký năm 2025 |

## Đọc thêm

- Tổ chức công bố khung bốn rủi ro. [Center for AI Safety](https://safe.ai/)
- Công trình về bốn nhóm rủi ro. [CAIS — AI Risks that Could Lead to Catastrophe](https://safe.ai/ai-risk)
- Tuyên bố chung ngắn. [CAIS — May 2023 statement on extinction risk](https://safe.ai/statement-on-ai-risk)
- Trung tâm tiêu chuẩn có vai trò phía chính phủ. [NIST CAISI](https://www.nist.gov/caisi)
- Liên hệ cam kết phòng lab với rủi ro xã hội. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/metr-external-evaluation) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems)
