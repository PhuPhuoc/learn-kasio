---
schema: 1
id: speculative-decoding-eagle3
legacyId: phase-10-llms-from-scratch/15-speculative-decoding-eagle3
title: Giải mã suy đoán và EAGLE-3
order: 15
numLabel: "15"
durationMin: 75
type: Xây dựng
language: Python (stdlib)
prereq: Phase 7 · 16 (toán giải mã suy đoán), Phase 10 · 12 (tối ưu suy luận)
summary: "Phase 7 · Bài 16 đã chứng minh phần toán: quy tắc loại bỏ Leviathan
  bảo toàn chính xác phân phối của verifier. Bài này là góc nhìn từ stack huấn
  luyện của giải mã suy đoán production năm 2026. EAGLE-3 biến mô hình nháp
  (draft model) từ một xấp xỉ rẻ tiền thành một mạng nhỏ được xây dựng chuyên
  biệt, huấn luyện trên chính các trạng thái ẩn (hidden state) của verifier, rồi
  thêm một vòng lặp kiểm thử trong lúc huấn luyện (training-time test) để căn
  chỉnh phân phối huấn luyện và phân phối suy luận. Kết quả: tăng tốc đầu cuối
  3× đến 6,5×, tỷ lệ chấp nhận trên mỗi token vượt 0,9 với chat, và không có
  đánh đổi về phân phối. Mọi stack suy luận production năm 2026 đều dùng nó mặc
  định."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md
---

## Mục tiêu học tập

- Phát biểu định lý Leviathan trong một câu và chứng minh rằng vòng lặp suy đoán sinh ra các mẫu có cùng phân phối với việc lấy mẫu trực tiếp từ verifier.
- Trình bày tiến trình hai năm từ giải mã suy đoán cơ bản (Leviathan 2023) qua EAGLE, EAGLE-2 và EAGLE-3, và nêu đúng giới hạn mà từng bước đã loại bỏ.
- Tính mức tăng tốc kỳ vọng từ tỷ lệ chấp nhận `α` và tỷ lệ chi phí nháp/verifier `c`, và chọn độ dài nháp `N` tối ưu cho từng chế độ.
- Cài đặt toàn bộ vòng lặp suy đoán từ đầu: nháp, xác minh, lấy mẫu loại bỏ từ phần dư, cuộn lại KV cache khi bị loại bỏ, phát ra token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thưởng khi chấp nhận toàn bộ.

## Vấn đề

Giải mã tự hồi quy (autoregressive) trên một mô hình 70B chạy ở khoảng 35 token mỗi giây trên H100. GPU còn xa mới bão hòa. Băng thông bộ nhớ là giới hạn: mỗi token phải nạp 70B trọng số từ HBM, làm một bước số học và sinh ra một số thực. Các đơn vị tính toán phần lớn nằm không.

Giải mã suy đoán biến bài toán đó thành một bài toán thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* mà bạn có thể thực sự giải được. Một mô hình nháp rẻ tiền đề xuất `N` token trong `N` lượt truyền xuôi nhỏ. Verifier chạy một lần trên tiền tố cộng toàn bộ `N` token nháp. Nếu phân phối của verifier tại vị trí `i` đồng ý với bản nháp (theo một nghĩa thống kê mà ta sẽ làm rõ), ta chấp nhận; nếu không, ta loại bỏ và lấy mẫu một sự hiệu chỉnh từ phân phối phần dư. Một lượt truyền xuôi lớn của mô hình lớn sinh ra tới `N+1` token được chấp nhận thay vì một token.

Định lý quan trọng là Leviathan, Kalman, Matias (ICML 2023): phân phối đầu ra giống hệt với phân phối mà việc lấy mẫu trực tiếp từ verifier sẽ tạo ra. Không phải gần đúng. Mà giống hệt. Đây chính là lý do toàn bộ vì sao giải mã suy đoán chấp nhận được trong production — nó là tối ưu độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* thuần túy, không đánh đổi chất lượng.

Phase 7 · Bài 16 cho bạn phần toán. Bài này cho bạn stack huấn luyện. Một bản nháp tốt đáng giá gấp đôi mức tăng tốc so với một bản nháp rẻ tiền. EAGLE, EAGLE-2 và EAGLE-3 (Li et al., 2024–2025) đã biến "nháp = phiên bản nhỏ hơn của cùng mô hình" thành một kỷ luật kỹ thuật chính xác. Các máy chủ suy luận production năm 2026 mặc định dùng EAGLE-3.

## Khái niệm

### Bất biến: lấy mẫu loại bỏ Leviathan

Gọi `p(t)` là phân phối của bản nháp cho token kế tiếp với một tiền tố, và `q(t)` là phân phối của verifier. Lấy mẫu một token nháp `d ~ p`. Chấp nhận với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* `min(1, q(d) / p(d))`. Khi bị loại bỏ, lấy mẫu từ phân phối phần dư `(q - p)_+ / ||(q - p)_+||_1`. Các mẫu thu được có phân phối theo `q`. Điều này đúng bất kể `p` tệ đến mức nào — `p` càng tệ thì ta càng loại bỏ nhiều, nhưng đầu ra vẫn chính xác.

Xếp `N` lời gọi như vậy liên tiếp bằng một lượt truyền xuôi của verifier trên `prefix + d_1 + ... + d_N`. Verifier trả về đồng thời `q_1, q_2, ..., q_{N+1}`. Đi từ trái sang phải. Tại lần loại bỏ đầu tiên ở vị trí `j`, lấy mẫu từ `residual(q_j, p_j)` và dừng. Nếu chấp nhận toàn bộ, lấy mẫu thêm một token thưởng từ `q_{N+1}`.

### Điều quyết định mức tăng tốc

Gọi `α` là tỷ lệ chấp nhận kỳ vọng trên mỗi token được nháp. Gọi `c = cost(draft) / cost(verifier)` là tỷ lệ chi phí. Số token được chấp nhận kỳ vọng trên mỗi lượt truyền xuôi của verifier là:

```math
\mathbb{E}[\text{accepted}] = \frac{1 - \alpha^{N+1}}{1 - \alpha}
```

Tổng thời gian thực kỳ vọng trên mỗi token được chấp nhận là `(N * c + 1) / E[accepted]`. Cực tiểu hóa biểu thức đó theo `N` và bạn có điểm ngọt. Với `α = 0.8, c = 0.05`: `N` tối ưu khoảng 5–7, mức tăng tốc là 3,2×. Với `α = 0.95, c = 0.02`: `N` tối ưu khoảng 8–10, mức tăng tốc chạm 5×.

Đòn bẩy lớn nhất là `α`. Đi từ `α = 0.6` (nháp cơ bản) đến `α = 0.9` (EAGLE-3) với `N = 5` cố định đưa bạn từ 2,2 token được chấp nhận kỳ vọng trên mỗi lượt truyền xuôi của verifier lên 4,1. Thông lượng gần gấp đôi từ cùng một verifier.

### Tiến trình hai năm

**Giải mã suy đoán cơ bản (Leviathan, 2023).** Mô hình nháp là một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* nhỏ hơn, huấn luyện độc lập, cùng họ với verifier. Dễ lắp nối, `α ≈ 0.6`, mức tăng tốc tốt nhất khoảng 2×.

**EAGLE-1 (Li et al., 2024).** Bản nháp là một transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* rất nhỏ — thường một hoặc hai lớp — nhận trạng thái ẩn lớp cuối của verifier làm đầu vào và dự đoán trực tiếp token kế tiếp. Vì bản nháp nhìn thấy biểu diễn đặc trưng của verifier, phân phối của nó gần với phân phối của verifier hơn nhiều. `α` leo lên 0,7–0,8.

**EAGLE-2 (Li et al., 2024).** Thêm cây nháp động: thay vì đề xuất một chuỗi `N` token duy nhất, đề xuất một cây nhỏ các ứng viên, chấm điểm từng ứng viên bằng verifier trong một lượt truyền xuôi (cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* dạng cây, tree attention), và đi theo đường có xác suất cao nhất. Độ dài nháp trở nên thích ứng theo từng bước. `α` trên mỗi token của đường được chấp nhận tăng vượt 0,85.

**EAGLE-3 (Li et al., 2025, NeurIPS).** Thêm hai thay đổi. Thứ nhất, bỏ hoàn toàn mất mát dự đoán đặc trưng — EAGLE-1/2 huấn luyện bản nháp khớp với trạng thái ẩn của verifier, điều này giới hạn mức độ hữu ích của dữ liệu. EAGLE-3 huấn luyện trực tiếp trên việc dự đoán token. Thứ hai, kiểm thử trong lúc huấn luyện (training-time test, TTT): khi huấn luyện bản nháp, đưa chính các dự đoán trước đó của bản nháp trở lại làm đầu vào qua nhiều bước, giống hệt cách nó hoạt động khi suy luận. Điều này căn chỉnh phân phối huấn luyện và kiểm thử, đồng thời ngăn tích lũy sai số. Mức tăng tốc đo được: tới 6,5× với chat, cải thiện thông lượng 38% ở batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 64 trong SGLang trên H100.

### Cuộn lại KV cache

Xác minh mở rộng KV cache của verifier thêm `N` mục trong một lượt. Nếu việc loại bỏ xảy ra tại vị trí `j`, nội dung cache vượt quá vị trí `j-1` giờ đã sai. Hai cách cài đặt phổ biến: ghi vào bộ đệm tạm và chốt lại khi chấp nhận (vLLM, TensorRT-LLM), hoặc giữ một KV cache vật lý cộng với một độ dài logic và cắt bớt khi bị loại bỏ. Dù cách nào, chi phí cuộn lại chỉ là số byte mỗi lớp mỗi head, không đáng kể so với chi phí truyền xuôi.

Với tìm kiếm cây của EAGLE-2, verifier chạy cơ chế chú ý với một mask phi nhân quả tôn trọng cấu trúc cây. Việc kỹ thuật khá rắc rối nhưng phép tính là một lời gọi flash-attention tiêu chuẩn với mask tùy chỉnh.

### Kiến trúc nháp năm 2026

| Chiến lược | Loại nháp | `α` | Tăng tốc | Chi phí huấn luyện |
|----------|-----------|-----|---------|---------------|
| Cơ bản | LLM nhỏ riêng biệt | 0,55-0,70 | 1,8-2,3× | Không (dùng lại mô hình nhỏ có sẵn) |
| Medusa | Thêm head LM trên verifier | 0,65-0,75 | 2-3× | ~1B token SFT |
| EAGLE-1 | Transformer 1 lớp trên trạng thái ẩn | 0,70-0,80 | 2,5-3× | ~60B token |
| EAGLE-2 | EAGLE-1 + cây nháp động | 0,80-0,88 | 3-4× | ~60B token |
| EAGLE-3 | Kết hợp đặc trưng nhiều lớp + TTT | 0,88-0,92 | 3,5-6,5× | ~60-200B token |
| Lookahead | Không nháp (lặp Jacobi) | Không áp dụng | 1,3-1,6× | Không |

Trong production năm 2026: vLLM và SGLang mặc định dùng EAGLE-3 khi có sẵn, nếu không thì EAGLE-2. TensorRT-LLM có đường Medusa nhanh nhất cho các mô hình công khai của Meta và NVIDIA. llama.cpp tặng kèm bản nháp cơ bản cho các triển khai CPU.

![Sơ đồ minh họa](assets/l5-spec-decode-eagle.png)

## Xây dựng

Xem `code/main.py`. Đây là toàn bộ vòng lặp suy đoán Leviathan với đủ các phần: nháp N token, lượt song song của verifier, loại bỏ theo từng vị trí, lấy mẫu phần dư, token thưởng, cuộn lại KV và xác minh thực nghiệm rằng phân phối đầu ra khớp với lấy mẫu trực tiếp từ `q`.

### Bước 1: quy tắc loại bỏ

```python
def accept(q_prob, p_prob, u):
    if p_prob <= 0:
        return True
    return u < min(1.0, q_prob / p_prob)
```

### Bước 2: phân phối phần dư

```python
def residual(q, p):
    raw = [max(0.0, qi - pi) for qi, pi in zip(q, p)]
    s = sum(raw)
    if s == 0:
        return list(q)
    return [r / s for r in raw]
```

### Bước 3: một bước suy đoán đầy đủ

Hàm `spec_step` nháp `N` token từ `p`, rồi xác minh tất cả chúng trong một phép đánh giá `q` song song. Với mỗi token được nháp, nó áp dụng quy tắc loại bỏ, và tại lần loại bỏ đầu tiên nó lấy mẫu sự hiệu chỉnh từ phần dư. Nếu mọi thứ được chấp nhận, nó phát ra một token thưởng từ `q_{N+1}`.

### Bước 4: sổ sách cuộn lại KV

Bộ mô phỏng theo dõi một `kv_length` logic cho mỗi worker. Khi chấp nhận `k` token nháp, `kv_length += k`. Khi bị loại bỏ tại vị trí `j`, cache đã được ghi vượt quá `j`, nhưng độ dài logic được đặt thành `prefix_length + j + 1` — một vị trí sau token hiệu chỉnh. Các lần đọc tiếp theo cắt theo độ dài logic.

### Bước 5: kiểm tra Leviathan

Chạy 50.000 bước suy đoán. Đếm phân phối thực nghiệm của các token được chấp nhận. So sánh với 50.000 mẫu trực tiếp từ `q`. Thống kê chi-square phải thấp hơn đáng kể giá trị tới hạn. Định lý đúng trong thực tế.

### Bước 6: tăng tốc so với α

Quét chất lượng nháp bằng cách làm nhiễu `p` lệch khỏi `q` với các biên độ khác nhau. Đo `α`, rồi vẽ số token kỳ vọng trên mỗi lời gọi verifier như một hàm của `α` và `N`. Mã in ra một bảng cho thấy chất lượng nháp tầm cỡ EAGLE-3 (`α ≈ 0.9`) mở khóa 4–5 token trên mỗi lời gọi verifier.

## Sử dụng

`vllm serve` cấp production với EAGLE-3:

```bash
vllm serve meta-llama/Llama-3.3-70B-Instruct \
  --speculative-config '{
    "model": "yuhuili/EAGLE3-LLaMA3.3-Instruct-70B",
    "num_speculative_tokens": 5,
    "method": "eagle3"
  }'
```

SGLang với EAGLE-3 ở batch 64 trên H100: thông lượng cao hơn khoảng 1,38× so với giải mã cơ bản ở batch 64, theo bài báo EAGLE-3.

Khi nào nên dùng giải mã suy đoán:

- Bất kỳ workload chat tương tác nào mà độ trễ p50 quan trọng hơn thông lượng đỉnh.
- Sinh mã và đầu ra có cấu trúc (JSON, SQL). `α` vượt 0,9 vì phân phối mục tiêu rất dễ dự đoán.
- Sinh văn bản dài (hàng nghìn token). Mức tăng tốc biên vẫn tiếp tục có lời.

Khi nào không nên:

- Mô hình rất nhỏ (< 3B). Bản nháp không rẻ hơn verifier là bao.
- Triển khai CPU batch-1 rất nhỏ. Chi phí bộ nhớ của mô hình nháp có thể không đáng.
- Lấy mẫu sáng tạo ở nhiệt độ rất cao, nơi `α` sụp đổ.

## Phát hành

Bài này tạo ra `outputs/skill-eagle3-tuner.md`. Cho một workload suy luận (mô hình, kích thước batch, độ trễ mục tiêu, hồ sơ tác vụ), nó đề xuất một chiến lược giải mã suy đoán và các tham số tinh chỉnh (họ nháp, `N`, độ sâu cây, chuyển chế độ theo nhiệt độ).

## Bài tập

1. Chạy `code/main.py`. Xác nhận thống kê chi-square trong phép kiểm tra phân phối Leviathan luôn dưới giá trị tới hạn 95% trên 50.000 mẫu.

2. Quét `N` từ 1 đến 10 với `α` giữ ở 0,9 và `c` giữ ở 0,04. Vẽ số token kỳ vọng trên mỗi lời gọi verifier và thời gian thực tế trên mỗi token. Tìm `N` tối thiểu hóa thời gian thực. Giải thích hình dạng của đường cong.

3. Sửa mã để mô phỏng tìm kiếm cây của EAGLE-2: tại mỗi bước, bản nháp đề xuất một cây có dạng `[2, 2, 2]` (tám đường ứng viên). Verifier chạy một lần, và đường được chấp nhận có xác suất cao nhất thắng. Tính `α` trên mỗi lá và tổng số token trên mỗi lời gọi verifier. So sánh với giải mã suy đoán chuỗi tuyến tính ở cùng chi phí tính toán.

4. Cài đặt một bộ mô phỏng cuộn lại KV theo batch cho hai chuỗi đồng thời. Chuỗi A chấp nhận toàn bộ nháp; chuỗi B bị loại bỏ tại vị trí 2. Chứng minh rằng `kv_length` đúng được cập nhật cho từng chuỗi và không có công việc nào bị lãng phí.

5. Đọc Mục 4 của bài báo EAGLE-3 (Training-Time Test). Giải thích trong hai câu vì sao huấn luyện nháp ngây thơ không có TTT mắc độ lệch phơi nhiễm (exposure bias), và vì sao đưa chính dự đoán của bản nháp vào trong quá trình huấn luyện lại khắc phục được điều đó. Liên hệ điều này với tài liệu về scheduled sampling trong seq2seq.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thật sự |
|------|----------------|------------------------|
| Quy tắc Leviathan | "min(1, q chia p)" | Chấp nhận/loại bỏ Bernoulli với xác suất `min(1, q(d)/p(d))`, bảo toàn chính xác phân phối của verifier khi bạn lấy mẫu từ phần dư lúc bị loại bỏ |
| Phân phối phần dư | "(q trừ p) cộng, chuẩn hóa" | `(q - p)_+` kẹp tại 0 và chuẩn hóa lại — phân phối đúng để lấy mẫu khi bị loại bỏ |
| Tỷ lệ chấp nhận α | "bản nháp đúng bao thường xuyên" | Xác suất thành công Bernoulli theo từng token kỳ vọng dưới quy tắc loại bỏ; chi phối toàn bộ toán tăng tốc |
| EAGLE-1 | "nháp dùng trạng thái ẩn" | Bản nháp transformer tí hon điều kiện trên trạng thái ẩn lớp cuối của verifier (Li et al., 2024) |
| EAGLE-2 | "cây nháp động" | EAGLE-1 cộng một cây các phần tiếp nối ứng viên được chấm điểm bằng tree attention trong một lượt verifier |
| EAGLE-3 | "kiểm thử trong lúc huấn luyện" | Bỏ mất mát dự đoán đặc trưng, huấn luyện trên dự đoán token trực tiếp với bản nháp tự đưa đầu ra của nó vào khi huấn luyện |
| Kiểm thử trong lúc huấn luyện (TTT) | "cách chữa exposure bias" | Chạy bản nháp một cách tự hồi quy trong lúc huấn luyện để phân phối đầu vào huấn luyện và kiểm thử khớp nhau — tương đương trực tiếp của scheduled sampling |
| Cuộn lại KV | "hoàn tác các nháp bị loại" | Sổ sách đặt lại KV cache của verifier về độ dài tiền tố được chấp nhận sau khi bị loại bỏ |
| Token thưởng | "token miễn phí" | Khi cả `N` nháp đều được chấp nhận, lấy mẫu thêm một token từ `q_{N+1}` không tốn thêm chi phí verifier |
| Tree attention | "xác minh nhiều ứng viên cùng lúc" | Cơ chế chú ý với mask phi nhân quả tôn trọng cấu trúc của cây nháp; tính `q_i` cho mọi nút trong cây trong một lượt truyền xuôi |

## Đọc thêm

- [Leviathan, Kalman, Matias — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192, ICML 2023)](https://arxiv.org/abs/2211.17192) — bài báo nền tảng và định lý tương đương
- [Chen et al. — Accelerating Large Language Model Decoding with Speculative Sampling (arXiv:2302.01318)](https://arxiv.org/abs/2302.01318) — giới thiệu đồng thời độc lập với một chứng minh gọn gàng
- [Li et al. — EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty (arXiv:2401.15077)](https://arxiv.org/abs/2401.15077) — EAGLE-1, bản nháp điều kiện trên trạng thái ẩn
- [Li et al. — EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees (arXiv:2406.16858)](https://arxiv.org/abs/2406.16858) — tìm kiếm cây động
- [Li et al. — EAGLE-3: Scaling up Inference Acceleration via Training-Time Test (arXiv:2503.01840, NeurIPS 2025)](https://arxiv.org/abs/2503.01840) — mặc định production năm 2026
- [Cai et al. — Medusa: Multiple Decoding Heads (arXiv:2401.10774)](https://arxiv.org/abs/2401.10774) — cách tiếp cận thay thế không cần bản nháp
- [vLLM Speculative Decoding documentation](https://docs.vllm.ai/en/latest/features/spec_decode.html) — tài liệu tham chiếu production chuẩn với đủ các chiến lược đã lắp nối

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/open-models-architecture-walkthroughs) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/differential-attention-v2)
