---
schema: 1
id: gpt-causal-language-modeling
legacyId: phase-07-transformers-deep-dive/07-gpt-causal-language-modeling
title: GPT — Mô hình hóa ngôn ngữ nhân quả
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 07, bài 02 (Self-Attention), bài 05 (Transformer đầy đủ) và bài 06 (BERT)
summary: BERT có thể đọc hai phía; GPT dự đoán token tiếp theo từ tiền tố. Mặt
  nạ tam giác giúp huấn luyện nhiều dự đoán cùng lúc mà mỗi vị trí vẫn giữ tính
  nhân quả.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md
---

## Vấn đề

Với $t-1 $ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu, mô hình ngôn ngữ nhân quả ước lượng phân phối cho token $ t$. Học bài toán đó trên chuỗi văn bản cho phép tái sử dụng đầu ra ở mỗi bước để tiếp tục sinh.

Để huấn luyện song song, dự đoán tại mỗi vị trí chỉ được dùng các token đầu vào từ vị trí đó trở về trước. Nếu thấy token đích trong tương lai, mô hình có thể học đường tắt. Mặt nạ cộng đặt logits *(chú thích: vector điểm số thô trước khi qua softmax)* trên phần tam giác trên thành âm vô cực; softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* cho chúng trọng số 0. Nhờ đó, một forward trên dãy cho nhiều dự đoán token kế tiếp hợp lệ.

Họ GPT và các mô hình decoder-only như Llama, Qwen, Mistral, DeepSeek hay Kimi chia sẻ trực giác này. Khác biệt quan trọng đến từ dữ liệu, quy mô, biến thể kiến trúc và hậu huấn luyện như SFT, RLHF *(chú thích: học tăng cường từ phản hồi con người)* và DPO.

## Khái niệm

```mermaid
flowchart TD
    X["Tiền tố đã biết tại mọi vị trí"] --> Q["Tính điểm self-attention"]
    Q --> M["Che key ở tương lai"]
    M --> P["Softmax và tổng value"]
    P --> L["Logits token kế tiếp"]
    L --> T["Huấn luyện: so nhãn đã dịch bước"]
    L --> I["Suy luận: chọn và nối token mới"]
```

### Mặt nạ

Với chuỗi dài $N $, tạo ma trận *(chú thích: bảng số xếp theo hàng và cột)* $ N\times N$.

$$
M_{ij} = \begin{cases} 0 & \text{nếu } j \le i \\ -\infty & \text{nếu } j > i \end{cases}
$$

Cộng $M $ vào logits trước softmax. Do $\exp(-\infty)=0$, các cột tương lai không nhận trọng số. Mỗi hàng có thể dùng key ở chính vị trí đó, vì nhãn cần sinh nằm ở token sau. Trong PyTorch có thể dùng tam giác dưới để xác định miền hợp lệ hoặc giao cho kernel hỗ trợ causal mask.

### Tam giác bắt nguồn từ đâu?

Có thể thấy mặt nạ chính là miền chạy của một phép lấy tổng tiền tố, viết lại thành ma trận. Ba bước sau tăng dần khả năng học trọng số.

**Giai đoạn 1 — trung bình tiền tố.** Mỗi vị trí $i $ là trung bình từ 0 tới $ i$: `out[i] = X[:i+1].mean(0)`. Lấy tam giác dưới của ma trận toàn 1, chia mỗi hàng cho số mục hợp lệ rồi nhân với $X$.

```python
import numpy as np

A = np.tril(np.ones((n, n)))
A = A / A.sum(axis=1, keepdims=True)
out = A @ X
```

Hàng $i $ có $ i+1 $ mục bằng $ 1/(i+1)$, rồi các số 0 ở cột tương lai. Chỉ số ngoài tiền tố vốn không nằm trong phép tính.

**Giai đoạn 2 — trọng số có học.** Dùng ma trận điểm $S$ thay các hệ số đều. Chuẩn hóa riêng mỗi hàng bằng softmax. Với điểm hữu hạn, softmax cho trọng số dương, vì vậy đặt logits tương lai thành `-inf` để vẫn thu số 0 đúng.

```python
def softmax(x, axis):
    e = np.exp(x - np.max(x, axis=axis, keepdims=True))
    return e / e.sum(axis=axis, keepdims=True)

S = S + np.triu(np.full((n, n), -np.inf), k=1)
A = softmax(S, axis=1)
out = A @ X
```

Miền tam giác và tổng hàng bằng một vẫn giữ nguyên, chỉ thay phép chuẩn hóa.

**Giai đoạn 3 — trọng số phụ thuộc nội dung.** Nếu học một $S $ cố định, vị trí 7 luôn chấm vị trí 3 như nhau. Dùng $ S=QK^T/\sqrt{d_k}$ để điểm phụ thuộc token. Các bước che, softmax và gộp giữ nguyên.

![Ba ma trận có cùng các số 0 phía tương lai dù dùng trọng số đều, trọng số tĩnh hay điểm phụ thuộc nội dung.](assets/mask-derivation.png)

*Ba ma trận có cùng các số 0 phía tương lai dù dùng trọng số đều, trọng số tĩnh hay điểm phụ thuộc nội dung.*

### Huấn luyện song song và suy luận tuần tự

Khi huấn luyện, đưa toàn chuỗi `(N,d_model)` đã dịch nhãn vào, tính cross-entropy cho mọi vị trí hợp lệ và gộp để lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*. Nhờ causal mask, các vị trí cùng tính được.

Lúc suy luận, dùng `[t1,t2,t3]` để sinh `t4`, nối `t4` để sinh `t5`, sau đó lặp. KV cache (bài 12) giữ K/V của tiền tố ở từng tầng để tránh chiếu lại. Số lượt sinh tuần tự thông thường vẫn tăng theo độ dài đầu ra.

### Loss với nhãn dịch một bước

Với `[t1,t2,t3,t4]`, đầu vào là `[t1,t2,t3]` và nhãn là `[t2,t3,t4]`. Ở vị trí $i$, lấy `-log P(target_i | inputs[:i+1])`. Tổng hoặc trung bình trên phần có nhãn là cross-entropy. Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* và SFT có thể dùng cùng mục tiêu cơ bản trên dữ liệu và vùng tính loss khác nhau.

### Giải mã

| Phương pháp | Cơ chế | Trường hợp thử |
| --- | --- | --- |
| Greedy | Lấy argmax | Cần kết quả tất định, baseline code. |
| Temperature | Chia logits cho $T$ trước khi lấy mẫu | Điều chỉnh độ sắc phân phối. |
| Top-k | Chỉ giữ $k$ ứng viên có xác suất lớn nhất | Cắt đuôi theo số mục. |
| Top-p | Giữ tập nhỏ nhất đạt khối lượng $p$ | Thích ứng số mục với hình dạng phân phối. |
| Min-p | Giữ ứng viên có xác suất ít nhất `min_p * max_p` | Ngưỡng tương đối theo đỉnh. |
| Speculative decoding | Mô hình nhỏ đề xuất, mô hình đích kiểm | Có thể giảm độ trễ nếu tỉ lệ chấp nhận cao. |

Bài nêu temperature 0,7 với min-p làm cấu hình thử cho sinh mở. Xác minh theo model card, chất lượng và yêu cầu tái lập. Bài 16 phân tích vì sao speculative decoding nhanh hay chậm.

### Vì sao công thức GPT mở rộng được?

1. Decoder-only dùng khối tự hồi quy lặp được và bỏ encoder riêng.
2. Tăng tham số và token huấn luyện theo ngân sách, với scaling laws ở bài 13.
3. In-context learning cho phép thích ứng dựa vào vài ví dụ trong prompt; nhiều kết quả thời kỳ đầu xuất hiện khi tăng cỡ mô hình.
4. Hậu huấn luyện theo phản hồi hoặc sở thích biến LM nền thành hệ hội thoại.
5. Pre-norm, RoPE và SwiGLU là các lựa chọn phổ biến ở nhiều họ hiện đại.

![Đường chéo được giữ lại vì token ở vị trí hiện tại làm điều kiện dự đoán token sau.](assets/causal-mask.png)

*Đường chéo được giữ lại vì token ở vị trí hiện tại làm điều kiện dự đoán token sau.*

## Thực hành

### Bước 1. Mặt nạ nhân quả

Đây là hàm trong bài. Thêm kết quả vào điểm attention trước softmax.

```python
def causal_mask(n):
    return [[0.0 if j <= i else float("-inf") for j in range(n)] for i in range(n)]
```

### Bước 2. GPT nhỏ hai tầng

Xếp hai khối decoder với masked self-attention và FFN. Bổ sung embedding token, thông tin vị trí và unembedding. Có thể dùng chung trọng số input và output embedding.

### Bước 3. Dự đoán token kế tiếp qua toàn pipeline

Với từ vựng giả 20 token, tính logits ở mọi vị trí và cross-entropy theo nhãn dịch bước. Đây là forward để kiểm khớp hình dạng và phép tính.

### Bước 4. Sampling

Triển khai greedy, temperature, top-k, top-p và min-p. Dùng cùng một prompt để so đầu ra dưới các chiến lược.

## Áp dụng

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-3.2-3B-Instruct")
tok = AutoTokenizer.from_pretrained("meta-llama/Llama-3.2-3B-Instruct")

prompt = "Attention is all you need because"
inputs = tok(prompt, return_tensors="pt")
out = model.generate(
    **inputs,
    max_new_tokens=64,
    temperature=0.7,
    top_p=0.9,
    do_sample=True,
)
print(tok.decode(out[0]))
```

`generate()` lấy logits vị trí cuối, chọn token, nối vào tiền tố rồi lặp. vLLM, TensorRT-LLM, llama.cpp, Ollama và MLX tối ưu vòng lặp với prefill theo lô, continuous batching, quản lý KV theo trang và speculative decoding tùy runtime.

GPT học $P(x_t\mid x_{<t})$. BERT học dự đoán các vị trí được chọn từ ngữ cảnh quan sát $ P(x_{\rm masked}\mid x_{\rm observed})$. Hai mục tiêu dùng điều kiện khác nhau.

## Đầu ra của bài

Lưu tại `outputs/skill-sampling-tuner.md` để chọn tham số lấy mẫu và xác định khi nào cần giải mã tất định.

```markdown
---
name: sampling-tuner
description: Chọn greedy, temperature, top-k, top-p, min-p hoặc speculative decoding theo tác vụ.
version: 1.0.0
phase: 7
lesson: 7
tags: [gpt, sampling, decoding, inference]
---

Với tác vụ code, sáng tác, suy luận, đối thoại hay dữ liệu có cấu trúc, cùng yêu cầu trễ và chất lượng, hãy trả về:
1. Giải mã. Greedy, temperature, top-k, top-p, min-p, beam-k hoặc speculative, cùng lý do.
2. Tham số. Ghi temperature, k, p, min-p và repetition penalty phù hợp. Ví dụ lấy temperature 0,2 và top-p 1,0 cho code, hay min-p 0,1 với temperature 0,7 cho chat.
3. Dừng. Ghi `max_new_tokens`, stop token và mẫu dừng, ví dụ thẻ đóng `</tool_call>`.
4. Tái lập. Ghi seed, chế độ tất định và nhu cầu tái lập kết quả.
5. Đánh giá. Một phép kiểm theo đích như biên dịch, test, độ đúng dữ kiện hoặc chuẩn định dạng.
Tránh temperature lớn hơn 1 cho code hoặc đầu ra chặt khi chưa đánh giá. Kiểm lặp nếu dùng greedy cho đối thoại mở. Nếu mô hình sinh template cho công cụ, khai báo stop token.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/outputs/skill-sampling-tuner.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` và xác nhận ma trận sau softmax là tam giác dưới. Ở hàng 3 (đánh số từ 0), chỉ cột 0–3 có thể khác 0.
2. **Vừa.** Triển khai beam search độ rộng 4. Với 10 prompt, so log-xác suất hoặc perplexity chuẩn hóa theo độ dài của chuỗi do beam và greedy chọn bằng cùng mô hình chấm. Kết quả có thể thuận lợi trên dịch hơn chat mở. Perplexity trên cùng bản tham chiếu không đổi chỉ vì thay thuật toán giải mã.
3. **Khó.** Dùng mô hình hai tầng làm draft và sáu tầng làm verifier. Với 100 lượt sinh 64 token, đo thời gian thực và kiểm đầu ra giống greedy trực tiếp của verifier.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Causal mask | Tam giác nhân quả | Đặt logits với $j>i $ thành $-\infty$. |
| Next-token prediction | Dự đoán token sau | Cross-entropy theo token đích được dịch một bước. |
| Autoregressive | Tự hồi quy | Bổ sung token vừa sinh vào điều kiện cho bước tiếp theo. |
| Logits | Điểm trước softmax | Điểm thô của LM head. |
| Temperature | Nhiệt độ | Chia logits cho $T $; giới hạn $ T$ nhỏ tiến tới argmax, lớn tiến về đều trên miền còn giữ. |
| Top-p | Nucleus | Giữ tập nhỏ nhất có tổng khối lượng ít nhất $p$. |
| Min-p | Ngưỡng theo đỉnh | Giữ $p_i\ge \mathrm{min\_p}\cdot\max_j p_j$. |
| Speculative decoding | Nháp và xác minh | Dự đoán nhiều token rẻ rồi kiểm bằng mô hình đích. |
| Teacher forcing | Dùng tiền tố thực | Trong huấn luyện cấp token đúng ở các bước trước. |

## Đọc thêm

- [Radford et al. (2018). Improving Language Understanding by Generative Pre-Training](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf) · GPT-1 và tiền huấn luyện sinh.  
- [Radford et al. (2019). Language Models are Unsupervised Multitask Learners](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) · GPT-2 và học đa tác vụ không giám sát.  
- [Brown et al. (2020). Language Models are Few-Shot Learners](https://arxiv.org/abs/2005.14165) · GPT-3 và in-context learning.  
- [Leviathan, Kalman, Matias (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) · Speculative decoding chuẩn.  
- [HuggingFace `modeling_llama.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/llama/modeling_llama.py) · Decoder Llama tham chiếu.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/bert-masked-language-modeling) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/t5-bart-encoder-decoder)
