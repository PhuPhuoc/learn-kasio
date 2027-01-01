---
schema: 1
id: kv-cache-flash-attention
legacyId: phase-07-transformers-deep-dive/12-kv-cache-flash-attention
title: KV cache, FlashAttention và tối ưu suy luận
order: 12
numLabel: "12"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 07, bài 02 (Self-Attention), bài 05 (Transformer đầy đủ) và bài 07 (GPT)
summary: Huấn luyện xử lý song song nhiều vị trí. Giải mã tự hồi quy thường bị
  giới hạn bởi đọc trọng số, KV cache và độ trễ mỗi bước. Hai giai đoạn cần cách
  tối ưu khác nhau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md
---

## Vấn đề

Nếu chạy lại attention đầy đủ trên toàn bộ tiền tố dài $t $ ở mỗi lần sinh, một tầng xét khoảng $ t^2 $ cặp query–key. Ví dụ forward trên chuỗi 4K có khoảng 16 triệu vị trí trong ma trận *(chú thích: bảng số xếp theo hàng và cột)* điểm. Với causal attention, trạng thái của token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cũ đã cố định khi nối token mới, nên có thể giữ K/V cũ và chỉ tính cho query mới. Bỏ cache và chạy lại toàn bộ ở mọi bước có thể cộng thành công việc bậc ba theo số token sinh nếu độ dài tiền tố tăng từ ngắn lên $ N$.

Attention chuẩn còn ghi ma trận điểm $N\times N $ và ma trận softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* cùng cỡ xuống HBM rồi đọc lại để nhân với V. Đầu ra cuối có kích thước $ N\times d$. Với chuỗi dài, lượng trao đổi bộ nhớ có thể trở thành nút thắt trước khi phép nhân ma trận dùng hết năng lực GPU.

1. **KV cache.** Lưu K/V từ mỗi token. Mỗi bước giải mã chỉ cần query mới nhìn tiền tố dài $t $, nên chi phí điểm attention tại bước đó hạ từ $ O(t^2)$ xuống $ O(t)$.
2. **FlashAttention.** Chia attention thành tile để điểm trung gian nằm trên chip. Tránh ghi toàn ma trận điểm xuống HBM, giảm bộ nhớ tạm và thường tăng tốc nếu kernel phù hợp.

Bài nêu các mốc tốc độ 2–4× trên A100 và cao hơn ở một số cấu hình H100/FP8. Dùng benchmark của runtime, GPU, độ dài và dtype mình triển khai để so. Các hệ như vLLM, TensorRT-LLM, SGLang và llama.cpp dùng các triển khai cache và attention tối ưu tùy nền tảng.

## Khái niệm

```mermaid
flowchart TD
    P["Tiền tố"] --> A["Prefill"]
    A --> K["Lưu K/V theo tầng"]
    T["Token mới"] --> Q["Chiếu Q/K/V mới"]
    Q --> U["Query mới đọc cache"]
    K --> U
    Q -->|"Nối K/V mới"| K
    U --> N["Logits và token tiếp theo"]
```

### Tính kích thước KV cache

Mỗi token ở mỗi tầng cần $2\cdot H_{\rm KV}\cdot d_{\rm head}\cdot b $ byte, với hệ số 2 cho K và V, $ b$ là số byte của dtype. Nhân số tầng, số token và số chuỗi đồng thời để ước tính bộ nhớ cache, chưa gồm metadata và cấp phát.

Ví dụ mô hình 7B với 32 tầng, 32 đầu KV, đầu 128 chiều, fp16 hoặc bf16 hai byte:

| Phạm vi | Bộ nhớ |
| --- | ---: |
| Một token, một tầng | $2\times32\times128\times2=16{.}384$ byte = 16 KiB |
| Một token, 32 tầng | 512 KiB |
| Chuỗi 32.768 token | 16 GiB |

Llama 3 70B với 80 tầng, tám đầu KV, $d_{\rm head}=128$ và hai byte cần 4 KiB mỗi token mỗi tầng. Ở 32.768 token là 10 GiB; 131.072 token là 40 GiB cho một chuỗi. Nếu giữ đủ 64 đầu KV như MHA ở chiều đó, cache 32K tăng tám lần lên khoảng 80 GiB. GQA lưu mỗi đầu được chia sẻ một lần. MLA có thể giảm thêm bằng cách lưu latent.

![Nếu chỉ xét K/V, cấu hình GQA cần 10 GiB ở 32K và 40 GiB ở 128K. Trọng số mô hình và bộ đệm khác vẫn tốn bộ nhớ.](assets/kv-cache-sizer.png)

*Nếu chỉ xét K/V, cấu hình GQA cần 10 GiB ở 32K và 40 GiB ở 128K. Trọng số mô hình và bộ đệm khác vẫn tốn bộ nhớ.*

### FlashAttention chia khối

Attention minh họa theo ba phép riêng:

```
S = Q @ K^T          (HBM read, N×N, HBM write)
P = softmax(S)       (HBM read, HBM write)
O = P @ V            (HBM read, HBM write)
```

Mỗi lần ghi và đọc $N\times N$ trao đổi dữ liệu với HBM. Bộ nhớ trên chip nhỏ hơn nhưng băng thông lớn hơn. Bản gốc dùng mốc khoảng 3 TB/s HBM và 30 TB/s SRAM trên một cấu hình H100 để minh họa đánh đổi, không suy tuyến tính thành mức tăng tốc toàn mô hình.

FlashAttention giữ từng phần ở bộ nhớ trên chip:

```
for each block of Q (tile size ~128 × 128):
    load Q_tile into SRAM
    for each block of K, V:
        load K_tile, V_tile into SRAM
        compute S_tile = Q_tile @ K_tile^T     (SRAM)
        running softmax aggregation             (SRAM)
        accumulate into O_tile                  (SRAM)
    write O_tile to HBM
```

Online softmax theo dõi cực đại và tổng đã chuẩn hóa khi lần lượt đọc các tile K/V, rồi gộp một phần đầu ra. Tính attention đặc vẫn là công việc $O(N^2)$, còn bộ nhớ trung gian dùng tốt hơn vì không lưu ma trận điểm đầy đủ. Backward có thể tái tính phần trung gian thay cho ghi nhớ. Công thức tương đương softmax toàn hàng; khác thứ tự tính dấu phẩy động có thể làm kết quả lệch một lượng nhỏ.

| Phiên bản | Mốc công bố | Trọng tâm |
| --- | --- | --- |
| FlashAttention 1 | 2022 | Chia tile theo SRAM, kết quả mạnh trên A100. |
| FlashAttention 2 | 2023 | Chia công việc và song song tốt hơn. |
| FlashAttention 3 | 2024 | Tận dụng bất đồng bộ và số học độ chính xác thấp trên Hopper. |
| FlashAttention 4 | 2026 | Tối ưu mới cho Blackwell, gồm pipeline và cách tính hàm mũ. |

Bản gốc ghi giới hạn forward và một số chế độ chưa có ở lúc công bố FlashAttention 4. Tùy bản cài và phần cứng, kiểm tra tài liệu của kernel về forward, backward, GQA và độ dài biến đổi. [Repo FlashAttention](https://github.com/Dao-AILab/flash-attention)

### Speculative decoding

Mô hình nháp dự đoán một nhóm token. Mô hình đích kiểm cả nhóm trong một forward. Nếu chấp nhận $k $ token, công việc verifier có thể dùng cho $ k$ bước phát liên tiếp. Bài nêu EAGLE và Medusa như các phương án dùng đầu nháp tích hợp, draft rời cho hệ nhỏ và lookahead dựa trên phép lặp Jacobi. Tốc độ tăng tùy tỉ lệ chấp nhận, chi phí draft và tải đang phục vụ.

### Continuous batching

Batch *(chú thích: nhóm mẫu xử lý cùng lúc)* cổ điển đợi chuỗi dài nhất kết thúc. Continuous batching thay yêu cầu đã xong bằng yêu cầu mới ở biên bước giải mã, tránh bỏ trống tài nguyên vì chuỗi ngắn. Bài dẫn Orca và các runtime vLLM, TensorRT-LLM, SGLang. Đo thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* đuôi theo tải thật.

### PagedAttention

vLLM chia cache thành block kích thước cố định, chẳng hạn 16 token trong ví dụ. Bảng khối ánh xạ vị trí logic tới block vật lý. Cách này giảm phân mảnh vì không phải đặt trước một dải liền cho mỗi chuỗi, hỗ trợ chia sẻ tiền tố và copy-on-write cho nhánh sinh. Mức tăng thông lượng phụ thuộc mức lãng phí trước khi dùng block và cách scheduler cấp phát.

![Ô màu là phần ma trận điểm được vật liệu hóa ở khâu minh họa. FlashAttention đi qua các tile và nối softmax trực tuyến.](assets/flash-attention-memory.png)

*Ô màu là phần ma trận điểm được vật liệu hóa ở khâu minh họa. FlashAttention đi qua các tile và nối softmax trực tuyến.*

## Thực hành

![Mỗi bước giữ nguyên các mục trước đó. Q mới vẫn tính điểm với toàn tiền tố hợp lệ.](assets/iso-kv-cache.png)

*Mỗi bước giữ nguyên các mục trước đó. Q mới vẫn tính điểm với toàn tiền tố hợp lệ.*

`code/main.py` minh họa bộ giải mã tính lại, giải mã có cache và softmax theo tile. Tách số lần chiếu K/V khỏi số cặp query–key khi đọc kết quả đếm.

### Bước 1. KV cache

```python
class KVCache:
    def __init__(self, n_layers, n_heads, d_head):
        self.K = [[[] for _ in range(n_heads)] for _ in range(n_layers)]
        self.V = [[[] for _ in range(n_heads)] for _ in range(n_layers)]

    def append(self, layer, head, k, v):
        self.K[layer][head].append(k)
        self.V[layer][head].append(v)

    def read(self, layer, head):
        return self.K[layer][head], self.V[layer][head]
```

Giữ các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* K và V theo token trong danh sách ở mỗi tầng và đầu.

### Bước 2. Tiled softmax

```python
def tiled_softmax_dot(q, K, V, tile=4):
    """Flash-attention-style softmax(qK^T)V with running max/sum."""
    m = float("-inf")
    s = 0.0
    out = [0.0] * len(V[0])
    for start in range(0, len(K), tile):
        k_block = K[start:start + tile]
        v_block = V[start:start + tile]
        scores = [sum(qi * ki for qi, ki in zip(q, k)) for k in k_block]
        new_m = max(m, *scores)
        exp_old = math.exp(m - new_m) if m != float("-inf") else 0.0
        exp_new = [math.exp(sc - new_m) for sc in scores]
        s = s * exp_old + sum(exp_new)
        for j in range(len(out)):
            out[j] = out[j] * exp_old + sum(e * v[j] for e, v in zip(exp_new, v_block))
        m = new_m
    return [o / s for o in out]
```

Giá trị tương đương phép softmax trên toàn hàng rồi nhân V, trong dung sai số. Working set của phần tính tile chỉ cần khối hiện tại và trạng thái gộp; K/V gốc vẫn được giữ hoặc truy cập.

### Bước 3. So trên 100 token

Ví dụ đếm lượt chiếu lại cho từng token tiền tố: $1+2+\cdots+100=5050$. Với cache, mỗi token chỉ chiếu K/V một lần, tổng 100 lượt. Trọng số giữa query mới và toàn bộ tiền tố vẫn tính ở mỗi bước, nên số cặp query–key có cache qua 100 bước vẫn có thể là 5.050.

## Áp dụng

```python
# HuggingFace transformers auto-enables KV cache on decoder-only generate().
from transformers import AutoModelForCausalLM
model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.2-3B",
    attn_implementation="flash_attention_2",  # use FA3 if Hopper
    torch_dtype="bfloat16",
)
# generate() uses KV cache automatically
```

Cài vLLM để thử đường phục vụ:

```bash
pip install vllm
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --tensor-parallel-size 4 \
    --max-model-len 32768 \
    --enable-prefix-caching \
    --kv-cache-dtype fp8
```

Prefix caching tận dụng system prompt, few-shot và tài liệu giống nhau giữa yêu cầu. Dữ liệu cache chỉ tái dùng được khi tiền tố, tham số và cấu hình mô hình tương thích. Đo tỉ lệ trúng và throughput để biết lợi ích với truy vấn thực.

## Đầu ra của bài

Lưu ở `outputs/skill-inference-optimizer.md` để chọn kernel attention, cách lưu cache, lượng tử hóa và giải mã dự đoán.

```markdown
---
name: inference-optimizer
description: Chọn runtime, kernel attention, KV cache, lượng tử hóa và giải mã nhanh cho một hệ suy luận.
version: 1.0.0
phase: 7
lesson: 12
tags: [transformers, inference, flash-attention, kv-cache]
---

Với mô hình, tham số, phần cứng, mức đồng thời, ngữ cảnh tối đa, SLO và throughput, hãy trả về:
1. Runtime. vLLM, SGLang, TensorRT-LLM, llama.cpp hoặc MLX. Nêu lý do theo thiết bị và tác vụ.
2. Attention. FlashAttention 2 cho cấu hình Ampere/Ada, 3 cho Hopper, 4 khi Blackwell và bản cài phù hợp. Ghi fallback.
3. KV cache. Dtype fp16 hoặc fp8 khi hỗ trợ, cấp phát theo trang hay liền, bật prefix caching khi có tiền tố khớp, chia sẻ cache khi lấy mẫu nhiều nhánh.
4. Lượng tử hóa. fp16/bf16, int8 weight-only, AWQ/GPTQ/GGUF tùy backend. Đo trước khi lượng tử hóa activation.
5. Cải tiến bổ sung. EAGLE, Medusa hoặc draft, continuous batching, chunked prefill với prompt dài và prefix caching cho hệ lặp prompt.
Đo chất lượng trước khi dùng KV fp8. Kiểm hỗ trợ forward/backward của đúng phiên bản FlashAttention 4. Tính KV cache ở trên 32K với mô hình 70B không có GQA. Xem prefix caching cho tác tử có system prompt lặp thường xuyên.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/12-kv-cache-flash-attention/outputs/skill-inference-optimizer.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`, đối chiếu đầu ra của hai decoder và ghi khác biệt bộ đếm được dùng.
2. **Vừa.** Tạo prefix cache trên prompt $P $ rồi phân nhánh nhiều câu trả lời. Đo tốc độ khi tái dùng so với mã hóa $ P$ lại mỗi lần.
3. **Khó.** Viết PagedAttention giả lập với block 16 token và danh sách khối rảnh. Khi chuỗi kết thúc, trả block. Mô phỏng 1.000 lượt độ dài khác nhau rồi so phân mảnh với cấp phát liền nhau.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| KV cache | Bộ đệm tiền tố | Lưu K và V của token trước để dùng lại khi sinh mới. |
| HBM | Bộ nhớ chính GPU | High Bandwidth Memory, lưu trọng số và nhiều tensor. |
| SRAM | Bộ nhớ trên chip | Bộ nhớ chia sẻ dung lượng nhỏ và băng thông lớn. |
| FlashAttention | Kernel attention chia tile | Tính attention mà không ghi ma trận điểm toàn phần xuống HBM. |
| Continuous batching | Batch thay đổi theo bước | Thay chuỗi hoàn thành bằng chuỗi mới trong quá trình sinh. |
| PagedAttention | Cache theo khối | Bảng ánh xạ các block KV logic sang block vật lý. |
| Prefix caching | Tái dùng prompt chung | Dùng lại K/V của tiền tố khớp giữa nhiều yêu cầu hoặc nhánh. |
| Speculative decoding | Draft và verify | Dự đoán nhanh nhiều token rồi kiểm với mô hình đích. |

## Đọc thêm

- [Dao et al. (2022). FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness](https://arxiv.org/abs/2205.14135) · FlashAttention và tính toán tối ưu I/O.  
- [Dao (2023). FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning](https://arxiv.org/abs/2307.08691) · FlashAttention-2 và cách chia công việc theo luồng.  
- [Shah et al. (2024). FlashAttention-3: Fast and Accurate Attention with Asynchrony and Low-precision](https://arxiv.org/abs/2407.08608) · FlashAttention-3 với bất đồng bộ và precision thấp.  
- [FlashAttention-4 release notes (Dao-AILab, 2026)](https://github.com/Dao-AILab/flash-attention) · Triển khai và trạng thái hỗ trợ FlashAttention-4.  
- [Kwon et al. (2023). Efficient Memory Management for Large Language Model Serving with PagedAttention](https://arxiv.org/abs/2309.06180) · PagedAttention cho phục vụ LM.  
- [Leviathan et al. (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) · Speculative decoding.  
- [Li et al. (2024). EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty](https://arxiv.org/abs/2401.15077) · EAGLE và dự đoán dựa trên đặc trưng.  
- [Cai et al. (2024). Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads](https://arxiv.org/abs/2401.10774) · Các đầu giải mã Medusa.  
- [vLLM docs — PagedAttention](https://docs.vllm.ai/en/latest/design/kernel/paged_attention.html) · Kernel PagedAttention của vLLM.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/mixture-of-experts) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/scaling-laws)
