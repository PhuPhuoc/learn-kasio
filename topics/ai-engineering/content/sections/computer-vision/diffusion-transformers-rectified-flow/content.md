---
schema: 1
id: diffusion-transformers-rectified-flow
legacyId: phase-04-computer-vision/23-diffusion-transformers-rectified-flow
title: Diffusion Transformer và Rectified Flow
order: 23
numLabel: "23"
durationMin: 75
type: Lý thuyết và thực hành
language: Python
prereq: Phase 04, bài 10 và 14, Phase 07, bài 02
summary: Có thể thay U-Net bằng transformer và đổi quá trình nhiễu sang một
  trường vận tốc có quỹ đạo gần đường thẳng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/23-diffusion-transformers-rectified-flow/docs/en.md
---

## Mục tiêu học tập

- Lần từ DDPM U-Net đến DiT, MMDiT của SD3 và kiến trúc một/hai luồng của FLUX.
- Giải thích rectified flow và vì sao quỹ đạo thẳng hơn có thể lấy mẫu với 20 bước thay cho 1.000.
- Viết khối DiT nhỏ và vòng lặp rectified flow, mỗi phần dưới 100 dòng.
- So họ SD3, FLUX.1-dev, FLUX.1-schnell, Z-Image và Qwen-Image theo kiến trúc, số tham số và giấy phép bản phát hành.

## Vấn đề

DDPM bài 10 dùng U-Net, lịch beta và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* dự đoán nhiễu. Công thức này làm nền cho Stable Diffusion 1.5/2.1 và các pipeline tạo ảnh giai đoạn 2020–2023. DiT dùng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* trên patch latent. SD3 và FLUX còn thay mục tiêu DDPM bằng rectified flow để quỹ đạo dễ tích phân hơn. Biến thể chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* có thể sinh mẫu sau 1–4 bước. Transformer cũng cho cách kết hợp văn bản, ảnh và nhiều quy mô mô hình, hữu ích khi cần bám prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hay kết xuất chữ.

## Khái niệm

### Từ U-Net đến transformer

```mermaid
flowchart TD
    U["DDPM: U-Net trên ảnh hoặc latent"] --> D["DiT: transformer trên patch latent"]
    D --> M["MMDiT: hai luồng ảnh và chữ, attention chung"]
    M --> F["FLUX: hai luồng đầu, một luồng sau"]
    D --> Z["Z-Image: transformer một luồng"]
```

DiT của Peebles và Xie (2023) đưa điều kiện bằng AdaLN. MMDiT (Esser và cộng sự, 2024) dùng trọng số riêng cho hai loại token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* nhưng attention chung. FLUX (2024) thêm các khối cuối ghép token dùng trọng số chung. Z-Image (2025) minh họa thiết kế một luồng cỡ 6 tỷ tham số.

### Rectified flow

DDPM thêm nhiễu theo chuỗi ngẫu nhiên rồi xấp xỉ quá trình ngược. Rectified flow nối dữ liệu sạch và nhiễu bằng nội suy thẳng.

$$
x_t = (1 - t) \, x_0 + t \, \epsilon, \qquad t \in [0, 1]
$$

Mục tiêu vận tốc là $\epsilon-x_0=dx_t/dt $, hướng từ dữ liệu đến nhiễu theo quy ước của bài. Khi lấy mẫu, tích phân ngược từ $ t=1$ về 0. Trường học được có thể cho quỹ đạo ít cong hơn, giúp Euler dùng ít bước. SD3, FLUX và Z-Image dùng mục tiêu thuộc họ này. Bài nêu khoảng 20–30 bước Euler so với 50+ bước DDIM cũ, và 1–4 bước với một số bản chưng cất.

### Điều kiện AdaLN

MLP đọc embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* thời gian và lớp hoặc chữ để sinh scale, shift và gate. Sau LayerNorm, scale và shift điều biến đặc trưng, gate điều khiển nhánh phần dư.

```
cond -> MLP -> (scale, shift, gate)
norm(x) * (1 + scale) + shift, then residual add * gate
```

### Encoder văn bản

SD3 dùng hai CLIP và T5-XXL, FLUX dùng CLIP-L và T5-XXL. Qwen-Image và Z-Image có encoder theo hệ mô hình riêng. Encoder lớn cải thiện hiểu prompt, đồng thời có chi phí bộ nhớ đáng kể.

### Classifier-free guidance

Có thể bỏ văn bản khoảng 10% khi học, rồi trộn dự đoán có/không điều kiện lúc suy luận như bài 11. Mốc guidance trong bài khoảng 3,5–5, so với 7,5 của SD 1.5. Với bản học guidance riêng hoặc chưng cất, xem API từng checkpoint.

### Consistency, Turbo, Schnell, LCM

LCM học dự đoán ảnh sạch từ nhiều mốc trung gian. SDXL Turbo và FLUX schnell dùng chưng cất để lấy mẫu nhanh. Những biến thể này ưu tiên độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* với rất ít bước, còn checkpoint đầy đủ dành cho thiết lập nhiều bước.

### Các họ mô hình trong repo

Các cột dưới ghi cấu hình được bài gốc mô tả. Điều khoản sử dụng thực tế theo model card của đúng checkpoint.

| Họ | Quy mô | Kiến trúc hoặc loại bản phát hành được bài nêu |
| --- | --- | --- |
| Stable Diffusion 3 Medium | 2B | MMDiT, SAI Community |
| Stable Diffusion 3.5 Large | 8B | MMDiT, SAI Community |
| FLUX.1-dev | 12B | DiT hai luồng và một luồng, bản dev có điều kiện sử dụng riêng |
| FLUX.1-schnell | 12B | Bản chưng cất, Apache 2.0 |
| FLUX.2 | Tùy biến thể | Phát triển tiếp họ FLUX, xem giấy phép từng bản |
| Z-Image | 6B | S3-DiT một luồng |
| Qwen-Image | Khoảng 20B | DiT và encoder Qwen, Apache 2.0 theo bài |
| Hunyuan-Image-3.0 | Khoảng 80B | DiT, xem điều khoản bản phát hành |
| SD4 Turbo | Bài gốc liệt kê 3B | Mục được nêu trong bảng tham khảo của repo, cần xác nhận model card trước khi dùng |

### Vì sao thay đổi này quan trọng?

Transformer mở rộng thuận tiện theo số token và mô hình đa phương thức, còn flow cho mục tiêu vận tốc phù hợp sampler ít bước. Bài DDPM vẫn giúp hiểu quá trình thêm nhiễu và cách đặt loss trước khi tiếp cận DiT.

![Hướng lấy mẫu đi từ t=1 về t=0. Đường cong chỉ minh họa cấu trúc, không phải phép đo sampler.](assets/cv3-rectified-flow.png)

*Hướng lấy mẫu đi từ t=1 về t=0. Đường cong chỉ minh họa cấu trúc, không phải phép đo sampler.*

## Thực hành

### Bước 1. Khối DiT với AdaLN

```python
import torch
import torch.nn as nn


class AdaLNZero(nn.Module):
    """
    Adaptive LayerNorm with a gate. Predicts (scale, shift, gate) from the conditioning.
    Init such that the whole block starts as identity ("zero init").
    """

    def __init__(self, dim, cond_dim):
        super().__init__()
        self.norm = nn.LayerNorm(dim, elementwise_affine=False)
        self.mlp = nn.Linear(cond_dim, dim * 3)
        nn.init.zeros_(self.mlp.weight)
        nn.init.zeros_(self.mlp.bias)

    def forward(self, x, cond):
        scale, shift, gate = self.mlp(cond).chunk(3, dim=-1)
        h = self.norm(x) * (1 + scale.unsqueeze(1)) + shift.unsqueeze(1)
        return h, gate.unsqueeze(1)


class DiTBlock(nn.Module):
    def __init__(self, dim=192, heads=3, mlp_ratio=4, cond_dim=192):
        super().__init__()
        self.adaln1 = AdaLNZero(dim, cond_dim)
        self.attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.adaln2 = AdaLNZero(dim, cond_dim)
        self.mlp = nn.Sequential(
            nn.Linear(dim, dim * mlp_ratio),
            nn.GELU(),
            nn.Linear(dim * mlp_ratio, dim),
        )

    def forward(self, x, cond):
        h, gate1 = self.adaln1(x, cond)
        a, _ = self.attn(h, h, h, need_weights=False)
        x = x + gate1 * a
        h, gate2 = self.adaln2(x, cond)
        x = x + gate2 * self.mlp(h)
        return x
```

`AdaLNZero` khởi tạo nhánh điều biến sao cho khối gần đồng nhất, rồi học dần phần hiệu chỉnh. Điều này giúp tối ưu khối transformer sâu.

### Bước 2. TinyDiT

```python
def timestep_embedding(t, dim):
    import math
    half = dim // 2
    freqs = torch.exp(-math.log(10000) * torch.arange(half, device=t.device) / half)
    args = t[:, None].float() * freqs[None]
    return torch.cat([args.sin(), args.cos()], dim=-1)


class TinyDiT(nn.Module):
    def __init__(self, image_size=16, patch_size=2, in_channels=3, dim=96, depth=4, heads=3):
        super().__init__()
        self.patch_size = patch_size
        self.num_patches = (image_size // patch_size) ** 2
        self.patch = nn.Conv2d(in_channels, dim, kernel_size=patch_size, stride=patch_size)
        self.pos = nn.Parameter(torch.zeros(1, self.num_patches, dim))
        self.time_mlp = nn.Sequential(
            nn.Linear(dim, dim * 2),
            nn.SiLU(),
            nn.Linear(dim * 2, dim),
        )
        self.blocks = nn.ModuleList([DiTBlock(dim, heads, cond_dim=dim) for _ in range(depth)])
        self.norm_out = nn.LayerNorm(dim, elementwise_affine=False)
        self.head = nn.Linear(dim, patch_size * patch_size * in_channels)

    def forward(self, x, t):
        n = x.size(0)
        x = self.patch(x)
        x = x.flatten(2).transpose(1, 2) + self.pos
        t_emb = self.time_mlp(timestep_embedding(t, self.pos.size(-1)))
        for blk in self.blocks:
            x = blk(x, t_emb)
        x = self.norm_out(x)
        x = self.head(x)
        return self._unpatchify(x, n)

    def _unpatchify(self, x, n):
        p = self.patch_size
        h = w = int(self.num_patches ** 0.5)
        x = x.view(n, h, w, p, p, -1).permute(0, 5, 1, 3, 2, 4).reshape(n, -1, h * p, w * p)
        return x
```

### Bước 3. Huấn luyện rectified flow

```python
import torch.nn.functional as F

def rectified_flow_train_step(model, x0, optimizer, device):
    model.train()
    x0 = x0.to(device)
    n = x0.size(0)
    t = torch.rand(n, device=device)
    epsilon = torch.randn_like(x0)
    x_t = (1 - t[:, None, None, None]) * x0 + t[:, None, None, None] * epsilon

    target_velocity = epsilon - x0
    pred_velocity = model(x_t, t)

    loss = F.mse_loss(pred_velocity, target_velocity)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    return loss.item()
```

So bài 10. Cấu trúc lấy mẫu $t $ và dùng loss hồi quy tương tự, đích ở đây là vận tốc $\epsilon-x_0$.

### Bước 4. Bộ lấy mẫu Euler

```python
@torch.no_grad()
def rectified_flow_sample(model, shape, steps=20, device="cpu"):
    model.eval()
    x = torch.randn(shape, device=device)
    dt = 1.0 / steps
    t = torch.ones(shape[0], device=device)
    for _ in range(steps):
        v = model(x, t)
        x = x - dt * v
        t = t - dt
    return x
```

Euler tích phân ODE ngược với 20 bước. Chất lượng so với DDPM nhiều bước phụ thuộc việc huấn luyện và độ cong của quỹ đạo.

### Bước 5. Kiểm tra đầu cuối

```python
import numpy as np

def synthetic_blobs(num=200, size=16, seed=0):
    rng = np.random.default_rng(seed)
    out = np.zeros((num, 3, size, size), dtype=np.float32)
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    for i in range(num):
        cx, cy = rng.uniform(4, size - 4, size=2)
        r = rng.uniform(2, 4)
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
        colour = rng.uniform(-1, 1, size=3)
        for c in range(3):
            out[i, c][mask] = colour[c]
    return torch.from_numpy(out)
```

Học TinyDiT trên đốm màu tổng hợp theo rectified flow. Sau 500 bước, quan sát các đốm màu có bắt đầu hiện ra không.

## Áp dụng

```python
from diffusers import FluxPipeline, StableDiffusion3Pipeline
import torch

pipe = FluxPipeline.from_pretrained(
    "black-forest-labs/FLUX.1-schnell",
    torch_dtype=torch.bfloat16,
).to("cuda")

out = pipe(
    prompt="a golden retriever surfing a tsunami, hyperrealistic, studio lighting",
    guidance_scale=0.0,           # schnell was trained without CFG
    num_inference_steps=4,
    max_sequence_length=256,
).images[0]
out.save("surf.png")
```

Ví dụ FLUX.1-schnell dùng bốn bước. Có thể thử FLUX.1-dev với nhiều bước hơn theo cấu hình và model card. Với SD3:

```python
pipe = StableDiffusion3Pipeline.from_pretrained(
    "stabilityai/stable-diffusion-3.5-large",
    torch_dtype=torch.bfloat16,
).to("cuda")
out = pipe(prompt, guidance_scale=3.5, num_inference_steps=28).images[0]
```

## Đầu ra của bài

- `outputs/prompt-dit-model-picker.md` · Chọn mô hình theo chất lượng, độ trễ và điều khoản.
- `outputs/skill-rectified-flow-trainer.md` · Khung huấn luyện AdaLN DiT và lấy mẫu Euler.

## Bài tập

1. **Dễ.** Học TinyDiT trên đốm tổng hợp 500 bước, so ảnh từ Euler 10, 20 và 50 bước.
2. **Vừa.** Thêm điều kiện lớp bằng cách ghép embedding lớp với embedding thời gian. Dùng 10 lớp theo màu đốm rồi lấy mẫu lớp 0, 5, 9 để xác minh màu.
3. **Khó.** Dùng hai mạng cùng kích thước, cùng dữ liệu và số bước học, một bản rectified flow và một bản DDPM. Tính khoảng cách Fréchet làm proxy FID và báo bản hội tụ nhanh hơn.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| DiT | Transformer khử nhiễu trên patch latent |
| AdaLN | Điều biến LayerNorm theo điều kiện bằng scale, shift, gate |
| MMDiT | Luồng chữ và ảnh có trọng số riêng, attention chung |
| Một luồng / hai luồng | Dùng chung hoặc tách trọng số theo phương thức |
| Rectified flow | Học trường vận tốc trên đường nội suy dữ liệu–nhiễu |
| Đích vận tốc | $\epsilon-x_0$ theo hướng xuôi của bài |
| CFG | Trộn dự đoán có và không có điều kiện |
| Schnell, Turbo, LCM | Các họ bản lấy mẫu ít bước |

## Đọc thêm

[Scalable Diffusion Models with Transformers (Peebles & Xie, 2023)](https://arxiv.org/abs/2212.09748) · Kiến trúc DiT.  
[Scaling Rectified Flow Transformers (Esser et al., SD3 paper)](https://arxiv.org/abs/2403.03206) · MMDiT và huấn luyện rectified flow quy mô lớn.  
[FLUX.1 model card and technical report (Black Forest Labs)](https://huggingface.co/black-forest-labs/FLUX.1-dev) · Cấu trúc các luồng của FLUX.  
[Z-Image: Efficient Image Generation Foundation Model (2025)](https://arxiv.org/html/2511.22699v1) · DiT một luồng.  
[Elucidating the Design Space of Diffusion (Karras et al., 2022)](https://arxiv.org/abs/2206.00364) · Không gian thiết kế diffusion.  
[Latent Consistency Models (Luo et al., 2023)](https://arxiv.org/abs/2310.04378) · Lấy mẫu ít bước với LCM.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/3d-gaussian-splatting) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/sam3-open-vocab-segmentation)
