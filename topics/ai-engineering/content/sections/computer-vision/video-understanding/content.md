---
schema: 1
id: video-understanding
legacyId: phase-04-computer-vision/12-video-understanding
title: Hiểu video — Mô hình hóa thời gian
order: 12
numLabel: "12"
durationMin: 45
type: Lý thuyết và thực hành
language: Python
prereq: Phase 04, bài 03–04
summary: Một video gồm các ảnh và chuyển động nối chúng. Có thể coi thời gian là
  trục tích chập, chuỗi token attention hoặc trục để gộp đặc trưng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/12-video-understanding/docs/en.md
---

## Mục tiêu học tập

- So 2D + pooling, conv 3D và transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* không gian–thời gian về chi phí, chất lượng.
- Viết lấy mẫu khung hình, temporal pooling và baseline 2D + pool.
- Hiểu vì sao inflation của I3D tái dùng trọng số ImageNet và khác gì conv tách (2+1)D.
- Đọc Kinetics-400/600, UCF101, Something-Something V2 và accuracy top-1 cấp clip/video.

## Vấn đề

Video 30 giây ở 30 fps có 900 ảnh. Chạy bộ phân loại ảnh rồi tổng hợp có thể đủ nếu dấu hiệu nhìn thấy ở hầu hết khung, như một số video nấu ăn hay thể thao. Hành động “đẩy từ trái sang phải” phụ thuộc thứ tự khung và chuyển động, nên từng ảnh riêng lẻ thiếu thông tin. Kiến trúc cần quyết định mô hình hóa thời gian ở đâu và theo cách nào. Quyết định đó chi phối chi phí, nguồn trọng số tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* và tập dữ liệu.

## Khái niệm

### Ba họ kiến trúc

```mermaid
flowchart TD
    V["Clip gồm T khung"]
    V --> A["CNN 2D từng khung rồi gộp"]
    V --> B["Conv 3D qua T, H, W"]
    V --> C["Attention trên token không gian–thời gian"]
    A & B & C --> D["Logits hành động"]
```

### 2D + pooling

Chạy ResNet, EfficientNet hoặc ViT riêng trên từng khung lấy mẫu, gộp vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* bằng trung bình, max hay attention pooling rồi phân loại. Dễ triển khai, dùng được trọng số ImageNet và tốn gần $T$ lần xử lý một ảnh. Gộp trung bình hay max không phụ thuộc thứ tự, nên mở và đóng cửa có thể giống nhau. Thích hợp cho baseline, dữ liệu ít và tác vụ dựa vào diện mạo.

### Conv 3D

C3D, I3D và SlowFast tính trên cả $(T,H,W)$. I3D lặp kernel 3 × 3 dọc trục thời gian để được 3 × 3 × 3. Tái dùng trọng số ảnh, học chuyển động trực tiếp, nhưng kernel thời gian dài 3 có thể tốn khoảng 3 lần FLOP so với xử lý từng khung. Chuyển động xa cần tháp đặc trưng hoặc luồng kép. Phù hợp với các lớp chuyển động trong Kinetics hoặc Something-Something V2.

### Transformer không gian–thời gian

TimeSformer, ViViT, Video Swin và VideoMAE biến clip thành token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* patch theo không gian và thời gian.

- **Joint** attention trên toàn bộ token, chi phí bậc hai theo tích số token thời gian và không gian.
- **Divided** tách attention thời gian và không gian trong một khối, giảm chi phí.
- **Factorised** luân phiên attention thời gian và không gian qua các khối.

Mô hình có thể chuyển trọng số từ ViT bằng inflation, dùng attention thưa cho ngữ cảnh dài và đạt chất lượng cao trên tập lớn, kể cả video–văn bản. Cần chọn dạng attention để độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và bộ nhớ vừa ngân sách.

### Lấy mẫu khung

Clip 10 giây, 30 fps có 300 khung. Lấy đều $T $ khung thường dùng cho 2D + pool. Lấy cửa sổ liên tiếp ngẫu nhiên giữ chuyển động cục bộ cho conv 3D. Multi-clip lấy nhiều cửa sổ, phân loại riêng rồi trung bình lúc kiểm thử. $ T $ thường bằng 8, 16, 32 hoặc 64. Tăng $ T$ giữ nhiều tín hiệu hơn và tốn thêm tính toán.

### Đánh giá

Báo top-k **cấp clip** với một mẫu $T$ khung và **cấp video** với trung bình nhiều clip. Ví dụ 78% clip và 82% video hưởng lợi nhiều từ gộp khi kiểm thử. 80% và 81% cho thấy độ ổn định trên từng clip tốt hơn.

### Dữ liệu phổ biến

Kinetics-400/600/700 cung cấp hàng trăm nghìn clip hành động từ YouTube, một số URL có thể hỏng. Something-Something V2 nhấn mạnh hướng và quan hệ chuyển động. UCF-101 và HMDB-51 nhỏ hơn. AVA còn yêu cầu định vị hành động theo không gian lẫn thời gian.

![Cùng T khung, vị trí xử lý thời gian quyết định độ nhạy với thứ tự và chi phí.](assets/v4-video-temporal.png)

*Cùng T khung, vị trí xử lý thời gian quyết định độ nhạy với thứ tự và chi phí.*

## Thực hành

### Bước 1. Bộ lấy mẫu

```python
import numpy as np

def sample_uniform(num_frames_total, T):
    if num_frames_total <= T:
        return list(range(num_frames_total)) + [num_frames_total - 1] * (T - num_frames_total)
    step = num_frames_total / T
    return [int(i * step) for i in range(T)]


def sample_dense(num_frames_total, T, rng=None):
    rng = rng or np.random.default_rng()
    if num_frames_total <= T:
        return list(range(num_frames_total)) + [num_frames_total - 1] * (T - num_frames_total)
    start = int(rng.integers(0, num_frames_total - T + 1))
    return list(range(start, start + T))
```

Cả hai cách trả $T$ chỉ số để cắt tensor video.

### Bước 2. Baseline 2D + pool

ResNet-18 chạy theo khung rồi trung bình đặc trưng và phân loại.

```python
import torch
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

class FramePool(nn.Module):
    def __init__(self, num_classes=400, pretrained=True):
        super().__init__()
        weights = ResNet18_Weights.IMAGENET1K_V1 if pretrained else None
        backbone = resnet18(weights=weights)
        self.features = nn.Sequential(*(list(backbone.children())[:-1]))  # global avg pool kept
        self.head = nn.Linear(512, num_classes)

    def forward(self, x):
        # x: (N, T, 3, H, W)
        N, T = x.shape[:2]
        x = x.view(N * T, *x.shape[2:])
        feats = self.features(x).view(N, T, -1)
        pooled = feats.mean(dim=1)
        return self.head(pooled)

model = FramePool(num_classes=10)
x = torch.randn(2, 8, 3, 224, 224)
print(f"output: {model(x).shape}")
print(f"params: {sum(p.numel() for p in model.parameters()):,}")
```

Khoảng 11 triệu tham số và dùng được trọng số ImageNet. Với tác vụ nặng về diện mạo, baseline có thể chỉ kém mô hình 3D 5–10 điểm, có khi cao hơn nếu backbone ảnh mạnh hơn.

### Bước 3. Nâng kernel 2D lên 3D theo I3D

```python
def inflate_2d_to_3d(conv2d, time_kernel=3):
    out_c, in_c, kh, kw = conv2d.weight.shape
    weight_3d = conv2d.weight.data.unsqueeze(2)  # (out, in, 1, kh, kw)
    weight_3d = weight_3d.repeat(1, 1, time_kernel, 1, 1) / time_kernel
    conv3d = nn.Conv3d(in_c, out_c, kernel_size=(time_kernel, kh, kw),
                        padding=(time_kernel // 2, conv2d.padding[0], conv2d.padding[1]),
                        stride=(1, conv2d.stride[0], conv2d.stride[1]),
                        bias=False)
    conv3d.weight.data = weight_3d
    return conv3d

conv2d = nn.Conv2d(3, 64, kernel_size=3, padding=1, bias=False)
conv3d = inflate_2d_to_3d(conv2d, time_kernel=3)
print(f"2D weight shape:  {tuple(conv2d.weight.shape)}")
print(f"3D weight shape:  {tuple(conv3d.weight.shape)}")
x = torch.randn(1, 3, 8, 56, 56)
print(f"3D output shape:  {tuple(conv3d(x).shape)}")
```

Chia trọng số đã lặp cho `time_kernel` để giữ gần thang kích hoạt, giúp thống kê BN ổn định lúc đầu.

### Bước 4. Conv tách (2+1)D

Tách conv 3D thành 2D không gian rồi 1D thời gian. Giữ trường tiếp nhận và thêm phi tuyến giữa hai phép, có thể kiểm soát số tham số qua độ rộng trung gian.

```python
class Conv2Plus1D(nn.Module):
    def __init__(self, in_c, out_c, kernel_size=3):
        super().__init__()
        mid_c = (in_c * out_c * kernel_size * kernel_size * kernel_size) \
                // (in_c * kernel_size * kernel_size + out_c * kernel_size)
        self.spatial = nn.Conv3d(in_c, mid_c, kernel_size=(1, kernel_size, kernel_size),
                                 padding=(0, kernel_size // 2, kernel_size // 2), bias=False)
        self.bn = nn.BatchNorm3d(mid_c)
        self.act = nn.ReLU(inplace=True)
        self.temporal = nn.Conv3d(mid_c, out_c, kernel_size=(kernel_size, 1, 1),
                                  padding=(kernel_size // 2, 0, 0), bias=False)

    def forward(self, x):
        return self.temporal(self.act(self.bn(self.spatial(x))))

c = Conv2Plus1D(3, 64)
x = torch.randn(1, 3, 8, 56, 56)
print(f"(2+1)D output: {tuple(c(x).shape)}")
```

R(2+1)D thay các conv 3 × 3 trong các khối ResNet bằng khối tách này.

## Áp dụng

`torchvision.models.video` có R(2+1)D, MViT và Swin3D với trọng số Kinetics. `pytorchvideo` có model zoo, bộ nạp và transform cho Kinetics, SSv2 và AVA. Với video–ngôn ngữ, xem các mô hình VideoLLaMA, InternVideo và encoder video như VideoMAE.

## Đầu ra của bài

- `outputs/prompt-video-architecture-picker.md` · Chọn 2D + pool, I3D, (2+1)D hoặc transformer theo tín hiệu, dữ liệu và chi phí.
- `outputs/skill-frame-sampler-auditor.md` · Dò lệch chỉ số, lấy mẫu thiếu đều khi `num_frames<T` và crop làm sai tỉ lệ.

## Bài tập

1. **Dễ.** Ước lượng FLOP của FramePool $T=8 $ và ResNet 3D kiểu I3D cùng $ T=8$. Giải thích khi nào 2D + pool rẻ hơn 3–5 lần.
2. **Vừa.** Sinh clip bóng di chuyển, nhãn theo hướng trái–phải, phải–trái hoặc chéo lên. Huấn luyện FramePool. Kiểm tra accuracy có gần đoán ngẫu nhiên khi khung tĩnh mang thông tin giống nhau không.
3. **Khó.** Dựng R(2+1)D-18 bằng cách thay conv ResNet-18 bằng `Conv2Plus1D`. Khởi tạo conv đầu từ ResNet-18 ImageNet theo phương pháp inflation. Học trên tập bài 2 và so với FramePool.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| 2D + pool | Trích xuất theo khung và gộp theo thời gian |
| Conv 3D | Kernel chạy trên $(T,H,W)$ |
| Inflation | Lặp trọng số 2D theo thời gian rồi chia độ dài kernel |
| (2+1)D | Tách xử lý không gian và thời gian |
| Divided attention | Attention theo thời gian và không gian thành hai phép |
| Clip | Đoạn con gồm $T$ khung |
| Accuracy clip/video | Đánh giá một clip hoặc trung bình nhiều clip của video |
| Kinetics | Bộ dữ liệu tiền huấn luyện hành động với 400–700 lớp |

## Đọc thêm

[I3D: Quo Vadis, Action Recognition (Carreira & Zisserman, 2017)](https://arxiv.org/abs/1705.07750) · Inflation và bộ Kinetics.  
[R(2+1)D: A Closer Look at Spatiotemporal Convolutions (Tran et al., 2018)](https://arxiv.org/abs/1711.11248) · Conv tách R(2+1)D.  
[TimeSformer: Is Space-Time Attention All You Need? (Bertasius et al., 2021)](https://arxiv.org/abs/2102.05095) · Transformer video TimeSformer.  
[VideoMAE (Tong et al., 2022)](https://arxiv.org/abs/2203.12602) · Tiền huấn luyện bằng autoencoder che vùng trên video.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/stable-diffusion) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/3d-vision-nerf)
