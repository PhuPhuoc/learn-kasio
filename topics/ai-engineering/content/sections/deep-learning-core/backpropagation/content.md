---
schema: 1
id: backpropagation
legacyId: phase-03-deep-learning-core/03-backpropagation
title: Tự viết lan truyền ngược
order: 3
numLabel: "03"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 03, bài 02 về mạng nhiều tầng.
summary: Lan truyền ngược cho biết phải điều chỉnh từng trọng số ra sao để giảm
  lỗi, giúp mạng nơ-ron học từ dữ liệu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/03-backpropagation/docs/en.md
---

## Mục tiêu học tập

- Xây autograd trên các nút Value, dựng đồ thị tính toán và tính gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* theo thứ tự topo.
- Suy ra lượt ngược cho phép cộng, phép nhân và sigmoid bằng quy tắc dây chuyền.
- Huấn luyện mạng nhiều tầng giải XOR và phân loại điểm theo đường tròn, dùng bộ lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* tự viết.
- Nhận diện gradient tiêu biến trong mạng sigmoid sâu và giải thích vì sao độ lớn có thể giảm theo cấp số nhân.

## Vấn đề

Một tầng có 768 đầu vào và 3.072 đầu ra, tương ứng 2.359.296 trọng số. Mạng dự đoán sai. Nếu lần lượt thử từng trọng số, riêng một bước đã cần hơn 2.3 triệu lượt truyền xuôi. Lan truyền ngược tính được mọi gradient trong một lượt ngược.
Cách trực tiếp là thay đổi một trọng số rất ít, chạy lại mạng và xem loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* tăng hay giảm bao nhiêu để ước lượng đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)*. Lặp với tất cả trọng số, rồi nhân tiếp với số bước học và số điểm dữ liệu, sẽ tốn quá nhiều thời gian.
Một lượt xuôi và một lượt ngược đủ để lấy các gradient cần thiết. Cơ chế là quy tắc dây chuyền áp dụng có hệ thống lên đồ thị tính toán. Nhờ đó có thể huấn luyện mạng lớn trong thực tế.

## Khái niệm

### Áp dụng quy tắc dây chuyền vào mạng

Phase 01, bài 05 đã giới thiệu quy tắc này. Nếu $y=f(g(x))$ thì $\frac{dy}{dx}=f'(g(x))\cdot g'(x)$. Ta nhân các đạo hàm dọc theo chuỗi.
Trong mạng, chuỗi đi từ dữ liệu qua trọng số, độ lệch và hàm kích hoạt tới loss. Hàm loss so đầu ra với đích. Lượt ngược lần từ loss về từng phép toán để đo ảnh hưởng tới lỗi.

### Đồ thị tính toán

Lượt xuôi có thể ghi thành đồ thị. Nút biểu diễn phép nhân, cộng hoặc sigmoid. Cạnh mang giá trị theo chiều xuôi và tín hiệu gradient theo chiều ngược.

```mermaid
flowchart TD
    x["x"] --> mul["×"]
    w["w"] --> mul
    mul -- "z₁ = w × x" --> add["+"]
    b["b"] --> add
    add -- "z₂ = z₁ + b" --> sig["sigmoid"]
    sig -- "a = sigmoid(z₂)" --> loss["Mất mát"]
    y["Nhãn đích"] --> loss
```

Theo chiều xuôi, $x $ và $ w $ tạo $ z_1=wx $. Cộng $ b $ được $ z_2 $. Dùng sigmoid nhận kích hoạt $ a $, rồi so $ a $ với nhãn $ y$ để tính loss.
Theo chiều ngược, lấy $\partial L/\partial a $ và nhân với $\partial a/\partial z_2 $ để có $\partial L/\partial z_2 $. Vì $ z_2=z_1+b $, gradient theo $ b $ và $ z_1 $ đều bằng gradient theo $ z_2 $. Từ phép nhân, $\partial L/\partial w=(\partial L/\partial z_1)x $ và $\partial L/\partial x=(\partial L/\partial z_1)w$.
Mỗi nút nhận gradient từ đầu ra, nhân với đạo hàm cục bộ rồi cộng đóng góp đó vào gradient của các đầu vào.

### So lượt xuôi với lượt ngược

```mermaid
flowchart TD
    subgraph Forward["Truyền xuôi"]
        direction LR
        f1["Đầu vào x"] --> f2["z = Wx + b"]
        f2 --> f3["a = sigmoid(z)"]
        f3 --> f4["L = (a − y)²"]
    end
    subgraph Backward["Lan truyền ngược"]
        direction RL
        b4["∂L/∂L = 1"] --> b3["∂L/∂a = 2(a − y)"]
        b3 --> b2["∂L/∂z = (∂L/∂a) × a(1 − a)"]
        b2 --> b1["∂L/∂W = (∂L/∂z) × x và ∂L/∂b = ∂L/∂z"]
    end
    Forward --> Backward
```

Lượt xuôi lưu giá trị trước kích hoạt $z $, giá trị sau kích hoạt $ a$ và đầu vào của từng tầng. Lượt ngược dùng những giá trị trung gian này để tính gradient. Ta đánh đổi bộ nhớ để lấy tốc độ. Một lượt ngược tính được các gradient mà cách thử từng trọng số có thể cần hàng triệu lượt xuôi để ước lượng.

### Gradient đi qua các tầng như thế nào?

Với mạng ba tầng, gradient đi ngược qua từng tầng như trong sơ đồ.

```mermaid
flowchart TD
    L["Mất mát L"] -- "∂L/∂a₃" --> L3["Tầng 3, a₃ = sigmoid(z₃)"]
    L3 -- "∂L/∂z₃ = (∂L/∂a₃) × sigmoid′(z₃)" --> L2["Tầng 2, a₂ = sigmoid(z₂)"]
    L2 -- "∂L/∂z₂ = (∂L/∂a₂) × sigmoid′(z₂)" --> L1["Tầng 1, a₁ = sigmoid(z₁)"]
    L1 -- "∂L/∂z₁ = (∂L/∂a₁) × sigmoid′(z₁)" --> I["Đầu vào"]
```

Sigmoid có đạo hàm $a(1-a)$, tối đa 0.25 tại $ a=0.5 $. Riêng tích các thừa số sigmoid là tối đa $ 0.25^3=0.015625 $ qua ba tầng, và xấp xỉ $ 0.25^{10}=9.54\times10^{-7}$ qua mười tầng. Gradient thực còn phụ thuộc các trọng số.

### Gradient tiêu biến

Khi nhiều tầng sigmoid bão hòa, đạo hàm nhỏ và các thừa số nhân liên tiếp có thể làm gradient tới tầng đầu gần bằng 0. Tầng đầu khi đó cập nhật rất chậm.

Sigmoid trả giá trị trong khoảng $(0,1)$. Đạo hàm lớn nhất bằng $ 0.25 $ tại $ z=0$. Nếu chỉ xét các thừa số đạo hàm sigmoid, bảng cho biết mức gradient còn lại tối đa.

| Số tầng | Thừa số tối đa | Phần còn lại so với ban đầu |
| --- | --- | --- |
| 5 | $0.25^5 $ | Xấp xỉ $ 0.001$ lần |
| 10 | $0.25^{10}$ | Xấp xỉ $ 0.000001$ lần |

Điều này làm mạng sigmoid sâu khó học. Bài 04 sẽ xem ReLU và các biến thể. Lan truyền ngược vẫn tính đạo hàm của đúng chuỗi phép toán đã cho.

### Suy ra gradient của mạng hai tầng

Xét mạng có đầu vào $x$, tầng ẩn và tầng ra dùng sigmoid, với loss MSE.

Các giá trị của lượt xuôi được tính như sau.

$$
\begin{aligned}
z_1 &= W_1 x + b_1 \\
a_1 &= \text{sigmoid}(z_1) \\
z_2 &= W_2 a_1 + b_2 \\
a_2 &= \text{sigmoid}(z_2) \\
L &= (a_2 - y)^2
\end{aligned}
$$

Lượt ngược áp dụng quy tắc dây chuyền lần lượt.

$$
\begin{aligned}
\frac{\partial L}{\partial a_2} &= 2(a_2 - y) \\
\frac{\partial a_2}{\partial z_2} &= a_2 (1 - a_2) \\
\frac{\partial L}{\partial z_2} &= \frac{\partial L}{\partial a_2} \cdot \frac{\partial a_2}{\partial z_2} = 2(a_2 - y) \cdot a_2 (1 - a_2) \\[6pt]
\frac{\partial L}{\partial W_2} &= \frac{\partial L}{\partial z_2} \cdot a_1 \\
\frac{\partial L}{\partial b_2} &= \frac{\partial L}{\partial z_2} \\[6pt]
\frac{\partial L}{\partial a_1} &= \frac{\partial L}{\partial z_2} \cdot W_2 \\
\frac{\partial a_1}{\partial z_1} &= a_1 (1 - a_1) \\
\frac{\partial L}{\partial z_1} &= \frac{\partial L}{\partial a_1} \cdot \frac{\partial a_1}{\partial z_1} \\[6pt]
\frac{\partial L}{\partial W_1} &= \frac{\partial L}{\partial z_1} \cdot x \\
\frac{\partial L}{\partial b_1} &= \frac{\partial L}{\partial z_1}
\end{aligned}
$$

Mỗi gradient được tạo bởi đạo hàm cục bộ trên đường từ loss về tham số. Nếu có nhiều đường, cộng đóng góp của chúng.

![Sơ đồ cô lập thừa số đạo hàm kích hoạt để dễ thấy suy giảm. Gradient thực còn nhân với các ma trận trọng số.](assets/backprop-vanishing.png)

*Sơ đồ cô lập thừa số đạo hàm kích hoạt để dễ thấy suy giảm. Gradient thực còn nhân với các ma trận *(chú thích: bảng số xếp theo hàng và cột)* trọng số.*

## Thực hành

### Bước 1. Nút Value

Mỗi số là một Value. Nó giữ giá trị, gradient và thông tin về phép toán đã tạo ra nó.

```python
class Value:
    def __init__(self, data, children=(), op=''):
        self.data = data
        self.grad = 0.0
        self._backward = lambda: None
        self._children = set(children)
        self._op = op

    def __repr__(self):
        return f"Value(data={self.data:.4f}, grad={self.grad:.4f})"
```

Gradient khởi đầu là 0.0. Hàm ngược mặc định chưa làm gì. `_children` giữ các Value đầu vào để có thể sắp xếp đồ thị theo thứ tự topo.

### Bước 2. Định nghĩa phép toán và hàm ngược

Mỗi phép toán trả một Value mới và định nghĩa cách truyền gradient về các đầu vào.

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
```

Với phép cộng, $\partial(a+b)/\partial a=1 $ và $\partial(a+b)/\partial b=1$. Gradient đầu ra được cộng trực tiếp vào gradient của cả hai đầu vào.
Với phép nhân, $\partial(ab)/\partial a=b $ và $\partial(ab)/\partial b=a$. Mỗi bên nhận gradient đầu ra nhân giá trị của bên kia.

Dùng `+=` để cộng dồn. Một Value có thể tham gia nhiều phép toán nên cần nhận đóng góp từ mọi đường.

### Bước 3. Sigmoid và hàm mất mát

```python
import math

def sigmoid(self):
    x = self.data
    x = max(-500, min(500, x))
    s = 1.0 / (1.0 + math.exp(-x))
    out = Value(s, (self,), 'sigmoid')

    def _backward():
        self.grad += (s * (1 - s)) * out.grad

    out._backward = _backward
    return out
```

Đạo hàm sigmoid là $\text{sigmoid}(x)(1-\text{sigmoid}(x))$. Ta đã tính $\text{sigmoid}(x)=s $ ở lượt xuôi, nên dùng lại $ s$ để khỏi tính lại.

```python
def mse_loss(predicted, target):
    diff = predicted + Value(-target)
    return diff * diff
```

Với một đầu ra, loss bình phương là $(\text{predicted}-\text{target})^2$. Ta biểu diễn phép trừ bằng phép cộng với Value đã đổi dấu.

### Bước 4. Lượt truyền ngược

Sắp xếp topo rồi duyệt ngược bảo đảm một nút nhận đủ đóng góp gradient trước khi truyền tiếp về đầu vào.

```python
def backward(self):
    topo = []
    visited = set()

    def build_topo(v):
        if v not in visited:
            visited.add(v)
            for child in v._children:
                build_topo(child)
            topo.append(v)

    build_topo(self)
    self.grad = 1.0
    for v in reversed(topo):
        v._backward()
```

Khởi đầu tại loss với gradient 1.0 vì $dL/dL=1$. Khi duyệt ngược, `_backward` của mỗi nút cộng gradient vào các nút đầu vào.

### Bước 5. Layer và Network

```python
import random

class Neuron:
    def __init__(self, n_inputs):
        scale = (2.0 / n_inputs) ** 0.5
        self.weights = [Value(random.uniform(-scale, scale)) for _ in range(n_inputs)]
        self.bias = Value(0.0)

    def __call__(self, x):
        act = sum((wi * xi for wi, xi in zip(self.weights, x)), self.bias)
        return act.sigmoid()

    def parameters(self):
        return self.weights + [self.bias]


class Layer:
    def __init__(self, n_inputs, n_outputs):
        self.neurons = [Neuron(n_inputs) for _ in range(n_outputs)]

    def __call__(self, x):
        out = [n(x) for n in self.neurons]
        return out[0] if len(out) == 1 else out

    def parameters(self):
        params = []
        for n in self.neurons:
            params.extend(n.parameters())
        return params


class Network:
    def __init__(self, sizes):
        self.layers = []
        for i in range(len(sizes) - 1):
            self.layers.append(Layer(sizes[i], sizes[i + 1]))

    def __call__(self, x):
        for layer in self.layers:
            x = layer(x)
            if not isinstance(x, list):
                x = [x]
        return x[0] if len(x) == 1 else x

    def parameters(self):
        params = []
        for layer in self.layers:
            params.extend(layer.parameters())
        return params

    def zero_grad(self):
        for p in self.parameters():
            p.grad = 0.0
```

Một Neuron tính tổng có trọng số cộng độ lệch rồi dùng sigmoid. Mã ví dụ nhân trọng số ban đầu với $\sqrt{2/n_{\text{inputs}}}$ để điều chỉnh thang đo. Layer chứa Neuron, Network chứa Layer, và `parameters()` thu các Value được học.

### Bước 6. Huấn luyện trên XOR

```python
random.seed(42)
net = Network([2, 4, 1])

xor_data = [
    ([0.0, 0.0], 0.0),
    ([0.0, 1.0], 1.0),
    ([1.0, 0.0], 1.0),
    ([1.0, 1.0], 0.0),
]

learning_rate = 1.0

for epoch in range(1000):
    total_loss = Value(0.0)
    for inputs, target in xor_data:
        x = [Value(i) for i in inputs]
        pred = net(x)
        loss = mse_loss(pred, target)
        total_loss = total_loss + loss

    net.zero_grad()
    total_loss.backward()

    for p in net.parameters():
        p.data -= learning_rate * p.grad

    if epoch % 100 == 0:
        print(f"Epoch {epoch:4d} | Loss: {total_loss.data:.6f}")

print("\nXOR Results:")
for inputs, target in xor_data:
    x = [Value(i) for i in inputs]
    pred = net(x)
    print(f"  {inputs} -> {pred.data:.4f} (expected {target})")
```

Quan sát loss giảm. Từ dự đoán ngẫu nhiên, mạng dần cho đúng XOR vì gradient chỉ cách thay đổi trọng số.

### Bước 7. Phân loại theo hình tròn

Bài 02 đã xây lượt xuôi để phân loại điểm trong và ngoài đường tròn. Bây giờ ta để mạng tự học trọng số.

```python
random.seed(7)

def generate_circle_data(n=100):
    data = []
    for _ in range(n):
        x1 = random.uniform(-1.5, 1.5)
        x2 = random.uniform(-1.5, 1.5)
        label = 1.0 if x1 * x1 + x2 * x2 < 1.0 else 0.0
        data.append(([x1, x2], label))
    return data

circle_data = generate_circle_data(80)

circle_net = Network([2, 8, 1])
learning_rate = 0.5

for epoch in range(2000):
    random.shuffle(circle_data)
    total_loss_val = 0.0
    for inputs, target in circle_data:
        x = [Value(i) for i in inputs]
        pred = circle_net(x)
        loss = mse_loss(pred, target)
        circle_net.zero_grad()
        loss.backward()
        for p in circle_net.parameters():
            p.data -= learning_rate * p.grad
        total_loss_val += loss.data

    if epoch % 200 == 0:
        correct = 0
        for inputs, target in circle_data:
            x = [Value(i) for i in inputs]
            pred = circle_net(x)
            predicted_class = 1.0 if pred.data > 0.5 else 0.0
            if predicted_class == target:
                correct += 1
        accuracy = correct / len(circle_data) * 100
        print(f"Epoch {epoch:4d} | Loss: {total_loss_val:.4f} | Accuracy: {accuracy:.1f}%")
```

Mã dùng SGD theo từng mẫu, tức cập nhật sau mỗi mẫu thay vì cộng gradient cả batch *(chú thích: nhóm mẫu xử lý cùng lúc)*. Các cập nhật thường xuyên đem lại quỹ đạo học khác, và xáo thứ tự sau mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* giảm phụ thuộc vào thứ tự cố định.

Kết quả hình thành ranh giới xấp xỉ đường tròn từ kiến trúc, loss và dữ liệu. Ta không phải chỉ định từng trọng số.

## Áp dụng

PyTorch triển khai cùng ý tưởng. Autograd ghi các phép toán ở lượt xuôi và lần ngược đồ thị để tính gradient.

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(2, 4),
    nn.Sigmoid(),
    nn.Linear(4, 1),
    nn.Sigmoid(),
)
optimizer = torch.optim.SGD(model.parameters(), lr=1.0)
criterion = nn.MSELoss()

X = torch.tensor([[0,0],[0,1],[1,0],[1,1]], dtype=torch.float32)
y = torch.tensor([[0],[1],[1],[0]], dtype=torch.float32)

for epoch in range(1000):
    pred = model(X)
    loss = criterion(pred, y)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()

print("PyTorch XOR Results:")
with torch.no_grad():
    for i in range(4):
        pred = model(X[i])
        print(f"  {X[i].tolist()} -> {pred.item():.4f} (expected {y[i].item()})")
```

`loss.backward()` tương ứng `total_loss.backward()`. `optimizer.step()` thay bước cập nhật như `p.data -= lr * p.grad` và `optimizer.zero_grad()` tương ứng `net.zero_grad()`. PyTorch còn hỗ trợ GPU, chính xác hỗn hợp, checkpoint gradient và nhiều loại tầng.
Huấn luyện gồm lượt xuôi, lượt ngược và cập nhật trọng số. Suy luận dùng mạng đã học để tạo đầu ra. Ví dụ, gọi API mô hình ngôn ngữ đưa prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* qua mạng sinh token và không cập nhật tham số trong lượt đó. Lan truyền ngược đã định hình các trọng số từ trước.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-gradient-debugger.md` giúp chẩn đoán gradient tiêu biến, bùng nổ hoặc NaN.

## Bài tập

1. Thêm `__sub__` vào Value bằng $a-b=a+(-1\cdot b)$, rồi viết `__neg__`. So gradient với tính tay trên biểu thức như $(a-b)^2$.

2. Thêm `relu` cho Value, trả $\max(0,x)$ và dùng đạo hàm 1 khi $ x>0$, 0 trong quy ước còn lại. Đổi các tầng ẩn sang ReLU rồi huấn luyện XOR. So tốc độ hội tụ với sigmoid. Bài gốc dự kiến ReLU sẽ huấn luyện nhanh hơn trong thử nghiệm này. Bài 04 sẽ giải thích vai trò của hàm kích hoạt.
3. Thêm `__pow__` cho lũy thừa nguyên. Dùng `(predicted - target) ** 2` thay `mse_loss` hiện tại và kiểm tra các gradient bằng nhau.

4. Thêm clipping sau `backward()`, đưa mỗi gradient về đoạn [-1,1]. Huấn luyện mạng sigmoid có ít nhất bốn tầng rồi so đường loss giữa hai cách. Clipping giúp giới hạn gradient bùng nổ.
5. Sau huấn luyện XOR, in gradient của từng tham số để xem tầng nào có gradient nhỏ nhất. Liên hệ quan sát với hiện tượng gradient tiêu biến.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Lan truyền ngược | Tính gradient cho cả mạng | Tìm $\partial L/\partial w$ cho từng trọng số bằng quy tắc dây chuyền trên đồ thị. |
| Đồ thị tính toán | Bản đồ phép toán | Đồ thị có hướng không chu trình, mang giá trị theo chiều xuôi và gradient theo chiều ngược. |
| Quy tắc dây chuyền | Nhân đạo hàm cục bộ | Nếu $y=f(g(x))$, ta có $\frac{dy}{dx}=f'(g(x))g'(x)$. |
| Gradient | Hướng tăng nhanh nhất | Vector các đạo hàm riêng của loss theo tham số. Cập nhật theo chiều ngược để giảm loss. |
| Gradient tiêu biến | Tín hiệu học yếu ở tầng đầu | Gradient có thể giảm rất nhanh khi đi qua nhiều tầng có sigmoid bão hòa. |
| Lượt xuôi | Tính đầu ra | Áp dụng từng phép toán và lưu các giá trị trung gian cần dùng. |
| Lượt ngược | Tính và cộng gradient | Duyệt đồ thị ngược để cộng đóng góp vào mỗi nút. |
| Tốc độ học | Độ dài bước | Dùng trong cập nhật $w_{\text{new}}=w_{\text{old}}-\text{lr}\cdot\text{gradient}$. |
| Thứ tự topo | Xếp đúng phụ thuộc | Một nút theo sau các đầu vào trong thứ tự xuôi. Đảo thứ tự để nhận đủ gradient trước khi truyền. |
| Autograd | Vi phân tự động | Ghi phép tính và tự động suy ra gradient, như bộ máy của PyTorch. |

## Đọc thêm

- Rumelhart, Hinton & Williams, "Learning representations by back-propagating errors" (1986) · Bài báo của Rumelhart, Hinton và Williams (1986) phổ biến lan truyền ngược cho huấn luyện mạng nhiều tầng.
- Loạt video 3Blue1Brown minh họa lan truyền ngược và cách gradient đi qua mạng nơ-ron. [3Blue1Brown, "Neural Networks" series](https://www.youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi)

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/multi-layer-networks) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/activation-functions)
