---
schema: 1
id: question-answering
legacyId: phase-05-nlp-foundations-to-advanced/13-question-answering
title: Hệ thống hỏi đáp
order: 13
numLabel: "13"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 11 và 10
summary: Hỏi đáp có thể trích span, tìm tài liệu rồi trả lời, hoặc sinh câu từ
  tri thức đã học.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/13-question-answering/docs/en.md
---

## Vấn đề

Câu “iPhone đầu tiên ra mắt khi nào?” cần câu trả lời trực tiếp và có căn cứ, như ngày 29 tháng 6 năm 2007 trong ví dụ của bài. QA trích xuất nhận sẵn đoạn rồi tìm vị trí đầu/cuối. QA miền mở tìm đoạn trước. QA sinh kiểu closed-book dùng tham số mô hình, thuận tiện nhưng dễ sai với dữ kiện hiếm hoặc mới. RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* kết hợp tìm và sinh theo căn cứ. Bài 14 đi sâu phần truy hồi.

## Khái niệm

```mermaid
flowchart TD
    Q["Câu hỏi"]
    Q -->|"Có đoạn"| E["Đọc và lấy span"]
    Q -->|"Có kho tài liệu"| R["Tìm top k đoạn"]
    Q -->|"Closed-book"| L["LLM sinh từ tham số"]
    R --> S["Reader trích hoặc sinh theo đoạn"]
```

**Trích xuất.** Mã hóa câu hỏi và đoạn chung bằng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* kiểu BERT, học hai head chấm điểm token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bắt đầu/kết thúc bằng cross-entropy. Span được chép từ đoạn nhưng vẫn có thể chọn sai hoặc thiếu bằng chứng. **RAG.** Retriever tìm top-$k$ đoạn, tùy chọn reranker rồi reader trả lời. Có thể đánh giá riêng hai khâu. **Sinh closed-book.** Decoder-only LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trả lời theo tri thức đã học, thường dễ hơn với dữ kiện phổ biến.

![Mô hình chọn đầu và cuối của span “June 29, 2007” trong câu nguồn.](assets/qa-span.png)

*Mô hình chọn đầu và cuối của span “June 29, 2007” trong câu nguồn.*

## Thực hành

### Bước 1. QA trích xuất tiền huấn luyện

```python
from transformers import pipeline

qa = pipeline("question-answering", model="deepset/roberta-base-squad2")

passage = (
    "Apple Inc. released the first iPhone on June 29, 2007. "
    "The device was announced by Steve Jobs at Macworld in January 2007."
)
question = "When was the first iPhone released?"

answer = qa(question=question, context=passage)
print(answer)
```

```python
{'score': 0.98, 'start': 57, 'end': 70, 'answer': 'June 29, 2007'}
```

Khối kết quả ở trên được giữ theo bản gốc. Với chính chuỗi `passage` trong ví dụ, `passage[40:53]` mới là `"June 29, 2007"`. Khi kiểm thử, có thể đối chiếu bằng `passage[result["start"]:result["end"]]` với giá trị trả về của mô hình.

RoBERTa-SQuAD2 đã học cả câu không trả lời được. Pipeline mặc định vẫn chọn span. Với `handle_impossible_answer=True`, nó có thể trả trống nếu điểm null hơn mọi span. Luôn xem `score` và hiệu chuẩn theo dữ liệu.

### Bước 2. Pipeline truy hồi rồi trích

```python
from sentence_transformers import SentenceTransformer
import numpy as np

encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

corpus = [
    "Apple Inc. released the first iPhone on June 29, 2007.",
    "Macworld 2007 featured the iPhone announcement by Steve Jobs.",
    "Android launched in 2008 as Google's mobile operating system.",
    "The first iPod was released in 2001.",
]
corpus_embeddings = encoder.encode(corpus, normalize_embeddings=True)


def retrieve(question, top_k=2):
    q_emb = encoder.encode([question], normalize_embeddings=True)
    sims = (corpus_embeddings @ q_emb.T).squeeze()
    order = np.argsort(-sims)[:top_k]
    return [corpus[i] for i in order]


def answer(question):
    passages = retrieve(question, top_k=2)
    combined = " ".join(passages)
    return qa(question=question, context=combined)


print(answer("When was the first iPhone released?"))
```

Sentence-BERT tìm đoạn theo tương tự ngữ nghĩa. RoBERTa trích câu trả lời từ đoạn gom lại. Kho cỡ triệu tài liệu thường cần FAISS hoặc kho vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*.

### Bước 3. RAG với reader sinh

```python
def rag_generate(question, llm):
    passages = retrieve(question, top_k=3)
    prompt = f"""Context:
{chr(10).join('- ' + p for p in passages)}

Question: {question}

Answer using only the context above. If the context does not contain the answer, say "I don't know."
"""
    return llm(prompt)
```

Yêu cầu chỉ dựa vào context, cho phép “I don't know” và có thể thêm trích dẫn, điểm tin cậy hay đầu ra cấu trúc. Bài nêu mức giảm ảo giác 40–60% trong so sánh minh họa; cần đo trên kho đích.

### Bước 4. Đánh giá

SQuAD dùng **Exact Match** sau chuẩn hóa chữ thường, dấu câu và mạo từ, cùng **F1 cấp token** để cho điểm giao từng phần. “June 29” và “June 29th” có thể rớt EM dù nghĩa tương đương.

Trong ứng dụng, kiểm tra accuracy theo nghĩa bằng người hoặc giám khảo, chất lượng trích dẫn, tỉ lệ từ chối đúng khi thiếu căn cứ và recall truy hồi. Việc xác nhận citation xuất hiện trong danh sách đoạn chỉ là kiểm tra định danh. Còn phải kiểm tra đoạn thực sự hỗ trợ phát biểu.

Tách kiểm tra việc lấy đúng nguồn và việc tạo đúng câu trả lời để biết cần sửa khâu nào. Ví dụ reader có thể trả đúng câu hỏi đọc hiểu khi đã cho đoạn đúng, nhưng hệ thống vẫn sai khi retriever đưa một đoạn gần nghĩa chứa mốc thời gian khác.

### Đánh giá RAG với RAGAS

- **Faithfulness:** từng claim được hỗ trợ bởi đoạn đã truy hồi.
- **Answer relevance:** câu trả lời đúng trọng tâm, có thể đo bằng câu hỏi suy ngược từ câu trả lời.
- **Context precision:** các đoạn liên quan có được ưu tiên, tránh đưa nhiễu vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.
- **Context recall:** tài liệu truy hồi đã chứa đủ thông tin cần thiết chưa.

Một số biến thể cần tham chiếu hoặc nhãn, một số đánh giá không cần đáp án chuẩn. `pip install ragas` rồi chọn phiên bản chỉ số phù hợp. Có thể thêm giám khảo LLM cho câu hỏi mở.

## Áp dụng

| Trường hợp | Khởi đầu |
| --- | --- |
| Có đoạn, cần vị trí đáp án | `deepset/roberta-base-squad2` |
| Kho cố định, cần dẫn chứng | RAG với dense retriever và reader |
| Tìm đồng thời mã, tên riêng và ngữ nghĩa | BM25 + dense + reranker |
| Hỏi đáp hội thoại | Lịch sử hội thoại và RAG theo lượt |
| Cần trích đúng chữ | Reader trích xuất từ nguồn có thẩm quyền |

## Đầu ra của bài

Lưu tại `outputs/skill-qa-architect.md`.

```markdown
---
name: qa-architect
description: Chọn kiến trúc hỏi đáp, truy hồi và đánh giá.
version: 1.0.0
phase: 5
lesson: 13
tags: [nlp, qa, rag]
---

1. Chọn trích xuất, RAG trích xuất, RAG sinh hoặc closed-book và lý do.
2. Nêu retriever nếu dùng: BM25, encoder dense cụ thể hay hybrid.
3. Nêu reader, như mô hình SQuAD, LLM hay DistilBERT đúng miền.
4. Báo EM/F1 khi có đáp án span; đo đáp án, dẫn chứng và từ chối cho sản phẩm.
Cần nguồn và recall truy hồi khi câu hỏi đòi căn cứ. Dò tác vụ nhiều bước với bộ truy hồi hỗ trợ nhiều hop.
```

## Bài tập

1. **Dễ.** Chạy pipeline SQuAD trên 10 đoạn Wikipedia và 10 câu hỏi tự viết. Đo số đúng, so mốc 7–9 với câu và đoạn rõ.
2. **Vừa.** Nếu điểm truy hồi cao nhất dưới ngưỡng thử 0,3 cosine thì trả “I don't know”. Tinh chỉnh ngưỡng trên tập giữ lại.
3. **Khó.** Xây RAG trên 10.000 tài liệu, dùng BM25 + dense và RRF bài 14. So accuracy có và không hybrid, ghi loại câu hưởng lợi.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| QA trích xuất | Dự đoán đầu/cuối span trong đoạn |
| Open-domain QA | Tìm tài liệu trước khi trả lời |
| RAG | Truy hồi rồi dùng reader sinh theo bằng chứng |
| SQuAD | Benchmark đọc hiểu dùng EM và F1 |
| Ảo giác | Nội dung sinh vượt ra ngoài căn cứ |
| Hiệu chuẩn từ chối | Biết khi nào thiếu dữ liệu để trả lời |

## Đọc thêm

- [Rajpurkar et al. (2016). SQuAD: 100,000+ Questions for Machine Comprehension of Text](https://arxiv.org/abs/1606.05250) · SQuAD.  
- [Karpukhin et al. (2020). Dense Passage Retrieval for Open-Domain QA](https://arxiv.org/abs/2004.04906) · Dense Passage Retrieval.  
- [Lewis et al. (2020). Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401) · Kiến trúc RAG gốc.  
- [Gao et al. (2023). Retrieval-Augmented Generation for Large Language Models: A Survey](https://arxiv.org/abs/2312.10997) · Khảo sát hệ truy hồi hỗ trợ LLM.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/text-summarization) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/information-retrieval-search)
