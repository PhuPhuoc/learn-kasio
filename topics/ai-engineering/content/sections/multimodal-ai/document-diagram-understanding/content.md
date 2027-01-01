---
schema: 1
id: document-diagram-understanding
legacyId: phase-12-multimodal-ai/22-document-diagram-understanding
title: Hiểu tài liệu và sơ đồ
order: 22
numLabel: "22"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, khung parser hiểu bố cục
prereq: Bài 05, Phase 05
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/document-diagram-understanding/code/main.py)

> PDF, bài báo, hóa đơn và biểu mẫu có bố cục, bảng, hình, chân trang và chữ viết tay. Hướng đầu dùng OCR, phân tích bố cục và quy tắc bảng. Donut và Nougat đọc hình trang để sinh markup. DocLLM tiếp tục dùng OCR nhưng sinh có điều kiện theo bố cục. VLM độ phân giải cao có thể trả lời trực tiếp trên ảnh trang.


## Mục tiêu học tập

- Phân biệt ba giai đoạn OCR pipeline, OCR-free và VLM-native.
- Mô tả chữ, tọa độ hộp và patch ảnh trong LayoutLMv3.
- So Donut, Nougat, DocLLM và PaliGemma 2.
- Chọn mô hình cho hóa đơn, bài báo, mẫu viết tay và hóa đơn chữ Trung.

## Bài toán

Tài liệu chứa chữ, thứ tự đọc qua cột, tiêu đề, chú thích chân trang, hàng/cột và ô gộp, sơ đồ, ghi tay và phân cấp kiểu chữ. OCR thô có thể đọc “Tổng: 1.245 USD” nhưng bỏ vị trí góc phải phía dưới. Với hóa đơn, vị trí có thể phân biệt tổng phải trả với giá trị được nhắc trong chú thích.

## Khái niệm

### Giai đoạn 1: pipeline OCR

1. Render PDF thành ảnh trang.
2. Tesseract hoặc OCR thương mại trả chữ và hộp theo từ.
3. Phân tích bố cục để tìm tiêu đề, bảng và đoạn.
4. Khôi phục hàng và cột của bảng.
5. Quy tắc theo miền và regex trích trường.

Hiệu quả trên chữ in sạch. Bản scan nghiêng, bảng phức tạp, chữ tay và hệ chữ ít gặp đòi xử lý ngoại lệ.

### TrOCR (2021)

TrOCR dùng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* encoder–decoder học từ ảnh chữ thật và tổng hợp, cải thiện nhận dạng chữ tay và nhiều ngôn ngữ. Có thể nằm sau detector và trước phân tích bố cục. Nó thay một mắt xích nhận dạng trong pipeline.

### Giai đoạn 2: OCR-free

**Donut.** Encoder Swin-B và decoder sinh output theo tác vụ, như JSON cho biểu mẫu, Markdown cho tóm tắt, trực tiếp từ ảnh.

**Nougat.** Chuyên trang bài báo khoa học, sinh LaTeX/Markdown, xử lý công thức, nhiều cột và cấu trúc bài. Có thể cần VLM riêng cho phân tích hình khó.

Mỗi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* mạnh ở miền đã học. Dùng Donut hóa đơn cho bài báo, hoặc Nougat khoa học cho hóa đơn, có thể kém.

### LayoutLMv3 (2022)

Kết hợp token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* OCR, hộp 2D theo token và patch ảnh. Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* bằng che chữ, che ảnh và đối chiếu từ với patch. Có thể dùng cho phân loại, trích thực thể và hỏi đáp bảng. Dựa vào OCR đầu nguồn, đặc biệt hữu ích với mẫu chuẩn có bố cục mang thông tin.

### DocLLM (2023)

Nhánh sinh có điều kiện theo chữ và biểu diễn layout. Bài nộp cuối 31/12/2023 nên mã arXiv là 2401.00908. DocLLM trả đáp án tự do và vẫn cần OCR để cấp chữ/hộp.

### Giai đoạn 3: VLM đọc trang trực tiếp

Dùng toàn ảnh, đôi khi tiling hoặc độ phân giải động. LLaVA-NeXT dùng tile 336, Qwen2.5-VL hỗ trợ ảnh lớn theo trần pixel, Claude Opus 4.7 dùng mốc 2.576 px trong nguồn, PaliGemma 2 có các khả năng tài liệu và chữ tay theo tác vụ. Hướng này hợp bảng nhiều ô gộp, hệ chữ hỗn hợp, công thức và hình có chú thích. OCR pipeline vẫn hữu ích khi khối lượng scan lớn, cần đầu ra trung gian kiểm toán và chi phí mỗi trang thấp.

```mermaid
flowchart TD
    N0["Ảnh trang"]
    N1["OCR và hộp"]
    N2["Model OCR-free"]
    N3["VLM đọc trực tiếp"]
    N4["Layout và quy tắc"]
    N5["Markup theo miền"]
    N6["Đáp án và bằng chứng"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N1 --> N4
    N2 --> N5
    N3 --> N6
    N4 --> N6
    N5 --> N6
```

### Các mốc Claude 4.7 và GPT-5 trong bài

Bản nguồn liệt kê DocVQA khoảng 95,1 cho Claude 4.7, 88,4 PaliGemma 2, 77,3 Nougat và 83 pipeline LayoutLMv3. ChartQA khoảng 92,2 Claude 4.7 và 78 GPT-4V. VisualMRC khoảng 94 ở ví dụ Claude. Độ phân giải và model nền ảnh hưởng lớn. Không coi đây là so sánh kiểm soát cùng bộ dữ liệu, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và resampling nếu bảng gốc chưa nêu các điều kiện đó.

### Công thức và LaTeX

Tài liệu khoa học cần ký hiệu chính xác, không chỉ văn bản đọc được. Nougat học đích markup. Các VLM được huấn luyện với đích LaTeX có thể tốt hơn cách yêu cầu một model phổ thông chép lại. Một pipeline dùng Nougat cho nội dung toán và VLM để rà các trang khó hoặc hình.

### Chữ viết tay

Bản in xen chữ ghi tay, như phiếu đã điền, vẫn khó. Có thể ưu tiên OCR theo chi phí ở miền chuẩn rồi đo VLM như PaliGemma 2 trên ca khó hoặc tập chữ tay riêng.

### Công thức chọn theo tác vụ

| Nhu cầu | Lộ trình trong bài |
|---|---|
| Hóa đơn chữ in khối lượng lớn | OCR + LayoutLMv3 và quy tắc |
| Tài liệu hỗn hợp, biểu mẫu, ghi tay | PaliGemma 2 hoặc Qwen2.5-VL trực tiếp |
| Nạp bài arXiv | Nougat cho công thức, VLM cho hình |
| Kiểm toán | OCR lưu vết, VLM làm bước đối chiếu |

[Ba cách biến ảnh trang thành dữ liệu dùng được (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/22-mm-doc-layout.png)

## Đưa vào sử dụng

`code/main.py` nhận cặp chữ/hộp và tạo tensor đầu vào kiểu LayoutLMv3, dựng JSON mẫu biểu theo Donut, rồi đối chiếu ngân sách mỗi trang của OCR, Donut, Nougat và VLM đọc trực tiếp.

## Đóng gói sản phẩm

`outputs/skill-document-ai-stack-picker.md` nhận miền, quy mô, chất lượng và yêu cầu kiểm toán. Trả pipeline OCR, model OCR-free chuyên biệt hoặc VLM trực tiếp.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/document-diagram-understanding/outputs/skill-document-ai-stack-picker.md)

## Bài tập

1. Với 10 triệu hóa đơn mỗi ngày, chọn cấu trúc tối ưu chi phí/trang dưới cùng yêu cầu chính xác.
2. Vì sao luồng hộp giúp LayoutLMv3 trong QA biểu mẫu, nhưng có thể bất lợi cho chữ ngoài cảnh khi OCR sai?
3. Đề xuất một ca VLM đọc LaTeX tốt hơn Nougat và một ca Nougat tốt hơn, nêu phép đo.
4. Đọc PaliGemma 2 (Google, 2024). Xác định thay đổi dữ liệu giúp điểm tài liệu tăng so PaliGemma 1.
5. Thiết kế OCR chính và VLM đối chiếu trong môi trường phải kiểm toán. Quy định xử lý khi hai phía không đồng ý.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| OCR pipeline | Kiểu Tesseract | Nhận dạng, phân tích vùng và quy tắc theo từng tầng |
| OCR-free | Kiểu Donut | Đi thẳng từ ảnh đến đầu ra, không có OCR riêng |
| Layout-aware | Kiểu LayoutLM | Dùng tọa độ mỗi token và đặc trưng hình |
| VLM-native | Đọc ảnh trang | Đưa trang trực tiếp tới VLM |
| DocVQA | Bộ đo hỏi đáp tài liệu | Câu hỏi dựa trên hình trang |
| Markup output | LaTeX/Markdown | Dạng có cấu trúc cho tự động hóa |

## Đọc thêm

- [Li et al. — TrOCR (arXiv:2109.10282)](https://arxiv.org/abs/2109.10282)
- [Blecher et al. — Nougat (arXiv:2308.13418)](https://arxiv.org/abs/2308.13418)
- [Huang et al. — LayoutLMv3 (arXiv:2204.08387)](https://arxiv.org/abs/2204.08387)
- [Kim et al. — Donut (arXiv:2111.15664)](https://arxiv.org/abs/2111.15664)
- [Wang et al. — DocLLM (arXiv:2401.00908)](https://arxiv.org/abs/2401.00908)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/embodied-vlas-openvla-pi0-groot) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/colpali-vision-native-rag)
