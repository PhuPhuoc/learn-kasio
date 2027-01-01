---
schema: 1
id: transfer-learning
legacyId: phase-04-computer-vision/05-transfer-learning
title: Học chuyển giao và tinh chỉnh
order: 5
numLabel: "05"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 04, bài 03–04
summary: Backbone đã học cạnh, kết cấu và các bộ phận vật thể qua một đợt huấn
  luyện tốn kém. Ta có thể tái sử dụng các đặc trưng đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/05-transfer-learning/docs/en.md
---

## Mục tiêu học tập

- Chọn trích xuất đặc trưng hay tinh chỉnh theo cỡ dữ liệu, độ khác miền và ngân sách.
- Nạp backbone tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*, thay đầu phân loại và huấn luyện baseline chỉ với head trong dưới 20 dòng.
- Mở khóa từng tầng và dùng tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* thấp hơn ở tầng đầu so với tầng cuối.
- Nhận biết trôi đặc trưng do LR cao, thống kê BN suy giảm khi dữ liệu ít và quên thảm họa.

## Vấn đề

Bài gốc dùng mốc khoảng 2.000 giờ GPU để minh họa chi phí huấn luyện ResNet-50 trên ImageNet. Trong nhiều dự án, nhóm dùng backbone sẵn có và học head mới từ vài trăm đến vài nghìn ảnh. Tầng đầu nhận cạnh và bộ lọc kiểu Gabor. Các tầng kế bắt kết cấu và mẫu đơn giản, tầng giữa bắt bộ phận, tầng cuối kết hợp chúng để phân biệt 1.000 lớp ImageNet. Phần tổng quát có thể chuyển sang ảnh y khoa, kiểm tra công nghiệp và ảnh vệ tinh. Phần sát với tác vụ thường cần học lại.

Ba bẫy là LR quá cao phá đặc trưng, đóng băng quá nhiều làm mạng khó thích ứng, và thống kê chạy của BatchNorm trôi về một tập quá nhỏ. Bài này cố ý xem xét từng bẫy.

## Khái niệm

### Trích xuất đặc trưng và tinh chỉnh

```mermaid
flowchart TD
    X["Backbone tiền huấn luyện"] --> A["Đóng băng backbone"]
    X --> B["Tinh chỉnh backbone với LR nhỏ"]
    A --> C["Chỉ học đầu phân loại mới"]
    B --> D["Học cả head với LR thông thường"]
```

| Cỡ dữ liệu | Miền dữ liệu | Cách làm tham khảo |
| --- | --- | --- |
| Dưới 1.000 ảnh | Gần ImageNet | Đóng băng backbone, chỉ học head |
| 1.000–10.000 | Gần | Đóng băng 2–3 stage đầu |
| 10.000–100.000 | Bất kỳ | Tinh chỉnh toàn mạng với LR theo tầng |
| Trên 100.000 | Xa | Tinh chỉnh toàn mạng, cân nhắc học từ đầu nếu miền rất khác |

Ảnh RGB vật thể tự nhiên gần ImageNet hơn CT, ảnh vệ tinh chụp từ trên cao và ảnh hiển vi. Miền xa vẫn có thể dùng đặc trưng cũ nhưng có thể cần mở nhiều lớp hơn.

### Vì sao có thể đóng băng?

Cạnh định hướng, kết cấu, tương phản và hình dạng cơ bản xuất hiện ở nhiều miền. Head mới học trọng số để chọn trong số đặc trưng sẵn có. Bài gốc nêu mốc trên 80% trên CIFAR-10 với một đầu tuyến tính được huấn luyện và backbone cố định. Đây là linear probe.

### Tốc độ học theo nhóm

Tầng đầu có đặc trưng tổng quát nên cập nhật nhỏ. Tầng cuối cần thích nghi mạnh hơn với tác vụ.

| Nhóm | LR |
| --- | --- |
| Stem và nhóm đầu | `base_lr / 100` |
| Stage 1 | `base_lr / 10` |
| Stage 2 | `base_lr / 3` |
| Stage 3 | `base_lr` |
| Head | `base_lr` hoặc cao hơn đôi chút |

PyTorch biểu diễn năm tốc độ qua các nhóm tham số của cùng optimizer.

### Vấn đề BatchNorm

`running_mean` và `running_var` được ước lượng từ miền cũ, nên có thể lệch khi đổi ánh sáng, cảm biến hay không gian màu. Ba cách xử lý:

1. **BN ở train mode.** Cập nhật thống kê mới khi tinh chỉnh, thường hợp với tập trung bình từ khoảng 5.000 mẫu.
2. **BN ở eval mode.** Giữ thống kê ImageNet khi tập quá nhỏ làm trung bình trượt nhiễu.
3. **GroupNorm.** Tránh thống kê chạy theo batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, hữu ích ở backbone phát hiện và phân đoạn có batch mỗi GPU rất nhỏ.

Bài gốc nêu cấu hình sai có thể mất 5–15 điểm accuracy.

### Thiết kế đầu phân loại

Head có 1–3 lớp tuyến tính và dropout tùy chọn. Các backbone torchvision có vị trí head khác nhau.

```
backbone.fc = nn.Linear(backbone.fc.in_features, num_classes)          # ResNet
backbone.classifier[1] = nn.Linear(..., num_classes)                    # EfficientNet, MobileNet
backbone.heads.head = nn.Linear(..., num_classes)                       # torchvision ViT
```

Tập nhỏ thường chỉ cần một tầng tuyến tính. Miền xa có thể hưởng lợi từ Linear → ReLU → Dropout → Linear.

### Giảm LR theo từng tầng

Thay vì chia stage, BEiT, DINOv2 và các lượt fine-tune ViT có thể giảm LR từng lớp.

$$
\text{lr\_layer}_k = \text{base\_lr} \cdot \text{decay}^{L - k}
$$

Với decay 0,75 và 12 khối, khối đầu dùng $0.75^{11}\approx0.04$ lần LR ở cuối. CNN thường chỉ cần LR theo stage.

### Đánh giá

Báo cả accuracy khi đóng băng backbone và khi tinh chỉnh toàn mạng. Mốc đầu đo chất lượng biểu diễn có sẵn. Nếu mốc sau giảm, kiểm tra LR và BN, đồng thời xem nguy cơ quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.

![Cấu hình thay đổi theo số ảnh và khoảng cách giữa miền nguồn với miền đích.](assets/transfer-learning.png)

*Cấu hình thay đổi theo số ảnh và khoảng cách giữa miền nguồn với miền đích.*

## Thực hành

### Bước 1. Nạp và xem backbone

```python
import torch
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

backbone = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
print(backbone)
print()
print("classifier head:", backbone.fc)
print("feature dim:", backbone.fc.in_features)
```

ResNet-18 có stem, bốn stage `layer1..layer4` và head `fc`. Các backbone phân loại khác có cấu trúc vai trò tương tự.

### Bước 2. Đóng băng, thay đầu mới

```python
def make_feature_extractor(num_classes=10):
    model = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
    for p in model.parameters():
        p.requires_grad = False
    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model

model = make_feature_extractor(num_classes=10)
trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
frozen = sum(p.numel() for p in model.parameters() if not p.requires_grad)
print(f"trainable: {trainable:>10,}")
print(f"frozen:    {frozen:>10,}")
```

Chỉ `model.fc` học. Backbone chỉ trích xuất đặc trưng.

### Bước 3. Tinh chỉnh với LR theo stage

Tạo nhóm tham số riêng cho từng stage.

```python
def discriminative_param_groups(model, base_lr=1e-3, decay=0.3):
    stages = [
        ["conv1", "bn1"],
        ["layer1"],
        ["layer2"],
        ["layer3"],
        ["layer4"],
        ["fc"],
    ]
    groups = []
    for i, names in enumerate(stages):
        lr = base_lr * (decay ** (len(stages) - 1 - i))
        params = [p for n, p in model.named_parameters()
                  if any(n.startswith(k) for k in names)]
        if params:
            groups.append({"params": params, "lr": lr, "name": "_".join(names)})
    return groups

model = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
model.fc = nn.Linear(model.fc.in_features, 10)
for p in model.parameters():
    p.requires_grad = True

groups = discriminative_param_groups(model)
for g in groups:
    print(f"{g['name']:>10s}  lr={g['lr']:.2e}  params={sum(p.numel() for p in g['params']):>8,}")
```

Với `decay=0.3`, `fc` nhận LR cơ sở, `layer4` dùng 0,3 lần và `conv1` dùng $0.3^5\approx0.00243$ lần.

### Bước 4. Xử lý BN

Đóng băng thống kê BN trong khi các trọng số BN vẫn có thể học.

```python
def freeze_bn_stats(model):
    for m in model.modules():
        if isinstance(m, (nn.BatchNorm1d, nn.BatchNorm2d, nn.BatchNorm3d)):
            m.eval()
            for p in m.parameters():
                p.requires_grad = False
    return model
```

Gọi hàm sau `model.train()` ở đầu mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*. Lệnh train chuyển cả cây module, sau đó helper chỉ đưa BN về eval.

### Bước 5. Vòng tinh chỉnh tối giản

```python
from torch.optim import SGD
from torch.utils.data import DataLoader
from torch.optim.lr_scheduler import CosineAnnealingLR
import torch.nn.functional as F

def fine_tune(model, train_loader, val_loader, device, epochs=5, base_lr=1e-3, freeze_bn=False):
    model = model.to(device)
    groups = discriminative_param_groups(model, base_lr=base_lr)
    optimizer = SGD(groups, momentum=0.9, weight_decay=1e-4, nesterov=True)
    scheduler = CosineAnnealingLR(optimizer, T_max=epochs)

    for epoch in range(epochs):
        model.train()
        if freeze_bn:
            freeze_bn_stats(model)
        tr_loss, tr_correct, tr_total = 0.0, 0, 0
        for x, y in train_loader:
            x, y = x.to(device), y.to(device)
            logits = model(x)
            loss = F.cross_entropy(logits, y, label_smoothing=0.1)
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            tr_loss += loss.item() * x.size(0)
            tr_total += x.size(0)
            tr_correct += (logits.argmax(-1) == y).sum().item()
        scheduler.step()

        model.eval()
        va_total, va_correct = 0, 0
        with torch.no_grad():
            for x, y in val_loader:
                x, y = x.to(device), y.to(device)
                pred = model(x).argmax(-1)
                va_total += x.size(0)
                va_correct += (pred == y).sum().item()
        print(f"epoch {epoch}  train {tr_loss/tr_total:.3f}/{tr_correct/tr_total:.3f}  "
              f"val {va_correct/va_total:.3f}")
    return model
```

Bài gốc nêu các mốc minh họa CIFAR-10 với ResNet-18 ImageNet V1: probe ban đầu khoảng 70%, head đóng băng backbone có thể chững ở 86%, tinh chỉnh năm epoch có thể đạt 93%.

### Bước 6. Mở khóa dần

Mỗi epoch mở thêm một stage từ cuối về đầu, giảm trôi đặc trưng với chi phí học lâu hơn.

```python
def progressive_unfreeze_schedule(model):
    stages = ["layer4", "layer3", "layer2", "layer1"]
    yielded = set()

    def start():
        for p in model.parameters():
            p.requires_grad = False
        for p in model.fc.parameters():
            p.requires_grad = True

    def unfreeze(epoch):
        if epoch < len(stages):
            name = stages[epoch]
            yielded.add(name)
            for n, p in model.named_parameters():
                if n.startswith(name):
                    p.requires_grad = True
            return name
        return None

    return start, unfreeze
```

Gọi `start()` một lần và `unfreeze(epoch)` đầu mỗi epoch. Nếu optimizer chỉ được tạo từ các tham số đang học, cập nhật nhóm hoặc dựng lại khi có tầng mới mở. Khi dựng lại, xem có cần giữ trạng thái moment của nhóm cũ hay không.

## Áp dụng

`torchvision.models` đủ cho nhiều tác vụ. Dùng điều khiển chi tiết khi mặc định không phù hợp.

```python
from torchvision.models import resnet50, ResNet50_Weights

model = resnet50(weights=ResNet50_Weights.IMAGENET1K_V2)
model.fc = nn.Linear(model.fc.in_features, num_classes)
optimizer = torch.optim.AdamW(model.parameters(), lr=1e-4, weight_decay=1e-4)
```

`timm.create_model("resnet50", pretrained=True, num_classes=10)` minh họa API chung trong kho backbone lớn của timm. Với ViT/BEiT/DeiT, dùng `transformers.AutoModelForImageClassification.from_pretrained(name, num_labels=N)`.

## Đầu ra của bài

- `outputs/prompt-fine-tune-planner.md` · Chọn đóng băng, mở dần hoặc tinh chỉnh toàn mạng theo dữ liệu và chi phí.
- `outputs/skill-freeze-inspector.md` · Kiểm tra tham số được học, chế độ BN và nhóm optimizer.

## Bài tập

1. **Dễ.** Huấn luyện ResNet-18 theo linear probe và tinh chỉnh toàn mạng trên cùng synthetic CIFAR. Báo hai accuracy cạnh nhau. Giải thích khoảng chênh nào gợi ý đặc trưng chuyển tốt hoặc kém.
2. **Vừa.** Cố ý đặt `base_lr=1e-1` cho stage backbone thay cho head. Quan sát loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* bùng nổ rồi khôi phục bằng `discriminative_param_groups`. Ghi LR nơi mỗi stage bắt đầu phân kỳ.
3. **Khó.** Trên CheXpert-small, PatchCamelyon, HAM10000 hoặc tập ảnh y khoa tương tự, so ImageNet + backbone đóng băng + head tuyến tính, ImageNet + tinh chỉnh toàn mạng, và học từ đầu. Báo accuracy và chi phí. Ở cỡ dữ liệu nào học từ đầu bắt đầu cạnh tranh được?

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Trích xuất đặc trưng | Chỉ cập nhật đầu mới trên backbone đóng băng |
| Tinh chỉnh | Cập nhật trọng số tiền huấn luyện, thường dùng LR thấp hơn học từ đầu |
| LR phân biệt | Mỗi nhóm tham số có LR riêng |
| Giảm LR theo tầng | Nhân với `decay^(L-k)` |
| Quên thảm họa | Cập nhật lớn ghi đè đặc trưng cũ trước khi học tốt tác vụ mới |
| Trôi thống kê BN | Thống kê chạy không còn hợp miền đánh giá |
| Linear probe | Đánh giá biểu diễn cố định bằng đầu tuyến tính được huấn luyện |
| Sụp đổ | Dự đoán dồn về một lớp khi đặc trưng bị phá trước khi head ổn định |

## Đọc thêm

[How transferable are features in deep neural networks? (Yosinski et al., 2014)](https://arxiv.org/abs/1411.1792) · Định lượng khả năng chuyển giao của từng tầng.  
[Universal Language Model Fine-tuning (ULMFiT, Howard & Ruder, 2018)](https://arxiv.org/abs/1801.06146) · Công thức LR theo lớp và mở khóa dần từ ULMFiT.  
[timm documentation](https://huggingface.co/docs/timm) · Backbone và cấu hình tinh chỉnh trong timm.  
[A Simple Framework for Linear-Probe Evaluation (Kornblith et al., 2019)](https://arxiv.org/abs/1805.08974) · Cách dùng phép đo linear probe.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/image-classification) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/object-detection-yolo)
