---
schema: 1
id: watermarking-synthid-stable-signature-c2pa
legacyId: phase-18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa
title: Watermark và nguồn gốc nội dung — SynthID, Stable Signature, C2PA
order: 23
numLabel: "23"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn, nhúng và dò watermark token )
prereq: Phase 10, Bài 04 và Phase 01, Bài 09
summary: SynthID của Google DeepMind lần lượt mở rộng watermark sang ảnh, văn
  bản, video và âm thanh. SynthID cho ảnh ra mắt tháng 8/2023, Google công bố
  văn bản và video vào tháng 5/2024, mở mã nguồn phần văn bản qua Responsible
  GenAI Toolkit tháng 10/2024 và mở rộng công cụ kiểm tra quanh thời điểm Gemini
  3 Pro vào tháng 11/2025. Stable Signature của Fernandez và cộng sự (ICCV 2023,
  arXiv:2303.15435) tinh chỉnh bộ giải mã khuếch tán để nhúng thông điệp cố
  định. Nghiên cứu sau đó báo cáo watermark có thể mất khi decoder được tinh
  chỉnh. C2PA dùng bản kê siêu dữ liệu có chữ ký, cho phép kiểm tra toàn vẹn và
  chuỗi nguồn gốc. Hai lớp bổ sung cho nhau về độ bền qua các biến đổi và lượng
  thông tin đi kèm.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/docs/en.md
---

## Mục tiêu học tập

- Mô tả watermark ở mức token và cách phát hiện tín hiệu thống kê.
- Mô tả Stable Signature và giới hạn độ bền nêu trong nghiên cứu năm 2024.
- Giải thích vai trò của C2PA và cách phối hợp với watermark.
- Mô tả giới hạn theo mô hình, theo diễn đạt lại và theo phép biến đổi giữ nghĩa.

## Vấn đề

Năm 2023–2024, deepfake và nội dung do AI tạo xuất hiện rộng rãi trong chính trị và sản phẩm đại chúng. Watermark cung cấp tín hiệu nguồn gốc được nhúng lúc sinh và có thể kiểm tra về sau. Kết hợp với C2PA giúp mô tả chuỗi nguồn gốc cùng với tín hiệu nhúng, khi cả hai lớp đều được hỗ trợ.

## Khái niệm

### Watermark văn bản theo token

Cơ chế minh họa theo Kirchenbauer và cộng sự (2023):

1. Tại mỗi bước giải mã, băm $K$ token trước để tạo phân hoạch giả ngẫu nhiên của từ vựng thành tập xanh và tập đỏ.
2. Cộng $δ$ vào logit các token xanh để tăng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* lấy mẫu chúng.
3. Đếm số token xanh trong văn bản đã sinh. Bộ dò dùng lại hàm phân hoạch và tính z-score so với số kỳ vọng ngẫu nhiên.

Văn bản được đánh dấu có xu hướng có z-score dương cao hơn, còn dữ liệu không đánh dấu có kỳ vọng gần 0 dưới giả định nền. Một z-score đơn lẻ phải được đọc cùng ngưỡng và tỷ lệ dương tính giả. Với $δ$ nhỏ, tác động lên chất lượng có thể thấp. Độ bền giảm khi văn bản được diễn đạt lại. Đây là cơ chế minh họa cùng họ với watermark lúc sinh. SynthID Text của Google có thiết kế lấy mẫu riêng và được mở mã nguồn tháng 10/2024.

### Stable Signature cho ảnh

Fernandez và cộng sự tinh chỉnh decoder của mô hình khuếch tán để một chuỗi bit cố định xuất hiện trong các ảnh đầu ra. Bộ đọc watermark là mạng neuron trích thông điệp từ ảnh. Trong thiết lập của bài báo, khi phần ảnh còn lại sau cắt bằng 10% nội dung ban đầu, tỷ lệ phát hiện vượt 90% tại tỷ lệ dương tính giả dưới $10^{-6}$. Nghiên cứu “Stable Signature is Unstable” tháng 5/2024 báo cáo rằng chỉnh sửa decoder có thể làm mất tín hiệu, kể cả khi chất lượng ảnh vẫn được duy trì trong thử nghiệm.

### Công cụ kiểm tra SynthID đa phương thức

Bài gốc nêu mốc tháng 11/2025 quanh bản phát hành Gemini 3 Pro. SynthID hỗ trợ tín hiệu ở nhiều phương thức gồm văn bản, ảnh, âm thanh và video. Khả năng truy cập, phương thức đầu vào và bề mặt kiểm tra phụ thuộc công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* cụ thể.

### C2PA

Coalition for Content Provenance and Authenticity (C2PA) chuẩn hóa bản kê nguồn gốc có chữ ký số. Bản kê có thể ghi nhận chủ thể tạo, thời gian, công cụ chỉnh sửa và những phép biến đổi. Xác minh chữ ký, chuỗi tin cậy và liên kết giữa bản kê với nội dung là các bước phòng vệ để phát hiện thay đổi.

- Siêu dữ liệu giàu thông tin, nhưng có thể không được giữ trong quá trình chuyển nền tảng.
- Watermark mang ít bit hơn và có thể vẫn còn sau một số biến đổi như nén hoặc cắt khung.
- Hiệu quả của C2PA phụ thuộc mức hỗ trợ của phần mềm tạo, phát hành và đọc bản kê. Google tích hợp tín hiệu nguồn gốc ở một số bề mặt như Search, Ads và “About this image”.

### Giới hạn

- **Phụ thuộc mô hình:** SynthID phát hiện tín hiệu ở nội dung do hệ thống bật SynthID tạo ra. Nội dung không có tín hiệu vẫn có thể do AI sinh.
- **Diễn đạt lại:** Watermark văn bản có thể yếu đi sau khi diễn đạt lại.
- **Biến đổi giữ nghĩa:** arXiv:2508.20228 đánh giá độ bền của watermark văn bản SynthID. Với ảnh, độ bền phụ thuộc cơ chế nhúng và phép biến đổi.
- **Tinh chỉnh:** Nghiên cứu tiếp nối Stable Signature ghi nhận watermark ảnh có thể suy giảm khi thay đổi mô hình.

### Điều 50 của Đạo luật AI EU

Bản gốc ghi rằng bộ quy tắc về minh bạch còn dự thảo vào tháng 4/2026. Theo cập nhật của Ủy ban châu Âu, các nghĩa vụ minh bạch liên quan trong Điều 50 áp dụng từ 2/8/2026. Bộ quy tắc thực hành hỗ trợ thực hiện nghĩa vụ đánh dấu và gắn nhãn, trong đó có công bố với một số deepfake thuộc phạm vi Điều 50. Xem [trang chính thức của Ủy ban châu Âu](https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content).

### Vị trí trong Phase 18

Bài 22–23 xét đầu ra mô hình, từ dữ liệu riêng tư đến tín hiệu nguồn gốc. Bài 27 bàn về dữ liệu huấn luyện và Bài 24 về khung pháp lý.

![Watermark và C2PA bổ sung bằng chứng nguồn gốc](assets/23-watermarking-synthid-stable-signature-c2pa.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/watermarking-synthid-stable-signature-c2pa/code/main.py) tạo watermark văn bản toy. Token là số nguyên từ 0 đến $N-1$. Bộ sinh ưu tiên tập xanh xác định bằng hàm băm, bộ dò tính z-score. Theo dõi độ nhạy của phép đo ở độ dài khoảng 1.000 token, với mẫu đối chứng không đánh dấu và với biến đổi trên chuỗi token tổng hợp.

## Đưa vào sử dụng

[`outputs/skill-provenance-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/watermarking-synthid-stable-signature-c2pa/outputs/skill-provenance-audit.md) kiểm tra cơ chế watermark, chuỗi ký C2PA, độ bền trước biến đổi và từng phương thức nội dung mà hệ thống có thể xác minh.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/watermarking-synthid-stable-signature-c2pa/code/main.py). Báo cáo z-score của 1.000 token được đánh dấu và mẫu đối chứng. Ước lượng tỷ lệ dương tính giả tại ngưỡng tin cậy 95%.
2. Mô phỏng diễn đạt lại trên tín hiệu toy bằng cách thay ngẫu nhiên 30% số token tổng hợp, rồi đo lại z-score.
3. Đọc phần 6 của Kirchenbauer và cộng sự. Giải thích vì sao diễn đạt lại văn bản và cắt ảnh tạo tác động khác nhau lên hai loại tín hiệu.
4. Thiết kế triển khai dùng SynthID Text và siêu dữ liệu C2PA. Mô tả chuỗi mà người dùng xác minh được và một tình huống lỗi của mỗi lớp.
5. Dựa vào kết quả Stable Signature năm 2024, đề xuất biện pháp quản lý lần phát hành checkpoint đã tinh chỉnh, chẳng hạn xác minh chữ ký phát hành.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| SynthID | Watermark của Google | Tín hiệu nguồn gốc cho nhiều phương thức |
| Token watermark | Watermark theo token | Thiên lệch lấy mẫu, phát hiện bằng z-score |
| Stable Signature | Watermark ảnh | Nhúng thông điệp qua decoder đã tinh chỉnh |
| C2PA | Chuẩn nguồn gốc nội dung | Siêu dữ liệu có chữ ký và kiểm tra phát hiện thay đổi |
| Paraphrase robustness | Độ bền khi diễn đạt lại | Khả năng duy trì tín hiệu qua biến đổi cách diễn đạt |
| Fine-tune removal | Suy giảm khi tinh chỉnh | Trường hợp tín hiệu ảnh mất sau khi thay đổi decoder |
| Cross-modal detector | Bộ dò đa phương thức | Bề mặt kiểm tra tín hiệu từ nhiều kiểu nội dung |

## Đọc thêm

- Cơ chế watermark theo token. [Kirchenbauer et al. — A Watermark for Large Language Models (ICML 2023, arXiv:2301.10226)](https://arxiv.org/abs/2301.10226)
- Bài báo Stable Signature. [Fernandez et al. — Stable Signature (ICCV 2023, arXiv:2303.15435)](https://arxiv.org/abs/2303.15435)
- Đánh giá độ bền của Stable Signature. ["Stable Signature is Unstable" (arXiv:2405.07145)](https://arxiv.org/abs/2405.07145)
- Thông tin chính thức về SynthID. [Google DeepMind — SynthID](https://deepmind.google/models/synthid/)
- Giải thích chuẩn siêu dữ liệu C2PA. [C2PA 2.2 Explainer (2025)](https://c2pa.org/specifications/specifications/2.2/explainer/Explainer.html)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/differential-privacy-for-llms) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/regulatory-frameworks-eu-us-uk-korea)
