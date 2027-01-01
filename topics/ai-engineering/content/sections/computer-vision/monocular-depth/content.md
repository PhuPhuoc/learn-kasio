---
schema: 1
id: monocular-depth
legacyId: phase-04-computer-vision/26-monocular-depth
title: Ước lượng độ sâu và hình học từ một ảnh
order: 26
numLabel: "26"
durationMin: 60
type: Thực hành và sử dụng
language: Python
prereq: Phase 04, bài 14, 17 và 07
summary: Bản đồ độ sâu là ảnh một kênh biểu diễn khoảng cách đến camera. Encoder
  ảnh lớn cho phép ước lượng từ một khung RGB bằng các dấu hiệu thị giác đã học.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/26-monocular-depth/docs/en.md
---

## Mục tiêu học tập

- Phân biệt độ sâu tương đối và theo mét, phân loại MiDaS, Marigold, Depth Anything và ZoeDepth.
- Dùng Depth Anything để dự đoán độ sâu một ảnh không có hiệu chuẩn trực tiếp.
- Giải thích dấu hiệu phối cảnh, chuyển sắc kết cấu và giả định học được, cũng như giới hạn về scale và vùng bị che.
- Nâng phát hiện 2D thành điểm 3D theo bản đồ depth và nội tham số camera lỗ kim.

## Vấn đề

RGB cho vị trí trên mặt phẳng ảnh. Stereo, LiDAR và time-of-flight đo chiều còn thiếu nhưng thêm chi phí và giới hạn khoảng đo. Monocular depth ước lượng từ một ảnh. Depth Anything khai thác encoder tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*, Marigold đặt bài toán dưới dạng khuếch tán có điều kiện, ZoeDepth hướng tới khoảng cách hệ mét. Khi có depth và nội tham số, ta có thể nâng tâm hộp hoặc mọi pixel trong vùng phát hiện lên 3D để tạo hình học cho AR, robot và phân tích vật cản.

## Khái niệm

### Độ sâu tương đối và độ sâu hệ mét

**Tương đối** cho quan hệ gần–xa, không có đơn vị tuyệt đối. **Theo mét** cố gắng dự đoán khoảng cách tuyệt đối dựa vào hiệu chuẩn hoặc quy mô đã học. MiDaS, Marigold và checkpoint DA3MONO là các ví dụ tương đối; ZoeDepth, UniDepth và Metric3D là các ví dụ độ sâu mét. Họ Depth Anything 3 có nhiều checkpoint, nên đọc nhiệm vụ của đúng bản. Nội tham số lệch có thể tác động lớn đến depth theo mét.

### Mẫu encoder–decoder

```mermaid
flowchart TD
    I["Một ảnh RGB hoặc nhiều góc nhìn"] --> V["ViT trích xuất đặc trưng nhiều mức"]
    V --> D["Head kiểu DPT gộp và tăng độ phân giải"]
    D --> Z["Mỗi pixel một giá trị độ sâu"]
    Z --> P["Nâng điểm với nội tham số camera"]
```

Encoder tiền huấn luyện cung cấp biểu diễn. Decoder gộp, nội suy về độ phân giải ảnh và hồi quy chiều sâu. Giữ encoder cố định là một công thức huấn luyện có thể thử.

### Dấu hiệu độ sâu trong ảnh đơn

Đường song song trong không gian hội tụ trên ảnh. Kết cấu xa có chi tiết nhỏ và dày hơn. Vật gần che vật xa. Cỡ quen thuộc của người hay xe cho mốc scale. Vật xa ngoài trời thường mờ và ngả xanh. Encoder học các tương quan đó từ dữ liệu, cho phép ước lượng kể cả khi không có ground truth 3D cho ảnh đầu vào.

### Giới hạn

Không suy ra duy nhất thang mét khi thiếu hiệu chuẩn hoặc vật chuẩn. Cùng hình chiếu có thể là cốc cách 1 m hoặc một cảnh lớn hơn ở 10 m. Mặt sau ghế bị che chỉ có thể đoán. Gương, kính và tường ít kết cấu có thể cho bản đồ trông hợp lý nhưng sai.

### Depth Anything 3

Bài mô tả encoder DINOv2 ViT và đầu DPT, học từ dữ liệu nhiều góc nhìn. Họ DA3 hướng tới hình học nhất quán từ số lượng ảnh tùy ý, với pose có thể cung cấp hoặc để mô hình ước lượng theo checkpoint. Benchmark bao gồm monocular depth, hình học từ nhiều góc, kết xuất và ước lượng camera.

### Marigold

Marigold (Ke và cộng sự, CVPR 2024) dùng RGB làm điều kiện và độ sâu làm đích của image-to-image diffusion. Tái sử dụng U-Net Stable Diffusion 2 để cho đường biên sắc. Chi phí khoảng 10–50 bước khử nhiễu theo cấu hình thay vì một lượt feed-forward.

### Nội tham số và camera lỗ kim

Cho pixel $(u,v)$ với độ sâu dọc trục camera $ d $, dùng công thức sau để tính $(X,Y,Z)$ trong hệ camera.

$$
\begin{aligned}
f_x, f_y, c_x, c_y &= \text{nội tham số camera} \\
X &= (u - c_x) \cdot d / f_x \\
Y &= (v - c_y) \cdot d / f_y \\
Z &= d
\end{aligned}
$$

Lấy nội tham số từ hiệu chuẩn, metadata nếu đủ hoặc ước lượng như Perspective Fields hay UniDepth. Nếu chỉ cần xem, có thể giả định góc nhìn 60–70° và tâm chiếu ở giữa. Phép dựng theo giả định này không đủ cho đo kích thước chính xác.

### Đánh giá

- **AbsRel** · $\operatorname{mean}(|d_{\rm pred}-d_{\rm gt}|/d_{\rm gt})$, thấp hơn tốt hơn. Bài nêu mốc 0,05–0,1.
- **Delta** · Tỉ lệ pixel có $\max(d_{\rm pred}/d_{\rm gt},d_{\rm gt}/d_{\rm pred})<1.25$, cao hơn tốt hơn. Mốc trong bài trên 0,9.
- Với depth tương đối, chọn phép căn scale và shift tương ứng quy ước của benchmark trước khi đo.

![Chiếu ngược với tâm ảnh ở giữa và tiêu cự 78 px. Hình phải là lát nhìn X–Z của cloud.](assets/depth-sweep.png)

*Chiếu ngược với tâm ảnh ở giữa và tiêu cự 78 px. Hình phải là lát nhìn X–Z của cloud.*

## Thực hành

### Bước 1. Thước đo depth

```python
import torch

def abs_rel_error(pred, target, mask=None):
    if mask is not None:
        pred = pred[mask]
        target = target[mask]
    return (torch.abs(pred - target) / target.clamp(min=1e-6)).mean().item()


def delta_accuracy(pred, target, threshold=1.25, mask=None):
    if mask is not None:
        pred = pred[mask]
        target = target[mask]
    ratio = torch.maximum(pred / target.clamp(min=1e-6), target / pred.clamp(min=1e-6))
    return (ratio < threshold).float().mean().item()
```

Loại depth 0, NaN và giá trị bão hòa trước khi đo.

### Bước 2. Căn scale và shift

Fit bình phương tối thiểu `a * pred + b = target` trên pixel hợp lệ.

```python
def align_scale_shift(pred, target, mask=None):
    if mask is not None:
        p = pred[mask]
        t = target[mask]
    else:
        p = pred.flatten()
        t = target.flatten()
    A = torch.stack([p, torch.ones_like(p)], dim=1)
    coeffs, *_ = torch.linalg.lstsq(A, t.unsqueeze(-1))
    a, b = coeffs[:2, 0]
    return a * pred + b
```

Căn chỉnh trước AbsRel khi đánh giá checkpoint tương đối như MiDaS, nếu benchmark cho phép.

### Bước 3. Nâng thành đám mây điểm

```python
import numpy as np

def depth_to_point_cloud(depth, intrinsics):
    H, W = depth.shape
    fx, fy, cx, cy = intrinsics
    v, u = np.meshgrid(np.arange(H), np.arange(W), indexing="ij")
    z = depth
    x = (u - cx) * z / fx
    y = (v - cy) * z / fy
    return np.stack([x, y, z], axis=-1)


depth = np.random.uniform(0.5, 4.0, (240, 320))
intr = (320.0, 320.0, 160.0, 120.0)
pc = depth_to_point_cloud(depth, intr)
print(f"point cloud shape: {pc.shape}  (H, W, 3)")
```

Có thể xuất .ply rồi mở trong MeshLab hoặc CloudCompare.

### Bước 4. Kiểm tra trên cảnh tổng hợp

```python
def synthetic_depth(size=96):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    # Floor: linear gradient from near (top) to far (bottom)
    depth = 1.0 + (yy / size) * 4.0
    # Box in the middle: closer
    mask = (np.abs(xx - size / 2) < size / 6) & (np.abs(yy - size * 0.6) < size / 6)
    depth[mask] = 2.0
    return depth.astype(np.float32)


gt = torch.from_numpy(synthetic_depth(96))
pred = gt + 0.3 * torch.randn_like(gt)  # simulated prediction
aligned = align_scale_shift(pred, gt)
print(f"before align  absRel = {abs_rel_error(pred, gt):.3f}")
print(f"after align   absRel = {abs_rel_error(aligned, gt):.3f}")
```

### Bước 5. Ví dụ Depth Anything V2

```python
import numpy as np
from transformers import pipeline
from PIL import Image

pipe = pipeline(task="depth-estimation", model="depth-anything/Depth-Anything-V2-Large-hf")

image = Image.open("street.jpg").convert("RGB")
out = pipe(image)
depth_np = np.array(out["depth"])
```

`out["depth"]` là ảnh PIL mức xám dùng xem. Để tính số cần dữ liệu depth thực từ đầu ra mô hình. Depth Anything 3 có gói `depth_anything_3` riêng. Ví dụ nạp checkpoint tương đối bằng `DepthAnything3.from_pretrained("depth-anything/DA3MONO-LARGE")` rồi đọc `model.inference(images).depth` dạng `[N,H,W]`.

## Áp dụng

Chọn DA3 hoặc MiDaS cho depth tương đối, Marigold khi ưu tiên biên sắc, UniDepth khi cần depth mét kèm nội tham số và ZoeDepth làm mốc metric. Pipeline nhận RGB, dự đoán depth, chạy detector, lấy depth ở tâm hoặc vùng hộp rồi tái chiếu điểm, ghép cloud nếu có. Dùng cho AR che khuất, lập kế hoạch đường đi và ước lượng kích thước. Bài nêu mốc khoảng 30 fps với Depth Anything V2 Small INT8 tại 518 × 518 trên GPU tiêu dùng.

## Đầu ra của bài

- `outputs/prompt-depth-model-picker.md` · Chọn mô hình theo độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, tương đối/met và loại cảnh.
- `outputs/skill-depth-to-pointcloud.md` · Chiếu bản đồ sâu sang cloud và xuất .ply với nội tham số phù hợp.

## Bài tập

1. **Dễ.** Chạy Depth Anything V2 trên 10 ảnh bàn làm việc, lưu PNG xám. Tìm một vật có độ sâu trông sai và giải thích dấu hiệu nào thất bại.
2. **Vừa.** Dùng RGB và depth V2 tạo cloud, xem bằng open3d. So một cảnh trong nhà và một ngoài trời.
3. **Khó.** Chụp năm cặp ảnh chỉ khác vị trí một vật, ví dụ chai dịch gần 30 cm. Dùng UniDepth đo chênh mét dự đoán so với dịch chuyển thật.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Monocular depth | Ước lượng độ sâu từ một ảnh RGB |
| Depth tương đối | Quan hệ gần–xa chưa có đơn vị |
| Depth mét | Ước lượng khoảng cách tuyệt đối |
| AbsRel | Sai số tương đối tuyệt đối trung bình |
| Delta | Tỉ lệ pixel đạt ngưỡng tỉ số 1,25 |
| Camera lỗ kim | Mô hình dùng fx, fy, cx, cy để tái chiếu |
| DPT | Đầu dự đoán dày đặc từ đặc trưng nhiều mức |
| DINOv2 | Encoder tự giám sát dùng làm backbone depth |

## Đọc thêm

[Depth Anything V3 paper page](https://depth-anything.github.io/) · Trang dự án Depth Anything và các checkpoint.  
[Marigold (Ke et al., CVPR 2024)](https://marigoldmonodepth.github.io/) · Ước lượng depth bằng diffusion.  
[UniDepth (Piccinelli et al., 2024)](https://arxiv.org/abs/2403.18913) · Depth mét kèm nội tham số.  
[MiDaS v3.1 (Intel ISL)](https://github.com/isl-org/MiDaS) · Mốc depth tương đối.  
[DINOv3 blog post (Meta)](https://ai.meta.com/blog/dinov3-self-supervised-vision-model/) · Họ encoder DINOv3.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/vision-language-models) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/multi-object-tracking)
