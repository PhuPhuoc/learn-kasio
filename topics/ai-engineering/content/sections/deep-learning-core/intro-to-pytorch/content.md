---
schema: 1
id: intro-to-pytorch
legacyId: phase-03-deep-learning-core/11-intro-to-pytorch
title: Nhập môn PyTorch
order: 11
numLabel: "11"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03, bài 10 về framework tự viết.
summary: Sau khi tự dựng các khối của framework, ta chuyển sang PyTorch để dùng
  cùng ý tưởng trên công cụ thực tế.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md
---

## Mục tiêu học tập

- Dựng và huấn luyện mạng với nn.Module, nn.Sequential và autograd.
- Dùng tensor, GPU và vòng lặp zero_grad, forward, loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, backward, step.
- Đổi từng khối tự viết sang thành phần PyTorch tương đương.
- Đo và so tốc độ PyTorch với framework Python thuần trên cùng bài toán.

## Vấn đề

Framework nhỏ từ bài trước có tầng tuyến tính, ReLU, dropout, BatchNorm, Adam và DataLoader. Nó có thể huấn luyện mạng bốn tầng phân loại hình tròn.

Python thuần có thể chậm hơn rất nhiều trên cùng phép tính. Bài gốc đưa mức 500 lần làm minh họa. Cần đo riêng trên phần cứng và bài toán của bạn.
Framework tự viết lặp từng mẫu bằng Python. PyTorch gọi kernel tối ưu trên CPU hoặc GPU. Bài gốc lấy việc huấn luyện ResNet-50 khoảng 25.6 triệu tham số trên ImageNet khoảng 1.28 triệu ảnh để hình dung sự chênh lệch; thời gian phụ thuộc thiết lập chạy.
Bản nhỏ cũng thiếu GPU, lưu trạng thái, vi phân tự động, phân tán, chính xác hỗn hợp và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* quan sát gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Bạn phải tự viết backward cho từng module.
PyTorch bổ sung những khả năng đó quanh giao diện Module, forward, parameters, backward và optimizer.step mà bạn đã xây.

## Khái niệm

### Eager execution giúp phát triển mô hình

Trong TensorFlow năm 2015, người dùng dựng đồ thị tính toán tĩnh rồi biên dịch trước khi đưa dữ liệu qua. Khi gỡ lỗi, họ thường phải xem hình biểu diễn đồ thị. Khi đổi kiến trúc, họ phải dựng lại đồ thị.
Khi ra mắt vào năm 2017, PyTorch chọn eager execution. Khi viết `y = model(x)`, Python thực thi phép tính ngay. `print()`, `pdb` và `if/else` trong forward vì thế dễ dùng để gỡ lỗi.
PyTorch dần phổ biến trong nghiên cứu và thực tế. Bài gốc minh họa xu hướng bằng tỷ lệ 7% vào năm 2017 và hơn 75% vào năm 2022 trong các bài báo máy học, đồng thời nêu Meta, Google DeepMind, OpenAI, Anthropic và Hugging Face là những nơi ứng dụng PyTorch. TensorFlow 2.x cũng đưa vào eager execution.

Hiệu quả khi gỡ lỗi, đọc code và lặp thí nghiệm tích lũy theo thời gian. Ví dụ trong bài, một framework chạy chậm hơn 10% nhưng rút ngắn một nửa thời gian gỡ lỗi có thể giúp nhóm phát triển nhanh hơn.

### Tensor

Tensor là mảng nhiều chiều có ba thuộc tính quan trọng: shape, dtype và device.

```python
import torch

x = torch.zeros(3, 4)           # shape: (3, 4), dtype: float32, device: cpu
x = torch.randn(2, 3, 224, 224) # batch of 2 RGB images, 224x224
x = torch.tensor([1, 2, 3])     # from a Python list
```

**Shape** mô tả kích thước theo trục. Vô hướng là (), vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* là (n,), ma trận *(chú thích: bảng số xếp theo hàng và cột)* là (m,n), và batch *(chú thích: nhóm mẫu xử lý cùng lúc)* ảnh có dạng (batch, channels, height, width).
**Dtype** tác động đến độ chính xác và bộ nhớ.

| Dtype | Bit | Phạm vi hoặc độ chính xác | Ví dụ sử dụng |
|-------|------|-------|----------|
| float32 | 32 | Khoảng 7 chữ số có nghĩa | Huấn luyện thông thường |
| float16 | 16 | Khoảng 3 chữ số có nghĩa | Chính xác hỗn hợp |
| bfloat16 | 16 | Miền số mũ gần float32, ít bit chính xác hơn | Huấn luyện LLM |
| int8 | 8 | −128 đến 127 | Suy luận lượng tử hóa |

**Device** cho biết tensor ở CPU, CUDA, MPS hoặc thiết bị tương ứng.

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
x = torch.randn(3, 4, device=device)
x = x.to("cuda")
x = x.cpu()
```

Tensor tham gia cùng phép tính thường phải trên cùng thiết bị. Khi gặp `Expected all tensors to be on the same device`, kiểm tra cả mô hình, tensor đầu vào và tensor phụ do forward tạo.

`reshape` có thể trả một view chỉ đổi metadata, hoặc phải sao chép nếu bố trí bộ nhớ không cho phép view. [Tài liệu reshape](https://docs.pytorch.org/docs/stable/generated/torch.reshape.html)

```python
x = torch.randn(2, 3, 4)
x.view(2, 12)      # reshape to (2, 12) -- must be contiguous
x.reshape(6, 4)    # reshape to (6, 4) -- works always
x.permute(2, 0, 1) # reorder dimensions
x.unsqueeze(0)     # add dimension: (1, 2, 3, 4)
x.squeeze()        # remove size-1 dimensions
```

### Autograd

Bản tự viết cần backward ở mỗi module. PyTorch ghi các phép toán vào đồ thị tính toán có hướng không chu trình và lấy gradient tự động bằng cách lần ngược đồ thị.

```mermaid
flowchart TD
    x["x, tensor lá"] --> mul["×"]
    w["w, tensor lá theo dõi gradient"] --> mul
    mul --> add["+"]
    b["b, tensor lá theo dõi gradient"] --> add
    add --> loss["Mất mát"]
    loss --> |".backward()"| add
    add --> |"gradient"| b
    add --> |"gradient"| mul
    mul --> |"gradient"| w
```

Có thể hình dung mỗi phép toán được ghi ở lượt xuôi vào một băng thao tác. Gọi `.backward()` truyền gradient ngược qua các thao tác đã ghi.

```python
x = torch.randn(3, requires_grad=True)
y = x ** 2 + 3 * x
z = y.sum()
z.backward()
print(x.grad)  # dz/dx = 2x + 3
```

Ba quy tắc thực hành của autograd.

1. Mặc định tensor lá có `requires_grad=True` mới tích lũy kết quả vào `.grad`. Tensor trung gian có thể giữ gradient nếu yêu cầu rõ.
2. Gradient cộng dồn mặc định. Gọi `optimizer.zero_grad()` trước lượt ngược mới nếu không chủ ý tích lũy.
3. `torch.no_grad()` tắt ghi gradient cho phần chạy bên trong và thường dùng khi đánh giá.

### nn.Module

`nn.Module` là lớp cơ sở cho các thành phần mô hình. So với bài 10, nó thêm đăng ký tham số, tìm module con đệ quy, chuyển thiết bị và lưu state dict.

```python
import torch.nn as nn

class MLP(nn.Module):
    def __init__(self, input_dim, hidden_dim, output_dim):
        super().__init__()
        self.layer1 = nn.Linear(input_dim, hidden_dim)
        self.relu = nn.ReLU()
        self.layer2 = nn.Linear(hidden_dim, output_dim)

    def forward(self, x):
        x = self.layer1(x)
        x = self.relu(x)
        x = self.layer2(x)
        return x
```

Gán `nn.Module` hoặc `nn.Parameter` vào thuộc tính trong `__init__` sẽ đăng ký chúng. `model.parameters()` lấy đệ quy các tham số đã đăng ký.

Các khối cơ bản thường gặp.

| Module | Phép tính | Số tham số mặc định |
|--------|-------------|------------|
| nn.Linear(in, out) | $Wx+b$ | in × out + out |
| nn.Conv2d(in_ch, out_ch, k) | Tích chập 2D với groups=1 | in_ch × out_ch × k × k + out_ch |
| nn.BatchNorm1d(features) | Chuẩn hóa theo batch | 2 × features |
| nn.Dropout(p) | Tắt ngẫu nhiên | 0 |
| nn.ReLU() | $\max(0,x)$ | 0 |
| nn.GELU() | Kích hoạt Gaussian | 0 |
| nn.Embedding(vocab, dim) | Bảng tra vector | vocab × dim |
| nn.LayerNorm(dim) | Chuẩn hóa trong mẫu | 2 × dim |

### Hàm mất mát và bộ tối ưu

PyTorch cung cấp bản dùng trong ứng dụng của nhiều khối ta vừa tự viết.

**Hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* trong `torch.nn`**

| Loss | Bài toán | Đầu vào |
|------|------|-------|
| nn.MSELoss() | Hồi quy | Dự đoán và đích có kích thước tương thích |
| nn.CrossEntropyLoss() | Phân loại nhiều lớp | Logits thô |
| nn.BCEWithLogitsLoss() | Phân loại nhị phân | Logits thô |
| nn.L1Loss() | Hồi quy với lỗi tuyệt đối | Dự đoán và đích có kích thước tương thích |
| nn.CTCLoss() | Căn chỉnh chuỗi | Log xác suất |

`CrossEntropyLoss` kết hợp `LogSoftmax` và `NLLLoss`. Truyền logits trực tiếp. Nếu áp softmax trước, loss sẽ xử lý xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* như thể là điểm thô.

**Bộ tối ưu trong `torch.optim`**

| Bộ tối ưu | Tình huống thường dùng | LR minh họa |
|-----------|-------------|-----------|
| SGD có momentum | CNN hoặc quy trình đã chỉnh tốt | 0.01–0.1 |
| Adam | Mốc thử ban đầu | $10^{-3}$ |
| AdamW | Transformer hoặc tinh chỉnh | $10^{-4}$–$ 10^{-3}$ |
| LBFGS | Bài nhỏ, phương pháp gần bậc hai | 1.0 |

### Vòng lặp huấn luyện

Các vòng lặp cơ bản tái dùng quy trình năm thao tác đã xây ở bài 10.

```mermaid
sequenceDiagram
    participant D as DataLoader
    participant M as Mô hình
    participant L as Hàm mất mát
    participant O as Bộ tối ưu
    loop Mỗi batch trong một epoch
        D->>M: Lấy batch đầu vào và nhãn
        O->>O: Đặt gradient về 0
        M->>M: predictions = model(batch)
        M->>L: Gửi dự đoán
        L->>L: loss = criterion(predictions, targets)
        L->>M: loss.backward()
        M->>O: Tham số và gradient
        O->>M: optimizer.step()
    end
```

Mẫu thao tác nằm bên dưới.

```python
for epoch in range(num_epochs):
    model.train()
    for inputs, targets in train_loader:
        inputs, targets = inputs.to(device), targets.to(device)
        optimizer.zero_grad()
        outputs = model(inputs)
        loss = criterion(outputs, targets)
        loss.backward()
        optimizer.step()
```

Mỗi mini-batch xóa gradient cũ, chạy mô hình, tính loss, lan truyền ngược rồi cập nhật. Mô hình lớn có thêm xử lý phân tán hoặc bộ nhớ nhưng giữ cùng lõi tính toán này.

### Dataset và DataLoader

Với Dataset truy cập theo chỉ số, triển khai `__len__` và `__getitem__`. DataLoader thêm batching, xáo trộn và tùy chọn nạp dữ liệu bằng nhiều tiến trình.

```python
from torch.utils.data import Dataset, DataLoader

class MNISTDataset(Dataset):
    def __init__(self, images, labels):
        self.images = images
        self.labels = labels

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        return self.images[idx], self.labels[idx]

loader = DataLoader(dataset, batch_size=64, shuffle=True, num_workers=4)
```

`num_workers=4` cho phép bốn tiến trình nạp dữ liệu trước khi GPU cần batch. Mức cải thiện tùy điểm nghẽn dữ liệu, kích thước ảnh và tốc độ ghi đọc.

### Huấn luyện trên GPU

Chuyển mô hình sang GPU như trong code.

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = model.to(device)
```

Thao tác chuyển đệ quy tham số và buffer. Khi học, chuyển mỗi batch sang cùng thiết bị.

```python
inputs, targets = inputs.to(device), targets.to(device)
```

**Chính xác hỗn hợp** cho phép chạy các phép phù hợp với float16 hoặc bfloat16 và giữ những phép nhạy cảm ở độ chính xác cao hơn. Bài có ví dụ và dùng gradient scaling cho float16. Mức tiết kiệm bộ nhớ và tăng tốc tùy GPU, mô hình và batch. [Tài liệu AMP](https://docs.pytorch.org/docs/stable/amp.html)

```python
from torch.amp import autocast, GradScaler

scaler = GradScaler()
for inputs, targets in loader:
    with autocast(device_type="cuda"):
        outputs = model(inputs)
        loss = criterion(outputs, targets)
    scaler.scale(loss).backward()
    scaler.step(optimizer)
    scaler.update()
    optimizer.zero_grad()
```

### So framework nhỏ, PyTorch và JAX

| Khía cạnh | Framework bài 10 | PyTorch | JAX |
|---------|---------------------|---------|-----|
| Vi phân | backward tự viết | Autograd theo đồ thị ghi khi chạy | Biến đổi hàm |
| Thực thi | Vòng lặp Python | Eager với kernel tối ưu, có tùy chọn biên dịch | Có thể trace và JIT |
| Tăng tốc thiết bị | CPU Python | CUDA, ROCm hoặc MPS tùy nền tảng | CPU, GPU hoặc TPU tùy nền tảng |
| MLP MNIST (mốc minh họa của bài gốc) | Khoảng 300 giây/epoch | Khoảng 0.5 giây/epoch | Khoảng 0.3 giây/epoch |
| Tổ chức module | Lớp tự viết | nn.Module | Hàm và pytree, hoặc dùng thư viện như Flax |
| Gỡ lỗi | print() | print(), pdb, breakpoint() | Cần chú ý tracing và công cụ debug của JAX |
| Hệ sinh thái | Các thành phần trong bài | Hugging Face, Lightning, timm | Flax, Optax, Orbax |
| Độ khó khi tiếp cận | Đã tự xây trong bài trước | Giao diện hướng đối tượng | Quản lý trạng thái tường minh |
| Ứng dụng | Ví dụ nhỏ để học | Nghiên cứu và hệ thống triển khai | Nghiên cứu và huấn luyện tăng tốc |

![Ví dụ một mặt nạ với p = 0.4. Khi học, ô giữ lại nhân 1/(1−p). Sau model.eval(), dropout trả nguyên đầu vào.](assets/dropout-mask.png)

*Ví dụ một mặt nạ với p = 0.4. Khi học, ô giữ lại nhân 1/(1−p). Sau model.eval(), dropout trả nguyên đầu vào.*

## Thực hành

Dựng MLP ba tầng cho MNIST bằng thành phần PyTorch cơ bản. Mã tải và phân tích các tệp dữ liệu thô để không cần `torchvision.datasets`.

### Bước 1. Nạp MNIST từ tệp

MNIST có bốn tệp gzip cho ảnh và nhãn huấn luyện, ảnh và nhãn kiểm thử. Có 60.000 ảnh học và 10.000 ảnh kiểm thử, mỗi ảnh 28×28 pixel.

```python
import torch
import torch.nn as nn
import struct
import gzip
import urllib.request
import os

def download_mnist(path="./mnist_data"):
    base_url = "https://storage.googleapis.com/cvdf-datasets/mnist/"
    files = [
        "train-images-idx3-ubyte.gz",
        "train-labels-idx1-ubyte.gz",
        "t10k-images-idx3-ubyte.gz",
        "t10k-labels-idx1-ubyte.gz",
    ]
    os.makedirs(path, exist_ok=True)
    for f in files:
        filepath = os.path.join(path, f)
        if not os.path.exists(filepath):
            urllib.request.urlretrieve(base_url + f, filepath)

def load_images(filepath):
    with gzip.open(filepath, "rb") as f:
        magic, num, rows, cols = struct.unpack(">IIII", f.read(16))
        data = f.read()
        images = torch.frombuffer(bytearray(data), dtype=torch.uint8)
        images = images.reshape(num, rows * cols).float() / 255.0
    return images

def load_labels(filepath):
    with gzip.open(filepath, "rb") as f:
        magic, num = struct.unpack(">II", f.read(8))
        data = f.read()
        labels = torch.frombuffer(bytearray(data), dtype=torch.uint8).long()
    return labels
```

### Bước 2. Định nghĩa mô hình

MLP 784 → 256 → 128 → 10 với ReLU và dropout. Ví dụ giữ kiến trúc đơn giản bằng cách không thêm BatchNorm.

```python
class MNISTModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(784, 256),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(256, 128),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(128, 10),
        )

    def forward(self, x):
        return self.net(x)
```

Tầng cuối trả 10 logits cho 10 chữ số. `CrossEntropyLoss` tự xử lý bước chuẩn hóa cần thiết.

Tổng tham số là $784\cdot256+256+256\cdot128+128+128\cdot10+10=235{,}146$. Mạng này nhỏ so với GPT-2 Small có khoảng 124 triệu tham số.

### Bước 3. Vòng lặp học

Theo mẫu forward, loss, backward và step.

```python
def train_one_epoch(model, loader, criterion, optimizer, device):
    model.train()
    total_loss = 0
    correct = 0
    total = 0
    for images, labels in loader:
        images, labels = images.to(device), labels.to(device)
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        total_loss += loss.item() * images.size(0)
        _, predicted = outputs.max(1)
        correct += predicted.eq(labels).sum().item()
        total += labels.size(0)
    return total_loss / total, correct / total


def evaluate(model, loader, criterion, device):
    model.eval()
    total_loss = 0
    correct = 0
    total = 0
    with torch.no_grad():
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            outputs = model(images)
            loss = criterion(outputs, labels)
            total_loss += loss.item() * images.size(0)
            _, predicted = outputs.max(1)
            correct += predicted.eq(labels).sum().item()
            total += labels.size(0)
    return total_loss / total, correct / total
```

Trong khi đánh giá, `torch.no_grad()` giảm bộ nhớ và không ghi đồ thị đạo hàm cho các phép tính không cần lượt ngược.

### Bước 4. Ghép và chạy toàn bộ

```python
def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    download_mnist()
    train_images = load_images("./mnist_data/train-images-idx3-ubyte.gz")
    train_labels = load_labels("./mnist_data/train-labels-idx1-ubyte.gz")
    test_images = load_images("./mnist_data/t10k-images-idx3-ubyte.gz")
    test_labels = load_labels("./mnist_data/t10k-labels-idx1-ubyte.gz")

    train_dataset = torch.utils.data.TensorDataset(train_images, train_labels)
    test_dataset = torch.utils.data.TensorDataset(test_images, test_labels)
    train_loader = torch.utils.data.DataLoader(
        train_dataset, batch_size=64, shuffle=True
    )
    test_loader = torch.utils.data.DataLoader(
        test_dataset, batch_size=256, shuffle=False
    )

    model = MNISTModel().to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)

    num_params = sum(p.numel() for p in model.parameters())
    print(f"Device: {device}")
    print(f"Parameters: {num_params:,}")
    print(f"Train samples: {len(train_dataset):,}")
    print(f"Test samples: {len(test_dataset):,}")
    print()

    for epoch in range(10):
        train_loss, train_acc = train_one_epoch(
            model, train_loader, criterion, optimizer, device
        )
        test_loss, test_acc = evaluate(
            model, test_loader, criterion, device
        )
        print(
            f"Epoch {epoch+1:2d} | "
            f"Train Loss: {train_loss:.4f} | Train Acc: {train_acc:.4f} | "
            f"Test Loss: {test_loss:.4f} | Test Acc: {test_acc:.4f}"
        )

    torch.save(model.state_dict(), "mnist_mlp.pt")
    print(f"\nModel saved to mnist_mlp.pt")
    print(f"Final test accuracy: {test_acc:.4f}")
```

Bài gốc dùng accuracy kiểm thử khoảng 97.8% sau mười epoch làm mốc. Thời gian tính toán khác nhau theo thiết bị, batch và cách đọc dữ liệu, nên hãy đo trên máy của bạn.

## Áp dụng

### Đối chiếu nhanh bản tự viết với PyTorch

| Framework nhỏ (bài 10) | PyTorch |
|---------------------------|---------|
| `model = Sequential(Linear(784, 256), ReLU(), ...)` | `model = nn.Sequential(nn.Linear(784, 256), nn.ReLU(), ...)` |
| `pred = model.forward(x)` | `pred = model(x)` |
| `optimizer.zero_grad()` | `optimizer.zero_grad()` |
| `grad = criterion.backward()` rồi `model.backward(grad)` | `loss.backward()` |
| `optimizer.step()` | `optimizer.step()` |
| Chạy Python thuần trên CPU | `model.to("cuda")` nếu có GPU CUDA |
| Tự viết backward từng module | Autograd tính gradient |

Giao diện tương tự dù bên dưới PyTorch xử lý thiết bị, autodiff và nhiều tối ưu triển khai.

### Lưu và nạp mô hình

```python
torch.save(model.state_dict(), "model.pt")

model = MNISTModel()
model.load_state_dict(torch.load("model.pt", weights_only=True))
model.eval()
```

Lưu `state_dict()` để giữ tham số và buffer rồi nạp vào một kiến trúc tương thích. Lưu nguyên đối tượng bằng pickle có thể phụ thuộc đường dẫn lớp và hỏng khi đổi cấu trúc mã.

### Lịch tốc độ học

```python
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
    optimizer, T_max=10
)
for epoch in range(10):
    train_one_epoch(model, train_loader, criterion, optimizer, device)
    scheduler.step()
```

Các tùy chọn gồm StepLR, ExponentialLR, CosineAnnealingLR, OneCycleLR và ReduceLROnPlateau. Chúng tích hợp qua optimizer.

## Đầu ra của bài

Bài tạo hai tài liệu.

- `outputs/prompt-pytorch-debugger.md` giúp tìm lỗi huấn luyện PyTorch.
- `outputs/skill-pytorch-patterns.md` là bảng tham khảo các mẫu code huấn luyện.

## Bài tập

1. Thêm `nn.BatchNorm1d` sau mỗi tầng tuyến tính có hàm kích hoạt, đặt BatchNorm trước hàm đó. So độ chính xác kiểm thử và tốc độ huấn luyện với bản chỉ dùng dropout. Kiểm tra dự đoán của bài gốc rằng BatchNorm đạt trên 98% với ít epoch hơn.

2. Viết công cụ dò LR. Trong một epoch, tăng theo hàm mũ từ $10^{-7}$ đến 1. Vẽ loss theo LR và dùng vùng ngay trước khi loss tăng mạnh để chọn mốc cho MNIST.
3. Chuyển sang GPU và thêm `torch.amp.autocast`, `GradScaler` cho float16. Đo số mẫu mỗi giây khi có và không AMP. Tác giả dùng mức gần gấp đôi trên A100 làm mốc minh họa.

4. Tải Fashion-MNIST cùng định dạng với MNIST nhưng ảnh là quần áo. Viết `FashionMNISTDataset(Dataset)` có `__getitem__` và `__len__`. Huấn luyện cùng MLP và so điểm, dùng khoảng 88% và 98% làm mốc tham khảo của bài.
5. Đổi Adam sang `SGD(params, lr=0.01, momentum=0.9)`. So hội tụ. Sau đó thêm `CosineAnnealingLR` và xem SGD có bắt kịp Adam tới epoch 10 không.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Tensor | Mảng nhiều chiều | Có dtype và device, nhiều phép toán hỗ trợ autograd. |
| Autograd | Lan truyền ngược tự động | Ghi phép toán lượt xuôi và duyệt ngược đồ thị để tính gradient. |
| nn.Module | Khối tính toán | Đăng ký tham số, hỗ trợ ghép module, chuyển chế độ train/eval. |
| state_dict | Từ điển trạng thái | Ánh xạ tên với tensor tham số và buffer bền vững. |
| .backward() | Tính gradient | Duyệt đồ thị ngược và tích lũy gradient cho tensor lá có bật theo dõi. |
| .to(device) | Chuyển thiết bị | Chuyển tham số và buffer của module sang thiết bị chỉ định. |
| DataLoader | Nạp batch | Kết hợp Dataset với batching, xáo và nạp song song nếu bật. |
| Chính xác hỗn hợp | Dùng nhiều dtype | Dùng độ chính xác thấp hơn cho phép thích hợp và giữ độ chính xác cao ở phép nhạy cảm. |
| Eager execution | Chạy ngay | Thực hiện phép toán lúc gọi thay vì chỉ thêm nút vào đồ thị chờ chạy. |
| zero_grad | Xóa gradient cũ | Đặt lại gradient trước lượt ngược tiếp nếu không cần tích lũy. |

## Đọc thêm
- Paszke et al., "PyTorch: An Imperative Style, High-Performance Deep Learning Library" (2019) · Bài báo gốc phân tích các quyết định thiết kế PyTorch.
- Hướng dẫn chính thức từ tensor tới nn.Module. [PyTorch Tutorials: "Learning PyTorch with Examples"](https://pytorch.org/tutorials/beginner/pytorch_with_examples.html)
- Hướng dẫn hiệu năng về AMP, tiến trình nạp dữ liệu, pinned memory và các tối ưu khác. [PyTorch Performance Tuning Guide](https://pytorch.org/tutorials/recipes/recipes/tuning_guide.html)
- Bài giải thích cách tận dụng hiệu năng GPU và những đặc điểm riêng của PyTorch. [Horace He, "Making Deep Learning Go Brrrr"](https://horace.io/brrr_intro.html)

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/mini-framework) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/intro-to-jax)
