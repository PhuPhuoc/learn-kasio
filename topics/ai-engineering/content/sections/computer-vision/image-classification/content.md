---
schema: 1
id: image-classification
legacyId: phase-04-computer-vision/04-image-classification
title: Phân loại ảnh
order: 4
numLabel: "04"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 02, bài 09, Phase 03, bài 10 và Phase 04, bài 03
summary: Bộ phân loại ánh xạ pixel thành một phân phối xác suất trên các lớp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/04-image-classification/docs/en.md
---

## Mục tiêu học tập

- Dựng pipeline phân loại CIFAR-10 từ dữ liệu, tăng cường, mô hình đến huấn luyện và đánh giá.
- Giải thích vai trò của DataLoader, loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, optimizer, scheduler và augmentation. Đoán tác động trên đường loss khi từng khâu lỗi.
- Tự viết mixup, cutout và làm trơn nhãn. Giải thích khi nào đáng dùng.
- Đọc ma trận *(chú thích: bảng số xếp theo hàng và cột)* nhầm lẫn và precision/recall từng lớp để tìm lỗi mà accuracy tổng hợp che khuất.

## Vấn đề

Phân loại là một phần của nhiều bài toán thị giác. Phát hiện phân loại vùng, phân đoạn phân loại pixel, truy hồi xếp hạng theo mức tương tự trong không gian đặc trưng. Kỹ năng dựng đúng vòng lặp dữ liệu, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* augmentation, loss và đánh giá có thể chuyển sang các bài này.

Lỗi hay nằm ở pipeline: chuẩn hóa sai, quên xáo tập học, tăng cường làm đổi nhãn, rò dữ liệu sang tập xác thực hoặc tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* phân kỳ sau epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* 30. Một CNN lẽ ra đạt 93% trên CIFAR-10 có thể còn 70–75% dù loss trông có vẻ hợp lý. Ta tự ghép pipeline để thấy từng phần, bắt đầu với dữ liệu tự sinh trước khi dùng `torchvision.datasets`.

## Khái niệm

### Pipeline phân loại

```mermaid
flowchart TD
    A["Ảnh và nhãn"] --> B["Tăng cường ảnh"]
    B --> C["Chuẩn hóa theo mean và std"]
    C --> D["DataLoader gom batch, xáo mẫu"]
    D --> E["CNN"]
    E --> F["Logits (N, C)"]
    F --> G["Cross-entropy khi học"]
    F --> H["Argmax khi đánh giá"]
    G --> I["Backward"]
    I --> J["Optimizer cập nhật"]
    J --> K["Scheduler đổi tốc độ học"]
    K --> E
```

Đưa logits *(chú thích: vector điểm số thô trước khi qua softmax)* thô vào cross-entropy. Tính softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* trước loss làm thay đổi gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Tăng cường thường chỉ đổi pixel, còn mixup trộn cả nhãn. Gọi `optimizer.zero_grad()` mỗi bước để gradient cũ khỏi tích lũy và tạo hiện tượng giống tốc độ học bất ổn.

### Cross-entropy, logits và softmax

Mỗi ảnh có $C$ logits. Softmax ánh xạ chúng thành phân phối xác suất.

$$
\mathop{\mathrm{softmax}}(z)_i = \frac{\exp(z_i)}{\sum_j \exp(z_j)}
$$

Cross-entropy là âm log xác suất của lớp đúng.

$$
\begin{aligned}
\mathrm{CE}(z, y) &= -\log\left( \mathop{\mathrm{softmax}}(z)_y \right) \\
&= -z_y + \log\left( \sum_j \exp(z_j) \right)
\end{aligned}
$$

Vế log-sum-exp cho cách tính ổn định khi triển khai phù hợp. `nn.CrossEntropyLoss` kết hợp log-softmax và NLL, nhận trực tiếp logits. Đưa softmax vào trước làm loss tác động lên một lần softmax nữa.

### Vì sao tăng cường hiệu quả?

Chia sẻ trọng số cho CNN tính tương biến dịch chuyển. Bất biến với cắt ảnh, lật, đổi màu hoặc che khuất cần được học. Các biến đổi ngẫu nhiên cho mạng thấy những ảnh khác nhau vẫn mang cùng nhãn.

Ví dụ nhãn “chó” giữ nguyên khi chó quay bên trái rồi được lật sang phải, nghiêng 15°, xuất hiện dưới ánh sáng ấm hơn hoặc bị che một mảng bằng RandomErasing. Với chữ số, một góc xoay quá lớn có thể khiến 6 giống 9, nên chọn biên độ và phép biến đổi giữ nhãn.

### Mixup và CutMix

Cả hai trộn ảnh lẫn nhãn, thay vì giữ nguyên nhãn one-hot của một ảnh.

```text
Mixup:
  lambda ~ Beta(a, a)
  x = lambda * x_i + (1 - lambda) * x_j
  y = lambda * y_i + (1 - lambda) * y_j
```

CutMix dán một hình chữ nhật ngẫu nhiên từ $x_j $ lên $ x_i$ rồi trộn hai nhãn theo diện tích đóng góp. Mô hình học nội suy giữa lớp, ít ghi nhớ đích one-hot quá sắc. Training loss có thể tăng trong khi accuracy kiểm thử cải thiện.

### Làm trơn nhãn

Thay đích `[0,0,1,0,0]` bằng `[eps/C,eps/C,1-eps+eps/C,eps/C,eps/C]`, chẳng hạn `eps=0.1`. Trộn one-hot với phân phối đều giữ tổng bằng 1, giảm logits quá tự tin và cải thiện hiệu chỉnh. Có thể dùng `nn.CrossEntropyLoss(label_smoothing=0.1)` từ PyTorch 1.10.

### Đánh giá ngoài accuracy

Với hai lớp theo tỉ lệ 90/10, luôn đoán lớp đa số đã đạt 90%. Các phép đo chi tiết hơn gồm:

- **Accuracy từng lớp** giúp phát hiện lớp bị bỏ sót.
- **Ma trận nhầm lẫn** $C\times C $, ô $(i,j)$ đếm lớp thật $ i $ bị dự đoán thành $ j$. Đường chéo ghi dự đoán đúng, các ô ngoài chéo chỉ nhóm nhầm.
- **Top-1 / top-5** kiểm tra lớp đúng có trong một hay năm dự đoán cao nhất. Top-5 hữu ích với lớp gần nhau như Norwich terrier và Norfolk terrier.
- **Hiệu chỉnh (ECE)** đo độ lệch giữa độ tin cậy và tần suất đúng. Với dự đoán có tin cậy 0,8, tần suất đúng lý tưởng là 80%. Có thể thử temperature scaling hoặc làm trơn nhãn khi mô hình quá tự tin.

![Ô giữa là kích hoạt đang xét. Vùng có viền biểu thị những pixel đầu vào có thể ảnh hưởng kích hoạt.](assets/receptive-field.png)

*Ô giữa là kích hoạt đang xét. Vùng có viền biểu thị những pixel đầu vào có thể ảnh hưởng kích hoạt.*

## Thực hành

### Bước 1. Tạo dữ liệu tổng hợp có thể lặp lại

Dùng ảnh RGB 32 × 32 tương tự CIFAR để chạy nhanh và có thể tái lập. Giữ pipeline khi chuyển sang CIFAR-10 thật.

```python
import numpy as np
import torch
from torch.utils.data import Dataset


def synthetic_cifar(num_per_class=1000, num_classes=10, seed=0):
    rng = np.random.default_rng(seed)
    X = []
    Y = []
    for c in range(num_classes):
        centre = rng.uniform(0, 1, (3,))
        freq = 2 + c
        for _ in range(num_per_class):
            yy, xx = np.meshgrid(np.linspace(0, 1, 32), np.linspace(0, 1, 32), indexing="ij")
            r = np.sin(xx * freq) * 0.5 + centre[0]
            g = np.cos(yy * freq) * 0.5 + centre[1]
            b = (xx + yy) * 0.5 * centre[2]
            img = np.stack([r, g, b], axis=-1)
            img += rng.normal(0, 0.08, img.shape)
            img = np.clip(img, 0, 1)
            X.append(img.astype(np.float32))
            Y.append(c)
    X = np.stack(X)
    Y = np.array(Y)
    idx = rng.permutation(len(X))
    return X[idx], Y[idx]


class ArrayDataset(Dataset):
    def __init__(self, X, Y, transform=None):
        self.X = X
        self.Y = Y
        self.transform = transform

    def __len__(self):
        return len(self.X)

    def __getitem__(self, i):
        img = self.X[i]
        if self.transform is not None:
            img = self.transform(img)
        img = torch.from_numpy(img).permute(2, 0, 1)
        return img, int(self.Y[i])
```

Mỗi lớp có bảng màu, mẫu tần số riêng và nhiễu Gaussian. Mười lớp, mỗi lớp một nghìn ảnh, được xáo thứ tự. Mô hình cần học tín hiệu thay vì ghi nhớ pixel.

### Bước 2. Chuẩn hóa và tăng cường

Viết hai phép biến đổi cơ bản của pipeline.

```python
def standardize(mean, std):
    mean = np.array(mean, dtype=np.float32)
    std = np.array(std, dtype=np.float32)
    def _fn(img):
        return (img - mean) / std
    return _fn


def random_hflip(p=0.5):
    def _fn(img):
        if np.random.random() < p:
            return img[:, ::-1, :].copy()
        return img
    return _fn


def random_crop(pad=4):
    def _fn(img):
        h, w = img.shape[:2]
        padded = np.pad(img, ((pad, pad), (pad, pad), (0, 0)), mode="reflect")
        y = np.random.randint(0, 2 * pad)
        x = np.random.randint(0, 2 * pad)
        return padded[y:y + h, x:x + w, :]
    return _fn


def compose(*fns):
    def _fn(img):
        for fn in fns:
            img = fn(img)
        return img
    return _fn
```

Đệm phản chiếu trước cắt để tránh viền đen nhân tạo mà mô hình có thể học theo.

### Bước 3. Mixup theo batch

Tính mẫu trộn ở cạnh lượt forward, thay vì trong dataset.

```python
def mixup_batch(x, y, num_classes, alpha=0.2):
    if alpha <= 0:
        return x, torch.nn.functional.one_hot(y, num_classes).float()
    lam = float(np.random.beta(alpha, alpha))
    idx = torch.randperm(x.size(0), device=x.device)
    x_mixed = lam * x + (1 - lam) * x[idx]
    y_onehot = torch.nn.functional.one_hot(y, num_classes).float()
    y_mixed = lam * y_onehot + (1 - lam) * y_onehot[idx]
    return x_mixed, y_mixed


def soft_cross_entropy(logits, soft_targets):
    log_probs = torch.log_softmax(logits, dim=-1)
    return -(soft_targets * log_probs).sum(dim=-1).mean()
```

`soft_cross_entropy` lấy phân phối đích mềm. Với đích one-hot, nó trở lại cross-entropy thông thường.

### Bước 4. Vòng lặp huấn luyện

Mỗi batch tính gradient một lần, scheduler bước mỗi epoch.

```python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torch.optim import SGD
from torch.optim.lr_scheduler import CosineAnnealingLR

def train_one_epoch(model, loader, optimizer, device, num_classes, use_mixup=True):
    model.train()
    total, correct, loss_sum = 0, 0, 0.0
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        if use_mixup:
            x_m, y_soft = mixup_batch(x, y, num_classes)
            logits = model(x_m)
            loss = soft_cross_entropy(logits, y_soft)
        else:
            logits = model(x)
            loss = nn.functional.cross_entropy(logits, y, label_smoothing=0.1)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        # Training accuracy vs the un-mixed labels `y` is only an approximation
        # when mixup is on (the model saw soft targets, not y). Treat it as a
        # rough progress signal; rely on val accuracy for real performance.
        with torch.no_grad():
            pred = logits.argmax(dim=-1)
            correct += (pred == y).sum().item()
    return loss_sum / total, correct / total


@torch.no_grad()
def evaluate(model, loader, device, num_classes):
    model.eval()
    total, correct = 0, 0
    loss_sum = 0.0
    cm = torch.zeros(num_classes, num_classes, dtype=torch.long)
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        logits = model(x)
        loss = nn.functional.cross_entropy(logits, y)
        pred = logits.argmax(dim=-1)
        for t, p in zip(y.cpu(), pred.cpu()):
            cm[t, p] += 1
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        correct += (pred == y).sum().item()
    return loss_sum / total, correct / total, cm
```

1. Đặt `model.train()` khi học và `model.eval()` khi đánh giá để chuyển hành vi dropout và BatchNorm.
2. Gọi `.zero_grad()` trước `.backward()`.
3. Dùng `.item()` khi cộng chỉ số để khỏi giữ đồ thị tính toán.
4. Dùng `@torch.no_grad()` khi đánh giá để giảm bộ nhớ và thời gian.
5. Tính argmax từ logits. Softmax giữ thứ hạng nên không cần tính thêm.

### Bước 5. Ghép mọi thành phần

Dùng `TinyResNet` của bài trước, huấn luyện vài epoch và đánh giá.

```python
from main import synthetic_cifar, ArrayDataset
from main import standardize, random_hflip, random_crop, compose
from main import mixup_batch, soft_cross_entropy
from main import train_one_epoch, evaluate
# TinyResNet comes from the previous lesson (03-cnns-lenet-to-resnet).
# Adjust the import path to wherever you stored the previous lesson's code.
from cnns_lenet_to_resnet import TinyResNet  # example placeholder

X, Y = synthetic_cifar(num_per_class=500)
split = int(0.9 * len(X))
X_train, Y_train = X[:split], Y[:split]
X_val, Y_val = X[split:], Y[split:]

mean = [0.5, 0.5, 0.5]
std = [0.25, 0.25, 0.25]
train_tf = compose(random_hflip(), random_crop(pad=4), standardize(mean, std))
eval_tf = standardize(mean, std)

train_ds = ArrayDataset(X_train, Y_train, transform=train_tf)
val_ds = ArrayDataset(X_val, Y_val, transform=eval_tf)

train_loader = DataLoader(train_ds, batch_size=128, shuffle=True, num_workers=0)
val_loader = DataLoader(val_ds, batch_size=256, shuffle=False, num_workers=0)

device = "cuda" if torch.cuda.is_available() else "cpu"
model = TinyResNet(num_classes=10).to(device)
optimizer = SGD(model.parameters(), lr=0.1, momentum=0.9, weight_decay=5e-4, nesterov=True)
scheduler = CosineAnnealingLR(optimizer, T_max=10)

for epoch in range(10):
    tr_loss, tr_acc = train_one_epoch(model, train_loader, optimizer, device, 10, use_mixup=True)
    va_loss, va_acc, _ = evaluate(model, val_loader, device, 10)
    scheduler.step()
    print(f"epoch {epoch:2d}  lr {scheduler.get_last_lr()[0]:.4f}  "
          f"train {tr_loss:.3f}/{tr_acc:.3f}  val {va_loss:.3f}/{va_acc:.3f}")
```

Dữ liệu tổng hợp được thiết kế để mạng có thể đạt accuracy xác thực gần hoàn hảo trong khoảng năm epoch. Đây là phép kiểm tra pipeline học được mẫu đã cài. Bài gốc nêu mốc khoảng 90% khi chuyển cùng vòng lặp sang CIFAR-10 thật.

### Bước 6. Đọc ma trận nhầm lẫn

Quan sát các loại lỗi ngoài accuracy tổng hợp.

```python
def print_confusion(cm, labels=None):
    c = cm.shape[0]
    labels = labels or [str(i) for i in range(c)]
    print(f"{'':>6}" + "".join(f"{l:>5}" for l in labels))
    for i in range(c):
        row = cm[i].tolist()
        print(f"{labels[i]:>6}" + "".join(f"{v:>5}" for v in row))
    print()
    tp = cm.diag().float()
    fp = cm.sum(dim=0).float() - tp
    fn = cm.sum(dim=1).float() - tp
    prec = tp / (tp + fp).clamp_min(1)
    rec = tp / (tp + fn).clamp_min(1)
    f1 = 2 * prec * rec / (prec + rec).clamp_min(1e-9)
    for i in range(c):
        print(f"{labels[i]:>6}  prec {prec[i]:.3f}  rec {rec[i]:.3f}  f1 {f1[i]:.3f}")

_, _, cm = evaluate(model, val_loader, device, 10)
print_confusion(cm)
```

Các hàng là lớp thật, các cột là dự đoán. Nhiều ô ngoài chéo giữa lớp 3 và 5 gợi ý thu thập thêm dữ liệu hoặc tăng cường riêng cho hai lớp đó.

## Áp dụng

`torchvision` cung cấp sẵn các phép biến đổi và bộ đọc CIFAR-10.

```python
from torchvision.datasets import CIFAR10
from torchvision.transforms import Compose, RandomCrop, RandomHorizontalFlip, ToTensor, Normalize

mean = (0.4914, 0.4822, 0.4465)
std = (0.2470, 0.2435, 0.2616)
train_tf = Compose([
    RandomCrop(32, padding=4, padding_mode="reflect"),
    RandomHorizontalFlip(),
    ToTensor(),
    Normalize(mean, std),
])
eval_tf = Compose([ToTensor(), Normalize(mean, std)])

train_ds = CIFAR10(root="./data", train=True,  download=True, transform=train_tf)
val_ds   = CIFAR10(root="./data", train=False, download=True, transform=eval_tf)
```

Dùng mean/std từ tập huấn luyện CIFAR-10 và đệm phản chiếu theo chính sách cắt ảnh trong ví dụ. Dùng nhầm thống kê ImageNet có thể làm giảm khoảng một điểm accuracy theo ước lượng của bài.

## Đầu ra của bài

- `outputs/prompt-classifier-pipeline-auditor.md` · Kiểm tra năm điều kiện của vòng huấn luyện và phát hiện lỗi đầu tiên.
- `outputs/skill-classification-diagnostics.md` · Tóm tắt lỗi từng lớp từ ma trận và tên lớp, rồi đề xuất thay đổi có tác động lớn nhất.

## Bài tập

1. **Dễ.** Huấn luyện cùng mô hình có và không mixup năm epoch trên dữ liệu tổng hợp. Vẽ loss huấn luyện và xác thực. Giải thích vì sao mixup có thể tăng train loss trong khi val accuracy tương đương hoặc tốt hơn.
2. **Vừa.** Viết Cutout đặt 0 một ô vuông ngẫu nhiên 8 × 8 trên từng ảnh học. So bốn cấu hình: không tăng cường, lật ngang + cắt, lật ngang + cắt + Cutout, lật ngang + cắt + mixup. Báo accuracy xác thực mỗi cấu hình.
3. **Khó.** Dựng pipeline CIFAR-100 cùng kích thước ảnh nhưng 100 lớp. Huấn luyện ResNet-34 để sai lệch không quá một điểm phần trăm so với accuracy công bố. Thử thêm ba tốc độ học và hai weight decay, ghi CSV cục bộ và lập bảng các nhầm lẫn lớn nhất từ ma trận.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Logits | Vector $C$ giá trị trước softmax, đầu vào cho cross-entropy |
| Cross-entropy | Âm log xác suất lớp đúng, gộp log-softmax và NLL |
| DataLoader | Xáo, gom batch và tùy chọn nạp bằng nhiều worker |
| Tăng cường | Biến đổi ảnh học giữ nhãn để dạy mô hình tính bất biến |
| Mixup / CutMix | Trộn đầu vào và đích để học nội suy giữa lớp |
| Làm trơn nhãn | Chia một phần xác suất cho các lớp khác, cải thiện hiệu chỉnh |
| Accuracy top-k | Đếm khi lớp thật nằm trong $k$ dự đoán đứng đầu |
| Ma trận nhầm lẫn | Bảng lớp thật theo hàng và lớp dự đoán theo cột |

## Đọc thêm

[CS231n: Training Neural Networks](https://cs231n.github.io/neural-networks-3/) · Tổng quan pipeline huấn luyện mạng.  
[Bag of Tricks for Image Classification (He et al., 2019)](https://arxiv.org/abs/1812.01187) · Các cải tiến nhỏ có thể cộng gộp hiệu quả trên ResNet.  
[mixup: Beyond Empirical Risk Minimization (Zhang et al., 2017)](https://arxiv.org/abs/1710.09412) · Lý thuyết và thí nghiệm về mixup.  
[Why temperature scaling matters (Guo et al., 2017)](https://arxiv.org/abs/1706.04599) · Hiệu chỉnh độ tin cậy bằng nhiệt độ.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/cnns-lenet-to-resnet) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/transfer-learning)
