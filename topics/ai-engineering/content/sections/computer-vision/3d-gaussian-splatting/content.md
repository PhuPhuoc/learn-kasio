---
schema: 1
id: 3d-gaussian-splatting
legacyId: phase-04-computer-vision/22-3d-gaussian-splatting
title: Tự viết 3D Gaussian Splatting
order: 22
numLabel: "22"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 04, bài 13, Phase 01, bài 12. Phase 04, bài 10 là tùy chọn
summary: Cảnh là tập Gaussian 3D có vị trí, hướng, tỉ lệ, opacity và màu theo
  hướng nhìn. Raster hóa để kết xuất rồi lan truyền ngược qua phép kết xuất để
  học.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md
---

## Mục tiêu học tập

- Giải thích lợi ích tốc độ và khả năng chỉnh sửa khi dùng 3DGS thay NeRF thuần.
- Kể sáu nhóm thuộc tính Gaussian gồm tâm, quaternion, scale, opacity, hệ số màu SH và đặc trưng tùy chọn.
- Tự viết rasterizer splat 2D với alpha compositing và nối sang trường hợp chiếu 3D.
- Dùng nerfstudio, gsplat hoặc SuperSplat với 20–50 ảnh, thử xuất glTF hoặc OpenUSD.

## Vấn đề

NeRF lưu cảnh trong MLP, mỗi pixel cần nhiều truy vấn theo tia, huấn luyện có thể mất hàng giờ và giải mã góc nhìn mất giây. Chỉnh một chiếc ghế khó vì đặc trưng bị mã hóa trong trọng số. 3DGS (Kerbl, Kopanas, Leimkühler, Drettakis, SIGGRAPH 2023) giữ các phần tử tường minh, raster hóa GPU và cho phép dịch riêng các Gaussian ứng với chiếc ghế. Đây là cơ sở cho dựng hình nhanh, chỉnh sửa và xem 3D. Bài đi từ rasterizer 2D đến phép chiếu, hòa màu và hệ số cầu của bản 3D.

## Khái niệm

### Thuộc tính của một Gaussian

| Thuộc tính | Kích thước | Vai trò |
| --- | --- | --- |
| Tâm $\mu$ | 3 | Tọa độ thế giới |
| Quay $q$ | 4 | Quaternion đơn vị |
| Scale $s$ | 3 | Log tỉ lệ ba trục, lấy exp khi kết xuất |
| Opacity | 1 | Sau sigmoid, nằm trong [0,1] |
| Hệ số SH $c_{lm}$ | $ 3(L+1)^2$ | Màu phụ thuộc hướng |
| Đặc trưng bổ sung | Tùy mô hình | Tín hiệu dùng cho tác vụ khác |

$\Sigma=RSS^TR^T $ với ma trận *(chú thích: bảng số xếp theo hàng và cột)* quay $ R $ và scale chéo $ S$. SH bậc 3 có 16 hệ số mỗi kênh, tổng 48 số cho màu, biểu diễn phản xạ nhẹ mà khỏi lưu texture riêng từng góc. Một cảnh hay có 1–5 triệu Gaussian. Với khoảng 60 float32 mỗi Gaussian, dữ liệu thô khoảng 240 MB cho một triệu hoặc 1,2 GB cho năm triệu, trước nén và chưa tính chỉ mục.

### Raster hóa

```mermaid
flowchart TD
    G["Gaussian trong tọa độ thế giới"] --> P["Chiếu theo camera thành ellipse 2D"]
    P --> T["Gán vào tile ảnh 16 × 16"]
    T --> D["Sắp xếp độ sâu trong tile"]
    D --> A["Ghép alpha từ gần tới xa"]
    A --> C["Màu pixel"]
```

Chuỗi phép tường minh phù hợp GPU hơn truy MLP dọc hàng trăm mẫu mỗi pixel. Bài gốc nêu mốc minh họa 147 fps cho sáu triệu splat trên RTX 3080 Ti, phụ thuộc cảnh, cỡ ảnh và triển khai.

### Phép chiếu

Chiếu $\mu $ về tâm màn hình $\mu'$ và covariance 3D về covariance 2D $\Sigma'$.

$$
\begin{aligned}
\mu' &= \mathop{\mathrm{project}}(\mu) \\
\Sigma' &= J W \Sigma W^T J^T \qquad (2 \times 2) \\[6pt]
W &= \text{biến đổi hệ tọa độ camera} \\
J &= \text{Jacobian của phép chiếu phối cảnh} \mu'
\end{aligned}
$$

Jacobian được đánh giá tại điểm 3D đã biến đổi vào hệ camera, còn covariance dùng phần tuyến tính của biến đổi camera. Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* riêng của $\Sigma'$ cho hướng trục ellipse. Trọng số của pixel lệch tâm $ d=p-\mu'$ là $\exp(-0.5\,d^T\Sigma'^{-1}d)$.

### Ghép alpha

Sắp các Gaussian tác động đến pixel theo độ sâu. Với cách từ gần tới xa, dùng độ truyền qua của những lớp trước.

$$
\begin{aligned}
C_{\text{pixel}} &= \sum_i \alpha_i T_i c_i \\[6pt]
T_i &= \prod_{j < i} (1 - \alpha_j) && \text{độ truyền qua trước } i \\
\alpha_i &= \text{opacity}_i \cdot \exp\left(-0.5 \, d^T \Sigma'^{-1} d\right) && \text{đóng góp cục bộ} \\
c_i &= \mathop{\mathrm{eval\_SH}}(\text{SH}_i, \text{view\_direction}) && \text{màu theo hướng nhìn}
\end{aligned}
$$

Công thức chung như tích phân thể tích NeRF, với tập phần tử tường minh thay cho các mẫu dày trên tia.

### Tính khả vi

Phép chiếu, đánh giá SH và hòa màu cho gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* theo tham số Gaussian. Trong thực thi, phân tile và thứ tự được coi là cố định trong một lượt backward. So với ảnh thật rồi cập nhật tâm, quay, scale, opacity và SH. Mốc của bài khoảng 30.000 lượt cập nhật.

### Tăng mật độ và cắt tỉa

- **Clone** phần tử nhỏ có gradient lớn để bổ sung chi tiết.
- **Split** phần tử lớn có gradient cao thành hai phần tử nhỏ hơn.
- **Prune** phần tử gần trong suốt ít đóng góp.

Điều chỉnh sau mỗi $N$ vòng. Có thể khởi tạo khoảng 100.000 điểm structure-from-motion rồi tăng tới 1–5 triệu Gaussian.

### Điều hòa cầu

SH là cơ sở Fourier trên mặt cầu đơn vị. Đến bậc $L $ có $(L+1)^2$ hàm mỗi kênh. Màu từ một hướng là tích vô hướng hệ số học được với các hàm cơ sở theo hướng đó. Bậc 0 là màu hằng. Bậc 3 có 16 hệ số, mô tả thay đổi độ sáng và phản xạ nhẹ.

### Quy trình triển khai

| Khâu | Ví dụ |
| --- | --- |
| Thu ảnh | Điện thoại, thiết bị bay hoặc máy quét |
| SfM/MVS | COLMAP hoặc GLOMAP tìm pose và điểm thưa |
| Học 3DGS | nerfstudio, gsplat, bản Inria hoặc PostShot, mốc 10–30 phút trên RTX 4090 |
| Chỉnh sửa | SuperSplat, SplatForge để bỏ splat trôi hoặc tách vùng |
| Xuất | .ply, glTF `KHR_gaussian_splatting` hoặc OpenUSD |
| Xem | Cesium, Unreal, Babylon.js, Three.js, Vision Pro |

### Biến thể động và sinh cảnh

4DGS cho thuộc tính Gaussian thay đổi theo thời gian, dùng trong video thể tích. Marble là ví dụ sinh cảnh splat có điều kiện văn bản. NVIDIA NuRec dùng Gaussian Unscented Transform cho mô phỏng cảnh lái xe.

![Các đường đồng mức biểu diễn ellipse 2D; ảnh phải tính alpha compositing trực tiếp.](assets/cv3-gaussian-splat.png)

*Các đường đồng mức biểu diễn ellipse 2D; ảnh phải tính alpha compositing trực tiếp.*

## Thực hành

### Bước 1. Gaussian 2D

Rasterizer 2D là phần còn lại sau phép chiếu 3D.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


def eval_2d_gaussian(means, covs, points):
    """
    means:  (G, 2)      centres
    covs:   (G, 2, 2)   covariance matrices
    points: (H, W, 2)   pixel coordinates
    returns: (G, H, W)  density at every pixel for every Gaussian
    """
    G = means.size(0)
    H, W, _ = points.shape
    flat = points.view(-1, 2)
    inv = torch.linalg.inv(covs)
    diff = flat[None, :, :] - means[:, None, :]
    d = torch.einsum("gpi,gij,gpj->gp", diff, inv, diff)
    density = torch.exp(-0.5 * d)
    return density.view(G, H, W)
```

`einsum` tính dạng toàn phương `diff^T Sigma^-1 diff` cho mỗi cặp Gaussian và pixel.

### Bước 2. Rasterizer splat 2D

```python
def rasterise_2d(means, covs, colours, opacities, depths, image_size):
    """
    means:     (G, 2)
    covs:      (G, 2, 2)
    colours:   (G, 3)
    opacities: (G,)     in [0, 1]
    depths:    (G,)     per-Gaussian scalar used for ordering
    image_size: (H, W)
    returns:   (H, W, 3) rendered image
    """
    H, W = image_size
    yy, xx = torch.meshgrid(
        torch.arange(H, dtype=torch.float32, device=means.device),
        torch.arange(W, dtype=torch.float32, device=means.device),
        indexing="ij",
    )
    points = torch.stack([xx, yy], dim=-1)

    densities = eval_2d_gaussian(means, covs, points)
    alphas = opacities[:, None, None] * densities
    alphas = alphas.clamp(0.0, 0.99)

    order = torch.argsort(depths)
    alphas = alphas[order]
    colours_sorted = colours[order]

    T = torch.ones(H, W, device=means.device)
    out = torch.zeros(H, W, 3, device=means.device)
    for i in range(means.size(0)):
        a = alphas[i]
        out += (T * a)[..., None] * colours_sorted[i][None, None, :]
        T = T * (1.0 - a)
    return out
```

Ghép từ gần tới xa bằng biến scalar làm thứ tự trong 2D. Bản thật dùng kernel CUDA theo tile để tăng tốc.

### Bước 3. Cảnh 2D học được

```python
class Splats2D(nn.Module):
    def __init__(self, num_splats=128, image_size=64, seed=0):
        super().__init__()
        g = torch.Generator().manual_seed(seed)
        H, W = image_size, image_size
        self.means = nn.Parameter(torch.rand(num_splats, 2, generator=g) * torch.tensor([W, H]))
        self.log_scale = nn.Parameter(torch.ones(num_splats, 2) * math.log(2.0))
        self.rot = nn.Parameter(torch.zeros(num_splats))  # single angle in 2D
        self.colour_logits = nn.Parameter(torch.randn(num_splats, 3, generator=g) * 0.5)
        self.opacity_logit = nn.Parameter(torch.zeros(num_splats))
        self.depth = nn.Parameter(torch.rand(num_splats, generator=g))

    def covs(self):
        s = torch.exp(self.log_scale)
        c, si = torch.cos(self.rot), torch.sin(self.rot)
        R = torch.stack([
            torch.stack([c, -si], dim=-1),
            torch.stack([si, c], dim=-1),
        ], dim=-2)
        S = torch.diag_embed(s ** 2)
        return R @ S @ R.transpose(-1, -2)

    def forward(self, image_size):
        covs = self.covs()
        colours = torch.sigmoid(self.colour_logits)
        opacities = torch.sigmoid(self.opacity_logit)
        return rasterise_2d(self.means, covs, colours, opacities, self.depth, image_size)
```

`log_scale`, `opacity_logit` và `colour_logits` không bị ràng buộc lúc tối ưu, sau đó ánh xạ về miền hợp lệ khi kết xuất.

### Bước 4. Khớp ảnh đích

```python
import math
import numpy as np

def make_target(size=64):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    img = np.zeros((size, size, 3), dtype=np.float32)
    # Red circle
    mask = (xx - 20) ** 2 + (yy - 20) ** 2 < 10 ** 2
    img[mask] = [1.0, 0.2, 0.2]
    # Blue square
    mask = (np.abs(xx - 45) < 8) & (np.abs(yy - 40) < 8)
    img[mask] = [0.2, 0.3, 1.0]
    return torch.from_numpy(img)


target = make_target(64)
model = Splats2D(num_splats=64, image_size=64)
opt = torch.optim.Adam(model.parameters(), lr=0.05)

for step in range(200):
    pred = model((64, 64))
    loss = F.mse_loss(pred, target)
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 40 == 0:
        print(f"step {step:3d}  mse {loss.item():.4f}")
```

Sau khoảng 200 bước, 64 Gaussian có thể tập trung thành hai hình mục tiêu. Đây là gradient descent trên phần tử hình học tường minh.

### Bước 5. Từ 2D sang 3D

Dùng quaternion thay góc đơn. Tạo covariance `R S S^T R^T` với `S=diag(exp(log_scale))`. Chiếu tâm và covariance bằng ngoại tham số camera cùng Jacobian. Màu dùng SH theo hướng nhìn. Sắp theo z trong hệ camera thay scalar 2D. gsplat, bản Inria và nerfstudio hiện thực các bước này với rasterization theo tile.

### Bước 6. Tính màu từ SH

```python
def eval_sh_degree_3(sh_coeffs, dirs):
    """
    sh_coeffs: (..., 16, 3)   last dim is RGB channels
    dirs:      (..., 3)       unit vectors
    returns:   (..., 3)
    """
    C0 = 0.282094791773878
    C1 = 0.488602511902920
    C2 = [1.092548430592079, 1.092548430592079,
          0.315391565252520, 1.092548430592079,
          0.546274215296039]
    x, y, z = dirs[..., 0], dirs[..., 1], dirs[..., 2]
    x2, y2, z2 = x * x, y * y, z * z
    xy, yz, xz = x * y, y * z, x * z

    result = C0 * sh_coeffs[..., 0, :]
    result = result - C1 * y[..., None] * sh_coeffs[..., 1, :]
    result = result + C1 * z[..., None] * sh_coeffs[..., 2, :]
    result = result - C1 * x[..., None] * sh_coeffs[..., 3, :]

    result = result + C2[0] * xy[..., None] * sh_coeffs[..., 4, :]
    result = result + C2[1] * yz[..., None] * sh_coeffs[..., 5, :]
    result = result + C2[2] * (2.0 * z2 - x2 - y2)[..., None] * sh_coeffs[..., 6, :]
    result = result + C2[3] * xz[..., None] * sh_coeffs[..., 7, :]
    result = result + C2[4] * (x2 - y2)[..., None] * sh_coeffs[..., 8, :]

    # degree 3 terms omitted here for brevity; full 16-coefficient version in the code file
    return result
```

Bậc 3 có 16 số mỗi kênh. `sh_coeffs` nhân với cơ sở theo hướng hiện tại để thu vector RGB.

## Áp dụng

```bash
pip install nerfstudio gsplat
ns-download-data example
ns-train splatfacto --data path/to/data
```

`splatfacto` là trainer trong nerfstudio. Bài nêu 10–30 phút trên RTX 4090 cho một cảnh điển hình. .ply chứa cloud thô, .splat là định dạng lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* dùng trong PlayCanvas/SuperSplat. Bản gốc dẫn đặc tả glTF `KHR_gaussian_splatting` và schema `UsdVolParticleField3DGaussianSplat` trong OpenUSD 26.03. 4DGS hoặc Deformable-3DGS cho tâm và opacity biến thiên theo thời gian.

## Đầu ra của bài

- `outputs/prompt-3dgs-capture-planner.md` · Lập kế hoạch số ảnh, đường đi camera và ánh sáng.
- `outputs/skill-3dgs-export-router.md` · Chọn .ply, .splat, glTF, USD theo trình xem.

## Bài tập

1. **Dễ.** Học trên ảnh tổng hợp khác, thử `num_splats` trong `[16,64,256]`. Vẽ MSE theo bước và tìm điểm lợi ích tăng thêm bắt đầu giảm.
2. **Vừa.** Cho màu RGB mỗi Gaussian phụ thuộc góc nhìn vô hướng bằng điều hòa bậc 2. Học trên hai ảnh đích rồi xác minh dựng được cả hai.
3. **Khó.** Clone nerfstudio, học splatfacto trên 20 ảnh tự chụp một cảnh. Xuất glTF `KHR_gaussian_splatting`, mở trong Three.js GaussianSplats3D, SuperSplat hoặc Babylon.js V9. Báo thời gian học, số Gaussian và fps.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| 3DGS | Cảnh tường minh từ Gaussian có tâm, quay, scale, opacity và SH |
| Covariance | Ma trận biểu diễn hướng và độ dàn theo các trục |
| Alpha compositing | Ghép màu có tính truyền qua và độ đục |
| Densification | Thêm phần tử bằng clone, split |
| Pruning | Bỏ splat ít ảnh hưởng |
| SH | Cơ sở hàm màu trên mặt cầu |
| Splatfacto | Trainer 3DGS trong nerfstudio |
| `KHR_gaussian_splatting` | Phần mở rộng glTF cho splat |

## Đọc thêm

[3D Gaussian Splatting for Real-Time Radiance Field Rendering (Kerbl et al., SIGGRAPH 2023)](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) · Bài báo 3DGS gốc.  
[gsplat (Meta/nerfstudio)](https://github.com/nerfstudio-project/gsplat) · Rasterizer CUDA.  
[nerfstudio Splatfacto](https://docs.nerf.studio/nerfology/methods/splat.html) · Công thức huấn luyện Splatfacto.  
[Khronos KHR_gaussian_splatting extension](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_gaussian_splatting/README.md) · Định dạng glTF.  
[OpenUSD 26.03 release notes](https://openusd.org/release/) · Schema splat trong OpenUSD.  
[THE FUTURE 3D State of Gaussian Splatting 2026](https://www.thefuture3d.com/blog-0/2026/4/4/state-of-gaussian-splatting-2026) · Tổng quan hệ sinh thái.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/keypoint-pose) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/diffusion-transformers-rectified-flow)
