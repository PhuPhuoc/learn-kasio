---
schema: 1
id: embeddings
legacyId: phase-11-llm-engineering/04-embeddings
title: Embedding và biểu diễn vector
order: 4
numLabel: "04"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/04-embeddings/docs/en.md
---

**Code và kiểm thử kèm bài.** [embeddings.py](/api/resources/ai-engineering/llm-engineering/embeddings/code/embeddings.py) · [main.ts](/api/resources/ai-engineering/llm-engineering/embeddings/code/main.ts)

> Văn bản là dữ liệu rời rạc. Hình học vector cho phép so sánh nghĩa liên tục. Embedding nối hai phía để tìm tài liệu tương tự hoặc truy vấn vượt khỏi từ khóa trùng khớp.

**Liên quan:** Phase 05 bài 22 đào sâu dense, sparse, multi-vector, cắt Matryoshka và chọn model theo từng tiêu chí. Bài này tập trung vào pipeline thực tế, HNSW và độ tương tự.

## Mục tiêu học tập

- Sinh embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* từ API và mô hình mở, rồi tính cosine similarity.
- Giải thích cách embedding giảm lỗi không trùng từ vựng của tìm kiếm từ khóa.
- Dựng chỉ mục truy xuất theo nghĩa.
- Đánh giá bằng precision@k, recall và chọn model hợp tác vụ.

## Bài toán

Bạn có 10.000 phiếu hỗ trợ. Khách viết “thanh toán của tôi không qua được”. Tìm từ khóa có thể bỏ qua “giao dịch thất bại”, “khoản thu bị từ chối” và “lỗi lập hóa đơn”, dù đều nói về cùng vấn đề. Ngôn ngữ có nhiều cách diễn đạt một ý. Mô hình từ khóa coi từ là ký hiệu rời và khó nhận ra “bị từ chối” gần nghĩa với “không qua được”.

Ta cần đặt các câu liên quan gần nhau trong một không gian toán học. “Thanh toán đến đúng hạn” nên ở xa ví dụ lỗi dù cùng chứa chữ “thanh toán”. Embedding cung cấp cách biểu diễn đó.

## Khái niệm

### Embedding là gì?

Một embedding dense là vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* số thực. Thông tin trải qua nhiều chiều, khác với bag-of-words hay TF-IDF dạng thưa, nơi phần lớn chiều là 0. Câu “Mèo ngồi trên thảm” có thể thành `[0.023, -0.041, 0.087, ..., 0.012]`, với 768 tới 3.072 số ở các ví dụ. Ta thường so các vector thay vì đọc từng con số.

### Bước đột phá Word2Vec

Mikolov và đồng nghiệp ở Google năm 2013 huấn luyện mạng dự đoán từ từ ngữ cảnh hoặc dự đoán từ lân cận từ từ trung tâm. Trọng số tầng ẩn trở thành vector từ.

```
king - man + woman = queen
```

Hướng “đàn ông → phụ nữ” gần hướng “vua → nữ hoàng”, cho thấy phép toán hình học có thể biểu diễn quan hệ ngữ nghĩa. Một từ có một vector, ví dụ 300 chiều, nên `bank` trong “bờ sông” và “tài khoản ngân hàng” dùng chung biểu diễn. Đây là động lực cho những bước sau.

### Từ vector từ đến vector câu

- **Trung bình vector từ.** Rẻ và khá tốt cho câu ngắn, nhưng mất thứ tự. “Chó cắn người” và “người cắn chó” cho cùng vector.
- **Token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* CLS.** BERT (2018) có vector `[CLS]` tổng hợp đầu vào. Có thêm ngữ cảnh, nhưng mục tiêu next-sentence prediction thiếu giám sát trực tiếp cho độ tương tự.
- **Học đối sánh.** Kéo cặp tương tự gần nhau, đẩy cặp khác ra xa. Sentence-BERT (2019) thành nền tảng cho hướng này. “Làm sao đặt lại mật khẩu?” gần “Tôi cần đổi mật khẩu”.
- **Tinh chỉnh theo chỉ dẫn.** E5 hoặc GTE dùng prefix theo tác vụ. Ví dụ `search_query:` và `search_document:` định hướng một model cho cả câu hỏi và tài liệu. Cú pháp thực tế tùy model.

| Hướng | Đơn vị đầu vào | Ví dụ |
|---|---|---|
| Word2Vec, 2013 | Từ | Vector cho `king` và `queen` |
| Sentence-BERT, 2019 | Câu | Hai câu khác cách nói về đặt lại mật khẩu ở gần nhau |
| Embedding theo chỉ dẫn | Truy vấn hoặc tài liệu có prefix theo model | Câu hỏi đặt lại mật khẩu và đoạn hướng dẫn được mã hóa theo hai vai trò |

### Mô hình embedding hiện đại

Bảng giữ số liệu MTEB v2 và giá minh họa đầu năm 2026 từ bản nguồn.

| Model | Nhà cung cấp | Chiều | MTEB | Ngữ cảnh | USD/triệu token |
|---|---|---|---|---|---|
| Gemini Embedding 2 | Google | 3.072 Matryoshka | 67,7 truy xuất | 8.192 | 0,15 |
| embed-v4 | Cohere | 1.024 Matryoshka | 65,2 | 128K | 0,12 |
| voyage-4 | Voyage AI | 1.024/2.048 Matryoshka | 66,8 | 32K | 0,12 |
| text-embedding-3-large | OpenAI | 3.072 Matryoshka | 64,6 | 8.192 | 0,13 |
| text-embedding-3-small | OpenAI | 1.536 Matryoshka | 62,3 | 8.192 | 0,02 |
| BGE-M3 | BAAI | 1.024 dense + sparse + ColBERT | 63,0 đa ngữ | 8.192 | Trọng số mở |
| Qwen3-Embedding | Alibaba | 4.096 Matryoshka | 66,9 | 32K | Trọng số mở |
| Nomic-embed-v2 | Nomic | 768 Matryoshka | 63,1 | 8.192 | Trọng số mở |

MTEB v2 có hơn 100 tác vụ trong truy xuất, phân loại, phân cụm, xếp hạng lại và tóm tắt. Điểm cao hơn tốt hơn trên giao thức tương ứng. Bài gốc ghi nhận Qwen3 và BGE-M3 cạnh tranh với API đóng, Gemini Embedding 2 mạnh trên truy xuất, Voyage/Cohere mạnh ở một số miền tài chính, luật, code. Đo trên truy vấn thật trước khi chọn.

### Thước đo độ tương tự

**Cosine** là cosin góc giữa hai vector, từ −1 ngược hướng tới 1 cùng hướng. Độ lớn không ảnh hưởng. Một câu 10 từ và đoạn 500 từ vẫn có thể đạt 1 nếu hai vector cùng phương.

$$
\mathop{\mathrm{cosine\_sim}}(a, b) = \frac{\mathop{\mathrm{dot}}(a, b)}{\lVert a \rVert \cdot \lVert b \rVert}
$$

**Tích vô hướng** cộng các tích theo từng chiều. Khi chuẩn hóa vector về norm 1, kết quả bằng cosine. Embedding OpenAI được chuẩn hóa theo ví dụ nên có thể tính dot để xếp hạng nhanh.

$$
\mathop{\mathrm{dot}}(a, b) = \sum_i a_i b_i
$$

**Khoảng cách Euclid (L2)** đo khoảng cách thẳng trong không gian, càng nhỏ càng gần. Độ lớn có ảnh hưởng.

$$
\mathop{\mathrm{L2}}(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
$$

| Thước đo | Dùng khi | Cẩn trọng khi |
|---|---|---|
| Cosine | Văn bản dài ngắn khác nhau, đa số truy xuất | Độ lớn chứa tín hiệu |
| Dot product | Vector đã chuẩn hóa, cần tốc độ | Norm thay đổi |
| Euclid | Phân cụm, láng giềng hình học | So tài liệu có độ dài quá chênh |

### Cơ sở dữ liệu vector và HNSW

Duyệt toàn bộ một triệu vector 1.536 chiều cần khoảng 1,5 tỷ phép nhân–cộng mỗi truy vấn. ANN tìm láng giềng gần đúng để giảm chi phí. HNSW xếp vector thành nhiều tầng: tầng cao thưa có kết nối xa, tầng thấp dày chứa láng giềng gần. Bắt đầu ở trên, tìm tham lam xuống dưới và trả top-k. Bài dùng $O(\log n)$ như mô tả thực nghiệm phổ biến, với recall 95–99% tùy tham số. Ví dụ 10 triệu vector có thể giảm từ giây xuống mili giây.

```mermaid
flowchart TD
    Q["Vector truy vấn"] --> H["Tầng cao: đi xa giữa cụm"]
    H --> M["Tầng giữa: thu hẹp vùng"]
    M --> L["Tầng đáy: so các láng giềng gần"]
    L --> K["Top-k gần đúng"]
```

| Công cụ | Loại | Dùng khi | Quy mô minh họa |
|---|---|---|---|
| Pinecone | SaaS | Vận hành được quản lý | Hàng tỷ |
| Weaviate | Mã nguồn mở | Tự host, tìm kết hợp | 100M+ |
| Qdrant | Mã nguồn mở | Tốc độ và bộ lọc | 100M+ |
| ChromaDB | Nhúng | Prototype và phát triển cục bộ | 1M |
| pgvector | Tiện ích Postgres | Đã dùng Postgres | 10M |
| FAISS | Thư viện | Tìm trong tiến trình, nghiên cứu | 1B+ |

### Các cách phân đoạn

Một PDF 50 trang chứa nhiều chủ đề. Embedding cả tài liệu có thể pha loãng chủ đề của từng đoạn. Hãy tách chunk rồi embed riêng.

| Cách tách | Cơ chế | Độ phức tạp / chất lượng | Hợp với |
|---|---|---|---|
| Cố định | Cứ N token, chồng M token. Với 512/50, hai đoạn là 0–511 và 462–973 | Thấp / khá | Log, văn bản ít cấu trúc |
| Theo câu | Gom các câu đầy đủ tới giới hạn token | Thấp / tốt | Bài báo, email |
| Đệ quy | Thử ngắt theo tiêu đề, đoạn, câu rồi ký tự, như `RecursiveCharacterTextSplitter` | Vừa / tốt | Markdown, HTML, tài liệu hỗn hợp |
| Ngữ nghĩa | Embed từng câu rồi ngắt khi độ tương tự giữa các câu liên tiếp xuống dưới ngưỡng | Cao / mạch lạc | Truy xuất cần chất lượng cao |

Mốc khởi đầu trong bài là 256–512 token với khoảng 50 token chồng mép.

### Bi-encoder và cross-encoder

Bi-encoder mã hóa câu hỏi và tài liệu riêng. Tính vector tài liệu trước rồi so nhanh khi có truy vấn. Cross-encoder nhận cùng lúc query và một tài liệu nên attention thấy các token của cả hai. Điểm thường chính xác hơn nhưng cần chạy mô hình cho từng cặp. Pipeline thông dụng là truy xuất khoảng 100 ứng viên rồi xếp lại còn 10.

```mermaid
flowchart TD
    Q["Truy vấn"] --> V["Bi-encoder: vector truy vấn"]
    D["Kho vector tài liệu"] --> T["Lấy khoảng 100 ứng viên"]
    V --> T
    T --> C["Cross-encoder chấm từng cặp"]
    C --> R["Giữ khoảng 10 kết quả"]
```

Ví dụ reranker gồm Cohere Rerank 3.5 (mốc 2 USD/1.000 truy vấn), BGE-reranker-v2 và Jina Reranker v2 mở.

### Embedding Matryoshka

Vector thường học trên toàn bộ số chiều; cắt vector thường làm mất chất lượng khó lường. Matryoshka Representation Learning (Kusupati và cộng sự, 2022) huấn luyện để N chiều đầu giữ nhiều thông tin nhất. Cắt từ 1.536 còn 256 chiều vẫn dùng được với một phần suy giảm. Tham số `dimensions` của text-embedding-3-small/large cho làm trực tiếp. Ví dụ giảm sáu lần lưu trữ với suy giảm khoảng 3–5% trên benchmark bài gốc.

### Lượng tử hóa nhị phân

1.536 float32 dùng 6.144 byte. Mười triệu vector cần khoảng 61 GB. Giữ dấu thành một bit, dương thành 1 và âm thành 0, chỉ còn 192 byte, giảm 32 lần. So bằng Hamming, tức đếm bit lệch, tận dụng phép đếm bit của CPU. Recall có thể giảm 5–10%. Dùng vector nhị phân cho tầng lấy ứng viên, sau đó chấm lại top 1.000 bằng vector đầy đủ. Bài nêu khả năng giữ trên 95% chất lượng tùy dữ liệu.

![Cosine ưu tiên hướng vector gần nhau](assets/cosine-similarity.png)

*Cosine ưu tiên hướng vector gần nhau*

## Tự xây dựng

Tạo máy tìm kiếm từ đầu bằng Python và toán vector, không cần vector database hoặc API embedding.

### Bước 1. Tách đoạn văn bản

```python
def chunk_text(text, chunk_size=200, overlap=50):
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])
        chunks.append(chunk)
        start += chunk_size - overlap
    return chunks


def chunk_by_sentences(text, max_chunk_tokens=200):
    sentences = text.replace("\n", " ").split(".")
    sentences = [s.strip() + "." for s in sentences if s.strip()]
    chunks = []
    current_chunk = []
    current_length = 0
    for sentence in sentences:
        sentence_length = len(sentence.split())
        if current_length + sentence_length > max_chunk_tokens and current_chunk:
            chunks.append(" ".join(current_chunk))
            current_chunk = []
            current_length = 0
        current_chunk.append(sentence)
        current_length += sentence_length
    if current_chunk:
        chunks.append(" ".join(current_chunk))
    return chunks
```

### Bước 2. Tạo embedding từ đầu

TF-IDF chuẩn hóa L2 minh họa hợp đồng văn bản → vector cố định. Bản thực hành dùng trọng số từ, nên tín hiệu ngữ nghĩa hạn chế.

```python
import math
import numpy as np
from collections import Counter

class SimpleEmbedder:
    def __init__(self):
        self.vocab = []
        self.idf = []
        self.word_to_idx = {}

    def fit(self, documents):
        vocab_set = set()
        for doc in documents:
            vocab_set.update(doc.lower().split())
        self.vocab = sorted(vocab_set)
        self.word_to_idx = {w: i for i, w in enumerate(self.vocab)}
        n = len(documents)
        self.idf = np.zeros(len(self.vocab))
        for i, word in enumerate(self.vocab):
            doc_count = sum(1 for doc in documents if word in doc.lower().split())
            self.idf[i] = math.log((n + 1) / (doc_count + 1)) + 1

    def embed(self, text):
        words = text.lower().split()
        count = Counter(words)
        total = len(words) if words else 1
        vec = np.zeros(len(self.vocab))
        for word, freq in count.items():
            if word in self.word_to_idx:
                tf = freq / total
                vec[self.word_to_idx[word]] = tf * self.idf[self.word_to_idx[word]]
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec
```

### Bước 3. Các hàm đo tương tự

```python
def cosine_similarity(a, b):
    dot = np.dot(a, b)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(dot / (norm_a * norm_b))


def dot_product(a, b):
    return float(np.dot(a, b))


def euclidean_distance(a, b):
    return float(np.linalg.norm(a - b))
```

### Bước 4. Chỉ mục duyệt toàn bộ

```python
class VectorIndex:
    def __init__(self):
        self.vectors = []
        self.texts = []
        self.metadata = []

    def add(self, vector, text, meta=None):
        self.vectors.append(vector)
        self.texts.append(text)
        self.metadata.append(meta or {})

    def search(self, query_vector, top_k=5, metric="cosine"):
        scores = []
        for i, vec in enumerate(self.vectors):
            if metric == "cosine":
                score = cosine_similarity(query_vector, vec)
            elif metric == "dot":
                score = dot_product(query_vector, vec)
            elif metric == "euclidean":
                score = -euclidean_distance(query_vector, vec)
            else:
                raise ValueError(f"Unknown metric: {metric}")
            scores.append((i, score))
        scores.sort(key=lambda x: x[1], reverse=True)
        results = []
        for idx, score in scores[:top_k]:
            results.append({
                "text": self.texts[idx],
                "score": score,
                "metadata": self.metadata[idx],
                "index": idx
            })
        return results

    def size(self):
        return len(self.vectors)
```

### Bước 5. Máy tìm kiếm ngữ nghĩa

```python
class SemanticSearchEngine:
    def __init__(self, chunk_size=200, overlap=50):
        self.embedder = SimpleEmbedder()
        self.index = VectorIndex()
        self.chunk_size = chunk_size
        self.overlap = overlap

    def index_documents(self, documents, source_names=None):
        all_chunks = []
        all_sources = []
        for i, doc in enumerate(documents):
            chunks = chunk_text(doc, self.chunk_size, self.overlap)
            all_chunks.extend(chunks)
            name = source_names[i] if source_names else f"doc_{i}"
            all_sources.extend([name] * len(chunks))
        self.embedder.fit(all_chunks)
        for chunk, source in zip(all_chunks, all_sources):
            vec = self.embedder.embed(chunk)
            self.index.add(vec, chunk, {"source": source})
        return len(all_chunks)

    def search(self, query, top_k=5, metric="cosine"):
        query_vec = self.embedder.embed(query)
        return self.index.search(query_vec, top_k, metric)

    def search_with_scores(self, query, top_k=5):
        results = self.search(query, top_k)
        return [
            {
                "text": r["text"][:200],
                "source": r["metadata"].get("source", "unknown"),
                "score": round(r["score"], 4)
            }
            for r in results
        ]
```

### Bước 6. Đối chiếu các thước đo

```python
def compare_metrics(engine, query, top_k=3):
    results = {}
    for metric in ["cosine", "dot", "euclidean"]:
        hits = engine.search(query, top_k=top_k, metric=metric)
        results[metric] = [
            {"score": round(h["score"], 4), "preview": h["text"][:80]}
            for h in hits
        ]
    return results
```

## Đưa vào sử dụng

Đưa API production vào bằng cách thay embedder.

```python
from openai import OpenAI

client = OpenAI()

def openai_embed(texts, model="text-embedding-3-small", dimensions=None):
    kwargs = {"model": model, "input": texts}
    if dimensions:
        kwargs["dimensions"] = dimensions
    response = client.embeddings.create(**kwargs)
    return [item.embedding for item in response.data]
```

Cắt số chiều Matryoshka trong cùng model. Ví dụ 256 chiều giảm từ khoảng 61 GB còn 10 GB ở 10 triệu tài liệu.

```python
full = openai_embed(["semantic search query"], dimensions=1536)
compact = openai_embed(["semantic search query"], dimensions=256)
```

Ví dụ xếp hạng lại bằng Cohere.

```python
import cohere

co = cohere.ClientV2()

results = co.rerank(
    model="rerank-v3.5",
    query="What is the refund policy?",
    documents=["Full refund within 30 days...", "No refunds after 90 days..."],
    top_n=3
)
```

Hoặc dùng Sentence Transformers cục bộ để bỏ phụ thuộc API embedding. `VectorIndex` giữ cùng logic tìm kiếm.

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")
embeddings = model.encode(["semantic search query", "another document"])
```

## Đóng gói sản phẩm

- `outputs/prompt-embedding-advisor.md` hỗ trợ chọn model và chiến lược theo trường hợp.
- `outputs/skill-embedding-patterns.md` hướng dẫn agent dùng embedding trong production.

**Mẫu thực hành kèm theo**

- [prompt-embedding-advisor.md](/api/resources/ai-engineering/llm-engineering/embeddings/outputs/prompt-embedding-advisor.md) — Mô tả miền, ngôn ngữ, số tài liệu, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và ngân sách. Đề xuất model, số chiều, cách tách, độ đo, kho vector và reranker. Đo trên truy vấn thật, so với baseline và ước lượng bộ nhớ theo chiều × byte mỗi phần tử × số vector.
- [skill-embedding-patterns.md](/api/resources/ai-engineering/llm-engineering/embeddings/outputs/skill-embedding-patterns.md) — Chọn model theo miền và ngôn ngữ, đặt chunk vừa đủ ý, chuẩn hóa nếu dùng dot thay cosine. Kiểm tra cùng model và cấu hình cho index và truy vấn. Xét Matryoshka, nhị phân và rerank, rồi đo recall cùng chi phí lưu.

## Bài tập

1. Chạy cùng năm truy vấn bằng cosine, dot và Euclid. Ghi top 3 rồi giải thích các truy vấn có thứ tự khác nhau.
2. Lập chỉ mục với chunk 50, 100, 200, 500 từ. Mỗi cấu hình chạy năm truy vấn, ghi điểm top 1 và vẽ chất lượng theo kích thước. Tìm ngưỡng mà tăng kích thước bắt đầu có hại.
3. Tạo SimpleEmbedder 500 chiều. Cắt còn 50, 100, 200 và 500, đo recall để mô phỏng hành vi cắt Matryoshka mà chưa huấn luyện model thật.
4. Chuyển dấu vector thành bit, cài tìm kiếm Hamming, so top 10 với cosine đầy đủ và đo phần trăm giao.
5. Thay cách chia cố định bằng `chunk_by_sentences`. Chạy cùng truy vấn và đo liệu giữ ranh giới câu có cải thiện kết quả.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Embedding | Văn bản thành số | Vector có khoảng cách hình học phản ánh độ tương tự |
| Word2Vec | Embedding từ cổ điển | Học vector từ dự đoán ngữ cảnh, minh họa phép toán ngữ nghĩa |
| Cosine similarity | Góc giữa vector | 1 cùng hướng, 0 vuông góc, −1 ngược hướng |
| HNSW | Tìm vector nhanh | Đồ thị nhiều tầng tìm láng giềng gần đúng |
| Bi-encoder | Mã hóa riêng | Tính vector truy vấn và tài liệu tách biệt, có thể tính trước |
| Cross-encoder | Xếp lại cho chính xác | Chấm từng cặp query–tài liệu chung trong mô hình |
| Matryoshka | Vector có thể cắt | Ưu tiên thông tin trong các chiều đầu |
| Lượng tử hóa nhị phân | Vector một bit | Giữ dấu, tìm bằng Hamming, giảm 32× bộ nhớ trong ví dụ |
| Chunking | Tách đoạn | Chia văn bản để embed và lấy từng phần |
| Vector database | Kho vector | Lưu vector và tìm láng giềng gần đúng ở quy mô lớn |
| Contrastive learning | Học đối sánh | Kéo cặp tương tự về gần và đẩy cặp khác ra xa |
| MTEB | Bộ đo embedding | Bản đầu có 56 bộ dữ liệu thuộc 8 nhóm tác vụ |

## Đọc thêm

- Mikolov et al., "Efficient Estimation of Word Representations in Vector Space" (2013) — Word2Vec và hình học quan hệ từ.
- Reimers & Gurevych, "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks" (2019) — bi-encoder đo độ tương tự câu.
- Kusupati et al., "Matryoshka Representation Learning" (2022) — học số chiều linh hoạt.
- Malkov & Yashunin, "Efficient and Robust Approximate Nearest Neighbor using Hierarchical Navigable Small World Graphs" (2018) — tìm láng giềng bằng HNSW.
- OpenAI Embeddings Guide (platform.openai.com/docs/guides/embeddings) — API embedding và giảm số chiều.
- MTEB Leaderboard (huggingface.co/spaces/mteb/leaderboard) — bảng điểm theo tác vụ và ngôn ngữ.
- [Muennighoff et al., "MTEB: Massive Text Embedding Benchmark" (EACL 2023)](https://arxiv.org/abs/2210.07316) — tám nhóm tác vụ MTEB, nên xem từng nhóm trước khi chọn.
- [Sentence Transformers documentation](https://www.sbert.net/) — bi-encoder, cross-encoder, pooling và chuỗi nạp–tách–embed–lưu.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/structured-outputs) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/context-engineering)
