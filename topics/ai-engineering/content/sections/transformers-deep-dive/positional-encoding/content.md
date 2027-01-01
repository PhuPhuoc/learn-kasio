---
schema: 1
id: positional-encoding
legacyId: phase-07-transformers-deep-dive/04-positional-encoding
title: Mã hóa vị trí — Sinusoidal, RoPE và ALiBi
order: 4
numLabel: "04"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 07, bài 02 (Self-Attention) và bài 03 (Multi-Head Attention)
summary: Self-attention không mặt nạ và không tín hiệu vị trí có tính đẳng biến
  theo hoán vị. Đổi thứ tự các token thì đầu ra đổi theo cùng hoán vị. Ba phương
  pháp trong bài đưa thứ tự vào phép tính theo những cách khác nhau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md
---

## Vấn đề

Phép $\operatorname{softmax}(QK^T/\sqrt d)V $ chấm từng cặp theo độ giống. Nếu chỉ đảo hàng của $ X$, đồng thời không có mặt nạ hoặc tín hiệu vị trí, các hàng của đầu ra chỉ đảo theo. Điều này hợp với một tập không thứ tự, còn ngôn ngữ, code, audio hoặc video cần biết phần tử nào đến trước và cách nhau bao xa.

1. **Sinusoidal tuyệt đối (Vaswani, 2017).** Cộng sin/cos theo vị trí vào embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*. Công thức không cần học tham số, nhưng chất lượng ngoài vùng đã huấn luyện không được bảo đảm.
2. **RoPE (Su, 2021).** Xoay Q/K theo góc phụ thuộc vị trí. Tương tác vị trí trong tích vô hướng là tương đối.
3. **ALiBi (Press và cộng sự, 2021–2022).** Cộng độ lệch tuyến tính theo khoảng cách vào logits *(chú thích: vector điểm số thô trước khi qua softmax)* của từng đầu. Đơn giản và hữu ích khi cần ngoại suy.

Bài dùng RoPE làm lựa chọn tham khảo phổ biến trong Llama 2/3/4, Qwen 2/3, Mistral, Mixtral, DeepSeek-V3 và Kimi. Một số họ ngữ cảnh dài dùng ALiBi hoặc biến thể. Sinusoidal vẫn hữu ích để học công thức Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* gốc.

## Khái niệm

```mermaid
flowchart TD
    I["Vị trí token"] --> S["Sinusoidal: cộng vào embedding"]
    I --> R["RoPE: xoay query và key"]
    I --> B["ALiBi: cộng độ lệch vào logits"]
    S --> A["Attention có tín hiệu thứ tự"]
    R --> A
    B --> A
```

### Sinusoidal tuyệt đối

Tạo ma trận *(chú thích: bảng số xếp theo hàng và cột)* cố định `PE` kích thước `(max_len, d_model)`.

$$
\begin{aligned}
PE_{(pos, 2i)} &= \sin\left(pos / 10000^{2i / d_{\text{model}}}\right) \\
PE_{(pos, 2i+1)} &= \cos\left(pos / 10000^{2i / d_{\text{model}}}\right)
\end{aligned}
$$

Cộng `PE[:N]` vào $X$ trước khi attention. Các cặp chiều có tần số hình sin khác nhau. Mô hình đọc vị trí qua mẫu pha. Công thức vẫn tính được ở vị trí 2.048 trở đi, nhưng mô hình chỉ học trên 0–2.047 chưa chắc diễn giải đúng mẫu ngoài phân phối. Với ma trận PE dựng sẵn, cần mở rộng bảng khi chạy dài hơn `max_len`.

### RoPE

Xoay từng cặp $(2i,2i+1)$ của Q và K sau phép chiếu. Với một query:

$$
\begin{bmatrix} q'_{2i} \\ q'_{2i+1} \end{bmatrix} = \begin{bmatrix} \cos(pos \cdot \theta_i) & -\sin(pos \cdot \theta_i) \\ \sin(pos \cdot \theta_i) & \cos(pos \cdot \theta_i) \end{bmatrix} \begin{bmatrix} q_{2i} \\ q_{2i+1} \end{bmatrix}
\qquad \theta_i = \text{base}^{-2i / d_{\text{head}}}, \quad \text{base} = 10000 \text{ mặc định}
$$

Áp cùng phép xoay cho key tại `pos_k`. Khi cố định nội dung hai vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, phần phụ thuộc vị trí của $q'_m\cdot k'_n $ chỉ thay đổi theo chênh lệch $ m-n $ (hoặc $ n-m$ tùy quy ước). Dịch cả hai chỉ số cùng một lượng giữ nguyên kết quả. Điểm vẫn phụ thuộc nội dung của query và key.

Có thể điều chỉnh `base` hoặc tần số theo chiều để kéo dài ngữ cảnh. NTK-aware, YaRN và LongRoPE là các hướng khác nhau. Bài minh họa mở rộng từ 8K lên 128K theo họ Llama 3; giá trị thực còn phụ thuộc checkpoint và quá trình học ngữ cảnh dài.

### ALiBi

Cộng độ dốc theo khoảng cách trực tiếp vào điểm giữa query $i $ và key $ j$.

$$
\text{attn\_score}[i, j] = \frac{q_i \cdot k_j}{\sqrt{d}} - m_h \cdot |i - j|
$$

Mỗi đầu có độ dốc $m_h $, chẳng hạn cấp số nhân $ 1/2^{8h/H}$ áp cho trường hợp minh họa. Key càng xa thì phạt càng lớn. Trong decoder nhân quả, chỉ các key không muộn hơn query nằm trong miền tính sau mặt nạ. Bài báo ALiBi quan sát ngoại suy tốt hơn một số cách mã hóa tuyệt đối trong thiết lập thử.

### Chọn phương án

| Biến thể | Ngoại suy độ dài | Chi phí bổ sung | Ví dụ |
| --- | --- | --- | --- |
| Sinusoidal tuyệt đối | Có công thức ngoài ngữ cảnh học, chất lượng có thể giảm | Không thêm tham số | Transformer gốc |
| Vị trí tuyệt đối có học | Bảng vị trí giới hạn | Một bảng embedding nhỏ | GPT-2, GPT-3, BERT gốc |
| RoPE | Có thể tốt khi scaling phù hợp | Xoay Q/K | Llama, Qwen, Mistral, DeepSeek-V3 |
| RoPE + YaRN | Dùng cho ngoại suy mạnh trong cấu hình hỗ trợ | Có thể cần tinh chỉnh | Một số cấu hình Qwen dài |
| ALiBi | Thường tốt trong thiết lập đã đo | Độ lệch theo đầu | BLOOM, MPT, một số bản Baichuan |

RoPE giữ nguyên cấu trúc attention, đưa vị trí tương đối vào điểm và có tham số tần số để chỉnh khi mở rộng.

![Dịch cả hai vị trí thêm hai bước giữ nguyên chênh lệch góc và tích vô hướng của hai vector đã xoay.](assets/rope-explorer.png)

*Dịch cả hai vị trí thêm hai bước giữ nguyên chênh lệch góc và tích vô hướng của hai vector đã xoay.*

## Thực hành

### Bước 1. Sinusoidal

Sử dụng phép tính giống `code/main.py`.

```python
def sinusoidal(N, d):
    pe = [[0.0] * d for _ in range(N)]
    for pos in range(N):
        for i in range(d // 2):
            theta = pos / (10000 ** (2 * i / d))
            pe[pos][2 * i]     = math.sin(theta)
            pe[pos][2 * i + 1] = math.cos(theta)
    return pe
```

Cộng PE vào embedding trước tầng đầu.

### Bước 2. Xoay Q và K

```python
def apply_rope(x, pos, base=10000):
    d = len(x)
    out = list(x)
    for i in range(d // 2):
        theta = pos / (base ** (2 * i / d))
        c, s = math.cos(theta), math.sin(theta)
        a, b = x[2 * i], x[2 * i + 1]
        out[2 * i]     = a * c - b * s
        out[2 * i + 1] = a * s + b * c
    return out
```

Hàm áp phép xoay theo cặp chiều. Dùng cùng quy luật cho $Q $ tại $ m $ và $ K $ tại $ n$. Tích vô hướng của mỗi cặp thành phần có hệ số sin/cos theo hiệu góc, nên giữ nguyên khi dịch hai vị trí cùng lượng.

### Bước 3. Độ dốc và bias ALiBi

```python
def alibi_bias(n_heads, seq_len):
    # slope_h = 2 ** (-8 * h / n_heads) for h = 1..n_heads
    slopes = [2 ** (-8 * (h + 1) / n_heads) for h in range(n_heads)]
    bias = []
    for m in slopes:
        row = [[-m * abs(i - j) for j in range(seq_len)] for i in range(seq_len)]
        bias.append(row)
    return bias  # add to attention scores before softmax
```

Cộng `bias[h]` vào ma trận điểm `(seq_len,seq_len)` của đầu `h` rồi softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* sau mặt nạ phù hợp.

### Bước 4. Kiểm bất biến tịnh tiến

Chọn ngẫu nhiên hai vector $a,b$. Tính tích vô hướng sau khi xoay tại `(pos_a,pos_b)`, rồi tại `(pos_a+k,pos_b+k)`. Hai kết quả phải trùng gần đúng, trong sai số dấu phẩy động.

## Áp dụng

Dùng cách bố trí cặp chiều và scaling của đúng checkpoint. Có thể tra triển khai RoPE của Hugging Face, dùng kernel hỗ trợ áp RoPE hoặc áp phép xoay trước hàm attention. Ví dụ nạp mô hình:

```python
from transformers import AutoModel
model = AutoModel.from_pretrained("meta-llama/Llama-3.2-3B")
# model.config.rope_scaling → {"type": "yarn", "factor": 32.0, "original_max_position_embeddings": 8192}
```

Các phương án ngữ cảnh dài trong bài:

- **NTK-aware.** Ví dụ tăng `base` theo `base * scale_factor^(d/(d-2))` khi mở 4K lên 16K hoặc hơn. Cấu hình thực phụ thuộc checkpoint.
- **YaRN.** Kết hợp nội suy và điều chỉnh theo dải tần, có cơ chế điều chỉnh thang attention.
- **LongRoPE.** Tìm hệ số theo từng chiều, ví dụ công trình của Microsoft năm 2024 cho Phi-3 ngữ cảnh dài.
- **Position interpolation và tinh chỉnh.** Nén chỉ số theo tỉ lệ mở rộng rồi tinh chỉnh trên dữ liệu dài. Bài nêu quy mô một đến năm tỉ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ở các thiết lập minh họa.

## Đầu ra của bài

Lưu ở `outputs/skill-positional-encoding-picker.md` để chọn biểu diễn vị trí theo ngữ cảnh, ngoại suy và ngân sách học.

```markdown
---
name: positional-encoding-picker
description: Chọn cách mã hóa vị trí và scaling theo ngữ cảnh và ngân sách tinh chỉnh.
version: 1.0.0
phase: 7
lesson: 4
tags: [transformers, positional-encoding, rope, alibi]
---

Với ngữ cảnh đích, độ dài đã học, yêu cầu ngoại suy và ngân sách token tinh chỉnh, hãy trả về:
1. Cách cơ sở. RoPE, ALiBi, sinusoidal hoặc vị trí tuyệt đối có học, cùng lý do.
2. Siêu tham số. RoPE: `base`, chiều xoay chẵn. ALiBi: công thức độ dốc. Sinusoidal: `max_len`.
3. Mở rộng. Khi đích lớn hơn độ dài học, ghi NTK-aware, YaRN, LongRoPE hoặc tỉ lệ nội suy vị trí và ngân sách tinh chỉnh.
4. Đánh giá. Đặt mốc truy hồi NIAH ở ngữ cảnh dài nhất và độ tăng perplexity chấp nhận so với độ dài đã học.
5. Dự phòng. Nếu đánh giá dài thất bại, huấn luyện lại với cơ số lớn, dùng ALiBi hoặc giới hạn độ dài phục vụ.
Ưu tiên RoPE hoặc ALiBi khi cần ngoại suy cho mô hình mới. Với mục tiêu trên tám lần độ dài đã học, tính cả phương án tinh chỉnh. Chạy NIAH tại đúng độ dài triển khai và đo thêm tác vụ thật.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/04-positional-encoding/outputs/skill-positional-encoding-picker.md)

## Bài tập

1. **Dễ.** Vẽ PE sinusoidal thành heatmap với `max_len=512,d=128`. Xem dải thay đổi theo vị trí rộng dần khi tăng chỉ số chiều.
2. **Vừa.** Triển khai RoPE scaling kiểu NTK-aware. Huấn luyện LM nhỏ với chuỗi 256, đo perplexity ở 1.024 có và không scaling.
3. **Khó.** Dùng cùng mô-đun attention để so ALiBi và RoPE. Huấn luyện Transformer bốn tầng trên tác vụ copy chuỗi 512 rồi thử 2.048. So mức suy giảm.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Positional encoding | Tín hiệu thứ tự | Thông tin vị trí đưa vào embedding hoặc attention. |
| Sinusoidal | Sin/cos nhiều tần số | Tín hiệu vị trí tuyệt đối có tần số theo cấp số nhân. |
| RoPE | Embedding xoay | Xoay Q/K theo vị trí để hiệu góc đưa thông tin tương đối vào điểm. |
| ALiBi | Bias tuyến tính | Trừ độ lệch tuyến tính theo khoảng cách trên từng đầu. |
| base | Cơ số RoPE | Điều khiển phổ tần số xoay theo các cặp chiều. |
| NTK-aware | Scaling theo cơ số | Điều chỉnh cơ số để mở ngữ cảnh với thang tần số phù hợp. |
| YaRN | Kéo dài bằng scaling | Nội suy và ngoại suy theo dải cùng điều chỉnh độ lớn attention. |
| Extrapolation | Ngoại suy | Khả năng phục vụ vị trí hoặc độ dài vượt vùng đã học. |

## Đọc thêm

- [Vaswani et al. (2017). Attention Is All You Need §3.5](https://arxiv.org/abs/1706.03762) · Sinusoidal trong Transformer gốc.  
- [Su et al. (2021). RoFormer: Enhanced Transformer with Rotary Position Embedding](https://arxiv.org/abs/2104.09864) · Công thức RoPE trong RoFormer.  
- [Press, Smith, Lewis (2021). Train Short, Test Long: Attention with Linear Biases Enables Input Length Extrapolation](https://arxiv.org/abs/2108.12409) · ALiBi và thử nghiệm huấn luyện ngắn, kiểm thử dài.  
- [Peng et al. (2023). YaRN: Efficient Context Window Extension of Large Language Models](https://arxiv.org/abs/2309.00071) · Cách kéo dài cửa sổ bằng YaRN.  
- [Chen et al. (2023). Extending Context Window of Large Language Models via Positional Interpolation](https://arxiv.org/abs/2306.15595) · Nội suy vị trí để mở ngữ cảnh.  
- [Ding et al. (2024). LongRoPE: Extending LLM Context Window Beyond 2 Million Tokens](https://arxiv.org/abs/2402.13753) · LongRoPE của Microsoft.  
- [HuggingFace Transformers — `modeling_rope_utils.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/modeling_rope_utils.py) · Các cách scaling RoPE trong Hugging Face Transformers.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/multi-head-attention) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/full-transformer)
