---
schema: 1
id: embedding-models-deep-dive
legacyId: phase-05-nlp-foundations-to-advanced/22-embedding-models-deep-dive
title: Mô hình embedding — Phân tích chuyên sâu
order: 22
numLabel: "22"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Phase 05, bài 03 và 14
summary: Truy hồi hiện đại có thể mã hóa cả đoạn thành vector đặc, dùng trọng số
  từ vựng thưa hoặc giữ nhiều vector theo token.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive/docs/en.md
---

## Vấn đề

Khi RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* thường tìm nhầm đoạn, cần đo encoder bên cạnh chỉ mục và prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Năm trục lựa chọn là biểu diễn đặc, thưa hay đa vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*; ngôn ngữ; cửa sổ hữu dụng; số chiều; và tự chạy hay API. Cửa sổ 512, 8.192 và 32.768 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* có chi phí khác nhau, còn độ dài dùng tốt cần đo riêng. Vector 3.072 float32 chiếm 12.288 byte, 100 triệu vector khoảng 1,23 TB chưa tính chỉ mục. API giảm vận hành, mô hình mở cho phép kiểm soát dữ liệu và cấu hình.

Nếu bộ truy hồi lấy sai đoạn trong khoảng 40% truy vấn của ví dụ, hãy đo khả năng biểu diễn của embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* trước khi quy lỗi cho cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)* hoặc prompt. Với bộ giới hạn 512, 8.192 hay 32.768 token, khả năng khai thác thông tin có thể thấp hơn giới hạn danh nghĩa. Bài dùng mốc minh họa 60–70%. Mỗi vector 3.072 phần tử float32 chiếm khoảng 12 KiB trước khi gắn metadata và chỉ mục. Mở trọng số giúp giữ quyền kiểm soát hạ tầng và dữ liệu, còn dịch vụ có sẵn giúp giảm phần vận hành.

## Khái niệm

```mermaid
flowchart TD
    X["Đoạn văn"]
    X --> D["Dense: một vector cho đoạn"]
    X --> S["Sparse: trọng số theo từ vựng"]
    X --> M["Multi-vector: vector theo token"]
    D --> C["Cosine"]
    S --> L["Điểm khớp từ có trọng số học được"]
    M --> K["Cộng MaxSim qua token truy vấn"]
```

**Dense** thường 384–3.072 chiều, ví dụ BGE-M3, OpenAI text-embedding-3 và Voyage. **Sparse** kiểu SPLADE dự đoán trọng số từ rồi giữ phần nhỏ, mạnh với từ khóa. **Multi-vector** như ColBERTv2 và Jina-ColBERT giữ vector theo token; mỗi query token lấy similarity lớn nhất với token tài liệu rồi cộng, tốn bộ nhớ và thời gian hơn nhưng giữ chi tiết. **BGE-M3** trả cả ba dạng. **Matryoshka** huấn luyện để tiền tố vector hữu ích. Giảm 1.536 còn 256 chiều giảm lưu trữ sáu lần, mức giảm chất lượng cần đo. Hỗ trợ tùy model/API, ví dụ OpenAI text-3 hoặc Nomic v1.5.

Dense thường dùng 384–3.072 chiều. Các ví dụ là text-embedding-3-large, Voyage-3 và chế độ dense của BGE-M3. SPLADE chấm trọng số có học trên từ vựng, rồi giữ một phần nhỏ các chiều khác 0. Multi-vector trong ColBERTv2 và Jina-ColBERT lưu nhiều vector, thường ở cấp token. Cách này tốn lưu trữ và phép so hơn nhưng hữu ích khi truy vấn dài hoặc theo miền hẹp. BGE-M3 cho phép xuất cả ba biểu diễn để truy riêng rồi hợp nhất điểm. Với Matryoshka, tỷ lệ giữ chất lượng sau cắt là kết quả thực nghiệm. Bài lấy ví dụ cấu hình từ 1.536 xuống 256 chiều và khoảng giảm một điểm trên tập so sánh.

### MTEB chỉ phản ánh tập benchmark

MTEB có 56 tác vụ ở tám nhóm khi ra mắt và mở rộng hơn 100 ở v2. Các điểm như 67,71 MTEB-R hay 65,2 MTEB trong bài là mốc được tác giả dẫn theo phiên bản benchmark, không thay phép đo đúng miền.

### Ba tầng truy hồi

| Mục tiêu | Mốc thử |
| --- | --- |
| Lượt đầu nhanh | Dense bi-encoder |
| Tăng recall từ khóa | Sparse/SPLADE hoặc BGE-M3, gộp RRF |
| Tăng precision ở top 50 | ColBERT hoặc cross-encoder |

![Việc giữ tiền tố từ 1536 xuống 256 chiều giảm số phần tử 6 lần. Cần đánh giá chất lượng truy hồi ở từng kích thước.](assets/gx-matryoshka.png)

*Việc giữ tiền tố từ 1536 xuống 256 chiều giảm số phần tử 6 lần. Cần đánh giá chất lượng truy hồi ở từng kích thước.*

## Thực hành

### Bước 1. Dense baseline Sentence-BERT

```python
from sentence_transformers import SentenceTransformer
import numpy as np

encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")
corpus = [
    "The first iPhone launched in 2007.",
    "Apple released the iPod in 2001.",
    "Android is an operating system from Google.",
]
emb = encoder.encode(corpus, normalize_embeddings=True)

query = "When was the iPhone released?"
q_emb = encoder.encode([query], normalize_embeddings=True)[0]
scores = emb @ q_emb
print(sorted(enumerate(scores), key=lambda x: -x[1]))
```

`normalize_embeddings=True` để dùng tích vô hướng tương đương cosine.

### Bước 2. Cắt tiền tố Matryoshka

```python
def truncate(vectors, dim):
    out = vectors[:, :dim]
    return out / np.linalg.norm(out, axis=1, keepdims=True)

emb_256 = truncate(emb, 256)
emb_128 = truncate(emb, 128)
```

Chuẩn hóa lại sau cắt. Với mô hình chưa được huấn luyện kiểu Matryoshka, cắt trực tiếp có thể làm giảm mạnh chất lượng.

### Bước 3. BGE-M3 nhiều đầu ra

```python
from FlagEmbedding import BGEM3FlagModel

model = BGEM3FlagModel("BAAI/bge-m3", use_fp16=True)

output = model.encode(
    corpus,
    return_dense=True,
    return_sparse=True,
    return_colbert_vecs=True,
)
# output["dense_vecs"]:    (n_docs, 1024)
# output["lexical_weights"]: list of dict {token_id: weight}
# output["colbert_vecs"]:  list of (n_tokens, 1024) arrays
```

```python
dense_score = ... # cosine over dense_vecs
sparse_score = model.compute_lexical_matching_score(q_lex, d_lex)
colbert_score = model.colbert_score(q_col, d_col)
final = 0.4 * dense_score + 0.2 * sparse_score + 0.4 * colbert_score
```

Dựng các chỉ mục tương ứng và hiệu chỉnh điểm hoặc trọng số gộp trên kho đích.

### Bước 4. MTEB theo miền

```python
from mteb import MTEB

tasks = ["ArguAna", "SciFact", "NFCorpus"]
evaluation = MTEB(tasks=tasks)
results = evaluation.run(encoder, output_folder="./mteb-results")
```

Chọn tập con đại diện và so thêm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* thực tế.

### Bước 5. Tự tính cosine

`code/main.py` dùng Hashing Trick và trung bình vector với thư viện chuẩn để minh họa token → vector → chuẩn hóa → chấm điểm.

## Các lỗi thường gặp

Query và tài liệu có thể dùng hai chế độ mã hóa hoặc tiền tố khác nhau. Đọc model card, ví dụ chỉ dẫn truy vấn trên một số BGE. Không cắt quá sâu kiểu 1.536 xuống 64 nếu chưa đo. Input vượt cửa sổ có thể bị cắt ngầm, nên chia đoạn theo bài 23. Báo p99 cùng nDCG và chi phí, vì mốc tốt hơn 2 điểm có thể chậm gấp ba.

Kiểm tra model card để biết cặp chế độ query/document, nhất là với một số mô hình Voyage và Jina-ColBERT. Với phiên bản BGE yêu cầu tiền tố kiểu `Represent this sentence for searching relevant passages: `, đo recall có và không có tiền tố. Bài ghi nhận mức chênh khoảng 3–5 điểm trong thiết lập minh họa. Cùng một bảng điểm MTEB có thể che mất p99 mà người dùng thực tế gặp.

## Áp dụng

| Nhu cầu | Mốc thử |
| --- | --- |
| API tiếng Anh | text-embedding-3-large hoặc Voyage |
| Mở, tiếng Anh | BGE-large-en-v1.5 |
| Mở, nhiều tiếng | BGE-M3 hoặc Qwen3-Embedding |
| Ngữ cảnh dài | Chọn đúng checkpoint/API có cửa sổ và chất lượng đã đo |
| CPU | Nomic Embed cỡ nhỏ |
| Giới hạn lưu trữ | Cắt Matryoshka và INT8 nếu chất lượng đạt |
| Truy vấn nhiều từ khóa | SPLADE và RRF với dense |

Bắt đầu từ một baseline, chỉ đổi nếu cải thiện đáng kể trên bộ đánh giá của bạn.

## Đầu ra của bài

Lưu tại `outputs/skill-embedding-picker.md`.

```markdown
---
name: embedding-picker
description: Chọn embedding, số chiều và loại truy hồi.
version: 1.0.0
phase: 5
lesson: 22
tags: [nlp, embeddings, retrieval]
---

1. Nêu model/API đúng ngôn ngữ, miền và thiết bị.
2. Chọn số chiều đầy đủ, cắt Matryoshka hay lượng tử hóa INT8 theo ngân sách.
3. Chọn dense, sparse, multi-vector hoặc hybrid.
4. Ghi prefix của query nếu model card yêu cầu.
5. Dùng tác vụ MTEB phù hợp và nDCG@10 trên miền giữ lại.
Kiểm định trước khi cắt dưới 64 chiều, đo lợi ích ColBERT với kho dưới 10.000 đoạn và xử lý tài liệu dài vượt cửa sổ.
```

## Bài tập

1. **Dễ.** Mã hóa 100 câu bằng `bge-small-en-v1.5` 384 chiều, cắt 128 và đo MRR trên 10 truy vấn. Đây là thử nghiệm cắt thô nếu checkpoint không công bố hỗ trợ Matryoshka.
2. **Vừa.** So dense, sparse và ColBERT của BGE-M3 trên 500 đoạn cùng miền. Đo recall@10 và xem RRF có hơn nhánh tốt nhất.
3. **Khó.** Chạy MTEB cho ba mô hình ở hai tác vụ quan trọng. Báo điểm, p99 trên 100 truy vấn và chi phí một triệu truy vấn. Chọn theo biên Pareto.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Dense | Vector cố định cho cả văn bản |
| Sparse | Trọng số học được theo mục từ vựng |
| Multi-vector | Vector theo token, chấm MaxSim |
| Matryoshka | Tiền tố được học để dùng như vector nhỏ hơn |
| MTEB | Benchmark nhiều loại tác vụ embedding |
| BEIR | Bộ tác vụ truy hồi xuyên miền |
| Mã hóa bất đối xứng | Query và tài liệu dùng hai quy ước mã hóa |

## Đọc thêm

- [Reimers, Gurevych (2019). Sentence-BERT](https://arxiv.org/abs/1908.10084) · Bi-encoder Sentence-BERT.  
- [Muennighoff et al. (2022). MTEB: Massive Text Embedding Benchmark](https://arxiv.org/abs/2210.07316) · Benchmark MTEB.  
- [Chen et al. (2024). BGE-M3: Multi-lingual, Multi-functionality, Multi-granularity](https://arxiv.org/abs/2402.03216) · Ba dạng đầu ra của BGE-M3.  
- [Kusupati et al. (2022). Matryoshka Representation Learning](https://arxiv.org/abs/2205.13147) · Học representation theo bậc chiều.  
- [Santhanam et al. (2022). ColBERTv2: Effective and Efficient Retrieval via Lightweight Late Interaction](https://arxiv.org/abs/2112.01488) · Late interaction ColBERTv2.  
- [MTEB leaderboard on Hugging Face](https://huggingface.co/spaces/mteb/leaderboard) · Leaderboard có thể thay đổi theo thời gian.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/nli-textual-entailment) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/chunking-strategies-rag)
