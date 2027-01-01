---
schema: 1
id: chunking-strategies-rag
legacyId: phase-05-nlp-foundations-to-advanced/23-chunking-strategies-rag
title: Chiến lược chia đoạn cho RAG
order: 23
numLabel: "23"
durationMin: 60
type: Thực hành
language: Python
prereq: Phase 05, bài 14 và 22
summary: Ranh giới và ngữ cảnh của đoạn có thể ảnh hưởng recall nhiều như lựa
  chọn encoder.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag/docs/en.md
---

## Vấn đề

Khi hỏi điều khoản chấm dứt của hợp đồng 50 trang, retriever có thể trả bìa nếu đoạn cần thiết nằm qua ngắt trang, bị tách hoặc thiếu từ khóa tại chỗ. Cần thử kích thước, overlap, vị trí cắt và tín hiệu ngữ cảnh. Các kết quả tác giả dẫn cho thấy chia đệ quy 512 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* có thể hơn chia ngữ nghĩa (69% so với 54% trong thiết lập được nêu), overlap có thể không tăng kết quả, và context dài có thể giảm chất lượng sau khoảng 2.500 token trong một phép thử. Đây là các giả thuyết benchmark cho kho thật.

Nếu cắt đúng giữa một bảng, chú thích hoặc khối code, mỗi nửa có thể thiếu điều kiện để reader giải nghĩa. Hai tiêu chí cần cân là đoạn đủ lớn để chứa câu trả lời cùng ngữ cảnh gần, đồng thời đủ tập trung để top-$k$ ưu tiên bằng chứng thay vì các phần chỉ chung chủ đề.

## Khái niệm

```mermaid
flowchart TD
    D["Tài liệu"] --> F["Chia cố định hoặc đệ quy"]
    D --> S["Cắt theo câu hoặc mức đổi chủ đề"]
    D --> P["Lập chỉ mục đoạn con và trả đoạn cha"]
    D --> L["Mã hóa tài liệu rồi gộp latent theo đoạn"]
    D --> A["Thêm mô tả vị trí vào đoạn trước khi lập chỉ mục"]
```

- **Cố định:** cắt mỗi $N$ ký tự/token, dễ làm nhưng có thể xé câu.
- **Đệ quy:** thử `\n\n`, `\n`, dấu chấm rồi khoảng trắng; dùng dấu phân cách phù hợp để giữ cấu trúc.
- **Ngữ nghĩa:** mã hóa câu, so cosine giữa câu kề nhau và cắt khi điểm thấp. Giữ topic tốt nhưng có thể tạo mảnh 40 token.
- **Theo câu:** một câu hoặc cửa sổ vài câu. Chi phí thấp hơn tính embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* khi chia.
- **Cha–con:** index con nhỏ tìm chính xác, trả khối cha đủ ngữ cảnh rồi loại cha trùng.
- **Late chunking:** encoder dài xử lý cả tài liệu ở cấp token, rồi gộp vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* theo ranh giới đoạn để giữ ngữ cảnh chéo.
- **Contextual retrieval:** thêm mô tả vị trí/ý nghĩa trong tài liệu vào từng đoạn trước khi lập chỉ mục. Benchmark Anthropic báo cải thiện truy hồi trong thiết lập của họ, đổi lại chi phí gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* khi index.

### Chọn kích thước theo dạng truy vấn

| Truy vấn | Mốc thử |
| --- | --- |
| Dữ kiện ngắn | 256–512 token |
| Phân tích hoặc nhiều bước | 512–1.024 token |
| Hiểu cả mục | 1.024–2.048 token |

Đoạn phải đủ chứa đáp án và điều kiện gần đó, nhưng đủ tập trung để top-k không loãng.

![Cửa sổ cố định cắt theo số token, còn cắt theo đoạn hoặc cấu trúc ưu tiên giữ trọn đơn vị văn bản.](assets/n5-chunk-cuts.png)

*Cửa sổ cố định cắt theo số token, còn cắt theo đoạn hoặc cấu trúc ưu tiên giữ trọn đơn vị văn bản.*

## Thực hành

### Bước 1. Cố định và đệ quy

```python
def chunk_fixed(text, size=512, overlap=0):
    step = size - overlap
    return [text[i:i + size] for i in range(0, len(text), step)]


def chunk_recursive(text, size=512, seps=("\n\n", "\n", ". ", " ")):
    if len(text) <= size:
        return [text]
    for sep in seps:
        if sep not in text:
            continue
        parts = text.split(sep)
        chunks = []
        buf = ""
        for p in parts:
            if len(p) > size:
                if buf:
                    chunks.append(buf)
                    buf = ""
                chunks.extend(chunk_recursive(p, size=size, seps=seps[1:] or (" ",)))
                continue
            candidate = buf + sep + p if buf else p
            if len(candidate) <= size:
                buf = candidate
            else:
                if buf:
                    chunks.append(buf)
                buf = p
        if buf:
            chunks.append(buf)
        return [c for c in chunks if c.strip()]
    return chunk_fixed(text, size)
```

### Bước 2. Chia theo ngữ nghĩa

```python
def chunk_semantic(text, encoder, threshold=0.6, min_chars=200, max_chars=2048):
    sentences = split_sentences(text)
    if not sentences:
        return []
    embs = encoder.encode(sentences, normalize_embeddings=True)
    chunks = [[sentences[0]]]
    for i in range(1, len(sentences)):
        sim = float(embs[i] @ embs[i - 1])
        current_len = sum(len(s) for s in chunks[-1])
        if sim < threshold and current_len >= min_chars:
            chunks.append([sentences[i]])
        else:
            chunks[-1].append(sentences[i])

    result = []
    for group in chunks:
        text_group = " ".join(group)
        if len(text_group) > max_chars:
            result.extend(chunk_recursive(text_group, size=max_chars))
        else:
            result.append(text_group)
    return result
```

Ngưỡng quá cao có thể tạo nhiều mẩu, quá thấp có thể giữ một khối lớn. Hiệu chỉnh trên kho đích.

### Bước 3. Cha–con

```python
def chunk_parent_child(text, parent_size=2048, child_size=256):
    parents = chunk_recursive(text, size=parent_size)
    mapping = []
    for p_idx, parent in enumerate(parents):
        children = chunk_recursive(parent, size=child_size)
        for child in children:
            mapping.append({"child": child, "parent_idx": p_idx, "parent": parent})
    return mapping


def retrieve_parent(child_query, mapping, encoder, top_k=3):
    child_embs = encoder.encode([m["child"] for m in mapping], normalize_embeddings=True)
    q_emb = encoder.encode([child_query], normalize_embeddings=True)[0]
    scores = child_embs @ q_emb
    top = np.argsort(-scores)[:top_k]
    seen, parents = set(), []
    for i in top:
        if mapping[i]["parent_idx"] not in seen:
            parents.append(mapping[i]["parent"])
            seen.add(mapping[i]["parent_idx"])
    return parents
```

Nhiều con có thể trỏ cùng cha. Loại cha lặp khi dựng context.

### Bước 4. Thêm ngữ cảnh

```python
def contextualize_chunks(document, chunks, llm):
    context_prompts = [
        f"""<document>{document}</document>
Here is the chunk to situate: <chunk>{c}</chunk>
Write 50-100 words placing this chunk in the document's context."""
        for c in chunks
    ]
    contexts = llm.batch(context_prompts)
    return [f"{ctx}\n\n{c}" for ctx, c in zip(contexts, chunks)]
```

Lập chỉ mục các đoạn đã thêm mô tả vị trí/ngữ nghĩa.

### Bước 5. Đánh giá

```python
def recall_at_k(queries, corpus_chunks, encoder, k=5):
    chunk_embs = encoder.encode(corpus_chunks, normalize_embeddings=True)
    hits = 0
    for q_text, gold_idxs in queries:
        q_emb = encoder.encode([q_text], normalize_embeddings=True)[0]
        top = np.argsort(-(chunk_embs @ q_emb))[:k]
        if any(i in gold_idxs for i in top):
            hits += 1
    return hits / len(queries)
```

Đo recall@k trên bộ truy vấn có tài liệu liên quan thật.

## Các lỗi thường gặp

Đánh giá chỉ trên factoid có thể chọn sai cho bài nhiều bước. Dùng phân tầng truy vấn. Đặt kích thước tối thiểu và tối đa, nhất là chia ngữ nghĩa. Overlap có thể làm phình chỉ mục mà không tăng recall; cần ablation. Giữ ranh giới tài liệu, tránh ghép đuôi tệp này với đầu tệp khác.

## Áp dụng

Bắt đầu đệ quy 512 token và overlap 0. Dùng 256–512 cho factoid. Dùng 512–1.024 kèm cha–con cho phân tích. Tài liệu nhiều tham chiếu có thể thử late chunking hoặc contextual retrieval. Hội thoại chia theo lượt và giữ metadata người nói. Với tweet hoặc review ngắn, một văn bản có thể là một chunk. Đo recall@5 trên khoảng 50 truy vấn trước khi chỉnh.

## Đầu ra của bài

Lưu tại `outputs/skill-chunker.md`.

```markdown
---
name: chunker
description: Chọn cách chia, kích thước và overlap theo kho và truy vấn.
version: 1.0.0
phase: 5
lesson: 23
tags: [nlp, rag, chunking]
---

1. Chọn đệ quy, theo câu, ngữ nghĩa, cha–con, late hoặc contextual.
2. Ghi cỡ token theo loại truy vấn.
3. Bắt đầu overlap 0, giải thích nếu tăng.
4. Đặt min_tokens và max_tokens.
5. Đo recall@5 trên 50 truy vấn factoid, phân tích và nhiều bước.
Nếu thử overlap trên 20%, đo đối chứng. Chia ngữ nghĩa cần mức tối thiểu để tránh đoạn vụn.
```

## Bài tập

1. **Dễ.** Chia tài liệu 20 trang với fixed(512,0), recursive(512,0), recursive(512,100). So số đoạn và chất lượng ranh giới.
2. **Vừa.** Tạo 30 truy vấn trên năm tài liệu. So recall@5 đệ quy, ngữ nghĩa, cha–con. Giải thích khác biệt với mốc đọc được.
3. **Khó.** Viết contextual retrieval, đo MRR so baseline đệ quy và báo chi phí lập chỉ mục tính theo lượt LLM so với mức tăng.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Chunk | Đơn vị được mã hóa, lập chỉ mục và truy hồi |
| Overlap | Phần lặp giữa hai đoạn liền nhau |
| Semantic chunking | Tách tại vùng giảm tương tự câu |
| Parent-document | Tìm con rồi trả cha |
| Late chunking | Tạo vector token trước, gộp theo chunk sau |
| Contextual retrieval | Gắn ngữ cảnh tài liệu cho từng chunk trước index |
| Context cliff | Suy giảm chất lượng quan sát ở ngữ cảnh dài trong một số phép đo |

## Đọc thêm

- [Yepes et al. / LangChain — Recursive Character Splitting docs](https://python.langchain.com/docs/how_to/recursive_text_splitter/) · Bộ chia ký tự đệ quy.  
- [Vectara (2024, NAACL 2025). Chunking configurations analysis](https://arxiv.org/abs/2410.13070) · Phân tích cấu hình chia đoạn.  
- [Jina AI — Late Chunking in Long-Context Embedding Models (2024)](https://jina.ai/news/late-chunking-in-long-context-embedding-models/) · Late chunking.  
- [Anthropic — Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval) · Bổ sung ngữ cảnh cho đoạn.  
- [NVIDIA 2026 chunk-size benchmark — Premai summary](https://blog.premai.io/rag-chunking-strategies-the-2026-benchmark-guide/) · Mốc kích thước theo dạng truy vấn.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/embedding-models-deep-dive) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/coreference-resolution)
