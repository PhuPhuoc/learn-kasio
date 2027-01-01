---
schema: 1
id: multi-head-attention
legacyId: phase-07-transformers-deep-dive/03-multi-head-attention
title: Attention nhiều đầu — Multi-Head Attention
order: 3
numLabel: "03"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 07, bài 02 (Self-Attention)
summary: Thay một ma trận attention bằng nhiều đầu giúp mô hình phân bổ trọng số
  riêng cho nhiều kiểu quan hệ. Giữ nguyên chiều tổng bằng cách giảm chiều mỗi
  đầu, rồi nối kết quả.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/03-multi-head-attention/docs/en.md
---

## Vấn đề

Một đầu self-attention tạo một ma trận *(chú thích: bảng số xếp theo hàng và cột)* trọng số. Khi cùng một chuỗi có quan hệ chủ–vị, đồng tham chiếu, liên kết xa và cụm cú pháp, một phân phối theo hàng phải phục vụ tất cả những nhu cầu đó. Nhiều đầu cho phép các phân phối dùng phép chiếu khác nhau.

Cách của Vaswani và cộng sự năm 2017 là chạy nhiều attention song song rồi nối đầu ra. Mỗi đầu thường có chiều $d_{\rm model}/n_{\rm heads}$. Với $ d_{\rm model}$ không đổi và MHA chuẩn, tổng kích thước các phép chiếu Q/K/V/O giữ nguyên khi đổi số đầu hợp lệ, còn số ma trận attention và cách kernel sử dụng bộ nhớ có thể thay đổi. Các biến thể hiện đại khác nhau ở số đầu và cách chia sẻ K/V: GQA, MQA và MLA.

## Khái niệm

```mermaid
flowchart TD
    X["Đầu vào N × d_model"] --> P["Chiếu Q, K và V"]
    P --> S["Tách tensor theo số đầu"]
    S --> A["Attention đầu 1"]
    S --> B["Attention các đầu còn lại"]
    A & B --> C["Nối theo chiều đặc trưng"]
    C --> O["Chiếu đầu ra bằng W_o"]
```

**Tách đầu.** Chiếu `X` từ `(N, d_model)` thành Q, K và V cùng kích thước. Reshape sang `(N, n_heads, d_head)`, với `d_head = d_model / n_heads`, rồi chuyển trục thành `(n_heads, N, d_head)`.

**Tính đồng thời.** Mỗi đầu chạy scaled dot-product attention trong không gian riêng và tạo đầu ra `(N, d_head)`. Các ma trận điểm được tính riêng trong phép nhân ma trận theo lô. Lúc này thông tin chưa được trộn giữa các đầu.

**Nối và chiếu.** Nối thành `(N, d_model)`, rồi nhân với `W_o` kích thước `(d_model, d_model)`. Phép chiếu đầu ra kết hợp đặc trưng từ các đầu.

**Vì sao hữu ích.** Một số đầu có thể chuyên biệt theo vị trí, theo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* trước, theo thực thể hoặc theo thao tác sao chép. Nghiên cứu thăm dò 2019–2024 cũng quan sát induction heads, có thể tìm một mẫu đã xuất hiện rồi lấy token từng đứng sau mẫu. Các đầu không nhất thiết đều chuyên biệt rõ hoặc hữu ích như nhau.

| Biến thể | Đầu Q | Cách lưu hoặc tạo K/V | Ví dụ từ bài |
| --- | ---: | --- | --- |
| MHA | $H $ | $ H$ đầu | GPT-2, BERT, T5 |
| MQA | $H$ | Một đầu dùng chung | PaLM, Falcon |
| GQA | $H $ | $ G$ đầu, mỗi đầu phục vụ một nhóm Q | Llama 2 70B, Llama 3, Qwen 2, nhiều bản Mistral |
| MLA | $H$ | Latent hạng thấp rồi chiếu khi cần | DeepSeek-V2, V3 |

So với MHA ở cùng cấu hình còn lại, GQA giảm kích thước KV cache theo tỉ lệ $H/G$. Chất lượng phụ thuộc quá trình học và số nhóm. MLA nén biểu diễn K/V thành latent và đổi chi phí tính toán để tiết kiệm bộ nhớ. Các kernel có thể tận dụng đại số để giảm phần cần giải nén.

![Bốn ma trận attention riêng gộp về một tensor có chiều bằng d_model sau khi nối và chiếu.](assets/multihead-split.png)

*Bốn ma trận attention riêng gộp về một tensor có chiều bằng d_model sau khi nối và chiếu.*

## Thực hành

### Bước 1. Tách đầu từ lớp attention một đầu

Dùng ý tưởng trong `SelfAttention` bài 02 và bổ sung tách, nối đầu. `code/main.py` minh họa bằng NumPy.

```python
def split_heads(X, n_heads):
    n, d = X.shape
    d_head = d // n_heads
    return X.reshape(n, n_heads, d_head).transpose(1, 0, 2)  # (heads, n, d_head)

def combine_heads(H):
    h, n, d_head = H.shape
    return H.transpose(1, 0, 2).reshape(n, h * d_head)
```

Một reshape và một transpose là đủ. Có thể thực hiện đồng thời trên toàn tensor.

### Bước 2. Tính scaled dot-product attention cho các đầu

```python
def mha_forward(X, W_q, W_k, W_v, W_o, n_heads):
    Q = X @ W_q
    K = X @ W_k
    V = X @ W_v
    Qh = split_heads(Q, n_heads)         # (heads, n, d_head)
    Kh = split_heads(K, n_heads)
    Vh = split_heads(V, n_heads)
    scores = Qh @ Kh.transpose(0, 2, 1) / np.sqrt(Qh.shape[-1])
    weights = softmax(scores, axis=-1)
    out = weights @ Vh                    # (heads, n, d_head)
    concat = combine_heads(out)
    return concat @ W_o, weights
```

Mỗi đầu nhận phần Q, K, V riêng. Phép nhân $Q_hK_h^T$ là phép nhân ma trận theo lô `(heads,N,d_head) × (heads,d_head,N) → (heads,N,N)`. Với chiều tổng cố định, công việc nhân ma trận chính có thể giữ gần như cũ. Dùng nhiều đầu vẫn tạo nhiều điểm và softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* hơn, nên đo chi phí thực. Nếu dùng lại `softmax(x)` ở bài 02, bỏ đối số `axis=-1` khi gọi vì hàm đó đã cố định trục cuối. Khối code gốc bên trên dùng một hàm softmax cho phép truyền tham số `axis`.

### Bước 3. Grouped-Query Attention

```python
def gqa_project(X, W, n_kv_heads, n_heads):
    kv = split_heads(X @ W, n_kv_heads)       # (kv_heads, n, d_head)
    repeat = n_heads // n_kv_heads
    return np.repeat(kv, repeat, axis=0)      # (n_heads, n, d_head)
```

Q giữ `n_heads` đầu. K và V chỉ chiếu thành `n_kv_heads < n_heads` đầu. Code minh họa lặp để khớp kích thước khi tính, còn cache khi suy luận chỉ giữ mỗi đầu KV một lần. Llama 3 70B có 64 đầu Q và 8 đầu KV, cho mức giảm cache khoảng tám lần so với giữ 64 đầu KV.

### Bước 4. Quan sát từng đầu học gì

Chạy MHA trên một câu ngắn với bốn đầu, rồi in ma trận `(N,N)` của mỗi đầu. Khởi tạo ngẫu nhiên cũng tạo mẫu khác nhau vì các phép chiếu khác nhau. Muốn nói một đầu đã học vai trò ngôn ngữ cụ thể, cần mô hình đã học và phép thăm dò tương ứng.

## Áp dụng

Có thể dùng tầng PyTorch như sau.

```python
import torch.nn as nn

mha = nn.MultiheadAttention(embed_dim=512, num_heads=8, batch_first=True)
```

Ví dụ GQA với API scaled dot-product attention:

```python
from torch.nn.functional import scaled_dot_product_attention

# scaled_dot_product_attention auto-dispatches Flash Attention on CUDA.
# For GQA, pass Q of shape (B, n_heads, N, d_head) and K,V of shape
# (B, n_kv_heads, N, d_head). PyTorch handles the repeat.
out = scaled_dot_product_attention(q, k, v, is_causal=True, enable_gqa=True)
```

| Quy mô | $d_{\rm model}$ | Số đầu | $ d_{\rm head}$ |
| --- | ---: | ---: | ---: |
| Nhỏ, khoảng 125M | 768 | 12 | 64 |
| Cơ sở, khoảng 350M | 1.024 | 16 | 64 |
| Lớn, khoảng 1B | 2.048 | 16 | 128 |
| Cỡ 70B | 8.192 | 64 | 128 |

64 và 128 là chiều đầu phổ biến trong các ví dụ. Chiều quá nhỏ hạn chế biểu diễn của một đầu, chiều quá lớn làm giảm số đầu trong cùng ngân sách chiều. Bản gốc đối chiếu mốc dưới 32 và trên 256 để minh họa đánh đổi, không phải giới hạn cố định.

## Đầu ra của bài

Lưu ở `outputs/skill-mha-configurator.md` để chọn số đầu Q, số đầu KV và chiến lược chiếu theo chi phí suy luận.

```markdown
---
name: mha-configurator
description: Chọn số đầu Q, đầu KV và phép chiếu MHA, MQA, GQA hoặc MLA cho một Transformer.
version: 1.0.0
phase: 7
lesson: 3
tags: [transformers, attention, mha, gqa]
---

Với ngân sách tham số, `d_model`, độ dài ngữ cảnh, RAM thiết bị và ưu tiên học hay suy luận, hãy trả về:
1. Biến thể. Chọn MHA, GQA, MQA hoặc MLA. Nêu một câu về ràng buộc KV cache.
2. Kích thước đầu. Ghi `n_heads`, `n_kv_heads`, `d_head`. Với cấu hình chuẩn, các giá trị thỏa `d_model = n_heads * d_head` và `n_heads % n_kv_heads == 0` khi ghép nhóm.
3. KV cache. Tính byte/token/tầng fp16, rồi tổng với ngữ cảnh đích và một batch.
4. Khởi tạo. Scale Xavier/Kaiming của Q/K/V/O và có dùng hệ số bias hay không.
5. Kiểm chứng. Tạo một tác vụ giả lập như `A B A ? → B` để xem mô hình hai tầng học tới ít nhất 95% không.
Mẫu lấy chiều đầu 32 làm mốc sàng lọc. Nếu đề xuất MHA hơn 16 đầu ở trên 32K, tính chi phí cache và so GQA hoặc MLA. Với MLA dưới 1B tham số, nêu mục tiêu benchmark và lý do cần độ phức tạp này.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/03-multi-head-attention/outputs/skill-mha-configurator.md)

## Bài tập

1. **Dễ.** Đổi `n_heads` từ 1 tới 16 trong `code/main.py`, giữ `d_model=64`. Vẽ loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* của mô hình một tầng trên tác vụ sao chép tổng hợp và xem kết quả cải thiện, bão hòa hoặc giảm.
2. **Vừa.** Triển khai MQA. Đo lượng tham số giảm so với MHA và tính mức giảm KV cache ở suy luận với $N=2048$.
3. **Khó.** Tạo bản MLA nhỏ bằng cách nén K và V về latent hạng `r`, lưu latent rồi chiếu lại khi attention. Tìm `r` cho cache dưới một phần tám MHA và kiểm sai lệch chất lượng. Nếu dùng đơn vị bit, đo chênh lệch cross-entropy theo bit/token, tương đương chênh lệch $\log_2(\mathrm{ppl})$.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Head | Một đầu attention | Một nhóm phép chiếu Q/K/V có ma trận attention riêng. |
| d_head | Chiều của đầu | Kích thước biểu diễn theo đầu, thường 64 hoặc 128 trong ví dụ. |
| Split / combine | Tách và ghép | Reshape và chuyển trục trước, sau attention. |
| W_o | Chiếu đầu ra | Ma trận trộn các đầu đã nối. |
| MQA | Một đầu KV | Tất cả đầu Q chia sẻ cùng phép chiếu K/V. |
| GQA | Đầu KV theo nhóm | Một đầu KV phục vụ một nhóm đầu Q. |
| MLA | Attention latent nhiều đầu | Lưu K/V dưới dạng latent nén. |
| Induction head | Đầu nhận mẫu lặp | Có thể tìm vị trí lặp và lấy tín hiệu đã đứng sau lần xuất hiện trước. |

## Đọc thêm

- [Vaswani et al. (2017). Attention Is All You Need §3.2.2](https://arxiv.org/abs/1706.03762) · Đặc tả attention nhiều đầu gốc.  
- [Shazeer (2019). Fast Transformer Decoding: One Write-Head is All You Need](https://arxiv.org/abs/1911.02150) · Multi-Query Attention để giải mã nhanh.  
- [Ainslie et al. (2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints](https://arxiv.org/abs/2305.13245) · GQA và cách chuyển checkpoint MHA.  
- [DeepSeek-AI (2024). DeepSeek-V2 Technical Report](https://arxiv.org/abs/2405.04434) · Báo cáo DeepSeek-V2 và MLA.  
- [Olsson et al. (2022). In-context Learning and Induction Heads](https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html) · Phân tích induction heads và học trong ngữ cảnh.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/self-attention-from-scratch) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/positional-encoding)
