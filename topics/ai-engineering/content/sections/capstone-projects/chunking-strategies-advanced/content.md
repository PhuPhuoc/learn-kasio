---
schema: 1
id: chunking-strategies-advanced
legacyId: phase-19-capstone-projects/64-chunking-strategies-advanced
title: So sánh các chiến lược chia đoạn (chunking)
order: 62
numLabel: "64"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 11 bài 04 (embedding ), 06 (RAG ), 07 (RAG nâng cao); nền tảng
  Phase 19 Track B (bài 20-29)
summary: Chia đoạn quyết định những gì bộ truy xuất của bạn có thể tìm ra. Chọn
  sai ranh giới thì không embedding model, bộ xếp hạng lại, hay LLM nào có thể
  sửa chữa được thiệt hại phía sau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/64-chunking-strategies-advanced/docs/en.md
---

## Mục tiêu học tập
- Tự cài đặt năm chiến lược chia đoạn từ đầu: cửa sổ cố định, câu, chia đệ quy, gom nhóm ngữ nghĩa, và cấu trúc tiêu đề markdown.
- Đo recall@k trên một tập dữ liệu mẫu với các đoạn trả lời được dán nhãn vàng, và giải thích vì sao một chiến lược thắng trên văn xuôi còn một chiến lược khác thắng trên tài liệu kỹ thuật.
- Đọc phân bố độ dài đoạn và nhận diện các kiểu lỗi mà mỗi chiến lược đưa vào: câu mồ côi, cắt giữa ký hiệu, đoạn chỉ có tiêu đề, trôi dạt ngữ nghĩa.
- Chọn mặc định cho một tập dữ liệu mới mà không cần chạy bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)*, bằng cách xem xét ba thuộc tính: loại tài liệu, độ dài đoạn văn trung bình, và liệu định dạng có mang cấu trúc rõ ràng hay không.

## Vấn đề

Mọi pipeline RAG đều bắt đầu bằng việc cắt tài liệu nguồn thành những mảnh đủ nhỏ để embedding model vừa chứa được và đủ lớn để mỗi mảnh mang một ý trọn vẹn. Việc chọn cắt ở đâu không phải là một siêu tham số. Nó là giới hạn trên của những gì bộ truy xuất *(chú thích: thành phần tìm tài liệu liên quan)* có thể trả về.

Một truy vấn hỏi "ngưỡng hủy ngân sách trông như thế nào" chỉ có thể thành công nếu đoạn chứa ngưỡng hủy đó là đoạn có thể truy xuất được. Nếu bộ chia cửa sổ cố định cắt giá trị ngưỡng ra khỏi ngữ cảnh xung quanh, embedding sẽ chuyển sang cụm khác, điểm BM25 tụt, bộ xếp hạng lại *(chú thích: xếp lại kết quả tìm kiếm theo độ liên quan)* thấy nhiễu, và câu trả lời LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* tạo ra sẽ sai. Bài báo năm 2024 "LongRAG: Enhancing Retrieval-Augmented Generation with Long-context LLMs" đo được mức thay đổi tuyệt đối 35 phần trăm trong recall truy xuất chỉ nhờ vào lựa chọn cách chia đoạn. Nghiên cứu tiếp theo năm 2025 về tiêu đề đoạn theo ngữ cảnh đã thu hẹp khoảng cách nhưng chưa xóa bỏ nó.

Bài này xây dựng năm chiến lược song song, chạy chúng trên một tập dữ liệu mẫu với các đoạn trả lời được dán nhãn vàng, và để bạn tự đọc các con số recall.

## Khái niệm

```mermaid
flowchart LR
  Doc[Source Document] --> S1[Fixed Window]
  Doc --> S2[Sentence]
  Doc --> S3[Recursive Split]
  Doc --> S4[Semantic Cluster]
  Doc --> S5[Structural Markdown]
  S1 --> Chunks1[Chunks]
  S2 --> Chunks2[Chunks]
  S3 --> Chunks3[Chunks]
  S4 --> Chunks4[Chunks]
  S5 --> Chunks5[Chunks]
  Chunks1 --> Index[Embedding Index]
  Chunks2 --> Index
  Chunks3 --> Index
  Chunks4 --> Index
  Chunks5 --> Index
  Index --> Eval[Recall@k vs Gold Spans]
```

### Cửa sổ cố định

Đường cơ sở vét cạn. Cắt mỗi N ký tự. Tùy chọn chồng lấp để một câu bị cắt ở vị trí N xuất hiện trọn vẹn trong đoạn bắt đầu ở vị trí N - overlap. Nhanh, tất định, kém ở ranh giới. Dùng nó như một đối chứng, không phải mặc định.

### Câu

Chia tại ranh giới câu bằng regex hoặc một máy trạng thái đơn giản. Gói một hoặc nhiều câu vào một đoạn cho đến một ngân sách ký tự mục tiêu. Không còn cắt giữa từ. Vẫn cắt giữa đoạn văn và giữa mục. Là mặc định trong nhiều pipeline RAG thời kỳ đầu và là lựa chọn hợp lý cho văn xuôi không có cấu trúc khác.

### Chia đệ quy

Chiến lược theo phân cấp nổi tiếng nhờ các thư viện thời 2023. Thử chia theo dấu phân cách mạnh nhất trước (hai dấu xuống dòng, đoạn văn), rồi lùi xuống dấu kế tiếp (một dấu xuống dòng), rồi đến câu, rồi đến ký tự. Đệ quy dừng khi đoạn vừa ngân sách. Mạnh trên các tài liệu có cấu trúc không đồng nhất vì nó thích ứng theo từng vùng.

### Gom nhóm ngữ nghĩa

Tạo embedding cho từng câu. Gom nhóm các câu liền kề có chung trọng tâm chủ đề. Cắt mỗi khi độ tương đồng trượt đối với trọng tâm giảm xuống dưới một ngưỡng. Ranh giới phản ánh ý nghĩa, không phải ký tự. Chậm hơn khi xây dựng và phụ thuộc vào embedding model, nhưng bền vững với các tài liệu đổi chủ đề bên trong một đoạn văn.

### Cấu trúc tiêu đề markdown

Với các tài liệu mang cấu trúc rõ ràng (markdown, reStructuredText, các mục đánh số kiểu RFC), cắt tại ranh giới tiêu đề. Mỗi đoạn trở thành tiêu đề cộng toàn bộ nội dung bên dưới cho đến tiêu đề tiếp theo cùng cấp hoặc cao hơn. Đoạn nhỏ nhất theo từng chủ đề, nhưng chỉ khả dụng khi kho tài liệu được định dạng tốt.

### Cách recall@k đo lựa chọn ranh giới

Một truy vấn được dán nhãn vàng mang các vị trí ký tự chính xác của đoạn trả lời trong tài liệu nguồn. Sau khi chia đoạn, bạn hỏi: có đoạn nào trong top-k đoạn bộ truy xuất trả về chồng lấn với đoạn vàng không? Nếu có, recall@k của truy vấn đó là 1. Nếu không, là 0. Lấy trung bình trên tập truy vấn. Chạy cùng đánh giá cho từng chiến lược và độ phân tán cho bạn thấy chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ranh giới nào sống sót trên kho tài liệu bạn có.

![Sơ đồ minh họa](assets/ci-chunk-boundaries.png)

## Xây dựng

`code/main.py` cài đặt:

- `fixed_window(text, size, overlap)` - đường cơ sở.
- `sentence_chunks(text, target)` - bộ gói câu đơn giản.
- `recursive_split(text, separators, target)` - đệ quy phân cấp.
- `semantic_chunks(text, similarity_threshold)` - gom nhóm dựa trên trọng tâm trên nền một embedding giả lập tất định.
- `structural_markdown(text)` - bộ chia nhận biết tiêu đề.
- `mock_embed(text, dim)` - embedding dựa trên băm để vòng lặp chạy ngoại tuyến.
- `DenseIndex` - cùng dạng được dùng trong bài hybrid retrieval của Phase 19 Track B.
- `eval_recall(strategy, corpus, queries, k)` - vòng lặp so sánh.
- Một `main()` chạy mọi chiến lược trên tập dữ liệu mẫu và in bảng recall@k.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra là một bảng nhỏ với một hàng cho mỗi chiến lược và một cột cho mỗi k. Chiến lược câu thua trên tập mẫu có cấu trúc. Chiến lược markdown có cấu trúc thắng trên tập mẫu markdown. Chia đệ quy giữ được vị thế trên tập mẫu hỗn hợp vì đệ quy thích ứng. Gom nhóm ngữ nghĩa thắng trên tập mẫu văn xuôi, nơi không có tín hiệu cấu trúc hữu ích nào.

## Các kiểu lỗi mà bảng sẽ không che giấu

**Câu mồ côi.** Gói câu tạo ra những đoạn thiếu câu chủ đề. Embedding khi đó chỉ vào sai cụm.

**Cắt giữa ký hiệu.** Cửa sổ cố định bên trong code hoặc YAML sẽ cắt đôi một định danh. Hai nửa cho ra embedding toàn nhiễu.

**Đoạn chỉ có tiêu đề.** Chia cấu trúc markdown tạo ra một đoạn chứa đúng `## Title` và không gì khác. Hãy lọc chúng đi hoặc gắn đoạn văn đầu tiên của đoạn kế tiếp vào.

**Trôi dạt ngữ nghĩa.** Gom nhóm ngữ nghĩa cắt quá ít khi kho tài liệu đồng nhất về chủ đề. Một đoạn 5000 ký tự gói nhiều câu trả lời cụ thể vào một embedding loãng. Kết hợp ngữ nghĩa với một giới hạn ký tự cứng.

**Embedding cũ.** Gom nhóm ngữ nghĩa dùng một embedding model. Nếu bạn đổi model, bạn cũng đổi các đoạn. Ghim model chia đoạn tách biệt với model truy xuất hoặc xây dựng lại chỉ mục cùng lúc.

## Chọn mặc định mà không cần chạy bộ đánh giá chuẩn

Ba thuộc tính quyết định bộ chia mặc định cho một kho tài liệu mới.

| Thuộc tính | Giá trị | Mặc định |
|----------|-------|---------|
| Loại tài liệu | Văn xuôi không cấu trúc | Chia đệ quy, mục tiêu 800 |
| Loại tài liệu | Markdown / RFC / tài liệu API | Markdown có cấu trúc |
| Loại tài liệu | Code | Nhận biết AST (ngoài phạm vi; xem Phase 19 bài 02) |
| Độ dài đoạn văn | Dài, một chủ đề | Câu, mục tiêu 500 |
| Độ dài đoạn văn | Ngắn, nhiều chủ đề | Ngữ nghĩa, ngưỡng 0.6 |

Khi phân vân, chọn chia đệ quy. Đó là đường cơ sở đơn chiến lược mạnh nhất.

## Sử dụng

Các mẫu trong môi trường sản xuất:

- Chạy đánh giá trước khi phát hành một pipeline mới; đừng tin chiến lược mặc định của thư viện.
- Chạy lại đánh giá mỗi khi bạn đổi embedding model hoặc thành phần kho tài liệu; người thắng phụ thuộc vào kho tài liệu.
- Lưu tên chiến lược vào metadata của từng đoạn để sau này bạn có thể quy kết các hồi quy.

## Phát hành

Hệ thống RAG đầu-cuối của Track F trong bài 69 dùng bộ chia được chọn ở đây làm giai đoạn đầu tiên. Khung đánh giá trong bài 68 đọc recall@k từ cùng dạng mà `eval_recall` trả về trong bài này. Hãy chọn chiến lược thắng trên kho tài liệu của bạn và đưa nó đi tiếp.

## Bài tập

1. Thêm chiến lược thứ sáu: cửa sổ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* dùng `tiktoken` thay vì đếm ký tự. So sánh với cửa sổ cố định trên cùng tập mẫu.
2. Chèn 30 phần trăm khối code vào tập mẫu văn xuôi. Chạy lại bảng. Giải thích vì sao mọi chiến lược trừ markdown có cấu trúc đều mất recall.
3. Thay embedding tất định bằng embedding từ nhà cung cấp thật của dự án bạn. Đo chênh lệch recall của gom nhóm ngữ nghĩa. Báo cáo liệu độ phân tán giữa các chiến lược mở rộng ra hay thu hẹp lại.
4. Thêm một trường `summary` cho mỗi đoạn: một câu mô tả trọng tâm. Chạy lại đánh giá với summary được nối vào thân đoạn. Đo mức tăng recall.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Recall@k | "Ta có lấy đúng đoạn không?" | Tỷ lệ truy vấn mà bất kỳ đoạn nào trong top-k chồng lấn với đoạn trả lời vàng |
| Chồng lấp đoạn | "Cửa sổ trượt" | Đưa lại N ký tự cuối của đoạn trước vào đầu đoạn kế tiếp |
| Bộ chia theo cấu trúc | "Đoạn nhận biết tiêu đề" | Cắt tại ranh giới H1/H2/H3; văn bản tiêu đề là một phần của đoạn |
| Bộ chia ngữ nghĩa | "Đoạn nhận biết chủ đề" | Tạo embedding cho câu, gom nhóm theo độ tương đồng trọng tâm, cắt khi trôi dạt |
| Trôi dạt trọng tâm | "Dịch chuyển chủ đề" | Độ tương đồng cosine giữa trung bình trượt và câu kế tiếp tụt xuống dưới ngưỡng |

## Đọc thêm

- [LongRAG: Enhancing Retrieval-Augmented Generation with Long-context LLMs (arXiv 2406.15319)](https://arxiv.org/abs/2406.15319)
- [Anthropic, Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval)
- [LlamaIndex, Chunking strategies for production RAG](https://docs.llamaindex.ai/en/stable/optimizing/production_rag/)
- Phase 11 bài 06 - kiến thức cơ bản về RAG
- Phase 11 bài 07 - RAG nâng cao
- Phase 19 bài 65 - hybrid retrieval xếp hạng các đoạn được tạo ở đây
- Phase 19 bài 68 - khung đánh giá chấm điểm lựa chọn chiến lược trong môi trường sản xuất

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/multimodal-eval) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/hybrid-retrieval-bm25-dense)
