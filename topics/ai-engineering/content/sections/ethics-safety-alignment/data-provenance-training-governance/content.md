---
schema: 1
id: data-provenance-training-governance
legacyId: phase-18-ethics-safety-alignment/27-data-provenance-training-governance
title: Nguồn gốc và quản trị dữ liệu huấn luyện
order: 27
numLabel: "27"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, tạo khung tóm tắt AB 2013)
prereq: Phase 18, Bài 24 và 26
summary: Đạo luật AI EU đặt nghĩa vụ bản quyền với nhà cung cấp GPAI, trong đó
  việc tôn trọng bảo lưu quyền khai thác văn bản và dữ liệu (TDM) có thể dựa
  trên tín hiệu máy đọc được. California AB 2013 yêu cầu công bố tóm tắt dữ liệu
  huấn luyện với 12 mục. Năm 2025, các cơ quan bảo vệ dữ liệu tại Ireland, Đức
  và Anh xem xét cơ sở lợi ích hợp pháp khi huấn luyện trên nội dung công khai,
  cùng các biện pháp như minh bạch, phản đối và từ chối sử dụng. Brazil từng
  đình chỉ xử lý của Meta vào tháng 7/2024 rồi gỡ biện pháp sau kế hoạch tuân
  thủ cuối tháng 8. Vì ảnh hưởng của dữ liệu lên trọng số khó tách bỏ sau huấn
  luyện, quyết định lúc thu thập có vai trò lớn. Kiểm toán “Consent in Crisis”
  của Data Provenance Initiative ghi nhận các giới hạn truy cập web tăng nhanh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md
---

## Mục tiêu học tập

- Nêu 12 mục tóm tắt bắt buộc theo California AB 2013.
- Trình bày các trường hợp DPC Ireland, ICO Anh, Hamburg và Cologne xem xét lợi ích hợp pháp.
- Giải thích vì sao thực hiện yêu cầu xóa sau huấn luyện khó hơn xóa dữ liệu nguồn.
- Nêu phát hiện của báo cáo “Consent in Crisis”.

## Vấn đề

Quản trị dữ liệu huấn luyện là đầu vào của Model Card ở Bài 26 và nghĩa vụ ở Bài 24. Giai đoạn 2024–2025 nhấn mạnh hạ tầng từ chối sử dụng, công bố từng tập dữ liệu và đánh giá lợi ích hợp pháp với nội dung công khai trong từng trường hợp. Xử lý từ lúc thu thập giúp tránh các tình huống rất khó khắc phục sau khi huấn luyện.

## Khái niệm

### California AB 2013

Luật ký năm 2024. Hệ thống công bố từ 1/1/2022 thuộc phạm vi phải có bản tóm tắt được đăng trước hoặc vào 1/1/2026, theo điều kiện của luật. Điều 3111(a) nêu 12 mục:

1. Nguồn hoặc chủ sở hữu các tập dữ liệu.
2. Cách dữ liệu phục vụ mục đích của hệ thống AI.
3. Số điểm dữ liệu, có thể dùng khoảng chung hoặc ước tính với dữ liệu động.
4. Loại điểm dữ liệu, nhãn với dữ liệu có gắn nhãn hoặc đặc trưng tổng quát với dữ liệu còn lại.
5. Dữ liệu có bao gồm tài liệu được bảo hộ bản quyền, nhãn hiệu hoặc bằng sáng chế, hoặc hoàn toàn thuộc phạm vi công cộng hay không.
6. Dữ liệu có được mua hoặc cấp phép hay không.
7. Dữ liệu có thông tin cá nhân theo Cal. Civ. Code, Điều 1798.140(v) hay không.
8. Dữ liệu có thông tin người tiêu dùng đã tổng hợp theo Cal. Civ. Code, Điều 1798.140(b) hay không.
9. Việc làm sạch, xử lý hoặc chỉnh sửa của nhà phát triển và mục đích của các thao tác.
10. Khoảng thời gian thu thập, cùng thông báo nếu vẫn đang thu thập.
11. Ngày các tập dữ liệu được sử dụng lần đầu trong phát triển.
12. Hệ thống có dùng hoặc liên tục dùng sinh dữ liệu tổng hợp hay không.

Mục dữ liệu tổng hợp là điểm mới được bài so với Datasheets của Gebru. Sự hiện diện của thông tin cá nhân đòi hỏi đánh giá nghĩa vụ CPRA tương ứng. Điều 3111(b) liệt kê ngoại lệ cho một số trường hợp về bảo mật và toàn vẹn, vận hành máy bay và an ninh quốc gia dùng riêng cho liên bang.

### Đạo luật AI EU và bảo lưu TDM

Ngoại lệ khai thác văn bản và dữ liệu theo Chỉ thị Bản quyền EU áp dụng trong các điều kiện cụ thể, gồm tiếp cận hợp pháp và xét tín hiệu bảo lưu của chủ thể quyền ở ngoại lệ tương ứng. Chương Bản quyền của Bộ Quy tắc Thực hành GPAI đề cập tín hiệu bảo lưu máy đọc được, chẳng hạn quy tắc `robots.txt`. Tín hiệu trong siêu dữ liệu như C2PA cũng có thể hữu ích khi nằm trong một quy trình có hỗ trợ và được xác thực.

### Các quyết định và phản hồi năm 2025

- **DPC Ireland, 21/5/2025:** Trao đổi về kế hoạch của Meta với nội dung công khai do người trưởng thành chia sẻ tại EU/EEA, yêu cầu tăng thông tin và cơ chế phản đối. DPC sau đó làm rõ rằng việc trao đổi không phải quyết định xác nhận tuân thủ.
- **Tòa cấp cao khu vực Cologne, 23/5/2025:** Bác yêu cầu áp dụng lệnh khẩn cấp trong vụ liên quan đến huấn luyện của Meta. Bài gốc cũng ghi Hamburg dừng thủ tục khẩn trong bối cảnh phối hợp EU.
- **ICO Anh, 23/9/2025:** Hoan nghênh LinkedIn tăng minh bạch, đơn giản hóa opt-out và kéo dài thời gian phản đối. Cơ quan tiếp tục giám sát. DPC Ireland cũng có phản hồi về LinkedIn vào tháng 11/2025.

Các tình huống cho thấy lợi ích hợp pháp có thể được xem xét như cơ sở xử lý trong một số bối cảnh. Cần đánh giá mục đích, tính cần thiết, cân bằng quyền và biện pháp bảo vệ. Xem [tuyên bố của DPC Ireland về Meta](https://dataprotection.ie/en/news-media/latest-news/dpc-statement-meta-ai) và [tuyên bố của ICO về LinkedIn](https://cy.ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/09/our-statement-on-changes-to-linkedin-ai-data-policy/).

### ANPD Brazil (tháng 7/2024)

Ngày 2/7/2024, ANPD đình chỉ xử lý dữ liệu người dùng Brazil để huấn luyện của Meta vì lo ngại về thông tin và minh bạch. Biện pháp phòng ngừa được gỡ ngày 30/8/2024 sau khi Meta trình kế hoạch tuân thủ. Trường hợp này nhấn mạnh vai trò của thông báo và khả năng phản đối trước khi xử lý.

### Khó đảo ngược sau huấn luyện

Theo dõi bằng cookie có thể dừng trong thời gian thực. Trọng số mô hình đã huấn luyện lưu ảnh hưởng của nhiều mẫu đan xen. Xóa mẫu nguồn hiếm khi đủ để chứng minh ảnh hưởng đã biến mất. Huấn luyện lại từ bộ dữ liệu đã loại trừ mẫu là một mốc đối chứng, nhưng có chi phí cao. Các phương án một phần gồm:

- **Unlearning:** Giảm ảnh hưởng của mẫu và đánh giá bằng suy luận thành viên (Bài 22) hoặc phép đo hành vi khác.
- **Định vị bằng hàm ảnh hưởng:** Ước lượng tham số chịu ảnh hưởng đáng kể và cập nhật chọn lọc.
- **Tinh chỉnh để giảm phát lại:** Huấn luyện mô hình tránh sinh lại đầu ra liên quan đến dữ liệu.

Các phép đo chỉ hỗ trợ kết luận trong phạm vi được kiểm chứng. Quản trị lúc thu thập giúp giảm nhu cầu khắc phục về sau.

### Data Provenance Initiative

Longpre, Mahari, Lee và cộng sự khảo sát khoảng 14.000 miền web trong “Consent in Crisis” (tháng 7/2024). Họ ghi nhận các tín hiệu giới hạn truy cập và sử dụng tăng nhanh, đôi khi khác nhau giữa `robots.txt` và điều khoản dịch vụ. Phân tích giai đoạn 2023–2024 cho thấy hơn khoảng 5% token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* C4 và hơn 28% nguồn C4 quan trọng được duy trì tích cực đã bị hạn chế hoàn toàn theo cách đo của nghiên cứu. Điều này tác động đến hướng thu thập mới như cấp phép, sinh dữ liệu tổng hợp và khuyến khích tham gia. Xem [bài nghiên cứu](https://arxiv.org/abs/2407.14933).

### Vị trí trong Phase 18

Bài 26 ghi tài liệu ở cấp mô hình. Bài 27 quản trị ở cấp dữ liệu. Cả hai tạo lớp minh bạch mà hệ sinh thái ở Bài 28 tiếp tục nghiên cứu.

![Ghi nguồn và quyền trước khi huấn luyện](assets/27-data-provenance-training-governance.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/data-provenance-training-governance/code/main.py) tạo mẫu tóm tắt 12 mục cho một tập dữ liệu toy theo AB 2013. Điền các trường, rồi chỉ ra mục nào cần xem xét thêm về quyền riêng tư hoặc bản quyền.

## Đưa vào sử dụng

[`outputs/skill-provenance-check.md`](/api/resources/ai-engineering/ethics-safety-alignment/data-provenance-training-governance/outputs/skill-provenance-check.md) kiểm tra độ bao phủ 12 mục, hạ tầng opt-out, hồ sơ đánh giá cơ sở xử lý và rủi ro khó đảo ngược.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/data-provenance-training-governance/code/main.py). Tạo tóm tắt 12 mục cho dữ liệu toy và đánh dấu trường chưa đủ chi tiết.
2. Đề xuất định dạng máy đọc được cho tín hiệu bảo lưu TDM. So sánh với `robots.txt` và tín hiệu “No AI Training” trong C2PA.
3. Đọc “Consent in Crisis”. Chỉ ra ba nhóm nội dung tăng hạn chế nhanh nhất theo nghiên cứu và phân tích một hệ quả kinh tế.
4. Dựng tình huống mà lợi ích hợp pháp có thể không đủ cho huấn luyện trên nội dung công khai. Nêu cơ sở khác cần xem xét và giả định pháp lý.
5. Phác thảo bản kê nguồn dữ liệu huấn luyện liên kết các mục AB 2013 với chuỗi nguồn gốc ký theo C2PA. Nêu một trở ngại kỹ thuật và một trở ngại pháp lý.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| AB 2013 | Luật California | Công bố tóm tắt dữ liệu huấn luyện theo 12 mục |
| TDM exception | Ngoại lệ khai thác văn bản và dữ liệu | Ngoại lệ bản quyền EU với các điều kiện gồm bảo lưu quyền trong trường hợp tương ứng |
| Legitimate interest | Lợi ích hợp pháp | Cơ sở xử lý theo Điều 6 GDPR, cần đánh giá từng trường hợp |
| Opt-out signal | Tín hiệu từ chối hoặc bảo lưu | Ví dụ robots.txt, tín hiệu C2PA hoặc TDM.Reservation |
| Irreversibility | Khó đảo ngược | Khó loại bỏ ảnh hưởng chính xác của mẫu khỏi trọng số |
| Unlearning | Giảm ảnh hưởng đã học | Can thiệp sau huấn luyện và đánh giá mức loại bỏ |
| Consent in Crisis | Kiểm toán DPI | Nghiên cứu các hạn chế sử dụng dữ liệu web gia tăng |

## Đọc thêm

- Văn bản luật California về minh bạch dữ liệu huấn luyện. [California AB 2013](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240AB2013)
- Khung EU và chương Bản quyền GPAI. [EU AI Act + GPAI Code of Practice (Lesson 24)](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai)
- Kiểm toán của Data Provenance Initiative. [Longpre, Mahari, Lee et al. — Consent in Crisis (dataprovenance.org, July 2024)](https://www.dataprovenance.org/consent-in-crisis-paper)
- Bối cảnh đề xuất điều chỉnh GDPR. [IAPP — EU Digital Omnibus GDPR amendments (2025)](https://iapp.org/news/a/eu-digital-omnibus-amendments-to-gdpr-to-facilitate-ai-training-miss-the-mark)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/model-system-dataset-cards) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/alignment-research-ecosystem)
