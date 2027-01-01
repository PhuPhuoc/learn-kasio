---
schema: 1
id: information-theory
legacyId: phase-01-math-foundations/09-information-theory
title: Lý thuyết thông tin, entropy và KL
order: 9
numLabel: "09"
durationMin: 60
type: Kiến thức
language: Python, TypeScript
prereq: Phase 01, bài 06
summary: Lý thuyết thông tin đo mức bất ngờ. Các hàm mất mát được xây dựng trên nền nó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/09-information-theory/docs/en.md
---

## Mục tiêu học tập

- Tính entropy, cross-entropy và KL divergence từ đầu, rồi giải thích mối quan hệ giữa chúng
- Chứng minh vì sao giảm thiểu loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* cross-entropy tương đương với tối đa hóa log-likelihood
- Tính thông tin tương hỗ giữa các đặc trưng và biến mục tiêu để xếp hạng tầm quan trọng của đặc trưng
- Giải thích perplexity là kích thước từ vựng hiệu quả mà một mô hình ngôn ngữ lựa chọn

## Vấn đề

Bạn gọi `CrossEntropyLoss()` trong mọi mô hình phân loại bạn huấn luyện. Bạn thấy "perplexity" trong mọi bài báo về mô hình ngôn ngữ. Bạn đọc về KL divergence trong VAE, chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* và RLHF *(chú thích: học tăng cường từ phản hồi con người)*. Đây không phải những khái niệm rời rạc. Chúng đều là cùng một ý tưởng khoác những bộ áo khác nhau.

Lý thuyết thông tin cho bạn ngôn ngữ để lập luận về sự bất định, nén và dự đoán. Claude Shannon phát minh ra nó vào năm 1948 để giải quyết các bài toán truyền thông. Hóa ra, huấn luyện mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* cũng là một bài toán truyền thông: mô hình đang cố truyền nhãn đúng qua một kênh nhiễu là các trọng số học được.

Bài học này xây dựng mọi công thức từ đầu để bạn thấy chúng đến từ đâu và vì sao chúng hoạt động.

## Khái niệm

### Lượng tin (mức bất ngờ)

Khi một điều ít khả năng xảy ra, nó mang nhiều thông tin hơn. Một đồng xu ra mặt ngửa? Không bất ngờ. Trúng xổ số? Rất bất ngờ.

Lượng tin của một sự kiện có xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* $p$ là:

$$
I(x) = -\log(p(x))
$$

Dùng log cơ số 2 cho bạn đơn vị bit. Dùng log tự nhiên cho bạn đơn vị nat. Cùng ý tưởng, khác đơn vị.

```
Event              Probability    Surprise (bits)
Fair coin heads    0.5            1.0
Rolling a 6        0.167          2.58
1-in-1000 event    0.001          9.97
Certain event      1.0            0.0
```

Những sự kiện chắc chắn mang lượng tin bằng không. Bạn đã biết chúng sẽ xảy ra.

### Entropy (mức bất ngờ trung bình)

Entropy là mức bất ngờ kỳ vọng trên tất cả các kết quả có thể của một phân phối.

$$
H(P) = -\sum_{x} p(x) \log(p(x))
$$

Một đồng xu công bằng có entropy tối đa đối với biến nhị phân: 1 bit. Một đồng xu thiên lệch (99% mặt ngửa) có entropy thấp: 0,08 bit. Bạn đã biết điều gì sẽ xảy ra, nên mỗi lần tung gần như chẳng cho bạn biết gì.

$$
\begin{aligned}
\text{Fair coin:} \quad & H = -(0.5 \log_2(0.5) + 0.5 \log_2(0.5)) = 1.0 \text{ bit} \\
\text{Biased coin:} \quad & H = -(0.99 \log_2(0.99) + 0.01 \log_2(0.01)) = 0.08 \text{ bits}
\end{aligned}
$$

Entropy đo mức bất định không thể giảm được của một phân phối. Bạn không thể nén xuống dưới mức đó.

### Cross-entropy (hàm mất mát bạn dùng hằng ngày)

Cross-entropy đo mức bất ngờ trung bình khi bạn dùng phân phối $Q $ để mã hóa các sự kiện thực sự sinh ra từ phân phối $ P$.

$$
H(P, Q) = -\sum_{x} p(x) \log(q(x))
$$

$P $ là phân phối thật (các nhãn). $ Q $ là dự đoán của mô hình bạn. Nếu $ Q $ khớp hoàn toàn với $ P$, cross-entropy bằng entropy. Mọi sai lệch đều làm nó lớn hơn.

Trong phân loại, $P$ là một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* one-hot (lớp thật có xác suất 1, mọi thứ khác là 0). Điều này đơn giản hóa cross-entropy thành:

$$
H(P, Q) = -\log(q(\text{true\_class}))
$$

Đó chính là toàn bộ công thức loss cross-entropy cho phân loại. Hãy tối đa hóa xác suất dự đoán của lớp đúng.

### KL divergence (khoảng cách giữa hai phân phối)

KL divergence đo mức bất ngờ tăng thêm mà bạn nhận được khi dùng $Q $ thay vì $ P$.

$$
\begin{aligned}
D_{KL}(P \,\|\, Q) &= \sum_{x} p(x) \log(p(x) / q(x)) \\
&= H(P, Q) - H(P)
\end{aligned}
$$

Cross-entropy bằng entropy cộng KL divergence. Vì entropy của phân phối thật không đổi trong quá trình huấn luyện, giảm thiểu cross-entropy cũng giống như giảm thiểu KL divergence. Bạn đang đẩy phân phối của mô hình về phía phân phối thật.

KL divergence không đối xứng: $D_{KL}(P \Vert Q) \ne D_{KL}(Q \Vert P)$. Nó không phải một độ đo khoảng cách thật sự.

### Thông tin tương hỗ

Thông tin tương hỗ đo mức một biến cho bạn biết về biến kia khi bạn biết nó.

$$
\begin{aligned}
I(X; Y) &= H(X) - H(X \mid Y) \\
&= H(X) + H(Y) - H(X, Y)
\end{aligned}
$$

Nếu $X $ và $ Y$ độc lập, thông tin tương hỗ bằng 0. Biết một biến chẳng cho bạn biết gì về biến kia. Nếu chúng tương quan hoàn hảo, thông tin tương hỗ bằng entropy của một trong hai biến.

Trong chọn đặc trưng, thông tin tương hỗ cao giữa một đặc trưng và biến mục tiêu nghĩa là đặc trưng đó hữu ích. Thông tin tương hỗ thấp nghĩa là nó chỉ là nhiễu.

### Entropy có điều kiện

$H(Y \mid X)$ đo mức bất định còn lại về $ Y $ sau khi bạn quan sát $ X$.

$$
H(Y \mid X) = H(X,Y) - H(X)
$$

Hai trường hợp cực đoan:
- Nếu $X $ xác định hoàn toàn $ Y $, thì $ H(Y \mid X) = 0 $. Biết $ X $ loại bỏ mọi bất định về $ Y $. Ví dụ: $ X $ = nhiệt độ tính theo độ C, $ Y$ = nhiệt độ tính theo độ F.
- Nếu $X $ không cho bạn biết gì về $ Y $, thì $ H(Y \mid X) = H(Y)$. Biết $ X $ không làm giảm bất định của bạn chút nào. Ví dụ: $ X $ = kết quả tung đồng xu, $ Y$ = thời tiết ngày mai.

Entropy có điều kiện luôn không âm và không bao giờ vượt quá $H(Y)$:

$$
0 \le H(Y \mid X) \le H(Y)
$$

Trong học máy, entropy có điều kiện xuất hiện trong cây quyết định. Ở mỗi lần phân nhánh, thuật toán chọn đặc trưng $X $ làm giảm thiểu $ H(Y \mid X)$ -- đặc trưng loại bỏ nhiều bất định nhất về nhãn $ Y$.

### Entropy đồng thời

$H(X,Y)$ là entropy của phân phối đồng thời của $ X $ và $ Y$ cùng nhau.

$$
H(X,Y) = -\sum_{x} \sum_{y} p(x,y) \log(p(x,y))
$$

Tính chất quan trọng:

$$
H(X,Y) \le H(X) + H(Y)
$$

Dấu bằng xảy ra khi $X $ và $ Y$ độc lập. Nếu chúng chia sẻ thông tin, entropy đồng thời nhỏ hơn tổng các entropy riêng lẻ. Phần entropy "thiếu" chính là thông tin tương hỗ.

```mermaid
graph TD
    subgraph "Sơ đồ Venn thông tin"
        direction LR
        HX["H(X)"]
        HY["H(Y)"]
        MI["I(X;Y)<br/>Thông tin<br/>tương hỗ"]
        HXgY["H(X|Y)<br/>= H(X) - I(X;Y)"]
        HYgX["H(Y|X)<br/>= H(Y) - I(X;Y)"]
        HXY["H(X,Y) = H(X) + H(Y) - I(X;Y)"]
    end

    HXgY --- MI
    MI --- HYgX
    HX -.- HXgY
    HX -.- MI
    HY -.- MI
    HY -.- HYgX
    HXY -.- HXgY
    HXY -.- MI
    HXY -.- HYgX
```

Các mối quan hệ:
- $H(X,Y) = H(X) + H(Y \mid X) = H(Y) + H(X \mid Y)$
- $I(X;Y) = H(X) - H(X \mid Y) = H(Y) - H(Y \mid X)$
- $H(X,Y) = H(X) + H(Y) - I(X;Y)$

### Thông tin tương hỗ (tìm hiểu sâu hơn)

Thông tin tương hỗ $I(X;Y)$ định lượng mức biết một biến làm giảm bất định về biến kia nhiều bao nhiêu.

$$
\begin{aligned}
I(X;Y) &= H(X) - H(X \mid Y) \\
&= H(Y) - H(Y \mid X) \\
&= H(X) + H(Y) - H(X,Y) \\
&= \sum_{x} \sum_{y} p(x,y) \log\left(\frac{p(x,y)}{p(x) \, p(y)}\right)
\end{aligned}
$$

Các tính chất:
- $I(X;Y) \ge 0$ luôn luôn. Bạn không bao giờ mất thông tin khi quan sát một điều gì đó.
- $I(X;Y) = 0 $ khi và chỉ khi $ X $ và $ Y$ độc lập.
- $I(X;Y) = I(Y;X)$. Nó đối xứng, không giống KL divergence.
- $I(X;X) = H(X)$. Một biến chia sẻ toàn bộ thông tin với chính nó.

**Thông tin tương hỗ để chọn đặc trưng.** Trong học máy, bạn muốn các đặc trưng mang thông tin về biến mục tiêu. Thông tin tương hỗ cho bạn một cách có nguyên tắc để xếp hạng đặc trưng:

1. Với mỗi đặc trưng $X_i $, tính $ I(X_i; Y)$ trong đó $ Y$ là biến mục tiêu.
2. Xếp hạng các đặc trưng theo điểm MI.
3. Giữ lại $k$ đặc trưng đứng đầu.

Cách này hoạt động với bất kỳ quan hệ nào giữa đặc trưng và biến mục tiêu -- tuyến tính, phi tuyến, đơn điệu hoặc không. Tương quan Pearson chỉ bắt được quan hệ tuyến tính. MI bắt được mọi sự phụ thuộc, nhưng với dữ liệu hữu hạn, ước lượng của nó cần đủ mẫu và cách chia nhóm (binning) hợp lý.

| Phương pháp | Phát hiện được | Chi phí tính toán | Xử lý được dữ liệu phân loại? |
|--------|---------|-------------------|---------------------|
| Tương quan Pearson | Quan hệ tuyến tính | $O(n)$ | Không |
| Tương quan Spearman | Quan hệ đơn điệu | $O(n \log n)$ | Không |
| Thông tin tương hỗ | Mọi phụ thuộc thống kê | $O(n \log n)$ khi chia nhóm | Có |

### Làm trơn nhãn và cross-entropy

Phân loại tiêu chuẩn dùng nhãn cứng: [0, 0, 1, 0]. Lớp thật nhận xác suất 1, mọi thứ khác nhận 0. Làm trơn nhãn thay chúng bằng nhãn mềm:

$$
\text{soft\_target} = (1 - \epsilon) \cdot \text{hard\_target} + \epsilon / \text{num\_classes}
$$

Với $\epsilon = 0.1$ và 4 lớp:
- Nhãn cứng: [0, 0, 1, 0]
- Nhãn mềm: [0.025, 0.025, 0.925, 0.025]

Từ góc nhìn lý thuyết thông tin, làm trơn nhãn làm tăng entropy của phân phối đích. Nhãn one-hot cứng có entropy 0 -- không có bất định nào. Nhãn mềm có entropy dương.

Vì sao điều này hữu ích:
- Ngăn mô hình đẩy logits *(chú thích: vector điểm số thô trước khi qua softmax)* tới các giá trị cực đoan (để khớp hoàn hảo một nhãn one-hot dưới cross-entropy sẽ cần logits vô hạn)
- Hoạt động như chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)*: mô hình không thể tự tin 100%
- Cải thiện hiệu chuẩn: xác suất dự đoán phản ánh đúng hơn bất định thật
- Giảm khoảng cách giữa hành vi khi huấn luyện và khi suy luận

Loss cross-entropy với làm trơn nhãn trở thành:

$$
L = (1 - \epsilon) \cdot \text{CE}(\text{hard\_target}, \text{prediction}) + \epsilon \cdot H_{\text{uniform}}(\text{prediction})
$$

Số hạng thứ hai phạt những dự đoán còn xa mức phân bố đều -- một cách chính quy hóa trực tiếp lên độ tự tin.

### Vì sao cross-entropy là loss phân loại

Ba góc nhìn, cùng một kết luận.

**Góc nhìn lý thuyết thông tin.** Cross-entropy đo bao nhiêu bit bạn lãng phí khi dùng phân phối của mô hình thay vì phân phối thật. Giảm thiểu nó làm mô hình của bạn trở thành bộ mã hóa hiệu quả nhất có thể cho thực tại.

**Góc nhìn khả năng cực đại.** Với $N $ mẫu huấn luyện có lớp thật $ y_i$:

$$
\begin{aligned}
\text{Likelihood} &= \prod_i q(y_i) \\
\text{Log-likelihood} &= \sum_i \log(q(y_i)) \\
\text{Negative log-likelihood} &= -\sum_i \log(q(y_i))
\end{aligned}
$$

Dòng cuối chính là loss cross-entropy. Giảm thiểu cross-entropy = tối đa hóa khả năng của dữ liệu huấn luyện dưới mô hình của bạn.

**Góc nhìn gradient.** Gradient của cross-entropy theo các logits đơn giản là (dự đoán - thật). Sạch, ổn định và tính nhanh. Đó là lý do nó kết hợp hoàn hảo với softmax.

### Bit và nat

Khác biệt duy nhất là cơ số log.

```
log base 2   -> bits      (information theory tradition)
log base e   -> nats      (machine learning convention)
log base 10  -> hartleys  (rarely used)
```

1 nat = $1/\ln(2)$ bit = 1.4427 bit. PyTorch và TensorFlow dùng log tự nhiên (nat) theo mặc định.

### Perplexity

Perplexity là hàm mũ của cross-entropy. Nó cho bạn biết số lượng hiệu quả các lựa chọn đồng khả năng mà mô hình đang phân vân giữa chúng.

$$
\begin{aligned}
\text{Perplexity} &= 2^{H(P,Q)} \quad \text{(if using bits)} \\
\text{Perplexity} &= e^{H(P,Q)} \quad \text{(if using nats)}
\end{aligned}
$$

Một mô hình ngôn ngữ có perplexity 50, trung bình, mơ hồ như thể nó phải chọn đồng đều từ 50 token tiếp theo có thể. Càng thấp càng tốt.

GPT-2 đạt perplexity ~30 trên các bộ đánh giá chuẩn phổ biến. Các mô hình hiện đại ở mức một chữ số đối với những lĩnh vực được đại diện tốt.

![Entropy đo bất định, còn KL so phân phối dự đoán với phân phối đích.](assets/entropy-kl.png)

*Entropy đo bất định, còn KL so phân phối dự đoán với phân phối đích.*

## Thực hành

### Bước 1: Lượng tin và entropy

```python
import math

def information_content(p, base=2):
    if p <= 0 or p > 1:
        return float('inf') if p <= 0 else 0.0
    return -math.log(p) / math.log(base)

def entropy(probs, base=2):
    return sum(
        p * information_content(p, base)
        for p in probs if p > 0
    )

fair_coin = [0.5, 0.5]
biased_coin = [0.99, 0.01]
fair_die = [1/6] * 6

print(f"Fair coin entropy:   {entropy(fair_coin):.4f} bits")
print(f"Biased coin entropy: {entropy(biased_coin):.4f} bits")
print(f"Fair die entropy:    {entropy(fair_die):.4f} bits")
```

### Bước 2: Cross-entropy và KL divergence

```python
def cross_entropy(p, q, base=2):
    total = 0.0
    for pi, qi in zip(p, q):
        if pi > 0:
            if qi <= 0:
                return float('inf')
            total += pi * (-math.log(qi) / math.log(base))
    return total

def kl_divergence(p, q, base=2):
    return cross_entropy(p, q, base) - entropy(p, base)

true_dist = [0.7, 0.2, 0.1]
good_model = [0.6, 0.25, 0.15]
bad_model = [0.1, 0.1, 0.8]

print(f"Entropy of true dist:     {entropy(true_dist):.4f} bits")
print(f"CE (good model):          {cross_entropy(true_dist, good_model):.4f} bits")
print(f"CE (bad model):           {cross_entropy(true_dist, bad_model):.4f} bits")
print(f"KL divergence (good):     {kl_divergence(true_dist, good_model):.4f} bits")
print(f"KL divergence (bad):      {kl_divergence(true_dist, bad_model):.4f} bits")
```

### Bước 3: Cross-entropy làm loss phân loại

```python
def softmax(logits):
    max_logit = max(logits)
    exps = [math.exp(z - max_logit) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def cross_entropy_loss(true_class, logits):
    probs = softmax(logits)
    return -math.log(probs[true_class])

logits = [2.0, 1.0, 0.1]
true_class = 0

probs = softmax(logits)
loss = cross_entropy_loss(true_class, logits)

print(f"Logits:      {logits}")
print(f"Softmax:     {[f'{p:.4f}' for p in probs]}")
print(f"True class:  {true_class}")
print(f"Loss:        {loss:.4f} nats")
print(f"Perplexity:  {math.exp(loss):.2f}")
```

### Bước 4: Cross-entropy bằng âm log-likelihood

```python
import random

random.seed(42)

n_samples = 1000
n_classes = 3
true_labels = [random.randint(0, n_classes - 1) for _ in range(n_samples)]
model_logits = [[random.gauss(0, 1) for _ in range(n_classes)] for _ in range(n_samples)]

ce_loss = sum(
    cross_entropy_loss(label, logits)
    for label, logits in zip(true_labels, model_logits)
) / n_samples

nll = -sum(
    math.log(softmax(logits)[label])
    for label, logits in zip(true_labels, model_logits)
) / n_samples

print(f"Cross-entropy loss:      {ce_loss:.6f}")
print(f"Negative log-likelihood: {nll:.6f}")
print(f"Difference:              {abs(ce_loss - nll):.2e}")
```

### Bước 5: Thông tin tương hỗ

```python
def mutual_information(joint_probs, base=2):
    rows = len(joint_probs)
    cols = len(joint_probs[0])

    margin_x = [sum(joint_probs[i][j] for j in range(cols)) for i in range(rows)]
    margin_y = [sum(joint_probs[i][j] for i in range(rows)) for j in range(cols)]

    mi = 0.0
    for i in range(rows):
        for j in range(cols):
            pxy = joint_probs[i][j]
            if pxy > 0:
                mi += pxy * math.log(pxy / (margin_x[i] * margin_y[j])) / math.log(base)
    return mi

independent = [[0.25, 0.25], [0.25, 0.25]]
dependent = [[0.45, 0.05], [0.05, 0.45]]

print(f"MI (independent): {mutual_information(independent):.4f} bits")
print(f"MI (dependent):   {mutual_information(dependent):.4f} bits")
```

## Áp dụng

Những khái niệm tương tự bằng NumPy, theo cách bạn sẽ dùng chúng trong thực tế:

```python
import numpy as np

def np_entropy(p):
    p = np.asarray(p, dtype=float)
    mask = p > 0
    result = np.zeros_like(p)
    result[mask] = p[mask] * np.log(p[mask])
    return -result.sum()

def np_cross_entropy(p, q):
    p, q = np.asarray(p, dtype=float), np.asarray(q, dtype=float)
    mask = p > 0
    return -(p[mask] * np.log(q[mask])).sum()

def np_kl_divergence(p, q):
    return np_cross_entropy(p, q) - np_entropy(p)

true = np.array([0.7, 0.2, 0.1])
pred = np.array([0.6, 0.25, 0.15])
print(f"Entropy:    {np_entropy(true):.4f} nats")
print(f"Cross-ent:  {np_cross_entropy(true, pred):.4f} nats")
print(f"KL div:     {np_kl_divergence(true, pred):.4f} nats")
```

Bạn vừa tự xây dựng từ đầu những gì `torch.nn.CrossEntropyLoss()` làm bên trong. Giờ bạn biết vì sao loss giảm trong quá trình huấn luyện: phân phối dự đoán của mô hình đang tiến gần phân phối thật hơn, được đo bằng số nat thông tin bị lãng phí.

## Bài tập

1. Tính entropy của bảng chữ cái tiếng Anh giả sử phân phối đều (26 chữ cái). Sau đó ước lượng nó bằng tần suất chữ cái thực tế. Giá trị nào cao hơn và vì sao?

2. Một mô hình cho ra logits [5.0, 2.0, 0.5] cho một mẫu có lớp thật là 1. Tính loss cross-entropy bằng tay, rồi kiểm chứng bằng hàm `cross_entropy_loss` của bạn. Những logits nào sẽ cho loss bằng 0?

3. Chứng minh KL divergence không đối xứng. Chọn hai phân phối $P $ và $ Q $ rồi tính $ D_{KL}(P \Vert Q)$ và $ D_{KL}(Q \Vert P)$. Giải thích vì sao chúng khác nhau.

4. Viết hàm tính perplexity cho một chuỗi dự đoán token. Cho một danh sách các cặp (true_token_index, predicted_logits), trả về perplexity của chuỗi.

### Gợi ý

**Bài tập 1.** Gọi `entropy` với 26 xác suất bằng nhau; kết quả phải là $\log_2 26 \approx 4.70$ bit. Tần suất chữ cái thật không đều, nên entropy tính từ chúng phải thấp hơn.

**Bài tập 2.** Tính `softmax` của logits, rồi lấy $-\ln$ của xác suất tại chỉ số 1 và so sánh với `cross_entropy_loss(1, logits)`; cả hai phải gần 3.06. Loss chỉ tiến tới 0 khi logit của lớp 1 lớn hơn nhiều so với hai logit còn lại.

**Bài tập 3.** Dùng hai phân phối nhỏ có hình dạng khác nhau, ví dụ $P = [0.9, 0.1]$ và $ Q = [0.5, 0.5]$, rồi gọi `kl_divergence` theo cả hai thứ tự. Hai giá trị phải khác nhau, vì mỗi chiều lấy trọng số log tỉ số theo một phân phối khác.

**Bài tập 4.** Với mỗi cặp, tính `cross_entropy_loss(true_token_index, predicted_logits)`, lấy trung bình rồi đưa vào `perplexity`. Kiểm tra với logits đều trên $V $ token: perplexity phải bằng $ V$.

## Thuật ngữ

| Thuật ngữ | Người ta nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Lượng tin | "Mức bất ngờ" | Số bit (hoặc nat) cần để mã hóa một sự kiện: $-\log(p)$ |
| Entropy | "Tính ngẫu nhiên" | Mức bất ngờ trung bình trên mọi kết quả của một phân phối. Đo mức bất định không thể giảm được. |
| Cross-entropy | "Hàm mất mát" | Mức bất ngờ trung bình khi dùng phân phối mô hình $Q $ để mã hóa các sự kiện từ phân phối thật $ P$. |
| KL divergence | "Khoảng cách giữa hai phân phối" | Số bit tăng thêm bị lãng phí khi dùng $Q $ thay vì $ P$. Bằng cross-entropy trừ entropy. Không đối xứng. |
| Thông tin tương hỗ | "X và Y liên quan thế nào" | Mức giảm bất định về $X $ khi biết $ Y$. Bằng 0 nghĩa là độc lập. |
| Softmax | "Biến logits thành xác suất" | Lấy hàm mũ rồi chuẩn hóa. Ánh xạ mọi vector thực thành một phân phối xác suất hợp lệ. |
| Perplexity | "Mô hình bối rối thế nào" | Hàm mũ của cross-entropy. Kích thước từ vựng hiệu quả mà mô hình đang lựa chọn ở mỗi bước. |
| Bit | "Đơn vị của Shannon" | Thông tin đo bằng log cơ số 2. Một bit giải quyết một lần tung đồng xu công bằng. |
| Nat | "Đơn vị của ML" | Thông tin đo bằng log tự nhiên. PyTorch và TensorFlow dùng theo mặc định. |
| Âm log-likelihood | "NLL loss" | Giống hệt loss cross-entropy với nhãn one-hot. Giảm thiểu nó tối đa hóa xác suất của các dự đoán đúng. |

## Đọc thêm

- [Shannon 1948: A Mathematical Theory of Communication](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf) - bài báo gốc, vẫn dễ đọc
- [Visual Information Theory (Chris Olah)](https://colah.github.io/posts/2015-09-Visual-Information/) - lời giải thích trực quan tốt nhất về entropy và KL divergence
- [PyTorch CrossEntropyLoss docs](https://pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html) - cách framework hiện thực những gì bạn vừa xây dựng

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/optimization) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/dimensionality-reduction)
