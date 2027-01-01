---
schema: 1
id: multimodal-rag-cross-modal
legacyId: phase-12-multimodal-ai/24-multimodal-rag-cross-modal
title: RAG đa phương thức và truy xuất chéo
order: 24
numLabel: "24"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, retrieval chéo, hợp điểm và generator có nguồn
prereq: Bài 23, Phase 11 RAG
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/multimodal-rag-cross-modal/code/main.py)

> RAG trên ảnh tài liệu chỉ là một trường hợp. Một truy vấn sản phẩm, lập chuyến đi hoặc kiểm tra thiết bị có thể cần kết hợp chữ, ảnh, audio và video. Các khảo sát Abootorabi, Mei và Zhao năm 2025 tổ chức vấn đề theo truy xuất, hợp nhất, sinh có căn cứ và đánh giá.


## Mục tiêu học tập

- Thiết kế retrieval chữ → ảnh, ảnh → chữ, audio → video hoặc dạng tương ứng.
- So hợp điểm, hợp nhất bằng attention và routing MoE.
- Gắn nguồn cho phát biểu dựa trên nhiều loại bằng chứng.
- Nêu ba khảo sát và các nhánh bài toán.

## Bài toán

RAG chữ embed câu hỏi và đoạn rồi đưa top-k vào LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Đa phương thức phải tìm được từ nhiều index, làm cho điểm đáng so, đưa bằng chứng đúng định dạng vào model sinh và đo đúng tín hiệu. Ví dụ gợi ý trang phục theo hình, tra kết hợp tiếng động máy với ảnh linh kiện, hoặc tìm địa điểm phù hợp cùng lúc menu, ảnh và âm môi trường.

## Khái niệm

### Truy xuất chéo modality

1. **Không gian chung.** CLIP/SigLIP đưa chữ và ảnh vào không gian đối sánh; CLAP làm tương tự với chữ và audio. So trực tiếp bằng cosine trong miền đã căn chỉnh.
2. **Encoder riêng và bộ chuyển.** Cầu nối nhỏ đổi vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* giữa encoder chữ và ảnh, như các hướng được bài nhắc cùng Sen2Sen. Linh hoạt nhưng thêm tầng học và cài đặt.
3. **Dùng VLM làm encoder.** Dùng trạng thái ẩn của VLM cho các modality nó hỗ trợ. Cần thiết kế pooling, mục tiêu retrieval và đo chi phí.

### Kết hợp bằng chứng

Ví dụ lấy năm ảnh, ba đoạn chữ và hai clip. **Score fusion** chuẩn hóa theo từng nguồn rồi cộng có trọng số. **Attention fusion** để một mạng học trọng số theo tín hiệu. **MoE fusion** định tuyến tới chuyên gia theo câu hỏi, ví dụ ưu tiên ảnh cho câu hỏi màu sắc. Bài khuyên dùng hợp điểm làm baseline, thêm ưu tiên nhẹ theo modality thống trị rồi thử A/B trước khi đổi sang MoE.

```mermaid
flowchart TD
    N0["Truy vấn đa điều kiện"]
    N1["Retriever chữ"]
    N2["Retriever ảnh"]
    N3["Retriever audio"]
    N4["Hợp điểm theo thực thể"]
    N5["VLM sinh có nguồn"]
    N6["Tìm thêm nếu thiếu"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N1 --> N4
    N2 --> N4
    N3 --> N4
    N4 -->|Đủ| N5
    N4 -->|Thiếu| N6
    N6 --> N0
```

### Sinh có căn cứ

Mỗi mệnh đề gắn nguồn đã lấy, ví dụ `[1]` cho đoạn chữ, `[img 3]` kèm mô tả, hoặc `[audio 2 at 0:34]` cho clip. Dữ liệu huấn luyện có thể đánh dấu ID nguồn cho từng phát biểu. Sau khi sinh, kiểm rằng ID và timestamp thuộc đầu vào, và nguồn thực sự hỗ trợ phát biểu.

### Các khảo sát năm 2025

- **Abootorabi và cộng sự, arXiv:2502.08826.** Phân loại MM-RAG, bao truy xuất, hợp nhất và sinh.
- **Mei và cộng sự, arXiv:2504.08748.** Tập trung bộ đo theo tác vụ con và kiểu lỗi.
- **Zhao và cộng sự, arXiv:2503.18016.** Nhấn vào RAG thị giác và họ ColPali.

Các khảo sát phản ánh trạng thái đầu năm 2025 và các vấn đề còn mở.

### MuRAG

MuRAG (Chen và cộng sự, 2022) tìm ảnh và chữ từ kho dùng chung rồi sinh câu trả lời. Nó chứng minh mẫu multimodal RAG trước làn sóng VLM. Bài liên hệ các hướng REACT, VisRAG và M3DocRAG sau đó.

### Ví dụ chọn địa điểm ăn trưa

Yêu cầu “quán brunch thuần chay yên tĩnh và có ánh sáng tự nhiên” tách thành menu, tiếng ồn hoặc nhận xét, và ảnh trong quán. Tìm chữ trong review/menu, ảnh cho ánh sáng, audio môi trường cho mức ồn. Hợp điểm theo từng địa điểm rồi đưa top-k và bằng chứng cho VLM, trả từng lý do kèm nguồn.

### Agent truy xuất nhiều bước

Lượt đầu có thể chưa đủ. Sau top 10, agent thêm bộ lọc âm lượng minh họa dưới 40 dB nếu có dữ liệu đo, hoặc thấy menu trong ảnh rồi tìm bản chữ. Tái truy xuất cải thiện câu khó nhưng tăng độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*. Đặt điều kiện dừng và giữ dấu nguồn qua mỗi vòng.

### Đánh giá

Đo Recall@k theo từng modality, độ đúng top-k sau fusion, mức hài lòng người dùng và kết quả tác vụ như hoàn thành chọn đặt chỗ trên tập kiểm thử. Một benchmark chưa bao phủ mọi modality và miền. Tập đánh giá cần ca mà chữ, hình hoặc audio thực sự đổi đáp án.

[RAG kết hợp bằng chứng từ chữ, ảnh và âm (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/24-contrastive-matrix.png)

## Đưa vào sử dụng

`code/main.py` có ba retriever chữ, ảnh, audio giả lập trên kho nhà hàng, hợp điểm với trọng số cấu hình, sinh câu trả lời có dẫn nguồn và thử viết lại truy vấn khi thiếu tin cậy.

## Đóng gói sản phẩm

`outputs/skill-multimodal-rag-designer.md` nhận luồng truy vấn sản phẩm, xây danh sách retriever, fusion, generator, định dạng trích nguồn và tiêu chí đánh giá.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/multimodal-rag-cross-modal/outputs/skill-multimodal-rag-designer.md)

## Bài tập

1. Phác hệ RAG hỗ trợ phân loại ca y tế từ ảnh chấn thương và triệu chứng chữ. Chỉ ra modality và kho kiến thức cần tra, cách giữ nguồn và chuyển người có chuyên môn xem ca thiếu căn cứ.
2. Nêu một lỗi của tổng điểm trọng số cố định mà MoE routing theo câu hỏi có thể giảm.
3. Đọc Abootorabi mục 3. Ánh xạ ba bài toán cốt lõi vào sản phẩm bạn chọn.
4. Thiết kế bộ đo cho trợ lý chuyến đi, gồm recall ảnh, recall audio và đáp án kết hợp.
5. Xác định độ khó câu hỏi nào biện minh một vòng retrieval thêm. Đo gain và độ trễ trên cùng nhóm ca.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Cross-modal retrieval | Hỏi một dạng, tìm dạng khác | Cần không gian chung hoặc mô-đun chuyển |
| Score fusion | Hợp điểm | Chuẩn hóa và cộng theo trọng số |
| MoE fusion | Chuyên gia theo modality | Gate chọn nguồn ưu tiên theo truy vấn |
| Grounded generation | Sinh có dẫn nguồn | Mệnh đề gắn bằng chứng có thể kiểm tra |
| MuRAG | RAG ảnh và chữ đầu kỳ | Công thức truy xuất–sinh đa phương thức năm 2022 |
| Agentic multi-hop | Hỏi lại retriever | Viết lại và truy xuất khi thiếu bằng chứng |

## Đọc thêm

- [Abootorabi et al. — Ask in Any Modality (arXiv:2502.08826)](https://arxiv.org/abs/2502.08826)
- [Mei et al. — A Survey of Multimodal RAG (arXiv:2504.08748)](https://arxiv.org/abs/2504.08748)
- [Zhao et al. — Vision RAG Survey (arXiv:2503.18016)](https://arxiv.org/abs/2503.18016)
- [Chen et al. — MuRAG (arXiv:2210.02928)](https://arxiv.org/abs/2210.02928)
- [Liu et al. — REACT (arXiv:2301.10382)](https://arxiv.org/abs/2301.10382)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/colpali-vision-native-rag) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/multimodal-agents-computer-use)
