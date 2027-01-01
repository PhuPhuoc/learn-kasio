---
schema: 1
id: full-transformer
legacyId: phase-07-transformers-deep-dive/05-full-transformer
title: Transformer đầy đủ — Encoder và Decoder
order: 5
numLabel: "05"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 07, bài 02 (Self-Attention), bài 03 (Multi-Head) và bài 04 (Vị trí)
summary: Attention trộn thông tin giữa vị trí. Residual, normalization, FFN và
  cross-attention hoàn chỉnh khối để xếp được nhiều tầng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/05-full-transformer/docs/en.md
---

## Vấn đề

Một tầng attention chỉ cung cấp một bước trích và trộn đặc trưng. Mô hình ngôn ngữ cần nhiều tầng; để học ổn định ở độ sâu lớn, phải thiết kế đường residual và chuẩn hóa phù hợp.

Bản Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* năm 2017 ghép sáu thành phần để có một khối lặp được. Encoder-only (BERT), decoder-only (GPT) và encoder–decoder (T5) kế thừa các phần tương ứng. Mô hình mới hay dùng RMSNorm, SwiGLU, pre-norm và RoPE trong cùng khung thiết kế. Bài 06, 07 và 08 lần lượt mở rộng ba kiến trúc.

## Khái niệm

```mermaid
flowchart TD
    S["Token nguồn và vị trí"] --> E["Encoder: self-attention hai chiều và FFN"]
    T["Token đích đã dịch bước"] --> D["Decoder: self-attention có mặt nạ"]
    D --> C["Cross-attention"]
    E -->|"K và V"| C
    C --> F["FFN và chuẩn hóa"]
    F --> Y["Logits token tiếp theo"]
```

### Sáu thành phần

1. **Embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* và tín hiệu vị trí.** Đổi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thành vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. Kiểu cổ điển cộng sinusoidal vào embedding; với RoPE, vị trí đi vào phép xoay Q/K.
2. **Self-attention.** Mỗi vị trí trộn thông tin từ các vị trí hợp lệ; decoder dùng mặt nạ nhân quả.
3. **FFN.** MLP hai lớp áp riêng cho từng vị trí, `W_2 · activation(W_1 · x)`. Mở rộng 4× là cấu hình cổ điển.
4. **Residual.** Cộng đầu vào với đầu ra mô-đun con, `x + sublayer(x)`. Tạo đường truyền tín hiệu và gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* qua nhiều tầng.
5. **Normalization.** LayerNorm hoặc RMSNorm giữ thang giá trị của residual stream ổn định.
6. **Cross-attention.** Trong decoder của mô hình encoder–decoder, Q lấy từ decoder, K và V từ biểu diễn nguồn của encoder.

Attention trộn giữa các token, FFN biến đổi độc lập theo vị trí và residual cho thông tin đi qua nguyên đường cộng.

![Self-attention và FFN mỗi khâu có phép chuẩn hóa riêng và một đường residual cộng lại.](assets/transformer-block.png)

*Self-attention và FFN mỗi khâu có phép chuẩn hóa riêng và một đường residual cộng lại.*

### Khối encoder

Trong encoder pre-norm, một tầng thực hiện lần lượt
$x\leftarrow x+\mathrm{MHA}(\mathrm{LN}(x))$ và
$x\leftarrow x+\mathrm{FFN}(\mathrm{LN}(x))$.
Encoder thường hai chiều trên phần token thật, có thể che vị trí padding. BERT và encoder của T5 dùng cấu trúc tương tự với quy ước chuẩn hóa của từng họ.

### Khối decoder

Decoder pre-norm có ba mô-đun con với residual riêng: self-attention có mặt nạ, cross-attention lấy K/V từ encoder và FFN theo vị trí. Cross-attention là đường đưa nội dung nguồn vào từng khối decoder. Kiến trúc decoder-only kiểu GPT bỏ cross-attention, còn hai mô-đun self-attention và FFN.

### Pre-norm và post-norm

- **Pre-norm:** `x + sublayer(LN(x))`.
- **Post-norm:** `LN(x + sublayer(x))`.

Bài báo năm 2017 dùng post-norm. Với mạng sâu, cách này có thể nhạy với lịch warmup và điều kiện khởi tạo. Nhiều LM thuộc họ Llama, Qwen, GPT và Mistral dùng chuẩn hóa trước mô-đun con để residual có đường cộng trực tiếp.

### Khối hiện đại trong bài

| Thành phần | Ví dụ năm 2017 | Ví dụ hiện đại |
| --- | --- | --- |
| Chuẩn hóa | LayerNorm | RMSNorm |
| Kích hoạt FFN | ReLU | SwiGLU |
| Hệ số mở rộng FFN | 4× | Khoảng 2,6–2,7× để cân tham số với FFN hai ma trận |
| Vị trí | Sinusoidal tuyệt đối | RoPE |
| Attention | MHA | GQA hoặc MLA |
| Độ lệch lớp tuyến tính | Có thể dùng bias | Nhiều họ bỏ bias |

RMSNorm chia cho RMS mà không trừ trung bình. SwiGLU dùng `Swish(W1 x) ⊙ W3 x` rồi chiếu với `W2`. Bài nêu mức cải thiện perplexity khoảng 0,5 ở một số đối chiếu, phụ thuộc tập học và số tham số.

### Đếm tham số

Với chiều mô hình $d $ và hệ số mở rộng $ r$:

- MHA đầy đủ khoảng $4d^2$ cho Q, K, V và O.
- FFN SwiGLU khoảng $3rd^2$ cho ba ma trận *(chú thích: bảng số xếp theo hàng và cột)*.
- Các lớp norm chỉ thêm số tham số tuyến tính theo $d$.

Ví dụ $d=4096 $, $ r=2{,}6$, 32 tầng: attention khoảng 67 triệu, FFN khoảng 131 triệu mỗi tầng. Các khối cộng lại khoảng 6,3 tỉ tham số. Hai ma trận embedding và đầu ra tách nhau, vốn từ 128K, thêm khoảng một tỉ. Llama 3 8B thực dùng GQA giảm chiều K/V và FFN rộng khoảng 3,5×, nên tổng cụ thể khác cách ước lượng thô.

## Thực hành

### Bước 1. Các thành phần

Dùng lớp `Matrix` nhỏ từ bài 03 mà `code/main.py` sao lại để chạy độc lập.

- `layer_norm(x, eps=1e-5)` trừ trung bình và chia cho độ lệch chuẩn có epsilon.
- `rms_norm(x, eps=1e-6)` chia cho RMS ổn định số.
- `gelu(x)`, `silu(x)` và tích cổng SwiGLU.
- `ffn_swiglu(x,W1,W2,W3)`, `encoder_block(x,params)` và `decoder_block(x,enc_out,params)`.

### Bước 2. Nối encoder và decoder hai tầng

Đưa đầu ra encoder đến cross-attention của mọi khối decoder. Thêm LayerNorm cuối trước phép chiếu đầu ra.

```python
def encode(tokens, params):
    x = embed(tokens, params.emb) + sinusoidal(len(tokens), params.d)
    for block in params.encoder_blocks:
        x = encoder_block(x, block)
    return x

def decode(target_tokens, encoder_out, params):
    x = embed(target_tokens, params.emb) + sinusoidal(len(target_tokens), params.d)
    for block in params.decoder_blocks:
        x = decoder_block(x, encoder_out, block)
    return x
```

### Bước 3. Chạy forward thử

Đưa nguồn sáu token và đích năm token qua mạng. Xác nhận logits *(chú thích: vector điểm số thô trước khi qua softmax)* có kích thước `(5,vocab)`. Bước này kiểm kiến trúc trước khi huấn luyện.

### Bước 4. Đổi sang RMSNorm và SwiGLU

Thay LayerNorm và ReLU-FFN bằng RMSNorm và SwiGLU. Kiểm lại kích thước các tầng và phần residual.

## Áp dụng

PyTorch có `nn.TransformerEncoderLayer` và `nn.TransformerDecoderLayer` cho kiến trúc tham chiếu. Người triển khai thường dùng lớp chuyên biệt khi cần kernel FlashAttention, GQA/MLA, RoPE, RMSNorm hoặc SwiGLU. Có thể đọc `modeling_llama.py` trong Hugging Face Transformers để đối chiếu decoder hiện đại.

| Mục tiêu | Kiến trúc | Ví dụ |
| --- | --- | --- |
| Phân loại, embedding, hỏi đáp extractive | Encoder-only | BERT, DeBERTa, ModernBERT |
| Sinh chữ, hội thoại, code | Decoder-only | GPT, Llama, Claude, Qwen |
| Điều kiện hóa đầu ra theo chuỗi nguồn riêng | Encoder–decoder | T5, BART, Whisper |

Decoder-only đưa hiểu ngữ cảnh và sinh token vào cùng mục tiêu. Encoder–decoder giữ đường mã hóa nguồn riêng, hữu ích trong dịch, chép lời và tóm tắt.

## Đầu ra của bài

Lưu mẫu ở `outputs/skill-transformer-block-reviewer.md` để rà pre-norm, RoPE, RMSNorm, GQA và tỉ lệ FFN khi áp dụng vào khối mới.

```markdown
---
name: transformer-block-reviewer
description: Rà soát khối Transformer theo vai trò và cấu hình đã chọn.
version: 1.0.0
phase: 7
lesson: 5
tags: [transformers, architecture, review]
---

Với code PyTorch, JAX, NumPy hoặc giả mã và vai trò encoder, decoder hoặc encoder–decoder, hãy trả về:
1. Cách nối. Pre-norm hay post-norm, có residual quanh từng mô-đun. Nêu lý do khi chọn post-norm cho mô hình sâu.
2. Chuẩn hóa. LayerNorm hay RMSNorm. Ghi việc dùng bias trong các phép chiếu Q/K/V/O.
3. Attention. MHA/GQA/MQA/MLA. Với decoder nhân quả, kiểm mặt nạ. Với cross-attention, Q từ decoder và K/V từ encoder.
4. FFN. ReLU, GELU, SwiGLU hoặc GeGLU. Hệ số khoảng 2,67 với SwiGLU để so số tham số với FFN ReLU/GELU 4×.
5. Vị trí. Xác nhận RoPE, ALiBi hoặc tín hiệu tuyệt đối đặt đúng chỗ.
Với xếp sâu hơn 12 tầng và post-norm, kiểm lịch warmup và ổn định gradient. Kiểm mặt nạ cho decoder sinh. Xem FFN dưới 2× như điểm cần đo dung lượng và tránh cố định `d_model` trong code khi có thể cấu hình.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/05-full-transformer/outputs/skill-transformer-block-reviewer.md)

## Bài tập

1. **Dễ.** Với `d_model=512,n_heads=8,ffn_expansion=4,swiglu=True`, tính số tham số khối encoder và so với `sum(p.numel() for p in block.parameters())`.
2. **Vừa.** Khởi tạo khối pre-norm và post-norm, xếp mỗi loại 12 tầng rồi đo chuẩn activation trên dữ liệu ngẫu nhiên. Thử giả thuyết trong bản gốc về ổn định. Chuẩn đầu ra của post-norm còn bị LayerNorm giới hạn theo thiết kế, nên có thể đo thêm giá trị trước norm hoặc gradient để so.
3. **Khó.** Lắp encoder–decoder bốn tầng để sao chép chuỗi đảo. Huấn luyện 100 bước và ghi loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*. Chạy lại với RMSNorm, SwiGLU và RoPE, rồi so loss.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Block | Khối Transformer | Attention và FFN với residual và norm. |
| Residual | Đường tắt | Cộng $x+f(x)$ để luồng đầu vào và gradient đi xuyên qua tầng. |
| Pre-norm | Chuẩn hóa trước | Dạng `x + sublayer(LN(x))`. |
| RMSNorm | Chuẩn hóa RMS | Chia cho RMS và thường nhân tham số scale. |
| SwiGLU | FFN có cổng | Nhân phần kích hoạt Swish với nhánh tuyến tính rồi chiếu về chiều mô hình. |
| Cross-attention | Decoder đọc nguồn | Q từ decoder, K/V từ encoder. |
| FFN expansion | Hệ số mở rộng | Tỉ lệ chiều trung gian so với `d_model`. |
| Bias-free | Bỏ hệ số cộng | Lớp tuyến tính chỉ còn phép chiếu và các tham số khác nếu có. |

## Đọc thêm

- [Vaswani et al. (2017). Attention Is All You Need](https://arxiv.org/abs/1706.03762) · Đặc tả Transformer năm 2017.  
- [Xiong et al. (2020). On Layer Normalization in the Transformer Architecture](https://arxiv.org/abs/2002.04745) · Phân tích vị trí LayerNorm và tác động tới gradient.  
- [Zhang, Sennrich (2019). Root Mean Square Layer Normalization](https://arxiv.org/abs/1910.07467) · RMSNorm.  
- [Shazeer (2020). GLU Variants Improve Transformer](https://arxiv.org/abs/2002.05202) · Các biến thể GLU, gồm SwiGLU.  
- [HuggingFace `modeling_llama.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/llama/modeling_llama.py) · Mã decoder Llama trong Hugging Face Transformers.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/positional-encoding) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/bert-masked-language-modeling)
