---
schema: 1
id: end-to-end-rag-system
legacyId: phase-19-capstone-projects/69-end-to-end-rag-system
title: Hệ thống RAG đầu cuối
order: 67
numLabel: "69"
durationMin: 90
type: Build
language: Python
prereq: Phase 11 bài 06 (RAG ), 10 (đánh giá); nền tảng Track B của Phase 19
  (bài 20-29); Phase 19 bài 64, 65, 66, 67, 68
summary: Sáu bài về các bộ phận. Một pipeline. Một vòng lặp đánh giá. Một demo
  tự kết thúc. Đây là hệ thống bạn đưa lên vận hành.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/69-end-to-end-rag-system/docs/en.md
---

## Mục tiêu học tập
- Ghép bộ chia đoạn, bộ truy xuất *(chú thích: thành phần tìm tài liệu liên quan)* hybrid, bộ viết lại truy vấn, bộ xếp hạng lại *(chú thích: xếp lại kết quả tìm kiếm theo độ liên quan)* cross-encoder, và bộ sinh câu trả lời thành một pipeline đầu cuối duy nhất.
- Cài đặt bộ sinh câu trả lời trích dẫn khẳng định bằng neo đoạn, với fallback từ chối khi độ tin cậy thấp.
- Chạy bài đánh giá bài 68 trên pipeline đã lắp ráp và chứng minh bản dựng theo giai đoạn thắng mọi chỉ số so với cùng những bộ phận đó khi tách riêng.
- Xây một demo CLI tự kết thúc nạp kho fixture, chạy một tập truy vấn cố định, và thoát mã 0 kèm báo cáo tóm tắt.

## Vấn đề

Sáu bộ phận tách riêng không chứng minh được gì. Bộ chia đoạn có thể thắng recall@5 trên kho tài liệu và lại thua recall@5 của hệ thống vì bộ truy xuất không xếp hạng được thứ bộ chia đoạn phát ra. Bộ xếp hạng lại có thể nâng MRR trên một nhóm ứng viên tổng hợp và thất bại trên ứng viên bi-encoder thật vì recall của bi-encoder ở ngân sách xếp hạng lại quá thấp. Bộ viết lại truy vấn có thể đẩy tài liệu vàng lên trên một truy vấn và hỏng ở truy vấn kế tiếp vì mock LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trả về một tài liệu giả suy biến.

Bài kiểm tra tích hợp là toàn bộ pipeline chạy đầu cuối trên cùng qrels fixture, cùng chỉ số, với một tệp điều phối nối mọi thứ lại. Đó là thứ bài này xây dựng. Nếu chỉ số trên pipeline tích hợp vượt chỉ số trong demo tách riêng của từng giai đoạn, bạn đã chứng minh được hệ thống.

## Khái niệm

```mermaid
flowchart LR
  Corpus[Source Documents] --> Chunk[Chunker]
  Chunk --> Index[Hybrid Index]
  Query[User Query] --> Rewrite[Query Rewriter]
  Rewrite --> Retrieve[Hybrid Retriever]
  Index --> Retrieve
  Retrieve --> Rerank[Cross-Encoder Reranker]
  Rerank --> Gen[Answer Generator]
  Query --> Gen
  Gen --> Answer[Cited Answer]
  Answer --> Eval[Eval]
  Eval --> Report[Self-Terminating Demo Report]
```

### Lựa chọn cách nối

Pipeline là một đồ thị nhỏ. Mỗi giai đoạn là một hàm với chữ ký rõ ràng.

| Giai đoạn | Đầu vào | Đầu ra |
|-------|-------|--------|
| Bộ chia đoạn | Văn bản tài liệu | Danh sách bản ghi Chunk |
| Bộ truy xuất | Chuỗi truy vấn | Top-N bản ghi Chunk |
| Bộ viết lại (tùy chọn) | Chuỗi truy vấn | Danh sách cách viết lại + tài liệu giả định |
| Bộ xếp hạng lại | Truy vấn, ứng viên | Top-K bản ghi Chunk kèm điểm cross |
| Bộ sinh | Truy vấn, top-K bản ghi Chunk | Chuỗi câu trả lời kèm trích dẫn |

Việc ghép nối đơn giản khi mỗi chữ ký ổn định. Lớp `Pipeline` của bài giữ năm giai đoạn và một phương thức `query` chạy chúng theo thứ tự. Mọi giai đoạn đều thay thế được: truyền một bộ chia đoạn, bộ truy xuất, bộ viết lại, bộ xếp hạng lại, hoặc bộ sinh khác và pipeline vẫn chạy.

### Bộ sinh câu trả lời có trích dẫn

Bộ sinh là giai đoạn cuối và dễ hỏng nhất. Bài này cung cấp một mock generator tất định:

1. Lấy top-K đoạn đã xếp hạng lại.
2. Chọn tối đa hai đoạn có văn bản trùng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* nội dung với truy vấn nhiều nhất.
3. Phát ra câu trả lời là nối một câu từ mỗi đoạn được chọn, mỗi câu theo sau bởi một neo `[doc_id:chunk_index]`.
4. Nếu không đoạn nào có độ trùng vượt ngưỡng từ chối, phát "I do not know" không kèm trích dẫn.

Trong production bạn thay mock bằng một lời gọi LLM thật với prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* mẫu:

```
You are answering a question using only the snippets below.
Cite every claim with the anchor in parentheses.
If the snippets do not answer the question, say "I do not know".

Question: {query}

Snippets:
{enumerated chunks with anchors}

Answer:
```

Đường từ chối khi độ tin cậy thấp là lý do toàn bộ việc ghi lại điểm rank-1 của cross-encoder. Nếu nó nằm dưới ngưỡng của kho tài liệu, bộ sinh từ chối. Đây là van an toàn trước câu trả lời ảo giác.

### Demo tự kết thúc

Demo chạy mọi thứ đầu cuối. Nó in phân tích theo từng giai đoạn của một truy vấn, chạy bài đánh giá trên bốn qrels fixture, in bảng chỉ số, và thoát mã 0 nếu mọi chỉ số bài 68 đạt ngưỡng đặt trong demo. Nếu chỉ số nào dưới ngưỡng, demo thoát mã khác 0 kèm thông báo nêu tên chỉ số thất bại.

Đây là hình dạng của một smoke test CI. Pipeline chạy ngoại tuyến, nhanh, tất định. Các ngưỡng được đặt cố ý chặt trên fixture để bất kỳ hồi quy nào trong sáu bài đều làm demo thất bại.

![Sơ đồ minh họa](assets/rag-pipeline-flow.png)

## Xây dựng

`code/main.py` cài đặt:

- `Chunk` - bản ghi được mang qua mọi giai đoạn (mở rộng hình dạng bài 64 với chunk_index và doc_id nguồn).
- `Chunker` - chọn một chiến lược từ bài 64 (mặc định chia đệ quy).
- `HybridIndex` - gói BM25 + dense + RRF từ bài 65.
- `Rewriter` (tùy chọn) - chọn một trong HyDE, multi-query, phân tách từ bài 67 theo độ dài truy vấn và sự hiện diện của liên từ.
- `Reranker` - cross-encoder đã huấn luyện từ bài 66, với tập huấn luyện fixture nhỏ hơn để hội tụ trong vài giây.
- `Generator` - mock generator tất định có trích dẫn và từ chối khi độ tin cậy thấp.
- `Pipeline` - ghép năm giai đoạn với phương thức `query(question)` trả về `Result(answer, top_k, latency_ms_per_stage)`.
- `run_demo()` - nạp kho tài liệu, chạy ba truy vấn fixture, chạy bài đánh giá, in kết quả, đặt mã thoát theo ngưỡng.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra là một vết truy vấn được in, bảng đánh giá đầy đủ, và tình trạng đạt/không đạt cuối cùng. Trả mã thoát 0 trên fixture.

## Những dạng lỗi demo sẽ che giấu

**Ranh giới bộ chia đoạn trôi.** Nếu bạn đổi chiến lược bộ chia đoạn giữa lượt dán nhãn qrels và demo, id tài liệu vàng không còn khớp. Khóa chiến lược bộ chia đoạn trong tệp qrels. Demo có một phần đầu nêu tên bộ chia đoạn.

**Tập huấn luyện của bộ xếp hạng lại rò vào bài đánh giá.** 14 bộ ba huấn luyện ở bài 66 gồm các truy vấn giống truy vấn đánh giá. Trong production, giữ truy vấn đánh giá tách biệt hoàn toàn. Truy vấn đánh giá của demo được cố ý rời khỏi tập huấn luyện xếp hạng lại.

**Mock generator che giấu rủi ro ảo giác.** Mock không thể ảo giác vì nó chỉ phát văn bản từ các đoạn đã truy xuất. Bài ghi chú điều này và chỉ đường thay bằng model thật cho production.

**Không có streaming.** Pipeline trả toàn bộ câu trả lời sau mỗi giai đoạn. Một hệ thống production sẽ stream đầu ra của bộ sinh. Streaming nằm ngoài phạm vi; chỉ số chấm câu trả lời hoạt động trên chuỗi cuối cùng dù cách nào đi nữa.

**Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* là offline.** Các lời gọi mock LLM tốn thời gian hằng số. Lời gọi LLM thật chiếm ưu thế. Hãy lập ngân sách độ trễ trong phạm vi yêu cầu; đo thời gian theo từng giai đoạn của bài chỉ đo công việc CPU.

## Sử dụng

Các mẫu production:

- Đưa tệp pipeline dưới một bộ điều phối duy nhất với giao diện giai đoạn rõ ràng. Tránh rải việc nối khắp repo.
- Chạy bài đánh giá trước mỗi lần merge chạm vào một giai đoạn. Nếu bài đánh giá giảm, merge không được vào.
- Lưu vết chỉ số mỗi lần CI chạy để bạn có thể quy hồi quy về một lần thay giai đoạn.
- Thêm tập smoke gồm 20 truy vấn (tập con của tập hồi quy) chạy dưới 30 giây; tập hồi quy đầy đủ chạy hằng đêm.

## Hoàn thiện

Tệp pipeline trong bài này là hình dạng mà các bài Track F còn lại của Phase 19 giả định. Các bài sau sẽ thêm tự động hóa nạp dữ liệu, đánh chỉ mục lũy tiến, telemetry, và lớp phục vụ lên trên. Nửa truy xuất, xếp hạng lại, viết lại, và đánh giá đã hoàn chỉnh ở đây.

## Bài tập

1. Thêm bộ chọn chiến lược theo từng truy vấn bên trong bộ viết lại: các heuristic từ bài 67 (độ dài, liên từ, tỷ lệ thuật ngữ chuyên môn) chọn HyDE, multi-query, hoặc phân tách.
2. Thêm lời gọi LLM thật cho bộ sinh sau một cờ env. Mặc định dùng mock. Đo chênh lệch độ trễ.
3. Mở rộng demo nhận cờ `--corpus path` nạp kho tài liệu thật. Chạy lại bài đánh giá và kiểm tra ngưỡng.
4. Thêm cờ `--strategy` cho bộ chia đoạn. Đo đóng góp của từng chiến lược vào recall đầu cuối.
5. Thêm giao diện bộ sinh streaming và đưa nó vào bài đánh giá. Xác nhận faithfulness được tính trên chuỗi cuối cùng chứ không trên tiền tố đã stream.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Nó thực sự nghĩa là gì |
|------|-----------------|------------------------|
| Pipeline | "RAG pipeline" | Các giai đoạn đã ghép từ nạp dữ liệu đến câu trả lời có trích dẫn |
| Neo trích dẫn | "Liên kết nguồn" | Tham chiếu (doc_id, chunk_index) gắn với mỗi khẳng định |
| Từ chối khi độ tin cậy thấp | "I do not know" | Bộ sinh không trả lời khi điểm top-1 của bộ xếp hạng lại dưới ngưỡng |
| Tập smoke | "Đánh giá CI" | Tập con qrels tối thiểu chạy trong mọi kiểm tra PR |
| Giao diện giai đoạn | "Chữ ký hàm" | Kiểu đầu vào và đầu ra ổn định của mỗi giai đoạn pipeline |

## Đọc thêm

- [Anthropic, Building search and retrieval](https://www.anthropic.com/news/contextual-retrieval)
- [Pinterest, MCP internal search](https://medium.com/pinterest-engineering) - kiến trúc production tham chiếu
- [Ragas: Automated Evaluation of RAG Pipelines](https://docs.ragas.io)
- Phase 11 bài 06 - nền tảng RAG
- Phase 19 bài 64-68 - các bộ phận được ghép ở đây

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/rag-eval-precision-recall) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/task-spec-format)
