---
schema: 1
id: chain-rule-and-autodiff
legacyId: phase-01-math-foundations/05-chain-rule-and-autodiff
title: Quy tắc dây chuyền và vi phân tự động
order: 5
numLabel: "05"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01, bài 04 (Đạo hàm và gradient )
summary: Quy tắc dây chuyền là động cơ đằng sau mọi mạng nơ-ron biết học.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/05-chain-rule-and-autodiff/docs/en.md
---

## Mục tiêu học tập

- Xây dựng bộ vi phân tự động (autograd) tối giản với lớp `Value`: ghi lại phép toán và tính gradient bằng vi phân tự động chế độ ngược.
- Thực hiện lượt xuôi và lượt ngược trên đồ thị tính toán nhờ sắp xếp topo.
- Dựng và huấn luyện một perceptron nhiều tầng trên bài toán XOR chỉ bằng bộ autograd tự viết.
- Kiểm tra độ đúng của autograd bằng kiểm tra gradient, đối chiếu với đạo hàm số dùng sai phân hữu hạn.

## Vấn đề

Bạn đã có thể tính đạo hàm của các hàm đơn giản. Nhưng mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* không phải là một hàm đơn giản. Nó là hàng trăm hàm ghép với nhau: nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*, cộng bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*, áp dụng hàm kích hoạt, nhân ma trận lần nữa, softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*, loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* entropy chéo. Đầu ra là một hàm của một hàm của một hàm.

Để huấn luyện mạng, bạn cần gradient của loss theo từng trọng số. Làm bằng tay là bất khả thi với hàng triệu tham số. Làm bằng số (sai phân hữu hạn) thì quá chậm.

Quy tắc dây chuyền cho bạn phần toán học. Vi phân tự động cho bạn thuật toán. Kết hợp lại, bạn tính được gradient chính xác qua các phép hợp hàm tùy ý, với thời gian tỷ lệ thuận với một lượt xuôi.

Đây chính là cách PyTorch, TensorFlow và JAX hoạt động. Bạn sẽ tự dựng một phiên bản thu nhỏ từ đầu.

## Khái niệm

### Quy tắc dây chuyền

Nếu $y = f(g(x))$, đạo hàm của $ y $ theo $ x$ là:

```math
\frac{dy}{dx} = \frac{dy}{dg} \cdot \frac{dg}{dx} = f'(g(x)) \cdot g'(x)
```

Nhân các đạo hàm dọc theo dây chuyền. Mỗi mắt xích đóng góp đạo hàm cục bộ của nó.

Ví dụ: $y = \sin(x^2)$

```math
\begin{aligned}
g(x) &= x^2 \qquad & g'(x) &= 2x \\
f(g) &= \sin(g) \qquad & f'(g) &= \cos(g) \\[4pt]
\frac{dy}{dx} &= \cos(x^2) \cdot 2x
\end{aligned}
```

Với các phép hợp sâu hơn, dây chuyền được nối dài:

```math
\begin{aligned}
y &= f(g(h(x))) \\[4pt]
\frac{dy}{dx} &= f'(g(h(x))) \cdot g'(h(x)) \cdot h'(x)
\end{aligned}
```

Mỗi tầng trong mạng nơ-ron là một mắt xích trong dây chuyền này.

### Đồ thị tính toán

Đồ thị tính toán giúp quy tắc dây chuyền trở nên trực quan. Mỗi phép toán là một nút. Dữ liệu chảy xuôi qua đồ thị. Gradient chảy ngược lại.

**Lượt xuôi (tính giá trị):**

```mermaid
graph TD
    x1["x1 = 2"] --> mul["Nhân"]
    x2["x2 = 3"] --> mul
    mul -->|"a = 6"| add["Cộng"]
    b["b = 1"] --> add
    add -->|"c = 7"| relu["ReLU"]
    relu -->|"y = 7"| y["Đầu ra y"]
```

**Lượt ngược (tính gradient):**

```mermaid
graph TD
    dy["dy/dy = 1"] -->|"relu′(c) = 1 vì c > 0"| dc["dy/dc = 1"]
    dc -->|"dc/da = 1"| da["dy/da = 1"]
    dc -->|"dc/db = 1"| db["dy/db = 1"]
    da -->|"da/dx1 = x2 = 3"| dx1["dy/dx1 = 3"]
    da -->|"da/dx2 = x1 = 2"| dx2["dy/dx2 = 2"]
```

Lượt ngược áp dụng quy tắc dây chuyền tại mỗi nút, lan truyền gradient từ đầu ra về đầu vào.

### Chế độ xuôi và chế độ ngược

Có hai cách để áp dụng quy tắc dây chuyền qua đồ thị.

**Chế độ xuôi** bắt đầu từ đầu vào và đẩy đạo hàm về phía trước. Nó tính $dx/dx = 1$ rồi lan truyền qua từng phép toán. Phù hợp khi có ít đầu vào và nhiều đầu ra.

```
Forward mode: seed dx/dx = 1, propagate forward

  x = 2       (dx/dx = 1)
  a = x^2     (da/dx = 2x = 4)
  y = sin(a)  (dy/dx = cos(a) * da/dx = cos(4) * 4 = -2.615)
```

**Chế độ ngược** bắt đầu từ đầu ra và kéo gradient ngược về. Nó tính $dy/dy = 1$ rồi lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* qua từng phép toán. Phù hợp khi có nhiều đầu vào và ít đầu ra.

```
Reverse mode: seed dy/dy = 1, propagate backward

  y = sin(a)  (dy/dy = 1)
  a = x^2     (dy/da = cos(a) = cos(4) = -0.654)
  x = 2       (dy/dx = dy/da * da/dx = -0.654 * 4 = -2.615)
```

Mạng nơ-ron có hàng triệu đầu vào (trọng số) và một đầu ra (loss). Chế độ ngược tính toàn bộ gradient chỉ với một lượt ngược. Đó là lý do lan truyền ngược dùng chế độ ngược.

| Chế độ | Hạt giống | Hướng | Phù hợp khi |
|------|------|-----------|-----------|
| Xuôi | $dx_i/dx_i = 1$ | Đầu vào tới đầu ra | Ít đầu vào, nhiều đầu ra |
| Ngược | $dy/dy = 1$ | Đầu ra về đầu vào | Nhiều đầu vào, ít đầu ra (mạng nơ-ron) |

### Số đối ngẫu cho chế độ xuôi

Chế độ xuôi có thể được cài đặt rất gọn bằng số đối ngẫu. Một số đối ngẫu có dạng $a + b\epsilon $, trong đó $\epsilon^2 = 0$.

```
Dual number: (value, derivative)

(2, 1) means: value is 2, derivative w.r.t. x is 1

Arithmetic rules:
  (a, a') + (b, b') = (a+b, a'+b')
  (a, a') * (b, b') = (a*b, a'*b + a*b')
  sin(a, a')         = (sin(a), cos(a)*a')
```

Khởi tạo biến đầu vào với đạo hàm bằng 1. Đạo hàm sẽ tự động lan truyền qua mọi phép toán.

### Xây dựng bộ máy autograd

Một bộ máy autograd cần ba thứ:

1. **Bọc giá trị.** Bọc mỗi số trong một đối tượng lưu giá trị và gradient của nó.
2. **Ghi đồ thị.** Mỗi phép toán ghi lại đầu vào và hàm gradient cục bộ.
3. **Lượt ngược.** Sắp xếp topo đồ thị, rồi duyệt theo chiều ngược lại, áp dụng quy tắc dây chuyền tại mỗi nút.

Đây chính xác là những gì `autograd` của PyTorch làm. Lớp `torch.Tensor` bọc giá trị, ghi lại phép toán khi `requires_grad=True`, và tính gradient khi bạn gọi `.backward()`.

### Cách autograd của PyTorch hoạt động bên trong

Khi bạn viết mã PyTorch:

```python
x = torch.tensor(2.0, requires_grad=True)
y = x ** 2 + 3 * x + 1
y.backward()
print(x.grad)  # 7.0 = 2*x + 3 = 2*2 + 3
```

Bên trong, PyTorch:

1. Tạo một nút `Tensor` cho `x` với `requires_grad=True`.
2. Mỗi phép toán (`**`, `*`, `+`) tạo một nút mới và ghi lại hàm lan truyền ngược.
3. `y.backward()` kích hoạt vi phân tự động chế độ ngược qua đồ thị đã ghi.
4. `grad_fn` của mỗi nút tính gradient cục bộ và chuyển cho các nút cha.
5. Gradient được tích lũy vào thuộc tính `.grad` bằng phép cộng (không phải ghi đè).

Đồ thị là động (define-by-run). Mỗi lượt xuôi dựng một đồ thị mới. Đó là lý do PyTorch hỗ trợ luồng điều khiển (if/else, vòng lặp) bên trong mô hình.

![Qua mỗi phép toán, nhân đạo hàm cục bộ theo quy tắc dây chuyền.](assets/chain-rule.png)

*Qua mỗi phép toán, nhân đạo hàm cục bộ theo quy tắc dây chuyền.*

## Thực hành

### Bước 1. Lớp Value

```python
class Value:
    def __init__(self, data, children=(), op=''):
        self.data = data
        self.grad = 0.0
        self._backward = lambda: None
        self._prev = set(children)
        self._op = op

    def __repr__(self):
        return f"Value(data={self.data:.4f}, grad={self.grad:.4f})"
```

Mỗi `Value` lưu giá trị số, gradient (ban đầu bằng 0), một hàm lan truyền ngược, và con trỏ tới các nút con đã tạo ra nó.

### Bước 2. Phép toán có theo dõi gradient

```python
    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other), '+')
        def _backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other), '*')
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def relu(self):
        out = Value(max(0, self.data), (self,), 'relu')
        def _backward():
            self.grad += (1.0 if out.data > 0 else 0.0) * out.grad
        out._backward = _backward
        return out
```

Mỗi phép toán tạo ra một closure biết cách tính gradient cục bộ và nhân với gradient phía sau (`out.grad`). Toán tử `+=` xử lý trường hợp một giá trị được dùng trong nhiều phép toán.

### Bước 3. Lượt ngược

```python
    def backward(self):
        topo = []
        visited = set()
        def build_topo(v):
            if v not in visited:
                visited.add(v)
                for child in v._prev:
                    build_topo(child)
                topo.append(v)
        build_topo(self)

        self.grad = 1.0
        for v in reversed(topo):
            v._backward()
```

Sắp xếp topo bảo đảm gradient của mỗi nút được tính đầy đủ trước khi truyền xuống các nút con. Gradient hạt giống là 1.0 ($dy/dy = 1$).

### Bước 4. Thêm phép toán để có bộ máy hoàn chỉnh

Lớp Value cơ bản xử lý cộng, nhân và relu. Một bộ máy autograd thực sự cần nhiều hơn. Dưới đây là các phép toán bạn cần để xây dựng mạng nơ-ron:

```python
    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + (-other)

    def __radd__(self, other):
        return self + other

    def __rmul__(self, other):
        return self * other

    def __rsub__(self, other):
        return other + (-self)

    def __pow__(self, n):
        out = Value(self.data ** n, (self,), f'**{n}')
        def _backward():
            self.grad += n * (self.data ** (n - 1)) * out.grad
        out._backward = _backward
        return out

    def __truediv__(self, other):
        return self * (other ** -1) if isinstance(other, Value) else self * (Value(other) ** -1)

    def exp(self):
        import math
        e = math.exp(self.data)
        out = Value(e, (self,), 'exp')
        def _backward():
            self.grad += e * out.grad
        out._backward = _backward
        return out

    def log(self):
        import math
        out = Value(math.log(self.data), (self,), 'log')
        def _backward():
            self.grad += (1.0 / self.data) * out.grad
        out._backward = _backward
        return out

    def tanh(self):
        import math
        t = math.tanh(self.data)
        out = Value(t, (self,), 'tanh')
        def _backward():
            self.grad += (1 - t ** 2) * out.grad
        out._backward = _backward
        return out
```

**Vai trò của từng phép toán:**

| Phép toán | Quy tắc truyền ngược | Dùng trong |
|-----------|--------------|---------|
| `__sub__` | Tận dụng phép cộng + phép đối | Tính loss (`pred - target`) |
| `__pow__` | $n \cdot x^{n-1}$ | Hàm kích hoạt đa thức, MSE ($\text{error}^2$) |
| `__truediv__` | Tận dụng phép nhân + lũy thừa bậc -1 | Chuẩn hóa, co giãn learning rate |
| `exp` | $\exp(x) \cdot \text{gradient upstream}$ | Softmax, log-likelihood |
| `log` | $(1/x) \cdot \text{gradient upstream}$ | Loss entropy chéo, log xác suất |
| `tanh` | $(1 - \tanh^2) \cdot \text{gradient upstream}$ | Hàm kích hoạt kinh điển |

Phần tinh tế: `__sub__` và `__truediv__` được định nghĩa từ các phép toán sẵn có. Chúng tự động có gradient đúng vì quy tắc dây chuyền ghép qua các phép cộng/nhân/lũy thừa bên dưới.

### Bước 5. MLP nhỏ tự viết từ đầu

Với lớp Value đầy đủ, bạn có thể xây dựng mạng nơ-ron. Không cần PyTorch, không cần NumPy. Chỉ có Value và quy tắc dây chuyền.

```python
import random

class Neuron:
    def __init__(self, n_inputs):
        self.w = [Value(random.uniform(-1, 1)) for _ in range(n_inputs)]
        self.b = Value(0.0)

    def __call__(self, x):
        act = sum((wi * xi for wi, xi in zip(self.w, x)), self.b)
        return act.tanh()

    def parameters(self):
        return self.w + [self.b]

class Layer:
    def __init__(self, n_inputs, n_outputs):
        self.neurons = [Neuron(n_inputs) for _ in range(n_outputs)]

    def __call__(self, x):
        return [n(x) for n in self.neurons]

    def parameters(self):
        return [p for n in self.neurons for p in n.parameters()]

class MLP:
    def __init__(self, sizes):
        self.layers = [Layer(sizes[i], sizes[i+1]) for i in range(len(sizes)-1)]

    def __call__(self, x):
        for layer in self.layers:
            x = layer(x)
        return x[0] if len(x) == 1 else x

    def parameters(self):
        return [p for layer in self.layers for p in layer.parameters()]
```

`Neuron` tính `tanh(w1*x1 + w2*x2 + ... + b)`. `Layer` là một danh sách nơ-ron. `MLP` xếp chồng các tầng. Mọi trọng số đều là `Value`, nên gọi `loss.backward()` sẽ lan truyền gradient tới mọi tham số.

**Huấn luyện trên bài toán XOR:**

```python
random.seed(42)
model = MLP([2, 4, 1])  # 2 inputs, 4 hidden neurons, 1 output

xs = [[0, 0], [0, 1], [1, 0], [1, 1]]
ys = [-1, 1, 1, -1]  # XOR pattern (using -1/1 for tanh)

for step in range(100):
    preds = [model(x) for x in xs]
    loss = sum((p - y) ** 2 for p, y in zip(preds, ys))

    for p in model.parameters():
        p.grad = 0.0
    loss.backward()

    lr = 0.05
    for p in model.parameters():
        p.data -= lr * p.grad

    if step % 20 == 0:
        print(f"step {step:3d}  loss = {loss.data:.4f}")

print("\nPredictions after training:")
for x, y in zip(xs, ys):
    print(f"  input={x}  target={y:2d}  pred={model(x).data:6.3f}")
```

Đây chính là micrograd. Một vòng huấn luyện mạng nơ-ron hoàn chỉnh bằng Python thuần với vi phân tự động. Mọi framework học sâu thương mại đều làm điều tương tự ở quy mô khổng lồ.

### Bước 6. Kiểm tra gradient

Làm sao biết autograd của bạn đúng? So nó với đạo hàm số. Đó là kiểm tra gradient.

```python
def gradient_check(build_expr, x_val, h=1e-7):
    x = Value(x_val)
    y = build_expr(x)
    y.backward()
    autodiff_grad = x.grad

    y_plus = build_expr(Value(x_val + h)).data
    y_minus = build_expr(Value(x_val - h)).data
    numerical_grad = (y_plus - y_minus) / (2 * h)

    diff = abs(autodiff_grad - numerical_grad)
    return autodiff_grad, numerical_grad, diff
```

Thử nó với một biểu thức phức tạp:

```python
def expr(x):
    return (x ** 3 + x * 2 + 1).tanh()

ad, num, diff = gradient_check(expr, 0.5)
print(f"Autodiff:  {ad:.8f}")
print(f"Numerical: {num:.8f}")
print(f"Difference: {diff:.2e}")
# Difference should be < 1e-5
```

Kiểm tra gradient rất cần thiết khi cài đặt phép toán mới. Nếu lượt ngược có lỗi, phép kiểm tra số sẽ phát hiện. Mọi bản cài đặt học sâu nghiêm túc đều chạy kiểm tra gradient trong quá trình phát triển.

**Khi nào nên dùng kiểm tra gradient:**

| Tình huống | Có nên kiểm tra gradient? |
|-----------|-------------------|
| Thêm phép toán mới vào autograd | Có, luôn luôn |
| Gỡ lỗi vòng huấn luyện không hội tụ | Có, kiểm tra gradient trước |
| Huấn luyện ở môi trường production | Không, quá chậm (tốn gấp đôi lượt xuôi cho mỗi tham số) |
| Unit test cho mã autograd | Có, nên tự động hóa |

### Bước 7. Đối chiếu với phép tính tay

```python
x1 = Value(2.0)
x2 = Value(3.0)
a = x1 * x2          # a = 6.0
b = a + Value(1.0)    # b = 7.0
y = b.relu()          # y = 7.0

y.backward()

print(f"y = {y.data}")          # 7.0
print(f"dy/dx1 = {x1.grad}")   # 3.0 (= x2)
print(f"dy/dx2 = {x2.grad}")   # 2.0 (= x1)
```

Kiểm tra tay: `y = relu(x1*x2 + 1)`. Vì `x1*x2 + 1 = 7 > 0`, relu là hàm đồng nhất.
`dy/dx1 = x2 = 3`. `dy/dx2 = x1 = 2`. Bộ máy khớp với tính tay.

## Áp dụng

### Đối chiếu với PyTorch

```python
import torch

x1 = torch.tensor(2.0, requires_grad=True)
x2 = torch.tensor(3.0, requires_grad=True)
a = x1 * x2
b = a + 1.0
y = torch.relu(b)
y.backward()

print(f"PyTorch dy/dx1 = {x1.grad.item()}")  # 3.0
print(f"PyTorch dy/dx2 = {x2.grad.item()}")  # 2.0
```

Cùng gradient. Bộ máy của bạn cho cùng kết quả với PyTorch vì toán học giống nhau: vi phân tự động chế độ ngược nhờ quy tắc dây chuyền.

### Một biểu thức phức tạp hơn

```python
a = Value(2.0)
b = Value(-3.0)
c = Value(10.0)
f = (a * b + c).relu()  # relu(2*(-3) + 10) = relu(4) = 4

f.backward()
print(f"df/da = {a.grad}")  # -3.0 (= b)
print(f"df/db = {b.grad}")  #  2.0 (= a)
print(f"df/dc = {c.grad}")  #  1.0
```

## Đầu ra của bài

Bài học này tạo ra:
- `outputs/skill-autodiff.md` — kỹ năng xây dựng và gỡ lỗi hệ thống autograd
- `code/autodiff.py` — bộ máy autograd tối giản bạn có thể mở rộng

Lớp Value xây dựng ở đây là nền tảng cho vòng huấn luyện mạng nơ-ron trong Phase 3.

## Bài tập

1. Thêm `__pow__` vào lớp Value để tính `x ** n`. Kiểm tra $\frac{d}{dx}(x^3)$ tại $ x=2$ bằng `12.0`.

2. Thêm `tanh` làm hàm kích hoạt. Kiểm tra $\tanh'(0) = 1 $ và $\tanh'(2) = 0.0707$ (xấp xỉ).

3. Dựng đồ thị tính toán cho một nơ-ron: `y = relu(w1*x1 + w2*x2 + b)`. Tính cả năm gradient và đối chiếu với PyTorch.

4. Cài đặt vi phân tự động chế độ xuôi bằng số đối ngẫu. Tạo lớp `Dual` và kiểm tra nó cho cùng đạo hàm với bộ máy chế độ ngược.

### Gợi ý

**Bài 1.** `Value` đã định nghĩa `__pow__`. Đọc `_backward` để xác nhận nó áp dụng $n x^{n-1}$ lên gradient truyền vào. Chạy `x = Value(2.0)`, `y = x ** 3`, `y.backward()`; `x.grad` phải bằng 12.0.

**Bài 2.** Dùng $\tanh'(x) = 1 - \tanh(x)^2$ trong `_backward`. Đối chiếu với sai phân hữu hạn: $\frac{\tanh(x + h) - \tanh(x - h)}{2h}$ phải khớp tại $ x = 0 $ và $ x = 2$.

**Bài 3.** Dựng `w1*x1 + w2*x2 + b` từ các đối tượng `Value`, áp dụng `relu`, rồi gọi `backward`. Trước khi so với PyTorch, hãy tính tay: nếu đầu vào của `relu` dương, gradient theo `w1` bằng `x1`; nếu âm, cả năm gradient đều bằng 0.

**Bài 4.** Mỗi `Dual` lưu một giá trị và một đạo hàm; dùng quy tắc tích $(a, a')(b, b') = (ab, a'b + ab')$ cho phép nhân. Khởi tạo đầu vào với đạo hàm 1 rồi so kết quả với `x.grad` của bộ máy chế độ ngược cho cùng hàm.

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Quy tắc dây chuyền | "Nhân các đạo hàm" | Đạo hàm của hàm hợp bằng tích đạo hàm cục bộ của từng hàm, tính tại đúng điểm |
| Đồ thị tính toán | "Sơ đồ mạng" | Đồ thị có hướng không chu trình, nút là phép toán, cạnh mang giá trị (xuôi) hoặc gradient (ngược) |
| Chế độ xuôi | "Đẩy đạo hàm về phía trước" | Autodiff lan truyền đạo hàm từ đầu vào tới đầu ra. Một lượt cho mỗi biến đầu vào. |
| Chế độ ngược | "Lan truyền ngược" | Autodiff lan truyền gradient từ đầu ra về đầu vào. Một lượt cho mỗi biến đầu ra. |
| Autograd | "Gradient tự động" | Hệ thống ghi lại phép toán trên các giá trị, dựng đồ thị, rồi tính gradient chính xác nhờ quy tắc dây chuyền |
| Số đối ngẫu | "Giá trị kèm đạo hàm" | Số dạng $a + b\epsilon $ ($\epsilon^2 = 0$) mang thông tin đạo hàm qua các phép tính số học |
| Sắp xếp topo | "Thứ tự phụ thuộc" | Sắp xếp các nút đồ thị sao cho mỗi nút đứng sau mọi nút mà nó phụ thuộc. Cần thiết để lan truyền gradient đúng. |
| Tích lũy gradient | "Cộng, đừng ghi đè" | Khi một giá trị đi vào nhiều phép toán, gradient của nó là tổng các đóng góp gradient đi tới |
| Đồ thị động | "Define by run" | Đồ thị tính toán được dựng lại ở mỗi lượt xuôi, cho phép dùng luồng điều khiển Python bên trong mô hình (kiểu PyTorch) |
| Kiểm tra gradient | "Đối chiếu số" | So gradient từ autograd với gradient sai phân hữu hạn để xác nhận tính đúng. Thiết yếu khi gỡ lỗi. |
| MLP | "Perceptron nhiều tầng" | Mạng nơ-ron có một hoặc nhiều tầng ẩn. Mỗi nơ-ron tính tổng có trọng số cộng bias rồi áp dụng hàm kích hoạt. |
| Nơ-ron | "Tổng có trọng số + kích hoạt" | Đơn vị cơ bản: $\text{output} = \text{activation}(w_1 x_1 + w_2 x_2 + \cdots + b)$. Trọng số và bias là tham số học được. |

## Đọc thêm

- [3Blue1Brown: Backpropagation calculus](https://www.youtube.com/watch?v=tIeHLnjs5U8) — giải thích trực quan về quy tắc dây chuyền trong mạng nơ-ron
- [PyTorch Autograd mechanics](https://pytorch.org/docs/stable/notes/autograd.html) — cách hệ thống thật hoạt động
- [Baydin et al., Automatic Differentiation in Machine Learning: a Survey](https://arxiv.org/abs/1502.05767) — tài liệu tham khảo toàn diện

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/calculus-for-ml) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/probability-and-distributions)
