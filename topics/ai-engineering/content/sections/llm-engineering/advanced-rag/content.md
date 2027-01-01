---
schema: 1
id: advanced-rag
legacyId: phase-11-llm-engineering/07-advanced-rag
title: "RAG nâng cao: phân đoạn, tìm kết hợp và xếp hạng lại"
order: 7
numLabel: "07"
durationMin: 90
type: Thực hành xây dựng
language: Python
prereq: Bài 06
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/07-advanced-rag/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/advanced-rag/code/main.py)

> Truy xuất top-k theo embedding xử lý tốt câu hỏi đơn giản. Nhiều bước suy luận, truy vấn mơ hồ và kho hàng triệu đoạn cần thêm tín hiệu và kiểm tra ở từng tầng.

**Liên quan:** Phase 05 bài 23 trình bày sáu cách chia đoạn gồm đệ quy, ngữ nghĩa, theo câu, cha–con, late chunking và contextual retrieval, kèm benchmark Vectara/Anthropic.

## Mục tiêu học tập

- Giữ cấu trúc và ngữ cảnh khi chia đoạn ngữ nghĩa, đệ quy và cha–con.
- Kết hợp BM25 với vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* search rồi xếp hạng lại bằng cross-encoder.
- Dùng các kỹ thuật biến đổi truy vấn như HyDE, multi-query và step-back.
- Chẩn đoán lấy nhầm đoạn, thiếu bằng chứng và gãy suy luận nhiều bước.

## Bài toán

RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* cơ bản trên kho nhỏ hoạt động với câu hỏi trực tiếp. Hãy thử ba kiểu khó hơn.

- **Mơ hồ.** “Doanh thu quý trước là bao nhiêu?” tìm được chiến lược và dự báo, nhưng đoạn thật ghi 47,2 triệu USD trong Q3/2025 và dùng chữ “earnings” thay vì “revenue”. Đoạn gần nghĩa chưa chắc có con số.
- **Nhiều bước.** “Đội nào cải thiện điểm hài lòng nhất?” cần tìm điểm cũ và mới từng đội ở nhiều báo cáo, rồi so mức tăng.
- **Kho lớn.** Đáp án ở đoạn 1.847.293 trong 2 triệu đoạn. Top 5 ra 14, 89.201, 1.200.000, 44 và 901.333. Sai số ANN và nhiều hàng xóm gần làm đoạn cần thiết rơi khỏi top-k.

Bốn hướng sửa là tìm kết hợp, chấm lại ứng viên, cải thiện truy vấn, và truy xuất theo đơn vị tài liệu hợp lý.

## Khái niệm

### Tìm kiếm kết hợp bằng ngữ nghĩa và từ khóa

Vector search có thể nối “hủy đăng ký” với “chấm dứt gói” dù ít trùng từ, nhưng model có thể coi mã lỗi E-4021 là nhiễu. BM25 giữ chính xác mã lỗi và yếu với cách diễn đạt khác. Hybrid search chạy cả hai rồi ghép danh sách.

```
BM25(q, d) = sum over terms t in q:
    IDF(t) * (tf(t,d) * (k1 + 1)) / (tf(t,d) + k1 * (1 - b + b * |d| / avgdl))
```

Trong BM25, `tf(t,d)` là tần suất từ t trong d, `IDF(t)` là độ hiếm, `|d|` là độ dài tài liệu và `avgdl` là độ dài trung bình. `k1` điều chỉnh mức bão hòa (mốc 1,2), `b` điều chỉnh chuẩn hóa độ dài (mốc 0,75). Từ hiếm trùng truy vấn được ưu tiên. Lặp “revenue” 50 lần không làm liên quan hơn 50 lần.

### Hợp nhất thứ hạng nghịch đảo (RRF)

```
RRF_score(d) = sum over rankings R:
    1 / (k + rank_R(d))
```

Cộng $1/(k+\mathrm{rank})$ ở các danh sách, với k thường 60 để hạng đầu không lấn át toàn bộ. Hạng 1 vector và hạng 5 BM25 cho 0,0164 + 0,0154 = 0,0318. Hạng 3 và hạng 2 cho 0,0159 + 0,0161 = 0,0320. Tài liệu đứng cao ở cả hai nhận điểm tốt. Vì dùng hạng, hai phân bố điểm gốc không cần cùng thang.

### Xếp hạng lại

Truy xuất vector dùng bi-encoder mã hóa riêng, tính trước vector và tìm qua hàng triệu tài liệu. Cross-encoder đọc cả cặp query–tài liệu và chấm sự liên quan trực tiếp. Nhờ tương tác giữa token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, nó có thể nối “lợi nhuận Q3 là bao nhiêu?” với đoạn “47,2 triệu USD trong Q3” mà tầng đầu bỏ qua.

Bài nêu chênh tốc độ 100–1.000× tùy thiết lập. Điểm cặp phụ thuộc truy vấn nên không thể tính trước cho mọi tài liệu. Lấy khoảng 50 ứng viên hybrid rồi xếp lại còn 5.

```mermaid
flowchart TD
    Q["Truy vấn"] --> B["BM25"]
    Q --> V["Vector search"]
    B --> H["Hợp nhất khoảng 50 ứng viên"]
    V --> H
    H --> R["Cross-encoder chọn top 5"]
    R --> P["Lắp prompt và trả lời"]
```

- Cohere Rerank 3.5 là API quản lý và đa ngữ, phù hợp kho hỗn hợp.
- Voyage rerank-2.5 được bài giới thiệu vì độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* thấp.
- Jina-Reranker-v2 Multilingual mở, hỗ trợ hơn 100 ngôn ngữ.
- bge-reranker-v2-m3 là mốc mở có chất lượng.
- `cross-encoder/ms-marco-MiniLM-L-6-v2` chạy CPU để prototype.
- ColBERTv2/Jina-ColBERT-v2 chấm tương tác muộn giữa nhiều vector token. Chi phí phụ thuộc số token cần đối sánh và số ứng viên.

### Biến đổi truy vấn

“Cái chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* mới hôm trước ấy là gì?” thiếu từ khóa. Query rewriting viết lại thành “thay đổi và cập nhật chính sách gần đây”, có thể lấy thêm thông tin từ hội thoại.

```
User: "What was that thing about the new policy change?"
Rewritten: "Recent policy changes and updates"
```

HyDE sinh tài liệu giả định, embed tài liệu đó rồi tìm tài liệu thật. Ví dụ hỏi hoàn tiền cho enterprise, mô hình giả định có 60 ngày, hoàn theo tỷ lệ và xử lý 5–7 ngày làm việc. Các con số giả định chỉ là dữ liệu tìm kiếm. Căn cứ trả lời phải đến từ tài liệu truy xuất.

```
Query: "What is the refund policy for enterprise?"
Hypothetical answer: "Enterprise customers are eligible for a full refund
within 60 days of purchase. Refunds are pro-rated based on the remaining
subscription period and processed within 5-7 business days."
```

Câu hỏi và đoạn trả lời khác cấu trúc ngôn ngữ. Với HyDE, vector của đoạn giả có thể gần kiểu câu trả lời hơn. Tốn thêm một lượt LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trước truy xuất, khoảng 500–2.000 ms theo bài. Multi-query và step-back là những hướng khác nêu ở mục tiêu: mở rộng cách diễn đạt hoặc lùi về câu hỏi tổng quát hơn trước khi tìm.

### Chia đoạn cha–con

Lập chỉ mục đoạn con khoảng 128 token để trùng đích. Khi tìm được, đưa đoạn cha khoảng 512 token vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* để giữ bối cảnh. Ví dụ truy vấn hoàn tiền enterprise khớp đoạn “60 ngày theo tỷ lệ”, còn cha chứa cả thời gian xử lý và cách gửi yêu cầu.

```mermaid
flowchart TD
    P["Cha: toàn mục hoàn tiền, 512 token"] --> A["Con: gói chuẩn, 30 ngày"]
    P --> B["Con: enterprise, 60 ngày theo tỷ lệ"]
    P --> C["Con: xử lý 5–7 ngày và cách gửi"]
    Q["Hỏi hoàn tiền enterprise"] -->|Khớp| B
    B -. Trả toàn mục .-> P
```

### Lọc metadata

Lọc ngày, nguồn, nhóm, người viết hoặc ngôn ngữ trước khi tìm vector. Với “chính sách bảo mật tháng trước thay đổi gì?”, chỉ tìm tài liệu nhóm bảo mật trong 30 ngày. Đoạn cũ hai năm có thể rất gần ngữ nghĩa nhưng sai mốc. Lưu metadata nguồn, ngày, nhóm, tác giả và phiên bản cạnh mỗi chunk. Tiền lọc giảm không gian tìm.

### Đánh giá

- **Recall@k.** Đo phần tài liệu liên quan đã biết xuất hiện trong top-k. Với câu chỉ có bằng chứng ở đoạn 47, kiểm tra đoạn 47 có nằm trong top 5.
- **Faithfulness.** Xem mỗi mệnh đề của câu trả lời có bằng chứng trong đoạn truy xuất. Nguồn ghi 60 ngày, câu trả lời 90 ngày là lỗi trung thực dù tìm đúng.
- **Độ đúng đáp án.** So với đáp án chuẩn ở đầu cuối, chịu ảnh hưởng của cả retrieval lẫn generation.

```mermaid
flowchart TD
    T["Câu hỏi, đáp án chuẩn và ID nguồn"] --> R["Recall@k: lấy đúng đoạn?"]
    T --> F["Faithfulness: đáp án có bằng chứng?"]
    T --> C["Correctness: khớp đáp án chuẩn?"]
    R --> D["Khoanh vùng khâu cần sửa"]
    F --> D
    C --> D
```

![Chất lượng bằng chứng quyết định bước tiếp theo](assets/agentic-rag-loop.png)

*Chất lượng bằng chứng quyết định bước tiếp theo*

## Tự xây dựng

### Bước 1. BM25

```python
import math
from collections import Counter

class BM25:
    def __init__(self, k1=1.2, b=0.75):
        self.k1 = k1
        self.b = b
        self.docs = []
        self.doc_lengths = []
        self.avg_dl = 0
        self.doc_freqs = {}
        self.n_docs = 0

    def index(self, documents):
        self.docs = documents
        self.n_docs = len(documents)
        self.doc_lengths = []
        self.doc_freqs = {}

        for doc in documents:
            words = doc.lower().split()
            self.doc_lengths.append(len(words))
            unique_words = set(words)
            for word in unique_words:
                self.doc_freqs[word] = self.doc_freqs.get(word, 0) + 1

        self.avg_dl = sum(self.doc_lengths) / self.n_docs if self.n_docs else 1

    def score(self, query, doc_idx):
        query_words = query.lower().split()
        doc_words = self.docs[doc_idx].lower().split()
        doc_len = self.doc_lengths[doc_idx]
        word_counts = Counter(doc_words)
        score = 0.0

        for term in query_words:
            if term not in word_counts:
                continue
            tf = word_counts[term]
            df = self.doc_freqs.get(term, 0)
            idf = math.log((self.n_docs - df + 0.5) / (df + 0.5) + 1)
            numerator = tf * (self.k1 + 1)
            denominator = tf + self.k1 * (1 - self.b + self.b * doc_len / self.avg_dl)
            score += idf * numerator / denominator

        return score

    def search(self, query, top_k=10):
        scores = [(i, self.score(query, i)) for i in range(self.n_docs)]
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores[:top_k]
```

### Bước 2. Hợp nhất RRF

```python
def reciprocal_rank_fusion(ranked_lists, k=60):
    scores = {}
    for ranked_list in ranked_lists:
        for rank, (doc_id, _) in enumerate(ranked_list):
            if doc_id not in scores:
                scores[doc_id] = 0.0
            scores[doc_id] += 1.0 / (k + rank + 1)
    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return fused
```

### Bước 3. Pipeline hybrid

```python
def hybrid_search(query, chunks, vector_embeddings, vocab, idf, bm25_index, top_k=5, fusion_k=60):
    query_emb = tfidf_embed(query, vocab, idf)
    vector_results = search(query_emb, vector_embeddings, top_k=top_k * 3)
    bm25_results = bm25_index.search(query, top_k=top_k * 3)
    fused = reciprocal_rank_fusion([vector_results, bm25_results], k=fusion_k)
    return fused[:top_k]
```

### Bước 4. Reranker đơn giản

Demo dùng từ trùng, mức độ quan trọng và cụm từ. Production có thể dùng cross-encoder.

```python
def rerank(query, candidates, chunks):
    query_words = set(query.lower().split())
    stop_words = {"the", "a", "an", "is", "are", "was", "were", "what", "how",
                  "why", "when", "where", "do", "does", "for", "of", "in", "to",
                  "and", "or", "on", "at", "by", "it", "its", "this", "that",
                  "with", "from", "be", "has", "have", "had", "not", "but"}
    query_terms = query_words - stop_words

    scored = []
    for doc_id, initial_score in candidates:
        chunk = chunks[doc_id].lower()
        chunk_words = set(chunk.split())

        term_overlap = len(query_terms & chunk_words)

        query_bigrams = set()
        q_list = [w for w in query.lower().split() if w not in stop_words]
        for i in range(len(q_list) - 1):
            query_bigrams.add(q_list[i] + " " + q_list[i + 1])
        bigram_matches = sum(1 for bg in query_bigrams if bg in chunk)

        position_boost = 0
        for term in query_terms:
            pos = chunk.find(term)
            if pos != -1 and pos < len(chunk) // 3:
                position_boost += 0.5

        rerank_score = (
            term_overlap * 1.0
            + bigram_matches * 2.0
            + position_boost
            + initial_score * 5.0
        )
        scored.append((doc_id, rerank_score))

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored
```

### Bước 5. HyDE

```python
def hyde_generate_hypothesis(query):
    templates = {
        "what": "The answer to '{query}' is as follows: Based on our documentation, {topic} involves specific policies and procedures that define how the process works.",
        "how": "To address '{query}': The process involves several steps. First, you need to initiate the request. Then, the system processes it according to the defined rules.",
        "default": "Regarding '{query}': Our records indicate specific details and policies related to this topic that provide a comprehensive answer."
    }
    query_lower = query.lower()
    if query_lower.startswith("what"):
        template = templates["what"]
    elif query_lower.startswith("how"):
        template = templates["how"]
    else:
        template = templates["default"]

    topic_words = [w for w in query.lower().split()
                   if w not in {"what", "is", "the", "how", "do", "does", "a", "an",
                                "for", "of", "to", "in", "on", "at", "by", "and", "or"}]
    topic = " ".join(topic_words) if topic_words else "this topic"

    return template.format(query=query, topic=topic)


def hyde_search(query, chunks, vector_embeddings, vocab, idf, top_k=5):
    hypothesis = hyde_generate_hypothesis(query)
    hypothesis_emb = tfidf_embed(hypothesis, vocab, idf)
    results = search(hypothesis_emb, vector_embeddings, top_k)
    return results, hypothesis
```

### Bước 6. Đoạn cha–con

```python
def create_parent_child_chunks(text, parent_size=200, child_size=50):
    words = text.split()
    parents = []
    children = []
    child_to_parent = {}

    parent_idx = 0
    start = 0
    while start < len(words):
        parent_end = min(start + parent_size, len(words))
        parent_text = " ".join(words[start:parent_end])
        parents.append(parent_text)

        child_start = start
        while child_start < parent_end:
            child_end = min(child_start + child_size, parent_end)
            child_text = " ".join(words[child_start:child_end])
            child_idx = len(children)
            children.append(child_text)
            child_to_parent[child_idx] = parent_idx
            child_start += child_size

        parent_idx += 1
        start += parent_size

    return parents, children, child_to_parent
```

### Bước 7. Đo trung thực với nguồn

```python
def evaluate_faithfulness(answer, retrieved_chunks):
    answer_sentences = [s.strip() for s in answer.split(".") if len(s.strip()) > 10]
    if not answer_sentences:
        return 1.0, []

    grounded = 0
    ungrounded = []
    context = " ".join(retrieved_chunks).lower()

    for sentence in answer_sentences:
        words = set(sentence.lower().split())
        stop_words = {"the", "a", "an", "is", "are", "was", "were", "and", "or",
                      "to", "of", "in", "for", "on", "at", "by", "it", "this", "that"}
        content_words = words - stop_words
        if not content_words:
            grounded += 1
            continue

        matched = sum(1 for w in content_words if w in context)
        ratio = matched / len(content_words) if content_words else 0

        if ratio >= 0.5:
            grounded += 1
        else:
            ungrounded.append(sentence)

    score = grounded / len(answer_sentences) if answer_sentences else 1.0
    return score, ungrounded


def evaluate_retrieval_recall(queries_with_relevant, retrieval_fn, k=5):
    total_recall = 0.0
    results = []

    for query, relevant_indices in queries_with_relevant:
        retrieved = retrieval_fn(query, k)
        retrieved_indices = set(idx for idx, _ in retrieved)
        relevant_set = set(relevant_indices)
        hits = len(retrieved_indices & relevant_set)
        recall = hits / len(relevant_set) if relevant_set else 1.0
        total_recall += recall
        results.append({
            "query": query,
            "recall": recall,
            "hits": hits,
            "total_relevant": len(relevant_set)
        })

    avg_recall = total_recall / len(queries_with_relevant) if queries_with_relevant else 0
    return avg_recall, results
```

## Đưa vào sử dụng

Ví dụ reranker cross-encoder thật.

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")

def rerank_with_cross_encoder(query, candidates, chunks, top_k=5):
    pairs = [(query, chunks[doc_id]) for doc_id, _ in candidates]
    scores = reranker.predict(pairs)
    scored = list(zip([doc_id for doc_id, _ in candidates], scores))
    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:top_k]
```

Ví dụ API Cohere.

```python
import cohere

co = cohere.Client()

def rerank_with_cohere(query, candidates, chunks, top_k=5):
    docs = [chunks[doc_id] for doc_id, _ in candidates]
    response = co.rerank(
        model="rerank-english-v3.0",
        query=query,
        documents=docs,
        top_n=top_k
    )
    return [(candidates[r.index][0], r.relevance_score) for r in response.results]
```

Ví dụ HyDE với LLM.

```python
import anthropic

client = anthropic.Anthropic()

def hyde_with_llm(query):
    response = client.messages.create(
        model="claude-sonnet-5",
        max_tokens=256,
        messages=[{
            "role": "user",
            "content": f"Write a short paragraph that would be a good answer to this question. Do not say you don't know. Just write what the answer would look like.\n\nQuestion: {query}"
        }]
    )
    return response.content[0].text
```

Ví dụ hybrid bằng Weaviate.

```python
import weaviate

client = weaviate.connect_to_local()

collection = client.collections.get("Documents")
response = collection.query.hybrid(
    query="enterprise refund policy",
    alpha=0.5,
    limit=10
)
```

`alpha` bằng 0 là BM25, bằng 1 là vector, 0,5 cân hai phía theo quy ước ví dụ. Bài gợi ý thử vùng 0,3–0,7 rồi đo.

## Đóng gói sản phẩm

`outputs/prompt-advanced-rag-debugger.md` khoanh vùng lỗi chất lượng. `outputs/skill-advanced-rag.md` hướng dẫn xây hybrid search và reranking cho production.

**Mẫu thực hành kèm theo**

- [prompt-advanced-rag-debugger.md](/api/resources/ai-engineering/llm-engineering/advanced-rag/outputs/prompt-advanced-rag-debugger.md) — Nhận query sai, đoạn chuẩn, top 50, top-k và đáp án. Khoanh lỗi ở bước lập chỉ mục, lấy ứng viên, rerank hoặc generation. Đề xuất thay đổi kiểm chứng được, chẳng hạn thêm metadata, hybrid, query rewrite hoặc đổi cách chunk, rồi chạy lại cùng bộ ca.
- [skill-advanced-rag.md](/api/resources/ai-engineering/llm-engineering/advanced-rag/outputs/skill-advanced-rag.md) — Khi basic RAG hụt, đo từng lớp trước. Thử BM25 + vector, ghép RRF và rerank top ứng viên. Dùng HyDE cho chênh cách hỏi, cha–con cho thiếu ngữ cảnh, metadata cho phạm vi ngày/nhóm. Báo Recall@k, faithfulness và độ đúng cuối.

## Bài tập

1. Với năm truy vấn mẫu, so BM25, vector và hybrid ở kết quả hạng nhất. Kiểm tra kỳ vọng hybrid tốt nhất ít nhất 3/5 ca.
2. Thêm `category` security, billing, api hoặc product. Trước khi tìm vector, chỉ giữ nhóm liên quan. Thử “Đang dùng loại mã hóa nào?” để xác nhận chỉ tìm trong security.
3. Làm HyDE với hàm mô phỏng sinh của bài 06. So độ liên quan top 3 giữa tìm trực tiếp và HyDE trên năm truy vấn. Chú ý câu mơ hồ.
4. Thử `child_size=30`, `parent_size=100`. Tìm con và đưa cha vào prompt. So đầu ra với chia cố định `chunk_size=50`.
5. Tạo 10 câu có đoạn đáp án gán nhãn. Đo Recall@3, @5, @10 với vector, BM25, hybrid và hybrid + rerank. Vẽ số liệu và tìm nơi rerank có lợi nhất.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| BM25 | Tìm từ khóa | Xếp theo tần suất, độ hiếm và chuẩn hóa độ dài |
| Hybrid search | Tìm kết hợp | Chạy semantic và BM25 rồi ghép |
| RRF | Ghép thứ hạng | Cộng `1/(k + rank)` qua các danh sách |
| Reranking | Chấm lượt hai | Dùng model tốn hơn trên tập ứng viên |
| Cross-encoder | Mã hóa chung | Đọc query và tài liệu cùng nhau |
| Bi-encoder | Mã hóa độc lập | Tính và lưu vector trước để truy xuất nhanh |
| HyDE | Tìm bằng đoạn giả định | Embed một đoạn trả lời giả để tìm tài liệu thật |
| Parent-child | Tìm nhỏ, đọc lớn | Lập chỉ mục con, đưa cha vào ngữ cảnh |
| Lọc metadata | Thu hẹp kho trước | Giới hạn theo thuộc tính nguồn |
| Faithfulness | Trung thực với nguồn | Các phát biểu có tài liệu truy xuất hỗ trợ |

## Đọc thêm

- Robertson & Zaragoza, "The Probabilistic Relevance Framework: BM25 and Beyond" (2009) — cơ sở xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* của BM25.
- Cormack et al., "Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods" (2009) — bài báo RRF gốc, so với các cách ghép phức tạp hơn.
- Gao et al., "Precise Zero-Shot Dense Retrieval without Relevance Labels" (2022) — HyDE không cần nhãn liên quan.
- Nogueira & Cho, "Passage Re-ranking with BERT" (2019) — xếp lại đoạn lấy từ BM25 bằng BERT.
- [Khattab et al., "DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines" (2023)](https://arxiv.org/abs/2310.03714) — tối ưu pipeline với module khai báo.
- [Edge et al., "From Local to Global: A Graph RAG Approach to Query-Focused Summarization" (Microsoft Research 2024)](https://arxiv.org/abs/2404.16130) — GraphRAG, lấy quan hệ thực thể và phân cụm Leiden cho tóm tắt.
- [Asai et al., "Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection" (ICLR 2024)](https://arxiv.org/abs/2310.11511) — truy xuất, sinh và tự phản biện bằng token phản tư.
- [LangChain Query Construction blog](https://blog.langchain.dev/query-construction/) — chuyển câu hỏi sang SQL hoặc Cypher trước khi truy xuất.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/rag) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/fine-tuning-lora)
