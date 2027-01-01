---
schema: 1
id: probability-and-distributions
legacyId: phase-01-math-foundations/06-probability-and-distributions
title: Xác suất và các phân phối
order: 6
numLabel: "06"
durationMin: 75
type: Kiến thức
language: Python, Julia
prereq: Phase 01, bài 01–04
summary: Xác suất là cách mô hình AI biểu diễn sự không chắc chắn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/06-probability-and-distributions/docs/en.md
---

## Mục tiêu học tập

* Tự viết PMF và PDF cho Bernoulli, phân loại, Poisson, đều và chuẩn.
* Tính kỳ vọng, phương sai và dùng định lý giới hạn trung tâm để giải thích vai trò của phân phối chuẩn.
* Viết softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* và log-softmax ổn định bằng cách trừ logit lớn nhất.
* Tính cross-entropy từ logits *(chú thích: vector điểm số thô trước khi qua softmax)* và liên hệ với âm log-likelihood.

## Vấn đề

Bộ phân loại trả `[0.03, 0.91, 0.06]`, mô hình ngôn ngữ chọn từ hàng chục nghìn khả năng, và mô hình khuếch tán lấy mẫu để sinh ảnh. Cả ba đều dùng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*.
Trong các mô hình xác suất, dự đoán cho một phân phối. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* như cross-entropy đo sai lệch giữa dự đoán và nhãn. Cách biểu diễn đó cũng giúp giải thích giá trị NaN và những sự cố số học khi huấn luyện.

## Khái niệm

### Biến cố, không gian mẫu và xác suất

Không gian mẫu $S $ chứa mọi kết quả có thể xảy ra. Biến cố là một tập con của $ S$. Xác suất gán cho mỗi biến cố một số từ 0 đến 1.

```
Coin flip:
  S = {H, T}
  P(H) = 0.5,  P(T) = 0.5

Single die roll:
  S = {1, 2, 3, 4, 5, 6}
  P(even) = P({2, 4, 6}) = 3/6 = 0.5
```
Ba tiên đề cơ bản.
1. $P(A)\ge0 $ với mọi biến cố $ A$.
2. $P(S)=1$, tức một kết quả trong không gian mẫu chắc chắn xảy ra.
3. Với $A $ và $ B $ rời nhau, $ P(A\cup B)=P(A)+P(B)$.

Từ các tiên đề có thể xây dựng các định nghĩa và kết quả về kỳ vọng, phân phối và Bayes.

### Xác suất có điều kiện và độc lập

$P(A\mid B)$ là xác suất của $ A $ khi biết $ B$ đã xảy ra.

```
P(A|B) = P(A and B) / P(B)

Example: deck of cards
  P(King | Face card) = P(King and Face card) / P(Face card)
                      = (4/52) / (12/52)
                      = 4/12 = 1/3
```

Hai biến cố độc lập nếu biết biến cố này xảy ra không thay đổi xác suất biến cố kia.
$$
\begin{aligned}
\text{Độc lập} \quad & P(A \mid B) = P(A) \\
\text{Tương đương} \quad & P(A \text{ and } B) = P(A) \cdot P(B)
\end{aligned}
$$

Các lần tung đồng xu độc lập trong mô hình lý tưởng. Rút bài không hoàn lại làm kết quả lượt sau phụ thuộc lượt trước.

### Hàm khối xác suất PMF và hàm mật độ PDF

Với biến rời rạc, PMF trả trực tiếp xác suất của từng kết quả cụ thể.

```
PMF: P(X = k)

Fair die:
  P(X = 1) = 1/6
  P(X = 2) = 1/6
  ...
  P(X = 6) = 1/6

  Sum of all probabilities = 1
```
Với biến liên tục, PDF biểu diễn mật độ. Tích phân mật độ trên một khoảng cho xác suất rơi vào khoảng đó.

```
PDF: f(x)

P(a <= X <= b) = integral of f(x) from a to b

f(x) can be greater than 1 (density, not probability)
integral from -inf to +inf of f(x) dx = 1
```

Đầu ra phân loại có thể là PMF trên các lớp. Biến ẩn liên tục trong VAE dùng mật độ PDF.

### Các phân phối thường gặp

Bernoulli mô tả một lần thử có hai kết quả và thường dùng cho phân loại nhị phân.

$$
\begin{aligned}
P(X = 1) &= p \\
P(X = 0) &= 1 - p \\
\text{Trung bình} = p, &\quad \text{Phương sai} = p(1-p)
\end{aligned}
$$

Phân phối phân loại (*categorical*) có một lần thử và $k$ khả năng. Softmax tạo một phân phối dạng này.
$$
\begin{aligned}
& P(X = i) = p_i, \quad \text{với } \textstyle\sum_i p_i = 1 \\
& \text{Ví dụ } P(\text{cat}) = 0.7, \quad P(\text{dog}) = 0.2, \quad P(\text{bird}) = 0.1
\end{aligned}
$$

Phân phối đều có xác suất hoặc mật độ như nhau trên miền hỗ trợ. Một ứng dụng là khởi tạo ngẫu nhiên.

$$
\begin{aligned}
\text{Rời rạc} \quad & P(X = k) = 1/n \text{ với } k \in \lbrace 1, \ldots, n \rbrace \\
\text{Liên tục} \quad & f(x) = 1/(b-a) \text{ với } x \in [a, b]
\end{aligned}
$$
Phân phối chuẩn (Gaussian) có dạng chuông, xác định bởi trung bình $\mu $ và phương sai $\sigma^2$.

```
f(x) = (1 / sqrt(2*pi*sigma^2)) * exp(-(x - mu)^2 / (2*sigma^2))

Standard normal: mu = 0, sigma = 1
  68% of data within 1 sigma
  95% within 2 sigma
  99.7% within 3 sigma
```

Poisson mô tả số sự kiện trong khoảng cố định nếu các giả thiết về tốc độ và tính độc lập phù hợp.

$$
\begin{aligned}
P(X = k) &= \frac{\lambda^k e^{-\lambda}}{k!} \\
\text{Trung bình} = \lambda, &\quad \text{Phương sai} = \lambda
\end{aligned}
$$

### Kỳ vọng và phương sai

Kỳ vọng là trung bình có trọng số xác suất.

$$
\begin{aligned}
\text{Rời rạc} \quad & \mathbb{E}[X] = \sum_i x_i \, P(X = x_i) \\
\text{Liên tục} \quad & \mathbb{E}[X] = \int x \, f(x) \, dx
\end{aligned}
$$

Phương sai đo độ phân tán quanh trung bình.

$$
\begin{aligned}
\mathrm{Var}(X) &= \mathbb{E}[(X - \mathbb{E}[X])^2] = \mathbb{E}[X^2] - (\mathbb{E}[X])^2 \\
\text{Độ lệch chuẩn} &= \sqrt{\mathrm{Var}(X)}
\end{aligned}
$$
Loss kỳ vọng đo sai lệch trung bình trên phân phối. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* có phương sai lớn khiến lượt cập nhật dễ nhiễu.

### Phân phối đồng thời và phân phối biên

Phân phối đồng thời $P(X,Y)$ mô tả hai biến cùng lúc.

Ví dụ PMF đồng thời của thời tiết $X $ và việc mang ô $ Y$.

| Thời tiết | $Y=0 $, không mang ô | $ Y=1 $, có ô | Xác suất biên $ P(X)$ |
|---|---|---|---|
| $X=0 $, nắng | 0.40 | 0.10 | $ P(X=0)=0.50$ |
| $X=1 $, mưa | 0.05 | 0.45 | $ P(X=1)=0.50$ |
| Xác suất biên $P(Y)$ | $ P(Y=0)=0.45 $ | $ P(Y=1)=0.55$ | 1.00 |

Tính xác suất biên bằng cách cộng qua mọi giá trị của biến kia.
$$
P(X = x) = \sum_{y} P(X = x, Y = y)
$$

Tổng từng hàng và tổng từng cột là các xác suất biên.

### Vì sao phân phối chuẩn thường xuất hiện?

Định lý giới hạn trung tâm phát biểu rằng trung bình của nhiều biến độc lập cùng phân phối có phương sai hữu hạn tiến về chuẩn sau khi trừ kỳ vọng và nhân với $\sqrt n $. Dạng tương đương cho tổng dùng tỉ lệ $ 1/\sqrt n$.

```
Roll 1 die:  uniform distribution (flat)
Average of 2 dice:  triangular (peaked)
Average of 30 dice: nearly perfect bell curve
This works for ANY starting distribution with finite variance.
```

Một số liên hệ trong ML.
* Sai số đo có thể gần chuẩn khi tổng hợp nhiều nguồn nhiễu nhỏ, độc lập.
* Nhiều cách khởi tạo trọng số dùng phân phối chuẩn.
* Gradient trung bình của batch *(chú thích: nhóm mẫu xử lý cùng lúc)* có thể gần chuẩn dưới các giả thiết phù hợp.
* Với trung bình và phương sai cố định trên trục thực, Gaussian đạt entropy vi phân lớn nhất.

### Log xác suất

Nhân nhiều xác suất nhỏ có thể cho kết quả nhỏ hơn mức kiểu số lưu được và bị làm tròn thành 0.

$$
\begin{aligned}
P(\text{sentence}) &= P(\text{word}_1) \cdot P(\text{word}_2) \cdot \ldots \cdot P(\text{word}_n) \\
&= 0.01 \cdot 0.003 \cdot 0.02 \cdot \ldots \\
&\to 0.0 \quad \text{(underflow after } \sim 30 \text{ terms)}
\end{aligned}
$$

Lấy log chuyển phép nhân thành phép cộng.
$$
\begin{aligned}
\log P(\text{sentence}) &= \log P(\text{word}_1) + \log P(\text{word}_2) + \ldots + \log P(\text{word}_n) \\
&= -4.6 + -5.8 + -3.9 + \ldots \\
&\to \text{finite number (no underflow)}
\end{aligned}
$$

Các quy tắc cần nhớ.
- $\log(a \cdot b) = \log(a) + \log(b)$
* Log của xác suất dương luôn $\le 0$, vì xác suất nhiều nhất bằng 1.
* Log càng âm thì xác suất càng nhỏ.
* Với nhãn một lớp, cross-entropy bằng âm log xác suất mà dự đoán gán cho lớp đúng.

### Softmax tạo phân phối xác suất

Logit là điểm thô đầu ra của mạng. Softmax chuyển các điểm ấy thành các số không âm có tổng 1.

```
softmax(z_i) = exp(z_i) / sum(exp(z_j) for all j)

Properties:
  - All outputs are in (0, 1)
  - All outputs sum to 1
  - Preserves relative ordering of inputs
  - exp() amplifies differences between logits
```

Trừ logit lớn nhất trước khi tính hàm mũ giúp tránh tràn số mà vẫn cho cùng xác suất.

```
z = [100, 101, 102]
exp(102) = overflow
z_shifted = z - max(z) = [-2, -1, 0]
exp(0) = 1  (safe)

Same result, no overflow.
```

Log-softmax tính log của softmax theo cách ổn định. Cross-entropy trong PyTorch dùng cách tính tương đương.

### Lấy mẫu

Lấy mẫu là sinh giá trị ngẫu nhiên theo một phân phối.
* Dropout chọn ngẫu nhiên các phần tử cần đưa về 0.
* Tăng cường dữ liệu chọn các phép biến đổi ngẫu nhiên.
* Mô hình ngôn ngữ lấy mẫu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* tiếp theo.
* Mô hình khuếch tán lấy mẫu nhiễu rồi khử nhiễu dần.

Để lấy mẫu từ phân phối chưa có hàm lấy mẫu trực tiếp, có thể dùng nghịch đảo CDF, rejection sampling hoặc tái tham số hóa trong VAE.

![Thay độ lệch chuẩn thay đổi độ rộng của mật độ Gaussian.](assets/gaussian-pdf.png)

*Thay độ lệch chuẩn thay đổi độ rộng của mật độ Gaussian.*

## Thực hành

### Bước 1. Xác suất cơ bản

```python
import math
import random

def factorial(n):
    result = 1
    for i in range(2, n + 1):
        result *= i
    return result

def combinations(n, k):
    return factorial(n) // (factorial(k) * factorial(n - k))

def conditional_probability(p_a_and_b, p_b):
    return p_a_and_b / p_b

p_king_given_face = conditional_probability(4/52, 12/52)
print(f"P(King | Face card) = {p_king_given_face:.4f}")
```

### Bước 2. Tự xây PMF và PDF

```python
def bernoulli_pmf(k, p):
    return p if k == 1 else (1 - p)

def categorical_pmf(k, probs):
    return probs[k]

def poisson_pmf(k, lam):
    return (lam ** k) * math.exp(-lam) / factorial(k)

def uniform_pdf(x, a, b):
    if a <= x <= b:
        return 1.0 / (b - a)
    return 0.0

def normal_pdf(x, mu, sigma):
    coeff = 1.0 / (sigma * math.sqrt(2 * math.pi))
    exponent = -0.5 * ((x - mu) / sigma) ** 2
    return coeff * math.exp(exponent)
```

### Bước 3. Tính kỳ vọng và phương sai

```python
def expected_value(values, probabilities):
    return sum(v * p for v, p in zip(values, probabilities))

def variance(values, probabilities):
    mu = expected_value(values, probabilities)
    return sum(p * (v - mu) ** 2 for v, p in zip(values, probabilities))

die_values = [1, 2, 3, 4, 5, 6]
die_probs = [1/6] * 6
mu = expected_value(die_values, die_probs)
var = variance(die_values, die_probs)
print(f"Die: E[X] = {mu:.4f}, Var(X) = {var:.4f}, SD = {var**0.5:.4f}")
```

### Bước 4. Lấy mẫu từ các phân phối

```python
def sample_bernoulli(p, n=1):
    return [1 if random.random() < p else 0 for _ in range(n)]

def sample_categorical(probs, n=1):
    cumulative = []
    total = 0
    for p in probs:
        total += p
        cumulative.append(total)
    samples = []
    for _ in range(n):
        r = random.random()
        for i, c in enumerate(cumulative):
            if r <= c:
                samples.append(i)
                break
    return samples

def sample_normal_box_muller(mu, sigma, n=1):
    samples = []
    for _ in range(n):
        u1 = random.random()
        u2 = random.random()
        z = math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)
        samples.append(mu + sigma * z)
    return samples
```

### Bước 5. Softmax và log xác suất

```python
def softmax(logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    exps = [math.exp(z) for z in shifted]
    total = sum(exps)
    return [e / total for e in exps]

def log_softmax(logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    log_sum_exp = max_logit + math.log(sum(math.exp(z) for z in shifted))
    return [z - log_sum_exp for z in logits]

def cross_entropy_loss(logits, target_index):
    log_probs = log_softmax(logits)
    return -log_probs[target_index]
```

### Bước 6. Minh họa định lý giới hạn trung tâm

```python
def demonstrate_clt(dist_fn, n_samples, n_averages):
    averages = []
    for _ in range(n_averages):
        samples = [dist_fn() for _ in range(n_samples)]
        averages.append(sum(samples) / len(samples))
    return averages
```

### Bước 7. Vẽ hình

```python
import matplotlib.pyplot as plt

xs = [mu + sigma * (i - 500) / 100 for i in range(1001)]
ys = [normal_pdf(x, mu, sigma) for x, mu, sigma in ...]
plt.plot(xs, ys)
```

Mã đầy đủ và ví dụ vẽ hình nằm trong `code/probability.py`.

## Áp dụng

Các thao tác tương ứng ngắn hơn với NumPy và SciPy.

```python
import numpy as np
from scipy import stats

normal = stats.norm(loc=0, scale=1)
samples = normal.rvs(size=10000)
print(f"Mean: {np.mean(samples):.4f}, Std: {np.std(samples):.4f}")
print(f"P(X < 1.96) = {normal.cdf(1.96):.4f}")

logits = np.array([2.0, 1.0, 0.1])
from scipy.special import softmax, log_softmax
probs = softmax(logits)
log_probs = log_softmax(logits)
print(f"Softmax: {probs}")
print(f"Log-softmax: {log_probs}")
```
Đối chiếu các lệnh thư viện với những hàm vừa tự viết.

## Bài tập

1. Lấy mẫu phân phối mũ bằng nghịch đảo CDF. Lấy 10.000 mẫu rồi so histogram với PDF thật.

2. Lập bảng đồng thời cho hai xúc xắc lệch. Tính các phân phối biên và kiểm tra tính độc lập.

3. Tính cross-entropy với logits `[2.0, 0.5, -1.0, 3.0, 0.1]`, nhãn có chỉ số 3. Kiểm tra bằng `nn.CrossEntropyLoss`.
4. Viết hàm trả chuỗi có khả năng cao nhất, tổng log xác suất và xác suất tương ứng. Thử câu 50 từ, mỗi từ có xác suất 0.01.

### Gợi ý

**Bài 1.** Lấy $u $ đều trong $[0,1)$ rồi trả $-\log(1-u)/\lambda $. Kiểm tra trung bình gần $ 1/\lambda $ và biểu đồ theo $\lambda e^{-\lambda x}$.

**Bài 2.** Lập bảng $6\times6$ với tổng bằng 1. Dùng `joint_to_marginals` và `check_independence` để so mỗi ô với tích hai xác suất biên.
**Bài 3.** Lấy softmax rồi tính âm log tại chỉ số 3. Đối chiếu trực tiếp PyTorch vì kết quả xấp xỉ phụ thuộc đúng bộ logits ghi trong đề.

**Bài 4.** Cộng các log xác suất. Với 50 giá trị 0.01, tổng là $50\log(0.01)\approx-230.26 $, xác suất là $ 10^{-100}$.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Không gian mẫu | Tất cả khả năng | Tập hợp mọi kết quả của thí nghiệm. |
| PMF | Xác suất mỗi giá trị | Hàm cho xác suất của mỗi kết quả rời rạc, tổng bằng 1. |
| PDF | Mật độ xác suất | Tích phân trên khoảng cho xác suất của biến liên tục. |
| Xác suất có điều kiện | Xác suất khi đã có thông tin | $P(A\mid B)=P(A\cap B)/P(B)$ nếu $ P(B)>0$. |
| Độc lập | Xác suất không đổi khi biết sự kiện kia | $P(A\cap B)=P(A)P(B)$. |
| Kỳ vọng | Trung bình có trọng số | Trung bình theo phân phối, dùng khi định nghĩa loss kỳ vọng. |
| Phương sai | Độ phân tán | Kỳ vọng của bình phương độ lệch so với trung bình. |
| Chuẩn | Đường hình chuông | Phân phối Gaussian xác định bởi trung bình và phương sai. |
| Định lý giới hạn trung tâm | Trung bình đã chuẩn hóa tiến đến chuẩn | Với các mẫu độc lập cùng phân phối và hữu hạn phương sai. |
| Phân phối đồng thời | Xét hai biến cùng lúc | $P(X,Y)$ mô tả mọi cặp kết quả. |
| Phân phối biên | Tách riêng một biến | Cộng (hoặc tích phân) theo biến còn lại. |
| Log xác suất | Log của (P) | Biến phép nhân xác suất thành tổng, thuận tiện khi các giá trị rất nhỏ. |
| Softmax | Biến điểm thành phân phối | Lấy hàm mũ rồi chia cho tổng các hàm mũ. |
| Cross-entropy | So dự đoán với phân phối đích | $-\sum_i p_i\log q_i$. Với nhãn một lớp, còn một số hạng. |
| Logit | Điểm thô của mô hình | Điểm chưa chuẩn hóa trước softmax. |
| Lấy mẫu | Rút giá trị ngẫu nhiên | Sinh đầu ra theo một phân phối đã xác định. |

## Đọc thêm

* [3Blue1Brown: trực giác về giới hạn trung tâm](https://www.3blue1brown.com/lessons/clt).
* [Stanford CS229: ôn xác suất](https://cs229.stanford.edu/section/cs229-prob.pdf).
* [Mẹo log-sum-exp](https://gregorygundersen.com/blog/2020/02/09/log-sum-exp/) về độ ổn định số.

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/chain-rule-and-autodiff) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/bayes-theorem)
