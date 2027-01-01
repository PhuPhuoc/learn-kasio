---
schema: 1
id: numerical-stability
legacyId: phase-01-math-foundations/13-numerical-stability
title: Độ ổn định số
order: 13
numLabel: "13"
durationMin: 120
type: Thực hành
language: Python, TypeScript, Julia
prereq: Phase 01, bài 01–04
summary: Số dấu phẩy động có phạm vi và độ chính xác hữu hạn. Bài này đi qua các
  lỗi vì làm tròn và cách tính ổn định hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/13-numerical-stability/docs/en.md
---

## Mục tiêu học tập

- Nhận biết tràn trên, tràn dưới và mất chữ số có nghĩa do triệt tiêu trong số dấu phẩy động.
- Viết softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* và log-sum-exp ổn định bằng cách trừ giá trị lớn nhất.
- So gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* giải tích với gradient số tính bằng sai phân hữu hạn trung tâm.
- Giải thích khi nào bfloat16 phù hợp cho huấn luyện và cách co giãn loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* giúp tránh gradient bị làm tròn về 0.

## Vấn đề

Các mô hình của bạn được đào tạo trong ba giờ, sau đó mất mát trở thành NaN. Bạn thêm một tuyên bố in. các logit là tốt ở bước 9.000. ở bước 9.001 họ là `inf ` Theo bước 9.002 mỗi gradient là `nan` và huấn luyện đã chết.
Mô hình có thể huấn luyện xong nhưng độ chính xác thấp hơn bài báo khoảng 2%. Dù kiến trúc, siêu tham số và dữ liệu khớp, kiểu số vẫn tạo khác biệt. Ví dụ bài báo dùng float32 trong khi lần chạy của bạn dùng float16 mà chưa co giãn loss đúng cách.
Với float32, hàm mũ của logit lớn như 100 có thể thành vô cực. Khi tự viết cross-entropy, dùng log-sum-exp để giữ phép tính ổn định.

Sự ổn định số không phải là một mối quan tâm lý thuyết. Nó là sự khác biệt giữa một cuộc tập luyện thành công và một cuộc tập luyện thất bại lặng lẽ.

## Khái niệm

### IEEE 754 và cách lưu số thực

Máy tính lưu trữ số thực như các giá trị dấu phẩy động theo tiêu chuẩn IEEE 754. Một float có ba phần: một bit dấu hiệu, một biểu tượng và một mantissa (sự quan trọng).

```
Float32 layout (32 bits total):
[1 sign] [8 exponent] [23 mantissa]

Value = (-1)^sign * 2^(exponent - 127) * 1.mantissa
```

Mantissa xác định độ chính xác (càng số đáng kể).
```
Format     Bits   Exponent  Mantissa  Decimal digits  Range (approx)
float64    64     11        52        ~15-16          +/- 1.8e308
float32    32     8         23        ~7-8            +/- 3.4e38
float16    16     5         10        ~3-4            +/- 65,504
bfloat16   16     8         7         ~2-3            +/- 3.4e38
```
float32 cho bạn khoảng 7 chữ số thập phân độ chính xác. Điều đó có nghĩa là nó có thể phân biệt 1.0000001 và 1.0000002, nhưng không phải 1.00000001 và 1.00000002. Sau 7 chữ số, mọi thứ đều là sai số làm tròn.

float16 cho bạn khoảng 3 chữ số. Số lớn nhất nó có thể đại diện là 65,504. Đó là đáng lo ngại nhỏ cho ML nơi logits *(chú thích: vector điểm số thô trước khi qua softmax)*, gradient và kích hoạt thường vượt quá điều này.
bfloat16 là câu trả lời của Google cho vấn đề phạm vi của float16. Nó có cùng một biểu tượng 8 bit như float32 (những phạm vi tương tự, lên đến 3.4e38) nhưng chỉ có 7 bit mantissa (sự chính xác ít hơn float16).

### Vì sao 0.1 + 0.2 khác 0.3

Số 0.1 không thể được đại diện chính xác trong dấu phẩy động nhị phân.

```
0.1 in binary = 0.0001100110011001100110011... (repeating forever)
```

Float32 cắt giảm thành 23 bit mantissa. Giá trị lưu trữ là khoảng 0,100000001490116.

```
In Python:
>>> 0.1 + 0.2
0.30000000000000004

>>> 0.1 + 0.2 == 0.3
False
```
Điều này quan trọng đối với ML vì:

1. So sánh thua lỗ như `if loss < threshold` có thể đưa ra những câu trả lời sai
2. Tiết kiệm nhiều giá trị nhỏ (sự cập nhật theo từng bước hàng ngàn) dẫn đến sự biến mất từ tổng thực
3. Các kiểm tra tổng và các xét nghiệm khả năng tái tạo thất bại nếu bạn so sánh các máy bay nổi với `==`

Điều khắc phục: đừng bao giờ so sánh các chiếc nổi với `==`- Sử dụng ` abs(a - b) < epsilon `hoặc ` math.isclose()`-

### Triệt tiêu thảm khốc

Khi trừ hai số gần nhau, phần lớn chữ số có nghĩa triệt tiêu. Sai số làm tròn từ các số ban đầu trở nên lớn so với hiệu thật.

```
a = 1.0000001    (stored as 1.00000011920929 in float32)
b = 1.0000000    (stored as 1.00000000000000 in float32)

True difference:  0.0000001
Computed:         0.00000011920929

Relative error: 19.2%
```

Đó là một lỗi tương đối 19% từ một lần trừ.
- Xét sự khác biệt của dữ liệu với trung bình lớn: $\mathbb{E}[x^2] - \mathbb{E}[x]^2 $ Khi nào $\mathbb{E}[x]$ là lớn
- Giảm gần như tương đương log-chỉ có thể
- Xét các gradient khác biệt hữu hạn với epsilon quá nhỏ

Giải pháp: sắp xếp lại công thức để tránh trừ số lớn, gần như bằng nhau. Để biến đổi, sử dụng thuật toán Welford hoặc trung tâm dữ liệu trước. Đối với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* log, làm việc trong log-space trong suốt.

### Tràn trên và tràn dưới

Overflow xảy ra khi một kết quả quá lớn để đại diện. Underflow xảy ra khi nó quá nhỏ (càng gần bằng không so với số tích cực đại diện nhỏ nhất).

```
Float32 boundaries:
  Maximum:  3.4028235e+38
  Minimum positive (normal): 1.175e-38
  Minimum positive (denorm): 1.401e-45
  Overflow:  anything > 3.4e38 becomes inf
  Underflow: anything < 1.4e-45 becomes 0.0
```

* `exp()` hàm là nguồn đầu tiên của tràn trên trong ML:
```
exp(88.7)  = 3.40e+38   (barely fits in float32)
exp(89.0)  = inf         (overflow)
exp(-87.3) = 1.18e-38   (barely above underflow)
exp(-104)  = 0.0         (underflow to zero)
```

* `log()` hàm chạm vào hướng khác:

```
log(0.0)   = -inf
log(-1.0)  = nan
log(1e-45) = -103.3      (fine)
log(1e-46) = -inf        (input underflowed to 0, then log(0) = -inf)
```
Trong ML, `exp()` xuất hiện trong các tính toán softmax, sigmoid và xác suất. `log()` xuất hiện trong sự tương ứng chéo, khả năng log-chỉ và sự khác biệt KL.`log(exp(x))` là một bãi mìn mà không có những thủ thuật đúng đắn.

### Mẹo log-sum-exp

Máy tính `log(sum(exp(x_i)))` trực tiếp là nguy hiểm về mặt số.`x_i ` là lớn,`exp(x_i)` Nếu tất cả mọi thứ `x_i ` rất tiêu cực, mỗi `exp(x_i)` dòng chảy dưới đến 0 và `log(0)` là `-inf`-

Trù: trừ giá trị tối đa trước khi tăng số.

$$
\log\left(\sum_i \exp(x_i)\right) = \max(x) + \log\left(\sum_i \exp(x_i - \max(x))\right)
$$
Tại sao điều này hoạt động: sau khi trừ `max(x)`, số nhân lớn nhất là ` exp(0) = 1 `Không có tràn trên là có thể. ít nhất một thuật ngữ trong tổng là 1, vì vậy tổng là ít nhất là 1, và ` log(1) = 0 `Không có dòng chảy xuống `-inf` có thể.

Bằng chứng:
$$
\begin{aligned}
& \log\left(\sum_i \exp(x_i)\right) \\
&= \log\left(\sum_i \exp(x_i - c + c)\right) && \text{(add and subtract } c\text{)} \\
&= \log\left(\sum_i \exp(x_i - c) \cdot \exp(c)\right) && (\exp(a+b) = \exp(a) \cdot \exp(b)) \\
&= \log\left(\exp(c) \cdot \sum_i \exp(x_i - c)\right) && \text{(factor out } \exp(c)\text{)} \\
&= c + \log\left(\sum_i \exp(x_i - c)\right) && (\log(a \cdot b) = \log(a) + \log(b))
\end{aligned}
$$

Đặt `c = max(x)` và sự tràn qua được loại bỏ.
Trù này xuất hiện khắp nơi trong ML:
- Tự chuẩn hóa Softmax
- Tính cross-entropy ổn định.
- Tổng hợp xác suất ghi chép trong các mô hình chuỗi
- Trộn hợp Gaussians
- Kết luận biến thể

### Vì sao softmax trừ giá trị lớn nhất

Softmax chuyển đổi logits thành xác suất:

$$
\mathop{\mathrm{softmax}}(x_i) = \frac{\exp(x_i)}{\sum_j \exp(x_j)}
$$

Nếu không có thủ thuật, logit của [100, 101, 102] gây ra tràn:

```
exp(100) = 2.69e43
exp(101) = 7.31e43
exp(102) = 1.99e44
sum      = 2.99e44

2.69e43 > 3.4e38, the float32 maximum, so every term overflows.
exp(88.7) is already at the float32 limit.
exp(100) = inf in float32.
```

Với thủ thuật, trừ tối đa x = 102:
```
exp(100 - 102) = exp(-2) = 0.135
exp(101 - 102) = exp(-1) = 0.368
exp(102 - 102) = exp(0)  = 1.000
sum = 1.503

softmax = [0.090, 0.245, 0.665]
```

Những xác suất giống nhau, tính toán là an toàn, đây không phải là một tối ưu hóa, đó là yêu cầu cho sự chính xác.

### Phát hiện và xử lý NaN, Inf

NaN và vô cực có thể lan qua chuỗi phép tính. Một NaN trong gradient đưa trọng số thành NaN. Các lượt tính sau dùng trọng số đó cũng có thể trả NaN, làm gián đoạn huấn luyện chỉ sau một bước.

Làm sao ?`inf` xuất hiện:
- `exp()` với số tích cực lớn
- Chia bằng không: `1.0 / 0.0`
- `float32` tràn vào các tích lũy
Làm sao ?`nan` xuất hiện:
- `0.0 / 0.0`
- `inf - inf`
- `inf * 0`
- `sqrt()` của một số âm
- `log()` của một số âm
- Bất kỳ toán học liên quan đến một hiện tại `nan`

Khám phá:

```python
import math

math.isnan(x)       # True if x is nan
math.isinf(x)       # True if x is +inf or -inf
math.isfinite(x)    # True if x is neither nan nor inf
```

Chiến lược phòng ngừa:
1. Các đầu vào clamp đến `exp()``exp(clamp(x, -80, 80))`
2. Thêm epsilon vào các tên gọi: `x / (y + 1e-8)`
3. Thêm epsilon bên trong `log()``log(x + 1e-8)`
4. Sử dụng các thực hiện ổn định (log-sum-exp, softmax ổn định)
5. Cắt độ để ngăn chặn vụ nổ trọng lượng
6. Kiểm tra xem `nan `- Không.` inf`sau mỗi lần đi trước trong thời gian debugging

### Kiểm tra gradient số

Các gradient phân tích (từ backpropagation) có thể có lỗi. kiểm tra gradient số xác minh chúng bằng cách tính toán gradient với sự khác biệt hữu hạn.

Công thức khác biệt trung tâm:

$$
\frac{df}{dx} \approx \frac{f(x + h) - f(x - h)}{2h}
$$

Đây là $O(h^2)$ chính xác, tốt hơn nhiều so với sự khác biệt về phía trước $(f(x+h) - f(x)) / h $ mà chỉ là O(h)- ($ O(h)$).
Khi chọn bước sai phân $h$, giá trị quá lớn làm xấp xỉ kém, còn quá nhỏ làm sai số làm tròn chi phối. Khoảng `1e-5` đến `1e-7` là điểm thử thường gặp với float64.

Kiểm tra: tính toán sự khác biệt tương đối giữa các gradient phân tích và số.

$$
\text{relative\_error} = \frac{\lvert \text{grad}_{\text{analytical}} - \text{grad}_{\text{numerical}} \rvert}{\max(\lvert \text{grad}_{\text{analytical}} \rvert, \lvert \text{grad}_{\text{numerical}} \rvert, 10^{-8})}
$$
Quy tắc của ngón tay:
- relative_error < 1e-7: hoàn hảo, gradient là chính xác
- relative_error < 1e-5: chấp nhận được, có thể chính xác
- relative_error > 1e-3: có gì đó không ổn
- relative_error > 1: gradient hoàn toàn sai

Luôn kiểm tra gradient khi thực hiện một lớp mới hoặc hàm mất. PyTorch cung cấp `torch.autograd.gradcheck()` vì chuyện này.

### Huấn luyện với độ chính xác hỗn hợp

Các GPU hiện đại có phần cứng chuyên dụng (Tensor Cores) tính toán các nhân số ma trận *(chú thích: bảng số xếp theo hàng và cột)* float16 nhanh hơn 2-8 lần so với float32.

```
1. Maintain float32 master copy of weights
2. Forward pass in float16 (fast)
3. Compute loss in float32 (prevents overflow)
4. Backward pass in float16 (fast)
5. Scale gradients to float32
6. Update float32 master weights
```
Vấn đề với việc đào tạo float16 tinh khiết: gradient thường rất nhỏ (1e-8 hoặc nhỏ hơn). Float16 chảy dưới bất cứ thứ gì dưới ~ 6e-8 đến không. Mô hình của bạn ngừng học bởi vì tất cả các cập nhật gradient là không.

Một cách xử lý là co giãn loss.

```
1. Multiply loss by a large scale factor (e.g., 1024)
2. Backward pass computes gradients of (loss * 1024)
3. All gradients are 1024x larger (pushed above float16 underflow)
4. Divide gradients by 1024 before updating weights
5. Net effect: same update, but no underflow
```
Co giãn loss động tự điều chỉnh hệ số. Ví dụ khởi tạo ở 65536, giảm khi gradient thành `inf`, rồi tăng trở lại nếu qua $N$ bước liên tiếp mà không tràn.

### So bfloat16 với float16

```
float16:   [1 sign] [5 exponent]  [10 mantissa]
bfloat16:  [1 sign] [8 exponent]  [7 mantissa]
```

float16 có độ chính xác hơn (10 mantissa bits vs 7) nhưng phạm vi hạn chế (tối đa là ~65,504). bfloat16 có độ chính xác ít hơn nhưng phạm vi tương tự như float32 (tối đa là ~3.4e38).

Đối với đào tạo mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)*:
- Các hoạt động và logit thường xuyên vượt quá 65.504 trong các đợt tập luyện.
- Lượng đo lỗ được yêu cầu với float16 nhưng thường không cần thiết với bfloat16 vì phạm vi của nó bao gồm quang phổ độ độ lớn gradient.
- bfloat16 là một truncation đơn giản của float32: thả 16 bit dưới cùng của mantissa.
float16 được ưa thích cho việc suy luận khi các giá trị bị giới hạn và độ chính xác quan trọng hơn. bfloat16 được ưa thích cho đào tạo khi phạm vi quan trọng hơn.

### Cắt gradient

Gradient có thể tăng rất nhanh khi lan qua nhiều lớp, thường gặp ở RNN, mạng sâu và transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*.

Hai loại cắt:

**Cắt theo giá trị.** Giới hạn từng phần tử gradient trong một khoảng.

```
grad = clamp(grad, -max_val, max_val)
```

Rất đơn giản nhưng có thể thay đổi hướng của vector gradient.

**Cắt theo chuẩn.** Tính độ lớn của toàn bộ vector gradient.
```
if ||grad|| > max_norm:
    grad = grad * (max_norm / ||grad||)
```

Giữ hướng của gradient.`torch.nn.utils.clip_grad_norm_()` Đó là lựa chọn tiêu chuẩn.

Giá trị điển hình: `max_norm=1.0 ` cho các bộ biến đổi, `max_norm=0.5 ` cho RL, `max_norm=5.0` cho các mạng đơn giản hơn.

Việc cắt độ không phải là một sự phá vỡ, mà là một cơ chế an toàn.

### Chuẩn hóa và ổn định số

Tiêu chuẩn hóa lô, chuẩn hóa lớp và chuẩn hóa RMS thường được trình bày như các chất điều chỉnh giúp đào tạo hội tụ.

Nếu không có chuẩn hóa, kích hoạt có thể tăng lên hoặc thu hẹp theo cấp số theo các lớp:

```
Layer 1: values in [0, 1]
Layer 5: values in [0, 100]
Layer 10: values in [0, 10,000]
Layer 50: values in [0, inf]
```

Tiêu chuẩn hóa các recenters và tái kích hoạt ở mỗi lớp:
$$
\mathop{\mathrm{LayerNorm}}(x) = \frac{x - \mathop{\mathrm{mean}}(x)}{\mathop{\mathrm{std}}(x) + \epsilon} \cdot \gamma + \beta
$$

* Dùng epsilon, thường là `1e-5`, để tránh chia cho 0 khi các giá trị hoạt hóa giống nhau. Gamma và beta giúp tầng học lại hệ số co giãn và độ dịch.

Điều này giữ các giá trị trong phạm vi an toàn về mặt số trong toàn bộ mạng, ngăn chặn cả tràn trên trong đường đi về phía trước và sự bùng nổ gradient trong đường đi ngược.

### Các lỗi số học thường gặp

**Loss thành NaN sau vài epoch.**
Nguyên nhân: logits tăng quá lớn, softmax tràn hoặc tốc độ học tập quá cao và trọng lượng khác nhau.
Lắp đặt: sử dụng softmax ổn định (từ trừ tối đa), giảm tốc độ học tập, thêm cắt gradient.
**Loss dừng ở `log(num_classes)`.**
Nguyên nhân: các kết quả của mô hình là xác suất gần giống nhau.
Lắp đặt: kiểm tra rằng nhãn dữ liệu là chính xác, xác minh hàm mất mát, kiểm tra cho chết ReLUs.

**Độ chính xác trên tập xác thực thấp hơn dự kiến 1–3%.**
Nguyên nhân có thể là dùng độ chính xác hỗn hợp thiếu co giãn loss. Gradient nhỏ bị làm tròn về 0.
Thử bật co giãn loss động hoặc chuyển sang bfloat16.
**Chuẩn gradient ở một số tầng bằng 0.**
Nguyên nhân: các tế bào thần kinh ReLU chết (tất cả đầu vào âm), hoặc float16 dưới dòng chảy.
Thử LeakyReLU hoặc GELU, kiểm tra cách khởi tạo trọng số và khả năng dùng co giãn loss.
**Đổi GPU làm kết quả thay đổi.**
Nguyên nhân: thứ tự tích lũy dấu phẩy động không xác định. Giảm song song GPU tổng hợp trong các thứ tự khác nhau trên phần cứng khác nhau, và việc bổ sung dấu phẩy động không liên quan.
Xác định: chấp nhận những khác biệt nhỏ (1e-6), hoặc đặt `torch.use_deterministic_algorithms(True)` và chấp nhận hình phạt tốc độ.
**`exp()` trả `inf` khi tính loss.**
Nguyên nhân: logit thô được chuyển đến `exp()` Không có thủ thuật trừ tối đa.
Phong sửa: sử dụng `torch.nn.functional.log_softmax()` thực hiện log-sum-exp bên trong.

**Huấn luyện mất ổn định khi chuyển float32 sang float16.**
Nguyên nhân: float16 không thể đại diện cho độ lớn gradient dưới 6e-8 hoặc kích hoạt trên 65.504.
Lắp đặt: sử dụng độ chính xác hỗn hợp với quy mô mất mát (AMP), hoặc sử dụng bfloat16 thay vào đó.

![Dịch theo logit lớn nhất trước khi lấy hàm mũ giữ cùng kết quả softmax.](assets/logsumexp-stability.png)

*Dịch theo logit lớn nhất trước khi lấy hàm mũ giữ cùng kết quả softmax.*

## Thực hành

### Bước 1. Giới hạn của số dấu phẩy động

```python
print("=== Floating Point Precision ===")
print(f"0.1 + 0.2 = {0.1 + 0.2}")
print(f"0.1 + 0.2 == 0.3? {0.1 + 0.2 == 0.3}")
print(f"Difference: {(0.1 + 0.2) - 0.3:.2e}")
```

### Bước 2. Softmax trực tiếp và ổn định

```python
import math

def softmax_naive(logits):
    exps = [math.exp(z) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def softmax_stable(logits):
    max_logit = max(logits)
    exps = [math.exp(z - max_logit) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

safe_logits = [2.0, 1.0, 0.1]
print(f"Naive:  {softmax_naive(safe_logits)}")
print(f"Stable: {softmax_stable(safe_logits)}")

dangerous_logits = [100.0, 101.0, 102.0]
print(f"Stable: {softmax_stable(dangerous_logits)}")
# softmax_naive(dangerous_logits) would return [nan, nan, nan]
```

### Bước 3. Log-sum-exp ổn định

```python
def logsumexp_naive(values):
    return math.log(sum(math.exp(v) for v in values))

def logsumexp_stable(values):
    c = max(values)
    return c + math.log(sum(math.exp(v - c) for v in values))

safe = [1.0, 2.0, 3.0]
print(f"Naive:  {logsumexp_naive(safe):.6f}")
print(f"Stable: {logsumexp_stable(safe):.6f}")

large = [500.0, 501.0, 502.0]
print(f"Stable: {logsumexp_stable(large):.6f}")
# logsumexp_naive(large) returns inf
```

### Bước 4. Cross-entropy ổn định

```python
def cross_entropy_naive(true_class, logits):
    probs = softmax_naive(logits)
    return -math.log(probs[true_class])

def cross_entropy_stable(true_class, logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    log_sum_exp = math.log(sum(math.exp(s) for s in shifted))
    log_prob = shifted[true_class] - log_sum_exp
    return -log_prob

logits = [2.0, 5.0, 1.0]
true_class = 1
print(f"Naive:  {cross_entropy_naive(true_class, logits):.6f}")
print(f"Stable: {cross_entropy_stable(true_class, logits):.6f}")
```

### Bước 5. Kiểm tra gradient

```python
def numerical_gradient(f, x, h=1e-5):
    grad = []
    for i in range(len(x)):
        x_plus = x[:]
        x_minus = x[:]
        x_plus[i] += h
        x_minus[i] -= h
        grad.append((f(x_plus) - f(x_minus)) / (2 * h))
    return grad

def check_gradient(analytical, numerical, tolerance=1e-5):
    for i, (a, n) in enumerate(zip(analytical, numerical)):
        denom = max(abs(a), abs(n), 1e-8)
        rel_error = abs(a - n) / denom
        status = "OK" if rel_error < tolerance else "FAIL"
        print(f"  param {i}: analytical={a:.8f} numerical={n:.8f} "
              f"rel_error={rel_error:.2e} [{status}]")

def f(params):
    x, y = params
    return x**2 + 3*x*y + y**3

def f_grad(params):
    x, y = params
    return [2*x + 3*y, 3*x + 3*y**2]

point = [2.0, 1.0]
analytical = f_grad(point)
numerical = numerical_gradient(f, point)
check_gradient(analytical, numerical)
```

## Áp dụng

### Mô phỏng độ chính xác hỗn hợp

```python
import struct

def float32_to_float16_round(x):
    packed = struct.pack('f', x)
    f32 = struct.unpack('f', packed)[0]
    packed16 = struct.pack('e', f32)
    return struct.unpack('e', packed16)[0]

def simulate_bfloat16(x):
    packed = struct.pack('f', x)
    as_int = int.from_bytes(packed, 'little')
    truncated = as_int & 0xFFFF0000
    repacked = truncated.to_bytes(4, 'little')
    return struct.unpack('f', repacked)[0]
```

### Cắt gradient

```python
def clip_by_norm(gradients, max_norm):
    total_norm = math.sqrt(sum(g**2 for g in gradients))
    if total_norm > max_norm:
        scale = max_norm / total_norm
        return [g * scale for g in gradients]
    return gradients

grads = [10.0, 20.0, 30.0]
clipped = clip_by_norm(grads, max_norm=5.0)
print(f"Original norm: {math.sqrt(sum(g**2 for g in grads)):.2f}")
print(f"Clipped norm:  {math.sqrt(sum(g**2 for g in clipped)):.2f}")
print(f"Direction preserved: {[c/clipped[0] for c in clipped]} == {[g/grads[0] for g in grads]}")
```

### Phát hiện NaN và Inf

```python
def check_tensor(name, values):
    has_nan = any(math.isnan(v) for v in values)
    has_inf = any(math.isinf(v) for v in values)
    if has_nan or has_inf:
        print(f"WARNING {name}: nan={has_nan} inf={has_inf}")
        return False
    return True

check_tensor("good", [1.0, 2.0, 3.0])
check_tensor("bad",  [1.0, float('nan'), 3.0])
check_tensor("ugly", [1.0, float('inf'), 3.0])
```
Xem `code/numerical.py` và cổng Julia hoặc TypeScript trong thư mục mã gốc.

## Đầu ra của bài

Bài học này mang lại:
- `code/numerical.py` Với softmax ổn định, log-sum-exp, cross-entropy, kiểm tra gradient và mô phỏng chính xác hỗn hợp
- `outputs/prompt-numerical-debugger.md` cho việc chẩn đoán NaN/Inf và các vấn đề số trong đào tạo

Những thực hiện ổn định này xuất hiện lại trong giai đoạn 3 khi xây dựng vòng đào tạo và trong giai đoạn 4 khi thực hiện các cơ chế chú ý.

## Bài tập

1. **Triệt tiêu thảm khốc.** Dùng float32 tính phương sai của [1000000.0, 1000001.0, 1000002.0] theo công thức trực tiếp $\mathbb{E}[x^2]-\mathbb{E}[x]^2$. Tính lại bằng thuật toán Welford rồi so cả hai với giá trị đúng (khoảng 0.6667).
2. **Tìm epsilon máy.** Tìm lũy thừa của 2 dương nhỏ nhất `x` sao cho, với phép cộng float32, `1.0 + x != 1.0`. So với `numpy.finfo(numpy.float32).eps`. Phát biểu này theo công thức ở phần gợi ý của bài gốc.
3. **Các trường hợp biên của log-sum-exp.** Thử `logsumexp_stable` khi (a) các giá trị bằng nhau, (b) một giá trị vượt xa phần còn lại, (c) các giá trị đều rất âm, ví dụ −1000. Kiểm tra ở những trường hợp bản trực tiếp tính sai.
4. **Kiểm tra gradient của một tầng mạng.** Viết tầng tuyến tính `y = Wx + b` và phép lan truyền ngược giải tích. Dùng `numerical_gradient` để kiểm tra ma trận trọng số 3×2.
5. **Thử co giãn loss.** Mô phỏng huấn luyện float16 với gradient ngẫu nhiên từ `1e-9` đến `1e-3`. Chuyển sang float16 rồi đo phần bị làm tròn thành 0. Thử lại khi nhân với 1024 trước lúc chuyển và chia lại sau đó.

### Gợi ý

**Bài 1.** Chuyển ba giá trị sang `np.float32` trước khi bình phương. Gọi `variance_naive` và `welford_variance`. Gần $10^{12}$, khoảng cách giữa hai số float32 kề nhau lớn hơn 1 rất nhiều, nên bản trực tiếp có thể lệch xa 0.6667 còn bản Welford gần giá trị đúng.

**Bài 2.** Bắt đầu `x = np.float32(1.0)` rồi chia đôi đến khi `np.float32(1.0) + x == np.float32(1.0)`. Giữ các phép tính ở float32. Giá trị ngay trước lần đầu tổng không đổi là $2^{-23}$.

**Bài 3.** Dự đoán kết quả trước khi chạy. Với $n $ giá trị đều là $ c $, đáp án là $ c+\ln n $. Khi một giá trị lớn vượt trội, kết quả gần giá trị đó. Với mọi giá trị là −1000, kết quả là $-1000+\ln n$. Bản trực tiếp có thể cho `-inf` vì các hàm mũ bị làm tròn thành 0.

**Bài 4.** Gradient của $W $ là tích ngoài của gradient truyền về từ loss và $ x $. Viết loss như hàm của $ W$ đã trải phẳng, gọi `numerical_gradient` rồi đưa cả hai kết quả vào `check_gradient`.

**Bài 5.** Lấy mẫu độ lớn theo thang log bằng `10 ** np.random.uniform(-9, -3, n)` rồi chuyển bằng `np.float16`. Số dương nhỏ nhất biểu diễn được xấp xỉ $6 \times 10^{-8}$. Với thang lấy mẫu này, khoảng một phần tư gradient có thể thành 0 trước khi nhân 1024, và gần như không còn sau khi nhân.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| IEEE 754 | Chuẩn số dấu phẩy động | Định nghĩa định dạng, quy tắc làm tròn, NaN và vô cực. |
| Machine epsilon | Khoảng cách từ 1 đến số kế tiếp | Với float32, khoảng $1.19\times10^{-7}$. |
| Triệt tiêu thảm khốc | Mất chữ số có nghĩa | Trừ hai số gần nhau làm phần sai số làm tròn chi phối kết quả. |
| Overflow | Tràn trên | Kết quả lớn hơn giới hạn biểu diễn, có thể thành vô cực. |
| Underflow | Tràn dưới | Độ lớn quá nhỏ, có thể thành số dưới chuẩn hoặc 0 sau làm tròn. |
| Log-sum-exp | Tách giá trị lớn nhất | Dịch các số trước hàm mũ rồi cộng bù ở miền log. |
| Softmax ổn định | Trừ logit lớn nhất | Giữ nguyên hàm toán học và giới hạn số mũ. |
| Kiểm tra gradient | Đối chiếu đạo hàm | So kết quả truyền ngược với sai phân hữu hạn. |
| Độ chính xác hỗn hợp | Dùng nhiều kiểu số | Tính chỗ phù hợp bằng ít bit và giữ độ chính xác cao ở phần nhạy. |
| Co giãn loss | Hạn chế gradient tràn dưới | Nhân loss trước truyền ngược rồi chia gradient lại trước khi cập nhật. |
| bfloat16 | Dạng float 16 bit | 8 bit số mũ, 7 bit phần trị lưu tường minh; khoảng số mũ rộng như float32. |
| Cắt gradient | Chặn độ lớn | Co gradient để chuẩn của nó không vượt ngưỡng. |
| NaN | Không phải số | Kết quả của thao tác như $0/0$ hay vô cực trừ vô cực. |
| Inf | Vô cực | Có thể sinh do overflow hoặc chia cho 0 theo chế độ IEEE. |
| Gradient số | Sai phân hữu hạn | Dùng $f(x+h)$ và $ f(x-h)$, chia chênh lệch cho $ 2h$. |

## Đọc thêm
- [What Every Computer Scientist Should Know About Floating-Point Arithmetic (Goldberg 1991)](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html) — giới thiệu cuối cùng, dày đặc nhưng hoàn chỉnh
- [Mixed Precision Training (Micikevicius et al., 2018)](https://arxiv.org/abs/1710.03740) — bài báo của NVIDIA giới thiệu quy mô lỗ cho việc đào tạo float16
- [AMP: Automatic Mixed Precision (PyTorch docs)](https://pytorch.org/docs/stable/amp.html) — hướng dẫn thực tế cho độ chính xác hỗn hợp trong PyTorch
- [bfloat16 format (Google Cloud TPU docs)](https://cloud.google.com/tpu/docs/bfloat16) — tại sao Google chọn định dạng này cho TPU
- [Kahan Summation (Wikipedia)](https://en.wikipedia.org/wiki/Kahan_summation_algorithm) — thuật toán để giảm lỗi tròn trong số lượng dấu phẩy động

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/tensor-operations) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/norms-and-distances)
