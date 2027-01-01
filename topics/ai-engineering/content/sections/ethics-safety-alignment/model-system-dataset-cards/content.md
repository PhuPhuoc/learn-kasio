---
schema: 1
id: model-system-dataset-cards
legacyId: phase-18-ethics-safety-alignment/26-model-system-dataset-cards
title: Model Card, System Card và tài liệu bộ dữ liệu
order: 26
numLabel: "26"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn, sinh ba dạng hồ sơ)
prereq: Phase 18, Bài 18 và 24
summary: Model Card của Mitchell và cộng sự (2019) là hồ sơ tóm tắt mô hình, gồm
  dữ liệu huấn luyện, phân tích định lượng tách theo nhóm, cân nhắc đạo đức và
  giới hạn. Datasheets for Datasets của Gebru và cộng sự ghi động cơ, thành
  phần, thu thập, gắn nhãn, phân phối và duy trì. Data Cards của Pushkarna và
  cộng sự (2022) phân lớp thông tin theo ba mức độ chi tiết. System Card mô tả
  toàn hệ thống từ mô hình, bảo vệ đến bối cảnh triển khai. Các hướng phát triển
  2024–2025 gồm sinh hồ sơ tự động, chứng thực kiểm chứng được, báo cáo carbon
  và nước, cùng hồ sơ phục vụ quy định.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md
---

## Mục tiêu học tập

- Mô tả Model Card của Mitchell và cộng sự và Datasheet của Gebru và cộng sự.
- Trình bày ba mức độ chi tiết trong Data Cards.
- Mô tả phạm vi đầu-cuối của System Card.
- Nêu ba hướng phát triển về tự động hóa, chứng thực và bền vững.

## Vấn đề

Cả quy định ở Bài 24 và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* an toàn phòng lab ở Bài 18 đều cần tài liệu. Model Card ghi những gì biết về mô hình. Datasheet ghi những gì biết về dữ liệu. System Card ghi những gì biết về hệ thống được triển khai. Tự động hóa và chứng thực hướng tới việc tăng độ bao phủ và độ tin cậy khi các định dạng này được áp dụng.

## Khái niệm

### Model Card (Mitchell và cộng sự, 2019)

Các phần chính:

- Thông tin về mô hình và mục đích sử dụng.
- Yếu tố nhân khẩu học hoặc môi trường liên quan đến đánh giá.
- Chỉ số, dữ liệu đánh giá và dữ liệu huấn luyện.
- Phân tích định lượng tách theo các yếu tố.
- Cân nhắc đạo đức, giới hạn và khuyến nghị.

Bài học dẫn khảo sát năm 2023 của Oreamuno và cộng sự với con số 0,3% model card trên Hugging Face ghi cân nhắc đạo đức trong mẫu khảo sát. Cần đọc con số theo phạm vi và thời điểm của khảo sát.

### Datasheets for Datasets (Gebru và cộng sự, 2018)

Lấy cảm hứng từ bảng thông số linh kiện điện tử. Tài liệu nêu động cơ, thành phần, quy trình thu thập, quy trình gắn nhãn nếu có, mục đích sử dụng dự kiến, hạn chế và rủi ro, cùng cách phân phối và duy trì. Công trình xuất bản ở CACM năm 2021. Đây là tài liệu đầu vào để Model Card mô tả dữ liệu huấn luyện chính xác.

### Data Cards (Pushkarna và cộng sự, Google, 2022)

- **Telescopic:** Tóm tắt toàn cảnh cho người không chuyên.
- **Periscopic:** Chi tiết trung gian cho người làm ML.
- **Microscopic:** Chi tiết đến mức đặc trưng cho người kiểm toán.

Cùng tài liệu có thể phục vụ nhiều nhóm độc giả, mỗi nhóm đi vào mức chi tiết phù hợp với vai trò của họ.

### System Card

Phạm vi gồm mô hình, lớp an toàn và bối cảnh triển khai. Các phần thường gặp là năng lực bảo mật, kiểm soát prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection, phát hiện rò rỉ dữ liệu, mức phù hợp với giá trị đã nêu và quy trình ứng phó sự cố. Bài gốc liên hệ với công trình của Sidhpurwala, tài liệu minh bạch cấp hệ thống của Meta và “Blueprints of Trust”, củng cố vai trò bổ sung của System Card trong lớp triển khai.

### Phát triển năm 2024–2025

- **CardGen (Liu và cộng sự, 2024):** Dùng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* sinh Model Card. Trong thí nghiệm được bài gốc dẫn, một số trường theo mẫu Mitchell được trình bày khách quan hơn hồ sơ viết tay được so sánh.
- **Mức tải xuống (Liang và cộng sự, 2024):** Hồ sơ chi tiết tương quan với mức tải cao hơn, được bài gốc dẫn tới 29% trên Hugging Face.
- **Laminator (Duddu và cộng sự, 2024):** Dùng môi trường thực thi tin cậy (TEE) hay chữ ký để gắn chứng thực có thể xác minh cho một tuyên bố đánh giá.
- **Bền vững (Jouneaux và cộng sự, 2025):** Thêm thông tin phát thải, nước, năng lượng tính toán và tiêu chuẩn ISO liên quan.
- **Tài liệu phục vụ pháp lý:** Tiêu chuẩn mẫu và trường minh bạch của Bộ Quy tắc Thực hành GPAI hỗ trợ nhà cung cấp chứng minh tuân thủ.

### Vị trí trong Phase 18

Bài 24–25 nói về quy định và CVE. Bài 26 chuyển sang tài liệu. Bài 27 bàn về quản trị dữ liệu huấn luyện, là nguồn cho Datasheet. Bài 28 nêu hệ sinh thái tạo các phép đánh giá được viện dẫn trong hồ sơ.

![Bằng chứng chảy qua ba loại hồ sơ](assets/26-model-system-dataset-cards.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/model-system-dataset-cards/code/main.py) sinh một Model Card, một Datasheet và một System Card cho triển khai toy. So sánh phạm vi và cấu trúc tiêu chuẩn của từng loại.

## Đưa vào sử dụng

[`outputs/skill-card-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/model-system-dataset-cards/outputs/skill-card-audit.md) rà mức bao phủ các phần, việc phân tách kết quả định lượng và sự hiện diện của chứng thực kiểm chứng được.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/model-system-dataset-cards/code/main.py). Xem ba tài liệu sinh ra, chỉ ra trường còn ở dạng giữ chỗ và nêu bằng chứng để làm rõ từng trường.
2. Mở rộng Model Card với phân tích định lượng tách theo hai nhóm nhân khẩu học, liên hệ Bài 20.
3. Đọc Oreamuno và cộng sự (2023) về mức 0,3% mà bài nêu. Đề xuất thay đổi cấu trúc giúp người viết thường xuyên ghi cân nhắc đạo đức hơn.
4. Thiết kế một trường Model Card chứa chứng thực mật mã cho kết quả đánh giá. Mô tả công việc của bên xác minh theo tinh thần Laminator.
5. Viết System Card cho dự án trước đây hoặc hệ thống giả định. Chỉ ra phần có giá trị nhất cho kiểm toán bên thứ ba.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| Model Card | Hồ sơ mô hình | Tài liệu chuẩn về mục đích, dữ liệu, đánh giá và giới hạn của mô hình |
| Datasheet | Bảng thông tin dữ liệu | Tài liệu chuẩn về nguồn, thành phần và vòng đời dữ liệu |
| Data Card | Hồ sơ dữ liệu phân tầng | Tài liệu dữ liệu theo ba mức chi tiết |
| System Card | Hồ sơ hệ thống | Tài liệu đầu-cuối về hệ thống và lớp an toàn |
| Boundary object | Tài liệu phục vụ nhiều vai trò | Cùng tài liệu đáp ứng nhu cầu khác nhau của các bên |
| Verifiable attestation | Chứng thực kiểm chứng được | Bằng chứng dựa trên mật mã hoặc TEE gắn với tuyên bố |
| Sustainability field | Trường bền vững | Báo cáo carbon, nước hoặc năng lượng |

## Đọc thêm

- Mẫu Model Card nền tảng. [Mitchell et al. — Model Cards for Model Reporting (arXiv:1810.03993, FAT* 2019)](https://arxiv.org/abs/1810.03993)
- Bài báo Datasheets. [Gebru et al. — Datasheets for Datasets (CACM 2021, arXiv:1803.09010)](https://arxiv.org/abs/1803.09010)
- Hồ sơ dữ liệu nhiều lớp. [Pushkarna et al. — Data Cards (Google 2022)](https://arxiv.org/abs/2204.01075)
- Khung System Card. [Sidhpurwala et al. — Blueprints of Trust (arXiv:2509.20394)](https://arxiv.org/abs/2509.20394)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/echoleak-cves-for-ai) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/data-provenance-training-governance)
