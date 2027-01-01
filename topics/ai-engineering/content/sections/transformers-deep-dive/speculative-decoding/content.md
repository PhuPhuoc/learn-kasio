---
schema: 1
id: speculative-decoding
legacyId: phase-07-transformers-deep-dive/16-speculative-decoding
title: Giải mã suy đoán — Nháp, Xác minh, Lặp lại
order: 16
numLabel: "16"
durationMin: 60
type: Xây dựng
language: Python
prereq: Phase 7 · 07 (GPT Causal LM), Phase 7 · 12 (KV Cache & Flash Attention)
summary: "Giải mã tự hồi quy là tuần tự. Mỗi token phải chờ token trước. Giải mã
  suy đoán phá vỡ chuỗi: một mô hình rẻ nháp N token, mô hình đắt xác minh tất
  cả N trong một lượt truyền xuôi. Khi bản nháp đúng, bạn chỉ trả một lượt
  truyền xuôi lớn cho N token sinh."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md
---

## Vấn đề

Một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* 70B lấy mẫu một token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* mất ~30 ms trên H100. Một mô hình nháp 3B mất ~3 ms. Nếu để mô hình 3B nháp trước 5 token, rồi chạy 70B *một lần* để xác minh cả 5, tổng cộng là $5 \times 3 + 30 = 45$ ms cho tối đa 5 token được chấp nhận — so với `5×30 = 150 ms` cho sinh tuần tự. Đó là toàn bộ ý tưởng giải mã suy đoán: đánh đổi một chút bộ nhớ GPU thừa (mô hình nháp) để có độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* giải mã thấp hơn 2–4×.

Mẹo này phải bảo toàn phân phối. Lấy mẫu suy đoán (speculative sampling), do Leviathan et al. (2023) và Chen et al. giới thiệu đồng thời, bảo đảm chuỗi đầu ra có **phân phối y hệt** chuỗi mà mô hình lớn tự sinh ra. Không đánh đổi chất lượng. Chỉ nhanh hơn.

Bốn nhóm cặp nháp-xác minh chi phối suy luận năm 2026:

1. **Suy đoán nguyên bản (Leviathan 2023).** Mô hình nháp riêng (ví dụ Llama 3 1B) + mô hình xác minh (ví dụ Llama 3 70B).
2. **Medusa (Cai 2024).** Nhiều đầu giải mã trên mô hình xác minh dự đoán song song các vị trí `t+1..t+k`. Không cần mô hình nháp riêng.
3. **Họ EAGLE (Li 2024, 2025).** Bản nháp nhẹ tái sử dụng trạng thái ẩn của mô hình xác minh; tỉ lệ chấp nhận tốt hơn nguyên bản; thường 3–4×.
4. **Giải mã lookahead (Fu 2024).** Lặp Jacobi; hoàn toàn không cần mô hình nháp. Tự suy đoán. Ít phổ biến nhưng không phụ thuộc gì thêm.

Mọi hệ thống suy luận sản xuất năm 2026 đều bật giải mã suy đoán theo mặc định. vLLM, TensorRT-LLM, SGLang và llama.cpp đều hỗ trợ ít nhất nguyên bản + EAGLE-2.

## Khái niệm

### Thuật toán cốt lõi

Cho một mô hình xác minh $M_q$ và một mô hình nháp rẻ hơn $M_p$:

1. Gọi $x_1 \ldots x_k$ là tiền tố đã được giải mã.
2. **Nháp**: dùng $M_p$ đề xuất tự hồi quy $d_{k+1}, d_{k+2}, \ldots, d_{k+N}$ với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* nháp $p_1 \ldots p_N$.
3. **Xác minh song song**: chạy $M_q$ một lần trên $x_1 \ldots x_k, d_{k+1}, \ldots, d_{k+N}$, thu được xác suất xác minh $q_1 \ldots q_{N+1}$ cho các vị trí $k+1 \ldots k+N+1$.
4. **Chấp nhận/từ chối từng token nháp từ trái sang phải**: với mỗi $i$, chấp nhận với xác suất $\min(1, q_i(d_i) / p_i(d_i))$.
5. Tại lần từ chối đầu tiên ở vị trí $j$: lấy mẫu $t_j$ từ phân phối "phần dư" $(q_j - p_j)_+$ đã chuẩn hóa. Mọi bản nháp sau $j$ bị bỏ.
6. Nếu chấp nhận cả $N$: lấy mẫu thêm một token $t_{N+1}$ từ $q_{N+1}$ (token thưởng miễn phí).

Mẹo phân phối phần dư là điểm mấu chốt toán học giữ cho đầu ra có phân phối đúng như thể $M_q$ đã tự lấy mẫu từ đầu.

### Điều gì quyết định tốc độ

Gọi $\alpha$ = tỉ lệ chấp nhận kỳ vọng mỗi token nháp. Gọi $c$ = tỉ lệ chi phí nháp trên xác minh. Mỗi bước:

- Sinh thông thường thực hiện 1 lời gọi mô hình lớn mỗi token.
- Suy đoán thực hiện 1 lời gọi mô hình lớn mỗi $(1 - \alpha^{N+1}) / (1 - \alpha) \approx 1/(1-\alpha)$ token khi $\alpha$ cao.

Quy tắc ngón tay cái điển hình ở $\alpha = 0.75$ và $N = 5$: ít hơn 3× số lời gọi mô hình lớn. Chi phí nháp rẻ gấp 5×. Tổng thời gian thực giảm ~2.5×.

**$\alpha$ phụ thuộc vào:**

- Mức độ bản nháp xấp xỉ mô hình xác minh. Cùng họ mô hình / cùng dữ liệu huấn luyện làm tăng $\alpha$ đáng kể.
- Chiến lược giải mã. Nháp tham lam đối với xác minh tham lam: $\alpha$ cao. Lấy mẫu theo nhiệt độ: khó khớp hơn; tỉ lệ chấp nhận giảm.
- Loại công việc. Mã và đầu ra có cấu trúc được chấp nhận nhiều hơn (dễ dự đoán); viết sáng tạo tự do được chấp nhận ít hơn.

### Medusa — nháp mà không cần mô hình nháp

Medusa thay mô hình nháp bằng các đầu ra thêm trên mô hình xác minh. Tại vị trí `t`:

```
shared trunk → hidden h_t
    ├── head_0: predict token at t+1  (standard LM head)
    ├── head_1: predict token at t+2
    ├── head_2: predict token at t+3
    ├── head_3: predict token at t+4
```

Mỗi đầu xuất logits *(chú thích: vector điểm số thô trước khi qua softmax)* riêng. Khi suy luận, bạn lấy mẫu từ mỗi đầu để có một chuỗi ứng viên, rồi xác minh bằng một lượt truyền xuôi dùng cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* dạng cây xét mọi phần tiếp nối ứng viên cùng lúc.

Ưu điểm: không cần mô hình thứ hai. Nhược điểm: thêm tham số huấn luyện được; cần giai đoạn tinh chỉnh có giám sát (~1B token); tỉ lệ chấp nhận thấp hơn một chút so với suy đoán nguyên bản với một bản nháp tốt.

### EAGLE — bản nháp tốt hơn nhờ tái sử dụng trạng thái ẩn

EAGLE-1/2/3 (Li et al., 2024–2025) biến mô hình nháp thành một transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* tí hon (thường 1 lớp) nhận trạng thái ẩn lớp cuối của mô hình xác minh. Vì bản nháp thấy biểu diễn đặc trưng của mô hình xác minh, dự đoán của nó tương quan mạnh với phân phối đầu ra của mô hình xác minh. Tỉ lệ chấp nhận tăng từ ~0.6 (nguyên bản) lên 0.85+.

EAGLE-3 (2025) thêm tìm kiếm cây trên các phần tiếp nối ứng viên. vLLM và SGLang cài sẵn EAGLE-2/3 làm đường suy đoán mặc định cho Llama 3/4 và Qwen 3.

### Vũ điệu KV cache

Bước xác minh đưa $N$ token nháp vào mô hình xác minh trong một lượt truyền xuôi. Điều này kéo dài KV cache của mô hình xác minh thêm $N$ mục. Nếu một số bản nháp bị từ chối, bạn phải cuộn cache lùi về độ dài tiền tố đã được chấp nhận.

Các cài đặt sản xuất (như `--speculative-config` của vLLM, LookaheadDecoder của TensorRT-LLM) xử lý việc này bằng bộ đệm KV nháp. Ghi trước, chốt khi chấp nhận. Về khái niệm không khó, nhưng khá tỉ mỉ.

![Sơ đồ minh họa](assets/draft-verify-tokens.png)

## Xây dựng

Xem `code/main.py`. Chúng ta cài đặt thuật toán lấy mẫu suy đoán cốt lõi (bước từ chối + phân phối phần dư) với:

- Một "mô hình lớn" dùng softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* xác định trên một phân phối viết tay (để có thể kiểm chứng toán chấp nhận bằng giải tích).
- Một "mô hình nháp" là một nhiễu loạn của mô hình lớn.
- Một vòng lặp chấp nhận / từ chối sinh ra cùng phân phối biên như lấy mẫu trực tiếp.

### Bước 1: bước từ chối

```python
def accept_or_reject(q_prob, p_prob, draft_token, u):
    ratio = q_prob / p_prob if p_prob > 0 else float("inf")
    return u < min(1.0, ratio)
```

`u` là một số ngẫu nhiên phân phối đều. `q_prob` là xác suất của mô hình xác minh cho token được nháp. `p_prob` là xác suất của mô hình nháp. Định lý Leviathan nói rằng quyết định Bernoulli này, tiếp theo là lấy mẫu từ phần dư khi từ chối, bảo toàn chính xác phân phối của mô hình xác minh.

### Bước 2: phân phối phần dư

```python
def residual_dist(q, p):
    raw = [max(0.0, qi - pi) for qi, pi in zip(q, p)]
    s = sum(raw)
    return [r / s for r in raw]
```

Trừ `p` khỏi `q` theo từng phần tử, kẹp các giá trị âm về không, chuẩn hóa lại. Lấy mẫu từ phân phối này mỗi khi có từ chối.

### Bước 3: một bước suy đoán

```python
def spec_step(prefix, q_model, p_model, N, rng):
    drafts = []
    p_probs = []
    ctx = list(prefix)
    for _ in range(N):
        p_dist = p_model(ctx)
        d = sample(p_dist, rng)
        drafts.append(d)
        p_probs.append(p_dist[d])
        ctx.append(d)

    q_dists = [q_model(prefix + drafts[:i]) for i in range(N + 1)]

    for i, d in enumerate(drafts):
        u = rng.random()
        q_prob = q_dists[i][d]
        p_prob = p_probs[i]
        if u < min(1.0, q_prob / p_prob if p_prob > 0 else float("inf")):
            prefix = prefix + [d]
        else:
            res = residual_dist(q_dists[i], p_model(prefix))
            prefix = prefix + [sample(res, rng)]
            return prefix
    prefix = prefix + [sample(q_dists[N], rng)]
    return prefix
```

Năm token được chấp nhận → một token thưởng → sáu token được sinh trong một lượt truyền xuôi của mô hình xác minh.

### Bước 4: đo tỉ lệ chấp nhận

Chạy 10,000 bước suy đoán ở các mức chất lượng bản nháp khác nhau. Vẽ tỉ lệ chấp nhận so với phân kỳ KL giữa phân phối nháp và xác minh. Bạn sẽ thấy một quan hệ đơn điệu rõ ràng.

### Bước 5: kiểm chứng tương đương phân phối

Thực nghiệm: biểu đồ tần số token do vòng lặp suy đoán sinh ra phải khớp biểu đồ do lấy mẫu trực tiếp từ mô hình xác minh. Đây là định lý Leviathan trên thực tế. Kiểm định chi-square xác nhận trong phạm vi sai số lấy mẫu.

## Sử dụng

Sản xuất:

```bash
# vLLM with EAGLE
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --speculative-config '{"method": "eagle", "model": "/models/llama-3.1-eagle-70b", "draft_tensor_parallel_size": 1, "num_speculative_tokens": 5}'

# vLLM with vanilla draft model
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --speculative-config '{"method": "draft_model", "model": "meta-llama/Llama-3.2-1B-Instruct", "num_speculative_tokens": 5}'
```

Tính đến giữa năm 2026, TensorRT-LLM có đường Medusa nhanh nhất. `faster-whisper` bọc giải mã suy đoán cho Whisper-large với một bản nháp nhỏ.

**Chọn bản nháp:**

| Chiến lược | Khi nào chọn | Tăng tốc |
|----------|--------------|---------|
| Bản nháp nguyên bản (họ Llama 1B/3B) | Nguyên mẫu nhanh, không huấn luyện | 1.8–2.3× |
| Đầu Medusa | Bạn có thể tinh chỉnh mô hình xác minh | 2–3× |
| EAGLE-2 / 3 | Sản xuất, tốc độ tối đa | 3–4× |
| Lookahead | Không nháp, không huấn luyện, không tham số thêm | 1.3–1.6× |

**Khi nào KHÔNG nên giải mã suy đoán:**

- Sinh một chuỗi chỉ 1–5 token. Chi phí phụ trội chiếm ưu thế.
- Lấy mẫu sáng tạo mạnh / nhiệt độ cao ($\alpha$ giảm).
- Triển khai bị giới hạn bộ nhớ (mô hình nháp thêm VRAM).

## Giao hàng

Xem `outputs/skill-spec-decode-picker.md`. Skill chọn chiến lược giải mã suy đoán (nguyên bản / Medusa / EAGLE / lookahead) và các tham số điều chỉnh (N, nhiệt độ bản nháp) cho một khối công việc suy luận mới.

## Bài tập

1. **Dễ.** Chạy `code/main.py`. Xác nhận phân phối token suy đoán khớp phân phối lấy mẫu trực tiếp của mô hình xác minh trên 50,000 token trong phạm vi chi-square p > 0.05.
2. **Trung bình.** Vẽ biểu đồ tăng tốc (token trên mỗi lượt truyền xuôi mô hình lớn) như một hàm của $N$ với $\alpha = 0.5, 0.7, 0.85$. Xác định $N$ tối ưu cho từng $\alpha$. (Gợi ý: số token kỳ vọng mỗi lời gọi xác minh = $(1 - \alpha^{N+1}) / (1 - \alpha)$.)
3. **Khó.** Cài đặt một Medusa tí hon: lấy GPT tổng kết từ Bài 14, thêm 3 đầu LM phụ dự đoán vị trí t+2, t+3, t+4. Huấn luyện trên tinyshakespeare với loss đa đầu chung. So sánh tỉ lệ chấp nhận với một bản nháp nguyên bản tạo bằng cách cắt bớt chính mô hình đó.
4. **Khó.** Cài đặt cơ chế cuộn lùi: bắt đầu với KV cache tiền tố 10 token, đưa vào 5 token nháp, giả lập từ chối ở vị trí 3. Xác minh các lần đọc cache của bạn khớp đúng "tiền tố + 2 bản nháp đầu được chấp nhận" ở vòng lặp tiếp theo.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Thực ra nó nghĩa là gì |
|------|-----------------|-----------------------|
| Mô hình nháp | "Mô hình rẻ" | Một mô hình nhỏ hơn đề xuất token ứng viên; thường rẻ hơn 10–50× so với mô hình xác minh. |
| Mô hình xác minh | "Mô hình lớn" | Mô hình đích mà ta bảo toàn phân phối; chạy một lần mỗi bước suy đoán. |
| Tỉ lệ chấp nhận ($\alpha$) | "Bản nháp đúng bao thường xuyên" | Xác suất mỗi token mô hình xác minh chấp nhận bản nháp. Thường 0.7–0.9. |
| Phân phối phần dư | "Dự phòng khi từ chối" | `(q - p)_+` đã chuẩn hóa; lấy mẫu từ đây khi từ chối bảo toàn phân phối của mô hình xác minh. |
| Token thưởng | "Token miễn phí" | Khi cả N bản nháp được chấp nhận, lấy mẫu thêm một token từ phân phối bước kế tiếp của mô hình xác minh. |
| Medusa | "Suy đoán không cần nháp" | Nhiều đầu LM trên mô hình xác minh dự đoán song song các vị trí t+1..t+k. |
| EAGLE | "Bản nháp dùng trạng thái ẩn" | Bản nháp transformer tí hon điều kiện hóa trên trạng thái ẩn lớp cuối của mô hình xác minh. |
| Giải mã lookahead | "Lặp Jacobi" | Tự suy đoán dùng vòng lặp điểm bất động; không có mô hình nháp. |
| Chú ý dạng cây | "Xác minh nhiều ứng viên cùng lúc" | Xác minh phân nhánh xét đồng thời một vài phần tiếp nối nháp. |
| Cuộn lùi KV | "Hoàn tác bản nháp bị từ chối" | Bộ đệm KV nháp; chốt khi chấp nhận, bỏ khi từ chối. |

## Đọc thêm

- [Leviathan, Kalman, Matias (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) — thuật toán cốt lõi và định lý tương đương.
- [Chen et al. (2023). Accelerating Large Language Model Decoding with Speculative Sampling](https://arxiv.org/abs/2302.01318) — giới thiệu đồng thời; chứng minh từ chối Bernoulli gọn gàng.
- [Cai et al. (2024). Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads](https://arxiv.org/abs/2401.10774) — bài báo Medusa; xác minh bằng chú ý dạng cây.
- [Li et al. (2024). EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty](https://arxiv.org/abs/2401.15077) — EAGLE-1; bản nháp điều kiện hóa trên trạng thái ẩn.
- [Li et al. (2024). EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees](https://arxiv.org/abs/2406.16858) — EAGLE-2; độ sâu cây động.
- [Li et al. (2025). EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test](https://arxiv.org/abs/2503.01840) — EAGLE-3.
- [Fu et al. (2024). Break the Sequential Dependency of LLM Inference Using Lookahead Decoding](https://arxiv.org/abs/2402.02057) — lookahead, cách tiếp cận không cần bản nháp.
- [vLLM docs — Speculative Decoding](https://docs.vllm.ai/en/latest/features/spec_decode.html) — tài liệu tham chiếu sản xuất kinh điển với cả bốn chiến lược được nối sẵn.
- [SafeAILab / EAGLE reference implementation](https://github.com/SafeAILab/EAGLE) — mã tham chiếu cho EAGLE-1/2/3.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/attention-variants) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive)
