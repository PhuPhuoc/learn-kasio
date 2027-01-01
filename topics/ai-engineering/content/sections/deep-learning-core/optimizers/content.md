---
schema: 1
id: optimizers
legacyId: phase-03-deep-learning-core/06-optimizers
title: Bộ tối ưu hóa
order: 6
numLabel: "06"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03, bài 05 về hàm mất mát .
summary: Gradient cho phương hướng thay đổi loss. Bộ tối ưu quyết định kích cỡ
  bước và cách sử dụng lịch sử gradient.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/06-optimizers/docs/en.md
---

## Mục tiêu học tập

- Tự viết SGD, SGD có momentum, Adam và AdamW bằng Python.
- Giải thích cách hiệu chỉnh độ chệch của Adam bù cho các ước lượng moment khởi tạo bằng 0.
- So AdamW với Adam có phạt L2 để quan sát tác động lên khái quát hóa trong cùng thiết lập.
- Chọn bộ tối ưu và siêu tham số ban đầu cho transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, CNN, GAN và tinh chỉnh.

## Vấn đề

Giả sử gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* cho thấy cần giảm trọng số thứ 4.721, với độ lớn tín hiệu là 0.003. Ta nhân tín hiệu đó với hệ số nào để có bước cập nhật? Có nên dùng cùng độ lớn bước ở bước 1 và bước 1.000 không?

Gradient descent cơ bản dùng cùng tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* cho mọi tham số ở mỗi bước, $w\leftarrow w-\text{lr}\cdot\text{gradient}$. Trong mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)*, cập nhật này thường gặp ba vấn đề.
**Dao động.** Trong thung lũng hẹp, hướng ngang rất dốc còn hướng dọc thoải. Gradient có thể khiến ta nhảy qua lại theo ngang trong khi tiến rất chậm theo dọc. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* giảm nhanh rồi chững có thể do dao động, chưa chắc đã hội tụ.
**Khác thang cập nhật.** Một số tham số cần bước lớn trong khi số khác có thể đã gần vùng tốt và chỉ chịu được bước nhỏ. Dùng cùng một tốc độ học dễ gây bất lợi cho một trong hai nhóm.
**Vùng phẳng và điểm yên ngựa.** Ở số chiều cao có vùng gradient gần 0. SGD cơ bản có thể tiến rất chậm dù phía bên kia có hướng giảm hữu ích.
Adam dùng hai trung bình trượt trên mỗi tham số. Trung bình gradient làm dịu dao động, trung bình gradient bình phương chỉnh thang bước. Hiệu chỉnh bổ sung ở các bước đầu. Bài này dựng Adam để hiểu khi nào các thiết lập mặc định hữu ích và khi nào cần đổi.

## Khái niệm

### Gradient descent ngẫu nhiên (SGD)

Tính gradient trên mini-batch rồi bước theo chiều ngược.

$$
w = w - \text{lr} \cdot \text{gradient}
$$

Mini-batch ngẫu nhiên ước lượng gradient thay cho tính trên mọi dữ liệu. Nhiễu có thể giúp thoát khỏi các cực tiểu cục bộ nhọn, đồng thời cũng có thể làm bước cập nhật dao động.
Tốc độ học lớn quá có thể làm phân kỳ, còn thấp quá làm học chậm. Giá trị có ích tùy dữ liệu, kiến trúc, cỡ batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và giai đoạn. Với SGD, 0.01–0.1 là khoảng thử thường gặp trong bài.

### Momentum

Momentum giữ một vận tốc từ các gradient trước đó, thay vì cập nhật chỉ theo gradient hiện tại.

$$
\begin{aligned}
m_t &= \beta \, m_{t-1} + \text{gradient} \\
w &= w - \text{lr} \cdot m_t
\end{aligned}
$$

$\beta $ điều khiển độ dài ký ức, thường là 0.9. Thang thời gian hiệu dụng khoảng $ 1/(1-\beta)$, tức khoảng 10 bước khi $\beta=0.9$.
Các gradient cùng hướng tích lũy. Thành phần đổi dấu theo chiều ngang thung lũng triệt tiêu một phần, còn thành phần cùng chiều dọc tiếp tục tích lũy. Nhờ vậy cập nhật ít lắc ngang hơn.
Ví dụ minh họa, nếu SGD cần 10.000 bước trên bề mặt có điều kiện kém, momentum 0.9 có thể giảm xuống khoảng 3.000–5.000 bước. Mức cải thiện tùy bài toán.

### RMSProp

Đây là bộ tối ưu sớm dùng thang riêng theo từng tham số, được Hinton giới thiệu trong một bài giảng.

$$
\begin{aligned}
s_t &= \beta \, s_{t-1} + (1 - \beta) \cdot \text{gradient}^2 \\
w &= w - \text{lr} \cdot \frac{\text{gradient}}{\sqrt{s_t} + \epsilon}
\end{aligned}
$$

$s_t$ theo dõi trung bình trượt của gradient bình phương. Tham số có gradient lớn thường xuyên nhận mẫu số lớn hơn, làm bước hiệu dụng nhỏ lại. Chiều có gradient nhỏ có thể nhận hệ số lớn hơn.

Cách này cân bằng các thang gradient khác nhau. Độ lớn gradient gần đây chỉ là tín hiệu để chỉnh thang, không trực tiếp nói tham số nào đã tới nghiệm tốt.
$\epsilon $, thường như $ 10^{-8}$, tránh chia cho 0 khi mẫu số rất nhỏ.

### Adam kết hợp trung bình gradient và RMS

Adam duy trì hai trung bình trượt mũ trên từng tham số.

$$
\begin{aligned}
m_t &= \beta_1 m_{t-1} + (1 - \beta_1) \cdot \text{gradient} && \text{(first moment: mean)} \\
v_t &= \beta_2 v_{t-1} + (1 - \beta_2) \cdot \text{gradient}^2 && \text{(second moment: variance)}
\end{aligned}
$$

**Hiệu chỉnh độ chệch.** Ở bước 1, $m_1=(1-\beta_1)g_1 $. Nếu $\beta_1=0.9 $, đó là $ 0.1g_1$, nhỏ hơn gradient bước đầu vì trung bình được khởi tạo bằng 0. Hiệu chỉnh xử lý sự chệch này.

$$
\begin{aligned}
\hat{m} &= \frac{m_t}{1 - \beta_1^t} \\
\hat{v} &= \frac{v_t}{1 - \beta_2^t}
\end{aligned}
$$

Với $\beta_1=0.9 $, $\hat m_1=m_1/(1-0.9)=g_1 $. Đến bước 100, $ 1-0.9^{100}$ rất gần 1. Moment bậc hai dùng $\beta_2$ riêng nên hiệu chỉnh có thể còn đáng kể lâu hơn.

Cập nhật tham số theo công thức sau.

$$
w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon}
$$

Giá trị thường dùng cho Adam là $\text{lr}=0.001 $, $\beta_1=0.9 $, $\beta_2=0.999 $ và $\epsilon=10^{-8}$. Nếu cần tinh chỉnh, thường bắt đầu với tốc độ học, rồi xem $\beta_2$ theo thiết lập.

### AdamW tách weight decay khỏi gradient

Phạt L2 thêm một số hạng theo $w^2$ vào loss. Trong SGD cơ bản, hệ số có thể quy đổi để tương đương co trọng số mỗi bước. Với Adam, gradient của mức phạt cũng bị xử lý theo thang thích ứng, nên hai cách khác nhau.
Loshchilov và Hutter chỉ ra rằng cộng L2 vào loss trước Adam khiến lực phạt phụ thuộc các thống kê moment của từng tham số. Gradient lớn có thể dẫn tới mức co hiệu dụng khác gradient nhỏ.

AdamW giữ cập nhật thích ứng của Adam và áp dụng weight decay trực tiếp vào trọng số.

$$
w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon} - \text{lr} \cdot \lambda w
$$

Số hạng $\text{lr}\cdot\lambda w$ nằm ngoài mẫu số thích ứng. Các tham số trong cùng nhóm dùng cùng tỉ lệ co.
Tách hai phần có thể cải thiện lựa chọn mức chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* và hiệu năng trên dữ liệu mới. AdamW là lựa chọn phổ biến cho transformer, mô hình khuếch tán và các kiến trúc khác. Kết quả tốt hơn hay không cần đo trên thiết lập cụ thể.

### Tốc độ học là siêu tham số quan trọng

```mermaid
flowchart TD
    LR["Tốc độ học"] --> TooHigh["Quá lớn, ví dụ lr > 0.01"]
    LR --> JustRight["Phù hợp"]
    LR --> TooLow["Quá nhỏ, ví dụ lr < 0.00001"]

    TooHigh --> Diverge["Loss có thể bùng nổ và trọng số thành NaN"]
    JustRight --> Converge["Loss thường giảm ổn định hơn"]
    TooLow --> Stall["Loss giảm chậm, tốn bước cập nhật"]
    JustRight --> Schedule["Lịch tốc độ học"]
    Schedule --> Warmup["Warmup tăng dần trong phần đầu huấn luyện"]
    Schedule --> Decay["Decay giảm dần theo cosine hoặc tuyến tính"]
```

Thay tốc độ học gấp mười lần có thể ảnh hưởng mạnh đến huấn luyện. Các mốc thử trong bài gồm
- SGD: `lr` từ 0.01 đến 0.1.
- Adam hoặc AdamW: `lr` từ $10^{-4}$ đến $ 3\times10^{-4}$ trong các thiết lập minh họa.
- Tinh chỉnh mô hình có sẵn: `lr` từ $10^{-5}$ đến $ 5\times10^{-5}$.
- Warmup: tăng tốc độ học tuyến tính trong 1–10% số bước đầu.

### So sánh các bộ tối ưu

```mermaid
flowchart TD
    subgraph "Đường đi tối ưu"
        SGD_P["SGD có thể dao động ngang thung lũng"]
        Mom_P["SGD + Momentum tích lũy hướng cập nhật"]
        Adam_P["Adam thích nghi theo từng tham số"]
        AdamW_P["AdamW tách weight decay khỏi cập nhật Adam"]
    end
    SGD_P --> Mom_P --> Adam_P --> AdamW_P
```

### Chọn bộ tối ưu theo kiến trúc

```mermaid
flowchart TD
    Task["Bạn đang huấn luyện gì?"] --> Type{"Loại mô hình"}

    Type -->|"Transformer hoặc LLM"| AdamW["Thử AdamW, lr = 1e-4, wd = 0.01–0.1"]
    Type -->|"CNN hoặc ResNet"| SGD_M["Thử SGD + Momentum, lr = 0.1, momentum = 0.9"]
    Type -->|"GAN"| Adam2["Thử Adam, lr = 2e-4, beta₁ = 0.5"]
    Type -->|"Tinh chỉnh"| AdamW2["Thử AdamW, lr = 2e-5, wd = 0.01"]
    Type -->|"Chưa có cấu hình"| Default["Thử AdamW, lr = 3e-4, wd = 0.01"]
```

![Cùng điểm xuất phát trên mặt loss minh họa. Momentum giảm nhảy qua lại; Adam và AdamW điều chỉnh bước theo từng tham số. Quỹ đạo phụ thuộc siêu tham số đã chọn.](assets/optimizer-trajectory.png)

*Cùng điểm xuất phát trên mặt loss minh họa. Momentum giảm nhảy qua lại; Adam và AdamW điều chỉnh bước theo từng tham số. Quỹ đạo phụ thuộc siêu tham số đã chọn.*

## Thực hành

### Bước 1. SGD cơ bản

```python
class SGD:
    def __init__(self, lr=0.01):
        self.lr = lr

    def step(self, params, grads):
        for i in range(len(params)):
            params[i] -= self.lr * grads[i]
```

### Bước 2. SGD có momentum

```python
class SGDMomentum:
    def __init__(self, lr=0.01, beta=0.9):
        self.lr = lr
        self.beta = beta
        self.velocities = None

    def step(self, params, grads):
        if self.velocities is None:
            self.velocities = [0.0] * len(params)
        for i in range(len(params)):
            self.velocities[i] = self.beta * self.velocities[i] + grads[i]
            params[i] -= self.lr * self.velocities[i]
```

### Bước 3. Adam

```python
import math

class Adam:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        for i in range(len(params)):
            self.m[i] = self.beta1 * self.m[i] + (1 - self.beta1) * grads[i]
            self.v[i] = self.beta2 * self.v[i] + (1 - self.beta2) * grads[i] ** 2

            m_hat = self.m[i] / (1 - self.beta1 ** self.t)
            v_hat = self.v[i] / (1 - self.beta2 ** self.t)

            params[i] -= self.lr * m_hat / (math.sqrt(v_hat) + self.epsilon)
```

### Bước 4. AdamW

```python
class AdamW:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8, weight_decay=0.01):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.weight_decay = weight_decay
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        for i in range(len(params)):
            self.m[i] = self.beta1 * self.m[i] + (1 - self.beta1) * grads[i]
            self.v[i] = self.beta2 * self.v[i] + (1 - self.beta2) * grads[i] ** 2

            m_hat = self.m[i] / (1 - self.beta1 ** self.t)
            v_hat = self.v[i] / (1 - self.beta2 ** self.t)

            params[i] -= self.lr * m_hat / (math.sqrt(v_hat) + self.epsilon)
            params[i] -= self.lr * self.weight_decay * params[i]
```

### Bước 5. So tốc độ huấn luyện

Huấn luyện cùng mạng hai tầng trên dữ liệu hình tròn của bài 05 với bốn bộ tối ưu. So đường hội tụ.

```python
import random

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class OptimizerTestNetwork:
    def __init__(self, optimizer, hidden_size=8):
        random.seed(0)
        self.hidden_size = hidden_size
        self.optimizer = optimizer

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def get_params(self):
        params = []
        for row in self.w1:
            params.extend(row)
        params.extend(self.b1)
        params.extend(self.w2)
        params.append(self.b2)
        return params

    def set_params(self, params):
        idx = 0
        for i in range(self.hidden_size):
            for j in range(2):
                self.w1[i][j] = params[idx]
                idx += 1
        for i in range(self.hidden_size):
            self.b1[i] = params[idx]
            idx += 1
        for i in range(self.hidden_size):
            self.w2[i] = params[idx]
            idx += 1
        self.b2 = params[idx]

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def compute_grads(self, target):
        eps = 1e-15
        p = max(eps, min(1 - eps, self.out))
        d_loss = -(target / p) + (1 - target) / (1 - p)
        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        grads = [0.0] * (self.hidden_size * 2 + self.hidden_size + self.hidden_size + 1)
        idx = 0
        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            grads[idx] = d_h * self.x[0]
            grads[idx + 1] = d_h * self.x[1]
            idx += 2

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            grads[idx] = d_out * self.w2[i] * d_relu
            idx += 1

        for i in range(self.hidden_size):
            grads[idx] = d_out * self.h[i]
            idx += 1

        grads[idx] = d_out
        return grads

    def train(self, data, epochs=300):
        losses = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                grads = self.compute_grads(y)
                params = self.get_params()
                self.optimizer.step(params, grads)
                self.set_params(params)

                eps = 1e-15
                p = max(eps, min(1 - eps, pred))
                total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append((avg_loss, accuracy))
            if epoch % 75 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses
```

## Áp dụng

Với PyTorch, có thể đặt nhóm tham số, cắt gradient và ghép lịch tốc độ học.

```python
import torch
import torch.optim as optim

model = torch.nn.Sequential(
    torch.nn.Linear(784, 256),
    torch.nn.ReLU(),
    torch.nn.Linear(256, 10),
)

optimizer = optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)

scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=100)

for epoch in range(100):
    optimizer.zero_grad()
    output = model(torch.randn(32, 784))
    loss = torch.nn.functional.cross_entropy(output, torch.randint(0, 10, (32,)))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()
    scheduler.step()
```

Trình tự thường dùng là `zero_grad`, forward, loss, `backward`, clipping nếu có, `optimizer.step()` rồi cập nhật lịch nếu dùng lịch theo bước. Gọi lịch sai thứ tự có thể làm lệch tốc độ học.
Với CNN, SGD có momentum là một mốc thông dụng, chẳng hạn tốc độ học 0.1, momentum 0.9, weight decay $10^{-4}$ cùng lịch bước hoặc cosine. Với transformer và LLM, AdamW cùng warmup và giảm cosine thường được dùng làm mốc thử.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-optimizer-selector.md` hỗ trợ chọn bộ tối ưu và tốc độ học.

## Bài tập

1. Tự viết Nesterov momentum. Tính gradient ở vị trí nhìn trước $w-\text{lr}\cdot\beta v$ thay cho vị trí hiện tại. So hội tụ với momentum chuẩn trên dữ liệu hình tròn.

2. Tạo warmup tuyến tính từ 0 đến `max_lr` trong 10% bước đầu rồi giảm cosine về 0. So Adam có và không warmup trên tập dữ liệu hình tròn. Đếm số epoch cần để đạt độ chính xác 90%.
3. Theo dõi lượng cập nhật cho từng tham số của Adam, $\text{lr}\cdot\hat m/(\sqrt{\hat v}+\epsilon)$. Vẽ phân phối sau 10, 50 và 200 bước. Các tham số có bước hiệu dụng giống nhau không?
4. Thêm clipping theo chuẩn toàn cục, giới hạn 1.0. Chạy Adam tốc độ học 0.01 có và không clipping qua mười seed. Đếm số lần loss phân kỳ hoặc thành NaN.
5. So Adam với AdamW khi trọng số ban đầu rút ngẫu nhiên trong [-5,5]. Dùng 200 epoch và `weight_decay=0.1`. Vẽ chuẩn L2 của trọng số theo epoch cho cả hai bộ tối ưu. Kiểm tra dự đoán của bài gốc rằng AdamW làm chuẩn trọng số giảm nhanh hơn.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Tốc độ học | Độ dài bước | Hệ số nhân trong quy tắc cập nhật tham số. |
| SGD | Hạ gradient ngẫu nhiên | Dùng gradient trên mini-batch và bước ngược chiều của nó. |
| Momentum | Tích lũy vận tốc | Trung bình trượt mũ của gradient, giảm dao động và giữ hướng nhất quán. |
| RMSProp | Thang bước thích ứng | Chia gradient cho RMS trượt riêng theo tham số. |
| Adam | Kết hợp hai moment | Dùng trung bình gradient, trung bình bình phương và hiệu chỉnh độ chệch. |
| AdamW | Tách weight decay | Co trực tiếp trọng số ngoài cập nhật thích ứng. |
| Hiệu chỉnh độ chệch | Bù khởi tạo 0 | Chia moment cho $1-\beta^t$. |
| Weight decay | Co trọng số | Trừ một phần tỉ lệ với giá trị trọng số mỗi bước. |
| Lịch tốc độ học | Đổi bước theo thời gian | Quy tắc điều chỉnh tốc độ học trong quá trình huấn luyện. |
| Cắt gradient | Giới hạn độ lớn | Thu vector gradient khi chuẩn vượt ngưỡng để tránh bước quá lớn. |

## Đọc thêm
- Kingma & Ba, "Adam: A Method for Stochastic Optimization" (2014) · Bài báo Adam với công thức hai moment và suy luận hiệu chỉnh độ chệch.
- Loshchilov & Hutter, "Decoupled Weight Decay Regularization" (2017) · Bài báo AdamW chứng minh L2 và weight decay tách rời khác nhau trong bộ tối ưu thích ứng.
- Smith, "Cyclical Learning Rates for Training Neural Networks" (2017) · Bài báo về tốc độ học tuần hoàn và phép thử khoảng tốc độ học.
- Ruder, "An Overview of Gradient Descent Optimization Algorithms" (2016) · Khảo sát các biến thể gradient descent, trực giác và cách so sánh.

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/loss-functions) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/regularization)
