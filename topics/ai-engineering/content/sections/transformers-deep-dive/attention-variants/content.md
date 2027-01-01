---
schema: 1
id: attention-variants
legacyId: phase-07-transformers-deep-dive/15-attention-variants
title: Các biến thể cơ chế chú ý — Cửa sổ trượt, Thưa thớt, Vi sai
order: 15
numLabel: "15"
durationMin: 60
type: Xây dựng
language: Python
prereq: Phase 7 · 02 (Self-Attention), Phase 7 · 03 (Multi-Head), Phase 7 · 12
  (KV Cache / Flash Attention)
summary: Cơ chế chú ý đầy đủ là một vòng tròn. Mỗi token nhìn thấy mọi token, và
  bộ nhớ phải trả giá. Ba biến thể bẻ cong hình dạng vòng tròn và lấy lại một
  nửa chi phí.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/15-attention-variants/docs/en.md
---

## Vấn đề

Cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* đầy đủ tốn $O(N^2)$ bộ nhớ và $O(N^2)$ tính toán theo độ dài chuỗi. Với một Llama 3 70B có ngữ cảnh 128K, đó là 16 tỷ mục chú ý mỗi lớp, nhân với 80 lớp. Flash Attention (Bài 12) che giấu bộ nhớ kích hoạt $O(N^2)$ nhưng không thay đổi chi phí số học — mỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* vẫn chú ý đến mọi token khác.

Ba nhóm biến thể thay đổi cấu trúc liên kết của chính ma trận *(chú thích: bảng số xếp theo hàng và cột)* chú ý:

1. **Cơ chế chú ý cửa sổ trượt (Sliding Window Attention — SWA).** Mỗi token chú ý đến một cửa sổ lân cận cố định, thay vì toàn bộ tiền tố. Bộ nhớ và tính toán giảm xuống $O(N \cdot W)$ với $W$ là kích thước cửa sổ. Gemma 2/3, các lớp đầu của Mistral 7B, Phi-3-Long.
2. **Cơ chế chú ý thưa thớt / theo khối.** Chỉ những cặp `(i, j)` được chọn mới được chấm điểm; phần còn lại bị ép trọng số về không. Longformer, BigBird, OpenAI sparse transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*.
3. **Cơ chế chú ý vi sai (Differential Attention).** Tính hai bản đồ chú ý với các phép chiếu Q/K riêng biệt, lấy cái này trừ cái kia. Loại bỏ "điểm nhấn chú ý" (attention sink) bơm trọng số vào vài token đầu tiên. DIFF Transformer của Microsoft (2024).

Các biến thể này cùng tồn tại. Một mô hình tiên tiến năm 2026 thường kết hợp chúng: phần lớn các lớp là SWA-1024, cứ lớp thứ năm là chú ý đầy đủ toàn cục, và một vài đầu vi sai giúp làm sạch truy xuất. Tỉ lệ SWA-to-global 5:1 của Gemma 3 là chuẩn mực sách giáo khoa hiện nay.

## Khái niệm

### Cơ chế chú ý cửa sổ trượt (SWA)

Mỗi truy vấn ở vị trí $i$ chỉ chú ý đến các vị trí trong $[i - W, i]$ (SWA nhân quả) hoặc $[i - W/2, i + W/2]$ (hai chiều). Các token nằm ngoài cửa sổ nhận $-\infty$ trong ma trận điểm số.

```
full causal:           sliding window (W=4):
positions 0-7          positions 0-7, W=4
    0 1 2 3 4 5 6 7        0 1 2 3 4 5 6 7
0 | x                0 |  x
1 | x x              1 |  x x
2 | x x x            2 |  x x x
3 | x x x x          3 |  x x x x
4 | x x x x x        4 |    x x x x
5 | x x x x x x      5 |      x x x x
6 | x x x x x x x    6 |        x x x x
7 | x x x x x x x x  7 |          x x x x
```

Với $N = 8192$ và $W = 1024$, ma trận điểm số có kỳ vọng 1024 × 8192 phần tử khác không — giảm 8×.

**KV cache co lại nhờ SWA.** Mỗi lớp chỉ cần giữ $W$ token K và V cuối cùng. Với cấu hình kiểu Gemma-3 (cửa sổ 1024, ngữ cảnh 128K), KV cache giảm 128×.

**Chi phí chất lượng.** Các transformer chỉ dùng SWA gặp khó khăn với truy xuất tầm xa. Cách khắc phục: xen kẽ các lớp SWA với các lớp chú ý đầy đủ. Gemma 3 dùng tỉ lệ SWA:global 5:1. Mistral 7B dùng một chồng SWA nhân quả nơi thông tin "chảy về phía trước" qua các cửa sổ chồng lấn — mỗi lớp mở rộng trường tiếp nhận hiệu dụng thêm $W$, và sau `L` lớp mô hình có thể chú ý lùi lại `L × W` token.

### Cơ chế chú ý thưa thớt / theo khối

Chọn trước một mẫu thưa thớt kích thước `N × N`. Có ba hình dạng kinh điển:

- **Cục bộ + bước nhảy (OpenAI sparse transformer).** Chú ý đến $W$ token cuối cùng cộng với mọi token cách nhau `stride` ở phía trước. Nắm bắt cả cục bộ lẫn tầm xa với chi phí $O(N \cdot \sqrt{N})$.
- **Longformer / BigBird.** Cửa sổ cục bộ + một tập nhỏ token toàn cục (ví dụ `[CLS]`) chú ý đến mọi người và được mọi người chú ý + các liên kết thưa ngẫu nhiên. Thực nghiệm cho ngữ cảnh gấp 2× ở chất lượng tương đương.
- **Native Sparse Attention (DeepSeek, 2025).** Học xem những khối `(Q, K)` nào quan trọng; bỏ qua các khối bằng không ở mức kernel. Tương thích với FlashAttention.

Chú ý thưa thớt là câu chuyện kỹ thuật kernel. Phần toán thì đơn giản (che ma trận điểm số); lợi ích đến từ việc không bao giờ nạp các mục bằng không vào SRAM. FlashAttention-3 và API FlexAttention năm 2026 đưa các mẫu thưa tùy chỉnh lên hàng đẳng cấp trong PyTorch.

### Cơ chế chú ý vi sai (DIFF Transformer, 2024)

Cơ chế chú ý thông thường có vấn đề "điểm nhấn chú ý": softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* buộc mọi hàng có tổng bằng 1, nên những token không muốn chú ý đến điều gì cụ thể sẽ dồn trọng số vào token đầu tiên (hoặc vài token đầu). Điều này đánh cắp năng lực lẽ ra nên dành cho nội dung thực sự.

Cơ chế chú ý vi sai khắc phục bằng cách tính **hai** bản đồ chú ý và trừ nhau:

```math
\begin{aligned}
A_1 &= \mathop{\mathrm{softmax}}(Q_1 K_1^T / \sqrt{d}) \\
A_2 &= \mathop{\mathrm{softmax}}(Q_2 K_2^T / \sqrt{d}) \\
\text{DiffAttn} &= (A_1 - \lambda \cdot A_2) V
\end{aligned}
```

trong đó $\lambda$ là một đại lượng vô hướng học được (thường 0.5–0.8). A1 nắm bắt trọng số nội dung thực sự; A2 nắm bắt điểm nhấn. Phép trừ triệt tiêu điểm nhấn, phân bổ lại trọng số cho các token liên quan.

Kết quả báo cáo (Microsoft 2024): perplexity thấp hơn 5–10%, ngữ cảnh hiệu dụng dài hơn 1.5–2× ở cùng độ dài huấn luyện, truy xuất kim trong đống rơm (needle-in-haystack) sắc nét hơn.

### So sánh các biến thể

| Biến thể | Tính toán | KV cache | Chất lượng so với đầy đủ | Sử dụng trong sản xuất |
|---------|---------|----------|-----------------|----------------|
| Chú ý đầy đủ | $O(N^2)$ | $O(N)$ mỗi lớp | mốc cơ sở | lớp mặc định của mọi mô hình |
| SWA (cửa sổ 1024) | $O(N \cdot W)$ | $O(W)$ mỗi lớp | -0.1 ppl, tốt khi có lớp toàn cục | Gemma 2/3, Phi-3-Long |
| Cục bộ + bước nhảy thưa | $O(N \cdot \sqrt{N})$ | hỗn hợp | tương tự SWA | OpenAI sparse transformer, Longformer |
| BigBird (cục bộ + toàn cục + ngẫu nhiên) | xấp xỉ $O(N)$ | hỗn hợp | ngang bằng đầy đủ ở ngữ cảnh 2× | BERT ngữ cảnh dài thời kỳ đầu |
| Native Sparse (DeepSeek-V3.2) | $O(N \cdot \text{tỉ lệ hoạt động})$ | $O(N)$ | trong phạm vi 0.05 ppl | DeepSeek-V3.2, 2025 |
| Vi sai | $O(2 \cdot N^2)$ | $O(2N)$ | -5 đến -10% ppl | DIFF Transformer, các mô hình đầu 2026 |

![Sơ đồ minh họa](assets/gqa-kv-sharing.png)

## Xây dựng

Xem `code/main.py`. Chúng ta cài đặt một trình so sánh mặt nạ nhân quả, hiển thị cạnh nhau chú ý đầy đủ, SWA, cục bộ+bước nhảy và vi sai trên một chuỗi đồ chơi.

### Bước 1: mặt nạ nhân quả đầy đủ (mốc cơ sở)

```python
def causal_mask(n):
    return [[0.0 if j <= i else float("-inf") for j in range(n)] for i in range(n)]
```

Mốc cơ sở từ Bài 07. Tam giác dưới; trọng số bằng không phía trên đường chéo.

### Bước 2: mặt nạ nhân quả cửa sổ trượt

```python
def swa_mask(n, window):
    M = [[float("-inf")] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)
        for j in range(lo, i + 1):
            M[i][j] = 0.0
    return M
```

Chỉ một tham số — `window`. Khi `window >= n`, bạn thu được chú ý nhân quả đầy đủ. Khi `window = 1`, mỗi token chỉ chú ý đến chính nó.

### Bước 3: mặt nạ thưa cục bộ + bước nhảy

```python
def strided_mask(n, window, stride):
    M = [[float("-inf")] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)
        for j in range(lo, i + 1):
            M[i][j] = 0.0
        for j in range(0, i + 1, stride):
            M[i][j] = 0.0
    return M
```

Cửa sổ cục bộ dày đặc cộng với mọi token cách nhau `stride` lùi về đầu chuỗi. Trường tiếp nhận tăng theo bước logarit khi thêm lớp.

### Bước 4: cơ chế chú ý vi sai

```python
def diff_attention(Q1, K1, Q2, K2, V, lam):
    A1 = softmax_causal(Q1 @ K1.T / sqrt_d)
    A2 = softmax_causal(Q2 @ K2.T / sqrt_d)
    return (A1 - lam * A2) @ V
```

Hai lượt chú ý, trừ nhau với một hệ số trộn học được. Trong mã, chúng ta so sánh bản đồ nhiệt điểm nhấn chú ý của chú ý đơn lẻ và vi sai và xem điểm nhấn sụp đổ.

### Bước 5: kích thước KV cache

In kích thước cache mỗi lớp tại $N = 131072$ cho từng biến thể. Các biến thể SWA và thưa giảm 10–100×. Vi sai tăng gấp đôi. Hãy trả hóa đơn bộ nhớ một cách có ý thức.

## Sử dụng

Các mẫu sản xuất năm 2026:

```python
from transformers import AutoModelForCausalLM
# Gemma 3 mixes SWA (window=1024) and global layers at 5:1.
model = AutoModelForCausalLM.from_pretrained("google/gemma-3-27b-it")
# print(model.config.sliding_window, model.config.layer_types)
```

FlexAttention trong PyTorch 2.5+ chấp nhận một hàm mặt nạ:

```python
from torch.nn.attention.flex_attention import flex_attention, create_block_mask

def swa_pattern(b, h, q_idx, kv_idx):
    return (q_idx - kv_idx < 1024) & (q_idx >= kv_idx)

mask = create_block_mask(swa_pattern, B=batch, H=heads, Q_LEN=n, KV_LEN=n)
out = flex_attention(q, k, v, block_mask=mask)
```

Đoạn này biên dịch thành một kernel Triton tùy chỉnh. Đạt trong vòng 10% tốc độ FlashAttention-3 cho các mẫu phổ biến, và hàm mặt nạ là một callable Python.

**Khi nào chọn cái nào:**

- **Chú ý đầy đủ thuần túy** — mọi lớp cho đến ngữ cảnh ~16K, hoặc khi chất lượng truy xuất là quan trọng nhất.
- **Hỗn hợp SWA + toàn cục** — ngữ cảnh dài (>32K), huấn luyện và suy luận bị giới hạn bộ nhớ. Mặc định năm 2026 trên 32K.
- **Chú ý khối thưa** — kernel tùy chỉnh, mẫu tùy chỉnh. Dành cho các khối công việc chuyên biệt (truy xuất, âm thanh).
- **Chú ý vi sai** — bất kỳ khối công việc nào mà nhiễm điểm nhấn chú ý gây hại (RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* ngữ cảnh dài, needle-in-haystack).

## Giao hàng

Xem `outputs/skill-attention-variant-picker.md`. Skill chọn một cấu trúc liên kết chú ý cho mô hình mới dựa trên độ dài ngữ cảnh mục tiêu, yêu cầu truy xuất và hồ sơ tính toán huấn luyện/suy luận.

## Bài tập

1. **Dễ.** Chạy `code/main.py`. Xác minh SWA với `window=4` đặt mọi thứ ngoài 4 token cuối mỗi hàng về không. Xác minh `window=n` tái tạo chú ý nhân quả đầy đủ giống hệt từng bit.
2. **Trung bình.** Cài đặt SWA nhân quả với `window=1024` chồng lên bài tổng kết Bài 07. Huấn luyện 1,000 bước trên tinyshakespeare. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* validation suy giảm bao nhiêu so với chú ý đầy đủ? Bộ nhớ đỉnh giảm bao nhiêu?
3. **Khó.** Cài đặt hỗn hợp lớp kiểu Gemma-3 tỉ lệ 5:1 (5 SWA, 1 toàn cục) trong mô hình tổng kết. So sánh loss, bộ nhớ và chất lượng sinh so với các mốc cơ sở thuần SWA và thuần toàn cục ở cùng số tham số.
4. **Khó.** Cài đặt cơ chế chú ý vi sai với $\lambda$ học được cho từng đầu. Huấn luyện trên một bài toán truy xuất tổng hợp (một kim, 2,000 vật gây nhiễu). Đo độ chính xác truy xuất so với mốc cơ sở chú ý đơn ở cùng số tham số.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Thực ra nó nghĩa là gì |
|------|-----------------|-----------------------|
| Cơ chế chú ý cửa sổ trượt (SWA) | "Chú ý cục bộ" | Mỗi truy vấn chú ý đến $W$ token cuối của nó; KV cache co lại còn $O(W)$. |
| Trường tiếp nhận hiệu dụng | "Mô hình nhìn lùi được bao xa" | Trong một chồng SWA $L$ lớp với cửa sổ $W$, tối đa $L \times W$ token. |
| Longformer / BigBird | "Cục bộ + toàn cục + ngẫu nhiên" | Mẫu thưa với vài token toàn cục luôn chú ý; cách tiếp cận ngữ cảnh dài thời kỳ đầu. |
| Native Sparse Attention | "Mẹo kernel của DeepSeek" | Học độ thưa ở cấp khối; bỏ qua các khối bằng không ở mức kernel mà vẫn giữ chất lượng. |
| Cơ chế chú ý vi sai | "Hai bản đồ, trừ nhau" | DIFF Transformer: trừ bản đồ chú ý thứ hai nhân với $\lambda$ học được khỏi bản đồ thứ nhất để triệt tiêu điểm nhấn chú ý. |
| Điểm nhấn chú ý (attention sink) | "Trọng số chảy về token 0" | Chuẩn hóa softmax buộc các hàng có tổng bằng 1; các truy vấn không mang thông tin dồn trọng số vào vị trí 0. |
| FlexAttention | "Mặt nạ dưới dạng Python" | API PyTorch 2.5+ biên dịch các hàm mặt nạ tùy ý thành kernel dạng FlashAttention. |
| Hỗn hợp loại lớp | "5:1 SWA-to-global" | Xen kẽ các lớp chú ý thưa và đầy đủ trong một chồng để giữ chất lượng ở mức bộ nhớ thấp hơn. |

## Đọc thêm

- [Beltagy, Peters, Cohan (2020). Longformer: The Long-Document Transformer](https://arxiv.org/abs/2004.05150) — bài báo kinh điển về cửa sổ trượt + token toàn cục.
- [Zaheer et al. (2020). Big Bird: Transformers for Longer Sequences](https://arxiv.org/abs/2007.14062) — cục bộ + toàn cục + ngẫu nhiên.
- [Child et al. (2019). Generating Long Sequences with Sparse Transformers](https://arxiv.org/abs/1904.10509) — mẫu cục bộ+bước nhảy của OpenAI.
- [Gemma Team (2024). Gemma 2: Improving Open Language Models at a Practical Size](https://arxiv.org/abs/2408.00118) — hỗn hợp SWA:global 1:1.
- [Gemma Team (2025). Gemma 3 technical report](https://arxiv.org/abs/2503.19786) — hỗn hợp 5:1 với window=1024 nay là chuẩn mực sách giáo khoa.
- [Ye et al. (2024). Differential Transformer](https://arxiv.org/abs/2410.05258) — bài báo DIFF Transformer.
- [Yuan et al. (2025). Native Sparse Attention](https://arxiv.org/abs/2502.11089) — cơ chế chú ý thưa học được của DeepSeek-V3.2.
- [PyTorch — FlexAttention blog and docs](https://pytorch.org/blog/flexattention/) — tài liệu tham chiếu API cho mẫu mặt nạ-callable trong phần Sử dụng.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/build-a-transformer-capstone) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/speculative-decoding)
