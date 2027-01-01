---
schema: 1
id: hybrid-memory-mem0
legacyId: phase-14-agent-engineering/09-hybrid-memory-mem0
title: "Bộ nhớ lai: vector, đồ thị và khóa–giá trị"
order: 9
numLabel: "09"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 07 và 08, Phase 14.
summary: Bộ nhớ lai duy trì ba kho song song. Vector tra theo ngữ nghĩa, KV tra
  nhanh dữ kiện, đồ thị xử lý quan hệ thực thể. Khi lấy lại, một hàm điểm hợp
  nhất chúng. Mem0 (Chhikara và cộng sự, 2025) là một cài đặt tham chiếu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md
---

## Mục tiêu học tập

- Giải thích vì sao chỉ vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, graph hoặc KV không đáp ứng đủ mẫu truy vấn của tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*.
- Nêu ba kho song song của Mem0 và kiểu truy vấn mỗi kho tối ưu.
- Mô tả điểm hợp nhất gồm liên quan, quan trọng và độ mới, kết hợp theo trọng số.
- Dựng ba kho mẫu bằng thư viện chuẩn với `add()` và `search()` theo mẫu này.

## Vấn đề

Vector phù hợp câu hỏi tương đồng ngữ nghĩa như “tuần trước nói gì về drift?”. KV phù hợp tra chính xác như “số điện thoại là gì?”. Đồ thị truy được quan hệ như “khách hàng nào chung đơn vị thanh toán?”. Một phiên làm việc có thể cần cả ba. Mem0 đưa chúng sau cùng bề mặt `add` và `search`, rồi hợp nhất bằng điểm.

## Khái niệm

### Ba kho chạy song song

Với `add(text,user_id,metadata)`, Mem0 (arXiv:2504.19413, tháng 4/2025) làm như sau:

1. Dùng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trích xuất dữ kiện ứng viên.
2. Ghi embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* vào kho vector để tìm tương đồng.
3. Ghi vào KV theo `(user_id,fact_type,entity)` để tra $O(1)$.
4. Ghi cạnh có kiểu vào Mem0g để truy vấn quan hệ.

Với `search(query,user_id)`:

1. Kho vector trả top-k theo cosine.
2. KV trả kết quả khớp trực tiếp khóa suy từ truy vấn.
3. Đồ thị trả đồ thị con đi được từ thực thể truy vấn.
4. Bộ hợp nhất chấm điểm các kết quả.

### Chấm điểm hợp nhất

```
score = w_relevance * relevance(q, record)
      + w_importance * importance(record)
      + w_recency * recency(record)
```

Độ liên quan có thể là cosine vector, khớp chính xác KV hoặc trọng số đường đi. Độ quan trọng được gắn khi ghi hoặc học từ dữ liệu, vì tên, ID và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* thường quan trọng hơn. Độ mới giảm theo hàm mũ kể từ lần ghi hay đọc. Chat có thể ưu tiên `w_recency`, tuân thủ ưu tiên `w_importance` và truy xuất ưu tiên `w_relevance`.

### Mem0g và thời gian hiệu lực

Khi dữ kiện mới mâu thuẫn với cạnh hiện có, Mem0g đánh dấu cạnh cũ hết hiệu lực và vẫn lưu lịch sử. Truy vấn “tháng Ba ở thành phố nào?” chỉ đi qua phần đồ thị hợp lệ vào mốc đó. Đây là cách lưu cả bằng chứng cập nhật và trạng thái hiện hành.

### Kết quả benchmark

Bài gốc nêu LoCoMo 91,6, LongMemEval 93,4 và BEAM 1M 64,1. Các baseline toàn ngữ cảnh 128k, vector phẳng và KV phẳng thấp hơn từ khoảng 10 điểm trong phép so sánh của bài. Con số hỗ trợ xem xét thiết kế hợp nhất. Lựa chọn triển khai vẫn dựa vào kiểu vận hành cụ thể.

### Phạm vi bộ nhớ

- **User:** Lưu xuyên phiên theo `user_id`.
- **Session:** Lưu trong một thread.
- **Agent:** Lưu trạng thái riêng từng instance.

Mỗi lần ghi chỉ định phạm vi. Khi tìm có thể hợp nhất qua nhiều phạm vi với trọng số riêng sau khi kiểm quyền. Trộn scope sai có thể làm lộ dự án của Bob trong phiên Alice.

### Những điểm dễ hỏng

- **Embedding drift:** Khi corpus lớn lên, chất lượng xếp hạng giảm. Có thể nhúng lại định kỳ nhóm N bản ghi dùng nhiều.
- **Schema KV phình:** Các nhóm tự thêm `type` vào khóa. Kiểm danh sách kiểu định kỳ.
- **Đồ thị phình:** Bộ trích xuất nhiễu tạo quá nhiều cạnh mỗi thông điệp. Giới hạn cạnh mỗi lần `add` và bỏ cạnh độ tin cậy thấp.

```mermaid
flowchart TD
    N0["Truy vấn"]
    N1["Vector top-k"]
    N2["KV khớp khóa"]
    N3["Đồ thị con"]
    N4["Chấm và hợp nhất"]
    N5["Lọc theo quyền và phạm vi"]
    N6["Kết quả"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N1 --> N4
    N2 --> N4
    N3 --> N4
    N4 --> N5
    N5 --> N6
```

[Hình PNG · Hợp nhất vector, KV và graph khi truy xuất](/api/media/ai-engineering/sections/agent-engineering/assets/09-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/hybrid-memory-mem0/code/main.py) dùng:

- `VectorStore` lấy độ trùng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* làm embedding giả.
- `KVStore` dùng dict khóa `(user_id,fact_type,entity)`.
- `GraphStore` giữ cạnh (subject, relation, object, valid).
- `Mem0` gom `add()`, `search()`, điểm hợp nhất và retrieval có phạm vi.
- Trace mẫu chạy nhiều người dùng và phiên.

```
python3 code/main.py
```

Kết quả hiện ba đường lấy riêng và top-k đã hợp nhất. Đổi các trọng số ở đầu `main()` để quan sát thứ hạng.

## Sử dụng

Mem0 theo Apache 2.0 có thể tự host với Postgres, Qdrant và Neo4j hoặc dùng dịch vụ quản lý. Letta cho tích hợp backend vector/graph vào ba tầng. Zep là lựa chọn thương mại có đồ thị theo thời gian và bộ trích xuất. Tự xây khi cần kiểm soát extractor cho tuân thủ hoặc nhấn độ mới trong voice agent.

## Đóng gói để dùng lại

[`outputs/skill-hybrid-memory.md`](/api/resources/ai-engineering/agent-engineering/hybrid-memory-mem0/outputs/skill-hybrid-memory.md) sinh khung ba kho, điểm hợp nhất, phạm vi và cơ chế hết hiệu lực theo thời gian.

## Bài tập

1. Thay độ trùng token bằng embedding thật, ví dụ sentence-transformers, Ollama hoặc OpenAI embeddings. Đo recall@10 trên hội thoại dài tổng hợp. Thứ hạng trôi ra sao qua 1.000 lượt ghi?
2. Thêm `search(query,as_of=timestamp)`, chỉ trả bản ghi hợp lệ ở mốc đó. Kho nào cần sửa nhiều nhất?
3. Thêm bộ phát hiện mâu thuẫn. Vô hiệu cạnh cũ, ghi cả cũ lẫn mới. Thử chuyển nơi cư trú từ Berlin sang Lisbon.
4. Thêm chiều `user_feedback` vào điểm hợp nhất. Tránh tác nhân chỉ trả bản ghi vốn đã được thích bằng cách nào?
5. Đọc tài liệu Mem0, chuyển mẫu sang client `mem0`, rồi so chất lượng qua cùng 20 truy vấn.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Hybrid memory | Vector, graph, KV | Ghi ba kho, hợp nhất khi truy xuất |
| Fact extraction | Nạp bộ nhớ | LLM tách nội dung thành thực thể, quan hệ và dữ kiện |
| Fusion scoring | Xếp theo điểm | Tổng trọng số liên quan, quan trọng, độ mới |
| Scope | Phạm vi | User, session hoặc agent quyết định khả năng nhìn thấy |
| Mem0g | Đồ thị bộ nhớ | Cạnh có kiểu và khoảng hiệu lực |
| Temporal invalidation | Vô hiệu theo thời gian | Chấm dứt hiệu lực cạnh cũ và giữ dữ liệu lịch sử |
| Embedding drift | Chất lượng retrieval giảm | Corpus lớn khiến kết quả vector trôi |

## Đọc thêm

- Bài báo gốc về Mem0. [Chhikara et al., Mem0 (arXiv:2504.19413)](https://arxiv.org/abs/2504.19413)
- API production, SDK và dịch vụ cloud quản lý. [Mem0 docs](https://docs.mem0.ai/platform/overview)
- Tiền thân về ngữ cảnh ảo. [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560)
- Thiết kế ba tầng có liên quan. [Letta, Memory Blocks blog](https://www.letta.com/blog/memory-blocks)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/memory-blocks-sleep-time-compute) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/skill-libraries-voyager)
