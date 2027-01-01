---
schema: 1
id: mini-framework
legacyId: phase-03-deep-learning-core/10-mini-framework
title: Tự xây dựng framework học sâu nhỏ
order: 10
numLabel: "10"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 03, các bài 01–09.
summary: Bạn đã làm nơ-ron, tầng, mạng, lan truyền ngược, kích hoạt, loss, tối
  ưu, chính quy hóa, khởi tạo và lịch tốc độ học. Bài này ghép chúng thành
  framework riêng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/10-mini-framework/docs/en.md
---

## Mục tiêu học tập
- Dựng framework học sâu khoảng 500 dòng với Module, Linear, ReLU, Sigmoid, Dropout, BatchNorm, Sequential, loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, optimizer và DataLoader.
- Giải thích giao diện Module gồm forward, backward, parameters và lý do phải chuyển chế độ train/eval.
- Ghép các phần thành vòng huấn luyện chạy được cho mạng bốn tầng phân loại các điểm theo hình tròn.
- Đối chiếu các phần với thành phần tương ứng trong PyTorch như nn.Module, nn.Sequential, optim.Adam và DataLoader.

## Vấn đề

Sau nhiều bài, các khối nằm ở nhiều tệp: lớp `Value`, vòng huấn luyện, khởi tạo và lịch tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)*. Mỗi lần dựng mạng mới, việc tự kết nối lại dễ gây lặp và lỗi.
Framework giải quyết phần tổ chức. PyTorch có `nn.Module`, `nn.Sequential`, `optim.Adam` và `DataLoader`. TensorFlow có các thành phần tương ứng trong Keras, gồm `keras.Layer`, `keras.Sequential` và `keras.optimizers.Adam`. Cả hai chuẩn hóa cách định nghĩa, học và đánh giá mạng.
Ta sẽ dựng phiên bản Python thuần khoảng 500 dòng. Framework dùng Python thuần, không cần NumPy hay thư viện ngoài. Nó nối các tầng truyền xuôi, làm batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, huấn luyện bằng SGD hoặc Adam và hỗ trợ các hàm kích hoạt, dropout và BatchNorm. Có thể bổ sung lịch thay đổi tốc độ học theo bài tập.
Khi hoàn thành, bạn có thể giải thích cách `nn.Sequential(...)` nối tầng, vì sao cần `model.train()` và `model.eval()`, và vì sao `optimizer.zero_grad()` là một thao tác riêng.

## Khái niệm

### Giao diện Module

Trong framework này, Module có ba trách nhiệm. PyTorch có các phần tương ứng, trong đó autograd đảm nhiệm tính gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.

1. **forward().** Nhận đầu vào và tính đầu ra.
2. **parameters().** Trả các tham số có thể cập nhật.
3. **backward().** Truyền gradient về đầu vào và tham số. Framework mẫu cài đặt bằng tay.

Tầng Linear, kích hoạt ReLU, dropout và BatchNorm đều triển khai cùng giao diện.

### Bộ chứa Sequential

`nn.Sequential` nối Module theo một thứ tự. Forward đi từ module đầu tới cuối, backward đi ngược lại trong bản tự viết. Bộ chứa cũng là một Module. Đó là cách ghép nhiều phần thành một phần có cùng giao diện.

### Chế độ huấn luyện và đánh giá

Dropout tắt ngẫu nhiên đơn vị khi huấn luyện nhưng truyền nguyên giá trị khi đánh giá. BatchNorm dùng thống kê batch khi học và thống kê trượt khi đánh giá. `train()` và `eval()` đổi cờ `training`.

### Bộ tối ưu

Bộ tối ưu cập nhật tham số bằng gradient. SGD dùng `param -= lr * grad`. Adam giữ các moment trượt rồi tính bước. Bộ tối ưu nhận danh sách tham số và gradient, không cần biết cách các tầng được nối.

### DataLoader

Chia batch giúp tránh nạp quá nhiều dữ liệu một lúc và cho phép ước lượng gradient từ tập con. Nhiễu của mini-batch đôi khi giúp tránh vùng tối ưu hẹp. DataLoader tách dữ liệu và có thể xáo thứ tự mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*.

### Kiến trúc framework

```mermaid
flowchart TD
    subgraph "Các tầng"
        Linear["Linear, Wx + b"]
        ReLU["ReLU, max(0, x)"]
        Sigmoid["Sigmoid, 1/(1+e⁻ˣ)"]
        Dropout["Dropout, mặt nạ ngẫu nhiên"]
        BatchNorm["BatchNorm, chuẩn hóa kích hoạt"]
    end

    subgraph "Bộ chứa"
        Sequential["Sequential, ghép tầng thành chuỗi"]
    end
    subgraph "Hàm mất mát"
        MSE["MSELoss, bình phương sai số"]
        BCE["BCELoss, cross-entropy nhị phân"]
    end

    subgraph "Bộ tối ưu"
        SGD["SGD cập nhật theo gradient"]
        Adam["Adam dùng các mômen thích nghi"]
    end

    subgraph "Dữ liệu"
        DataLoader["DataLoader gom và xáo trộn batch"]
    end
    Sequential --> |"Chứa"| Linear
    Sequential --> |"Chứa"| ReLU
    Sequential --> |"Truyền xuôi và ngược"| MSE
    SGD --> |"Cập nhật"| Sequential
    DataLoader --> |"Cấp batch"| Sequential
```

### Vòng lặp huấn luyện

```mermaid
sequenceDiagram
    participant D as DataLoader
    participant M as Mô hình
    participant L as Hàm mất mát
    participant O as Bộ tối ưu
    loop Mỗi batch trong một epoch
        D->>M: Batch đầu vào và nhãn
        O->>O: Đặt gradient về 0
        M->>M: Truyền xuôi qua từng tầng
        M->>L: Gửi dự đoán
        L->>L: Tính mất mát từ dự đoán và nhãn
        L->>M: Lan truyền ngược qua các tầng
        M->>O: Tham số và gradient
        O->>M: Cập nhật tham số từ gradient
    end
```

### Cấu trúc phân cấp của Module

```mermaid
classDiagram
    class Module {
        +forward(x)
        +backward(grad)
        +parameters()
        +train()
        +eval()
    }

    class Linear {
        -weights
        -biases
        +forward(x)
        +backward(grad)
    }

    class ReLU {
        +forward(x)
        +backward(grad)
    }

    class Sequential {
        -modules[]
        +forward(x)
        +backward(grad)
        +parameters()
    }
    Module <|-- Linear
    Module <|-- ReLU
    Module <|-- Sequential
    Sequential *-- Module
```

![Nếu chuẩn vượt ngưỡng, nhân toàn bộ gradient với cùng một hệ số nhỏ hơn 1. Hướng cập nhật được giữ nguyên.](assets/gradient-clipping.png)

*Nếu chuẩn vượt ngưỡng, nhân toàn bộ gradient với cùng một hệ số nhỏ hơn 1. Hướng cập nhật được giữ nguyên.*

## Thực hành

### Bước 1. Lớp cơ sở Module

Đây là giao diện chung mà tầng cụ thể triển khai.

```python
class Module:
    def __init__(self):
        self.training = True

    def forward(self, x):
        raise NotImplementedError

    def backward(self, grad):
        raise NotImplementedError

    def parameters(self):
        return []

    def train(self):
        self.training = True

    def eval(self):
        self.training = False
```

### Bước 2. Tầng Linear

Lưu trọng số và độ lệch. Lượt xuôi tính $Wx+b$. Lượt ngược tính gradient theo trọng số, độ lệch và đầu vào.

```python
import math
import random


class Linear(Module):
    def __init__(self, fan_in, fan_out):
        super().__init__()
        std = math.sqrt(2.0 / fan_in)
        self.weights = [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]
        self.biases = [0.0] * fan_out
        self.weight_grads = [[0.0] * fan_in for _ in range(fan_out)]
        self.bias_grads = [0.0] * fan_out
        self.fan_in = fan_in
        self.fan_out = fan_out
        self.input = None

    def forward(self, x):
        self.input = x
        output = []
        for i in range(self.fan_out):
            val = self.biases[i]
            for j in range(self.fan_in):
                val += self.weights[i][j] * x[j]
            output.append(val)
        return output

    def backward(self, grad):
        input_grad = [0.0] * self.fan_in
        for i in range(self.fan_out):
            self.bias_grads[i] += grad[i]
            for j in range(self.fan_in):
                self.weight_grads[i][j] += grad[i] * self.input[j]
                input_grad[j] += grad[i] * self.weights[i][j]
        return input_grad

    def parameters(self):
        params = []
        for i in range(self.fan_out):
            for j in range(self.fan_in):
                params.append((self.weights, i, j, self.weight_grads))
            params.append((self.biases, i, None, self.bias_grads))
        return params
```

### Bước 3. Các module kích hoạt

ReLU, Sigmoid và Tanh có giao diện Module. Mỗi lớp lưu giá trị trung gian phục vụ lượt ngược.

```python
class ReLU(Module):
    def __init__(self):
        super().__init__()
        self.mask = None

    def forward(self, x):
        self.mask = [1.0 if v > 0 else 0.0 for v in x]
        return [max(0.0, v) for v in x]

    def backward(self, grad):
        return [g * m for g, m in zip(grad, self.mask)]


class Sigmoid(Module):
    def __init__(self):
        super().__init__()
        self.output = None

    def forward(self, x):
        self.output = []
        for v in x:
            v = max(-500, min(500, v))
            self.output.append(1.0 / (1.0 + math.exp(-v)))
        return self.output

    def backward(self, grad):
        return [g * o * (1 - o) for g, o in zip(grad, self.output)]


class Tanh(Module):
    def __init__(self):
        super().__init__()
        self.output = None

    def forward(self, x):
        self.output = [math.tanh(v) for v in x]
        return self.output

    def backward(self, grad):
        return [g * (1 - o * o) for g, o in zip(grad, self.output)]
```

### Bước 4. Module Dropout

Khi học, đặt ngẫu nhiên phần tử về 0 và nhân phần còn lại với $1/(1-p)$ để giữ kỳ vọng. Chế độ đánh giá không đổi dữ liệu.

```python
class Dropout(Module):
    def __init__(self, p=0.5):
        super().__init__()
        self.p = p
        self.mask = None

    def forward(self, x):
        if not self.training:
            return x
        self.mask = [0.0 if random.random() < self.p else 1.0 / (1 - self.p) for _ in x]
        return [v * m for v, m in zip(x, self.mask)]

    def backward(self, grad):
        if self.mask is None:
            return grad
        return [g * m for g, m in zip(grad, self.mask)]
```

### Bước 5. Module BatchNorm

Chuẩn hóa theo từng đặc trưng trên batch. Duy trì thống kê trượt để dùng trong đánh giá.

```python
class BatchNorm(Module):
    def __init__(self, size, momentum=0.1, eps=1e-5):
        super().__init__()
        self.size = size
        self.gamma = [1.0] * size
        self.beta = [0.0] * size
        self.gamma_grads = [0.0] * size
        self.beta_grads = [0.0] * size
        self.running_mean = [0.0] * size
        self.running_var = [1.0] * size
        self.momentum = momentum
        self.eps = eps
        self.x_norm = None
        self.std_inv = None
        self.batch_input = None

    def forward_batch(self, batch):
        batch_size = len(batch)
        output_batch = []

        if self.training:
            mean = [0.0] * self.size
            for sample in batch:
                for j in range(self.size):
                    mean[j] += sample[j]
            mean = [m / batch_size for m in mean]

            var = [0.0] * self.size
            for sample in batch:
                for j in range(self.size):
                    var[j] += (sample[j] - mean[j]) ** 2
            var = [v / batch_size for v in var]

            self.std_inv = [1.0 / math.sqrt(v + self.eps) for v in var]

            self.x_norm = []
            self.batch_input = batch
            for sample in batch:
                normed = [(sample[j] - mean[j]) * self.std_inv[j] for j in range(self.size)]
                self.x_norm.append(normed)
                output = [self.gamma[j] * normed[j] + self.beta[j] for j in range(self.size)]
                output_batch.append(output)

            for j in range(self.size):
                self.running_mean[j] = (1 - self.momentum) * self.running_mean[j] + self.momentum * mean[j]
                self.running_var[j] = (1 - self.momentum) * self.running_var[j] + self.momentum * var[j]
        else:
            std_inv = [1.0 / math.sqrt(v + self.eps) for v in self.running_var]
            for sample in batch:
                normed = [(sample[j] - self.running_mean[j]) * std_inv[j] for j in range(self.size)]
                output = [self.gamma[j] * normed[j] + self.beta[j] for j in range(self.size)]
                output_batch.append(output)

        return output_batch

    def forward(self, x):
        result = self.forward_batch([x])
        return result[0]

    def backward(self, grad):
        if self.x_norm is None:
            return grad
        for j in range(self.size):
            self.gamma_grads[j] += self.x_norm[0][j] * grad[j]
            self.beta_grads[j] += grad[j]
        return [grad[j] * self.gamma[j] * self.std_inv[j] for j in range(self.size)]

    def parameters(self):
        params = []
        for j in range(self.size):
            params.append((self.gamma, j, None, self.gamma_grads))
            params.append((self.beta, j, None, self.beta_grads))
        return params
```

### Bước 6. Bộ chứa Sequential

Nối các module. Lượt xuôi đi theo thứ tự và lượt ngược duyệt ngược.

```python
class Sequential(Module):
    def __init__(self, *modules):
        super().__init__()
        self.modules = list(modules)

    def forward(self, x):
        for module in self.modules:
            x = module.forward(x)
        return x

    def backward(self, grad):
        for module in reversed(self.modules):
            grad = module.backward(grad)
        return grad

    def parameters(self):
        params = []
        for module in self.modules:
            params.extend(module.parameters())
        return params

    def train(self):
        self.training = True
        for module in self.modules:
            module.train()

    def eval(self):
        self.training = False
        for module in self.modules:
            module.eval()
```

### Bước 7. Các hàm mất mát

Dùng MSE và BCE. Mỗi hàm tính loss và cung cấp `backward()` để trả gradient tương ứng.

```python
class MSELoss:
    def __call__(self, predicted, target):
        self.predicted = predicted
        self.target = target
        n = len(predicted)
        self.loss = sum((p - t) ** 2 for p, t in zip(predicted, target)) / n
        return self.loss

    def backward(self):
        n = len(self.predicted)
        return [2 * (p - t) / n for p, t in zip(self.predicted, self.target)]


class BCELoss:
    def __call__(self, predicted, target):
        self.predicted = predicted
        self.target = target
        eps = 1e-7
        n = len(predicted)
        self.loss = 0
        for p, t in zip(predicted, target):
            p = max(eps, min(1 - eps, p))
            self.loss += -(t * math.log(p) + (1 - t) * math.log(1 - p))
        self.loss /= n
        return self.loss

    def backward(self):
        eps = 1e-7
        n = len(self.predicted)
        grads = []
        for p, t in zip(self.predicted, self.target):
            p = max(eps, min(1 - eps, p))
            grads.append((-t / p + (1 - t) / (1 - p)) / n)
        return grads
```

### Bước 8. Bộ tối ưu SGD và Adam

Cả hai nhận danh sách tham số rồi cập nhật từ gradient.

```python
class SGD:
    def __init__(self, parameters, lr=0.01):
        self.params = parameters
        self.lr = lr

    def step(self):
        for container, i, j, grad_container in self.params:
            if j is not None:
                container[i][j] -= self.lr * grad_container[i][j]
            else:
                container[i] -= self.lr * grad_container[i]

    def zero_grad(self):
        for container, i, j, grad_container in self.params:
            if j is not None:
                grad_container[i][j] = 0.0
            else:
                grad_container[i] = 0.0


class Adam:
    def __init__(self, parameters, lr=0.001, beta1=0.9, beta2=0.999, eps=1e-8):
        self.params = parameters
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.eps = eps
        self.t = 0
        self.m = [0.0] * len(parameters)
        self.v = [0.0] * len(parameters)

    def step(self):
        self.t += 1
        for idx, (container, i, j, grad_container) in enumerate(self.params):
            if j is not None:
                g = grad_container[i][j]
            else:
                g = grad_container[i]

            self.m[idx] = self.beta1 * self.m[idx] + (1 - self.beta1) * g
            self.v[idx] = self.beta2 * self.v[idx] + (1 - self.beta2) * g * g

            m_hat = self.m[idx] / (1 - self.beta1 ** self.t)
            v_hat = self.v[idx] / (1 - self.beta2 ** self.t)

            update = self.lr * m_hat / (math.sqrt(v_hat) + self.eps)

            if j is not None:
                container[i][j] -= update
            else:
                container[i] -= update

    def zero_grad(self):
        for container, i, j, grad_container in self.params:
            if j is not None:
                grad_container[i][j] = 0.0
            else:
                grad_container[i] = 0.0
```

### Bước 9. DataLoader

Chia batch, tùy chọn xáo dữ liệu mỗi epoch.

```python
class DataLoader:
    def __init__(self, data, batch_size=32, shuffle=True):
        self.data = data
        self.batch_size = batch_size
        self.shuffle = shuffle

    def __iter__(self):
        indices = list(range(len(self.data)))
        if self.shuffle:
            random.shuffle(indices)
        for start in range(0, len(indices), self.batch_size):
            batch_indices = indices[start:start + self.batch_size]
            batch = [self.data[i] for i in batch_indices]
            inputs = [item[0] for item in batch]
            targets = [item[1] for item in batch]
            yield inputs, targets

    def __len__(self):
        return (len(self.data) + self.batch_size - 1) // self.batch_size
```

### Bước 10. Huấn luyện mạng bốn tầng phân loại điểm trong và ngoài hình tròn

Ghép mô hình, loss, bộ tối ưu rồi chạy vòng huấn luyện.

```python
def make_circle_data(n=500, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], [label]))
    return data


def train():
    random.seed(42)

    model = Sequential(
        Linear(2, 16),
        ReLU(),
        Linear(16, 16),
        ReLU(),
        Linear(16, 8),
        ReLU(),
        Linear(8, 1),
        Sigmoid(),
    )

    criterion = BCELoss()
    optimizer = Adam(model.parameters(), lr=0.01)

    data = make_circle_data(500)
    split = int(len(data) * 0.8)
    train_data = data[:split]
    test_data = data[split:]

    loader = DataLoader(train_data, batch_size=16, shuffle=True)

    model.train()

    for epoch in range(100):
        total_loss = 0
        total_correct = 0
        total_samples = 0

        for batch_inputs, batch_targets in loader:
            batch_loss = 0
            for x, t in zip(batch_inputs, batch_targets):
                pred = model.forward(x)
                loss = criterion(pred, t)
                batch_loss += loss

                optimizer.zero_grad()
                grad = criterion.backward()
                model.backward(grad)
                optimizer.step()

                predicted_class = 1.0 if pred[0] >= 0.5 else 0.0
                if predicted_class == t[0]:
                    total_correct += 1
                total_samples += 1

            total_loss += batch_loss

        avg_loss = total_loss / total_samples
        accuracy = total_correct / total_samples * 100

        if epoch % 10 == 0 or epoch == 99:
            print(f"Epoch {epoch:3d} | Loss: {avg_loss:.6f} | Train Accuracy: {accuracy:.1f}%")

    model.eval()
    correct = 0
    for x, t in test_data:
        pred = model.forward(x)
        predicted_class = 1.0 if pred[0] >= 0.5 else 0.0
        if predicted_class == t[0]:
            correct += 1
    test_accuracy = correct / len(test_data) * 100
    print(f"\nTest Accuracy: {test_accuracy:.1f}% ({correct}/{len(test_data)})")

    return model, test_accuracy
```

## Áp dụng

Đoạn sau là bản PyTorch tương ứng.

```python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

model = nn.Sequential(
    nn.Linear(2, 16),
    nn.ReLU(),
    nn.Linear(16, 16),
    nn.ReLU(),
    nn.Linear(16, 8),
    nn.ReLU(),
    nn.Linear(8, 1),
    nn.Sigmoid(),
)

criterion = nn.BCELoss()
optimizer = torch.optim.Adam(model.parameters(), lr=0.01)

for epoch in range(100):
    model.train()
    for inputs, targets in dataloader:
        optimizer.zero_grad()
        predictions = model(inputs)
        loss = criterion(predictions, targets)
        loss.backward()
        optimizer.step()

    model.eval()
    with torch.no_grad():
        test_predictions = model(test_inputs)
```

Sequential, Linear, ReLU, Sigmoid, BCELoss, Adam, zero_grad, backward, step, train và eval đều có thành phần tương ứng. PyTorch tự vi phân, hỗ trợ GPU và tối ưu hiệu năng, còn giao diện tổng thể vẫn quen thuộc.

Bài tập giúp nhìn thấy cơ chế đằng sau từng dòng của vòng lặp PyTorch.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-framework-architect.md` hỗ trợ thiết kế mạng bằng các khối framework.

## Bài tập

1. Viết `SoftmaxCrossEntropyLoss` cho phân loại nhiều lớp. Tính softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* và cross-entropy rồi triển khai lượt ngược kết hợp. Thử với dữ liệu xoắn ốc ba lớp.

2. Thêm `set_lr()` vào bộ tối ưu rồi nối lịch cosine của bài 09. Huấn luyện bộ phân loại hình tròn với warmup và cosine, so với tốc độ học hằng.
3. Thêm `save()` và `load()` cho Sequential để lưu trọng số thành JSON rồi nạp lại. Xác nhận bản nạp cho cùng dự đoán.

4. Thêm `weight_decay` vào Adam và co trọng số mỗi bước. So decay 0 và 0.01. Co trực tiếp ngoài gradient là kiểu AdamW, khác với cộng phạt L2 vào gradient của Adam.
5. Đổi từ cập nhật từng mẫu sang cộng gradient trên toàn batch. Chia theo cỡ batch rồi mới bước tối ưu một lần. Đo tốc độ hội tụ.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Module | Giao diện chung | Thành phần có forward(), backward() và parameters() trong framework này. |
| Sequential | Xếp tầng | Bộ chứa gọi các module theo thứ tự xuôi rồi duyệt ngược khi tính gradient. |
| Lượt xuôi | Chạy mạng | Đưa dữ liệu qua từng module để lấy dự đoán. |
| Lượt ngược | Tính gradient | Truyền tín hiệu loss qua các module theo thứ tự ngược. |
| Tham số | Trọng số và độ lệch | Các giá trị mà bộ tối ưu cập nhật. |
| Bộ tối ưu | Cập nhật tham số | Dùng gradient theo quy tắc như SGD hoặc Adam. |
| DataLoader | Nguồn batch | Bộ lặp chia dữ liệu và có thể xáo lại theo epoch. |
| Chế độ huấn luyện | model.train() | Bật hành vi như dropout và thống kê batch. |
| Chế độ đánh giá | model.eval() | Tắt dropout và dùng thống kê trượt của BatchNorm trong cấu hình thông thường. |
| Zero grad | Xóa gradient cũ | Đặt lại gradient trước batch mới nếu không chủ ý tích lũy. |

## Đọc thêm

- Paszke et al., "PyTorch: An Imperative Style, High-Performance Deep Learning Library" (2019) · Bài báo trình bày các quyết định thiết kế PyTorch.
- Chollet, "Deep Learning with Python, Second Edition" (2021) · Chương 3 của Deep Learning with Python về các khái niệm layer và Keras.
- Framework C++ dạng header-only để đối chiếu tổ chức các khối bên trong. [Johnson, "Tiny-DNN"](https://github.com/tiny-dnn/tiny-dnn)

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/learning-rate-schedules) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/intro-to-pytorch)
