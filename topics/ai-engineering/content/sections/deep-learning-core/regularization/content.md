---
schema: 1
id: regularization
legacyId: phase-03-deep-learning-core/07-regularization
title: Chính quy hóa
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03, bài 06 về bộ tối ưu hóa.
summary: Mô hình đạt 99% trên tập huấn luyện và 60% trên tập kiểm thử có dấu
  hiệu quá khớp. Chính quy hóa giới hạn mức mô hình dựa vào dữ liệu riêng của
  tập học để tăng khả năng khái quát hóa.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/07-regularization/docs/en.md
---

## Mục tiêu học tập

- Tự viết inverted dropout, weight decay, BatchNorm, LayerNorm và RMSNorm.
- Đo chênh lệch giữa điểm huấn luyện và kiểm thử, rồi chẩn đoán quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* qua thí nghiệm chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)*.
- Giải thích vì sao transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* dùng LayerNorm thay cho BatchNorm, và vì sao nhiều LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* dùng RMSNorm.
- Kết hợp các kỹ thuật theo mức độ quá khớp quan sát được.

## Vấn đề

Mạng đủ tham số có thể ghi nhớ các cặp dữ liệu ngẫu nhiên. Zhang và cộng sự (2017) cho thấy mạng chuẩn vẫn có thể đạt loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* huấn luyện gần 0 khi nhãn bị gán ngẫu nhiên. Nó đã khớp các cặp đầu vào–đầu ra không có quy luật tổng quát, nên độ chính xác trên dữ liệu mới chỉ ở mức ngẫu nhiên.
Mạng lớn có đủ năng lực ghi nhớ nhiều mẫu. Bài lấy GPT-3 với 175 tỷ tham số và kho văn bản hàng trăm tỷ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* để minh họa quy mô. Việc có khả năng ghi nhớ không đồng nghĩa mô hình sẽ chỉ trả lại dữ liệu học. Cần đánh giá riêng khả năng tổng quát và mức ghi nhớ.
Khoảng cách giữa điểm huấn luyện và kiểm thử giúp nhận biết quá khớp. Dropout làm mô hình bớt phụ thuộc vào từng nơ-ron. Weight decay co trọng số. BatchNorm và LayerNorm chuẩn hóa kích hoạt để hỗ trợ tối ưu, với cơ chế thống kê khác nhau.
RMSNorm bỏ phép trừ trung bình để giảm chi phí. Mức tăng tốc thực tế phụ thuộc triển khai. Bài này xem cả các kỹ thuật giảm quá khớp lẫn các lớp chuẩn hóa hỗ trợ việc học.

## Khái niệm

### Từ thiếu khớp tới quá khớp

Mô hình có thể quá đơn giản để nắm quy luật, vừa đủ linh hoạt để học tín hiệu, hoặc quá linh hoạt đến mức bám nhiễu. Chính quy hóa mạnh hơn có thể đẩy mô hình quá khớp về vùng phù hợp, nhưng cũng có thể gây thiếu khớp *(chú thích: mô hình quá đơn giản, chưa học được quy luật)* nếu dùng quá mức.

```mermaid
flowchart TD
    A["Thiếu khớp, học 60%, kiểm thử 58%"]
    B["Khớp tốt, học 95%, kiểm thử 92%"]
    C["Quá khớp, học 99.9%, kiểm thử 65%"]
    A -->|"Tăng năng lực mô hình"| B
    C -->|"Thử dropout, weight decay hoặc tăng cường dữ liệu"| B
    N["BatchNorm giúp ổn định lúc học và đôi khi hỗ trợ tổng quát hóa"] -.-> B
```

### Dropout

Trong huấn luyện, đặt ngẫu nhiên đầu ra mỗi đơn vị về 0 với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* $p$.

$$
\text{output} = \text{activation}(z) \cdot \text{mask} \quad \text{where }\text{mask}[i] \sim \text{Bernoulli}(1 - p)
$$

Khi $p=0.5$, trung bình khoảng nửa số đơn vị bị tắt mỗi lượt. Mạng không biết trước đơn vị nào còn nên có động lực học biểu diễn bớt phụ thuộc vào một nhóm đơn vị cố định. Đây là giảm đồng thích nghi.
Với $N $ đơn vị có thể bật/tắt tồn tại $ 2^N $ mặt nạ. Mỗi mini-batch dùng một mạng con chia sẻ trọng số. Ở dạng dropout ban đầu, bật mọi đơn vị khi suy luận và nhân $(1-p)$ để khớp kỳ vọng lúc học. Có thể hiểu gần đúng như kết hợp nhiều mạng con.
Thực tế thường chia các phần tử còn lại cho $1-p$ ngay trong huấn luyện, gọi là inverted dropout.

$$
\begin{aligned}
\text{During training:} \quad & \text{output} = \text{activation}(z) \cdot \text{mask} / (1 - p) \\
\text{During testing:} \quad & \text{output} = \text{activation}(z) \quad \text{(no change needed)}
\end{aligned}
$$

Nhờ vậy ở suy luận, dropout giữ nguyên đầu vào.
Bài lấy $p=0.1 $ cho transformer, $ 0.5 $ cho một số MLP và $ 0.2 $–$ 0.3 $ cho CNN làm mốc. Tăng $ p$ làm mạnh chính quy hóa và tăng nguy cơ thiếu khớp.

### Weight decay và liên hệ với L2

Một cách chính quy hóa là cộng tổng bình phương trọng số vào loss.

$$
\text{total\_loss} = \text{task\_loss} + \frac{\lambda}{2} \sum_i w_i^2
$$

Với quy ước hệ số trong công thức, đạo hàm phần phạt là $\lambda w$. SGD khi đó có bước co trọng số theo tỉ lệ với độ lớn. Trọng số lớn bị phạt mạnh hơn.
Trọng số lớn có thể khuếch đại nhiễu. Co trọng số làm giảm độ linh hoạt hiệu dụng và có thể giúp mô hình ổn định hơn với dữ liệu mới.

Mức phạt do $\lambda$ điều khiển. Một số giá trị minh họa gồm

- 0.01 cho AdamW trên transformer.
- $10^{-4}$ cho SGD trên CNN.
- 0.1 cho một số thiết lập quá khớp mạnh.
Như bài 06, L2 có thể tương đương weight decay trong SGD cơ bản theo quy ước hệ số. Trong Adam thích ứng, hãy phân biệt L2 cộng vào loss với weight decay tách rời của AdamW.

### Batch Normalization

Chuẩn hóa kích hoạt theo từng đặc trưng hoặc kênh bằng thống kê tính trên mini-batch.

Xét mini-batch kích hoạt của một tầng.

$$
\begin{aligned}
\mu &= \frac{1}{B} \sum_i x_i && \text{(batch mean)} \\
\sigma^2 &= \frac{1}{B} \sum_i (x_i - \mu)^2 && \text{(batch variance)} \\
\hat{x} &= \frac{x_i - \mu}{\sqrt{\sigma^2 + \epsilon}} && \text{(normalize)} \\
y &= \gamma \hat{x} + \beta && \text{(scale and shift)}
\end{aligned}
$$

$\gamma $ và $\beta$ có thể học, cho phép mạng đổi lại thang và trung tâm nếu cần. Vì vậy đầu ra của toàn lớp không bị buộc phải có trung bình 0 và phương sai 1.

**Huấn luyện và suy luận.** Khi học, dùng trung bình và phương sai của mini-batch. Khi suy luận theo cách dùng thông thường, dùng thống kê trượt đã tích lũy. Với quy ước momentum 0.1 của ví dụ, giá trị mới nhận 10% trọng số.
Bài báo gốc giải thích qua dịch chuyển phân phối nội bộ. Santurkar và cộng sự (2018) đưa bằng chứng rằng tác dụng tối ưu còn liên quan tới bề mặt mất mát trơn hơn và gradient dễ dự đoán hơn. BatchNorm thường cho phép thử bước học lớn hơn, tùy bài toán.
Thống kê batch có thể nhiễu khi ít mẫu. Nếu mỗi kênh chỉ có một giá trị, phương sai batch không có thông tin. Điều này đáng lưu ý khi bộ nhớ giới hạn batch hoặc chuỗi có độ dài khác nhau.

### Layer Normalization

Tính thống kê theo chiều đặc trưng trong từng mẫu hoặc từng token.

$$
\begin{aligned}
\mu &= \frac{1}{D} \sum_j x_j && \text{(feature mean)} \\
\sigma^2 &= \frac{1}{D} \sum_j (x_j - \mu)^2 && \text{(feature variance)} \\
\hat{x} &= \frac{x_j - \mu}{\sqrt{\sigma^2 + \epsilon}} \\
y &= \gamma \hat{x} + \beta
\end{aligned}
$$

$D$ là số chiều đặc trưng. Từng mẫu tự chuẩn hóa, độc lập với batch. Điều này hợp với transformer có chuỗi dài ngắn khác nhau và khi sinh token có batch nhỏ. Công thức hoạt động giống nhau lúc học và lúc suy luận.

Post-LN đặt chuẩn hóa sau khối attention hoặc khối truyền xuôi. Pre-LN đặt nó trước khối và thường ổn định hơn khi huấn luyện sâu.

### RMSNorm

Zhang và Sennrich (2019) đề xuất chuẩn hóa theo căn trung bình bình phương và bỏ bước trừ trung bình.

$$
\begin{aligned}
\text{rms} &= \sqrt{\frac{1}{D} \sum_j x_j^2} \\
y &= \gamma \cdot \frac{x}{\text{rms}}
\end{aligned}
$$

Dạng RMSNorm trong bài giữ hệ số nhân học được và không có $\beta$. Bỏ tái định tâm giúp ít phép tính hơn. Một số thí nghiệm cho hiệu năng tương đương và giảm thời gian, nhưng mức cụ thể phụ thuộc hệ thống.
Các họ Llama và Mistral dùng RMSNorm. Với hàng tỷ tham số và lượng token rất lớn, một phép tính đơn giản hơn có thể có ảnh hưởng đáng kể.

### So sánh các cách chuẩn hóa

```mermaid
flowchart TD
    subgraph "Chuẩn hóa theo batch"
        BN_D["Tính thống kê trong batch cho mỗi đặc trưng"]
        BN_S["Đặc trưng 1 lấy x₁f₁, x₂f₁, x₃f₁, x₄f₁"]
        BN_P["Nhạy với batch nhỏ, thường dùng trong CNN"]
    end
    subgraph "Chuẩn hóa theo tầng"
        LN_D["Tính thống kê qua đặc trưng của từng mẫu"]
        LN_S["Mẫu x₁ lấy f₁, f₂, f₃, f₄"]
        LN_P["Không phụ thuộc batch, thường dùng trong Transformer"]
    end
    subgraph "Chuẩn hóa theo RMS"
        RN_D["Giống LayerNorm ở trục tính, bỏ bước trừ trung bình"]
        RN_S["Chia cho RMS và học hệ số co giãn"]
        RN_P["Ít phép tính hơn, dùng trong Llama và Mistral"]
    end
```

### Tăng cường dữ liệu để giảm quá khớp

Thay đổi đầu vào huấn luyện theo cách giữ được nhãn.

- **Ảnh:** cắt, lật, xoay, đổi màu nhẹ, che vùng nhỏ.
- **Văn bản:** thay từ đồng nghĩa, dịch vòng hoặc bỏ từ ngẫu nhiên khi nghĩa cần thiết vẫn giữ.
- **Âm thanh:** đổi tốc độ, cao độ hoặc thêm nhiễu.
Nếu mô hình chỉ thấy mỗi ảnh dưới dạng gốc, nó dễ ghi nhớ từng ảnh. Khi thấy nhiều phiên bản, chẳng hạn 50 phiên bản tăng cường của một ảnh, nó phải học những đặc điểm ổn định qua các phép biến đổi. Cách này làm tăng tính đa dạng hiệu dụng của tập học.

### Dừng sớm

Khi loss xác thực bắt đầu tăng, mô hình có thể đã bắt đầu quá khớp. Theo dõi loss xác thực mỗi epoch và lưu mô hình tốt nhất. Tiếp tục một số epoch chờ, thường 5–20. Nếu kết quả không cải thiện trong khoảng đó, dừng và nạp checkpoint tốt nhất.

### Khi nào nên dùng từng cách?

```mermaid
flowchart TD
    Gap{"Chênh lệch độ chính xác học–xác thực?"} -->|"Trên 10 điểm phần trăm"| Heavy["Cân nhắc mức mạnh"]
    Gap -->|"5–10 điểm phần trăm"| Medium["Cân nhắc mức vừa"]
    Gap -->|"Dưới 5 điểm phần trăm"| Light["Cân nhắc mức nhẹ"]

    Heavy --> D5["Dropout p = 0.3–0.5"]
    Heavy --> WD2["Weight decay 0.01–0.1"]
    Heavy --> Aug["Tăng cường dữ liệu mạnh hơn"]
    Heavy --> ES["Dừng sớm"]
    Medium --> D3["Dropout p = 0.1–0.2"]
    Medium --> WD1["Weight decay 0.001–0.01"]
    Medium --> Norm["Kiểm tra BatchNorm hoặc LayerNorm"]

    Light --> D1["Dropout p = 0.05–0.1"]
    Light --> WD0["Weight decay 1e-4"]
```

![Đường đồng mức là loss chưa chính quy hóa. Với ví dụ bậc hai này, tăng λ làm nghiệm co dần về (0,0).](assets/l2-regularization.png)

*Đường đồng mức là loss chưa chính quy hóa. Với ví dụ bậc hai này, tăng λ làm nghiệm co dần về (0,0).*

## Thực hành

### Bước 1. Dropout ở chế độ huấn luyện và đánh giá

```python
import random
import math


class Dropout:
    def __init__(self, p=0.5):
        self.p = p
        self.training = True
        self.mask = None

    def forward(self, x):
        if not self.training:
            return list(x)
        self.mask = []
        output = []
        for val in x:
            if random.random() < self.p:
                self.mask.append(0)
                output.append(0.0)
            else:
                self.mask.append(1)
                output.append(val / (1 - self.p))
        return output

    def backward(self, grad_output):
        grads = []
        for g, m in zip(grad_output, self.mask):
            if m == 0:
                grads.append(0.0)
            else:
                grads.append(g / (1 - self.p))
        return grads
```

### Bước 2. Phạt L2 và weight decay

```python
def l2_regularization(weights, lambda_reg):
    penalty = 0.0
    for w in weights:
        penalty += w * w
    return lambda_reg * 0.5 * penalty

def l2_gradient(weights, lambda_reg):
    return [lambda_reg * w for w in weights]
```

### Bước 3. Batch Normalization

```python
class BatchNorm:
    def __init__(self, num_features, momentum=0.1, eps=1e-5):
        self.gamma = [1.0] * num_features
        self.beta = [0.0] * num_features
        self.eps = eps
        self.momentum = momentum
        self.running_mean = [0.0] * num_features
        self.running_var = [1.0] * num_features
        self.training = True
        self.num_features = num_features

    def forward(self, batch):
        batch_size = len(batch)
        if self.training:
            mean = [0.0] * self.num_features
            for sample in batch:
                for j in range(self.num_features):
                    mean[j] += sample[j]
            mean = [m / batch_size for m in mean]

            var = [0.0] * self.num_features
            for sample in batch:
                for j in range(self.num_features):
                    var[j] += (sample[j] - mean[j]) ** 2
            var = [v / batch_size for v in var]

            for j in range(self.num_features):
                self.running_mean[j] = (1 - self.momentum) * self.running_mean[j] + self.momentum * mean[j]
                self.running_var[j] = (1 - self.momentum) * self.running_var[j] + self.momentum * var[j]
        else:
            mean = list(self.running_mean)
            var = list(self.running_var)

        self.x_hat = []
        output = []
        for sample in batch:
            normalized = []
            out_sample = []
            for j in range(self.num_features):
                x_h = (sample[j] - mean[j]) / math.sqrt(var[j] + self.eps)
                normalized.append(x_h)
                out_sample.append(self.gamma[j] * x_h + self.beta[j])
            self.x_hat.append(normalized)
            output.append(out_sample)
        return output
```

### Bước 4. Layer Normalization

```python
class LayerNorm:
    def __init__(self, num_features, eps=1e-5):
        self.gamma = [1.0] * num_features
        self.beta = [0.0] * num_features
        self.eps = eps
        self.num_features = num_features

    def forward(self, x):
        mean = sum(x) / len(x)
        var = sum((xi - mean) ** 2 for xi in x) / len(x)

        self.x_hat = []
        output = []
        for j in range(self.num_features):
            x_h = (x[j] - mean) / math.sqrt(var + self.eps)
            self.x_hat.append(x_h)
            output.append(self.gamma[j] * x_h + self.beta[j])
        return output
```

### Bước 5. RMSNorm

```python
class RMSNorm:
    def __init__(self, num_features, eps=1e-6):
        self.gamma = [1.0] * num_features
        self.eps = eps
        self.num_features = num_features

    def forward(self, x):
        rms = math.sqrt(sum(xi * xi for xi in x) / len(x) + self.eps)
        output = []
        for j in range(self.num_features):
            output.append(self.gamma[j] * x[j] / rms)
        return output
```

### Bước 6. So huấn luyện khi có và không chính quy hóa

```python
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


class RegularizedNetwork:
    def __init__(self, hidden_size=16, lr=0.05, dropout_p=0.0, weight_decay=0.0):
        random.seed(0)
        self.hidden_size = hidden_size
        self.lr = lr
        self.dropout_p = dropout_p
        self.weight_decay = weight_decay
        self.dropout = Dropout(p=dropout_p) if dropout_p > 0 else None

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x, training=True):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        if self.dropout and training:
            self.dropout.training = True
            self.h = self.dropout.forward(self.h)
        elif self.dropout:
            self.dropout.training = False
            self.h = self.dropout.forward(self.h)

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        eps = 1e-15
        p = max(eps, min(1 - eps, self.out))
        d_loss = -(target / p) + (1 - target) / (1 - p)
        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            self.w2[i] -= self.lr * (d_out * self.h[i] + self.weight_decay * self.w2[i])
            for j in range(2):
                self.w1[i][j] -= self.lr * (d_h * self.x[j] + self.weight_decay * self.w1[i][j])
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def evaluate(self, data):
        correct = 0
        total_loss = 0.0
        for x, y in data:
            pred = self.forward(x, training=False)
            eps = 1e-15
            p = max(eps, min(1 - eps, pred))
            total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
            if (pred >= 0.5) == (y >= 0.5):
                correct += 1
        return total_loss / len(data), correct / len(data) * 100

    def train_model(self, train_data, test_data, epochs=300):
        history = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in train_data:
                pred = self.forward(x, training=True)
                self.backward(y)
                eps = 1e-15
                p = max(eps, min(1 - eps, pred))
                total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            train_loss = total_loss / len(train_data)
            train_acc = correct / len(train_data) * 100
            test_loss, test_acc = self.evaluate(test_data)
            history.append((train_loss, train_acc, test_loss, test_acc))
            if epoch % 75 == 0 or epoch == epochs - 1:
                gap = train_acc - test_acc
                print(f"    Epoch {epoch:3d}: train_acc={train_acc:.1f}%, test_acc={test_acc:.1f}%, gap={gap:.1f}%")
        return history
```

## Áp dụng

PyTorch cung cấp các hình thức này dưới dạng module hoặc tùy chọn bộ tối ưu.

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(784, 256),
    nn.BatchNorm1d(256),
    nn.ReLU(),
    nn.Dropout(0.3),
    nn.Linear(256, 128),
    nn.BatchNorm1d(128),
    nn.ReLU(),
    nn.Dropout(0.3),
    nn.Linear(128, 10),
)

model.train()
out_train = model(torch.randn(32, 784))

model.eval()
out_test = model(torch.randn(1, 784))
```

`model.train()` và `model.eval()` chuyển cách dùng dropout và thống kê BatchNorm. Quên `eval()` khi đo kết quả có thể làm dropout vẫn chạy và BatchNorm tiếp tục dùng các thống kê mini-batch.

Transformer thường theo một cấu hình khác.

```python
class TransformerBlock(nn.Module):
    def __init__(self, d_model=512, nhead=8, dropout=0.1):
        super().__init__()
        self.attention = nn.MultiheadAttention(d_model, nhead, dropout=dropout)
        self.norm1 = nn.LayerNorm(d_model)
        self.ff = nn.Sequential(
            nn.Linear(d_model, d_model * 4),
            nn.GELU(),
            nn.Linear(d_model * 4, d_model),
            nn.Dropout(dropout),
        )
        self.norm2 = nn.LayerNorm(d_model)
        self.dropout = nn.Dropout(dropout)

    def forward(self, x):
        attended, _ = self.attention(x, x, x)
        x = self.norm1(x + self.dropout(attended))
        x = self.norm2(x + self.ff(x))
        return x
```

Dùng LayerNorm hoặc biến thể như RMSNorm. Bài lấy dropout 0.1 làm mốc thử thay cho 0.5. Kiến trúc và dữ liệu quyết định mức cần dùng.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-regularization-advisor.md` hỗ trợ chẩn đoán và chọn phương pháp giảm quá khớp.

## Bài tập

1. Tự viết spatial dropout cho dữ liệu 2D. Chia các đặc trưng thành nhóm kênh rồi tắt cả kênh cùng lúc. Dùng mạng có `hidden_size=32` trên dữ liệu hình tròn và so khoảng cách huấn luyện–kiểm thử với dropout từng đơn vị.
2. Ghép làm trơn nhãn ở bài 05 với dropout. Thử bốn cấu hình gồm không dùng, chỉ dropout, chỉ làm trơn, cả hai. Đo chênh accuracy cuối. Cách nào cho khoảng cách nhỏ nhất?
3. Chèn BatchNorm giữa tầng tuyến tính ẩn và hàm kích hoạt của mạng hình tròn. Thử có và không BatchNorm ở tốc độ học 0.01, 0.05 và 0.1. Kiểm tra xem BatchNorm có giữ ổn định ở tốc độ học cao mà mạng cơ sở bị phân kỳ hay không.
4. Viết dừng sớm với kiên nhẫn 20 epoch và trần 1.000 epoch. Theo dõi loss xác thực rồi lưu checkpoint tốt nhất. Ghi kỳ tốt nhất, accuracy và số epoch tiết kiệm. Đề gốc theo dõi test loss mỗi epoch, báo epoch có test accuracy tốt nhất và số epoch tiết kiệm được. Khi triển khai, dùng tập xác thực để chọn checkpoint và dành tập kiểm thử cho đánh giá cuối.
5. Dựng mạng bốn tầng với LayerNorm và RMSNorm. Khởi tạo trọng số giống nhau, huấn luyện 200 epoch. So độ chính xác cuối, thời gian mỗi epoch và độ lớn gradient ở tầng đầu. Kiểm tra dự đoán của bài gốc rằng RMSNorm nhanh hơn trong khi giữ cùng độ chính xác.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Quá khớp | Điểm học cao hơn rõ rệt | Có thể do mô hình bám nhiễu trong tập học. |
| Chính quy hóa | Hạn chế quá khớp | Ví dụ dropout, co trọng số, dừng sớm và tăng cường dữ liệu. |
| Dropout | Tắt ngẫu nhiên | Đặt đầu ra về 0 với xác suất $p$ khi học, giúp giảm phụ thuộc vào đơn vị riêng lẻ. |
| Weight decay | Co trọng số | Giảm trọng số theo tỉ lệ mỗi bước. Với tối ưu thích ứng cần phân biệt việc tách riêng với cộng L2 vào loss. |
| BatchNorm | Chuẩn hóa theo batch | Thường dùng thống kê batch lúc học và thống kê trượt lúc đánh giá. |
| LayerNorm | Chuẩn hóa trong mẫu | Chuẩn hóa theo các chiều đặc trưng, độc lập với batch. |
| RMSNorm | Chuẩn hóa theo RMS | Không trừ trung bình như LayerNorm, giảm phép tính. |
| Dừng sớm | Chọn checkpoint trước khi suy giảm | Dừng sau một khoảng không cải thiện điểm xác thực và nạp checkpoint tốt nhất. |
| Tăng cường dữ liệu | Tạo phiên bản hợp lệ | Biến đổi đầu vào để khuyến khích đặc trưng bất biến. |
| Khoảng cách khái quát hóa | Chênh hiệu năng | Chênh lệch giữa tập học và tập giữ riêng. |

## Đọc thêm
- Srivastava et al., "Dropout: A Simple Way to Prevent Neural Networks from Overfitting" (2014) · Bài báo dropout gốc cùng cách diễn giải tổ hợp mạng con và các thí nghiệm.
- Ioffe & Szegedy, "Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift" (2015) · Bài báo giới thiệu BatchNorm và quy trình huấn luyện, suy luận của lớp này.
- Zhang & Sennrich, "Root Mean Square Layer Normalization" (2019) · Bài báo đề xuất RMSNorm như phương pháp giảm chi phí chuẩn hóa.
- Zhang et al., "Understanding Deep Learning Requires Rethinking Generalization" (2017) · Bài báo minh họa khả năng ghi nhớ nhãn ngẫu nhiên của mạng nơ-ron.

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/optimizers) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/weight-initialization)
