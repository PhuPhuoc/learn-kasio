---
schema: 1
id: cnns-lenet-to-resnet
legacyId: phase-04-computer-vision/03-cnns-lenet-to-resnet
title: CNN từ LeNet đến ResNet
order: 3
numLabel: "03"
durationMin: 75
type: Lý thuyết và thực hành
language: Python
prereq: Phase 03, bài 11 và Phase 04, bài 01–02
summary: Các họ CNN lớn đều phát triển từ công thức tích chập, phi tuyến và giảm
  mẫu. Hãy tìm hiểu đóng góp của từng họ theo thứ tự.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/03-cnns-lenet-to-resnet/docs/en.md
---

## Mục tiêu học tập

- Lần theo LeNet-5, AlexNet, VGG, Inception và ResNet, xác định ý tưởng mỗi họ đóng góp.
- Dùng PyTorch viết LeNet-5, khối VGG và BasicBlock của ResNet, mỗi phần dưới 40 dòng.
- Giải thích vai trò của kết nối phần dư khi huấn luyện mạng rất sâu, đến 1.000 tầng.
- Dự đoán kích thước đầu ra, trường tiếp nhận và số tham số của ResNet-18/50 từ kiến trúc.

## Vấn đề

Bài gốc lấy các mốc ImageNet top-5 khoảng 74% năm 2011, 85% với AlexNet năm 2012 và 96% với ResNet năm 2015 để minh họa tác động của kiến trúc. Các ý tưởng được tái sử dụng rộng rãi. Tích chập nhóm ảnh hưởng thiết kế transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, kết nối phần dư đi vào các LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và chuẩn hóa xuất hiện trong mô hình khuếch tán. Hiểu mỗi họ còn giúp chọn đúng độ lớn mạng. Chẳng hạn, LeNet có thể đủ cho MNIST, vốn ít đòi hỏi hơn các bài mà ResNet được thiết kế để giải.

## Khái niệm

### Bốn mốc phát triển

```mermaid
timeline
    title Các mốc phát triển CNN
    1998 : LeNet-5 : Tích chập, pooling, nhận dạng số trên CPU
    2012 : AlexNet : Tăng độ sâu, ReLU, dropout, hai GPU
    2014 : VGG và Inception : Chuỗi kernel 3 × 3 hoặc nhiều nhánh song song
    2015 : ResNet : Kết nối đồng nhất giúp huấn luyện trên 100 tầng
```

### LeNet-5 (1998)

Bộ nhận dạng chữ số của Yann LeCun có khoảng 60.000 tham số, hai khối conv–pool, các tầng kết nối đầy đủ và tanh. Mô hình trở thành khuôn cho các CNN nhiều tầng, kênh và hàm kích hoạt hơn.

| Bước | Kích thước |
| --- | --- |
| Ảnh vào, conv 5 × 5, average pool 2 × 2 | `(1,32,32)` → `(6,28,28)` → `(6,14,14)` |
| Conv 5 × 5 rồi average pool 2 × 2 | `(16,10,10)` → `(16,5,5)` |
| Dàn phẳng rồi các tầng dense | 400 → 120 → 84 → 10 |

### AlexNet (2012)

Ba thay đổi góp phần cải thiện khoảng mười điểm trên ImageNet. ReLU giảm bão hòa gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* so với tanh và trong thí nghiệm được báo cáo tăng tốc huấn luyện khoảng sáu lần. Dropout chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* đầu phân loại. Kiến trúc có năm tầng conv, ba tầng dense, khoảng 60 triệu tham số và chia mô hình qua hai GPU. Hai luồng trong Hình 2 của bài báo giải quyết giới hạn phần cứng thời đó.

### VGG (2014)

VGG chồng các conv 3 × 3. Một khối điển hình dùng hai conv rồi pool 2 × 2. VGG-16 và VGG-19 khác nhau về số lớp có trọng số.

Một conv 5 × 5 có $25C^2 $ trọng số khi số kênh giữ ở $ C $. Hai conv 3 × 3 có $ 18C^2$, cùng vùng nhìn 5 × 5 và thêm một ReLU. Thiết kế lặp lại khối đơn giản thành mốc tham chiếu, song VGG-16 có khoảng 138 triệu tham số, tốn chi phí huấn luyện và suy luận.

### Inception (2014)

Google dùng nhiều kích thước kernel song song để giữ nhiều thang đặc trưng.

```mermaid
flowchart TD
    X["Bản đồ đặc trưng"] --> A["Conv 1 × 1"]
    X --> B["Conv 3 × 3"]
    X --> C["Conv 5 × 5"]
    X --> D["Max pool 3 × 3"]
    A & B & C & D --> E["Ghép theo trục kênh"]
    E --> Y["Khối tiếp theo"]
```

Nhánh 1 × 1 trộn kênh, 3 × 3 bắt kết cấu cục bộ, 5 × 5 bắt mẫu rộng hơn, pooling giảm nhạy với dịch chuyển. Tầng kế chọn đầu ra cần dùng. Inception v1 đặt thêm conv 1 × 1 làm nút thắt để giảm chi phí.

### Vấn đề suy giảm khi tăng độ sâu

Việc tăng độ sâu từng khiến cả loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* huấn luyện và kiểm thử xấu đi. Gradient ở tầng đầu là tích nhiều đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)*, nên nếu nhiều hệ số có độ lớn dưới 1, tín hiệu co mạnh. BatchNorm giúp giữ thang kích hoạt. VGG gốc và các biến thể có BatchNorm là các cấu hình khác nhau.

Với $y=f_L(f_{L-1}(\cdots f_1(x)))$, gradient theo $ W_1 $ bắt đầu ở $\partial \mathcal L/\partial y $ rồi nhân các đạo hàm của $ f_L,\ldots,f_1$. Một trăm hệ số co liên tiếp có thể kéo gradient về gần 0.

### ResNet (2015)

He, Zhang, Ren và Sun thêm đường tắt đồng nhất, để khối học phần cần hiệu chỉnh quanh đầu vào.

$$
\begin{aligned}
\text{khối thường} \quad & y = F(x) \\
\text{khối phần dư} \quad & y = F(x) + x
\end{aligned}
$$

Nếu phần dư $F(x)$ về 0, khối trước kích hoạt cuối có thể chuyển nguyên $ x$. Đường này giúp mạng có lựa chọn gần nghiệm ít tầng, đồng thời chồng nhiều hiệu chỉnh nhỏ. Đây là lợi thế của kiến trúc, không bảo đảm thuật toán luôn tìm được nghiệm tốt nhất.

```mermaid
flowchart TD
    X["Đầu vào x"] --> F["Conv, BN, ReLU, Conv, BN"]
    X -.->|"Đường tắt đồng nhất"| S["Cộng hai nhánh"]
    F --> S
    S --> R["ReLU"]
    R --> Y["Đầu ra y"]
```

- **BasicBlock** của ResNet-18/34 dùng hai conv 3 × 3 trong một đường tắt.
- **Bottleneck** của ResNet-50/101/152 giảm kênh bằng 1 × 1, xử lý với 3 × 3 rồi tăng kênh bằng 1 × 1. Cách này tiết kiệm khi số kênh lớn.
- Khi qua tầng stride 2 hoặc đổi số kênh, dùng conv chiếu 1 × 1 ở nhánh tắt để khớp chiều.

### Vai trò của phần dư ngoài thị giác

Kết nối phần dư giúp thiết kế mạng sâu đáng tin cậy hơn. Transformer cũng dùng cùng kiểu cộng đường tắt quanh mỗi khối, từ mô hình thị giác đến GPT.

![Max và trung bình được tính trên đúng bốn khối 2 × 2 không chồng lên nhau.](assets/pooling.png)

*Max và trung bình được tính trên đúng bốn khối 2 × 2 không chồng lên nhau.*

## Thực hành

### Bước 1. LeNet-5

Bản nhỏ dùng tanh và average pooling. Ví dụ dùng `nn.CrossEntropyLoss` ở phần sau thay kết nối Gaussian của thiết kế gốc.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

class LeNet5(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.conv1 = nn.Conv2d(1, 6, kernel_size=5)
        self.conv2 = nn.Conv2d(6, 16, kernel_size=5)
        self.pool = nn.AvgPool2d(2)
        self.fc1 = nn.Linear(16 * 5 * 5, 120)
        self.fc2 = nn.Linear(120, 84)
        self.fc3 = nn.Linear(84, num_classes)

    def forward(self, x):
        x = self.pool(torch.tanh(self.conv1(x)))
        x = self.pool(torch.tanh(self.conv2(x)))
        x = torch.flatten(x, 1)
        x = torch.tanh(self.fc1(x))
        x = torch.tanh(self.fc2(x))
        return self.fc3(x)

net = LeNet5()
x = torch.randn(1, 1, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Kỳ vọng `torch.Size([1, 10])` và 61.706 tham số.

### Bước 2. Khối VGG

Hai conv 3 × 3, ReLU, BatchNorm và max pooling tạo một khối tái sử dụng.

```python
class VGGBlock(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.conv1 = nn.Conv2d(in_c, out_c, kernel_size=3, padding=1)
        self.bn1 = nn.BatchNorm2d(out_c)
        self.conv2 = nn.Conv2d(out_c, out_c, kernel_size=3, padding=1)
        self.bn2 = nn.BatchNorm2d(out_c)
        self.pool = nn.MaxPool2d(2)

    def forward(self, x):
        x = F.relu(self.bn1(self.conv1(x)))
        x = F.relu(self.bn2(self.conv2(x)))
        return self.pool(x)

class MiniVGG(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.stack = nn.Sequential(
            VGGBlock(3, 32),
            VGGBlock(32, 64),
            VGGBlock(64, 128),
        )
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(128, num_classes),
        )

    def forward(self, x):
        return self.head(self.stack(x))

net = MiniVGG()
x = torch.randn(1, 3, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Ba khối với đầu vào cỡ CIFAR, adaptive pooling và một tầng tuyến tính là cấu hình MiniVGG. Dùng phần đếm tham số phía dưới để kiểm tra đúng cấu hình.

### Bước 3. ResNet BasicBlock

Khối lõi của ResNet-18 và ResNet-34.

```python
class BasicBlock(nn.Module):
    def __init__(self, in_c, out_c, stride=1):
        super().__init__()
        self.conv1 = nn.Conv2d(in_c, out_c, kernel_size=3, stride=stride, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(out_c)
        self.conv2 = nn.Conv2d(out_c, out_c, kernel_size=3, stride=1, padding=1, bias=False)
        self.bn2 = nn.BatchNorm2d(out_c)
        if stride != 1 or in_c != out_c:
            self.shortcut = nn.Sequential(
                nn.Conv2d(in_c, out_c, kernel_size=1, stride=stride, bias=False),
                nn.BatchNorm2d(out_c),
            )
        else:
            self.shortcut = nn.Identity()

    def forward(self, x):
        out = F.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        out = out + self.shortcut(x)
        return F.relu(out)
```

`bias=False` vì beta của BatchNorm đã đảm nhiệm phần dịch. `shortcut` là phép đồng nhất khi stride và số kênh giữ nguyên, còn lại dùng tầng chiếu.

### Bước 4. TinyResNet

Dựng mạng cho ảnh cỡ CIFAR với bốn nhóm BasicBlock.

```python
class TinyResNet(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, stride=1, padding=1, bias=False),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
        )
        self.layer1 = self._make_group(32, 32, num_blocks=2, stride=1)
        self.layer2 = self._make_group(32, 64, num_blocks=2, stride=2)
        self.layer3 = self._make_group(64, 128, num_blocks=2, stride=2)
        self.layer4 = self._make_group(128, 256, num_blocks=2, stride=2)
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(256, num_classes),
        )

    def _make_group(self, in_c, out_c, num_blocks, stride):
        blocks = [BasicBlock(in_c, out_c, stride=stride)]
        for _ in range(num_blocks - 1):
            blocks.append(BasicBlock(out_c, out_c, stride=1))
        return nn.Sequential(*blocks)

    def forward(self, x):
        x = self.stem(x)
        x = self.layer1(x)
        x = self.layer2(x)
        x = self.layer3(x)
        x = self.layer4(x)
        return self.head(x)

net = TinyResNet()
x = torch.randn(1, 3, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Mỗi nhóm có hai khối. Nhóm 2, 3, 4 mở đầu bằng stride 2. Số kênh tăng gấp đôi ở mỗi bước giảm mẫu. Kiến trúc này có khoảng 2,8 triệu tham số theo mô tả bài và cùng nguyên tắc tổ chức với ResNet sâu hơn.

### Bước 5. So hiệu quả tham số

Cho cùng đầu vào qua cả ba mô hình và đếm tham số.

```python
def summary(name, net, x):
    y = net(x)
    params = sum(p.numel() for p in net.parameters())
    print(f"{name:12s}  input {tuple(x.shape)} -> output {tuple(y.shape)}  params {params:>10,}")

x = torch.randn(1, 3, 32, 32)
summary("LeNet5",     LeNet5(),       torch.randn(1, 1, 32, 32))
summary("MiniVGG",    MiniVGG(),      x)
summary("TinyResNet", TinyResNet(),   x)
```

Bài gốc nêu các mốc CIFAR-10 minh họa khoảng 60% cho LeNet, 89% cho MiniVGG và 93% cho TinyResNet. Kết quả thực tế phụ thuộc vòng huấn luyện và cấu hình.

## Áp dụng

`torchvision.models` dùng cùng kiểu API cho các backbone tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*.

```python
from torchvision.models import resnet18, ResNet18_Weights, vgg16, VGG16_Weights

r18 = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
r18.eval()

print(f"ResNet-18 params: {sum(p.numel() for p in r18.parameters()):,}")
print(r18.layer1[0])
print()

v16 = vgg16(weights=VGG16_Weights.IMAGENET1K_V1)
v16.eval()
print(f"VGG-16   params: {sum(p.numel() for p in v16.parameters()):,}")
```

ResNet-18 có khoảng 11,7 triệu tham số, VGG-16 khoảng 138 triệu. Với các bộ trọng số trong ví dụ, top-1 ImageNet khoảng 69,8% và 71,6%. ResNet dùng ít tham số hơn gần 12 lần, hữu ích khi tài nguyên suy luận hạn chế. Khi chuyển giao, nạp trọng số, đóng băng backbone và thay đầu phân loại.

```python
for p in r18.parameters():
    p.requires_grad = False
r18.fc = nn.Linear(r18.fc.in_features, 10)
```

Đầu CIFAR 10 lớp mới dùng các biểu diễn từ ImageNet. Huấn luyện đầu này trên dữ liệu đích để phân loại được.

## Đầu ra của bài

- `outputs/prompt-backbone-selector.md` · Chọn LeNet, VGG, ResNet, MobileNet hoặc ConvNeXt theo tác vụ, cỡ dữ liệu và ngân sách.
- `outputs/skill-residual-block-reviewer.md` · Phát hiện lỗi đường tắt khi đổi stride, thứ tự kích hoạt và vị trí BatchNorm quanh phép cộng.

## Bài tập

1. **Dễ.** Đếm tay tham số của `TinyResNet` theo tầng rồi so với `sum(p.numel() for p in net.parameters())`. Phần lớn nằm ở conv, BN hay đầu phân loại?
2. **Vừa.** Viết Bottleneck 1 × 1 → 3 × 3 → 1 × 1 với đường tắt. Dựng mạng kiểu ResNet-50 cho CIFAR và so số tham số với `TinyResNet`.
3. **Khó.** Bỏ đường tắt khỏi `BasicBlock`. Huấn luyện mạng thường và ResNet, mỗi mạng 34 khối, trên CIFAR-10 trong 10 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*. Vẽ training loss theo epoch. Đối chiếu Hình 1 của He và cộng sự về suy giảm của mạng thường khi tăng độ sâu. Thêm bản thường nông hơn nếu muốn tái lập cả đối chiếu độ sâu trong hình.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Backbone | Các khối trích xuất bản đồ đặc trưng trước head |
| Kết nối phần dư | Cộng $F(x)+x$ để nhánh học có thể giữ gần phép đồng nhất |
| BasicBlock | Conv–BN–ReLU–conv–BN–cộng–ReLU |
| Bottleneck | Hạ kênh 1 × 1, conv 3 × 3, nâng kênh 1 × 1 |
| Suy giảm | Mạng thường sâu hơn có thể tăng cả lỗi huấn luyện và kiểm thử |
| Stem | Conv đầu tiên, thường 7 × 7 stride 2 cho ImageNet và 3 × 3 stride 1 cho CIFAR |
| Head | Các lớp pooling, dàn phẳng và tuyến tính sau backbone |
| Học chuyển giao | Dùng backbone tiền huấn luyện từ tác vụ khác rồi học đầu ra mới |

## Đọc thêm

[Deep Residual Learning for Image Recognition (He et al., 2015)](https://arxiv.org/abs/1512.03385) · Bài báo ResNet gốc, có các hình về suy giảm và đường tắt.  
[Very Deep Convolutional Networks (Simonyan & Zisserman, 2014)](https://arxiv.org/abs/1409.1556) · Vì sao VGG dùng kernel 3 × 3.  
[ImageNet Classification with Deep CNNs (Krizhevsky et al., 2012)](https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html) · AlexNet và bước chuyển từ đặc trưng thủ công.  
[Going Deeper with Convolutions (Szegedy et al., 2014)](https://arxiv.org/abs/1409.4842) · Inception v1 và bộ lọc song song.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/convolutions-from-scratch) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/image-classification)
