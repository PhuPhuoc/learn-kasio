---
schema: 1
id: semantic-segmentation-unet
legacyId: phase-04-computer-vision/07-semantic-segmentation-unet
title: Phân đoạn ngữ nghĩa — U-Net
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 04, bài 03–04
summary: Phân đoạn phân loại từng pixel. U-Net ghép encoder giảm mẫu với decoder
  tăng mẫu và nối tắt giữa các mức cùng độ phân giải.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/07-semantic-segmentation-unet/docs/en.md
---

## Mục tiêu học tập

- Phân biệt phân đoạn ngữ nghĩa, thực thể và toàn cảnh để chọn đúng tác vụ.
- Tự dựng U-Net trong PyTorch với encoder, nút thắt, decoder và đường tắt. So tích chập chuyển vị với tăng mẫu song tuyến tính.
- Viết cross-entropy từng pixel, Dice loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* và công thức kết hợp phổ biến cho ảnh y khoa và công nghiệp.
- Đọc IoU và Dice từng lớp, chẩn đoán lỗi vật nhỏ, biên và mất cân bằng.

## Vấn đề

Phân loại trả nhãn ảnh, phát hiện trả hộp, còn phân đoạn trả nhãn từng pixel. Ảnh $H\times W$ sinh một bản đồ nhãn với phân đoạn ngữ nghĩa hoặc nhiều mặt nạ, một cho mỗi đối tượng, với phân đoạn thực thể. Tác vụ cần đường viền thay vì hộp gồm mặt nạ khối u, vùng đường và vật cản, ranh thửa trên ảnh vệ tinh, vùng bố cục tài liệu hoặc vùng tay robot có thể gắp. Mạng cần cả ngữ cảnh toàn ảnh và vị trí pixel chính xác. Giảm mẫu tăng ngữ cảnh nhưng làm mất chi tiết. U-Net kết hợp thông tin ở nhiều độ phân giải để giữ cả hai.

## Khái niệm

### Ngữ nghĩa, thực thể và toàn cảnh

```mermaid
flowchart TD
    X["Ảnh đầu vào"]
    X --> S["Ngữ nghĩa: lớp của từng pixel"]
    X --> I["Thực thể: mặt nạ riêng cho từng vật"]
    X --> P["Toàn cảnh: lớp mọi pixel và ID từng vật"]
```

Ngữ nghĩa có thể gộp hai xe kề nhau vì cùng lớp. Thực thể phân biệt xe số 3 với xe số 5 và tập trung vào vật thể đếm được. Toàn cảnh vừa phân lớp nền như trời, đường, cỏ, vừa đánh ID riêng cho các vật. Bài này làm ngữ nghĩa, bài Mask R-CNN kế tiếp làm thực thể.

### Kiến trúc U-Net

```mermaid
flowchart TD
    E1["Encoder 64 kênh, H × W"] --> E2["128 kênh, H/2 × W/2"]
    E2 --> E3["256 kênh, H/4 × W/4"] --> E4["512 kênh, H/8 × W/8"]
    E4 --> B["Nút thắt 1024 kênh, H/16 × W/16"]
    B --> D4["Decoder 512 kênh, H/8 × W/8"]
    D4 --> D3["256 kênh, H/4 × W/4"] --> D2["128 kênh, H/2 × W/2"]
    D2 --> D1["64 kênh, H × W"] --> Y["Conv 1 × 1 cho C lớp"]
    E4 -.-> D4
    E3 -.-> D3
    E2 -.-> D2
    E1 -.-> D1
```

Encoder giảm nửa kích thước bốn lần và tăng gấp đôi kênh. Decoder làm ngược lại. Đường tắt ghép theo kênh các tensor cùng độ phân giải, giúp lấy lại biên và chi tiết đã bị nén. Conv 1 × 1 cuối ánh xạ 64 kênh thành số lớp.

### Tích chập chuyển vị và tăng mẫu song tuyến tính

`nn.ConvTranspose2d` học phép tăng mẫu và thường thấy trong U-Net đời đầu. Kernel và stride có vùng chồng không đều có thể gây nhiễu dạng bàn cờ. Tăng mẫu song tuyến tính rồi conv 3 × 3 thường mượt và dễ dùng hơn. Cả hai xuất hiện trong thực tế.

### Cross-entropy trên lưới pixel

Đầu ra `(N,C,H,W)`, đích `(N,H,W)` chứa ID nguyên. Tính cross-entropy ở từng tọa độ.

$$
\text{Loss} = \mathop{\mathrm{mean}}\limits_{(n, h, w)} \left[ -\log\left( \mathop{\mathrm{softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*}}(\text{logits *(chú thích: vector điểm số thô trước khi qua softmax)*}[n, :, h, w])[\text{target}[n, h, w]] \right) \right]
$$

PyTorch xử lý trực tiếp hình dạng này với `F.cross_entropy`.

### Dice loss và mất cân bằng

Nếu 99% pixel là nền và 1% là khối u, đoán toàn nền đã đạt 99% pixel accuracy. Dice tối ưu độ giao trực tiếp nên giảm ảnh hưởng mất cân bằng.

$$
\begin{aligned}
\mathop{\mathrm{Dice}}(p, y) &= \frac{2 \sum (p \cdot y)}{\sum p + \sum y + \epsilon} \\
\text{Dice}_{\text{loss}} &= 1 - \text{Dice}
\end{aligned}
$$

$p $ là bản đồ xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* sigmoid/softmax của một lớp, $ y$ là mặt nạ nhị phân thật. Mặt nạ trùng nhau đưa loss về sát 0. Trong thực tế thường phối hợp hai loss.

$$
L = L_{\text{cross\_entropy}} + \lambda \cdot L_{\text{dice}} \qquad (\lambda \approx 1)
$$

Cross-entropy cho gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* ổn định lúc đầu. Dice hỗ trợ khớp hình dạng khi cần tinh chỉnh biên, nhất là trong các tập lệch lớp.

### Đánh giá

- **Pixel accuracy** đếm phần trăm pixel đúng, dễ bị lớp lớn lấn át.
- **IoU từng lớp** lấy giao chia hợp của mặt nạ. mIoU trung bình qua lớp.
- **Dice** là F1 trên pixel và bằng $2\mathrm{IoU}/(1+\mathrm{IoU})$. Ảnh y khoa hay dùng Dice, cộng đồng xe tự hành hay dùng IoU.
- **Boundary F1** so biên dự đoán với biên thật, nhạy với sai lệch nhỏ như trong kiểm tra bán dẫn.

Báo IoU từng lớp vì mIoU có thể che một lớp 15% khi chín lớp khác đều 85%.

### Đánh đổi độ phân giải

Bốn lần giảm mẫu cần kích thước chia hết cho 16 để các đường tắt tự khớp. Có thể đệm hoặc nội suy ở up block. Ảnh y khoa hay có cỡ 512 × 512 hay 1024 × 1024, crop đường phố có thể là 2048 × 1024. Chi phí tăng theo diện tích và số kênh, có thể đến nhiều GB VRAM. Có thể cắt ô 256 × 256 chồng mép rồi ghép, hoặc dùng tích chập giãn theo kiểu DeepLab để mở trường tiếp nhận ở độ phân giải cao hơn. Bài gốc gợi ý bắt đầu 256 × 256, 64 kênh cơ sở với GPU 8 GB.

![Ngữ nghĩa giữ cùng màu lớp; thực thể tách ID; toàn cảnh giữ cả vùng nền và từng ID.](assets/segmentation-flood.png)

*Ngữ nghĩa giữ cùng màu lớp; thực thể tách ID; toàn cảnh giữ cả vùng nền và từng ID.*

## Thực hành

### Bước 1. Khối encoder

Hai conv 3 × 3, BN và ReLU. Conv đầu đổi số kênh, conv sau giữ nguyên.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

class DoubleConv(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(in_c, out_c, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_c, out_c, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True),
        )

    def forward(self, x):
        return self.net(x)
```

`bias=False` vì BN có tham số beta.

### Bước 2. Khối down và up

```python
class Down(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.net = nn.Sequential(
            nn.MaxPool2d(2),
            DoubleConv(in_c, out_c),
        )

    def forward(self, x):
        return self.net(x)


class Up(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.up = nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False)
        self.conv = DoubleConv(in_c, out_c)

    def forward(self, x, skip):
        x = self.up(x)
        if x.shape[-2:] != skip.shape[-2:]:
            x = F.interpolate(x, size=skip.shape[-2:], mode="bilinear", align_corners=False)
        x = torch.cat([skip, x], dim=1)
        return self.conv(x)
```

Kiểm tra `shape[-2:]` để chỉ căn hai trục không gian khi H hoặc W không chia hết cho 16. Sai số kênh phải được phát hiện riêng, không xử lý bằng nội suy.

### Bước 3. U-Net

```python
class UNet(nn.Module):
    def __init__(self, in_channels=3, num_classes=2, base=64):
        super().__init__()
        self.inc = DoubleConv(in_channels, base)
        self.d1 = Down(base, base * 2)
        self.d2 = Down(base * 2, base * 4)
        self.d3 = Down(base * 4, base * 8)
        self.d4 = Down(base * 8, base * 16)
        self.u1 = Up(base * 16 + base * 8, base * 8)
        self.u2 = Up(base * 8 + base * 4, base * 4)
        self.u3 = Up(base * 4 + base * 2, base * 2)
        self.u4 = Up(base * 2 + base, base)
        self.outc = nn.Conv2d(base, num_classes, kernel_size=1)

    def forward(self, x):
        x1 = self.inc(x)
        x2 = self.d1(x1)
        x3 = self.d2(x2)
        x4 = self.d3(x3)
        x5 = self.d4(x4)
        x = self.u1(x5, x4)
        x = self.u2(x, x3)
        x = self.u3(x, x2)
        x = self.u4(x, x1)
        return self.outc(x)

net = UNet(in_channels=3, num_classes=2, base=32)
x = torch.randn(1, 3, 256, 256)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Đầu ra mẫu `(1,2,256,256)` giữ cỡ ảnh và hai kênh lớp. Bài gốc đưa mốc khoảng 7,7 triệu tham số cho `base=32`.

### Bước 4. Hàm mất mát

```python
def dice_loss(logits, targets, num_classes, eps=1e-6):
    probs = F.softmax(logits, dim=1)
    targets_one_hot = F.one_hot(targets, num_classes).permute(0, 3, 1, 2).float()
    dims = (0, 2, 3)
    intersection = (probs * targets_one_hot).sum(dim=dims)
    denom = probs.sum(dim=dims) + targets_one_hot.sum(dim=dims)
    dice = (2 * intersection + eps) / (denom + eps)
    return 1 - dice.mean()


def combined_loss(logits, targets, num_classes, lam=1.0):
    ce = F.cross_entropy(logits, targets)
    dc = dice_loss(logits, targets, num_classes)
    return ce + lam * dc, {"ce": ce.item(), "dice": dc.item()}
```

Tính Dice từng lớp rồi lấy trung bình macro. `eps` tránh chia 0 khi lớp vắng trong batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.

### Bước 5. IoU

```python
@torch.no_grad()
def iou_per_class(logits, targets, num_classes):
    preds = logits.argmax(dim=1)
    ious = torch.zeros(num_classes)
    for c in range(num_classes):
        pred_c = (preds == c)
        true_c = (targets == c)
        inter = (pred_c & true_c).sum().float()
        union = (pred_c | true_c).sum().float()
        ious[c] = (inter / union) if union > 0 else torch.tensor(float("nan"))
    return ious
```

Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* trả về có chiều $C$. `nan` đánh dấu lớp vắng, cần loại khi lấy trung bình.

### Bước 6. Dữ liệu kiểm tra toàn pipeline

Sinh hình trên nền màu để buộc mạng học hình dạng.

```python
import numpy as np
from torch.utils.data import Dataset, DataLoader

def synthetic_segmentation(num_samples=200, size=64, seed=0):
    rng = np.random.default_rng(seed)
    images = np.zeros((num_samples, size, size, 3), dtype=np.float32)
    masks = np.zeros((num_samples, size, size), dtype=np.int64)
    for i in range(num_samples):
        bg = rng.uniform(0, 1, (3,))
        images[i] = bg
        masks[i] = 0
        num_shapes = rng.integers(1, 4)
        for _ in range(num_shapes):
            cls = int(rng.integers(1, 3))
            color = rng.uniform(0, 1, (3,))
            cx, cy = rng.integers(10, size - 10, size=2)
            r = int(rng.integers(4, 12))
            yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
            if cls == 1:
                mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
            else:
                mask = (np.abs(xx - cx) < r) & (np.abs(yy - cy) < r)
            images[i][mask] = color
            masks[i][mask] = cls
        images[i] += rng.normal(0, 0.02, images[i].shape)
        images[i] = np.clip(images[i], 0, 1)
    return images, masks


class SegDataset(Dataset):
    def __init__(self, images, masks):
        self.images = images
        self.masks = masks

    def __len__(self):
        return len(self.images)

    def __getitem__(self, i):
        img = torch.from_numpy(self.images[i]).permute(2, 0, 1).float()
        mask = torch.from_numpy(self.masks[i]).long()
        return img, mask
```

Ba lớp gồm nền 0, hình tròn 1 và hình vuông 2.

### Bước 7. Vòng huấn luyện

```python
def train_one_epoch(model, loader, optimizer, device, num_classes):
    model.train()
    loss_sum, total = 0.0, 0
    iou_sum = torch.zeros(num_classes)
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        logits = model(x)
        loss, _ = combined_loss(logits, y, num_classes)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        iou_sum += iou_per_class(logits, y, num_classes).nan_to_num(0)
    return loss_sum / total, iou_sum / len(loader)
```

Thử 10–30 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* và xem mIoU các lớp hình có vượt 0,9 không. `nan_to_num(0)` trong vòng lặp coi lớp vắng là 0. Khi đánh giá, lọc lớp hiện diện và dùng `torch.nanmean` qua batch, hoặc cộng số giao/hợp toàn tập trước khi tính IoU.

## Áp dụng

`segmentation_models_pytorch` cung cấp kiến trúc phân đoạn với backbone torchvision hoặc timm.

```python
import segmentation_models_pytorch as smp

model = smp.Unet(
    encoder_name="resnet34",
    encoder_weights="imagenet",
    in_channels=3,
    classes=3,
)
```

DeepLabV3+ dùng conv giãn để giữ chi tiết ở nút thắt. SegFormer thay encoder conv bằng transformer phân cấp. Mask2Former và OneFormer hợp nhất các bài phân đoạn ngữ nghĩa, thực thể và toàn cảnh. Có thể tái dùng cách nạp ảnh và nhãn, rồi điều chỉnh định dạng đầu ra và target theo thư viện.

## Đầu ra của bài

- `outputs/prompt-segmentation-task-picker.md` · Chọn loại phân đoạn và kiến trúc theo tác vụ.
- `outputs/skill-segmentation-mask-inspector.md` · Xem phân bố lớp, thống kê mask, lớp bị thiếu và biên nhòe.

## Bài tập

1. **Dễ.** Viết `bce_dice_loss` cho phân đoạn nhị phân. Trên tập tổng hợp có foreground chiếm 5%, kiểm tra loss kết hợp có hội tụ nhanh hơn chỉ BCE không.
2. **Vừa.** Đổi `nn.Upsample + conv` thành `nn.ConvTranspose2d`. Huấn luyện hai bản trên tập tổng hợp, so mIoU và tìm vị trí nhiễu bàn cờ.
3. **Khó.** Dùng Oxford-IIIT Pets, một phần Cityscapes hoặc tập y khoa. Huấn luyện U-Net sao cho cách mốc `smp.Unet` không quá 2 điểm IoU, báo IoU từng lớp và lớp hưởng lợi nhiều nhất từ Dice.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Phân đoạn ngữ nghĩa | Lớp cho mỗi pixel, vật cùng lớp có thể nhập lại |
| Phân đoạn thực thể | Mặt nạ riêng cho từng đối tượng cùng lớp |
| Phân đoạn toàn cảnh | Lớp mọi pixel và ID riêng cho các vật đếm được |
| Đường tắt U-Net | Ghép tensor encoder và decoder cùng cỡ để giữ chi tiết |
| Conv chuyển vị | Tăng mẫu học được, có thể sinh bàn cờ |
| Dice loss | Một trừ hệ số chồng lấn Dice |
| mIoU | IoU trung bình theo lớp |
| Boundary F1 | F1 dùng trên biên thay vì toàn vùng |

## Đọc thêm

[U-Net: Convolutional Networks for Biomedical Image Segmentation (Ronneberger et al., 2015)](https://arxiv.org/abs/1505.04597) · U-Net gốc, sơ đồ kiến trúc ở trang 2.  
[Fully Convolutional Networks (Long et al., 2015)](https://arxiv.org/abs/1411.4038) · Đưa phân đoạn về mạng tích chập toàn phần.  
[segmentation_models_pytorch](https://github.com/qubvel/segmentation_models.pytorch) · Kiến trúc và loss dùng trong thực tế.  
[iafoss, Unet34 submission with TTA (Kaggle notebook)](https://www.kaggle.com/code/iafoss/unet34-submission-tta-0-699-new-public-lb) · Ví dụ tăng cường lúc kiểm thử với U-Net.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/object-detection-yolo) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/instance-segmentation-mask-rcnn)
