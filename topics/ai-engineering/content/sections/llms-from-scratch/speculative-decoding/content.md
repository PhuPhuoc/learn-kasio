---
schema: 1
id: speculative-decoding
legacyId: phase-10-llms-from-scratch/25-speculative-decoding
title: Giải mã suy đoán và EAGLE
order: 23
numLabel: "25"
durationMin: 75
type: Xây dựng
language: Python (với numpy)
prereq: Phase 10 Bài 12 (Tối ưu hóa suy luận), Phase 10 Bài 04 (Tiền huấn luyện
  Mini-GPT)
summary: "Một LLM tiên tiến để sinh ra một token cần một lượt lan truyền xuôi
  (forward pass) đầy đủ qua hàng tỷ tham số. Lượt lan truyền xuôi đó được cấp
  phát quá mức: phần lớn thời gian, một mô hình nhỏ hơn nhiều có thể đoán đúng
  3-5 token tiếp theo, còn mô hình lớn chỉ cần *xác minh* lời đoán. Khi lời đoán
  đúng, bạn nhận được 5 token với chi phí của một. Giải mã suy đoán (speculative
  decoding, Leviathan et al. 2023) làm cho việc này chính xác, và EAGLE-3 (2025)
  đẩy tỷ lệ chấp nhận lên khoảng 4,5 token mỗi lần xác minh — nhanh hơn 4-5 lần
  với phân phối đầu ra tương đương."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/25-speculative-decoding/docs/en.md
---

## Vấn đề

Thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* giải mã của một mô hình cỡ 70B trên H100 thường là 40-80 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*/giây. Mỗi token đòi hỏi một lượt lan truyền xuôi đầy đủ đọc toàn bộ trọng số mô hình từ HBM. Bạn không thể làm mô hình nhỏ đi mà không thay đổi đầu ra của nó. Bạn không thể tăng kích thước batch *(chú thích: nhóm mẫu xử lý cùng lúc)* vượt quá giới hạn bộ nhớ. Bạn bị kẹt — trừ khi bạn có thể để mô hình xuất ra nhiều hơn một token mỗi lượt lan truyền xuôi.

Sinh tự hồi quy (autoregressive generation) vốn có vẻ tuần tự: `x_{t+1} = sample(p(· | x_{1:t}))`. Nhưng có một cơ hội song song hóa. Nếu bạn có một bộ dự đoán rẻ tiền nói rằng "4 token tiếp theo có lẽ là [a, b, c, d]", bạn có thể xác minh cả 5 vị trí trong **một lượt lan truyền xuôi duy nhất của mô hình lớn** và chấp nhận tiền tố khớp dài nhất.

Leviathan, Kalai, Matias (2023, "Fast Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* from Transformers via Speculative Decoding") đã làm cho việc này chính xác nhờ một luật chấp nhận/từ chối khéo léo, vẫn bảo toàn phân phối lấy mẫu của mô hình đích. Cùng phân phối đầu ra, nhanh hơn 2-4×.

## Khái niệm

### Thiết lập hai mô hình

- **Mô hình đích** `M_p`: mô hình lớn, chậm, chất lượng cao mà bạn thực sự muốn lấy mẫu từ đó. Phân phối: `p(x)`.
- **Mô hình nháp** `M_q`: mô hình nhỏ, nhanh, chất lượng thấp hơn. Phân phối: `q(x)`. Nhỏ hơn 5-30×.

Mỗi bước:

1. Mô hình nháp đề xuất `K` token theo cách tự hồi quy: `x_1, x_2, ..., x_K ~ q`.
2. Mô hình đích chạy MỘT lượt lan truyền xuôi trên tất cả `K+1` vị trí song song, tạo ra `p(x_k)` cho từng token được đề xuất.
3. Chấp nhận/từ chối từng token từ trái sang phải theo luật lấy mẫu từ chối (rejection sampling) đã sửa đổi bên dưới. Chấp nhận tiền tố khớp dài nhất.
4. Nếu có token bị từ chối, lấy mẫu token thay thế từ phân phối hiệu chỉnh và dừng lại. Ngược lại, lấy mẫu một token thưởng từ `p(· | x_1...x_K)`.

Nếu mô hình nháp khớp hoàn hảo với mô hình đích, bạn nhận được K+1 token cho mỗi lượt lan truyền xuôi của mô hình đích. Nếu mô hình nháp sai ngay ở vị trí 1, bạn chỉ nhận được 1 token.

### Luật chính xác

Giải mã suy đoán **tương đương về phân phối với việc lấy mẫu từ p một cách có thể chứng minh được**. Luật từ chối:

```
For each drafted token x_t:
    r ~ Uniform(0, 1)
    if r < p(x_t) / q(x_t):
        accept x_t
    else:
        sample replacement from residual: (p - q)+ / ||(p - q)+||_1
        stop
```

trong đó `(p - q)+` biểu thị phần dương của hiệu theo từng điểm. Khi mô hình nháp và mô hình đích đồng ý (`p ≈ q`), tỷ lệ chấp nhận gần như bằng 1. Khi chúng bất đồng, phân phối dư (residual) được xây dựng sao cho mẫu cuối cùng vẫn chính xác là `p`.

**Trường hợp tham lam (greedy).** Với lấy mẫu temperature=0, chỉ cần kiểm tra `argmax(p) == x_t`. Nếu đúng thì chấp nhận; nếu sai thì xuất `argmax(p)` và dừng lại.

### Tốc độ tăng dự kiến

Nếu tỷ lệ chấp nhận theo từng token của mô hình nháp là `α`, số token dự kiến được tạo ra mỗi lượt lan truyền xuôi của mô hình đích là:

```math
\mathbb{E}[\text{tokens}] = \frac{1 - \alpha^{K+1}}{1 - \alpha} \qquad K = \text{draft length}, \ \alpha \in [0, 1]
```

Tại `α = 0.8, K = 4`: `(1 - 0.8^5)/(1 - 0.8) = 3.36` token mỗi lượt lan truyền xuôi. Một lượt lan truyền xuôi của mô hình đích tốn khoảng `cost_q * K + cost_p` (K bước nháp cộng một lần xác minh của mô hình đích). Nếu `cost_p >> cost_q * K`, tỷ lệ tăng tốc thông lượng là `3.36× / 1 = 3.36×`.

Tham số thực sự duy nhất là `α`, phụ thuộc hoàn toàn vào độ khớp giữa mô hình nháp và mô hình đích. Một mô hình nháp tốt là tất cả.

### Huấn luyện mô hình nháp: Chưng cất

Một mô hình nhỏ ngẫu nhiên làm mô hình nháp kém. Công thức chuẩn là chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* từ mô hình đích:

1. Chọn một kiến trúc nhỏ (~1B cho mô hình đích 70B, ~500M cho mô hình đích 7B).
2. Chạy mô hình đích trên một kho văn bản lớn; lưu lại các phân phối token tiếp theo của nó.
3. Huấn luyện mô hình nháp với phân kỳ KL đối với phân phối của mô hình đích (chứ không phải đối với token đúng chuẩn).

Kết quả: `α` thường là 0,6-0,8 trên mã lập trình, 0,7-0,85 trên hội thoại ngôn ngữ tự nhiên. Tăng tốc 2-3× trong môi trường sản xuất.

### EAGLE: Nháp dạng cây + tái sử dụng đặc trưng

Li, Wei, Zhang, Zhang (2024, "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty") quan sát hai sự kém hiệu quả trong giải mã suy đoán tiêu chuẩn:

1. Mô hình nháp thực hiện K bước tuần tự, mỗi bước đầy đủ toàn bộ tầng. Nhưng mô hình nháp có thể tái sử dụng đặc trưng (trạng thái ẩn) của mô hình đích từ lần xác minh gần nhất — mô hình đích đã tính sẵn các biểu diễn phong phú mà mô hình nháp đang tính lại từ đầu.
2. Mô hình nháp xuất ra một chuỗi tuyến tính. Nếu mô hình nháp có thể xuất ra một *cây* ứng viên (mỗi nút có nhiều lời đoán), một lượt lan truyền xuôi duy nhất của mô hình đích có thể xác minh nhiều đường ứng viên song song nhờ mặt nạ chú ý dạng cây, và chọn nhánh được chấp nhận dài nhất.

Các thay đổi của EAGLE-1:
- Đầu vào của mô hình nháp = trạng thái ẩn cuối cùng của mô hình đích tại vị trí t, chứ không phải token thô.
- Kiến trúc của mô hình nháp = 1 tầng giải mã transformer (không phải một mô hình nhỏ riêng).
- Đầu ra = cây gồm K = 4-8 ứng viên mỗi độ sâu, độ sâu 4-6.

EAGLE-2 (2024) bổ sung cấu trúc cây động: cây mở rộng hơn ở nơi mô hình nháp không chắc chắn và giữ hẹp ở nơi nó tự tin. Điều này nâng `α_effective` mà không tăng chi phí xác minh.

EAGLE-3 (Li et al. 2025, "EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test") loại bỏ sự phụ thuộc cố định vào đặc trưng tầng trên cùng và huấn luyện mô hình nháp với một hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* mới "mô phỏng thời điểm kiểm thử" — mô hình nháp được huấn luyện trên các đầu ra khớp với phân phối lúc kiểm thử của mô hình đích thay vì phân phối huấn luyện ép giáo viên (teacher-forcing). Tỷ lệ chấp nhận tăng từ 0,75 (EAGLE-2) lên 0,82 (EAGLE-3), và số token trung bình mỗi lần xác minh tăng từ 3,0 lên 4,5.

### Xác minh bằng chú ý dạng cây

Khi mô hình nháp xuất ra một cây, mô hình đích xác minh nó trong một lượt lan truyền xuôi duy nhất bằng một **mặt nạ chú ý dạng cây** — một mặt nạ nhân quả mã hóa cấu trúc cây thay vì một đường thẳng. Mỗi token chỉ chú ý đến các tổ tiên của nó trong cây. Lượt xác minh vẫn là một lượt lan truyền xuôi, một phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*; mặt nạ cấu trúc cây tốn thêm chỉ vài mục KV.

```
        root
       /    \
      a      b
     / \    / \
    c  d   e   f
```

Nếu `a, b` là các ứng viên token đầu tiên cạnh tranh nhau và `c, d, e, f` là các ứng viên token thứ hai, cả sáu vị trí được xác minh trong một lượt lan truyền xuôi. Đầu ra là tiền tố dài nhất dọc theo bất kỳ đường được chấp nhận nào.

### Khi nó thắng, khi nó không thắng

**Thắng:**
- Hội thoại / hoàn thành văn bản có nội dung dễ đoán (mã lập trình, tiếng Anh thông dụng, đầu ra có cấu trúc). `α` cao.
- Những thiết lập còn sức tính toán GPU chưa dùng trong quá trình giải mã (pha bị giới hạn bởi bộ nhớ). Nháp dạng cây dùng những FLOPs còn trống.

**Thua / không thắng:**
- Đầu ra có tính ngẫu nhiên cao (văn viết sáng tạo ở temperature cao). `α` giảm về phía `1/|vocab|`.
- Phục vụ theo batch với mức đồng thời rất cao — gom batch đã lấp đầy FLOPs, còn ít chỗ cho xác minh dạng cây.
- Mô hình đích rất nhỏ, nơi mô hình nháp không nhỏ hơn bao nhiêu.

Các đội sản xuất thường báo cáo tăng tốc thời gian thực 2-3× trên hội thoại, 3-5× trên sinh mã và gần như bằng 0 trên văn viết sáng tạo.

![Sơ đồ minh họa](assets/speculative-decoding.png)

## Xây dựng nó

`code/main.py`:

- Một hàm tham chiếu `speculative_decode(target, draft, prompt, K, temperature)` cài đặt luật từ chối chính xác và kiểm chứng rằng nó bảo toàn phân phối của mô hình đích (KL thực nghiệm < 0,01 so với lấy mẫu trực tiếp từ mô hình đích).
- Một bộ nháp dạng cây kiểu EAGLE dựng cây độ sâu K với phân nhánh top-p.
- Một bộ dựng mặt nạ chú ý dạng cây tạo ra mẫu nhân quả đúng cho bộ xác minh.
- Một bộ kiểm tra tỷ lệ chấp nhận chạy cả hai trên một LM nhỏ (chưng cất một GPT-2-small từ mô hình đích GPT-2-medium).

```python
def speculative_step(p_target, q_draft, K, temperature=1.0):
    """One round of speculative decoding. Returns list of accepted tokens."""
    # 1. Draft K tokens
    draft_tokens = []
    q_dists = []
    state = draft_state_init()
    for _ in range(K):
        probs = softmax(q_draft(state) / temperature)
        t = np.random.choice(len(probs), p=probs)
        draft_tokens.append(t)
        q_dists.append(probs)
        state = draft_step(state, t)

    # 2. Target computes p at every drafted position + 1 extra
    p_probs_all = target_forward_batched(p_target, draft_tokens, temperature)

    # 3. Accept/reject left-to-right
    accepted = []
    for k, tok in enumerate(draft_tokens):
        r = np.random.uniform()
        if r < p_probs_all[k][tok] / q_dists[k][tok]:
            accepted.append(tok)
        else:
            residual = np.maximum(p_probs_all[k] - q_dists[k], 0)
            residual /= residual.sum()
            accepted.append(np.random.choice(len(residual), p=residual))
            return accepted
    # 4. All K accepted → sample bonus token from target
    accepted.append(np.random.choice(len(p_probs_all[-1]), p=p_probs_all[-1]))
    return accepted
```

## Sử dụng nó

- **vLLM** và **SGLang** cung cấp giải mã suy đoán như một tính năng hạng nhất. Trong vLLM, truyền cho `--speculative-config` một đối tượng JSON với `method`, `model` và `num_speculative_tokens`; EAGLE-3 là `"method": "eagle3"`.
- **NVIDIA TensorRT-LLM** hỗ trợ cây Medusa và EAGLE gốc.
- **Các mô hình nháp tham khảo**: `Qwen/Qwen3-0.6B` (nháp cho Qwen3-32B), `meta-llama/Llama-3.2-1B-Instruct` (nháp cho Llama 3.x 70B).
- **Đầu Medusa** (Cai et al. 2024, "Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads"): thay vì một mô hình nháp, thêm K đầu dự đoán song song vào chính mô hình đích. Dễ triển khai hơn, tỷ lệ chấp nhận hơi thấp hơn EAGLE.

## Giao nộp nó

Bài này tạo ra `outputs/skill-speculative-tuning.md` — một kỹ năng phân tích khối lượng công việc của mô hình đích và chọn: mô hình nháp, K (độ dài nháp), độ rộng cây, temperature, và khi nào nên quay về giải mã thường.

## Bài tập

1. Cài đặt luật từ chối chính xác và kiểm chứng nó bằng thực nghiệm. Chạy 10K mẫu qua `speculative_decode` và qua lấy mẫu trực tiếp từ mô hình đích; tính khoảng cách TV giữa hai phân phối đầu ra. Phải < 0,01.

2. Tính công thức tăng tốc. Với `α` và `K` cố định, vẽ số token dự kiến mỗi lượt lan truyền xuôi của mô hình đích. Tìm $K $ tối ưu cho $\alpha \in \lbrace 0.5, 0.7, 0.9 \rbrace$.

3. Huấn luyện một mô hình nháp tí hon. Lấy một mô hình đích GPT-2 124M và chưng cất một mô hình nháp GPT-2 30M trên 100M token với mất mát KL. Đo `α` trên văn bản giữ lại. Dự kiến: 0,6-0,7.

4. Cài đặt nháp dạng cây kiểu EAGLE. Thay vì một chuỗi, cho mô hình nháp xuất ra top-3 nhánh ở mỗi độ sâu. Dựng mặt nạ chú ý dạng cây. Kiểm chứng mô hình đích chấp nhận nhánh đúng dài nhất.

5. Đo các chế độ thất bại. Chạy giải mã suy đoán ở temperature=1,5 (tính ngẫu nhiên cao). Cho thấy α sụp đổ và thuật toán chậm hơn giải mã thường do chi phí phụ trội của mô hình nháp.

## Thuật ngữ chính

| Thuật ngữ | Cách người ta hay gọi | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Mô hình đích | "Mô hình lớn" | Mô hình chậm, chất lượng cao mà bạn muốn lấy mẫu từ đó (phân phối p) |
| Mô hình nháp | "Bộ suy đoán" | Bộ dự đoán nhỏ, nhanh (phân phối q); nhỏ hơn 5-30x |
| K / độ dài nháp | "Nhìn trước" | Số token được suy đoán mỗi lượt xác minh |
| α / tỷ lệ chấp nhận | "Tỷ lệ trúng" | Xác suất theo từng token rằng đề xuất của mô hình nháp được chấp nhận |
| Luật từ chối chính xác | "Phép thử chấp nhận" | Phép so sánh r < p/q bảo toàn phân phối của mô hình đích |
| Phân phối dư | "p-q đã hiệu chỉnh" | (p - q)+ / ||(p - q)+||_1, phân phối để lấy mẫu khi bị từ chối |
| Nháp dạng cây | "Suy đoán phân nhánh" | Mô hình nháp xuất ra một cây ứng viên, được xác minh trong một lượt với mặt nạ chú ý có cấu trúc cây |
| Mặt nạ chú ý dạng cây | "Mặt nạ cấu trúc" | Mặt nạ nhân quả mã hóa cấu trúc cây để mỗi nút chỉ chú ý đến các tổ tiên của nó |
| Đầu Medusa | "Đầu song song" | K đầu dự đoán phụ trên chính mô hình đích; không có mô hình nháp riêng |
| Tái sử dụng đặc trưng EAGLE | "Nháp trạng thái ẩn" | Đầu vào của mô hình nháp là trạng thái ẩn cuối cùng của mô hình đích, không phải token thô, thu nhỏ mô hình nháp |
| Mất mát mô phỏng thời điểm kiểm thử | "Huấn luyện EAGLE-3" | Huấn luyện mô hình nháp trên các đầu ra khớp với phân phối lúc kiểm thử của mô hình đích, không dùng ép giáo viên |

## Đọc thêm

- [Leviathan, Kalai, Matias, 2023 — "Fast Inference from Transformers via Speculative Decoding"](https://arxiv.org/abs/2211.17192) — luật từ chối chính xác và phân tích tăng tốc lý thuyết
- [Chen, Borgeaud, Irving et al., 2023 — "Accelerating Large Language Model Decoding with Speculative Sampling"](https://arxiv.org/abs/2302.01318) — bài báo lấy mẫu suy đoán đồng thời tại DeepMind
- [Cai, Li, Geng, Wang, Wang, Zhu, Dao, 2024 — "Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads"](https://arxiv.org/abs/2401.10774) — phương án thay thế mô hình nháp bằng các đầu song song
- [Li, Wei, Zhang, Zhang, 2024 — "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty"](https://arxiv.org/abs/2401.15077) — tái sử dụng đặc trưng và nháp dạng cây
- [Li et al., 2024 — "EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees"](https://arxiv.org/abs/2406.16858) — cấu trúc cây động
- [Li et al., 2025 — "EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test"](https://arxiv.org/abs/2503.01840) — khớp thời điểm huấn luyện với thời điểm kiểm thử
- [Fu, Haotian, Peng et al., 2024 — "Break the Sequential Dependency of LLM Inference Using Lookahead Decoding"](https://arxiv.org/abs/2402.02057) — giải mã Jacobi/lookahead, một phương án thay thế không cần bộ suy đoán

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/async-hogwild-inference) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/gradient-checkpointing)
