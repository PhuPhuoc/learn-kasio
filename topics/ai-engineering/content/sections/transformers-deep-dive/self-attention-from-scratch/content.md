---
schema: 1
id: self-attention-from-scratch
legacyId: phase-07-transformers-deep-dive/02-self-attention-from-scratch
title: Tự triển khai self-attention
order: 2
numLabel: "02"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 03 (Deep Learning Core), Phase 05, bài 10 (Attention)
summary: "Mỗi từ đặt một câu hỏi: vị trí nào trong chuỗi có thông tin mình cần?
  Self-attention học cách chấm điểm rồi gom thông tin từ những vị trí ấy."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/02-self-attention-from-scratch/docs/en.md
---

## Mục tiêu học tập

- Tự triển khai scaled dot-product self-attention bằng NumPy, gồm phép chiếu query, key, value và tổng có trọng số softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*.
- Xây tầng multi-head bằng cách tách đầu, tính attention đồng thời rồi ghép đầu ra.
- Đọc quan hệ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* qua ma trận *(chú thích: bảng số xếp theo hàng và cột)* attention và giải thích vì sao chia cho $\sqrt{d_k}$ giảm bão hòa softmax.
- Dùng mặt nạ nhân quả để chuyển từ attention hai chiều sang attention tự hồi quy kiểu decoder.

## Vấn đề

RNN xử lý token nối tiếp. Khi đến token thứ 50, thông tin từ đầu chuỗi đã đi qua hàng chục lần biến đổi trạng thái ẩn cố định. Các cổng LSTM giảm khó khăn ở khoảng cách xa nhưng vẫn lo được một phần.

Bahdanau năm 2014 cho decoder đọc mọi trạng thái encoder rồi chọn vị trí phù hợp cho bước hiện tại. Công trình ấy vẫn dùng RNN. Năm 2017, *Attention Is All You Need* đưa attention thành cơ chế chính để trộn thông tin theo vị trí. Mỗi vị trí có thể tính quan hệ với các vị trí khác cùng lúc, nên đồ thị thích hợp cho tính song song và mở rộng.

## Khái niệm

### Ví dụ tra cứu cơ sở dữ liệu

Xem attention như phép tra cứu mềm.

| Phép tra cứu | Query | Cách chọn | Kết quả |
| --- | --- | --- | --- |
| Cơ sở dữ liệu truyền thống | “Thủ đô nước Pháp” | Khớp chính xác khóa | “Paris” |
| Attention | “Thủ đô nước Pháp” | Chấm độ tương tự với mọi key | Hỗn hợp có trọng số từ các value |

Một token sinh ba vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. **Query (Q)** biểu diễn thông tin nó đang tìm. **Key (K)** mô tả nó chứa thông tin gì để query so khớp. **Value (V)** là dữ liệu đóng góp khi được chọn. Tích vô hướng giữa một query và các key cho điểm độ tương hợp. Mô hình biến điểm thành trọng số rồi lấy tổng value theo trọng số ấy.

### Tính Q, K và V

Mỗi embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* đầu vào qua ba ma trận tham số học được.

| Đại lượng | Công thức hoặc kích thước | Ý nghĩa |
| --- | --- | --- |
| $X $ | $(n,d)$ | $ n $ embedding token, mỗi embedding $ d$ chiều |
| $W_q $, $ W_k $ | $(d,d_k)$ | Hai phép chiếu dùng không gian so khớp cùng kích thước |
| $W_v $ | $(d,d_v)$ | Phép chiếu mang nội dung sẽ gộp |
| $Q $, $ K $ | $ XW_q $, $ XW_k $, dạng $(n,d_k)$ | Query và key cho mỗi token |
| $V $ | $ XW_v $, dạng $(n,d_v)$ | Value cho mỗi token |

Tại vị trí $i $, cùng một vector $ x_i $ đi qua $ W_q $, $ W_k $ và $ W_v $ để lần lượt tạo $ q_i $, $ k_i $ và $ v_i$. Không cần ba bản embedding đầu vào khác nhau.

### Ma trận attention

Các điểm tạo thành ma trận $QK^T $ kích thước $(n,n)$. Hàng $ i $ ghi điểm query của token $ i$ với từng key.

| Query \ Key | $k_1 $ | $ k_2 $ | $ k_3 $ | $ k_4 $ | $ k_5$ |
| --- | ---: | ---: | ---: | ---: | ---: |
| $q_1$ | 2,1 | 0,3 | 0,1 | 0,8 | 0,2 |
| $q_2$ | 0,4 | 1,9 | 0,7 | 0,1 | 0,3 |
| $q_3$ | 0,2 | 0,6 | 2,3 | 0,5 | 0,1 |
| $q_4$ | 0,9 | 0,1 | 0,4 | 1,7 | 0,6 |
| $q_5$ | 0,1 | 0,3 | 0,2 | 0,5 | 2,0 |

Theo dõi từng hàng: query chấm mọi key, softmax cho trọng số và phép gộp value cho vector ngữ cảnh riêng của vị trí đó.

![Hàng q₁ gán khoảng 0,58 trọng số cho k₁ khi áp softmax trực tiếp lên hàng điểm minh họa.](assets/attention-matrix.png)

*Hàng q₁ gán khoảng 0,58 trọng số cho k₁ khi áp softmax trực tiếp lên hàng điểm minh họa.*

### Vì sao cần chia theo căn bậc hai?

Tích vô hướng là tổng $d_k $ hạng tử. Nếu các thành phần độc lập, trung bình 0 và phương sai 1, phương sai của tích vô hướng tăng theo $ d_k $. Với $ d_k=64 $, logits *(chú thích: vector điểm số thô trước khi qua softmax)* có thể cách nhau nhiều đơn vị; softmax tập trung gần hết khối lượng vào một mục, khiến gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* nhỏ. Chia cho $\sqrt{d_k}$ làm thang điểm ổn định hơn.

$$
\text{Điểm đã chia tỉ lệ} = \frac{Q K^T}{\sqrt{d_k}}
$$

### Softmax biến điểm thành trọng số

Softmax áp dụng riêng cho mỗi hàng và cho tổng trọng số bằng 1.

Với hàng mẫu $[2{,}1,0{,}3,0{,}1,0{,}8,0{,}2]$ sau bước tạo điểm, softmax trực tiếp cho khoảng $[0{,}580,0{,}096,0{,}079,0{,}158,0{,}087]$. Vector minh họa trong bản gốc $[0{,}52,0{,}09,0{,}07,0{,}14,0{,}08]$ có tổng 0,90, nên ở đây dùng giá trị tính lại. Nếu hàng đã cho chưa chia $\sqrt{d_k}$, thực hiện phép chia trước softmax trong scaled dot-product attention.

### Tổng có trọng số của value

Mỗi vị trí gộp tất cả vector value theo hàng trọng số của nó.

$$
o_i=\sum_j a_{ij}v_j,\qquad
o_1\approx 0{,}580v_1+0{,}096v_2+0{,}079v_3+0{,}158v_4+0{,}087v_5.
$$

### Pipeline đầy đủ

```mermaid
flowchart TD
    X["Embedding đầu vào X"] --> Q["Chiếu query Q"]
    X --> K["Chiếu key K"]
    X --> V["Chiếu value V"]
    Q & K --> S["Tính điểm có chuẩn hóa"]
    S --> P["Softmax theo hàng"]
    P & V --> O["Tổng value và tạo đầu ra"]
```

Công thức gộp trên một dòng:

$$
\text{Attention}(Q, K, V) = \mathop{\mathrm{softmax}}\left( \frac{Q K^T}{\sqrt{d_k}} \right) V
$$

![Không chia, logit 8 gần như chiếm cả hàng. Sau khi chia cho 8, các vị trí khác vẫn có trọng số đáng kể.](assets/softmax-attention-scaling.png)

*Không chia, logit 8 gần như chiếm cả hàng. Sau khi chia cho 8, các vị trí khác vẫn có trọng số đáng kể.*

## Thực hành

![Số hàng đầu ra theo số query. Chiều đặc trưng đầu ra theo chiều value.](assets/iso-self-attention.png)

*Số hàng đầu ra theo số query. Chiều đặc trưng đầu ra theo chiều value.*

### Bước 1. Tự viết softmax

Trừ số lớn nhất mỗi hàng trước khi lấy hàm mũ để tăng ổn định số. Việc dịch mọi phần tử cùng một lượng giữ nguyên phân phối sau softmax.

```python
import numpy as np

def softmax(x):
    shifted = x - np.max(x, axis=-1, keepdims=True)
    exp_x = np.exp(shifted)
    return exp_x / np.sum(exp_x, axis=-1, keepdims=True)

logits = np.array([2.0, 1.0, 0.1])
print(f"logits:  {logits}")
print(f"softmax: {softmax(logits)}")
print(f"sum:     {softmax(logits).sum():.4f}")
```

### Bước 2. Scaled dot-product attention

Hàm lõi nhận Q, K, V và trả cả đầu ra lẫn ma trận trọng số.

```python
def scaled_dot_product_attention(Q, K, V):
    dk = Q.shape[-1]
    scores = Q @ K.T / np.sqrt(dk)
    weights = softmax(scores)
    output = weights @ V
    return output, weights
```

### Bước 3. Lớp self-attention có phép chiếu học được

Tạo $W_q,W_k,W_v$ với hệ số khởi tạo kiểu Xavier. Khi lớp là một phần của mô hình lớn hơn, các ma trận này được học.

```python
class SelfAttention:
    def __init__(self, d_model, dk, dv, seed=42):
        rng = np.random.default_rng(seed)
        scale = np.sqrt(2.0 / (d_model + dk))
        self.Wq = rng.normal(0, scale, (d_model, dk))
        self.Wk = rng.normal(0, scale, (d_model, dk))
        scale_v = np.sqrt(2.0 / (d_model + dv))
        self.Wv = rng.normal(0, scale_v, (d_model, dv))
        self.dk = dk

    def forward(self, X):
        Q = X @ self.Wq
        K = X @ self.Wk
        V = X @ self.Wv
        output, weights = scaled_dot_product_attention(Q, K, V)
        return output, weights
```

### Bước 4. Chạy trên một câu

Tạo embedding giả cho một câu và quan sát phân phối attention.

```python
sentence = ["The", "cat", "sat", "on", "the", "mat"]
n_tokens = len(sentence)
d_model = 8
dk = 4
dv = 4

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (n_tokens, d_model))

attn = SelfAttention(d_model, dk, dv, seed=42)
output, weights = attn.forward(X)

print("Attention weights (each row: where that token looks):\n")
print(f"{'':>6}", end="")
for token in sentence:
    print(f"{token:>6}", end="")
print()

for i, token in enumerate(sentence):
    print(f"{token:>6}", end="")
    for j in range(n_tokens):
        w = weights[i][j]
        print(f"{w:6.3f}", end="")
    print()
```

### Bước 5. Xem heatmap từ terminal

Hàm trong repo ánh xạ trọng số thành ký tự để kiểm tra nhanh khi chạy trên dòng lệnh.

```python
def ascii_heatmap(weights, tokens, chars=" ░▒▓█"):
    n = len(tokens)
    print(f"\n{'':>6}", end="")
    for t in tokens:
        print(f"{t:>6}", end="")
    print()

    for i in range(n):
        print(f"{tokens[i]:>6}", end="")
        for j in range(n):
            level = int(weights[i][j] * (len(chars) - 1) / weights.max())
            level = min(level, len(chars) - 1)
            print(f"{'  ' + chars[level] + '   '}", end="")
        print()

ascii_heatmap(weights, sentence)
```

## Áp dụng

`nn.MultiheadAttention` của PyTorch kết hợp các phép trên, rồi thêm chia đầu và chiếu đầu ra.

```python
import torch
import torch.nn as nn

d_model = 8
n_heads = 2
seq_len = 6

mha = nn.MultiheadAttention(embed_dim=d_model, num_heads=n_heads, batch_first=True)

X_torch = torch.randn(1, seq_len, d_model)

output, attn_weights = mha(X_torch, X_torch, X_torch)

print(f"Input shape:            {X_torch.shape}")
print(f"Output shape:           {output.shape}")
print(f"Attention weight shape: {attn_weights.shape}")
print(f"\nAttn weights (averaged over heads):")
print(attn_weights[0].detach().numpy().round(3))
```

Mỗi đầu attention dùng phép chiếu riêng, với kích thước thường là $d_k=d_{\rm model}/n_{\rm heads}$. Chạy các đầu song song rồi ghép đầu ra để có thể nắm nhiều loại quan hệ cùng lúc.

## Đầu ra của bài

Mẫu ở `outputs/prompt-attention-explainer.md` giải thích attention bằng phép tra cứu cơ sở dữ liệu.

```markdown
---
name: prompt-attention-explainer
description: Giải thích attention qua ví dụ tra cứu trong cơ sở dữ liệu.
phase: 7
lesson: 2
---

Bạn giải thích transformer attention bằng ví dụ tra cứu cơ sở dữ liệu.

1. Bắt đầu từ cơ sở dữ liệu truyền thống: một query khớp chính xác key và trả về một value.
2. Trình bày attention như tra cứu mềm:
   - Query (Q): thông tin token hiện tại cần.
   - Key (K): đặc trưng mỗi token đưa ra để so khớp.
   - Value (V): nội dung thực mà nó có thể cung cấp.
   - Tính tương tự bằng tích vô hướng giữa query và mọi key.
   - Trả hỗn hợp toàn bộ value theo trọng số thay vì lấy một mục duy nhất.
3. Theo từng bước tính:
   - Chiếu tuyến tính có học: `Q = X @ Wq`, `K = X @ Wk`, `V = X @ Wv`.
   - Điểm thô `Q @ K^T` cho từng cặp query–key.
   - Chia cho `sqrt(dk)` để hạn chế bão hòa softmax.
   - Softmax cho một phân phối mỗi hàng.
   - Lấy tổng value theo trọng số của hàng đó.
4. Dùng câu “The cat sat on the mat”:
   - Chỉ ra các vị trí có thể chú ý tới nhau.
   - Giải thích ví dụ “sat” chấm cao “cat” vì quan hệ chủ–vị.
   - Thể hiện trọng số thành lưới, ưu tiên bảng hoặc heatmap trong Markdown.
5. Nối với bức tranh chung:
   - Self-attention lấy Q, K, V từ cùng chuỗi.
   - Cross-attention lấy Q từ một chuỗi, K/V từ chuỗi còn lại, như dịch.
   - Multi-head có nhiều attention song song học các quan hệ khác nhau.
   - Causal masking chặn key tương lai trong mô hình kiểu GPT.

Luôn cho công thức `Attention(Q,K,V) = softmax(Q @ K^T / sqrt(dk)) @ V`. Dùng ví dụ cụ thể ở cấp token. Khi nhiều chiều làm tích vô hướng tăng độ phân tán, softmax có thể quá tập trung; giải thích vai trò của scaling. Có thể minh họa đầu attention thiên về cú pháp, đồng tham chiếu hoặc vị trí.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/02-self-attention-from-scratch/outputs/prompt-attention-explainer.md)

## Bài tập

1. Thêm tham số mặt nạ tùy chọn cho `scaled_dot_product_attention`. Đặt logits bị che thành âm vô cực trước softmax để thực hiện mặt nạ nhân quả.
2. Tự xây multi-head attention: chia Q, K, V thành `n_heads` phần, chạy attention từng đầu, nối kết quả và áp ma trận chiếu cuối `Wo`.
3. Đưa hai câu cùng độ dài qua cùng một đối tượng SelfAttention. So hai ma trận attention, rồi giải thích đại lượng nào thay đổi, đại lượng nào giữ nguyên.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Query | Vector câu hỏi | Phép chiếu biểu diễn thông tin token cần tìm. |
| Key | Vector nhãn | Phép chiếu mà query dùng để so khớp. |
| Value | Vector nội dung | Phần thông tin được cộng theo trọng số. |
| Scaled dot-product attention | Công thức attention | $\operatorname{softmax}(QK^T/\sqrt{d_k})V$. |
| Self-attention | Tra cứu trong chuỗi | Q, K, V lấy từ cùng đầu vào. |
| Attention weights | Mức tập trung | Phân phối theo vị trí tạo bằng softmax. |
| Multi-head attention | Attention nhiều đầu | Nhiều phép chiếu riêng, chạy song song rồi nối và chiếu đầu ra. |

## Đọc thêm

- [Attention Is All You Need (Vaswani et al., 2017)](https://arxiv.org/abs/1706.03762) · Công trình Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* gốc.  
- [The Illustrated Transformer (Jay Alammar)](https://jalammar.github.io/illustrated-transformer/) · Hướng dẫn trực quan Transformer.  
- [The Annotated Transformer (Harvard NLP)](https://nlp.seas.harvard.edu/annotated-transformer/) · Triển khai PyTorch có chú thích theo dòng.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/why-transformers) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/multi-head-attention)
