---
schema: 1
id: learning-rate-schedules
legacyId: phase-03-deep-learning-core/09-learning-rate-schedules
title: Lịch tốc độ học và warmup
order: 9
numLabel: "09"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 03, bài 06 về bộ tối ưu và bài 08 về khởi tạo trọng số.
summary: Tốc độ học là một siêu tham số có ảnh hưởng rất lớn. Chọn lịch phù hợp
  có thể làm huấn luyện ổn định và hiệu quả hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/09-learning-rate-schedules/docs/en.md
---

## Mục tiêu học tập

- Tự viết lịch hằng, giảm theo bậc, cosine, warmup rồi cosine và 1cycle.
- Minh họa ba vấn đề: phân kỳ khi bước quá lớn, học chậm khi bước quá nhỏ, và dao động nếu giữ bước lớn tới cuối.
- Giải thích warmup giúp bộ tối ưu thích ứng như Adam tránh các cập nhật đầu quá mạnh.
- So hội tụ của năm lịch trên cùng bài toán rồi chọn theo ngân sách huấn luyện.

## Vấn đề

Với tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* 0.1, một ví dụ có thể phân kỳ chỉ sau ba bước. Với 0.0001, sau 100 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* nó có thể chỉ tiến rất ít. Ở 0.01, mô hình có thể học 50 epoch rồi dao động gần cực tiểu vì bước còn quá dài. Các số này minh họa ba chế độ, không phải ngưỡng cố định.
Bước có ích thay đổi trong quá trình học. Sau giai đoạn khởi đầu, bước lớn có thể giúp tiến nhanh. Về cuối, bước nhỏ giúp tinh chỉnh quanh vùng loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* thấp. Chỉ đổi lịch cũng có thể đổi điểm cuối đáng kể.
Các mô hình lớn dùng những lịch được thử nghiệm cẩn thận. Báo cáo Llama 3 phân biệt warmup 2.000 bước trong thí nghiệm quy mô nhỏ với warmup 8.000 bước của lần tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* 405B. Lần 405B dùng đỉnh $8\times10^{-5}$ và giảm cosine tới $ 8\times10^{-7}$. GPT-3 175B dùng tốc độ học $ 6\times10^{-5}$, còn bản 125M dùng $ 6\times10^{-4}$. Báo cáo mô tả warmup 375 triệu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. [Báo cáo Llama 3, mục 3.2 và 3.4](https://arxiv.org/html/2407.21783) · [Báo cáo GPT-3, bảng 2.1 và phụ lục B](https://arxiv.org/abs/2005.14165)
Lịch tinh chỉnh có thể khác lịch học từ đầu. Khi đổi cỡ batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, kiểm tra lại warmup. Nếu mô hình đột nhiên mất ổn định ở bước 10.000, hãy đối chiếu thời điểm thay đổi lịch cùng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* và dữ liệu.

## Khái niệm

### Tốc độ học hằng

Chọn một số rồi dùng ở mọi bước.

$$
\text{lr}(t) = \text{lr}_0
$$

Lịch hằng đơn giản cho mạng nhỏ hoặc khi gỡ lỗi. Chọn cao có thể làm dao động cuối kỳ, còn chọn thấp khiến giai đoạn đầu tốn nhiều bước.

### Giảm theo bậc

Kiểu lịch phổ biến từ thời ResNet giảm tốc độ học tại các epoch đặt trước, thường nhân 0.1 mỗi lần.

$$
\text{lr}(t) = \text{lr}_0 \cdot \gamma^{\lfloor \text{epoch} / \text{step\_size} \rfloor}
$$

Với $\gamma=0.1$ và `step_size=30`, mỗi 30 epoch tốc độ học giảm mười lần. Ví dụ minh họa bắt đầu 0.1 và giảm ở epoch 30, 60, 90.
Thời điểm giảm tốt tùy tập dữ liệu và mạng. Chuyển bài toán có thể phải tìm lại mốc, và bước nhảy đột ngột có thể đổi hành vi loss.

### Giảm cosine

Lịch giảm trơn từ tốc độ học tối đa tới tối thiểu theo dạng cosine.

$$
\text{lr}(t) = \text{lr}_{\min} + 0.5 \cdot (\text{lr}_{\max} - \text{lr}_{\min}) \cdot \left(1 + \cos\left(\frac{\pi t}{T}\right)\right)
$$

$t $ là bước hiện tại và $ T$ là tổng số bước của đoạn giảm.
Khi $t=0 $, cosine bằng 1 và tốc độ học bằng mức tối đa. Khi $ t=T$, cosine bằng −1 và tốc độ học bằng mức tối thiểu. Đường giảm chậm lúc đầu, nhanh hơn ở giữa và chậm dần khi về cuối.
Khi ngân sách bước đã biết, đây là lịch thử phổ biến. Hai mức đầu và cuối xác định thang, còn $T$ xác định thời gian giảm.

### Warmup

Adam theo dõi trung bình gradient và bình phương gradient. Ban đầu các moment được khởi tạo 0 và ước lượng chỉ dựa trên ít bước. Bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* correction bù thiên lệch khởi tạo, nhưng đặt tốc độ học quá lớn vẫn có thể gây cập nhật đầu mất ổn định.
Warmup tăng từ mức thấp, ví dụ từ 0, tới $\text{lr}_{\max}$ trong $ N$ bước. Những cập nhật đầu nhỏ giúp thích nghi trước khi lên tốc độ đầy đủ.

$$
\text{lr}(t) = \text{lr}_{\max} \cdot \frac{t}{\text{warmup\_steps}} \quad \text{for } t < \text{warmup\_steps}
$$

Một mốc thử là 1–5% tổng bước. Theo báo cáo, Llama 3 405B học trên khoảng 15.6 nghìn tỷ token và dùng warmup 8.000 bước. GPT-3 dùng warmup theo số token. [Báo cáo Llama 3](https://arxiv.org/html/2407.21783)

### Warmup tuyến tính rồi giảm cosine

Bắt đầu bằng tăng tuyến tính, sau đó chuyển sang nhánh cosine.

```
if t < warmup_steps:
    lr(t) = lr_max * (t / warmup_steps)
else:
    progress = (t - warmup_steps) / (total_steps - warmup_steps)
    lr(t) = lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))
```

Lịch này phổ biến trong tiền huấn luyện transformer. Warmup bảo vệ giai đoạn đầu, còn cosine giảm dần độ dài bước khi tiến tới cuối lượt học.

### Chính sách 1cycle

Trong chính sách 1cycle của Leslie Smith (2018), tốc độ học tăng từ mức thấp lên mức cao trong nửa đầu quá trình huấn luyện rồi giảm xuống mức rất thấp trong nửa sau. Điều này cho mạng cơ hội đi qua một giai đoạn có bước lớn.
Bước lớn có thể tạo hiệu ứng chính quy hóa và khám phá rộng hơn. Đoạn giảm tinh chỉnh mô hình ở vùng tốt đã tìm được.

| Giai đoạn | Thay đổi tốc độ học |
| --- | --- |
| Từ 0 đến $T/2$ | Tăng từ `lr_max/25` lên `lr_max` |
| Từ $T/2 $ đến $ T$ | Giảm từ `lr_max` xuống `lr_max/10000` |

1cycle có thể hội tụ nhanh trong một số thiết lập. Cần biết trước tổng số bước để đặt các đoạn lịch đúng chỗ.

### Hình dạng các lịch

```mermaid
flowchart TD
    subgraph "Hằng số"
        C1["lr"] --- C2["lr"] --- C3["lr"]
    end

    subgraph "Giảm theo bậc"
        S1["0.1"] --- S2["0.1"] --- S3["0.01"] --- S4["0.001"]
    end

    subgraph "Giảm theo cosine"
        CS1["lr_max"] --> CS2["Giảm chậm ban đầu"] --> CS3["Giảm nhanh hơn ở giữa"] --> CS4["lr_min"]
    end

    subgraph "Warmup và cosine"
        WC1["0"] --> WC2["lr_max"] --> WC3["Giảm theo cosine"] --> WC4["lr_min"]
    end
```

### Sơ đồ chọn lịch

```mermaid
flowchart TD
    Start["Chọn lịch tốc độ học"] --> Know{"Biết trước số bước huấn luyện?"}

    Know -->|"Có"| Budget{"Ngân sách tính toán"}
    Know -->|"Không"| Constant["Giữ tốc độ ổn định rồi giảm thủ công"]

    Budget -->|"Lớn, hàng ngày hoặc tuần"| WarmCos["Warmup rồi giảm cosine"]
    Budget -->|"Nhỏ, hàng giờ"| OneCycle["Thử 1cycle"]
    Budget -->|"Vừa"| Cosine["Thử giảm cosine"]
    WarmCos --> Warmup["Thử warmup 1–5% tổng số bước"]
    OneCycle --> FindLR["Dò lr_max bằng LR range test"]
    Cosine --> MinLR["Thử đặt lr_min = lr_max / 10"]
```

### Một số cấu hình huấn luyện đã công bố

```mermaid
flowchart TD
    subgraph "Ví dụ lịch đã công bố"
        L3["Llama 3 405B, đỉnh 8e-5, warmup 8.000 bước, cosine tới 8e-7"]
        G3["GPT-3 175B, đỉnh 6e-5, warmup 375 triệu token, cosine tới 10% đỉnh"]
        R50["ResNet-50, đỉnh 0.1, giảm theo bậc hệ số 0.1"]
        B["BERT 340M, đỉnh 1e-4, warmup 10.000 bước, giảm tuyến tính"]
    end
```

![Cùng trục thời gian cho thấy warmup tăng bước đầu, cosine giảm trơn và 1cycle tăng rồi giảm trong một chu kỳ.](assets/lr-schedule.png)

*Cùng trục thời gian cho thấy warmup tăng bước đầu, cosine giảm trơn và 1cycle tăng rồi giảm trong một chu kỳ.*

## Thực hành

### Bước 1. Các hàm lịch

Mỗi hàm nhận bước hiện tại rồi trả về tốc độ học.

```python
import math


def constant_schedule(step, lr=0.01, **kwargs):
    return lr


def step_decay_schedule(step, lr=0.1, step_size=100, gamma=0.1, **kwargs):
    return lr * (gamma ** (step // step_size))


def cosine_schedule(step, lr=0.01, total_steps=1000, lr_min=1e-5, **kwargs):
    if step >= total_steps:
        return lr_min
    return lr_min + 0.5 * (lr - lr_min) * (1 + math.cos(math.pi * step / total_steps))


def warmup_cosine_schedule(step, lr=0.01, total_steps=1000, warmup_steps=100, lr_min=1e-5, **kwargs):
    if total_steps <= warmup_steps:
        return lr * (step / max(warmup_steps, 1))
    if step < warmup_steps:
        return lr * step / warmup_steps
    progress = (step - warmup_steps) / (total_steps - warmup_steps)
    return lr_min + 0.5 * (lr - lr_min) * (1 + math.cos(math.pi * progress))


def one_cycle_schedule(step, lr=0.01, total_steps=1000, **kwargs):
    mid = max(total_steps // 2, 1)
    if step < mid:
        return (lr / 25) + (lr - lr / 25) * step / mid
    else:
        progress = (step - mid) / max(total_steps - mid, 1)
        return lr * (1 - progress) + (lr / 10000) * progress
```

### Bước 2. Trực quan hóa các lịch

In biểu đồ ký tự cho tốc độ học theo thời gian.

```python
def visualize_schedule(name, schedule_fn, total_steps=500, **kwargs):
    steps = list(range(0, total_steps, total_steps // 20))
    if total_steps - 1 not in steps:
        steps.append(total_steps - 1)

    lrs = [schedule_fn(s, total_steps=total_steps, **kwargs) for s in steps]
    max_lr = max(lrs) if max(lrs) > 0 else 1.0

    print(f"\n{name}:")
    for s, lr_val in zip(steps, lrs):
        bar_len = int(lr_val / max_lr * 40)
        bar = "#" * bar_len
        print(f"  Step {s:4d}: lr={lr_val:.6f} {bar}")
```

### Bước 3. Mạng dùng trong thí nghiệm

Dùng mạng hai tầng trên dữ liệu hình tròn như các bài trước, chỉ thay lịch.

```python
import random


def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))


def relu(x):
    return max(0.0, x)


def relu_deriv(x):
    return 1.0 if x > 0 else 0.0


def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


def train_with_schedule(schedule_fn, schedule_name, data, epochs=300, base_lr=0.05, **kwargs):
    random.seed(0)
    hidden_size = 8
    total_steps = epochs * len(data)

    std = math.sqrt(2.0 / 2)
    w1 = [[random.gauss(0, std) for _ in range(2)] for _ in range(hidden_size)]
    b1 = [0.0] * hidden_size
    w2 = [random.gauss(0, std) for _ in range(hidden_size)]
    b2 = 0.0

    step = 0
    epoch_losses = []

    for epoch in range(epochs):
        total_loss = 0
        correct = 0

        for x, target in data:
            lr = schedule_fn(step, lr=base_lr, total_steps=total_steps, **kwargs)

            z1 = []
            h = []
            for i in range(hidden_size):
                z = w1[i][0] * x[0] + w1[i][1] * x[1] + b1[i]
                z1.append(z)
                h.append(relu(z))

            z2 = sum(w2[i] * h[i] for i in range(hidden_size)) + b2
            out = sigmoid(z2)

            error = out - target
            d_out = error * out * (1 - out)

            for i in range(hidden_size):
                d_h = d_out * w2[i] * relu_deriv(z1[i])
                w2[i] -= lr * d_out * h[i]
                for j in range(2):
                    w1[i][j] -= lr * d_h * x[j]
                b1[i] -= lr * d_h
            b2 -= lr * d_out

            total_loss += (out - target) ** 2
            if (out >= 0.5) == (target >= 0.5):
                correct += 1
            step += 1

        avg_loss = total_loss / len(data)
        accuracy = correct / len(data) * 100
        epoch_losses.append(avg_loss)

    return epoch_losses
```

### Bước 4. So tất cả lịch

Giữ kiến trúc, huấn luyện theo từng lịch rồi so loss cuối và đường hội tụ.

```python
def compare_schedules(data):
    configs = [
        ("Constant", constant_schedule, {}),
        ("Step Decay", step_decay_schedule, {"step_size": 15000, "gamma": 0.1}),
        ("Cosine", cosine_schedule, {"lr_min": 1e-5}),
        ("Warmup+Cosine", warmup_cosine_schedule, {"warmup_steps": 3000, "lr_min": 1e-5}),
        ("1cycle", one_cycle_schedule, {}),
    ]

    print(f"\n{'Schedule':<20} {'Start Loss':>12} {'Mid Loss':>12} {'End Loss':>12} {'Best Loss':>12}")
    print("-" * 70)

    for name, schedule_fn, extra_kwargs in configs:
        losses = train_with_schedule(schedule_fn, name, data, epochs=300, base_lr=0.05, **extra_kwargs)
        mid_idx = len(losses) // 2
        best = min(losses)
        print(f"{name:<20} {losses[0]:>12.6f} {losses[mid_idx]:>12.6f} {losses[-1]:>12.6f} {best:>12.6f}")
```

### Bước 5. Thử tốc độ học quá cao và quá thấp

Minh họa cấu hình quá lớn bị phân kỳ, quá nhỏ tiến chậm và một mức vừa phải.

```python
def lr_sensitivity(data):
    learning_rates = [1.0, 0.1, 0.01, 0.001, 0.0001]

    print("\nLR Sensitivity (constant schedule, 100 epochs):")
    print(f"  {'LR':>10} {'Start Loss':>12} {'End Loss':>12} {'Status':>15}")
    print("  " + "-" * 52)

    for lr in learning_rates:
        losses = train_with_schedule(constant_schedule, f"lr={lr}", data, epochs=100, base_lr=lr)
        start = losses[0]
        end = losses[-1]

        if end > start or math.isnan(end) or end > 1.0:
            status = "DIVERGED"
        elif end > start * 0.9:
            status = "BARELY MOVED"
        elif end < 0.15:
            status = "CONVERGED"
        else:
            status = "LEARNING"

        end_str = f"{end:.6f}" if not math.isnan(end) else "NaN"
        print(f"  {lr:>10.4f} {start:>12.6f} {end_str:>12} {status:>15}")
```

## Áp dụng

PyTorch cung cấp các lịch trong `torch.optim.lr_scheduler`.

```python
import torch
import torch.optim as optim
from torch.optim.lr_scheduler import CosineAnnealingLR, OneCycleLR, StepLR

model = nn.Sequential(nn.Linear(10, 64), nn.ReLU(), nn.Linear(64, 1))
optimizer = optim.Adam(model.parameters(), lr=3e-4)

scheduler = CosineAnnealingLR(optimizer, T_max=1000, eta_min=1e-5)

for step in range(1000):
    loss = train_step(model, optimizer)
    scheduler.step()
```

Với warmup và cosine, có thể dùng lịch lambda hoặc `get_cosine_schedule_with_warmup` của Hugging Face.

```python
from transformers import get_cosine_schedule_with_warmup

scheduler = get_cosine_schedule_with_warmup(
    optimizer,
    num_warmup_steps=2000,
    num_training_steps=100000,
)
```

Khi tinh chỉnh transformer, một mốc thử là warmup 3–5% tổng số bước rồi giảm cosine. Đánh giá ổn định trên dữ liệu và ngân sách của lần chạy.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-lr-schedule-advisor.md` hỗ trợ chọn lịch và siêu tham số.

## Bài tập

1. Viết lịch giảm mũ $\text{lr}(t)=\text{lr}_0\gamma^t $ với $\gamma=0.999$. So với cosine trên dữ liệu hình tròn.

2. Viết phép thử khoảng tốc độ học của Leslie Smith. Trong vài trăm bước, tăng theo hàm mũ từ $10^{-7}$ tới 1. Vẽ loss theo tốc độ học để tìm giới hạn hợp lý trước khi loss tăng.
3. Giữ lịch warmup và cosine rồi đổi độ dài warmup thành 0%, 1%, 5%, 10%, 20% tổng bước. Tìm vùng huấn luyện ổn định nhất.

4. Viết cosine có khởi động lại (SGDR). Cứ sau $T$ bước đặt lại mức tối đa rồi giảm tiếp. So với cosine không khởi động lại trên lần học dài.
5. Xây bộ giám sát loss tự chuyển warmup sang cosine khi loss ổn định, và hạ tốc độ học nếu loss chững quá lâu.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Tốc độ học | Độ dài bước | Hệ số điều khiển độ lớn cập nhật tham số. |
| Lịch | Đổi tốc độ học theo bước | Ánh xạ bước hoặc epoch sang tốc độ học. |
| Warmup | Bắt đầu với bước nhỏ | Tăng dần từ gần 0 tới mức mục tiêu để giảm mất ổn định ban đầu. |
| Giảm cosine | Giảm trơn | Đi từ tốc độ học tối đa tới mức sàn theo cosine. |
| Giảm theo bậc | Giảm tại mốc | Nhân hệ số như 0.1 mỗi số epoch đã định. |
| 1cycle | Tăng rồi giảm | Một chu kỳ tốc độ học để đi nhanh rồi tinh chỉnh. |
| Thử khoảng tốc độ học | Dò điểm quá cao | Chạy ngắn với bước tăng dần và theo dõi nơi loss bắt đầu tăng. |
| Cosine có khởi động lại | Đưa về đỉnh rồi lặp | SGDR đặt lại tốc độ học định kỳ. |
| Eta min | Mức sàn | Tốc độ học thấp nhất mà lịch giảm tới. |
| Tốc độ học đỉnh | Mức lớn nhất | Giá trị cao nhất, thường đạt sau warmup. |

## Đọc thêm
- Loshchilov & Hutter, "SGDR: Stochastic Gradient Descent with Warm Restarts" (2017) · Bài báo SGDR giới thiệu cosine có khởi động lại.
- Smith, "Super-Convergence: Very Fast Training of Neural Networks Using Large Learning Rates" (2018) · Bài báo Super-Convergence trình bày 1cycle và huấn luyện với tốc độ học lớn.
- Touvron et al., "Llama 2: Open Foundation and Fine-Tuned Chat Models" (2023) · Báo cáo Llama 2 mô tả kiểu lịch warmup và cosine trong tiền huấn luyện.
- Goyal et al., "Accurate, Large Minibatch SGD: Training ImageNet in 1 Hour" (2017) · Bài báo về quy tắc tăng tốc độ học theo cỡ batch và warmup cho huấn luyện batch lớn.

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/weight-initialization) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/mini-framework)
