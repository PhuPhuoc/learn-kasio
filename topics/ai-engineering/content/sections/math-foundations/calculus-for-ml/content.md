---
schema: 1
id: calculus-for-ml
legacyId: phase-01-math-foundations/04-calculus-for-ml
title: Giải tích cho học máy
order: 4
numLabel: "04"
durationMin: 60
type: Kiến thức
language: Python, Julia
prereq: Phase 01, bài 01–03
summary: Đạo hàm cho biết hướng đi xuống. Mạng nơ-ron dùng thông tin đó để điều
  chỉnh trọng số và giảm giá trị hàm mất mát.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/04-calculus-for-ml/docs/en.md
---

## Mục tiêu học tập

* Tính đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* giải tích và đạo hàm số của các hàm thường dùng như bình phương, sigmoid và cross-entropy.
* Viết gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent cho hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* một chiều và hai chiều.
* Suy ra gradient của hồi quy tuyến tính và tự cập nhật trọng số.
* Giải thích ma trận *(chú thích: bảng số xếp theo hàng và cột)* Hessian, khai triển Taylor và mối liên hệ với các thuật toán tối ưu.

## Vấn đề

Một mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* có thể có hàng triệu trọng số. Mỗi trọng số giống một núm điều chỉnh. Giải tích cho biết tác động của việc vặn mỗi núm lên sai số.

Đạo hàm đo ảnh hưởng cục bộ của từng giá trị. Dựa vào dấu và độ lớn của nó, bạn có thể chọn một bước thử giảm loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* có cơ sở.

## Khái niệm

### Đạo hàm là gì?

Đạo hàm của $y=f(x)$ đo mức thay đổi của $ y $ khi bạn dịch $ x$ một lượng rất nhỏ.

Về hình học, đạo hàm là độ dốc của tiếp tuyến tại điểm đang xét.

Lấy $f(x)=x^2$ làm ví dụ.

| $x $ | $ f(x)$ | Độ dốc $ f'(x)$ |
|---|------|---------------|
| 0 | 0 | 0, tiếp tuyến nằm ngang ở đáy |
| 1 | 1 | 2 |
| 2 | 4 | 4, độ dốc tiếp tuyến ở điểm này |
| 3 | 9 | 6 |
Tại $x=2 $, dịch nhẹ sang phải làm $ y $ tăng xấp xỉ bốn lần độ dịch. Tại $ x=0$, độ dốc bằng 0 và đây là đáy của parabol.

Định nghĩa bằng giới hạn.

$$
f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}
$$

Trong mã, thay giới hạn bằng một $h$ nhỏ để lấy đạo hàm gần đúng.

### Đạo hàm riêng theo từng biến

Hàm loss có thể phụ thuộc hàng nghìn trọng số. Đạo hàm riêng theo một trọng số giữ các trọng số khác cố định.

$$
\begin{aligned}
f(x, y) &= x^2 + 3xy + y^2 \\[4pt]
\frac{\partial f}{\partial x} &= 2x + 3y \quad \text{(treat } y \text{ as a constant)} \\
\frac{\partial f}{\partial y} &= 3x + 2y \quad \text{(treat } x \text{ as a constant)}
\end{aligned}
$$
Mỗi đạo hàm riêng trả lời loss đổi thế nào khi chỉ thay một trọng số.

### Gradient gom các đạo hàm riêng

Với hàm $f(x,y,z)$, gradient là vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* chứa mọi đạo hàm riêng.

$$
\nabla f = \left[ \frac{\partial f}{\partial x}, \frac{\partial f}{\partial y}, \frac{\partial f}{\partial z} \right]
$$

Gradient chỉ hướng tăng nhanh nhất tại chỗ. Muốn giảm giá trị hàm thì đi ngược hướng đó.

Xét đường đồng mức của $f(x,y)=x^2+y^2$.
Bề mặt là dạng lòng bát. Đường đồng mức là các vòng tròn đồng tâm, đáy ở $(0,0)$.

| Điểm | Gradient | Hướng đi xuống |
|-------|--------|----------------------------|
| $(1,1)$ | $[2,2]$, ra xa đáy | $[-2,-2]$, hướng về đáy |
| $(0,0)$ | $[0,0]$, bằng phẳng ở đáy | $[0,0]$ |

Với gradient descent, tính gradient, đổi dấu rồi đi một bước theo hướng đó.

### Tối ưu hóa trong huấn luyện

Hàm mất mát $L(w_1,w_2,\ldots,w_n)$ đo sai lệch của mô hình. Huấn luyện tìm bộ trọng số làm nó giảm.

```
Gradient descent update rule:

  w_new = w_old - learning_rate * dL/dw

For every weight:
  1. Compute the partial derivative of loss with respect to that weight
  2. Subtract a small multiple of it from the weight
  3. Repeat
```
Tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* đặt độ dài bước. Quá lớn có thể vượt qua vùng tốt, quá nhỏ thì tiến chậm.

Nhìn mặt cắt loss theo một trọng số.

Thay $w $ làm $ L(w)$ biến thiên thành đường có đỉnh và đáy.

| Đặc điểm | Ý nghĩa |
|---------|-------------|
| Cực tiểu toàn cục | Điểm thấp nhất trên toàn miền. |
| Cực tiểu cục bộ | Thấp hơn điểm lân cận nhưng có thể cao hơn một nơi khác. |
| Độ dốc | Cho hướng giảm loss ngay tại điểm khởi hành. |

Gradient descent có thể dừng ở một cực tiểu cục bộ. Với mạng lớn, điểm yên ngựa và vùng phẳng cũng ảnh hưởng đến quá trình tối ưu.

### Đạo hàm số và đạo hàm giải tích

Hai cách tiếp cận thường gặp.

Dùng quy tắc giải tích để tìm công thức trực tiếp, chẳng hạn $f'(x)=2x $ khi $ f(x)=x^2$.

Đạo hàm số lấy giá trị của hàm tại $x+h $ và $ x-h$, rồi dùng tỉ số sai phân.

```
Numerical (central difference):

f'(x) ~= f(x + h) - f(x - h)
          -----------------------
                  2h

h = 0.0001 works well in practice
```
Đạo hàm số tiện để kiểm tra nhưng tốn lượt tính và có sai số. Đạo hàm giải tích cần công thức. Framework dùng vi phân tự động để áp dụng có hệ thống các quy tắc đạo hàm cho từng phép toán đã thực hiện.

### Tính tay đạo hàm của các hàm đơn giản

Đây là những mẫu sẽ lặp lại trong ML.
```
Function        Derivative       Used in
--------        ----------       -------
f(x) = x^2     f'(x) = 2x      Loss functions (MSE)
f(x) = wx + b  f'(w) = x        Linear layer (gradient w.r.t. weight)
                f'(b) = 1        Linear layer (gradient w.r.t. bias)
                f'(x) = w        Linear layer (gradient w.r.t. input)
f(x) = e^x     f'(x) = e^x     Softmax, attention
f(x) = ln(x)   f'(x) = 1/x     Cross-entropy loss
f(x) = 1/(1+e^-x)  f'(x) = f(x)(1-f(x))   Sigmoid activation
```
Ví dụ với $f(x)=x^2$.

```
f(x) = x^2    f'(x) = 2x

  x    f(x)   f'(x)   meaning
  -2    4      -4      slope tilts left (decreasing)
  -1    1      -2      slope tilts left (decreasing)
   0    0       0      flat (minimum!)
   1    1       2      slope tilts right (increasing)
   2    4       4      slope tilts right (increasing)
```

Ví dụ $f(w)=wx+b $ với $ x=3 $, $ b=1$.

```
f(w) = 3w + 1    f'(w) = 3
The derivative with respect to w is just x.
If x is big, a small change in w causes a big change in output.
```

### Quy tắc dây chuyền

Khi lồng một hàm trong hàm khác, dùng quy tắc dây chuyền để nhân các đạo hàm cục bộ.

```
If y = f(g(x)), then dy/dx = f'(g(x)) * g'(x)

Example: y = (3x + 1)^2
  outer: f(u) = u^2       f'(u) = 2u
  inner: g(x) = 3x + 1    g'(x) = 3
  dy/dx = 2(3x + 1) * 3 = 6(3x + 1)
```

Mạng nối các phép biến đổi tuyến tính và kích hoạt rồi tính loss. Lan truyền ngược áp dụng quy tắc dây chuyền từ đầu ra quay về đầu vào.

### Ma trận Hessian

Gradient đo độ dốc, Hessian mô tả độ cong.

Hessian chứa các đạo hàm riêng bậc hai. Phần tử $(i,j)$ cho biết đạo hàm theo biến $ i $ đổi thế nào theo biến $ j$.

$$
H_{ij} = \frac{\partial^2 f}{\partial x_i \, \partial x_j}
$$

Với hai biến, Hessian có kích thước $2\times2$.
$$
H = \begin{bmatrix} \dfrac{\partial^2 f}{\partial x^2} & \dfrac{\partial^2 f}{\partial x \, \partial y} \\[8pt] \dfrac{\partial^2 f}{\partial y \, \partial x} & \dfrac{\partial^2 f}{\partial y^2} \end{bmatrix}
$$

Tại điểm tới hạn, nơi gradient bằng 0, dấu các trị riêng của Hessian giúp phân loại điểm.

| Dấu trị riêng của Hessian | Ý nghĩa | Dạng bề mặt |
|-----------------|---------|-----------------|
| Tất cả dương | Cực tiểu cục bộ | Lòng bát hướng lên |
| Tất cả âm | Cực đại cục bộ | Lòng bát úp xuống |
| Có cả dương và âm | Điểm yên ngựa | Cong lên theo một hướng và cong xuống theo hướng khác |

Ví dụ điểm yên ngựa $f(x,y)=x^2-y^2$.

```
df/dx = 2x       df/dy = -2y
d^2f/dx^2 = 2    d^2f/dy^2 = -2    d^2f/dxdy = 0

H = | 2   0 |
    | 0  -2 |
Eigenvalues: 2 and -2 (one positive, one negative)
--> Saddle point at (0, 0)
```

So với lòng bát $f(x,y)=x^2+y^2$.

```
H = | 2  0 |
    | 0  2 |

Eigenvalues: 2 and 2 (both positive)
--> Local minimum at (0, 0)
```

Vai trò của Hessian trong ML.

Phương pháp Newton dùng thông tin độ cong để chọn bước. Công thức so với gradient descent như sau.
$$
\begin{aligned}
\text{Cập nhật Newton} \quad & w_{\text{new}} = w_{\text{old}} - H^{-1} \cdot \text{gradient} \\
\text{Gradient descent} \quad & w_{\text{new}} = w_{\text{old}} - \text{lr} \cdot \text{gradient}
\end{aligned}
$$

Ở những điều kiện phù hợp, Newton có thể hội tụ nhanh nhờ đổi tỉ lệ bước theo từng hướng cong.
Với $N $ tham số, toàn bộ Hessian có $ N^2$ phần tử. Một triệu tham số tạo ma trận một nghìn tỉ ô, nên thường phải dùng xấp xỉ.

| Phương pháp | Thông tin dùng | Chi phí theo ví dụ | Hội tụ |
|--------|-------------|------|-------------|
| Gradient descent | Đạo hàm bậc nhất | $O(N)$ mỗi bước | Tuyến tính trong điều kiện thích hợp |
| Newton | Hessian đầy đủ | $O(N^3)$ mỗi bước với cách giải trực tiếp | Bậc hai gần nghiệm trong điều kiện thích hợp |
| L-BFGS | Xấp xỉ từ lịch sử gradient | $O(N)$ với bộ nhớ lịch sử cố định | Thường nhanh hơn gradient descent |
| Adam | Bước thích nghi theo từng tham số | $O(N)$ mỗi bước | Phụ thuộc bài toán |
| Natural gradient | Ma trận thông tin Fisher | Có thể tốn $O(N^2)$ để biểu diễn | Phụ thuộc bài toán |
Adam thường dùng trong học sâu. Nó theo dõi moment bậc một và bậc hai của gradient để điều chỉnh bước từng tham số.

### Xấp xỉ Taylor

Có thể xấp xỉ hàm đủ trơn bằng một đa thức quanh điểm đang xét.

$$
f(x + h) = f(x) + f'(x)\,h + \frac{1}{2} f''(x)\,h^2 + \frac{1}{6} f'''(x)\,h^3 + \cdots
$$

Thêm số hạng có thể tăng độ chính xác gần điểm khai triển. Xa điểm đó, sai số xấp xỉ có thể lớn.

Khai triển Taylor giải thích một số bước tối ưu.
* Taylor bậc một xấp xỉ hàm bằng đường thẳng cục bộ. Chọn bước nhỏ theo $-f'(x)$ để đi xuống.

* Taylor bậc hai tạo một mô hình parabol cục bộ. Giải điểm dừng cho bước Newton $h=-f'(x)/f''(x)$ khi mẫu số khác 0.
* Loss trơn như MSE và cross-entropy trên logits giúp các xấp xỉ cục bộ có ích.
```
Approximation order    What it captures    Optimization method
-------------------    -----------------   -------------------
0th order (constant)   Just the value      Random search
1st order (linear)     Slope               Gradient descent
2nd order (quadratic)  Curvature           Newton's method
Higher orders          Finer structure     Rarely used in ML
```
Các bước tối ưu dựa trên gradient tận dụng xấp xỉ quanh vị trí hiện tại. Mỗi lần di chuyển, mô hình được xét lại tại điểm mới.

### Tích phân trong ML

Tích phân cộng dồn đại lượng, chẳng hạn diện tích dưới đường cong.

Dù công cụ tính thay bạn, nhiều khái niệm trong ML được định nghĩa bằng tích phân.

Với biến liên tục có mật độ $p(x)$, xác suất rơi giữa hai mốc là diện tích theo mật độ.

$$
P(a < X < b) = \int_a^b p(x) \, dx
$$

Tích phân từ $a $ đến $ b$ lấy đúng phần diện tích tương ứng với khoảng cần xét.

Kỳ vọng là trung bình có trọng số xác suất.
$$
\mathbb{E}[f(X)] = \int f(x) \, p(x) \, dx
$$

Loss kỳ vọng là tích phân trên phân phối dữ liệu. Huấn luyện dựa trên xấp xỉ thực nghiệm từ các mẫu đang có.

Độ phân kỳ KL đo sự khác nhau giữa hai phân phối.

$$
\mathrm{KL}(p \,\|\, q) = \int p(x) \log \frac{p(x)}{q(x)} \, dx
$$

KL xuất hiện trong VAE, chưng cất mô hình và suy luận Bayes.

Trong Bayes, tích phân ở mẫu số chuẩn hóa hậu nghiệm.
$$
p(w \mid \text{data}) = \frac{p(\text{data} \mid w) \, p(w)}{\int p(\text{data} \mid w) \, p(w) \, dw}
$$

Mẫu số chạy trên mọi giá trị tham số có thể có. Khi khó tính chính xác, có thể xấp xỉ bằng MCMC hoặc suy luận biến phân.

| Khái niệm | Ứng dụng ML |
|-----------------|----------------------|
| Diện tích dưới đường cong | Tính xác suất từ mật độ. |
| Kỳ vọng | Hàm mất mát và tối thiểu hóa rủi ro. |
| KL | VAE, tối ưu chính sách, chưng cất mô hình. |
| Chuẩn hóa | Hậu nghiệm Bayes, hoặc tổng ở mẫu số softmax rời rạc. |
| Likelihood biên | So mô hình, cận dưới ELBO. |

### Quy tắc dây chuyền nhiều biến trên đồ thị tính toán

Trong mạng, một biến có thể đi qua nhiều nhánh rồi hợp lại. Đồ thị xác định đường đi của các đạo hàm.

```mermaid
graph TD
    x["Đầu vào x"] -->|"× w"| z1["z1 = w*x"]
    z1 -->|"+ b"| z2["z2 = w*x + b"]
    z2 -->|"sigmoid"| a["a = sigmoid(z2)"]
    a -->|"Tính loss"| L["L = -(y*log(a) + (1-y)*log(1-a))"]
```

Khi truyền ngược, tính gradient từ phải sang trái trên đồ thị.
```mermaid
graph TD
    dL["dL/dL = 1"] -->|"dL/da"| da["dL/da = -y/a + (1-y)/(1-a)"]
    da -->|"da/dz2 = a(1-a)"| dz2["dL/dz2 = dL/da * a(1-a)"]
    dz2 -->|"dz2/dw = x"| dw["dL/dw = dL/dz2 * x"]
    dz2 -->|"dz2/db = 1"| db["dL/db = dL/dz2 * 1"]
```

Nhân các đạo hàm cục bộ dọc theo từng đường. Nếu một tham số ảnh hưởng loss qua nhiều nhánh, cộng đóng góp của các đường đi.
Lan truyền ngược thực hiện quy tắc này có hệ thống từ đầu ra về các đầu vào.

### Ma trận Jacobian

Đạo hàm của một ánh xạ từ vector sang vector mang dạng ma trận. Jacobian chứa đạo hàm riêng của từng đầu ra theo từng đầu vào.

Với $f:\mathbb{R}^n\to\mathbb{R}^m $, Jacobian có $ m $ hàng và $ n$ cột.

| | $x_1 $ | $ x_2 $ | ... | $ x_n$ |
|---|---|---|---|---|
| $f_1 $ | $\partial f_1/\partial x_1 $ | $\partial f_1/\partial x_2 $ | ... | $\partial f_1/\partial x_n$ |
| $f_2 $ | $\partial f_2/\partial x_1 $ | $\partial f_2/\partial x_2 $ | ... | $\partial f_2/\partial x_n$ |
| ... | ... | ... | ... | ... |
| $f_m $ | $\partial f_m/\partial x_1 $ | $\partial f_m/\partial x_2 $ | ... | $\partial f_m/\partial x_n$ |
Framework tính việc này tự động. Một tầng đi từ $n $ đầu vào sang $ m $ đầu ra có Jacobian $ m\times n$. Với quy ước gradient cột, lan truyền ngược dùng chuyển vị của nó.

### Gradient trong mạng nơ-ron

Gradient theo từng trọng số cho biết cách điều chỉnh trọng số đó để giảm loss.

```mermaid
graph TD
    subgraph Forward["Lượt tính xuôi"]
        I["Đầu vào"] --> W1["W1"] --> R["ReLU"] --> W2["W2"] --> S["softmax"] --> L["Loss"]
    end
```

```mermaid
graph TD
    subgraph Backward["Lượt lan truyền ngược"]
        dL["dL/dloss"] --> dW2["dL/dW2"] --> d2["…"] --> dW1["dL/dW1"]
    end
```
Với hai ma trận trọng số, cập nhật từng ma trận bằng gradient của chính nó.
* `W1 = W1 - lr * dL/dW1`
* `W2 = W2 - lr * dL/dW2`

Tính xuôi để có dự đoán và loss, tính ngược để có gradient, rồi cập nhật trọng số. Vòng lặp huấn luyện lặp lại các bước ấy.

![Tiếp tuyến tại một điểm cho biết độ dốc của hàm tại điểm đó.](assets/derivative-tangent.png)

*Tiếp tuyến tại một điểm cho biết độ dốc của hàm tại điểm đó.*

## Thực hành

### Bước 1. Tự tính đạo hàm số

```python
def numerical_derivative(f, x, h=1e-7):
    return (f(x + h) - f(x - h)) / (2 * h)

def f(x):
    return x ** 2

for x in [-2, -1, 0, 1, 2]:
    numerical = numerical_derivative(f, x)
    analytical = 2 * x
    print(f"x={x:2d}  f'(x) numerical={numerical:.6f}  analytical={analytical:.1f}")
```

Đối chiếu đạo hàm số với đạo hàm giải tích. Chúng gần nhau đến nhiều chữ số thập phân.

### Bước 2. Đạo hàm riêng và gradient

```python
def numerical_gradient(f, point, h=1e-7):
    gradient = []
    for i in range(len(point)):
        point_plus = list(point)
        point_minus = list(point)
        point_plus[i] += h
        point_minus[i] -= h
        partial = (f(point_plus) - f(point_minus)) / (2 * h)
        gradient.append(partial)
    return gradient

def f_multi(point):
    x, y = point
    return x**2 + 3*x*y + y**2

grad = numerical_gradient(f_multi, [1.0, 2.0])
print(f"Numerical gradient at (1,2): {[f'{g:.4f}' for g in grad]}")
print(f"Analytical gradient at (1,2): [2*1+3*2, 3*1+2*2] = [{2*1+3*2}, {3*1+2*2}]")
```

### Bước 3. Tìm cực tiểu của $f(x)=x^2$

```python
x = 5.0
lr = 0.1
for step in range(20):
    grad = 2 * x
    x = x - lr * grad
    print(f"step {step:2d}  x={x:8.4f}  f(x)={x**2:10.6f}")
```

Bắt đầu tại $x=5 $, từng bước tiến gần cực tiểu ở $ x=0$.

### Bước 4. Gradient descent cho một hàm hai biến

```python
def f_2d(point):
    x, y = point
    return x**2 + y**2

point = [4.0, 3.0]
lr = 0.1
for step in range(30):
    grad = numerical_gradient(f_2d, point)
    point = [p - lr * g for p, g in zip(point, grad)]
    loss = f_2d(point)
    if step % 5 == 0 or step == 29:
        print(f"step {step:2d}  point=({point[0]:7.4f}, {point[1]:7.4f})  f={loss:.6f}")
```

### Bước 5. So đạo hàm số với đạo hàm giải tích

```python
import math

test_functions = [
    ("x^2",      lambda x: x**2,          lambda x: 2*x),
    ("x^3",      lambda x: x**3,          lambda x: 3*x**2),
    ("sin(x)",   lambda x: math.sin(x),   lambda x: math.cos(x)),
    ("e^x",      lambda x: math.exp(x),   lambda x: math.exp(x)),
    ("1/x",      lambda x: 1/x,           lambda x: -1/x**2),
]

x = 2.0
print(f"{'Function':<12} {'Numerical':>12} {'Analytical':>12} {'Error':>12}")
print("-" * 50)
for name, f, df in test_functions:
    num = numerical_derivative(f, x)
    ana = df(x)
    err = abs(num - ana)
    print(f"{name:<12} {num:12.6f} {ana:12.6f} {err:12.2e}")
```

### Bước 6. Tính Hessian bằng sai phân

```python
def hessian_2d(f, x, y, h=1e-5):
    fxx = (f(x + h, y) - 2 * f(x, y) + f(x - h, y)) / (h ** 2)
    fyy = (f(x, y + h) - 2 * f(x, y) + f(x, y - h)) / (h ** 2)
    fxy = (f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) / (4 * h ** 2)
    return [[fxx, fxy], [fxy, fyy]]

def saddle(x, y):
    return x ** 2 - y ** 2

def bowl(x, y):
    return x ** 2 + y ** 2

H_saddle = hessian_2d(saddle, 0.0, 0.0)
H_bowl = hessian_2d(bowl, 0.0, 0.0)
print(f"Saddle Hessian: {H_saddle}")  # [[2, 0], [0, -2]] -- mixed signs
print(f"Bowl Hessian:   {H_bowl}")    # [[2, 0], [0, 2]]  -- both positive
```

Hàm yên ngựa có hai trị riêng $2 $ và $-2 $. Hàm lòng bát có hai trị riêng $ 2$, đều dương.

### Bước 7. Thử xấp xỉ Taylor

```python
import math

def taylor_approx(f, f_prime, f_double_prime, x0, h, order=2):
    result = f(x0)
    if order >= 1:
        result += f_prime(x0) * h
    if order >= 2:
        result += 0.5 * f_double_prime(x0) * h ** 2
    return result

x0 = 0.0
for h in [0.1, 0.5, 1.0, 2.0]:
    true_val = math.sin(h)
    t1 = taylor_approx(math.sin, math.cos, lambda x: -math.sin(x), x0, h, order=1)
    t2 = taylor_approx(math.sin, math.cos, lambda x: -math.sin(x), x0, h, order=2)
    print(f"h={h:.1f}  sin(h)={true_val:.4f}  order1={t1:.4f}  order2={t2:.4f}")
```
Gần $x_0=0 $, Taylor bậc một cho $\sin(x)\approx x $. Sai số tăng khi $ h$ lớn. Bước ngắn giúp xấp xỉ cục bộ có hiệu lực hơn.

### Bước 8. Áp dụng vào một mạng nơ-ron

```python
import random

random.seed(42)

w = random.gauss(0, 1)
b = random.gauss(0, 1)
lr = 0.01

xs = [1.0, 2.0, 3.0, 4.0, 5.0]
ys = [3.0, 5.0, 7.0, 9.0, 11.0]

for epoch in range(200):
    total_loss = 0
    dw = 0
    db = 0
    for x, y in zip(xs, ys):
        pred = w * x + b
        error = pred - y
        total_loss += error ** 2
        dw += 2 * error * x
        db += 2 * error
    dw /= len(xs)
    db /= len(xs)
    total_loss /= len(xs)
    w -= lr * dw
    b -= lr * db
    if epoch % 40 == 0 or epoch == 199:
        print(f"epoch {epoch:3d}  w={w:.4f}  b={b:.4f}  loss={total_loss:.6f}")

print(f"\nLearned: y = {w:.2f}x + {b:.2f}")
print(f"Actual:  y = 2x + 1")
```

Vòng huấn luyện đi qua dự đoán, tính loss, tính gradient, rồi cập nhật trọng số.

## Áp dụng

NumPy giúp viết phép toán theo mảng ngắn gọn hơn.

```python
import numpy as np

x = np.array([1, 2, 3, 4, 5], dtype=float)
y = np.array([3, 5, 7, 9, 11], dtype=float)

w, b = np.random.randn(), np.random.randn()
lr = 0.01

for epoch in range(200):
    pred = w * x + b
    error = pred - y
    loss = np.mean(error ** 2)
    dw = np.mean(2 * error * x)
    db = np.mean(2 * error)
    w -= lr * dw
    b -= lr * db

print(f"Learned: y = {w:.2f}x + {b:.2f}")
```
Bạn đã tự dựng gradient descent. PyTorch tự tính gradient, còn nguyên tắc cập nhật vẫn như trên.

## Bài tập

1. Viết `numerical_second_derivative(f, x)` bằng hai lần dùng `numerical_derivative`. Xác minh đạo hàm bậc hai của $x^3 $ tại $ x=2$ bằng 12.
2. Bắt đầu tại $(0,0)$ và tối ưu $ f(x,y)=(x-3)^2+(y+1)^2 $. Kiểm tra có hội tụ về $(3,-1)$ không.
3. Thêm momentum, giữ một vector vận tốc tích lũy gradient trước. So thời gian hội tụ trên $f(x)=x^4-3x^2$.

### Gợi ý

**Bài 1.** Truyền hàm trả `numerical_derivative(f, x)` vào một lượt đạo hàm khác. Nếu sai số lớn, thử `h=1e-4` cho cả hai.

**Bài 2.** Gradient là $(2(x-3),2(y+1))$. Gọi `gradient_descent_nd`, in điểm mỗi 10 bước và kiểm tra giá trị tiến gần 0.
**Bài 3.** Cập nhật `v = momentum * v - lr * grad`, rồi cộng `v` vào `x`. Đếm số bước đến khi gradient gần 0. Hai cực tiểu là $x=\pm\sqrt{1.5}\approx\pm1.225$.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Đạo hàm | Độ dốc | Tốc độ đổi đầu ra theo đầu vào ở một điểm. |
| Đạo hàm riêng | Độ dốc theo một biến | Tính khi giữ các biến khác cố định. |
| Gradient | Vector độ dốc | Gom đạo hàm riêng và chỉ hướng tăng nhanh nhất. |
| Gradient descent | Đi xuống | Trừ gradient đã nhân với tốc độ học khỏi bộ tham số. |
| Tốc độ học | Cỡ bước | Quá lớn có thể gây phân kỳ, quá nhỏ có thể hội tụ chậm. |
| Quy tắc dây chuyền | Nhân đạo hàm cục bộ | $df/dx=(df/dg)(dg/dx)$ cho hàm hợp. |
| Jacobian | Ma trận đạo hàm bậc nhất | Chứa đạo hàm mỗi đầu ra theo mỗi đầu vào. |
| Đạo hàm số | Sai phân hữu hạn | Dùng các giá trị hàm tại các điểm rất gần. |
| Lan truyền ngược | Vi phân tự động chế độ ngược | Tính gradient theo các cạnh từ đầu ra về đầu vào. |
| Hessian | Ma trận đạo hàm bậc hai | Mô tả độ cong. Xác định dương tại điểm tới hạn cho cực tiểu cục bộ. |
| Taylor | Xấp xỉ đa thức | Dùng các đạo hàm tại một điểm để xấp xỉ hàm ở gần điểm ấy. |
| Tích phân | Tổng liên tục | Tích lũy trên một miền, dùng trong xác suất, kỳ vọng và KL. |

## Đọc thêm

* [3Blue1Brown: Essence of Calculus](https://www.3blue1brown.com/topics/calculus) minh họa đạo hàm, tích phân và quy tắc dây chuyền.
* [Stanford CS231n: Backpropagation](https://cs231n.github.io/optimization-2/) giải thích cách gradient đi qua các tầng.

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/matrix-transformations) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/chain-rule-and-autodiff)
