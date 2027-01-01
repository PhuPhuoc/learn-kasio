---
schema: 1
id: keypoint-pose
legacyId: phase-04-computer-vision/21-keypoint-pose
title: Phát hiện điểm mốc và ước lượng tư thế
order: 21
numLabel: "21"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 04, bài 06–07
summary: Tư thế là tập điểm mốc có thứ tự. Ta có thể tìm từng điểm bằng cách hồi
  quy bản đồ nhiệt.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/21-keypoint-pose/docs/en.md
---

## Mục tiêu học tập

- Phân biệt pose top-down và bottom-up, chọn theo bối cảnh.
- Học $K$ heatmap đích dạng Gaussian và đọc tọa độ khi suy luận.
- Giải thích Part Affinity Fields và cách ghép điểm thành từng cá thể.
- Đọc đầu ra MediaPipe Pose hoặc MMPose.

## Vấn đề

Điểm mốc gồm 17 khớp người theo COCO, 68 hoặc 478 điểm mặt, 21 điểm tay, điểm động vật, điểm trên vật cho robot và mốc giải phẫu. Mỗi bài xác định $K $ điểm có ý nghĩa rồi trả tọa độ $(x,y)$. Tư thế phục vụ motion capture, thể thao, fitness, cử chỉ, hoạt hình, thử đồ AR và robot gắp vật. Pose 2D đã phổ biến; suy tư thế 3D từ một camera khó hơn. Xử lý một người trong khoảng 20 ms và đám đông 30 fps là hai bài có yêu cầu kiến trúc khác nhau.

## Khái niệm

### Top-down và bottom-up

```mermaid
flowchart TD
    X["Ảnh"] --> A["Top-down: phát hiện từng người"]
    A --> B["Cắt hộp rồi dự đoán khớp riêng"]
    X --> C["Bottom-up: dự đoán mọi khớp cùng lúc"]
    C --> D["Dùng trường liên kết để ghép thành từng người"]
```

Top-down như HRNet, ViTPose thường có accuracy tốt, chi phí head tăng theo số người. Bottom-up như OpenPose, HigherHRNet có một lượt dự đoán toàn ảnh; bước ghép vẫn phụ thuộc số ứng viên, nhưng thường phù hợp đám đông.

### Hồi quy heatmap

Mỗi điểm mốc có một heatmap $H\times W$. Đích Gaussian đạt cực đại tại tọa độ thật.

$$
\text{target}[k, y, x] = \exp\left(-\frac{(x - \mathit{cx}_k)^2 + (y - \mathit{cy}_k)^2}{2 \sigma^2}\right)
$$

Khi suy luận lấy argmax. Bản đồ đặc trưng conv tự nhiên khớp bố cục đầu ra. Gaussian cho mức phạt thay đổi trơn theo sai lệch nhỏ.

### Định vị dưới mức pixel

Argmax trả tọa độ nguyên. Fit parabol 1D quanh cực đại, hoặc dịch về láng giềng có đáp ứng cao hơn theo `dx = 0.25 * (heatmap[y, x+1] - heatmap[y, x-1])` và tương tự với `dy`.

### Part Affinity Fields

PAF của OpenPose biểu diễn kết nối khớp, ví dụ vai trái tới khuỷu trái, bằng trường hai kênh chứa vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đơn vị.

Lấy mẫu dọc đoạn nối một cặp ứng viên, tính tích vô hướng giữa PAF và hướng đoạn ở mỗi điểm rồi cộng. Điểm tích phân cao gợi ý cặp thuộc cùng chi. Có thể ghép nhiều người mà không cần cắt từng hộp.

### Điểm mốc COCO

COCO có 17 điểm mỗi người. PCK đếm điểm nằm trong ngưỡng khoảng cách. OKS điều chỉnh khoảng cách theo cỡ vật và độ khó từng khớp. COCO dùng OKS để tính AP cho pose, tương tự vai trò IoU trong detector.

### Hai chiều và ba chiều

Pose 2D trả tọa độ ảnh. Pose 3D trả tọa độ camera hoặc thế giới. Có thể nâng dự đoán 2D lên 3D kiểu VideoPose3D, hồi quy hoặc fit pose từ ảnh như PyMAF và các mô hình họ MHFormer, hoặc dùng nhiều camera như CMU Panoptic để xây ground truth.

![Gaussian tính ở tâm subpixel (5,45; 4,25); vòng xanh là pixel cực đại của lưới.](assets/cv3-pose-heatmap.png)

*Gaussian tính ở tâm subpixel (5,45; 4,25); vòng xanh là pixel cực đại của lưới.*

## Thực hành

### Bước 1. Đích Gaussian

```python
import numpy as np
import torch

def gaussian_heatmap(size, cx, cy, sigma=2.0):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    return np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * sigma ** 2)).astype(np.float32)

hm = gaussian_heatmap(64, 32, 32, sigma=2.0)
print(f"peak: {hm.max():.3f} at ({hm.argmax() % 64}, {hm.argmax() // 64})")
```

Chồng heatmap từng điểm theo trục kênh.

### Bước 2. Head điểm mốc nhỏ

Mạng kiểu U-Net trả $K$ kênh heatmap.

```python
import torch.nn as nn
import torch.nn.functional as F

class TinyKeypointNet(nn.Module):
    def __init__(self, num_keypoints=4, base=16):
        super().__init__()
        self.down1 = nn.Sequential(nn.Conv2d(3, base, 3, 2, 1), nn.ReLU(inplace=True))
        self.down2 = nn.Sequential(nn.Conv2d(base, base * 2, 3, 2, 1), nn.ReLU(inplace=True))
        self.mid = nn.Sequential(nn.Conv2d(base * 2, base * 2, 3, 1, 1), nn.ReLU(inplace=True))
        self.up1 = nn.ConvTranspose2d(base * 2, base, 2, 2)
        self.up2 = nn.ConvTranspose2d(base, num_keypoints, 2, 2)

    def forward(self, x):
        h1 = self.down1(x)
        h2 = self.down2(h1)
        h3 = self.mid(h2)
        u1 = self.up1(h3)
        return self.up2(u1)
```

Đầu vào `(N,3,H,W)`, đầu ra `(N,K,H,W)`. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* MSE trên từng ô so với Gaussian.

### Bước 3. Lấy tọa độ khi suy luận

```python
def heatmap_to_coords(heatmaps):
    """
    heatmaps: (N, K, H, W)
    returns:  (N, K, 2) float coordinates in image pixels
    """
    N, K, H, W = heatmaps.shape
    hm = heatmaps.reshape(N, K, -1)
    idx = hm.argmax(dim=-1)
    ys = (idx // W).float()
    xs = (idx % W).float()
    return torch.stack([xs, ys], dim=-1)

coords = heatmap_to_coords(torch.randn(2, 4, 32, 32))
print(f"coords: {coords.shape}")  # (2, 4, 2)
```

Tìm argmax rồi tinh chỉnh quanh đỉnh nếu cần tọa độ dưới mức pixel.

### Bước 4. Dữ liệu tổng hợp

```python
def make_synthetic_sample(size=64):
    img = np.ones((3, size, size), dtype=np.float32)
    rng = np.random.default_rng()
    kps = rng.integers(8, size - 8, size=(4, 2))
    for cx, cy in kps:
        img[:, cy - 2:cy + 2, cx - 2:cx + 2] = 0.0
    hms = np.stack([gaussian_heatmap(size, cx, cy) for cx, cy in kps])
    return img, hms, kps
```

Vẽ bốn điểm trên nền trắng, bài đủ nhỏ để thử với một mô hình gọn.

### Bước 5. Huấn luyện

```python
model = TinyKeypointNet(num_keypoints=4)
opt = torch.optim.Adam(model.parameters(), lr=3e-3)

for step in range(200):
    batch = [make_synthetic_sample() for _ in range(16)]
    imgs = torch.from_numpy(np.stack([b[0] for b in batch]))
    hms = torch.from_numpy(np.stack([b[1] for b in batch]))
    pred = model(imgs)
    # Upsample pred to full resolution
    pred = F.interpolate(pred, size=hms.shape[-2:], mode="bilinear", align_corners=False)
    loss = F.mse_loss(pred, hms)
    opt.zero_grad(); loss.backward(); opt.step()
```

## Áp dụng

MediaPipe Pose có runtime web và mobile độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* thấp. MMPose cung cấp nhiều kiến trúc và checkpoint. YOLOv8-pose chạy một lượt để ước lượng pose nhiều người. Các hướng pose từ vựng mở dùng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* để chỉ loại vật hoặc tập điểm mốc.

## Đầu ra của bài

- `outputs/prompt-pose-stack-picker.md` · Chọn MediaPipe, YOLOv8-pose, HRNet hay ViTPose theo độ trễ, đám đông và yêu cầu 2D/3D.
- `outputs/skill-heatmap-to-coords.md` · Đổi heatmap sang tọa độ dưới mức pixel.

## Bài tập

1. **Dễ.** Huấn luyện trên tập bốn điểm, báo sai số L2 trung bình sau 200 bước.
2. **Vừa.** Fit parabol 1D theo x và y quanh argmax. Báo chênh độ chính xác so với tọa độ nguyên.
3. **Khó.** Tạo ảnh tổng hợp với hai bản của mẫu bốn điểm mỗi ảnh. Học bottom-up có PAF để ghép điểm theo cá thể và đánh giá OKS.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Keypoint | Mốc có thứ tự như khớp, góc hoặc điểm đặc trưng |
| Pose | Tập điểm mốc của một thực thể |
| Top-down | Detector trước, pose theo từng crop |
| Bottom-up | Tìm khớp chung rồi ghép thành người |
| Heatmap | Lưới H × W có đỉnh tại điểm cần đo |
| PAF | Trường vector hai kênh biểu diễn hướng đoạn nối khớp |
| OKS | Độ tương tự điểm mốc có chuẩn hóa |
| HRNet | Mạng giữ đặc trưng độ phân giải cao qua nhiều tầng |

## Đọc thêm

[OpenPose (Cao et al., 2017)](https://arxiv.org/abs/1812.08008) · OpenPose và trường liên kết.  
[HRNet (Sun et al., 2019)](https://arxiv.org/abs/1902.09212) · Kiến trúc HRNet giữ độ phân giải cao.  
[ViTPose (Xu et al., 2022)](https://arxiv.org/abs/2204.12484) · Dùng ViT làm backbone cho pose.  
[MediaPipe Pose](https://developers.google.com/mediapipe/solutions/vision/pose_landmarker) · Pose Landmarker của MediaPipe.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/image-retrieval-metric) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/3d-gaussian-splatting)
