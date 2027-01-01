---
schema: 1
id: pre-training-mini-gpt
legacyId: phase-10-llms-from-scratch/04-pre-training-mini-gpt
title: Tiền huấn luyện một Mini GPT (124 triệu tham số)
order: 4
numLabel: "04"
durationMin: 120
type: Xây dựng
language: Python (với numpy)
prereq: Phase 10, Bài 01-03 (Tokenizers, Xây dựng tokenizer , Pipeline dữ liệu)
summary: GPT-2 Small có 124 triệu tham số. Đó là 12 lớp transformer, 12 head chú
  ý và embedding 768 chiều. Bạn có thể huấn luyện nó từ đầu trên một GPU duy
  nhất trong vài giờ. Hầu hết mọi người không bao giờ làm điều này. Họ dùng các
  checkpoint đã tiền huấn luyện. Nhưng nếu bạn không tự huấn luyện một mô hình,
  bạn không thực sự hiểu điều gì đang diễn ra bên trong mô hình mà bạn xây dựng
  sản phẩm dựa trên.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md
---

## Mục tiêu học tập

- Triển khai toàn bộ kiến trúc GPT-2 (124M tham số) từ đầu: embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, embedding vị trí, các khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* và đầu ra mô hình ngôn ngữ
- Huấn luyện một mô hình GPT trên một kho văn bản bằng dự đoán token kế tiếp với loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* cross-entropy
- Triển khai sinh văn bản tự hồi quy với lấy mẫu theo temperature và lọc top-k/top-p
- Theo dõi các đường cong loss huấn luyện và kiểm tra rằng mô hình học được các mẫu ngôn ngữ mạch lạc

## Bài toán

Bạn biết transformer là gì. Bạn đã đọc các sơ đồ. Bạn có thể đọc thuộc "attention is all you need" và vẽ các hộp dán nhãn "Multi-Head Attention" trên bảng trắng.

Không điều nào trong đó có nghĩa là bạn hiểu điều gì xảy ra khi mô hình sinh văn bản.

Có 124.438.272 tham số trong GPT-2 Small (có weight tying). Mỗi một tham số trong số đó được đặt bằng cách chạy một vòng lặp huấn luyện: lan truyền xuôi, tính loss, lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*, cập nhật trọng số. Mười hai khối transformer. Mười hai head chú ý mỗi khối. Một không gian embedding 768 chiều. Một từ vựng 50.257 token. Mỗi lần mô hình sinh một token, tất cả 124 triệu tham số đều tham gia vào một chuỗi phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* duy nhất nhận một chuỗi ID token và tạo ra phân phối xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* trên token kế tiếp.

Nếu bạn chưa bao giờ tự xây dựng nó, bạn đang làm việc với một hộp đen. Bạn có thể dùng API. Bạn có thể tinh chỉnh. Nhưng khi có điều gì đó sai -- khi mô hình ảo giác, khi nó lặp lại, khi nó từ chối làm theo hướng dẫn -- bạn không có mô hình tư duy nào về *tại sao*.

Bài học này xây dựng GPT-2 Small từ đầu. Không phải bằng PyTorch. Bằng numpy. Mọi phép nhân ma trận đều hiển thị. Mọi gradient đều do mã của bạn tính. Bạn sẽ thấy chính xác cách 124 triệu con số kết hợp để dự đoán từ kế tiếp.

## Khái niệm

### Kiến trúc GPT

GPT là một mô hình ngôn ngữ tự hồi quy. "Tự hồi quy" nghĩa là nó sinh một token mỗi lần, mỗi token được điều kiện hóa bởi tất cả các token trước đó. Kiến trúc là một chồng các khối decoder transformer.

Đây là toàn bộ đồ thị tính toán từ ID token đến xác suất token kế tiếp:

1. ID token đi vào. Kích thước: (batch_size, seq_len).
2. Tra embedding token. Mỗi ID ánh xạ tới một vectơ 768 chiều. Kích thước: (batch_size, seq_len, 768).
3. Tra embedding vị trí. Mỗi vị trí (0, 1, 2, ...) ánh xạ tới một vectơ 768 chiều. Cùng kích thước.
4. Cộng embedding token + embedding vị trí.
5. Đi qua 12 khối transformer.
6. Layer normalization cuối cùng.
7. Chiếu tuyến tính tới kích thước từ vựng. Kích thước: (batch_size, seq_len, vocab_size).
8. Softmax để lấy xác suất.

Đó là toàn bộ mô hình. Không có tích chập. Không có hồi quy. Chỉ có embedding, attention, mạng feedforward và layer norm xếp chồng 12 lần.

```mermaid
graph TD
    A["Token IDs\n(batch, seq_len)"] --> B["Token Embeddings\n(batch, seq_len, 768)"]
    A --> C["Position Embeddings\n(batch, seq_len, 768)"]
    B --> D["Add"]
    C --> D
    D --> E["Transformer Block 1"]
    E --> F["Transformer Block 2"]
    F --> G["..."]
    G --> H["Transformer Block 12"]
    H --> I["Layer Norm"]
    I --> J["Linear Head\n(768 -> 50257)"]
    J --> K["Softmax\nNext-token probabilities"]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#0f3460,color:#fff
    style C fill:#1a1a2e,stroke:#0f3460,color:#fff
    style D fill:#1a1a2e,stroke:#16213e,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style H fill:#1a1a2e,stroke:#e94560,color:#fff
    style I fill:#1a1a2e,stroke:#16213e,color:#fff
    style J fill:#1a1a2e,stroke:#0f3460,color:#fff
    style K fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### Khối Transformer

Mỗi khối trong 12 khối theo cùng một mẫu. Kiến trúc pre-norm (GPT-2 dùng pre-norm, không phải post-norm như transformer gốc):

1. LayerNorm
2. Self-Attention nhiều head
3. Kết nối residual (cộng lại đầu vào)
4. LayerNorm
5. Mạng Feed-Forward (MLP)
6. Kết nối residual (cộng lại đầu vào)

Các kết nối residual rất quan trọng. Nếu không có chúng, gradient biến mất khi tới khối 1 trong quá trình lan truyền ngược. Có chúng, gradient có thể chảy trực tiếp từ loss đến bất kỳ lớp nào theo đường "skip". Đây là lý do bạn có thể xếp chồng 12, 32, thậm chí 96 khối (GPT-4 được đồn dùng 120).

### Attention: cơ chế cốt lõi

Self-attention cho phép mỗi token nhìn vào mọi token trước đó và quyết định chú ý bao nhiêu vào từng token. Đây là toán học.

Với mỗi vị trí token, tính ba vectơ từ đầu vào:
- **Query (Q)**: "Tôi đang tìm gì?"
- **Key (K)**: "Tôi chứa gì?"
- **Value (V)**: "Tôi mang thông tin gì?"

```
Q = input @ W_q    (768 -> 768)
K = input @ W_k    (768 -> 768)
V = input @ W_v    (768 -> 768)

attention_scores = Q @ K^T / sqrt(d_k)
attention_scores = mask(attention_scores)   # causal mask: -inf for future positions
attention_weights = softmax(attention_scores)
output = attention_weights @ V
```

Mặt nạ nhân quả là thứ khiến GPT tự hồi quy. Vị trí 5 có thể chú ý tới các vị trí 0-5 nhưng không tới 6, 7, 8, v.v. Điều này ngăn mô hình "gian lận" bằng cách nhìn vào token tương lai trong lúc huấn luyện.

**Attention nhiều head** chia không gian 768 chiều thành 12 head, mỗi head 64 chiều. Mỗi head học một mẫu chú ý khác nhau. Một head có thể theo dõi quan hệ cú pháp (hòa hợp chủ ngữ-động từ). Một head khác có thể theo dõi tương đồng ngữ nghĩa (từ đồng nghĩa). Một head khác nữa có thể theo dõi độ gần vị trí (các từ gần nhau). Đầu ra của cả 12 head được nối lại và chiếu trở về 768 chiều.

```mermaid
graph LR
    subgraph MultiHead["Multi-Head Attention (12 heads)"]
        direction TB
        I["Input (768)"] --> S1["Split into 12 heads"]
        S1 --> H1["Head 1\n(64 dims)"]
        S1 --> H2["Head 2\n(64 dims)"]
        S1 --> H3["..."]
        S1 --> H12["Head 12\n(64 dims)"]
        H1 --> C["Concat (768)"]
        H2 --> C
        H3 --> C
        H12 --> C
        C --> O["Output Projection\n(768 -> 768)"]
    end

    subgraph SingleHead["Each Head Computes"]
        direction TB
        Q["Q = X @ W_q"] --> A["scores = Q @ K^T / 8"]
        K["K = X @ W_k"] --> A
        A --> M["Apply causal mask"]
        M --> SM["Softmax"]
        SM --> MUL["weights @ V"]
        V["V = X @ W_v"] --> MUL
    end

    style I fill:#1a1a2e,stroke:#e94560,color:#fff
    style O fill:#1a1a2e,stroke:#e94560,color:#fff
    style Q fill:#1a1a2e,stroke:#0f3460,color:#fff
    style K fill:#1a1a2e,stroke:#0f3460,color:#fff
    style V fill:#1a1a2e,stroke:#0f3460,color:#fff
```

Phép chia cho $\sqrt{d_k}$ -- $\sqrt{64} = 8$ -- là phép tỉ lệ. Không có nó, tích vô hướng tăng lớn với vectơ chiều cao, đẩy softmax vào vùng gradient gần như bằng không. Đây là một trong những insight chính trong bài báo gốc "Attention Is All You Need".

### KV Cache: vì sao suy luận nhanh

Trong khi huấn luyện, bạn xử lý toàn bộ chuỗi cùng lúc. Trong khi suy luận, bạn sinh từng token một. Không có tối ưu hóa, sinh token $N $ đòi hỏi tính lại attention cho tất cả $ N-1 $ token trước đó. Đó là $ O(N^2)$ cho mỗi token sinh ra, hoặc $ O(N^3)$ tổng cộng cho một chuỗi độ dài $ N$.

KV Cache giải quyết điều này. Sau khi tính K và V cho mỗi token, lưu chúng lại. Khi sinh token $N+1 $, bạn chỉ cần tính Q cho token mới và tra K, V đã lưu từ tất cả token trước đó. Điều này giảm chi phí mỗi token từ $ O(N)$ xuống $ O(1)$ cho phần tính K và V. Tính điểm attention vẫn là $ O(N)$ vì bạn chú ý tới tất cả vị trí trước đó, nhưng bạn tránh được các phép nhân ma trận dư thừa trên đầu vào.

Với GPT-2 12 lớp và 12 head, KV cache lưu 2 (K + V) x 12 lớp x 12 head x 64 chiều = 18.432 giá trị mỗi token. Với chuỗi 1024 token, tức khoảng 75MB ở FP32. Với Llama 3 405B 128 lớp, KV cache cho một chuỗi có thể vượt 10GB. Đây là lý do suy luận ngữ cảnh dài bị giới hạn bởi bộ nhớ.

### Prefill so với Decode: hai pha suy luận

Khi bạn gửi một prompt cho LLM, suy luận diễn ra qua hai pha riêng biệt.

**Prefill** xử lý toàn bộ prompt của bạn song song. Tất cả token đều đã biết, nên mô hình có thể tính attention cho mọi vị trí đồng thời. Pha này bị giới hạn bởi tính toán -- GPU thực hiện các phép nhân ma trận ở thông lượng tối đa. Với prompt 1000 token trên A100, prefill mất khoảng 20-50ms.

**Decode** sinh từng token một. Mỗi token mới phụ thuộc vào tất cả token trước. Pha này bị giới hạn bởi bộ nhớ -- nút cổ chai là đọc trọng số mô hình và KV cache từ bộ nhớ GPU, không phải phép toán ma trận. Các lõi tính toán của GPU hầu như nhàn rỗi chờ đọc bộ nhớ. Với GPT-2, mỗi bước decode mất khoảng cùng thời gian bất kể các phép nhân ma trận cần bao nhiêu FLOP, vì băng thông bộ nhớ là giới hạn.

Sự khác biệt này quan trọng với hệ thống production. Thông lượng prefill tỷ lệ với năng lực tính toán GPU (nhiều FLOPS hơn = prefill nhanh hơn). Thông lượng decode tỷ lệ với băng thông bộ nhớ (bộ nhớ nhanh hơn = decode nhanh hơn). Đó là lý do NVIDIA H100 tập trung vào cải thiện băng thông bộ nhớ so với A100 -- nó trực tiếp tăng tốc sinh token.

```mermaid
graph LR
    subgraph Prefill["Phase 1: Prefill"]
        direction TB
        P1["Full prompt\n(all tokens known)"]
        P2["Parallel computation\n(compute-bound)"]
        P3["Builds KV Cache"]
        P1 --> P2 --> P3
    end

    subgraph Decode["Phase 2: Decode"]
        direction TB
        D1["Generate token N"]
        D2["Read KV Cache\n(memory-bound)"]
        D3["Append to KV Cache"]
        D4["Generate token N+1"]
        D1 --> D2 --> D3 --> D4
        D4 -.->|repeat| D1
    end

    Prefill --> Decode

    style P1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P3 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style D1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D4 fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Vòng huấn luyện

Huấn luyện LLM là dự đoán token kế tiếp. Cho token [0, 1, 2, ..., N-1], dự đoán token [1, 2, 3, ..., N]. Hàm loss là cross-entropy giữa phân phối xác suất mô hình dự đoán và token kế tiếp thực tế.

Một bước huấn luyện:

1. **Lan truyền xuôi**: Chạy batch qua cả 12 khối. Lấy logits (điểm trước softmax) cho từng vị trí.
2. **Tính loss**: Cross-entropy giữa logits và token mục tiêu (đầu vào dịch đi một vị trí).
3. **Lan truyền ngược**: Tính gradient cho toàn bộ 124M tham số bằng backpropagation.
4. **Bước optimizer**: Cập nhật trọng số. GPT-2 dùng Adam với warmup learning rate và cosine decay.

Lịch learning rate quan trọng hơn bạn có thể nghĩ. GPT-2 làm ấm từ 0 lên learning rate đỉnh trong 2.000 bước đầu, sau đó giảm theo đường cong cosine. Bắt đầu với learning rate cao khiến mô hình phân kỳ. Giữ learning rate cao cố định gây dao động trong huấn luyện về sau. Mẫu warmup-then-decay được mọi LLM lớn sử dụng.

### GPT-2 Small: các con số

| Thành phần | Kích thước | Tham số |
|-----------|-------|------------|
| Embedding token | (50257, 768) | 38,597,376 |
| Embedding vị trí | (1024, 768) | 786,432 |
| Attention mỗi khối ($W_q, W_k, W_v, W_{\text{out}}$) | 4 x (768, 768) | 2,359,296 |
| FFN mỗi khối (lên + xuống) | (768, 3072) + (3072, 768) | 4,718,592 |
| LayerNorm mỗi khối (2x) | 2 x 768 x 2 | 3,072 |
| LayerNorm cuối cùng | 768 x 2 | 1,536 |
| **Tổng mỗi khối** | | **7,080,960** |
| **Tổng (12 khối)** | | **85,054,464 + 39,383,808 = 124,438,272** |

Phép chiếu đầu ra (đầu logits) chia sẻ trọng số với ma trận embedding token. Đây được gọi là weight tying -- nó giảm số tham số đi 38M và cải thiện hiệu năng vì buộc mô hình dùng cùng một không gian biểu diễn cho đầu vào và đầu ra.

## Tự xây dựng

![Sơ đồ minh họa](assets/iso-mini-gpt.png)

### Bước 1: Lớp Embedding

Embedding token ánh xạ mỗi token trong 50.257 token có thể thành vectơ 768 chiều. Embedding vị trí thêm thông tin về nơi token nằm trong chuỗi. Hai phần được cộng lại.

```python
import numpy as np

class Embedding:
    def __init__(self, vocab_size, embed_dim, max_seq_len):
        self.token_embed = np.random.randn(vocab_size, embed_dim) * 0.02
        self.pos_embed = np.random.randn(max_seq_len, embed_dim) * 0.02

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        tok_emb = self.token_embed[token_ids]
        pos_emb = self.pos_embed[:seq_len]
        return tok_emb + pos_emb
```

Độ lệch chuẩn 0.02 cho khởi tạo đến từ bài báo GPT-2. Quá lớn thì các lượt lan truyền xuôi ban đầu tạo giá trị cực đoan làm mất ổn định huấn luyện. Quá nhỏ thì đầu ra ban đầu gần như giống hệt nhau cho mọi đầu vào, khiến tín hiệu gradient ban đầu vô dụng.

### Bước 2: Self-Attention với mặt nạ nhân quả

Attention một head trước. Mặt nạ nhân quả đặt các vị trí tương lai thành âm vô cực trước softmax, đảm bảo mỗi vị trí chỉ có thể chú ý tới chính nó và các vị trí trước đó.

```python
def attention(Q, K, V, mask=None):
    d_k = Q.shape[-1]
    scores = Q @ K.transpose(0, -1, -2 if Q.ndim == 4 else 1) / np.sqrt(d_k)
    if mask is not None:
        scores = scores + mask
    weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
    weights = weights / weights.sum(axis=-1, keepdims=True)
    return weights @ V
```

Cách cài đặt softmax trừ giá trị lớn nhất trước khi lấy số mũ. Nếu không, exp(số_lớn) tràn thành vô cực. Đây là mẹo ổn định số học không làm thay đổi đầu ra vì $\mathop{\mathrm{softmax}}(x - c) = \mathop{\mathrm{softmax}}(x)$ với mọi hằng số $ c$.

### Bước 3: Multi-Head Attention

Chia đầu vào 768 chiều thành 12 head mỗi head 64 chiều. Mỗi head tính attention độc lập. Nối các kết quả lại và chiếu trở về 768 chiều.

```python
class MultiHeadAttention:
    def __init__(self, embed_dim, num_heads):
        self.num_heads = num_heads
        self.head_dim = embed_dim // num_heads
        self.W_q = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_k = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_v = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_out = np.random.randn(embed_dim, embed_dim) * 0.02

    def forward(self, x, mask=None):
        batch, seq_len, d = x.shape
        Q = (x @ self.W_q).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        K = (x @ self.W_k).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        V = (x @ self.W_v).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)

        scores = Q @ K.transpose(0, 1, 3, 2) / np.sqrt(self.head_dim)
        if mask is not None:
            scores = scores + mask
        weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
        weights = weights / weights.sum(axis=-1, keepdims=True)
        attn_out = weights @ V

        attn_out = attn_out.transpose(0, 2, 1, 3).reshape(batch, seq_len, d)
        return attn_out @ self.W_out
```

Phép biến đổi reshape-transpose-reshape là phần khó hiểu nhất của multi-head attention. Đây là điều xảy ra: tensor (batch, seq_len, 768) thành (batch, seq_len, 12, 64), rồi thành (batch, 12, seq_len, 64). Giờ mỗi head trong 12 head có ma trận (seq_len, 64) riêng để chạy attention. Sau attention, chúng ta đảo ngược quá trình: (batch, 12, seq_len, 64) thành (batch, seq_len, 12, 64) rồi thành (batch, seq_len, 768).

### Bước 4: Khối Transformer

Một khối transformer hoàn chỉnh: LayerNorm, multi-head attention với residual, LayerNorm, feedforward với residual.

```python
class LayerNorm:
    def __init__(self, dim, eps=1e-5):
        self.gamma = np.ones(dim)
        self.beta = np.zeros(dim)
        self.eps = eps

    def forward(self, x):
        mean = x.mean(axis=-1, keepdims=True)
        var = x.var(axis=-1, keepdims=True)
        return self.gamma * (x - mean) / np.sqrt(var + self.eps) + self.beta


class FeedForward:
    def __init__(self, embed_dim, ff_dim):
        self.W1 = np.random.randn(embed_dim, ff_dim) * 0.02
        self.b1 = np.zeros(ff_dim)
        self.W2 = np.random.randn(ff_dim, embed_dim) * 0.02
        self.b2 = np.zeros(embed_dim)

    def forward(self, x):
        h = x @ self.W1 + self.b1
        h = np.maximum(0, h)  # GELU approximation: ReLU for simplicity
        return h @ self.W2 + self.b2


class TransformerBlock:
    def __init__(self, embed_dim, num_heads, ff_dim):
        self.ln1 = LayerNorm(embed_dim)
        self.attn = MultiHeadAttention(embed_dim, num_heads)
        self.ln2 = LayerNorm(embed_dim)
        self.ffn = FeedForward(embed_dim, ff_dim)

    def forward(self, x, mask=None):
        x = x + self.attn.forward(self.ln1.forward(x), mask)
        x = x + self.ffn.forward(self.ln2.forward(x))
        return x
```

Mạng feedforward mở rộng đầu vào 768 chiều lên 3.072 chiều (4x), áp dụng phi tuyến, rồi chiếu trở về 768. Mẫu mở rộng-thu gọn này cho mô hình một biểu diễn nội bộ "rộng hơn" để làm việc tại mỗi vị trí. GPT-2 dùng activation GELU, nhưng ở đây chúng ta dùng ReLU cho đơn giản -- khác biệt nhỏ khi hiểu kiến trúc.

### Bước 5: Mô hình GPT đầy đủ

Xếp chồng 12 khối transformer. Thêm lớp embedding ở đầu và phép chiếu đầu ra ở cuối.

```python
class MiniGPT:
    def __init__(self, vocab_size=50257, embed_dim=768, num_heads=12,
                 num_layers=12, max_seq_len=1024, ff_dim=3072):
        self.embedding = Embedding(vocab_size, embed_dim, max_seq_len)
        self.blocks = [
            TransformerBlock(embed_dim, num_heads, ff_dim)
            for _ in range(num_layers)
        ]
        self.ln_f = LayerNorm(embed_dim)
        self.vocab_size = vocab_size
        self.embed_dim = embed_dim

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        mask = np.triu(np.full((seq_len, seq_len), -1e9), k=1)

        x = self.embedding.forward(token_ids)
        for block in self.blocks:
            x = block.forward(x, mask)
        x = self.ln_f.forward(x)

        logits = x @ self.embedding.token_embed.T
        return logits

    def count_parameters(self):
        total = 0
        total += self.embedding.token_embed.size
        total += self.embedding.pos_embed.size
        for block in self.blocks:
            total += block.attn.W_q.size + block.attn.W_k.size
            total += block.attn.W_v.size + block.attn.W_out.size
            total += block.ffn.W1.size + block.ffn.b1.size
            total += block.ffn.W2.size + block.ffn.b2.size
            total += block.ln1.gamma.size + block.ln1.beta.size
            total += block.ln2.gamma.size + block.ln2.beta.size
        total += self.ln_f.gamma.size + self.ln_f.beta.size
        return total
```

Lưu ý weight tying: `logits = x @ self.embedding.token_embed.T`. Phép chiếu đầu ra dùng lại ma trận embedding token (chuyển vị). Đây không chỉ là mẹo tiết kiệm tham số. Nó có nghĩa là mô hình dùng cùng một không gian vectơ để hiểu token (embedding) và dự đoán chúng (đầu ra).

### Bước 6: Vòng lặp huấn luyện

Với một lần huấn luyện thực tế trên 124M tham số, bạn sẽ cần GPU và PyTorch. Vòng lặp huấn luyện này minh họa cơ chế trên một mô hình nhỏ chạy trong numpy thuần. Chúng ta dùng một mô hình tí hon (4 lớp, 4 head, 128 chiều) để có thể chạy được.

```python
def cross_entropy_loss(logits, targets):
    batch, seq_len, vocab_size = logits.shape
    logits_flat = logits.reshape(-1, vocab_size)
    targets_flat = targets.reshape(-1)

    max_logits = logits_flat.max(axis=-1, keepdims=True)
    log_softmax = logits_flat - max_logits - np.log(
        np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
    )

    loss = -log_softmax[np.arange(len(targets_flat)), targets_flat].mean()
    return loss


def train_mini_gpt(text, vocab_size=256, embed_dim=128, num_heads=4,
                   num_layers=4, seq_len=64, num_steps=200, lr=3e-4):
    tokens = np.array(list(text.encode("utf-8")[:2048]))
    model = MiniGPT(
        vocab_size=vocab_size, embed_dim=embed_dim, num_heads=num_heads,
        num_layers=num_layers, max_seq_len=seq_len, ff_dim=embed_dim * 4
    )

    print(f"Model parameters: {model.count_parameters():,}")
    print(f"Training tokens: {len(tokens):,}")
    print(f"Config: {num_layers} layers, {num_heads} heads, {embed_dim} dims")
    print()

    for step in range(num_steps):
        start_idx = np.random.randint(0, max(1, len(tokens) - seq_len - 1))
        batch_tokens = tokens[start_idx:start_idx + seq_len + 1]

        input_ids = batch_tokens[:-1].reshape(1, -1)
        target_ids = batch_tokens[1:].reshape(1, -1)

        logits = model.forward(input_ids)
        loss = cross_entropy_loss(logits, target_ids)

        if step % 20 == 0:
            print(f"Step {step:4d} | Loss: {loss:.4f}")

    return model
```

Loss bắt đầu gần ln(vocab_size) -- với từ vựng byte-level 256 token, đó là ln(256) = 5.55. Một mô hình ngẫu nhiên gán xác suất bằng nhau cho mọi token. Khi huấn luyện tiến triển, loss giảm vì mô hình học cách dự đoán các mẫu phổ biến: "th" sau "t", dấu cách sau dấu chấm, v.v.

Trong production, bạn sẽ dùng optimizer Adam với gradient accumulation, warmup learning rate và gradient clipping. Vòng lặp forward-loss-backward-update là giống hệt. Optimizer tinh vi hơn.

### Bước 7: Sinh văn bản

Sinh dùng mô hình đã huấn luyện để dự đoán từng token một. Mỗi dự đoán được lấy mẫu từ phân phối đầu ra (hoặc lấy tham lam theo argmax).

```python
def generate(model, prompt_tokens, max_new_tokens=100, temperature=0.8):
    tokens = list(prompt_tokens)
    seq_len = model.embedding.pos_embed.shape[0]

    for _ in range(max_new_tokens):
        context = np.array(tokens[-seq_len:]).reshape(1, -1)
        logits = model.forward(context)
        next_logits = logits[0, -1, :]

        next_logits = next_logits / temperature
        probs = np.exp(next_logits - next_logits.max())
        probs = probs / probs.sum()

        next_token = np.random.choice(len(probs), p=probs)
        tokens.append(next_token)

    return tokens
```

Temperature kiểm soát độ ngẫu nhiên. Temperature 1.0 dùng phân phối thô. Temperature 0.5 làm sắc nét phân phối (xác định hơn -- mô hình chọn lựa chọn hàng đầu của nó thường xuyên hơn). Temperature 1.5 làm phẳng (ngẫu nhiên hơn -- token xác suất thấp có cơ hội lớn hơn). Temperature 0.0 là giải mã tham lam (luôn chọn token xác suất cao nhất).

Cửa sổ `tokens[-seq_len:]` là cần thiết vì mô hình có độ dài ngữ cảnh tối đa (1024 với GPT-2). Khi vượt quá, bạn phải bỏ các token cũ nhất. Đây là "cửa sổ ngữ cảnh" mà mọi người nhắc đến.

![Sơ đồ minh họa](assets/sampling-decoder.png)

## Sử dụng

### Demo huấn luyện và sinh đầy đủ

```python
corpus = """The transformer architecture has revolutionized natural language processing.
Attention mechanisms allow the model to focus on relevant parts of the input.
Self-attention computes relationships between all pairs of positions in a sequence.
Multi-head attention splits the representation into multiple subspaces.
Each attention head can learn different types of relationships.
The feedforward network provides nonlinear transformations at each position.
Residual connections enable gradient flow through deep networks.
Layer normalization stabilizes training by normalizing activations.
Position embeddings give the model information about token ordering.
The causal mask ensures autoregressive generation during training.
Pre-training on large text corpora teaches the model general language understanding.
Fine-tuning adapts the pre-trained model to specific downstream tasks."""

model = train_mini_gpt(corpus, num_steps=200)

prompt = list("The transformer".encode("utf-8"))
output_tokens = generate(model, prompt, max_new_tokens=100, temperature=0.8)
generated_text = bytes(output_tokens).decode("utf-8", errors="replace")
print(f"\nGenerated: {generated_text}")
```

Trên một kho văn bản nhỏ với mô hình nhỏ, văn bản sinh ra sẽ mạch lạc ở mức tốt nhất là nửa vời. Nó sẽ học một số mẫu ở mức byte từ văn bản huấn luyện nhưng không thể khái quát hóa như GPT-2 với 40GB dữ liệu huấn luyện và kiến trúc đầy đủ 124M tham số. Điểm mấu chốt không nằm ở chất lượng đầu ra. Điểm mấu chốt là bạn có thể lần theo từng bước: tra embedding, tính attention, biến đổi feedforward, chiếu logit, softmax và lấy mẫu. Mọi phép toán đều hiển thị.

## Đóng gói

Bài học này tạo ra `outputs/prompt-gpt-architecture-analyzer.md` -- một prompt phân tích các lựa chọn kiến trúc trong bất kỳ mô hình kiểu GPT nào. Đưa cho nó một model card hoặc báo cáo kỹ thuật và nó phân tích phân bổ tham số, thiết kế attention và các quyết định mở rộng quy mô.

## Bài tập

1. Sửa mô hình để dùng 24 lớp và 16 head thay vì 12/12. Đếm số tham số. So sánh nhân đôi độ sâu với nhân đôi độ rộng (chiều embedding) thế nào?

2. Triển khai hàm activation GELU $(\mathop{\mathrm{GELU}}(x) = x \cdot 0.5 \cdot (1 + \mathop{\mathrm{erf}}(x / \sqrt{2})))$ và thay ReLU trong mạng feedforward. Chạy huấn luyện 500 bước với mỗi activation và so sánh loss cuối cùng.

3. Thêm KV cache vào hàm sinh. Lưu tensor K và V cho mỗi lớp sau lần lan truyền xuôi đầu tiên, và dùng lại cho các token tiếp theo. Đo tốc độ: sinh 200 token có và không có cache rồi so sánh thời gian thực.

4. Triển khai lấy mẫu top-k (chỉ xem xét k token có xác suất cao nhất) và lấy mẫu top-p (nucleus sampling: xem xét tập token nhỏ nhất có xác suất tích lũy vượt p). So sánh chất lượng đầu ra ở temperature 0.8 với top-k=50 so với top-p=0.95.

5. Xây dựng bộ vẽ đường cong loss huấn luyện. Huấn luyện mô hình 1000 bước và vẽ loss theo bước. Xác định ba giai đoạn: giảm nhanh ban đầu (học byte phổ biến), giai đoạn giữa chậm hơn (học mẫu byte), và plateau (quá khớp trên kho văn bản nhỏ). Hình dạng đường cong này giống nhau dù bạn huấn luyện mô hình 128 chiều hay GPT-4.

## Thuật ngữ chính

| Thuật ngữ | Mọi người nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Tự hồi quy | "Nó sinh một từ mỗi lần" | Mỗi token đầu ra được điều kiện hóa bởi tất cả token trước đó -- mô hình dự đoán P(token_n \| token_0, ..., token_{n-1}) |
| Mặt nạ nhân quả | "Nó không thể thấy tương lai" | Một ma trận tam giác trên chứa giá trị -infinity ngăn chú ý tới vị trí tương lai trong huấn luyện |
| Multi-head attention | "Nhiều mẫu chú ý" | Chia Q, K, V thành các head song song (ví dụ 12 head 64 chiều mỗi head cho GPT-2) để mỗi head học các loại quan hệ khác nhau |
| KV Cache | "Lưu cache để nhanh hơn" | Lưu tensor Key và Value đã tính từ các token trước để tránh tính toán dư thừa trong sinh tự hồi quy |
| Prefill | "Xử lý prompt" | Pha suy luận đầu tiên xử lý tất cả token prompt song song -- bị giới hạn bởi FLOPS tính toán của GPU |
| Decode | "Sinh token" | Pha suy luận thứ hai sinh từng token một -- bị giới hạn bởi băng thông bộ nhớ GPU |
| Weight tying | "Chia sẻ embedding" | Dùng cùng ma trận cho embedding token đầu vào và đầu chiếu đầu ra -- tiết kiệm 38M tham số trong GPT-2 |
| Kết nối residual | "Kết nối tắt" | Cộng trực tiếp đầu vào vào đầu ra của một lớp con (x + sublayer(x)) -- cho phép gradient chảy trong mạng sâu |
| Layer normalization | "Chuẩn hóa activation" | Chuẩn hóa trên chiều đặc trưng về trung bình 0 và phương sai 1, với tham số scale và bias học được |
| Loss cross-entropy | "Dự đoán sai đến mức nào" | $-\log(\text{probability assigned to the correct next token})$, lấy trung bình trên tất cả vị trí -- mục tiêu huấn luyện LLM tiêu chuẩn |

## Đọc thêm

- [Radford et al., 2019 -- "Language Models are Unsupervised Multitask Learners" (GPT-2)](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) -- bài báo GPT-2 giới thiệu họ tham số từ 124M đến 1.5B
- [Vaswani et al., 2017 -- "Attention Is All You Need"](https://arxiv.org/abs/1706.03762) -- bài báo transformer gốc với scaled dot-product attention và multi-head attention
- [Báo cáo kỹ thuật Llama 3](https://arxiv.org/abs/2407.21783) -- cách Meta mở rộng kiến trúc GPT lên 405B tham số với 16K GPU
- [Pope et al., 2022 -- "Efficiently Scaling Transformer Inference"](https://arxiv.org/abs/2211.05102) -- bài báo chính thức hóa prefill so với decode và phân tích KV cache

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/data-pipelines) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/scaling-distributed)
