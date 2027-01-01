---
schema: 1
id: image-generation-diffusion
legacyId: phase-04-computer-vision/10-image-generation-diffusion
title: Sinh ảnh — Mô hình khuếch tán
order: 10
numLabel: "10"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 04, bài 07, Phase 01, bài 06 và Phase 03, bài 06
summary: Mô hình học bỏ một phần nhiễu. Lặp ngược quá trình đó nhiều bước để sinh ảnh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/10-image-generation-diffusion/docs/en.md
---

## Mục tiêu học tập

- Suy ra chuỗi thêm nhiễu từ $x_0 $ đến $ x_T $ và dạng đóng $ q(x_t\mid x_0)$.
- Viết mục tiêu dự đoán nhiễu DDPM và bộ lấy mẫu đi ngược từ nhiễu thuần.
- Dựng U-Net nhỏ có điều kiện thời gian, đủ nhỏ cho CPU.
- Phân biệt lấy mẫu DDPM và DDIM. Bài 23 sẽ trình bày flow matching và rectified flow.

## Vấn đề

GAN sinh ảnh trong một lượt forward nhưng trò đối kháng khó cân bằng. Diffusion lấy mẫu lặp, nên chậm hơn, còn quá trình học có mục tiêu hồi quy đơn giản. Mỗi bước khử nhiễu cũng là một điểm chèn điều kiện cho văn bản, inpainting, chỉnh ảnh, siêu phân giải hay phong cách. Bài này tự dựng DDPM tối thiểu. Bài Stable Diffusion thêm VAE, encoder văn bản và classifier-free guidance.

## Khái niệm

### Quá trình xuôi

Từ ảnh sạch $x_0 $, thêm một ít nhiễu Gaussian cho $ x_1 $, rồi thêm tiếp đến $ x_T$ gần nhiễu thuần.

$$
q(x_t \mid x_{t-1}) = \mathcal{N}\left(x_t; \sqrt{1 - \beta_t} \, x_{t-1}, \; \beta_t I\right)
$$

$\beta_t $ điều khiển phương sai, ví dụ tăng tuyến tính 0,0001 đến 0,02 trong $ T=1000$ bước. Mỗi bước co tín hiệu và thêm nhiễu mới.

### Lấy mẫu trực tiếp ở bước bất kỳ

Chuỗi thêm nhiễu là Markov, song tích lũy các phân phối Gaussian cho cách lấy mẫu $x_t $ trực tiếp từ $ x_0$.

$$
\begin{aligned}
&\text{Đặt } \alpha_t = 1 - \beta_t \\
&\text{Đặt } \bar{\alpha}_t = \prod_{s=1}^{t} \alpha_s \\[6pt]
&\text{Suy ra } q(x_t \mid x_0) = \mathcal{N}\left(x_t; \sqrt{\bar{\alpha}_t} \, x_0, \; (1 - \bar{\alpha}_t) I\right) \\[6pt]
&\text{Tương đương } x_t = \sqrt{\bar{\alpha}_t} \, x_0 + \sqrt{1 - \bar{\alpha}_t} \, \epsilon \quad \text{với } \epsilon \sim \mathcal{N}(0, I)
\end{aligned}
$$

Khi học lấy $t $ ngẫu nhiên, tạo $ x_t$ bằng một công thức và hồi quy nhiễu, tiết kiệm mô phỏng cả chuỗi.

### Quá trình ngược

Quá trình xuôi cố định. Mạng học tham số cho $p(x_{t-1}\mid x_t)$. Trong ví dụ, mạng dự đoán nhiễu thay cho dự đoán trực tiếp $ x_{t-1}$.

```mermaid
flowchart TD
    X["Ảnh sạch x₀"] --> Q["Thêm nhiễu ở mốc t"]
    Q --> T["Ảnh nhiễu xₜ"]
    T --> M["Mạng dự đoán nhiễu với t"]
    M --> L["MSE với nhiễu thật khi học"]
    M --> S["Tính bước ngược khi lấy mẫu"]
    T --> S
    S --> P["x ở bước t − 1"]
```

### Loss huấn luyện

1. Lấy ảnh thật $x_0$.
2. Lấy đều $t $ trong $[1,T]$.
3. Lấy $\epsilon \sim \mathcal N(0,I)$.
4. Tạo $x_t=\sqrt{\bar\alpha_t}x_0+\sqrt{1-\bar\alpha_t}\epsilon$.
5. Dự đoán $\epsilon_\theta(x_t,t)$.
6. Tối thiểu hóa $\|\epsilon-\epsilon_\theta(x_t,t)\|^2$.

Mục tiêu MSE trực tiếp tránh phải cân bằng một trò đối kháng như GAN.

### Bộ lấy mẫu DDPM

Bắt đầu $x_T\sim\mathcal N(0,I)$ và bước lùi đến ảnh sạch.

```
for t = T, T-1, ..., 1:
    eps = model(x_t, t)
    x_{t-1} = (1 / sqrt(alpha_t)) * (x_t - (beta_t / sqrt(1 - alpha_bar_t)) * eps) + sqrt(beta_t) * z
    where z ~ N(0, I) if t > 1, else 0
return x_0
```

Bayes cho posterior Gaussian theo $x_0 $ trong quá trình xuôi Gaussian. Khi không biết $ x_0$, DDPM dùng dự đoán của mạng để tham số hóa bước ngược. Bước cuối đặt nhiễu bằng 0.

### Vì sao 1.000 bước?

Các bước nhỏ giúp xấp xỉ Gaussian cho bước ngược có hiệu quả. Quá ít bước khó mô hình hóa, quá nhiều làm chậm với lợi ích giảm dần. Lịch tuyến tính $T=1000$ là mặc định DDPM của bài.

### DDIM giảm số bước

DDIM (Song và cộng sự, 2020) giữ mục tiêu học và đổi công thức lấy mẫu. Có thể nhảy qua mốc thời gian, chẳng hạn 50 bước thay vì 1.000. Chất lượng phụ thuộc mô hình và lịch. DPM-Solver và Euler ancestral là các lựa chọn khác.

### Điều kiện thời gian

Đưa embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* sin/cos của $t$ vào U-Net, tương tự embedding vị trí transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*. MLP chiếu embedding vào số kênh của bản đồ đặc trưng.

```
t_embedding = sinusoidal(t)
feature_map += MLP(t_embedding)
```

Thông tin $t $ cho mạng biết mức nhiễu cần loại. Nếu thiếu $ t$, mạng phải tự đoán qua ảnh.

![Sáu mốc thêm nhiễu được tính trực tiếp theo công thức đóng và lịch beta của bài.](assets/cv-diffusion-image.png)

*Sáu mốc thêm nhiễu được tính trực tiếp theo công thức đóng và lịch beta của bài.*

## Thực hành

### Bước 1. Lịch thêm nhiễu

```python
import torch

def linear_beta_schedule(T=1000, beta_start=1e-4, beta_end=2e-2):
    return torch.linspace(beta_start, beta_end, T)


def precompute_schedule(betas):
    alphas = 1.0 - betas
    alphas_cumprod = torch.cumprod(alphas, dim=0)
    return {
        "betas": betas,
        "alphas": alphas,
        "alphas_cumprod": alphas_cumprod,
        "sqrt_alphas_cumprod": torch.sqrt(alphas_cumprod),
        "sqrt_one_minus_alphas_cumprod": torch.sqrt(1.0 - alphas_cumprod),
        "sqrt_recip_alphas": torch.sqrt(1.0 / alphas),
    }

schedule = precompute_schedule(linear_beta_schedule(T=1000))
```

Tính trước các hệ số rồi truy cập theo chỉ số khi học hay lấy mẫu.

### Bước 2. Quá trình xuôi với q_sample

```python
def q_sample(x0, t, noise, schedule):
    sqrt_a = schedule["sqrt_alphas_cumprod"][t].view(-1, 1, 1, 1)
    sqrt_one_minus_a = schedule["sqrt_one_minus_alphas_cumprod"][t].view(-1, 1, 1, 1)
    return sqrt_a * x0 + sqrt_one_minus_a * noise
```

`t` là tensor mốc thời gian, mỗi ảnh trong batch *(chú thích: nhóm mẫu xử lý cùng lúc)* một mốc.

### Bước 3. U-Net nhỏ có điều kiện thời gian

```python
import torch.nn as nn
import torch.nn.functional as F
import math

def timestep_embedding(t, dim=64):
    half = dim // 2
    freqs = torch.exp(-math.log(10000) * torch.arange(half, device=t.device) / half)
    args = t[:, None].float() * freqs[None]
    emb = torch.cat([args.sin(), args.cos()], dim=-1)
    return emb


class TinyUNet(nn.Module):
    def __init__(self, img_channels=3, base=32, t_dim=64):
        super().__init__()
        self.t_mlp = nn.Sequential(
            nn.Linear(t_dim, base * 4),
            nn.SiLU(),
            nn.Linear(base * 4, base * 4),
        )
        self.t_dim = t_dim
        self.enc1 = nn.Conv2d(img_channels, base, 3, padding=1)
        self.enc2 = nn.Conv2d(base, base * 2, 4, stride=2, padding=1)
        self.mid = nn.Conv2d(base * 2, base * 2, 3, padding=1)
        self.dec1 = nn.ConvTranspose2d(base * 2, base, 4, stride=2, padding=1)
        self.dec2 = nn.Conv2d(base * 2, img_channels, 3, padding=1)
        self.time_proj = nn.Linear(base * 4, base * 2)

    def forward(self, x, t):
        t_emb = timestep_embedding(t, self.t_dim)
        t_emb = self.t_mlp(t_emb)
        t_proj = self.time_proj(t_emb)[:, :, None, None]

        h1 = F.silu(self.enc1(x))
        h2 = F.silu(self.enc2(h1)) + t_proj
        h3 = F.silu(self.mid(h2))
        d1 = F.silu(self.dec1(h3))
        d2 = torch.cat([d1, h1], dim=1)
        return self.dec2(d2)
```

Hai độ phân giải, đưa embedding thời gian vào nút thắt. Với ảnh thật có thể tăng chiều và độ sâu.

### Bước 4. Vòng huấn luyện

```python
def train_step(model, x0, schedule, optimizer, device, T=1000):
    model.train()
    x0 = x0.to(device)
    bs = x0.size(0)
    t = torch.randint(0, T, (bs,), device=device)
    noise = torch.randn_like(x0)
    x_t = q_sample(x0, t, noise, schedule)
    pred = model(x_t, t)
    loss = F.mse_loss(pred, noise)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    return loss.item()
```

Lấy nhiễu thật làm nhãn cho một phép MSE.

### Bước 5. Bộ lấy mẫu DDPM

```python
@torch.no_grad()
def sample(model, schedule, shape, T=1000, device="cpu"):
    model.eval()
    x = torch.randn(shape, device=device)
    betas = schedule["betas"].to(device)
    sqrt_one_minus_a = schedule["sqrt_one_minus_alphas_cumprod"].to(device)
    sqrt_recip_alphas = schedule["sqrt_recip_alphas"].to(device)

    for t in reversed(range(T)):
        t_batch = torch.full((shape[0],), t, dtype=torch.long, device=device)
        eps = model(x, t_batch)
        coef = betas[t] / sqrt_one_minus_a[t]
        mean = sqrt_recip_alphas[t] * (x - coef * eps)
        if t > 0:
            x = mean + torch.sqrt(betas[t]) * torch.randn_like(x)
        else:
            x = mean
    return x
```

Một batch ảnh cần 1.000 lượt forward theo cấu hình gốc. DDIM 50 bước giảm số lượt gọi mạng.

### Bước 6. Bộ lấy mẫu DDIM

```python
@torch.no_grad()
def sample_ddim(model, schedule, shape, steps=50, T=1000, device="cpu", eta=0.0):
    model.eval()
    x = torch.randn(shape, device=device)
    alphas_cumprod = schedule["alphas_cumprod"].to(device)

    ts = torch.linspace(T - 1, -1, steps + 1).round().long()
    for i in range(steps):
        t = ts[i]
        t_prev = ts[i + 1]
        t_batch = torch.full((shape[0],), t, dtype=torch.long, device=device)
        eps = model(x, t_batch)
        a_t = alphas_cumprod[t]
        a_prev = alphas_cumprod[t_prev] if t_prev >= 0 else torch.tensor(1.0, device=device)
        x0_pred = (x - torch.sqrt(1 - a_t) * eps) / torch.sqrt(a_t)
        sigma = eta * torch.sqrt((1 - a_prev) / (1 - a_t) * (1 - a_t / a_prev))
        dir_xt = torch.sqrt(1 - a_prev - sigma ** 2) * eps
        noise = sigma * torch.randn_like(x) if eta > 0 else 0
        x = torch.sqrt(a_prev) * x0_pred + dir_xt + noise
    return x
```

Bước cuối có `t_prev=-1`, dùng `a_prev=1.0` và trả `x0_pred` sạch. `eta=0` cho đầu ra tất định từ cùng nhiễu. Với `eta=1` và đủ mốc, phương sai tương ứng lựa chọn posterior kiểu DDPM. Các biến thể DDPM có thể chọn phương sai khác.

## Áp dụng

```python
from diffusers import DDPMScheduler, UNet2DModel

unet = UNet2DModel(sample_size=32, in_channels=3, out_channels=3, layers_per_block=2)
scheduler = DDPMScheduler(num_train_timesteps=1000)
```

`diffusers` có scheduler DDPM, DDIM, DPM-Solver, Euler, Heun, U-Net cấu hình được, pipeline text-to-image, image-to-image và helper LoRA. `k-diffusion` của Katherine Crowson có nhiều triển khai tham chiếu cho thử nghiệm.

## Đầu ra của bài

- `outputs/prompt-diffusion-sampler-picker.md` · Chọn sampler theo chất lượng, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và kiểu điều kiện.
- `outputs/skill-noise-schedule-designer.md` · Tạo lịch beta tuyến tính, cosine hay sigmoid theo $T$ và độ nhiễu mục tiêu, kèm đồ thị SNR.

## Bài tập

1. **Dễ.** Vẽ một ảnh ở `t in [0,100,250,500,750,1000]`, xem $x_{1000}$ có giống nhiễu Gaussian thuần không.
2. **Vừa.** Học TinyUNet trên hình tròn tổng hợp trong 20 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* rồi lấy 16 mẫu. So DDPM 1.000 bước và DDIM 50 bước từ cùng seed nhiễu.
3. **Khó.** Viết lịch cosine của Nichol và Dhariwal (2021), `alpha_bar_t = cos^2((t/T + s) / (1 + s) * pi / 2)`. So lịch tuyến tính và cosine trên cùng mô hình khi lấy mẫu ít bước.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Quá trình xuôi | Chuỗi Markov thêm nhiễu cố định |
| Quá trình ngược | Phân phối học được từ nhiễu về ảnh |
| Dự đoán epsilon | Hồi quy nhiễu được thêm ở mốc t |
| Lịch beta | Chuỗi phương sai nhiễu từng bước |
| $\bar\alpha_t $ | Tích các $(1-\beta_s)$, điều khiển tín hiệu còn lại |
| DDPM sampler | Lấy mẫu ngẫu nhiên từng bước Gaussian |
| DDIM sampler | Có thể tất định khi eta bằng 0, thường dùng 20–100 bước |
| Điều kiện thời gian | Embedding của t cho U-Net biết mức nhiễu |

## Đọc thêm

[Denoising Diffusion Probabilistic Models (Ho et al., 2020)](https://arxiv.org/abs/2006.11239) · DDPM và kết quả FID ban đầu.  
[Improved DDPM (Nichol & Dhariwal, 2021)](https://arxiv.org/abs/2102.09672) · Lịch cosine và các cải tiến cho DDPM.  
[DDIM (Song, Meng, Ermon, 2020)](https://arxiv.org/abs/2010.02502) · Công thức lấy mẫu DDIM.  
[Elucidating the Design Space of Diffusion (Karras et al., 2022)](https://arxiv.org/abs/2206.00364) · Góc nhìn thống nhất về các lựa chọn thiết kế diffusion.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/image-generation-gans) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/stable-diffusion)
