---
schema: 1
id: rag
legacyId: phase-11-llm-engineering/06-rag
title: "RAG: sinh câu trả lời tăng cường bằng truy xuất"
order: 6
numLabel: "06"
durationMin: 90
type: Thực hành xây dựng
language: Python
prereq: Phase 10 và Phase 11 bài 01–05
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/06-rag/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/rag/code/main.py) · [main.ts](/api/resources/ai-engineering/llm-engineering/rag/code/main.ts)

> Mô hình không tự thấy wiki công ty, kho code hay ghi chú họp tuần trước. RAG tìm tài liệu liên quan rồi đưa vào prompt để mô hình trả lời dựa trên nội dung đó.

**Liên quan:** Phase 05 bài 22 về chọn embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, bài 23 về sáu cách chunking và [Bài 07](/topics/ai-engineering/sections/llm-engineering/lessons/advanced-rag) về RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* nâng cao.

## Mục tiêu học tập

- Tự xây pipeline nạp, tách đoạn, embed, lưu vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, truy xuất và sinh.
- Thực hiện tìm kiếm ngữ nghĩa qua ChromaDB, FAISS hoặc Pinecone với chỉ mục phù hợp.
- Giải thích ưu thế của RAG cho ứng dụng dựa trên tri thức về chi phí, cập nhật và truy nguyên nguồn.
- Đo precision, recall của truy xuất và độ trung thực, độ liên quan của câu trả lời.

## Bài toán

Khách hỏi chatbot chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* hoàn tiền cho gói doanh nghiệp. Model trả lời theo chính sách SaaS thường gặp. Wiki nội bộ dài 200 trang ghi gói này được hoàn theo tỷ lệ trong 60 ngày. Mô hình chưa có tài liệu đó.

Fine-tuning *(chú thích: huấn luyện thêm mô hình có sẵn trên dữ liệu mới)* trên tài liệu nội bộ có thể thay đổi kết quả, nhưng tốn chi phí huấn luyện, sớm lỗi thời khi wiki thay đổi và khó truy ra đoạn nào được dùng. Khi có dòng sản phẩm mới, có thể phải tinh chỉnh nữa.

Với RAG, khi nhận câu hỏi, hệ thống tìm các đoạn trong kho tài liệu rồi đặt chúng trước câu hỏi trong prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Có thể cập nhật chỉ mục trong vài phút và ghi lại chính xác các đoạn đã lấy. Trọng số model giữ nguyên. Cách này có thể dùng với nhiều LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và phù hợp khi cần kiểm toán và cập nhật nhanh.

## Khái niệm

### Mẫu RAG

```mermaid
flowchart TD
    Q["Câu hỏi"] --> E["Mã hóa truy vấn"]
    Q --> P["Lắp prompt"]
    E --> S["Tìm top-k đoạn"]
    S --> P
    P --> M["LLM sinh câu trả lời"]
    S -. Bằng chứng .-> M
```

Quy trình gồm nhận truy vấn, truy xuất, bổ sung prompt và sinh. Cách tách, embed, tìm kiếm và xây prompt quyết định chất lượng.

### RAG và fine-tuning theo mục tiêu

| Tiêu chí | Fine-tuning | RAG |
|---|---|---|
| Chi phí minh họa | 1.000–100.000+ USD/lần huấn luyện | 0,01–0,10 USD/truy vấn tính embedding và LLM |
| Độ mới | Cần cập nhật mô hình | Cập nhật chỉ mục khi tài liệu đổi |
| Kiểm toán | Khó truy căn cứ về từng tài liệu | Hiển thị chính đoạn đã truy xuất |
| Bịa thông tin | Vẫn có thể xảy ra | Có bằng chứng để đối chiếu, chất lượng phụ thuộc truy xuất |
| Dữ liệu | Ảnh hưởng tới trọng số | Giữ ở kho riêng và gửi đoạn cần dùng lúc gọi |

Fine-tuning thay trọng số và hợp với phong cách, giọng hoặc hành vi riêng khó đạt bằng prompt. RAG thay ngữ cảnh tạm thời, thường phù hợp cho tra cứu sự kiện. Cần bảo vệ cả kho tài liệu lẫn đoạn được gửi cho API.

### Mô hình embedding

Hai câu “Đặt lại mật khẩu thế nào?” và “Tôi cần đổi mật khẩu” có vector gần nhau dù ít từ chung. Câu về con mèo trên thảm ở xa. Bảng model giữ cấu hình minh họa của bài.

| Model | Chiều | Nguồn | Điểm đáng chú ý |
|---|---|---|---|
| text-embedding-3-small | 1.536 Matryoshka | OpenAI | Mốc chi phí/hiệu năng cho nhiều tác vụ |
| text-embedding-3-large | 3.072 Matryoshka | OpenAI | Cắt 256/512/1.024 |
| Gemini Embedding 2 | 3.072 Matryoshka | Google | MTEB truy xuất cao, ngữ cảnh 8K |
| voyage-4 | 1.024/2.048 Matryoshka | Voyage AI | Biến thể cho code, tài chính, luật |
| embed-v4 | 1.024 Matryoshka | Cohere | Đa ngữ, ngữ cảnh 128K |
| BGE-M3 | 1.024 dense + sparse + ColBERT | BAAI | Ba góc nhìn từ một model mở |
| Qwen3-Embedding | 4.096 Matryoshka | Alibaba | Trọng số mở, điểm truy xuất cao |
| all-MiniLM-L6-v2 | 384 | Sentence Transformers | Mốc prototype, trọng số mở |

Bài tự viết TF-IDF để thể hiện giao diện văn bản vào, vector ra, rồi so theo khoảng cách.

### Độ tương tự vector

**Cosine** đo góc, từ −1 đến 1, bỏ qua độ lớn. Đây là mốc phổ biến cho RAG và phù hợp khi chiều dài tài liệu chênh nhau.

$$
\mathop{\mathrm{cosine\_sim}}(a, b) = \frac{\mathop{\mathrm{dot}}(a, b)}{\lVert a \rVert \cdot \lVert b \rVert}
$$

**Tích vô hướng** tính trực tiếp, nên norm lớn có thể ảnh hưởng điểm. Hữu ích khi độ lớn mang tín hiệu.

$$
\mathop{\mathrm{dot}}(a, b) = \sum_i a_i b_i
$$

**Khoảng cách L2** là khoảng cách thẳng. Giá trị nhỏ hơn cho vector gần hơn, có ảnh hưởng của độ lớn.

$$
\mathop{\mathrm{L2}}(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
$$

### Chiến lược chia đoạn

Một vector cho PDF 50 trang có thể pha lẫn nhiều chủ đề. Tách trước khi embed.

- **Cố định.** Với 512 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và overlap 50, đoạn đầu là 0–511, đoạn tiếp 462–973. Chồng mép giảm nguy cơ mất ý ở đường cắt.
- **Theo ngữ nghĩa.** Ưu tiên đoạn, mục hoặc tiêu đề Markdown như đơn vị nội dung có nghĩa. Chất lượng thường cao hơn nhưng cần logic xử lý.
- **Đệ quy.** Tách theo tiêu đề trước, rồi đoạn và câu nếu vẫn quá dài, như `RecursiveCharacterTextSplitter` của LangChain.

Đoạn 64–128 token dễ mất chủ thể của câu “Đã tăng 15% quý trước”. Đoạn 2.048+ token dễ chứa nhiều chủ đề, ví dụ chỉ 10% doanh thu còn lại là nhân sự. Mốc khởi đầu của bài là 256–512 token, overlap 50, đủ tự đứng và giữ độ tập trung.

### Cơ sở dữ liệu vector

| Công cụ | Loại | Dùng khi |
|---|---|---|
| FAISS | Thư viện trong tiến trình | Prototype, dữ liệu nhỏ tới vừa |
| Chroma | CSDL gọn | Phát triển cục bộ, triển khai nhỏ |
| Pinecone | Dịch vụ quản lý | Cần giảm gánh vận hành |
| Weaviate | CSDL mở | Tự host |
| pgvector | Mở rộng Postgres | Đã sử dụng Postgres |
| Qdrant | CSDL mở | Tự host với nhu cầu hiệu suất cao |

Bài thực hành lưu vector trên list và duyệt cosine, tương tự chỉ mục flat trong FAISS. Theo quy mô minh họa, khoảng 100.000 vector đã có thể chậm. HNSW và các thuật toán ANN giảm chi phí ở quy mô hàng triệu vector.

### Pipeline đầy đủ

```mermaid
flowchart TD
    subgraph A["Lập chỉ mục khi tài liệu đổi"]
        D["Tài liệu"] --> C["Chia đoạn"]
        C --> V["Embed và lưu đoạn"]
    end
    subgraph B["Xử lý mỗi câu hỏi"]
        Q["Embed câu hỏi"] --> T["Tìm các đoạn gần"]
        T --> P["Ghép bằng chứng và sinh"]
    end
    V -->|Cùng không gian vector| T
```

Lập chỉ mục chạy lần đầu hoặc khi tài liệu đổi, có thể xử lý hàng triệu tài liệu trong nhiều giờ. Truy xuất chạy ở mỗi yêu cầu, nhắm độ trễ dưới giây cho bước tìm và lắp ngữ cảnh.

### Thông số minh họa

- Lấy k=5–10 đoạn, mỗi đoạn 256–512 token với khoảng 50 token chồng.
- Dành 2.500–5.000 token cho tài liệu và khoảng 8.000–16.000 token cả prompt.
- Chiều embedding 384–3.072 tùy model.
- Thông lượng lập chỉ mục lấy mốc 100–1.000 tài liệu/giây khi gọi API embedding, phụ thuộc batch và kích thước.
- Truy xuất 50–200 ms, sinh 500–3.000 ms trong ví dụ.

![Hai đoạn 512 token chồng mép 50 token](assets/rag-chunking.png)

*Hai đoạn 512 token chồng mép 50 token*

## Tự xây dựng

### Bước 1. Chia tài liệu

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
```

### Bước 2. Vector TF-IDF

TF là tần suất từ trong tài liệu. IDF ưu tiên từ hiếm trong kho. Nhân hai hệ số tạo vector làm nổi từ quan trọng và có sức phân biệt.

```python
import math
from collections import Counter

def build_vocabulary(documents):
    vocab = set()
    for doc in documents:
        vocab.update(doc.lower().split())
    return sorted(vocab)

def compute_tf(text, vocab):
    words = text.lower().split()
    count = Counter(words)
    total = len(words)
    return [count.get(word, 0) / total for word in vocab]

def compute_idf(documents, vocab):
    n = len(documents)
    idf = []
    for word in vocab:
        doc_count = sum(1 for doc in documents if word in doc.lower().split())
        idf.append(math.log((n + 1) / (doc_count + 1)) + 1)
    return idf

def tfidf_embed(text, vocab, idf):
    tf = compute_tf(text, vocab)
    return [t * i for t, i in zip(tf, idf)]
```

### Bước 3. Tìm theo cosine

```python
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)

def search(query_embedding, stored_embeddings, top_k=5):
    scores = []
    for i, emb in enumerate(stored_embeddings):
        sim = cosine_similarity(query_embedding, emb)
        scores.append((i, sim))
    scores.sort(key=lambda x: x[1], reverse=True)
    return scores[:top_k]
```

### Bước 4. Tạo prompt

Định dạng đoạn đã lấy và yêu cầu LLM căn cứ vào ngữ cảnh cung cấp.

```python
def build_rag_prompt(query, retrieved_chunks):
    context = "\n\n---\n\n".join(
        f"[Source {i+1}]\n{chunk}"
        for i, chunk in enumerate(retrieved_chunks)
    )
    return f"""Answer the question based ONLY on the following context.
If the context doesn't contain enough information, say "I don't have enough information to answer that."

Context:
{context}

Question: {query}

Answer:"""
```

### Bước 5. Ghép pipeline RAG

```python
class RAGPipeline:
    def __init__(self):
        self.chunks = []
        self.embeddings = []
        self.vocab = []
        self.idf = []

    def index(self, documents):
        all_chunks = []
        for doc in documents:
            all_chunks.extend(chunk_text(doc))
        self.chunks = all_chunks
        self.vocab = build_vocabulary(all_chunks)
        self.idf = compute_idf(all_chunks, self.vocab)
        self.embeddings = [
            tfidf_embed(chunk, self.vocab, self.idf)
            for chunk in all_chunks
        ]

    def query(self, question, top_k=5):
        query_emb = tfidf_embed(question, self.vocab, self.idf)
        results = search(query_emb, self.embeddings, top_k)
        retrieved = [(self.chunks[i], score) for i, score in results]
        prompt = build_rag_prompt(
            question, [chunk for chunk, _ in retrieved]
        )
        return prompt, retrieved
```

### Bước 6. Mô phỏng sinh đầu ra

Ứng dụng production gọi LLM API. Bài trích câu liên quan nhất để mô phỏng.

```python
def simple_generate(prompt, retrieved_chunks):
    query_words = set(prompt.lower().split("question:")[-1].split())
    best_sentence = ""
    best_score = 0
    for chunk in retrieved_chunks:
        for sentence in chunk.split("."):
            sentence = sentence.strip()
            if not sentence:
                continue
            words = set(sentence.lower().split())
            overlap = len(query_words & words)
            if overlap > best_score:
                best_score = overlap
                best_sentence = sentence
    return best_sentence if best_sentence else "I don't have enough information."
```

## Đưa vào sử dụng

Ví dụ dùng API OpenAI.

```python
from openai import OpenAI

client = OpenAI()

def embed(text):
    response = client.embeddings.create(
        model="text-embedding-3-small",
        input=text
    )
    return response.data[0].embedding

def generate(prompt):
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0
    )
    return response.choices[0].message.content
```

Ví dụ dùng Anthropic ở bước sinh.

```python
import anthropic

client = anthropic.Anthropic()

def generate(prompt):
    response = client.messages.create(
        model="claude-sonnet-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}]
    )
    return response.content[0].text
```

Giữ logic tách, truy xuất và dựng prompt, thay hàm embedding hoặc sinh theo môi trường. Khi kho lớn, chuyển từ duyệt toàn bộ sang vector DB.

```python
import chromadb

client = chromadb.Client()
collection = client.create_collection("my_docs")

collection.add(
    documents=chunks,
    ids=[f"chunk_{i}" for i in range(len(chunks))]
)

results = collection.query(
    query_texts=["What is the refund policy?"],
    n_results=5
)
```

Trong cấu hình ví dụ, Chroma tự embed bằng all-MiniLM-L6-v2 và lưu vector trong CSDL cục bộ.

## Đóng gói sản phẩm

`outputs/prompt-rag-architect.md` hỗ trợ thiết kế RAG theo tác vụ. `outputs/skill-rag-pipeline.md` hướng dẫn agent xây và gỡ lỗi pipeline.

**Mẫu thực hành kèm theo**

- [prompt-rag-architect.md](/api/resources/ai-engineering/llm-engineering/rag/outputs/prompt-rag-architect.md) — Chọn chunking, model embedding, kho vector, k, ngưỡng, prompt trả lời có nguồn và chế độ khi không đủ căn cứ. Nêu số liệu latency, chi phí, chính sách cập nhật tài liệu và ca kiểm thử truy xuất.
- [skill-rag-pipeline.md](/api/resources/ai-engineering/llm-engineering/rag/outputs/skill-rag-pipeline.md) — Nạp, tách, embed, lập chỉ mục, tìm và sinh. Khi sai, kiểm từng lớp theo thứ tự: đoạn chuẩn có trong kho, query lấy đúng đoạn, prompt có đưa đoạn vào, model dùng và trích đúng hay không. Đặt recall theo kho và độ trung thực theo câu trả lời.

## Bài tập

1. Thay TF-IDF bằng bag-of-words nhị phân. So chất lượng. Kiểm tra liệu trọng số lớn hơn cho từ hiếm có làm TF-IDF tốt hơn không.
2. Thử chunk 50, 100, 200, 500 từ trên cùng kho. Mỗi cấu hình chạy năm truy vấn, đếm ca có đoạn liên quan trong top 3 và tìm cấu hình tốt nhất.
3. Gắn tên tài liệu và vị trí vào từng đoạn. Sửa prompt để mô hình trích nguồn.
4. Dùng 10 cặp hỏi–đáp. Đo tỷ lệ đoạn được lấy có câu trả lời. Bản gốc gọi là recall@k, còn tỷ lệ trên số đoạn đã lấy gần với precision@k. Muốn tính recall@k, dùng mẫu số là tổng số đoạn liên quan đã gán nhãn.
5. Giữ ba lượt trao đổi gần nhất trong prompt cùng đoạn truy xuất. Thử hỏi tiếp “Còn gói enterprise thì sao?” sau câu hỏi về giá.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| RAG | AI đọc tài liệu | Truy xuất rồi sinh câu trả lời dựa trên đoạn đã lấy |
| Embedding | Chuyển văn bản thành số | Vector biểu diễn độ tương tự |
| Vector database | Máy tìm của AI | Kho tối ưu cho lưu và tìm láng giềng vector |
| Chunking | Chia tài liệu | Tách đoạn để embed và lấy độc lập |
| Cosine similarity | Góc giữa vector | 1 cùng hướng, 0 vuông góc, −1 ngược hướng |
| Top-k | k đoạn tốt nhất | Trả k đoạn gần truy vấn nhất |
| Context window | Dung lượng mô hình đọc | Trần token của một yêu cầu, bao gồm chỗ cho đoạn và câu trả lời |
| Augmented generation | Sinh với ngữ cảnh | Dùng bằng chứng truy xuất bên cạnh tri thức đã học |
| TF-IDF | Điểm quan trọng của từ | Tần suất trong tài liệu nhân với độ hiếm trong kho |
| Indexing | Chuẩn bị tìm kiếm | Tách, embed và lưu tài liệu ngoài luồng truy vấn |

## Đọc thêm

- Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (2020) — bài báo nền của mẫu truy xuất rồi sinh.
- Anthropic's RAG documentation (docs.anthropic.com) — tách đoạn, xây prompt và đánh giá.
- Pinecone Learning Center, "What is RAG?" — minh họa pipeline và triển khai.
- Sentence-BERT: Reimers & Gurevych (2019) — huấn luyện bi-encoder cho độ tương tự.
- [Karpukhin et al., "Dense Passage Retrieval for Open-Domain Question Answering" (EMNLP 2020)](https://arxiv.org/abs/2004.04906) — truy xuất đoạn dense cho hỏi đáp miền mở.
- [LlamaIndex High-Level Concepts](https://docs.llamaindex.ai/en/stable/getting_started/concepts.html) — loader, node parser, chỉ mục, retriever và bộ tổng hợp.
- [LangChain RAG tutorial](https://python.langchain.com/docs/tutorials/rag/) — pipeline RAG từ góc nhìn chuỗi runnable.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/context-engineering) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/advanced-rag)
