---
schema: 1
id: 3d-vision-nerf
legacyId: phase-04-computer-vision/13-3d-vision-nerf
title: Thị giác 3D — Đám mây điểm và NeRF
order: 13
numLabel: "13"
durationMin: 45
type: Lý thuyết và thực hành
language: Python
prereq: Phase 04, bài 03 và Phase 01, bài 12
summary: Cảm biến trả đám mây điểm. NeRF học một trường thể tích. Cả hai biểu
  diễn vật và vị trí trong không gian.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/13-3d-vision-nerf/docs/en.md
---

## Mục tiêu học tập

- Phân biệt biểu diễn 3D tường minh như point cloud, mesh, voxel với biểu diễn ẩn như SDF và NeRF.
- Giải thích hàm đối xứng trong PointNet giúp xử lý tập điểm bất biến theo hoán vị.
- Theo dõi lượt xuôi NeRF từ dựng tia, mã hóa vị trí, MLP mật độ và màu đến kết xuất thể tích.
- Dùng nerfstudio hoặc instant-ngp để tái dựng từ một nhóm ảnh biết pose.

## Vấn đề

Camera trả ảnh 2D, LiDAR trả tập điểm 3D không thứ tự, còn structure-from-motion cho tập điểm thưa. NeRF dựng cảnh hoàn chỉnh từ các ảnh đã biết tư thế camera. Các dữ liệu này cần cách xử lý khác tensor ảnh dày. Robot cần 3D để gắp, tránh vật cản và định hướng. AR/VR, ghi nhận hiện trạng công trình và tái dựng bất động sản cũng cần biết hình học và phần bị che. Đám mây điểm là dữ liệu cảm biến, còn NeRF, Gaussian splatting và SDF thần kinh là cách học biểu diễn cảnh.

## Khái niệm

### Đám mây điểm

Tập gồm $N $ điểm trong $\mathbb R^3$, có thể kèm màu, cường độ hoặc pháp tuyến.

```
cloud = [
  (x1, y1, z1, r1, g1, b1),
  (x2, y2, z2, r2, g2, b2),
  ...
  (xN, yN, zN, rN, gN, bN),
]
```

Tập không có lưới hay kết nối, số điểm có thể thay đổi. PointNet (Qi và cộng sự, 2017) dùng cùng MLP cho từng điểm rồi gộp bằng max đối xứng để có vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* kích thước cố định, độc lập thứ tự.

$$
f(P) = \max_{p \in P} \mathop{\mathrm{MLP}}(p)
$$

PointNet++ và Point Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* thêm lấy mẫu phân cấp và tổng hợp cục bộ, vẫn cần đối xử đúng với thứ tự tập điểm.

### Kiến trúc PointNet

```mermaid
flowchart TD
    P["N điểm (x, y, z)"] --> A["MLP chung 64, 64"]
    A --> B["MLP chung 64, 128, 1024"]
    B --> M["Max pool qua N điểm"]
    M --> F["Vector toàn cục 1024 chiều"]
    F --> C["MLP cho logits lớp"]
```

MLP chung chạy độc lập trên từng điểm, có thể thực hiện bằng conv 1 × 1 trên trục điểm.

### Trường bức xạ thần kinh

NeRF (Mildenhall và cộng sự, 2020) lưu cảnh trong trọng số MLP. Ánh xạ vị trí và hướng nhìn $(x,y,z,\theta,\phi)$ sang mật độ $\sigma$ và màu RGB.

Để kết xuất pixel $(u,v)$, bắn tia từ camera qua pixel, lấy mẫu tại $ t_1,\ldots,t_N $ và truy vấn MLP ở mỗi điểm. Ghép màu theo độ đục $ 1-\exp(-\sigma\,\Delta t)$ và lượng ánh sáng còn truyền tới mẫu. Tổng có trọng số cho màu pixel.

So kết xuất với ảnh thật rồi lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* qua phép ghép tia để học MLP. Dữ liệu giám sát là ảnh và camera pose, không cần nhãn hình học 3D trực tiếp.

### Mã hóa vị trí

MLP trên tọa độ thô thiên về tần số thấp. Mã hóa Fourier cho mạng các thành phần chi tiết cao tần.

$$
\gamma(p) = \left(\sin(2^0 \pi p), \cos(2^0 \pi p), \sin(2^1 \pi p), \cos(2^1 \pi p), \ldots\right)
$$

Thường dùng tới $L=10$ mức. Ý tưởng sin/cos tương tự embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* vị trí transformer và thời gian diffusion.

### Kết xuất thể tích

$$
\begin{aligned}
C(r) &= \sum_i T_i \left(1 - \exp(-\sigma_i \delta_i)\right) c_i \\[4pt]
T_i &= \exp\left(-\sum_{j<i} \sigma_j \delta_j\right) \\
\delta_i &= t_{i+1} - t_i
\end{aligned}
$$

$T_i $ là độ truyền qua trước điểm $ i $. $ 1-\exp(-\sigma_i\delta_i)$ là độ đục tại mẫu. $ c_i $ là màu và $\delta_i$ là khoảng cách đến mẫu kế. Ghép dọc tia theo các trọng số này.

### Các hướng phát triển sau NeRF

NeRF thuần có thể học hàng giờ và kết xuất mất giây mỗi ảnh. Instant-NGP (2022) dùng mã hóa lưới hash nhiều độ phân giải để tăng tốc. Mip-NeRF 360 xử lý cảnh không giới hạn và aliasing. 3D Gaussian Splatting (2023) dùng hàng triệu Gaussian, học trong vài phút ở một số cấu hình và kết xuất thời gian thực. Mô hình ghép màu theo góc nhìn vẫn hữu ích khi chuyển giữa các phương pháp.

### Tập dữ liệu

- **ShapeNet** · Mô hình CAD 3D cho phân loại và phân đoạn.
- **ScanNet** · Bản quét trong nhà cho phân đoạn.
- **KITTI** · LiDAR ngoài trời.
- **NeRF Synthetic / Blended MVS** · Ảnh có pose cho sinh góc nhìn.
- **Mip-NeRF 360** · Cảnh thật không giới hạn.

![Bắn một tia qua pixel, truy vấn mật độ và màu tại các mẫu rồi ghép theo độ truyền qua.](assets/nerf-rays.png)

*Bắn một tia qua pixel, truy vấn mật độ và màu tại các mẫu rồi ghép theo độ truyền qua.*

## Thực hành

### Bước 1. Bộ phân loại PointNet

```python
import torch
import torch.nn as nn

class PointNet(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.mlp1 = nn.Sequential(
            nn.Conv1d(3, 64, 1),    nn.BatchNorm1d(64),   nn.ReLU(inplace=True),
            nn.Conv1d(64, 64, 1),   nn.BatchNorm1d(64),   nn.ReLU(inplace=True),
        )
        self.mlp2 = nn.Sequential(
            nn.Conv1d(64, 128, 1),  nn.BatchNorm1d(128),  nn.ReLU(inplace=True),
            nn.Conv1d(128, 1024, 1), nn.BatchNorm1d(1024), nn.ReLU(inplace=True),
        )
        self.head = nn.Sequential(
            nn.Linear(1024, 512),   nn.BatchNorm1d(512),  nn.ReLU(inplace=True),
            nn.Dropout(0.3),
            nn.Linear(512, 256),    nn.BatchNorm1d(256),  nn.ReLU(inplace=True),
            nn.Dropout(0.3),
            nn.Linear(256, num_classes),
        )

    def forward(self, x):
        # x: (N, 3, num_points) — transposed for Conv1d
        x = self.mlp1(x)
        x = self.mlp2(x)
        x = torch.max(x, dim=-1)[0]       # (N, 1024)
        return self.head(x)

pts = torch.randn(4, 3, 1024)
net = PointNet(num_classes=10)
print(f"output: {net(pts).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Bài gốc nêu cấu hình khoảng 1,6 triệu tham số, chạy với 1.024 điểm mỗi đám mây.

### Bước 2. Mã hóa vị trí

```python
def positional_encoding(x, L=10):
    """
    x: (..., D) -> (..., D * 2 * L)
    """
    freqs = 2.0 ** torch.arange(L, dtype=x.dtype, device=x.device)
    args = x.unsqueeze(-1) * freqs * 3.141592653589793
    sinc = torch.cat([args.sin(), args.cos()], dim=-1)
    return sinc.reshape(*x.shape[:-1], -1)

x = torch.randn(5, 3)
y = positional_encoding(x, L=10)
print(f"input:  {x.shape}")
print(f"encoded: {y.shape}     # (5, 60)")
```

Hệ số `2^l * pi` cho tần số tăng dần.

### Bước 3. MLP TinyNeRF

```python
class TinyNeRF(nn.Module):
    def __init__(self, L_pos=10, L_dir=4, hidden=128):
        super().__init__()
        self.L_pos = L_pos
        self.L_dir = L_dir
        pos_dim = 3 * 2 * L_pos
        dir_dim = 3 * 2 * L_dir
        self.trunk = nn.Sequential(
            nn.Linear(pos_dim, hidden), nn.ReLU(inplace=True),
            nn.Linear(hidden, hidden),  nn.ReLU(inplace=True),
            nn.Linear(hidden, hidden),  nn.ReLU(inplace=True),
            nn.Linear(hidden, hidden),  nn.ReLU(inplace=True),
        )
        self.sigma = nn.Linear(hidden, 1)
        self.color = nn.Sequential(
            nn.Linear(hidden + dir_dim, hidden // 2), nn.ReLU(inplace=True),
            nn.Linear(hidden // 2, 3), nn.Sigmoid(),
        )

    def forward(self, x, d):
        x_enc = positional_encoding(x, self.L_pos)
        d_enc = positional_encoding(d, self.L_dir)
        h = self.trunk(x_enc)
        sigma = torch.relu(self.sigma(h)).squeeze(-1)
        rgb = self.color(torch.cat([h, d_enc], dim=-1))
        return sigma, rgb

nerf = TinyNeRF()
x = torch.randn(128, 3)
d = torch.randn(128, 3)
s, c = nerf(x, d)
print(f"sigma: {s.shape}   rgb: {c.shape}")
```

Bản nhỏ minh họa kiến trúc. NeRF gốc dùng các nhánh MLP lớn hơn, trong đó thân xử lý vị trí có độ sâu tám tầng.

### Bước 4. Kết xuất dọc tia

```python
def volumetric_render(sigma, rgb, t_vals):
    """
    sigma: (..., N_samples)
    rgb:   (..., N_samples, 3)
    t_vals: (N_samples,) distances along the ray
    """
    delta = torch.cat([t_vals[1:] - t_vals[:-1], torch.full_like(t_vals[:1], 1e10)])
    alpha = 1.0 - torch.exp(-sigma * delta)
    trans = torch.cumprod(torch.cat([torch.ones_like(alpha[..., :1]), 1.0 - alpha + 1e-10], dim=-1), dim=-1)[..., :-1]
    weights = alpha * trans
    rendered = (weights.unsqueeze(-1) * rgb).sum(dim=-2)
    depth = (weights * t_vals).sum(dim=-1)
    return rendered, depth, weights


N = 64
t_vals = torch.linspace(2.0, 6.0, N)
sigma = torch.rand(N) * 0.5
rgb = torch.rand(N, 3)
rendered, depth, weights = volumetric_render(sigma, rgb, t_vals)
print(f"rendered colour: {rendered.tolist()}")
print(f"depth:           {depth.item():.2f}")
```

Với một tia có 64 mẫu, ghép thành một pixel RGB và một giá trị độ sâu.

## Áp dụng

`nerfstudio` cung cấp CLI và trình xem cho NeRF, Instant-NGP và Gaussian splatting. `pytorch3d` có kết xuất khả vi, tiện ích điểm và mesh. `open3d` hỗ trợ đăng ký, hiển thị và xử lý đám mây điểm. Trong triển khai, Gaussian splatting có thể tăng tốc mạnh, bài gốc nêu cỡ 100 lần so với NeRF thuần, với chất lượng tái dựng có thể so sánh.

## Đầu ra của bài

- `outputs/prompt-3d-task-router.md` · Chọn cloud, mesh, voxel, NeRF hoặc Gaussian splat theo tác vụ và dữ liệu.
- `outputs/skill-point-cloud-loader.md` · Tạo Dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)* cho .ply, .pcd, .xyz, có căn tâm, chuẩn hóa, lấy mẫu.

## Bài tập

1. **Dễ.** Chạy PointNet hai lần trên cùng cloud, một lần xáo thứ tự điểm. Xác minh đầu ra giống nhau trong sai số dấu phẩy động.
2. **Vừa.** Viết hàm từ nội tham số và pose camera trả gốc và hướng tia cho từng pixel ảnh H × W.
3. **Khó.** Học TinyNeRF trên ảnh các góc nhìn của lập phương màu, sinh bằng ray tracer đơn giản hoặc kết xuất khả vi. Báo loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* ở epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* 1, 10 và 100. Khi nào góc nhìn đã nhận ra được?

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Đám mây điểm | Tập điểm XYZ và đặc trưng tùy chọn |
| PointNet | MLP chung và max pool đối xứng |
| NeRF | MLP ánh xạ vị trí, hướng sang mật độ, màu |
| Mã hóa vị trí | Sin/cos nhiều tần số để biểu diễn chi tiết |
| Kết xuất thể tích | Ghép màu dọc tia theo độ truyền qua và alpha |
| Instant-NGP | Mã hóa đa phân giải bằng lưới hash để tăng tốc |
| Gaussian splatting | Biểu diễn bằng tập Gaussian 3D có thể raster hóa |
| SDF | Khoảng cách có dấu từ điểm tới bề mặt gần nhất |

## Đọc thêm

[PointNet (Qi et al., 2017)](https://arxiv.org/abs/1612.00593) · Phân loại tập điểm bất biến theo hoán vị.  
[NeRF (Mildenhall et al., 2020)](https://arxiv.org/abs/2003.08934) · Tái dựng cảnh và kết xuất NeRF.  
[Instant-NGP (Müller et al., 2022)](https://arxiv.org/abs/2201.05989) · Tăng tốc huấn luyện bằng lưới hash.  
[3D Gaussian Splatting (Kerbl et al., 2023)](https://arxiv.org/abs/2308.04079) · Kết xuất Gaussian 3D thời gian thực.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/video-understanding) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/vision-transformers)
