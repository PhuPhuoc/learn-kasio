---
schema: 1
id: diffusion-ddpm-from-scratch
legacyId: phase-08-generative-ai/06-diffusion-ddpm-from-scratch
title: Mô hình diffusion — Tự triển khai DDPM
order: 6
numLabel: "06"
durationMin: 75
type: Thực hành
language: Python
prereq: Lan truyền ngược , Phase 08 bài 02 (VAE)
summary: Thêm nhiễu Gaussian từng bước, huấn luyện một mạng dự đoán nhiễu rồi đi
  theo chuỗi ngược để lấy mẫu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/06-diffusion-ddpm-from-scratch/docs/en.md
---

## Vấn đề

Mục tiêu là học lấy mẫu từ $p_{\text{data}}$. GAN có thể khó tối ưu vì minimax; decoder Gaussian của VAE có thể cho mẫu mờ. Sohl-Dickstein và cộng sự năm 2015 xây chuỗi Markov thuận $ q(x_t\mid x_{t-1})$ để thêm nhiễu và chuỗi ngược học được $ p_\theta(x_{t-1}\mid x_t)$. DDPM của Ho, Jain và Abbeel năm 2020 cho công thức huấn luyện đơn giản bằng dự đoán nhiễu. Mục tiêu liên quan tới cận biến phân, còn loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* dùng trong thực hành có thể tối ưu như một bài hồi quy.

## Khái niệm

```mermaid
flowchart TD
    X["Dữ liệu sạch x₀"] --> N["Chọn t và lấy nhiễu ε"]
    N --> Q["Tạo trực tiếp xₜ"]
    Q --> P["Mạng dự đoán ε từ xₜ và t"]
    P --> L["MSE theo nhiễu đã thêm"]
    Z["Khi sinh: bắt đầu từ Gaussian"] --> R["Lặp bước khử nhiễu đã học"]
    P --> R
    R --> Y["Mẫu đầu ra"]
```

**Quá trình thuận.** Viết $\alpha_t=1-\beta_t $, $\bar\alpha_t=\prod_{s=1}^{t}\alpha_s $. Sau nhiều bước, điều kiện theo $ x_0$ vẫn là Gaussian dạng đóng:

$$
q(x_t \mid x_0) = \mathcal{N}\left( \sqrt{\bar{\alpha}_t} \cdot x_0, (1 - \bar{\alpha}_t) \cdot I \right)
$$

Schedule tuyến tính từ $10^{-4}$ đến 0,02 trong $ T=1.000 $ bước là cấu hình minh họa. Ở cuối chuỗi, $ x_T$ gần nhiễu chuẩn.

**Quá trình ngược.** Huấn luyện $\epsilon_\theta(x_t,t)$ để dự đoán nhiễu. Sau đó một bước lấy mẫu có dạng:

$$
x_{t-1} = \frac{1}{\sqrt{\alpha_t}} \cdot \left( x_t - \frac{\beta_t}{\sqrt{1 - \bar{\alpha}_t}} \cdot \epsilon_\theta(x_t, t) \right) + \sigma_t \cdot z
$$

$\sigma_t $ có thể dùng căn của phương sai đã chọn hoặc được học. Hạng trung bình theo công thức hậu nghiệm $ q(x_{t-1}\mid x_t,x_0)$ sau khi thế ước lượng $ x_0$ từ nhiễu dự đoán. Chỉ thêm nhiễu ở các bước có quy định của sampler.

**Loss huấn luyện.**

$$
L_{\text{simple}} = \mathbb{E}_{x_0, t, \epsilon} \left[ \left\lVert \epsilon - \epsilon_\theta\left( \sqrt{\bar{\alpha}_t} \cdot x_0 + \sqrt{1 - \bar{\alpha}_t} \cdot \epsilon, t \right) \right\rVert^2 \right]
$$

Lấy $x_0 $, chọn $ t $, lấy $\epsilon\sim\mathcal N(0,I)$ rồi tính $ x_t$ trực tiếp. Tối ưu MSE nhiễu, không cần mô phỏng cả chuỗi thuận ở mỗi ví dụ.

**Lấy mẫu.** Bắt đầu từ $x_T\sim\mathcal N(0,I)$, lặp bước ngược từ $ T$ về 1.

## Vì sao cách này hoạt động?

1. **Chia bài toán thành mức nhiễu.** Cùng mạng học nhiều mức: gần sạch, gần nhiễu thuần và trung gian. Tín hiệu huấn luyện chia sẻ trọng số xuyên các mức.
2. **Liên hệ score matching.** Với nhiễu Gaussian, dự đoán nhiễu có liên hệ tới score có điều kiện $\nabla_{x_t}\log q(x_t\mid x_0)$. Tối ưu hồi quy theo dữ liệu cho thông tin về score biên của phân phối bị nhiễu, dùng để mô hình hóa đường đi ngược.
3. **Liên hệ ELBO.** Các KL theo bước rút về MSE trên nhiễu với một số hệ số trong tham số hóa DDPM. Loss đơn giản bỏ các hệ số này và cho mẫu tốt trong thực nghiệm được nêu.

![Ảnh tổng hợp. Hệ số tín hiệu giảm theo thời gian; bộ lấy mẫu học cách đi theo chiều ngược.](assets/diffusion-denoise.png)

*Ảnh tổng hợp. Hệ số tín hiệu giảm theo thời gian; bộ lấy mẫu học cách đi theo chiều ngược.*

## Thực hành

`code/main.py` minh họa DDPM một chiều trên hai mode. MLP nhỏ nhận $(x_t,t)$ và trả nhiễu dự đoán.

### Bước 1. Schedule thuận dạng đóng

```python
betas = [1e-4 + (0.02 - 1e-4) * t / (T - 1) for t in range(T)]
alphas = [1 - b for b in betas]
alpha_bars = []
cum = 1.0
for a in alphas:
    cum *= a
    alpha_bars.append(cum)
```

### Bước 2. Lấy mẫu $x_t$ trực tiếp

```python
def forward_sample(x0, t, alpha_bars, rng):
    a_bar = alpha_bars[t]
    eps = rng.gauss(0, 1)
    x_t = math.sqrt(a_bar) * x0 + math.sqrt(1 - a_bar) * eps
    return x_t, eps
```

### Bước 3. Một bước huấn luyện

```python
def train_step(x0, model, alpha_bars, rng):
    t = rng.randrange(T)
    x_t, eps = forward_sample(x0, t, alpha_bars, rng)
    eps_hat = model_forward(model, x_t, t)
    loss = (eps - eps_hat) ** 2
    return loss, gradient_step(model, ...)
```

### Bước 4. Lấy mẫu ngược

```python
def sample(model, alpha_bars, T, rng):
    x = rng.gauss(0, 1)
    for t in range(T - 1, -1, -1):
        eps_hat = model_forward(model, x, t)
        beta_t = 1 - alphas[t]
        x = (x - beta_t / math.sqrt(1 - alpha_bars[t]) * eps_hat) / math.sqrt(alphas[t])
        if t > 0:
            x += math.sqrt(beta_t) * rng.gauss(0, 1)
    return x
```

Bài nêu ví dụ 40 bước nhiễu, MLP 24 đơn vị và khoảng 200 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* để mô phỏng phân phối hai mode. Kiểm histogram thực tế.

## Điều kiện theo thời gian

Có thể biến $t$ thành cặp sin/cos theo nhiều tần số như vị trí Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, đưa qua MLP rồi truyền vào mạng. FiLM hoặc nhóm norm có điều kiện dùng projection đổi embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* thời gian thành scale/bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* theo kênh. Demo minh họa ghép embedding; U-Net thực tế thường đưa điều kiện vào nhiều khối.

## Các lỗi thường gặp

- **Schedule không phù hợp.** Linear là mốc DDPM; cosine (Nichol–Dhariwal) là một lựa chọn khi muốn so chất lượng ở cùng compute.
- **Đưa $t$ thô.** Ví dụ nhỏ có thể chạy; ảnh thường cần embedding ổn định hơn.
- **Đổi mục tiêu dự đoán.** Với tham số hóa VP, có thể học $v=\alpha\epsilon-\sigma x_0 $ thay $\epsilon$. V-prediction của diffusion và vận tốc của flow matching có các quy ước khác nhau.
- **CFG.** Đánh giá cả có và không điều kiện. Theo quy ước của bài, $\epsilon_{\rm cfg}=(1+w)\epsilon_{\rm cond}-w\epsilon_{\rm uncond}$. API viết $\epsilon_{\rm uncond}+s(\epsilon_{\rm cond}-\epsilon_{\rm uncond})$ dùng $ s=1+w$.
- **Quá nhiều bước.** Có thể dùng DDIM, DPM-Solver hoặc distillation; đo biến đổi chất lượng trên cùng tập.

## Áp dụng

| Vai trò | Hướng |
| --- | --- |
| Ảnh pixel-space nhỏ | DDPM và U-Net. |
| Ảnh latent | Autoencoder và U-Net hoặc DiT. |
| Video | DiT theo không gian và thời gian. |
| Audio | Diffusion trên đặc trưng nén. |
| Mô phỏng khoa học | Diffusion có đối xứng phù hợp, tùy biểu diễn. |

Flow matching ở bài 13 cho một cách học trường liên tục có thể lấy mẫu ít bước.

## Đầu ra của bài

Lưu `outputs/skill-diffusion-trainer.md` để chọn schedule, mục tiêu dự đoán, sampler, guidance và cách chấm.

```markdown
---
name: diffusion-trainer
description: Cấu hình lịch nhiễu, mục tiêu dự đoán, sampler và phép đánh giá cho diffusion.
version: 1.0.0
phase: 8
lesson: 06
tags: [diffusion, ddpm, training]
---

Với hồ sơ dữ liệu (phương thức, độ phân giải, số mẫu), nguồn lực (giờ GPU, VRAM tối thiểu), mục tiêu FID hoặc cách sử dụng, hãy trả về:
1. Lịch nhiễu. Tuyến tính, cosine của Nichol hoặc sigmoid. Chọn T, ví dụ 1.000 cho DDPM tham chiếu hoặc 256 cho biến thể nhanh.
2. Mục tiêu dự đoán. Epsilon, v-prediction hoặc x_0. Giải thích theo độ phân giải và SNR của lịch.
3. Kiến trúc. Độ sâu và số kênh U-Net cho không gian pixel, DiT cho latent hoặc U-Net 3D/DiT cho video. Chọn embedding thời gian như sinusoidal và MLP, FiLM hoặc AdaLN.
4. Sampler. DDIM (20–50), DPM-Solver++ (10–20), Euler-A cho mẫu sáng tạo hoặc mô hình chưng cất 1–4 bước. Đề xuất CFG w.
5. Đánh giá. FID, KID, CLIP score hoặc chọn mẫu bởi người chấm. Chỉ định cỡ mẫu (từ 10.000 cho FID) và cách quét CFG w.
Ưu tiên latent diffusion từ 256×256 trở lên nếu giữ chất lượng với khoảng 1/16 FLOP như giả định của mẫu. Với sinh có điều kiện, kiểm tra hỗ trợ CFG và chất lượng của nhánh vô điều kiện. Đánh dấu lịch có beta_T > 0,1 vì nguy cơ bão hòa hoặc bất ổn.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/06-diffusion-ddpm-from-scratch/outputs/skill-diffusion-trainer.md)

## Bài tập

1. **Dễ.** Đổi $T$ từ 40 xuống 10, so histogram đầu ra; thử thêm vài mức để tìm khi hai mode biến mất.
2. **Vừa.** Đổi dự đoán $\epsilon $ sang $ v$, suy lại bước ngược và so mẫu.
3. **Khó.** Thêm CFG với nhãn $c\in\{0,1\}$. Bỏ điều kiện 10% khi học. Dùng công thức $(1+w)\epsilon_{\rm cond}-w\epsilon_{\rm uncond}$ khi lấy mẫu, đo tỉ lệ đúng mode ở $ w=0,1,3,7$.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| Quá trình thuận | Chuỗi Markov cố định thêm nhiễu. |
| Quá trình ngược | Các bước giảm nhiễu học được. |
| Schedule β | Phương sai nhiễu theo bước. |
| $\bar\alpha $ | Tích lũy $\prod(1-\beta_t)$, dùng lấy mẫu trực tiếp $ x_t$. |
| Simple loss | MSE giữa nhiễu thật và dự đoán. |
| ε-prediction | Dự đoán nhiễu. |
| V-prediction | Mục tiêu kết hợp nhiễu và dữ liệu. |
| DDPM | Denoising Diffusion Probabilistic Models. |
| DDIM | Kiểu lấy mẫu cùng mô hình nhiễu, có chế độ tất định. |
| CFG | Kết hợp dự đoán có và không điều kiện. |

## Ghi chú triển khai · Số bước suy luận

1. **Đổi sampler, giữ trọng số.** DDIM 20–50 bước, DPM-Solver++ 10–20 hoặc UniPC 8–16 là mốc trong bài.
2. **Distillation.** Progressive distillation, consistency, LCM hay các bản Turbo học để giảm còn khoảng 1–4 bước tùy bài.
3. **Tối ưu mỗi bước.** Thử `torch.compile`, backend tối ưu, xFormers/SDPA và bf16 theo phần cứng.

Ước lượng độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* bằng số bước nhân chi phí mỗi bước, cộng VAE decode. Với batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, đo cả throughput, bộ nhớ và tỷ lệ hồi quy chất lượng.

## Đọc thêm

- [Sohl-Dickstein et al. (2015). Deep Unsupervised Learning using Nonequilibrium Thermodynamics](https://arxiv.org/abs/1503.03585) · Diffusion giai đoạn đầu.  
- [Ho, Jain, Abbeel (2020). Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) · DDPM.  
- [Song, Meng, Ermon (2021). Denoising Diffusion Implicit Models](https://arxiv.org/abs/2010.02502) · DDIM.  
- [Nichol & Dhariwal (2021). Improved DDPM](https://arxiv.org/abs/2102.09672) · Cosine schedule và phương sai học được.  
- [Dhariwal & Nichol (2021). Diffusion Models Beat GANs on Image Synthesis](https://arxiv.org/abs/2105.05233) · Classifier guidance và diffusion.  
- [Ho & Salimans (2022). Classifier-Free Diffusion Guidance](https://arxiv.org/abs/2207.12598) · Classifier-free guidance.  
- [Karras et al. (2022). Elucidating the Design Space of Diffusion-Based Generative Models (EDM)](https://arxiv.org/abs/2206.00364) · Tham số hóa EDM.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/stylegan) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/latent-diffusion-stable-diffusion)
