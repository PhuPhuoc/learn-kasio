---
schema: 1
id: information-retrieval-search
legacyId: phase-05-nlp-foundations-to-advanced/14-information-retrieval-search
title: Truy hồi thông tin và tìm kiếm
order: 14
numLabel: "14"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 02 và 04
summary: BM25 giữ độ chính xác từ khóa, dense tìm diễn đạt tương đương, hybrid
  khai thác cả hai.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/14-information-retrieval-search/docs/en.md
---

## Vấn đề

Truy vấn “nói dối để lấy tiền” có thể cần tìm một tài liệu chỉ ghi tên văn bản và số điều, ví dụ cụm “Section 420 IPC” trong bài gốc. Từ khóa và tài liệu thiếu từ chung, embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* tổng quát cũng có thể thiếu ngữ nghĩa pháp lý. Tìm kiếm trong kho tài liệu, web nội bộ và RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* cần các xếp hạng bổ trợ rồi đo lỗi của từng khâu.

## Khái niệm

```mermaid
flowchart TD
    Q["Truy vấn"]
    Q --> B["BM25 trên chỉ mục đảo"]
    Q --> D["Bi-encoder truy hồi vector"]
    B & D --> F["RRF gộp theo thứ hạng"]
    F --> C["Cross-encoder chấm lại top 30"]
    C --> T["Giữ top 5 đoạn"]
```

1. **Truy hồi thưa với BM25.** Dùng chỉ mục đảo để tìm từ khớp trực tiếp nhanh. Hữu ích cho số điều khoản, mã sản phẩm, thông báo lỗi và tên riêng. Bài nêu mốc dưới 10 ms mỗi truy vấn trên kho hàng triệu tài liệu cho một thiết lập minh họa.
2. **Truy hồi dense.** Mã hóa truy vấn và tài liệu, tìm vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* láng giềng với FAISS hoặc cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)*. Nắm được câu diễn đạt lại, nhưng có thể bỏ sót mã chỉ khác một ký tự. Mốc 50–200 ms trong bài phụ thuộc kho và hạ tầng.
3. **Hợp nhất.** Trộn danh sách sparse và dense. RRF chỉ dùng thứ hạng, vì điểm thô của hai bộ truy hồi có thể khác thang. Có thể dùng hợp nhất có trọng số khi đã đo được tín hiệu nào đáng tin hơn trong miền.
4. **Xếp hạng lại với cross-encoder.** Chấm truy vấn và tài liệu chung trong một lần chạy để thấy tương tác giữa chúng. Vì chậm hơn bi-encoder trên mỗi cặp, chỉ chấm khoảng top 30 theo hợp nhất rồi giữ top 5.

Trong một số benchmark được bài gốc nhắc, thêm learned-sparse như SPLADE làm nhánh thứ ba cải thiện kết quả. Cách này cần hạ tầng chỉ mục phù hợp. Hai nhánh và cross-encoder là điểm khởi đầu vừa sức cho nhiều hệ thống.

![Tài liệu C đứng đầu sau hợp nhất nhờ xuất hiện trong cả hai danh sách và đứng hạng 1 ở danh sách dense.](assets/gx-hybrid-retrieval.png)

*Tài liệu C đứng đầu sau hợp nhất nhờ xuất hiện trong cả hai danh sách và đứng hạng 1 ở danh sách dense.*

## Thực hành

### Bước 1. Tự viết BM25

```python
import math
import re
from collections import Counter

TOKEN_RE = re.compile(r"[a-z0-9]+")


def tokenize(text):
    return TOKEN_RE.findall(text.lower())


class BM25:
    def __init__(self, corpus, k1=1.5, b=0.75):
        if not corpus:
            raise ValueError("corpus must not be empty")
        self.corpus = [tokenize(d) for d in corpus]
        self.k1 = k1
        self.b = b
        self.n_docs = len(self.corpus)
        self.avg_dl = sum(len(d) for d in self.corpus) / self.n_docs
        self.df = Counter()
        for doc in self.corpus:
            for term in set(doc):
                self.df[term] += 1

    def idf(self, term):
        n = self.df.get(term, 0)
        return math.log(1 + (self.n_docs - n + 0.5) / (n + 0.5))

    def score(self, query, doc_idx):
        q_tokens = tokenize(query)
        doc = self.corpus[doc_idx]
        dl = len(doc)
        freq = Counter(doc)
        score = 0.0
        for term in q_tokens:
            f = freq.get(term, 0)
            if f == 0:
                continue
            numerator = f * (self.k1 + 1)
            denominator = f + self.k1 * (1 - self.b + self.b * dl / self.avg_dl)
            score += self.idf(term) * numerator / denominator
        return score

    def rank(self, query, top_k=10):
        scored = [(self.score(query, i), i) for i in range(self.n_docs)]
        scored.sort(reverse=True)
        return scored[:top_k]
```

`k1=1.5` chỉnh mức bão hòa khi từ lặp. `b=0.75` chỉnh chuẩn hóa độ dài. Giá trị b từ 0 đến 1 đi từ bỏ qua tới chuẩn hóa đầy đủ.

### Bước 2. Dense với bi-encoder

```python
from sentence_transformers import SentenceTransformer
import numpy as np


def build_dense_index(corpus, model_id="sentence-transformers/all-MiniLM-L6-v2"):
    encoder = SentenceTransformer(model_id)
    embeddings = encoder.encode(corpus, normalize_embeddings=True)
    return encoder, embeddings


def dense_search(encoder, embeddings, query, top_k=10):
    q_emb = encoder.encode([query], normalize_embeddings=True)
    sims = (embeddings @ q_emb.T).flatten()
    order = np.argsort(-sims)[:top_k]
    return [(float(sims[i]), int(i)) for i in order]
```

Chuẩn hóa L2 để tích vô hướng bằng cosine. MiniLM-L6-v2 có 384 chiều, bản multilingual MiniLM dùng cho nhiều ngôn ngữ. BGE-large-en-v1.5 hay E5-large-v2 là mốc lớn hơn cho tiếng Anh.

### Bước 3. RRF

```python
def reciprocal_rank_fusion(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, (_, doc_idx) in enumerate(ranking):
            scores[doc_idx] = scores.get(doc_idx, 0.0) + 1.0 / (k + rank + 1)
    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return [(score, doc_idx) for doc_idx, score in fused]
```

Tổng $\!1/(k+r)$ cho mỗi kết quả ở rank $ r $. $ k=60 $ là mốc gốc. Tăng $ k$ giảm chênh giữa các hạng gần nhau.

### Bước 4. Hybrid và rerank

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")


def hybrid_search(query, bm25, encoder, dense_embeddings, corpus, top_k=5, pool_size=30, reranker=reranker):
    sparse_ranking = bm25.rank(query, top_k=pool_size)
    dense_ranking = dense_search(encoder, dense_embeddings, query, top_k=pool_size)
    fused = reciprocal_rank_fusion([sparse_ranking, dense_ranking])[:pool_size]

    pairs = [(query, corpus[doc_idx]) for _, doc_idx in fused]
    scores = reranker.predict(pairs)
    reranked = sorted(zip(scores, [doc_idx for _, doc_idx in fused]), reverse=True)
    return reranked[:top_k]
```

BM25 và dense bắt hai dạng tương tự. RRF gộp danh sách rồi cross-encoder xem lại từng cặp để lấy các đoạn liên quan sát hơn.

### Bước 5. Đánh giá

| Phép đo | Cách đọc |
| --- | --- |
| Recall@k theo bài | Tỉ lệ truy vấn có tài liệu đúng trong top k |
| MRR | Trung bình nghịch đảo hạng kết quả đúng đầu tiên |
| nDCG@k | Điểm xếp hạng có tính mức liên quan theo bậc |

Đo độ phủ đoạn trước accuracy RAG. Với truy vấn lỗi, so hai danh sách: bất đồng có thể do thiếu từ chung hoặc nhầm ngữ nghĩa, cần bổ sung nhánh còn thiếu hoặc tăng chất lượng encoder/reranker.

## Áp dụng

| Quy mô | Cấu hình gợi ý |
| --- | --- |
| 1.000–100.000 | BM25 trong RAM, MiniLM và RRF |
| 100.000–10 triệu | FAISS/pgvector và Elasticsearch/OpenSearch chạy song song |
| Trên 10 triệu | Qdrant, Weaviate, Vespa hoặc Milvus có hybrid, thêm rerank |
| Chất lượng ưu tiên | BM25 + dense + SPLADE và rerank tương tác muộn kiểu ColBERT |

Dự trù chi phí đánh giá ở bất kỳ quy mô nào. Đo recall của bộ truy hồi trước rồi mới đo accuracy RAG đầu cuối, vì vùng bằng chứng retriever đã bỏ sót không đến được reader.

### Kinh nghiệm RAG

Bài gốc nhấn mạnh nạp dữ liệu và chia đoạn thường tạo nhiều lỗi hơn chọn LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Cắt theo cấu trúc câu và đề mục để không xé bảng, code. Dùng parent-doc: tìm đoạn con nhỏ rồi đưa khối cha đầy đủ khi có nhiều đoạn con khớp. Thử cấp ba đoạn sau rerank trước khi tăng $k$; nhiều đoạn tốn token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* nếu không thêm bằng chứng. HyDE sinh một đáp án giả định để truy, hữu ích khi cách hỏi khác cách viết tài liệu. Giữ context theo ngân sách, bài gợi ý kiểm tra khi thường xuyên chạm 8K token. Ghim phiên bản prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, bộ chia, embedding và reranker, đưa faithfulness, context precision và tỉ lệ không trả lời vào kiểm thử. SPLADE có thể giúp truy vấn vừa tên riêng vừa ngữ nghĩa. Bài nêu mức giảm ảo giác lớn trong một số đo đạc, không đại diện cho mọi kho.

Bài gốc dùng những mốc vận hành để minh họa: khoảng 80% lỗi quy về nạp và chia dữ liệu trong quan sát được dẫn, ngân sách ngữ cảnh dưới 8K, và mức giảm ảo giác 70–90% trong một số đo đạc ngành. Dùng các mốc để đặt giả thuyết và đo lại, chẳng hạn so ba với tám đoạn sau rerank để biết các đoạn tăng thêm có mang bằng chứng hay chỉ thêm chi phí.

## Đầu ra của bài

Lưu tại `outputs/skill-retrieval-picker.md`.

```markdown
---
name: retrieval-picker
description: Chọn hệ truy hồi theo kho và kiểu truy vấn.
version: 1.0.0
phase: 5
lesson: 14
tags: [nlp, retrieval, rag, search]
---

1. Chọn BM25, dense, hybrid RRF, hybrid rerank hay ba nhánh có learned sparse.
2. Ghi ID encoder theo miền, ngôn ngữ, cửa sổ.
3. Ghi ID reranker và đo độ trễ top 30; bài nêu mốc 30–100 ms.
4. Đo baseline recall@10 và MRR, rồi so từng bước cải tiến.
Giữ nhánh từ khóa cho SKU, tên riêng và mã lỗi trừ khi đã đo dense đủ tốt. Kiểm tra rerank kỹ khi top 5 là căn cứ trả lời.
```

## Bài tập

1. **Dễ.** Dùng 500 tài liệu và 20 truy vấn. So recall@5 của BM25, dense và hybrid.
2. **Vừa.** Tính hạng của kết quả đúng cho mỗi truy vấn rồi báo MRR cho cả ba.
3. **Khó.** Tinh chỉnh dense bằng `MultipleNegativesRankingLoss` trên 500 cặp hỏi–tài liệu. So recall trước và sau.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| BM25 | Điểm theo TF, IDF và độ dài văn bản |
| Dense retrieval | Tìm gần nhất trong không gian embedding |
| Bi-encoder | Mã hóa truy vấn và tài liệu riêng |
| Cross-encoder | Mã hóa hai phía cùng lúc để chấm lại |
| RRF | Cộng nghịch đảo có làm trơn của hạng |
| Recall@k | Tỉ lệ tìm được tài liệu đúng trong k kết quả |

## Đọc thêm

- [Robertson and Zaragoza (2009). The Probabilistic Relevance Framework: BM25 and Beyond](https://www.staff.city.ac.uk/~sbrp622/papers/foundations_bm25_review.pdf) · Khung xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* BM25.  
- [Karpukhin et al. (2020). Dense Passage Retrieval for Open-Domain QA](https://arxiv.org/abs/2004.04906) · DPR.  
- [Formal et al. (2021). SPLADE: Sparse Lexical and Expansion Model](https://arxiv.org/abs/2107.05720) · Learned sparse SPLADE.  
- [Cormack, Clarke, Büttcher (2009). Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf) · Công thức RRF.  
- [Khattab and Zaharia (2020). ColBERT: Efficient and Effective Passage Search](https://arxiv.org/abs/2004.12832) · ColBERT với tương tác muộn.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/question-answering) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/topic-modeling)
