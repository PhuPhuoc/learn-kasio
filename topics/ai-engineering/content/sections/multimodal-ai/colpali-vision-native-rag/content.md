---
schema: 1
id: colpali-vision-native-rag
legacyId: phase-12-multimodal-ai/23-colpali-vision-native-rag
title: ColPali và RAG trên ảnh tài liệu
order: 23
numLabel: "23"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, index nhiều vector và MaxSim
prereq: Phase 11 RAG , Bài 05
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/colpali-vision-native-rag/code/main.py)

> Chuyển PDF thành chữ rồi chia chunk có thể bỏ cột, ô bảng, nhãn biểu đồ và chú thích sơ đồ. ColPali (Faysse và cộng sự, 7/2024) encode ảnh trang bằng PaliGemma rồi truy xuất bằng tương tác muộn kiểu ColBERT. ColQwen2, ColSmol và VisRAG tiếp nối hướng giữ nguyên thông tin trang.


## Mục tiêu học tập

- So bi-encoder một vector với tương tác muộn nhiều vector.
- Giải thích MaxSim của ColBERT và mở rộng sang patch ảnh.
- Dựng index ảnh trang và xếp top-k bằng từng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* truy vấn.
- So ColPali + Qwen2.5-VL với text-RAG + GPT-4 trên tài liệu có bố cục quan trọng.

## Bài toán

Báo cáo tài chính có thể ghi tăng trưởng Q3 trong biểu đồ, kết quả y khoa có thể ở ảnh đánh dấu, và khối chữ ký pháp lý phụ thuộc bố cục. RAG chữ dùng OCR hoặc pdftotext, chia chunk 300–500 token, encode một vector mỗi chunk, truy xuất cosine rồi đưa vào LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Qua từng bước có thể mất hàng bảng, thứ tự cột và nội dung hình. ColPali giữ hình trang và cho câu hỏi đối chiếu patch riêng.

## Khái niệm

### ColBERT (2020)

ColBERT (Khattab & Zaharia) tạo $N_q $ vector cho token truy vấn và $ N_d$ vector cho token tài liệu, lưu phía tài liệu trước. Với mỗi token truy vấn, tìm token tài liệu gần nhất. Cộng điểm tốt nhất:

$$
\operatorname{MaxSim}(q,d)=\sum_i \max_j \cos(q_i,d_j).
$$

Từng từ khóa có thể tìm một vùng phù hợp riêng, tăng recall so một vector gộp trong tác vụ thích hợp. Đổi lại lưu nhiều vector.

### ColPali

PaliGemma biến mỗi trang thành $N_p $ vector patch. Query là chữ, cho $ N_q $ vector token. Thay $ d_j $ bằng $ p_j$, tính MaxSim qua patch, xếp hạng trang và trả top-k. Lúc nạp dựng ảnh trang và lưu vector. Lúc hỏi lấy vector chữ, chấm index và lấy ảnh trang. Mỗi patch có thể giữ thông tin cục bộ như vị trí, chữ và hình. Nguồn nêu mức tăng 20–40% ở một số tài liệu giàu thị giác. Cần xác định thước đo và đường cơ sở để diễn giải con số.

```mermaid
flowchart TD
    N0["PDF → ảnh trang"]
    N1["Encoder nhiều vector patch"]
    N2["Câu hỏi → vector từng token"]
    N3["So từng cặp query–patch"]
    N4["Lấy max theo từng hàng"]
    N5["Cộng MaxSim và xếp top-k"]
    N6["VLM đọc ảnh trang đã lấy"]
    N0 --> N1
    N1 --> N3
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
```

### ColQwen2 và ColSmol

ColQwen2 thay PaliGemma bằng Qwen2-VL. ColSmol thu nhỏ để chạy cục bộ hoặc edge, mốc retriever khoảng 1B tham số trên GPU phổ thông theo bài.

### VisRAG

Pool toàn trang thành một vector VLM rồi truy xuất kiểu bi-encoder. Dung lượng nhỏ và nhanh hơn. Có thể mất lợi thế đối sánh token–vùng của MaxSim. Cân chi phí index và recall trên tài liệu thật.

### M3DocRAG

Mở rộng truy xuất thị giác sang N trang và nhiều tài liệu. Kết hợp các trang thành ngữ cảnh chung cho VLM suy luận qua nguồn, ngoài bước chấm từng trang.

### ViDoRe

Visual Document Retrieval Evaluation gồm báo cáo tài chính, khoa học, hành chính, y tế và hướng dẫn. Thước đo trong bài là nDCG@5. Bài lấy mốc khoảng 80% cho ColPali-v1 và text-RAG khoảng 50–60% trên thiết lập minh họa; điểm thật thay đổi theo tập con và model.

### Pipeline đầu cuối

1. **Nạp.** PDF → render ảnh trang → encoder PaliGemma → lưu embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* patch.
2. **Lấy.** Câu hỏi → embedding từng token → MaxSim → top-k ảnh trang.
3. **Sinh.** Câu hỏi cùng ảnh trang → VLM như Qwen2.5-VL hoặc Claude → câu trả lời có nguồn.

OCR có thể được giữ trong một hệ lai khi yêu cầu tìm từ chính xác hoặc kiểm toán. Trong pipeline ColPali thuần, thông tin bố cục đi qua ảnh, không cần đoạn chữ OCR trung gian.

### Tính bộ nhớ

Báo cáo 50 trang, 729 patch/trang và vector 128 chiều float32:

- ColPali dùng $50\times729\times128\times4=18.662.400$ byte, khoảng 18,7 MB theo hệ thập phân, hoặc 2,33 MB nếu nén PQ 8×.
- Text-RAG với 50 chunk × 768 chiều × 4 byte = 153.600 byte, khoảng 154 kB.
- Chênh khoảng 122× ở bản thô, 15× nếu nén patch 8×. Chưa tính mã index và ảnh trang.

### Khi RAG chữ vẫn phù hợp

Wiki, log hội thoại và kho thuần chữ ít hưởng lợi từ hình. Lưu hàng triệu trang làm bộ nhớ trở thành nút thắt. Quy trình kiểm toán có thể đòi chữ OCR trích xuất. Với biểu đồ, bảng, tài liệu khoa học hoặc UX, đánh giá hướng thị giác hay lai theo recall và chi phí.

![MaxSim giữ khớp tốt nhất của từng token](assets/23-mm-maxsim.png)

*MaxSim giữ khớp tốt nhất của từng token*

## Đưa vào sử dụng

`code/main.py` tạo encoder toy cho lưới trang, tính MaxSim giữa nhóm vector query và patch, lập chỉ mục năm trang, chạy ba query và trả top-k cùng điểm.

## Đóng gói sản phẩm

`outputs/skill-vision-rag-designer.md` nhận tác vụ RAG tài liệu, chọn ColPali, ColQwen2, VisRAG hoặc text-RAG rồi dự toán lưu trữ.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/colpali-vision-native-rag/outputs/skill-vision-rag-designer.md)

## Bài tập

1. Tính bộ nhớ thô và nén 8× của 200 trang, 729 patch/trang, 128 chiều và 4 byte/phần tử.
2. MaxSim cộng những cực đại theo từng token query. Giải thích tín hiệu nào một phép trung bình có thể làm loãng.
3. So index patch trang với index từ kiểu ColBERT, nêu mất và được về bố cục, truy vấn, lưu trữ.
4. Thiết kế kho một triệu trang, yêu cầu 500 ms/query. Chọn ColQwen2 hay VisRAG và giải thích retrieval/filter/scale.
5. Đọc M3DocRAG (arXiv:2411.04952). So ngữ cảnh nhiều trang với cách truy xuất chấm từng ảnh trang ở ColPali.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Late interaction | Kiểu ColBERT | So token hoặc patch tại lúc hỏi |
| MaxSim | Lấy cực đại mỗi token | Chọn kết quả gần nhất rồi cộng |
| Bi-encoder | Vector gộp | Mã hóa query và tài liệu độc lập để tra nhanh |
| Multi-vector | Nhiều vector | Lưu tập đặc trưng mỗi trang hoặc tài liệu |
| Patch embedding | Đặc trưng vùng trang | Vector do encoder thị giác tạo, lưu trong index |
| ViDoRe | Bộ đo truy xuất tài liệu thị giác | Bộ bài của ColPali đo trang liên quan |
| PQ | Product quantization | Nén vector để giảm lưu trữ với chênh lệch truy xuất được đo |

## Đọc thêm

- [Faysse et al. — ColPali (arXiv:2407.01449)](https://arxiv.org/abs/2407.01449)
- [Khattab & Zaharia — ColBERT (arXiv:2004.12832)](https://arxiv.org/abs/2004.12832)
- [Yu et al. — VisRAG (arXiv:2410.10594)](https://arxiv.org/abs/2410.10594)
- [Cho et al. — M3DocRAG (arXiv:2411.04952)](https://arxiv.org/abs/2411.04952)
- [illuin-tech/colpali GitHub](https://github.com/illuin-tech/colpali)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/document-diagram-understanding) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/multimodal-rag-cross-modal)
