---
schema: 1
id: activation-functions
legacyId: phase-03-deep-learning-core/04-activation-functions
title: Hàm kích hoạt
order: 4
numLabel: "04"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03, bài 03 về lan truyền ngược .
summary: Nếu chỉ ghép các phép affine, mạng 100 tầng vẫn rút gọn thành một phép
  affine. Hàm kích hoạt phi tuyến giúp mạng biểu diễn được các đường cong.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/04-activation-functions/docs/en.md
---

## Mục tiêu học tập

- Tự viết sigmoid, tanh, ReLU, Leaky ReLU, GELU, Swish và softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* cùng các đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* tương ứng.
- Chẩn đoán gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* tiêu biến bằng cách xem độ lớn kích hoạt và gradient khi đi qua ít nhất mười tầng dùng các hàm khác nhau.
- Phát hiện nơ-ron ReLU không còn kích hoạt và giải thích vì sao GELU giúp tránh vùng đạo hàm bằng 0 trên toàn nửa trục âm.
- Chọn hàm kích hoạt phù hợp cho transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, CNN, RNN và tầng đầu ra.

## Vấn đề

Ghép hai tầng $y=W_2(W_1x+b_1)+b_2 $ rồi khai triển thành $ y=W_2W_1x+W_2b_1+b_2 $. Kết quả vẫn có dạng $ y=Ax+c$. Ghép bao nhiêu tầng affine cũng chỉ tạo được một phép affine.
Điều này giới hạn mạng trong thực tế. Mạng như vậy không học được ranh giới XOR hay ranh giới xoắn ốc, và không biểu diễn được các quan hệ phi tuyến phức tạp trong ảnh.
Hàm kích hoạt bẻ tính tuyến tính để mạng uốn ranh giới và xấp xỉ hàm phi tuyến. Lựa chọn hàm và khởi tạo tác động mạnh đến huấn luyện. Sigmoid có thể gây tiêu biến gradient, hàm không bị chặn có thể góp phần làm gradient bùng nổ, và ReLU có thể nằm mãi trong vùng đầu vào âm, chẳng hạn khi độ lệch âm có độ lớn quá cao.
Loại hàm kích hoạt có thể quyết định mạng có nhận được tín hiệu học hữu ích hay không.

## Khái niệm

### Vì sao cần tính phi tuyến?

Với vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* cột, áp dụng $A $ rồi $ B $ tương đương nhân một lần với $ BA$. Ghép nhiều tầng affine vẫn rút được thành một ma trận *(chú thích: bảng số xếp theo hàng và cột)* và một độ lệch. Hàm kích hoạt phi tuyến làm gián đoạn phép rút gọn đó.

Một tầng tính $f(x)=Wx+b$. Ghép hai tầng như sau.

$$
\begin{aligned}
\text{Layer 1:} \quad h &= W_1 x + b_1 \\
\text{Layer 2:} \quad y &= W_2 h + b_2
\end{aligned}
$$

Thay biểu thức tầng đầu vào tầng sau.

$$
\begin{aligned}
y &= W_2 (W_1 x + b_1) + b_2 \\
y &= (W_2 W_1) x + (W_2 b_1 + b_2) \\
y &= A x + c
\end{aligned}
$$

Kết quả rút thành một tầng. Giờ chèn hàm phi tuyến $g$ giữa hai tầng.

$$
\begin{aligned}
h &= g(W_1 x + b_1) \\
y &= W_2 h + b_2
\end{aligned}
$$

Nói chung $W_2g(W_1x+b_1)+b_2$ không thể rút về một phép affine. Các tầng có kích hoạt phi tuyến giúp mạng biểu diễn nhiều dạng hàm hơn.

### Sigmoid

Sigmoid là một trong các hàm kích hoạt kinh điển.

$$
\text{sigmoid}(x) = \frac{1}{1 + e^{-x}}
$$

Đầu ra thuộc $(0,1)$. Hàm trơn, khả vi và cho một giá trị có dạng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*.

Công thức đạo hàm nằm bên dưới.

$$
\text{sigmoid}'(x) = \text{sigmoid}(x) \cdot (1 - \text{sigmoid}(x))
$$

Đạo hàm đạt tối đa 0.25 tại $x=0 $. Nếu xét riêng các đạo hàm sigmoid, qua mười tầng phần tích bị nhân nhiều nhất với $ 0.25$ ở mỗi tầng.

$$
0.25^{10} = 0.000000953674
$$

Tích này dưới một phần triệu. Khi trọng số không bù lại được mức suy giảm, gradient ở tầng đầu rất nhỏ. Loss có thể giảm nhờ các tầng cuối dù tầng đầu gần như đứng yên. Đây là gradient tiêu biến.

Sigmoid luôn trả giá trị dương. Trong một lần cập nhật, các gradient theo trọng số của một nơ-ron có thể cùng dấu do cùng nhận một tín hiệu lỗi đầu ra. Điều đó có thể tạo quỹ đạo cập nhật zigzag.

### Tanh

Tanh có đầu ra cân giữa hai phía của 0.

$$
\tanh(x) = \frac{e^x - e^{-x}}{e^x + e^{-x}}
$$

Khoảng đầu ra là $(-1,1)$. Đặc trưng có tâm gần 0 có thể giảm sự lệch dấu nêu trên.

Đạo hàm của tanh được tính như sau.

$$
\tanh'(x) = 1 - \tanh(x)^2
$$

Đạo hàm tối đa bằng 1 tại $x=0$, gấp bốn lần cực đại của sigmoid. Ở đầu vào dương hay âm lớn, đạo hàm vẫn tiến gần 0. Vì thế mạng tanh sâu vẫn có thể tiêu biến gradient.

### ReLU

ReLU viết tắt của Rectified Linear Unit. Nair và Hinton phổ biến nó trong học sâu năm 2010, dựa trên dạng chỉnh lưu đã có trong công trình của Fukushima.

$$
\text{relu}(x) = \max(0, x)
$$

Khoảng đầu ra là $[0,\infty)$. Đạo hàm được mô tả bên dưới.

$$
\text{relu}'(x) = \begin{cases} 1 & \text{if } x > 0 \\ 0 & \text{if } x \le 0 \end{cases}
$$

Với đầu vào dương, đạo hàm ReLU bằng 1 nên riêng bước kích hoạt không làm nhỏ gradient. Điều này hỗ trợ huấn luyện mạng sâu.
Nếu tiền kích hoạt luôn âm, ReLU luôn trả 0 và đạo hàm cũng bằng 0. Nơ-ron có thể không nhận được gradient để phục hồi. Độ lệch âm lớn hoặc khởi tạo không phù hợp có thể gây ra tình trạng này. Tỷ lệ bị ảnh hưởng phụ thuộc kiến trúc và cách huấn luyện.

### Leaky ReLU

Một cách đơn giản để vẫn truyền gradient ở vùng âm.

$$
\text{leaky\_relu}(x) = \begin{cases} x & \text{if } x > 0 \\ \alpha x & \text{if } x \le 0 \end{cases}
$$

$\alpha$ là hằng số nhỏ, thường dùng 0.01. Độ dốc ở phía âm khác 0, tạo cơ hội để nơ-ron tiếp tục được cập nhật.

### GELU

Hendrycks và Gimpel giới thiệu Gaussian Error Linear Unit năm 2016. Hàm này được dùng trong BERT, nhiều phiên bản GPT và các transformer khác.

$$
\text{gelu}(x) = x \cdot \Phi(x)
$$

$\Phi(x)$ là hàm phân phối tích lũy của chuẩn tắc. Công thức bên dưới là xấp xỉ thường dùng.

$$
\text{gelu}(x) \approx 0.5 \cdot x \cdot \left(1 + \tanh\left(\sqrt{2/\pi} \cdot (x + 0.044715 \cdot x^3)\right)\right)
$$

GELU trơn và có thể trả giá trị âm nhỏ. $\Phi(x)$ đóng vai trò cổng mềm, nhân đầu vào với khả năng biến chuẩn không vượt quá $ x$. Hàm không có cả nửa trục âm bị đặt cứng về 0 như ReLU.

### Swish hay SiLU

Hàm có cổng tự điều tiết do Ramachandran và cộng sự tìm được qua tìm kiếm tự động năm 2017.

$$
\text{swish}(x) = x \cdot \text{sigmoid}(x)
$$

Swish có dạng $x\cdot\text{sigmoid}(x)$. Đây là ví dụ dùng tìm kiếm tự động để thiết kế thành phần của mạng.
Swish và GELU đều trơn, không đơn điệu trên toàn miền và cho được giá trị âm nhỏ. Swish làm cổng bằng sigmoid, GELU bằng CDF Gaussian. Swish có trong EfficientNet, còn GELU phổ biến ở các mô hình ngôn ngữ.

### Softmax cho đầu ra nhiều lớp

Softmax biến một vector điểm thô, gọi là logits, thành phân phối xác suất. Trong bài này ta dùng ở tầng phân loại. Nó cũng xuất hiện trong cơ chế attention.

$$
\text{softmax}(x_i) = \frac{e^{x_i}}{\sum_j e^{x_j}}
$$

Mỗi phần tử nằm từ 0 đến 1 và tổng bằng 1. Logit lớn nhất cho xác suất lớn nhất. Khác argmax, softmax khả vi và giữ thông tin về mức chênh tương đối giữa các lựa chọn.

### So hình dạng các hàm

```mermaid
flowchart TD
    subgraph "Hàm kích hoạt"
        S["Sigmoid, miền (0, 1), bão hòa hai đầu"]
        T["Tanh, miền (−1, 1), đối xứng quanh 0"]
        R["ReLU, miền [0, ∞), có thể gây nơ-ron chết"]
        G["GELU, miền từ khoảng −0.17, điều tiết tín hiệu trơn"]
    end
    S -->|"Gradient tiêu biến"| Problem["Mạng sâu khó học"]
    T -->|"Có thể suy giảm ở vùng bão hòa"| Problem
    R -->|"Đạo hàm bằng 1 khi x > 0"| Solution["Thuận lợi cho lan truyền gradient"]
    G -->|"Đạo hàm trơn"| Solution
```

### So đường truyền gradient

```mermaid
flowchart TD
    Input["Tín hiệu vào"] --> L1["Tầng 1"]
    L1 --> L5["Tầng 5"]
    L5 --> L10["Tầng 10"]
    L10 --> Output["Đầu ra"]

    subgraph "Gradient ở tầng 1"
        SigGrad["Sigmoid có thể giảm mạnh qua nhiều tầng"]
        TanhGrad["Tanh giảm mạnh nếu bão hòa"]
        ReluGrad["ReLU giữ thừa số 1 trên nhánh dương"]
        GeluGrad["GELU có đạo hàm thay đổi theo đầu vào"]
    end
```

### Dùng hàm nào cho từng trường hợp?

```mermaid
flowchart TD
    Start["Bạn đang xây gì?"] --> Hidden{"Chọn vị trí"}

    Hidden -->|"Tầng ẩn"| Arch{"Kiến trúc"}
    Hidden -->|"Tầng đầu ra"| Task{"Loại bài toán"}

    Arch -->|"Transformer hoặc NLP"| GELU["Cân nhắc GELU"]
    Arch -->|"CNN hoặc thị giác máy tính"| ReLU["Cân nhắc ReLU hoặc Swish"]
    Arch -->|"RNN hoặc LSTM"| Tanh["Cân nhắc tanh"]
    Arch -->|"MLP đơn giản"| ReLU2["Thử ReLU"]
    Task -->|"Phân loại nhị phân"| Sigmoid["Dùng sigmoid để lấy xác suất"]
    Task -->|"Phân loại nhiều lớp"| Softmax["Dùng softmax để lấy xác suất"]
    Task -->|"Hồi quy"| Linear["Đầu ra tuyến tính"]
```

![Logits giống nhau ở cả ba ô. Chia cho nhiệt độ thấp làm xác suất tập trung vào lớp có logit lớn nhất; nhiệt độ cao làm phân phối phẳng hơn.](assets/softmax-temperature.png)

*Logits giống nhau ở cả ba ô. Chia cho nhiệt độ thấp làm xác suất tập trung vào lớp có logit lớn nhất; nhiệt độ cao làm phân phối phẳng hơn.*

## Thực hành

### Bước 1. Viết các hàm kích hoạt và đạo hàm

Các hàm vô hướng nhận và trả một số thực. Hàm đạo hàm nhận cùng đầu vào. Với softmax, đầu vào là cả vector, nên đạo hàm có dạng Jacobian.

```python
import math

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def sigmoid_derivative(x):
    s = sigmoid(x)
    return s * (1 - s)

def tanh_act(x):
    return math.tanh(x)

def tanh_derivative(x):
    t = math.tanh(x)
    return 1 - t * t

def relu(x):
    return max(0.0, x)

def relu_derivative(x):
    return 1.0 if x > 0 else 0.0

def leaky_relu(x, alpha=0.01):
    return x if x > 0 else alpha * x

def leaky_relu_derivative(x, alpha=0.01):
    return 1.0 if x > 0 else alpha

def gelu(x):
    return 0.5 * x * (1 + math.tanh(math.sqrt(2 / math.pi) * (x + 0.044715 * x ** 3)))

def gelu_derivative(x):
    phi = 0.5 * (1 + math.erf(x / math.sqrt(2)))
    pdf = math.exp(-0.5 * x * x) / math.sqrt(2 * math.pi)
    return phi + x * pdf

def swish(x):
    return x * sigmoid(x)

def swish_derivative(x):
    s = sigmoid(x)
    return s + x * s * (1 - s)

def softmax(xs):
    max_x = max(xs)
    exps = [math.exp(x - max_x) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]
```

### Bước 2. Xem gradient gần 0 ở vùng nào

Tính giá trị đạo hàm ở 100 điểm cách đều từ −5 đến 5. In biểu đồ tần suất dạng văn bản để nhận ra vùng gần 0.

```python
def gradient_scan(name, derivative_fn, start=-5, end=5, n=100):
    step = (end - start) / n
    near_zero = 0
    healthy = 0
    for i in range(n):
        x = start + i * step
        g = derivative_fn(x)
        if abs(g) < 0.01:
            near_zero += 1
        else:
            healthy += 1
    pct_dead = near_zero / n * 100
    print(f"{name:15s}: {healthy:3d} healthy, {near_zero:3d} near-zero ({pct_dead:.0f}% dead zone)")

gradient_scan("Sigmoid", sigmoid_derivative)
gradient_scan("Tanh", tanh_derivative)
gradient_scan("ReLU", relu_derivative)
gradient_scan("Leaky ReLU", leaky_relu_derivative)
gradient_scan("GELU", gelu_derivative)
gradient_scan("Swish", swish_derivative)
```

### Bước 3. Thí nghiệm gradient tiêu biến

Đưa tín hiệu qua $N$ tầng dùng sigmoid hoặc ReLU. So độ lớn kích hoạt ở từng tầng.

```python
import random

def vanishing_gradient_experiment(activation_fn, name, n_layers=10, n_inputs=5):
    random.seed(42)
    values = [random.gauss(0, 1) for _ in range(n_inputs)]

    print(f"\n{name} through {n_layers} layers:")
    for layer in range(n_layers):
        weights = [random.gauss(0, 1) for _ in range(n_inputs)]
        z = sum(w * v for w, v in zip(weights, values))
        activated = activation_fn(z)
        magnitude = abs(activated)
        bar = "#" * int(magnitude * 20)
        print(f"  Layer {layer+1:2d}: magnitude = {magnitude:.6f} {bar}")
        values = [activated] * n_inputs

vanishing_gradient_experiment(sigmoid, "Sigmoid")
vanishing_gradient_experiment(relu, "ReLU")
vanishing_gradient_experiment(gelu, "GELU")
```

### Bước 4. Phát hiện nơ-ron không kích hoạt

Tạo mạng ReLU, đưa nhiều đầu vào ngẫu nhiên qua mạng và đếm nơ-ron không kích hoạt lần nào trên tập thử.

```python
def dead_neuron_detector(n_inputs=5, hidden_size=20, n_samples=1000):
    random.seed(0)
    weights = [[random.gauss(0, 1) for _ in range(n_inputs)] for _ in range(hidden_size)]
    biases = [random.gauss(0, 1) for _ in range(hidden_size)]

    fire_counts = [0] * hidden_size

    for _ in range(n_samples):
        inputs = [random.gauss(0, 1) for _ in range(n_inputs)]
        for neuron_idx in range(hidden_size):
            z = sum(w * x for w, x in zip(weights[neuron_idx], inputs)) + biases[neuron_idx]
            if relu(z) > 0:
                fire_counts[neuron_idx] += 1

    dead = sum(1 for c in fire_counts if c == 0)
    rarely_fire = sum(1 for c in fire_counts if 0 < c < n_samples * 0.05)
    healthy = hidden_size - dead - rarely_fire

    print(f"\nDead Neuron Report ({hidden_size} neurons, {n_samples} samples):")
    print(f"  Dead (never fired):     {dead}")
    print(f"  Barely alive (<5%):     {rarely_fire}")
    print(f"  Healthy:                {healthy}")
    print(f"  Dead neuron rate:       {dead/hidden_size*100:.1f}%")

    for i, c in enumerate(fire_counts):
        status = "DEAD" if c == 0 else "WEAK" if c < n_samples * 0.05 else "OK"
        bar = "#" * (c * 40 // n_samples)
        print(f"  Neuron {i:2d}: {c:4d}/{n_samples} fires [{status:4s}] {bar}")

dead_neuron_detector()
```

### Bước 5. So huấn luyện với sigmoid, ReLU và GELU

Giữ kiến trúc hai tầng và tập điểm trong đường tròn (lớp 1) hoặc ngoài đường tròn (lớp 0). Thay hàm kích hoạt để so tốc độ hội tụ.

```python
def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class ActivationNetwork:
    def __init__(self, activation_fn, activation_deriv, hidden_size=8, lr=0.1):
        random.seed(0)
        self.act = activation_fn
        self.act_d = activation_deriv
        self.lr = lr
        self.hidden_size = hidden_size

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(self.act(z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        error = self.out - target
        d_out = error * self.out * (1 - self.out)

        for i in range(self.hidden_size):
            d_h = d_out * self.w2[i] * self.act_d(self.z1[i])
            self.w2[i] -= self.lr * d_out * self.h[i]
            for j in range(2):
                self.w1[i][j] -= self.lr * d_h * self.x[j]
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def train(self, data, epochs=200):
        losses = []
        for epoch in range(epochs):
            total_loss = 0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                self.backward(y)
                total_loss += (pred - y) ** 2
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append(avg_loss)
            if epoch % 50 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses


data = make_circle_data()

configs = [
    ("Sigmoid", sigmoid, sigmoid_derivative),
    ("ReLU", relu, relu_derivative),
    ("GELU", gelu, gelu_derivative),
]

results = {}
for name, act_fn, act_d_fn in configs:
    print(f"\n=== Training with {name} ===")
    net = ActivationNetwork(act_fn, act_d_fn, hidden_size=8, lr=0.1)
    losses = net.train(data, epochs=200)
    results[name] = losses

print("\n=== Final Loss Comparison ===")
for name, losses in results.items():
    print(f"  {name:10s}: start={losses[0]:.4f} -> end={losses[-1]:.4f} (improvement: {(1 - losses[-1]/losses[0])*100:.1f}%)")
```

## Áp dụng

PyTorch có các hàm này dưới dạng hàm và module.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

x = torch.randn(4, 10)

relu_out = F.relu(x)
gelu_out = F.gelu(x)
sigmoid_out = torch.sigmoid(x)
swish_out = F.silu(x)

logits = torch.randn(4, 5)
probs = F.softmax(logits, dim=1)

model = nn.Sequential(
    nn.Linear(10, 64),
    nn.GELU(),
    nn.Linear(64, 32),
    nn.GELU(),
    nn.Linear(32, 5),
)
```

Các lựa chọn khởi đầu trong bài là GELU ở tầng ẩn của transformer, ReLU ở CNN, softmax khi cần xác suất nhiều lớp, sigmoid khi cần xác suất nhị phân và đầu ra affine cho hồi quy. Hãy so kết quả thực nghiệm trước khi đổi hàm kích hoạt. Với nhiều loss trong PyTorch, hãy đưa logits vào loss trực tiếp.
RNN và LSTM thường dùng tanh cho trạng thái ẩn và sigmoid cho các cổng. Nếu ReLU hay không kích hoạt, có thể thử GELU hoặc Leaky ReLU rồi so hiệu năng và gradient.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-activation-selector.md` là prompt hỗ trợ chọn kích hoạt theo kiến trúc.

## Bài tập

1. Tự viết PReLU, trong đó độ dốc âm $\alpha$ cũng là tham số học được. Huấn luyện trên tập hình tròn và so với Leaky ReLU cố định.

2. Chạy thí nghiệm 50 tầng thay vì 10 tầng. Vẽ độ lớn tín hiệu của sigmoid, tanh, ReLU và GELU theo tầng. Xác định ở đâu tín hiệu hoặc gradient gần như biến mất.
3. Viết ELU, với $\text{elu}(x)=x $ nếu $ x>0 $, còn lại là $\alpha(e^x-1)$. So tỉ lệ nơ-ron không nhận được gradient với ReLU trên cùng mạng.

4. Viết bộ theo dõi gradient khi huấn luyện. Mỗi epoch tính độ lớn gradient trung bình ở từng tầng. In cảnh báo nếu nhỏ hơn 0.001 hoặc lớn hơn 100.
5. Đổi tập hình tròn thành XOR của bài 01. Hàm nào hội tụ nhanh nhất? Vì sao có thể khác kết quả trên hình tròn?

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Hàm kích hoạt | Thành phần phi tuyến | Biến đổi đầu ra nơ-ron để mạng có thể học ánh xạ phi tuyến. |
| Gradient tiêu biến | Tín hiệu giảm qua tầng | Tích đạo hàm hiệu dụng nhỏ làm gradient tới các tầng đầu yếu đi. |
| Gradient bùng nổ | Tín hiệu tăng qua tầng | Tích các thừa số lớn gây bước cập nhật mất ổn định. |
| Nơ-ron chết | Không còn học | ReLU có tiền kích hoạt luôn âm nên đầu ra và gradient bằng 0. |
| Sigmoid | Đưa về 0 đến 1 | $1/(1+e^{-x})$, có thể bão hòa ở hai đầu. |
| ReLU | Bỏ phần âm | $\max(0,x)$, giữ đạo hàm 1 ở phía dương. |
| GELU | Cổng Gaussian | Hàm trơn nhân đầu vào với CDF Gaussian. |
| Swish/SiLU | Cổng sigmoid | $x\cdot\text{sigmoid}(x)$, được dùng trong EfficientNet. |
| Softmax | Chuẩn hóa điểm | Đổi vector logits thành phân phối xác suất có tổng 1. |
| Leaky ReLU | Cho gradient qua phía âm | $\max(\alpha x,x)$ với $ 0<\alpha<1$. |
| Bão hòa | Vùng gần phẳng | Vùng có đạo hàm tiến gần 0. |
| Logit | Điểm thô | Điểm chưa chuẩn hóa trước softmax hoặc sigmoid. |

## Đọc thêm
- Nair & Hinton, "Rectified Linear Units Improve Restricted Boltzmann Machines" (2010) · Bài báo năm 2010 của Nair và Hinton đưa ReLU vào học sâu.
- Hendrycks & Gimpel, "Gaussian Error Linear Units (GELUs)" (2016) · Bài báo năm 2016 của Hendrycks và Gimpel giới thiệu GELU.
- Ramachandran et al., "Searching for Activation Functions" (2017) · Bài báo năm 2017 trình bày cách tìm kiếm tự động ra Swish.
- Glorot & Bengio, "Understanding the difficulty of training deep feedforward neural networks" (2010) · Bài báo về gradient tiêu biến, bùng nổ và khởi tạo Xavier.
- Giáo trình Deep Learning, mục 6.3, phân tích nơ-ron ẩn và kích hoạt. [Goodfellow, Bengio, Courville, "Deep Learning" Chapter 6.3](https://www.deeplearningbook.org/)

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/backpropagation) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/loss-functions)
