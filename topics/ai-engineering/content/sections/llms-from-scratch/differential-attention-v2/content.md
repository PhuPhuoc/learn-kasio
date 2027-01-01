---
schema: 1
id: differential-attention-v2
legacyId: phase-10-llms-from-scratch/16-differential-attention-v2
title: Differential Attention (V2)
order: 16
numLabel: "16"
durationMin: 60
type: Xây dựng
language: Python (stdlib)
prereq: Phase 7 · 02 (tự chú ý), Phase 7 · 15 (các biến thể cơ chế chú ý ),
  Phase 10 · 14 (khảo sát kiến trúc)
summary: "Cơ chế chú ý softmax rải một lượng xác suất nhỏ lên mọi token không
  khớp. Trên 100k token, nhiễu đó cộng dồn và nhấn chìm tín hiệu. Differential
  Transformer (Ye et al., ICLR 2025) khắc phục điều này bằng cách tính cơ chế
  chú ý như hiệu của hai softmax, trừ đi sàn nhiễu dùng chung. DIFF V2
  (Microsoft, tháng 1 năm 2026) là bản viết lại cho stack production: độ trễ
  giải mã khớp với Transformer cơ sở, không cần kernel tùy chỉnh, tương thích
  FlashAttention. Bài này đi từ V1 đến V2 từ đầu đến cuối, kèm một cài đặt đồ
  chơi hoạt động được của phép hiệu mà bạn có thể chạy bằng Python stdlib."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md
---

## Mục tiêu học tập

- Phát biểu chính xác vì sao cơ chế chú ý softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* có một sàn nhiễu và vì sao nó tăng theo độ dài ngữ cảnh.
- Suy ra công thức differential attention và giải thích vì sao phép trừ khử thành phần nhiễu dùng chung trong khi vẫn giữ tín hiệu.
- Trình bày khác biệt từ V1 đến V2: điều gì nhanh hơn, điều gì đơn giản hơn, điều gì ổn định hơn, và vì sao mỗi thay đổi là cần thiết cho tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* production.
- Cài đặt differential attention từ đầu bằng Python thuần và xác minh thực nghiệm tính chất khử nhiễu trên một truy vấn tổng hợp tín hiệu cộng nhiễu.

## Vấn đề

Cơ chế chú ý softmax tiêu chuẩn có một tính chất toán học biến thành cơn đau đầu vận hành ở quy mô lớn. Với một truy vấn `q`, trọng số chú ý là `softmax(qK^T / sqrt(d))`. Softmax không bao giờ có thể sinh ra số 0 chính xác: mọi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* không khớp đều nhận một khối dương. Khối dư đó là nhiễu, và nó tăng theo độ dài ngữ cảnh. Ở 128k token, kể cả khi mỗi token không khớp chỉ nhận 0,0001% xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*, 127.999 token gộp lại đóng góp khoảng 13% tổng. Mô hình phải học cách tránh một sàn nhiễu vốn tăng theo ngữ cảnh.

Về mặt thực nghiệm, điều này thể hiện thành sự giao thoa giữa các head chú ý: trích dẫn bịa trong RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* ngữ cảnh dài, lỗi "lạc giữa" (lost-in-the-middle) trên các tác vụ truy xuất 100k token, và suy giảm độ chính xác tinh tế trên các bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* needle-in-haystack vượt 32k. Bài báo Differential Transformer (arXiv:2410.05258, ICLR 2025) đo khoảng cách: DIFF Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* đạt perplexity thấp hơn, độ chính xác ngữ cảnh dài cao hơn, và ít ảo giác hơn so với các mô hình cơ sở cùng kích thước.

DIFF V1 có ba vấn đề khiến nó không vào được các pipeline tiền huấn luyện tiên phong. Value cache của nó phải được nạp hai lần mỗi bước giải mã, nó cần kernel CUDA tùy chỉnh làm hỏng tương thích FlashAttention, và RMSNorm theo từng head của nó gây mất ổn định cho huấn luyện dài hạn ở quy mô 70B trở lên. DIFF V2 (blog unilm của Microsoft, 20 tháng 1 năm 2026) sửa cả ba. Bài này đi qua cả hai phiên bản, xây dựng toán tử hiệu và đánh giá khử nhiễu trên một truy vấn đồ chơi.

## Khái niệm

### Sàn nhiễu của softmax

Với một truy vấn `q` và các khóa `K = [k_1, ..., k_N]`, trọng số chú ý là:

```math
w_i = \frac{\exp(q \cdot k_i / \sqrt{d})}{\sum_j \exp(q \cdot k_j / \sqrt{d})}
```

Không `w_i` nào bằng 0. Nếu `k_i` hoàn toàn không liên quan đến `q`, điểm `q . k_i` không phải 0 — nó dao động quanh 0 với phương sai `||q||^2 / d`. Sau chuẩn hóa softmax, mỗi token không liên quan vẫn đóng góp `O(1/N)` vào tổng có trọng số. Tổng đóng góp của các token không liên quan là `O((N-1)/N) = O(1)` — không hề nhỏ.

Điều mô hình muốn là thứ gì đó giống top-k cứng: trọng số cao trên các token khớp, trọng số gần bằng 0 ở mọi nơi khác. Softmax quá mượt để làm việc đó trực tiếp.

### Ý tưởng hiệu

Tách các phép chiếu Q và K của mỗi head thành hai: $Q = (Q_1, Q_2)$ và $ K = (K_1, K_2)$. Tính hai bản đồ chú ý:

```math
\begin{aligned}
A_1 &= \mathop{\mathrm{softmax}}(Q_1 K_1^T / \sqrt{d}) \\
A_2 &= \mathop{\mathrm{softmax}}(Q_2 K_2^T / \sqrt{d})
\end{aligned}
```

Đầu ra:

```math
\mathop{\mathrm{DiffAttn}} = (A_1 - \lambda \cdot A_2) V
```

Phép trừ khử bất kỳ phân phối nhiễu nào mà hai bản đồ chia sẻ. Nếu cả hai bản đồ có trọng số gần đều trên 127k token không liên quan (chúng sẽ như vậy khi khởi tạo ngẫu nhiên), chúng triệt tiêu. Tín hiệu — trọng số nhọn trên vài token thực sự liên quan — chỉ bị triệt tiêu nếu nó xuất hiện trong cả hai bản đồ với cùng độ lớn, điều sẽ không xảy ra một khi mô hình được huấn luyện.

`lambda` là một vô hướng học được cho mỗi head, tham số hóa thành `lambda = exp(lambda_q1 dot lambda_k1) - exp(lambda_q2 dot lambda_k2) + lambda_init`. Nó có thể âm. `lambda_init` mặc định là một số dương nhỏ như 0,8.

### Vì sao điều này khớp với khử nhiễu bằng hai micro

Hãy nghĩ đến hai micro nhiễu cùng thu một giọng nói. Cả hai thu được người nói cộng với tiếng ồn nền tương quan. Trừ cái này cho cái kia và tiếng ồn chung biến mất. Giọng nói còn lại vì hai tín hiệu khác nhau về pha hoặc biên độ đủ để không triệt tiêu hoàn toàn. `lambda` theo từng head học chính xác sự cân bằng này.

### V1 so với V2: khác biệt

V1 giữ số tham số bằng Transformer cơ sở. Để có hai truy vấn mỗi head, nó giảm một nửa chiều của head. Điều đó làm giảm khả năng biểu diễn của head và — đau hơn — giảm một nửa value cache mỗi head. Giải mã phải nạp value cache hai lần mỗi bước (một lần cho mỗi nhánh softmax). Kết quả: giải mã chậm hơn cơ sở dù số tham số khớp.

V2 tăng gấp đôi số head truy vấn và giữ nguyên các head KV (vay tham số từ phép chiếu lên). Chiều của head giữ nguyên như cơ sở. Sau phép trừ, chiều thừa được chiếu trở xuống để khớp phép chiếu $O_W$ của Transformer cơ sở. Ba điều xảy ra cùng lúc:

1. Tốc độ giải mã khớp cơ sở (KV cache chỉ được nạp một lần).
2. FlashAttention chạy không đổi (không cần kernel tùy chỉnh).
3. Cường độ số học khi giải mã tăng lên (nhiều tính toán hơn trên mỗi byte nạp từ HBM).

V2 cũng bỏ RMSNorm theo từng head mà V1 dùng để ổn định phép trừ. Ở quy mô tiền huấn luyện cỡ 70B, RMSNorm đó gây mất ổn định ở cuối quá trình huấn luyện. V2 thay nó bằng một sơ đồ khởi tạo đơn giản hơn giúp huấn luyện ổn định mà không cần module thêm.

### Khi nào nên dùng

| Workload | Lợi ích |
|----------|---------|
| RAG ngữ cảnh dài (64k+) | Bản đồ chú ý sạch hơn, ít trích dẫn bịa hơn |
| Bộ đánh giá chuẩn needle-in-haystack | Nâng độ chính xác đáng kể vượt 32k |
| Hỏi đáp đa tài liệu | Ít giao thoa giữa các tài liệu hơn |
| Hoàn thành mã ở 8k | Lợi ích biên, không đáng thay đổi kiến trúc |
| Chat ngắn (< 4k) | Về cơ bản không phân biệt được với cơ sở |

Giá trị tăng theo độ dài ngữ cảnh. Ở 4k token, sàn nhiễu nhỏ đủ để cơ chế chú ý chuẩn là ổn. Ở 128k, nó đang làm hại bạn.

### Kết hợp với các nút điều chỉnh khác năm 2026

| Đặc trưng | Tương thích với DIFF V2? |
|---------|------------------------|
| GQA | Có (V2 tăng head Q, không tăng head KV) |
| MLA (DeepSeek) | Có về nguyên tắc, chưa có bài báo công bố kết hợp chúng |
| MoE | Có (cơ chế chú ý độc lập với khối MLP) |
| RoPE | Có (không đổi) |
| YaRN / mở rộng ngữ cảnh dài | Có (đúng nơi DIFF giúp nhiều nhất) |
| FlashAttention | Có ở V2 (V1 thì không) |
| Giải mã suy đoán | Có (thay đổi cơ chế chú ý là vô hình với vòng lặp giải mã suy đoán) |

![Sơ đồ minh họa](assets/differential-attention.png)

## Xây dựng

`code/main.py` cài đặt differential attention bằng Python thuần. Một truy vấn đồ chơi với cấu trúc tín hiệu cộng nhiễu đã biết cho phép bạn đo trực tiếp tỷ lệ khử nhiễu.

### Bước 1: cơ chế chú ý softmax tiêu chuẩn

Các phép ma trận bằng stdlib: danh sách của danh sách, nhân ma trận thủ công, softmax với phép trừ giá trị lớn nhất để ổn định số học.

```python
def softmax(row):
    m = max(row)
    exps = [math.exp(x - m) for x in row]
    s = sum(exps)
    return [e / s for e in exps]
```

### Bước 2: tách Q, K thành hai nửa

Kiểu V1: giảm một nửa chiều head. Kiểu V2: giữ chiều head và tăng gấp đôi số head. Cài đặt đồ chơi dùng V1 cho rõ ràng về mặt sư phạm — phần toán giống hệt, chỉ khác sổ sách.

### Bước 3: hai nhánh softmax + phép trừ

```python
A1 = [softmax([dot(q1, k) / scale for k in K1]) for q1 in Q1]
A2 = [softmax([dot(q2, k) / scale for k in K2]) for q2 in Q2]
diff_weights = [[a1 - lam * a2 for a1, a2 in zip(r1, r2)] for r1, r2 in zip(A1, A2)]
out = [[sum(w * v[j] for w, v in zip(row, V)) for j in range(d_v)] for row in diff_weights]
```

Lưu ý: trọng số đầu ra có thể âm. Điều đó không sao — value cache vẫn xử lý được các đóng góp có dấu. Phép chiếu V tiếp theo hấp thụ dấu.

### Bước 4: đo khử nhiễu

Dựng một chuỗi tổng hợp dài 1024. Đặt token tín hiệu tại một vị trí đã biết, lấp phần còn lại bằng nhiễu. Tính (a) trọng số chú ý softmax tiêu chuẩn tại vị trí tín hiệu và (b) trọng số differential attention. Đo tỷ lệ tín hiệu/nhiễu ở mỗi loại. Cơ chế chú ý DIFF luôn tạo ra tỷ lệ tín hiệu/nhiễu cao hơn với hệ số 3x-10x, tùy vào mức độ hai nhánh đã được huấn luyện để khác nhau đến đâu.

### Bước 5: kế toán tham số V1 so với V2

Với một cấu hình (hidden=4096, heads=32, d_head=128), in ra:

- Transformer cơ sở: Q, K, V mỗi cái kích thước `hidden * hidden`, MLP ở 4 * hidden.
- DIFF V1: Q, K mỗi cái kích thước `hidden * hidden`, V kích thước `hidden * hidden` (không đổi), chiều head bị giảm một nửa bên trong. Thêm tham số `lambda` từng head $(O(\text{heads} \cdot d_{\text{head}}))$.
- DIFF V2: Q kích thước `2 * hidden * hidden`, K kích thước `hidden * hidden`, V kích thước `hidden * hidden`. Chiều thừa được chiếu trở xuống trước $O_W$. Thêm cùng các tham số `lambda`.

Bản đồ chơi đo chi phí tham số thêm của V2 (khoảng `hidden * hidden` thêm mỗi khối chú ý) và in ra.

## Sử dụng

Tính đến tháng 4 năm 2026, DIFF V2 chưa được phát hành trong mọi máy chủ suy luận production, nhưng việc tích hợp đang diễn ra trong vLLM và SGLang. Trong khi đó, mô hình này xuất hiện trong:

- Các mô hình ngữ cảnh dài nội bộ của Microsoft.
- Các bản nhân rộng nghiên cứu trong vài đợt huấn luyện mô hình mở nhắm tới ngữ cảnh 256k trở lên.
- Các kiến trúc lai kết hợp cơ chế chú ý DIFF với cơ chế chú ý cửa sổ trượt trên các lớp xen kẽ.

Khi nào bạn nên dùng nó năm 2026:

- Huấn luyện một mô hình mới từ đầu nhắm tới ngữ cảnh hiệu dụng 64k trở lên. Thêm differential attention ngay từ đầu; huấn luyện lại sau thì đắt.
- Tinh chỉnh một mô hình ngữ cảnh dài nơi lỗi "lạc giữa" chi phối đánh giá của bạn. Một LoRA trên các phép chiếu Q có thể xấp xỉ cấu trúc DIFF.

Khi nào không nên:

- Bạn đang phục vụ một mô hình dày đặc đã tiền huấn luyện với hiệu suất ngữ cảnh dài ổn định. Chi phí huấn luyện lại hiếm khi hoàn vốn trên trọng số có sẵn.
- Ngữ cảnh của bạn luôn dưới 16k. Sàn nhiễu không đáng kể.

## Phát hành

Bài này tạo ra `outputs/skill-diff-attention-integrator.md`. Cho một kiến trúc mô hình, độ dài ngữ cảnh mục tiêu, hồ sơ ảo giác và ngân sách huấn luyện, nó tạo ra một kế hoạch tích hợp để thêm differential attention vào một đợt tiền huấn luyện mới hoặc một lần tinh chỉnh LoRA.

## Bài tập

1. Chạy `code/main.py`. Xác minh tỷ lệ tín hiệu/nhiễu được báo cáo cho differential attention cao hơn cơ chế chú ý softmax tiêu chuẩn trên truy vấn tổng hợp. Thay đổi biên độ nhiễu và chỉ ra điểm giao nơi cơ chế chú ý chuẩn trở nên không dùng được.

2. Tính chênh lệch số tham số từ cơ sở đến DIFF V1 và từ cơ sở đến DIFF V2 cho một mô hình cỡ 7B (hidden=4096, heads=32, d_head=128, 32 lớp). Chỉ ra thành phần nào tăng tham số và thành phần nào giữ nguyên.

3. Đọc Mục 3 của bài báo DIFF V1 (arXiv:2410.05258) và Mục 2 của blog Hugging Face về DIFF V2. Trong hai câu, giải thích vì sao RMSNorm theo từng head của V1 là cần thiết và vì sao V2 có thể bỏ nó mà không gây phân kỳ huấn luyện.

4. Cài đặt một phép cắt bỏ (ablation): tính differential attention với `lambda = 0` (chỉ softmax thứ nhất) và `lambda = 1` (trừ đầy đủ). Trên truy vấn tổng hợp, đo tỷ lệ tín hiệu/nhiễu thay đổi thế nào qua phép quét. Xác định `lambda` tối đa hóa tỷ lệ tín hiệu/nhiễu.

5. Mở rộng bản đồ chơi lên GQA + DIFF V2. Chọn 8 head KV và 32 head Q. Chứng minh kích thước KV cache khớp với một mô hình GQA cơ sở có cùng cấu hình (8, 32).

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thật sự |
|------|----------------|------------------------|
| Differential attention | "Hai softmax trừ nhau" | Tách Q, K thành hai nửa, tính hai bản đồ softmax, trừ bản đồ thứ hai (nhân $\lambda$) khỏi bản đồ thứ nhất, rồi nhân với V |
| Sàn nhiễu | "Đuôi khác 0 của softmax" | Trọng số $O(1/N)$ mà softmax đặt lên mọi token không liên quan, cộng lại thành $ O(1)$ trên ngữ cảnh dài |
| lambda | "Hệ số của phép trừ" | Vô hướng học được theo từng head, tham số hóa thành `exp(lq1.lk1) - exp(lq2.lk2) + lambda_init`; có thể âm |
| DIFF V1 | "Phiên bản ICLR 2025" | Differential Transformer gốc; giảm một nửa chiều head để giữ số tham số, cần kernel tùy chỉnh, giải mã chậm hơn |
| DIFF V2 | "Bản sửa tháng 1 năm 2026" | Tăng gấp đôi head Q giữ nguyên head KV; khớp tốc độ giải mã cơ sở và hoạt động với FlashAttention |
| RMSNorm theo từng head | "Bộ ổn định V1" | Chuẩn hóa thêm mà V1 áp dụng sau phép hiệu; V2 bỏ nó để ngăn mất ổn định cuối quá trình huấn luyện |
| Tỷ lệ tín hiệu/nhiễu | "Bao nhiêu chú ý bị lãng phí" | Tỷ lệ giữa trọng số tại vị trí tín hiệu thật và trọng số trung bình tại các vị trí không liên quan |
| Lạc giữa (lost in the middle) | "Chế độ thất bại ngữ cảnh dài" | Hiện tượng thực nghiệm nơi độ chính xác truy xuất giảm với tài liệu ở giữa ngữ cảnh dài — cơ chế chú ý DIFF giảm điều này |
| Cường độ số học | "FLOP mỗi byte được nạp" | Tỷ lệ V2 tăng lúc giải mã bằng cách tăng gấp đôi truy vấn trên mỗi lần nạp KV; quan trọng với giải mã bị giới hạn bởi bộ nhớ |

## Đọc thêm

- [Ye et al. — Differential Transformer (arXiv:2410.05258, ICLR 2025)](https://arxiv.org/abs/2410.05258) — bài báo gốc với lý thuyết khử nhiễu và các phép cắt bỏ ngữ cảnh dài
- [Microsoft unilm — Differential Transformer V2 (Hugging Face blog, January 2026)](https://huggingface.co/blog/microsoft/diff-attn-v2) — bản viết lại cho stack production, khớp tốc độ giải mã cơ sở, tương thích FlashAttention
- [Understanding Differential Transformer Unchains Pretrained Self-Attentions (arXiv:2505.16333)](https://arxiv.org/abs/2505.16333) — phân tích lý thuyết về vì sao phép trừ khôi phục cấu trúc tự chú ý đã tiền huấn luyện
- [Shared DIFF Transformer (arXiv:2501.17900)](https://arxiv.org/html/2501.17900) — biến thể chia sẻ tham số
- [Vaswani et al. — Attention Is All You Need (arXiv:1706.03762)](https://arxiv.org/abs/1706.03762) — Transformer cơ sở mà DIFF trừ đi từ đó
- [Liu et al. — Lost in the Middle (arXiv:2307.03172)](https://arxiv.org/abs/2307.03172) — bộ đánh giá chuẩn ngữ cảnh dài mà cơ chế chú ý DIFF nhắm tới

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/speculative-decoding-eagle3) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/native-sparse-attention)
