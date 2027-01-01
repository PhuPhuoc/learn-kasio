---
schema: 1
id: image-generation-gans
legacyId: phase-04-computer-vision/09-image-generation-gans
title: Sinh ảnh — GAN
order: 9
numLabel: "09"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 04, bài 03 và Phase 03, bài 06–07
summary: Một mạng vẽ, một mạng nhận xét. Hai mạng cùng cải thiện cho đến khi ảnh
  sinh đánh lừa được bộ phân biệt.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/09-image-generation-gans/docs/en.md
---

## Mục tiêu học tập

- Giải thích trò minimax giữa bộ sinh và bộ phân biệt với cân bằng $p_{\mathrm{model}}=p_{\mathrm{data}}$.
- Viết DCGAN PyTorch dưới 60 dòng để sinh ảnh tổng hợp 32 × 32.
- Ổn định huấn luyện bằng non-saturating loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, chuẩn hóa phổ và TTUR.
- Đọc đường học để phân biệt hội tụ, sụp đổ mode, dao động và trường hợp bộ phân biệt thắng áp đảo.

## Vấn đề

Phân loại ánh xạ ảnh sang nhãn. Sinh ảnh lấy mẫu mới giống như đến từ phân phối dữ liệu. Với ảnh mới, ta thường thiếu một ảnh đích duy nhất để tính sai số từng pixel. Hồi quy MSE có thể cho một trung bình nhòe. GAN thay thế phép đánh giá thủ công bằng một mạng học cách phân biệt thật giả, rồi dùng tín hiệu đó để huấn luyện bộ sinh.

Goodfellow và cộng sự (2014) đặt nền cho GAN. StyleGAN sau đó sinh ảnh mặt 1024 × 1024 rất chân thực. Mô hình khuếch tán thường có lợi thế về điều kiện văn bản và khả năng điều khiển. Nhiều ý tưởng về chuẩn hóa, không gian tiềm ẩn và loss đặc trưng cũng được nghiên cứu trong GAN.

## Khái niệm

### Hai mạng

```mermaid
flowchart TD
    Z["Nhiễu z từ chuẩn tắc"] --> G["Bộ sinh G"]
    G --> F["Ảnh sinh"]
    R["Ảnh thật"] --> D["Bộ phân biệt D"]
    F --> D
    D --> P["Xác suất ảnh thật"]
```

G nhận vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* nhiễu và dùng các tầng tăng kích thước để sinh ảnh. D dùng các tầng conv đánh giá từng ảnh, cho một xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* thật.

### Trò đối kháng

$$
\min_G \max_D \; \mathbb{E}_x[\log D(x)] + \mathbb{E}_z[\log(1 - D(G(z)))]
$$

D tối đa log xác suất gán đúng cho ảnh thật và ảnh giả. G muốn $D(G(z))$ đủ cao để D coi ảnh giả là thật. Ở cân bằng toàn cục trong phân tích của Goodfellow, $ p_G=p_{\mathrm{data}}$, D cho 0,5 khắp nơi và độ phân kỳ Jensen–Shannon bằng 0. Việc tìm cân bằng bằng cập nhật từng bước mới là chỗ khó.

### Loss không bão hòa

Khi D dễ nhận ra ảnh giả ở giai đoạn đầu, $D(G(z))$ gần 0 và gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* từ $\log(1-D(G(z)))$ theo G suy yếu. Đổi loss của G như dưới đây.

$$
\begin{aligned}
L_D &= -\mathbb{E}_x[\log D(x)] - \mathbb{E}_z[\log(1 - D(G(z)))] \\
L_G &= -\mathbb{E}_z[\log D(G(z))] \qquad \text{(không bão hòa)}
\end{aligned}
$$

Khi D trả gần 0, loss mới của G lớn và gradient hữu ích hơn. Đây là lựa chọn thông dụng trong huấn luyện GAN.

### Quy tắc DCGAN

Radford, Metz và Chintala (2015) đề xuất:

1. Thay pooling bằng conv có stride ở hai mạng.
2. Dùng BatchNorm ở hai mạng, trừ đầu ra G và đầu vào D.
3. Bỏ các tầng kết nối đầy đủ trong mạng sâu.
4. Dùng ReLU trong G, với tanh ở đầu ra để giá trị nằm trong [−1,1].
5. Dùng LeakyReLU hệ số nhánh âm 0,2 ở các tầng ẩn của D.

StyleGAN, BigGAN và GigaGAN phát triển nhiều biến thể từ nền tảng conv tương tự.

### Các dạng lỗi

```mermaid
flowchart TD
    A["Mẫu mất đa dạng"] --> C["Sụp đổ mode"]
    B["D gần 100%, loss G lớn và đứng yên"] --> E["D áp đảo, gradient G suy yếu"]
    F["Hai loss lên xuống mạnh"] --> G["Dao động"]
```

- **Sụp đổ mode.** G lặp một nhóm ảnh hẹp để đánh lừa D. D loss thấp, G loss dao động và độ đa dạng giảm. Thử minibatch discrimination, spectral norm hoặc điều kiện lớp.
- **D thắng áp đảo.** D mạnh quá sớm. Thử giảm cỡ hoặc LR của D, hoặc làm trơn nhãn thật.
- **Dao động.** Hai mạng đổi lượt thắng mà chưa tiến tới cân bằng. Thử TTUR, ví dụ D học nhanh hơn G 2–4 lần nếu phù hợp, hoặc Wasserstein loss.

### Đánh giá

Quan sát lưới 64 mẫu mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* để thấy chất lượng và đa dạng. FID so phân phối đặc trưng Inception-v3 giữa tập thật và tập sinh, thấp hơn thì tốt hơn theo thước đo này. Inception Score cũ hơn và nhạy với thiết lập. Precision/recall cho bộ sinh tách chất lượng và độ bao phủ. Với thí nghiệm tổng hợp nhỏ, quan sát mẫu thường đủ.

![D học tách ảnh thật và giả. G học để ảnh sinh nhận điểm thật cao hơn.](assets/cv-gan-image.png)

*D học tách ảnh thật và giả. G học để ảnh sinh nhận điểm thật cao hơn.*

## Thực hành

### Bước 1. Bộ sinh

DCGAN nhỏ nhận nhiễu 64 chiều và tạo ảnh 32 × 32.

```python
import torch
import torch.nn as nn

class Generator(nn.Module):
    def __init__(self, z_dim=64, img_channels=3, feat=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.ConvTranspose2d(z_dim, feat * 4, kernel_size=4, stride=1, padding=0, bias=False),
            nn.BatchNorm2d(feat * 4),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat * 4, feat * 2, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 2),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat * 2, feat, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat, img_channels, kernel_size=4, stride=2, padding=1, bias=False),
            nn.Tanh(),
        )

    def forward(self, z):
        return self.net(z.view(z.size(0), -1, 1, 1))
```

Các tầng conv chuyển vị tăng kích thước. Cấu hình `kernel_size=4, stride=2, padding=1` gấp đôi chiều không gian. Đầu ra dùng tanh.

### Bước 2. Bộ phân biệt

Dùng LeakyReLU và conv có stride để giảm mẫu.

```python
class Discriminator(nn.Module):
    def __init__(self, img_channels=3, feat=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(img_channels, feat, kernel_size=4, stride=2, padding=1),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat, feat * 2, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 2),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat * 2, feat * 4, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 4),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat * 4, 1, kernel_size=4, stride=1, padding=0),
        )

    def forward(self, x):
        return self.net(x).view(-1)
```

Conv cuối giảm bản đồ 4 × 4 còn 1 × 1. Mỗi ảnh có một logit. Phép tính loss xử lý sigmoid.

### Bước 3. Cập nhật xen kẽ

Mỗi batch *(chú thích: nhóm mẫu xử lý cùng lúc)* cập nhật D rồi cập nhật G.

```python
import torch.nn.functional as F

def train_step(G, D, real, z, opt_g, opt_d, device):
    real = real.to(device)
    bs = real.size(0)

    # D step
    opt_d.zero_grad()
    d_real = D(real)
    d_fake = D(G(z).detach())
    loss_d = (F.binary_cross_entropy_with_logits(d_real, torch.ones_like(d_real))
              + F.binary_cross_entropy_with_logits(d_fake, torch.zeros_like(d_fake)))
    loss_d.backward()
    opt_d.step()

    # G step
    opt_g.zero_grad()
    d_fake = D(G(z))
    loss_g = F.binary_cross_entropy_with_logits(d_fake, torch.ones_like(d_fake))
    loss_g.backward()
    opt_g.step()

    return loss_d.item(), loss_g.item()
```

`G(z).detach()` chặn gradient vào G khi cập nhật D.

### Bước 4. Vòng huấn luyện trên hình tổng hợp

```python
from torch.utils.data import DataLoader, TensorDataset
import numpy as np

def synthetic_images(num=2000, size=32, seed=0):
    rng = np.random.default_rng(seed)
    imgs = np.zeros((num, 3, size, size), dtype=np.float32) - 1.0
    for i in range(num):
        r = rng.uniform(6, 12)
        cx, cy = rng.uniform(r, size - r, size=2)
        yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
        color = rng.uniform(-0.5, 1.0, size=3)
        for c in range(3):
            imgs[i, c][mask] = color[c]
    return torch.from_numpy(imgs)

device = "cuda" if torch.cuda.is_available() else "cpu"
data = synthetic_images()
loader = DataLoader(TensorDataset(data), batch_size=64, shuffle=True)

G = Generator(z_dim=64, img_channels=3, feat=32).to(device)
D = Discriminator(img_channels=3, feat=32).to(device)
opt_g = torch.optim.Adam(G.parameters(), lr=2e-4, betas=(0.5, 0.999))
opt_d = torch.optim.Adam(D.parameters(), lr=2e-4, betas=(0.5, 0.999))

for epoch in range(10):
    for (batch,) in loader:
        z = torch.randn(batch.size(0), 64, device=device)
        ld, lg = train_step(G, D, batch, z, opt_g, opt_d, device)
    print(f"epoch {epoch}  D {ld:.3f}  G {lg:.3f}")
```

DCGAN dùng `Adam(lr=2e-4, betas=(0.5, 0.999))`. Beta1 thấp giúp moment bám thay đổi nhanh trong trò đối kháng.

### Bước 5. Lấy mẫu

```python
@torch.no_grad()
def sample(G, n=16, z_dim=64, device="cpu"):
    G.eval()
    z = torch.randn(n, z_dim, device=device)
    imgs = G(z)
    imgs = (imgs + 1) / 2
    return imgs.clamp(0, 1)
```

Chuyển sang eval để BatchNorm dùng thống kê chạy khi sinh ảnh.

### Bước 6. Chuẩn hóa phổ

Chuẩn hóa phổ kiểm soát độ lớn của từng lớp trong D và giúp giảm nguy cơ D quá mạnh.

```python
from torch.nn.utils import spectral_norm

def build_sn_discriminator(img_channels=3, feat=64):
    return nn.Sequential(
        spectral_norm(nn.Conv2d(img_channels, feat, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat, feat * 2, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat * 2, feat * 4, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat * 4, 1, 4, 1, 0)),
    )
```

Thử `build_sn_discriminator()` thay `Discriminator`. SN kiểm soát chuẩn của trọng số từng lớp. Có thể thử bản này trước khi chỉnh thêm TTUR.

## Áp dụng

`torch_fidelity` tính FID và IS. `pytorch-gan-zoo` là kho cũ, còn StudioGAN cung cấp bản triển khai đã kiểm tra của DCGAN, WGAN-GP, SN-GAN, StyleGAN và BigGAN. GAN hữu ích khi cần độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* rất thấp, chuyển phong cách hoặc ánh xạ ảnh sang ảnh có điều khiển như Pix2Pix, CycleGAN. Diffusion thường phù hợp với sinh ảnh bằng văn bản và yêu cầu độ chân thực cao.

## Đầu ra của bài

- `outputs/prompt-gan-training-triage.md` · Từ đường học, nhận diện lỗi và chọn một cách sửa.
- `outputs/skill-dcgan-scaffold.md` · Tạo khung DCGAN theo chiều nhiễu, cỡ ảnh và số kênh, kèm vòng học và lưu mẫu.

## Bài tập

1. **Dễ.** Học DCGAN trên tập hình tròn tổng hợp, lưu lưới 16 ảnh mỗi epoch. Từ epoch nào hình bắt đầu tròn rõ?
2. **Vừa.** Thay BN của D bằng spectral norm. Huấn luyện hai bản song song. Bản nào nhanh hơn và bản nào có phương sai thấp hơn qua ba seed?
3. **Khó.** Viết DCGAN có điều kiện, ghép one-hot vào nhiễu của G và ghép kênh embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* lớp vào D. Huấn luyện trên hình tròn và vuông của bài 07, sau đó lấy mẫu theo nhãn để chứng minh điều kiện hoạt động.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Generator | Mạng ánh xạ nhiễu sang mẫu để đánh lừa D |
| Discriminator | Mạng nhị phân phân biệt ảnh thật và ảnh sinh |
| Minimax | D tối đa, G tối thiểu cùng mục tiêu, với cân bằng $p_G=p_{\mathrm{data}}$ |
| Non-saturating loss | Dùng $-\log D(G(z))$ để gradient G hữu ích khi D dễ phân biệt |
| Mode collapse | G chỉ sinh một phần nhỏ phân phối, có thể thử SN hoặc tín hiệu qua minibatch lớn hơn |
| TTUR | Cập nhật hai mạng theo tốc độ khác nhau, thường thử tỉ lệ 2–4 |
| Spectral norm | Chuẩn hóa trọng số để hạn chế hệ số Lipschitz mỗi tầng |
| FID | Khoảng cách giữa phân phối đặc trưng Inception-v3 thật và sinh |

## Đọc thêm

[Generative Adversarial Networks (Goodfellow et al., 2014)](https://arxiv.org/abs/1406.2661) · Trò đối kháng và cân bằng GAN.  
[DCGAN (Radford, Metz, Chintala, 2015)](https://arxiv.org/abs/1511.06434) · Các quy tắc kiến trúc DCGAN.  
[Spectral Normalization for GANs (Miyato et al., 2018)](https://arxiv.org/abs/1802.05957) · Ổn định D bằng chuẩn hóa phổ.  
[StyleGAN3 (Karras et al., 2021)](https://arxiv.org/abs/2106.12423) · Thiết kế StyleGAN3.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/instance-segmentation-mask-rcnn) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/image-generation-diffusion)
