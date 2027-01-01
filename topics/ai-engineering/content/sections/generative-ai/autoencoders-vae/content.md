---
schema: 1
id: autoencoders-vae
legacyId: phase-08-generative-ai/02-autoencoders-vae
title: Autoencoder và Variational Autoencoder (VAE)
order: 2
numLabel: "02"
durationMin: 75
type: Thực hành
language: Python
prereq: Lan truyền ngược và CNN; Phase 08 bài 01
summary: Autoencoder nén rồi tái tạo. VAE học một không gian mã có prior để có
  thể lấy mẫu, với phép tái tham số hóa $z=\mu+\sigma\epsilon$ đưa gradient qua
  bước lấy mẫu trong huấn luyện.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/02-autoencoders-vae/docs/en.md
---

## Vấn đề

Nén chữ số MNIST 784 pixel thành 16 số rồi tái tạo. Autoencoder thường có MSE thấp nhưng không gian mã có thể không phủ đều. Điểm lấy ngẫu nhiên ở vùng chưa được học có thể giải mã thành ảnh nhiễu. Ta cần một prior dễ lấy mẫu như $\mathcal N(0,I)$, muốn mẫu giải mã hợp lý và vẫn muốn tái tạo tốt.

VAE của Kingma năm 2013 cho encoder xuất một phân phối $q(z\mid x)$ theo đầu vào. Học để latent giải mã tốt, đồng thời kéo hậu nghiệm gần prior bằng KL. Khi sinh, lấy $ z$ từ prior rồi đưa vào decoder. VAE độc lập thường có đánh đổi về độ sắc của ảnh. Một ứng dụng quan trọng là làm bộ mã hóa và giải mã latent cho Stable Diffusion, FLUX và các mô hình sinh cùng kiểu.

## Khái niệm

```mermaid
flowchart TD
    X["Đầu vào x"] --> E["Encoder"]
    E --> P["Trung bình và log phương sai"]
    P --> Z["Lấy z qua tái tham số hóa"]
    N["Nhiễu Gaussian chuẩn"] --> Z
    Z --> D["Decoder"]
    D --> Y["Bản tái tạo"]
    P --> K["KL với prior"]
    X & Y --> R["Loss tái tạo"]
```

**Autoencoder thường.** $z=\operatorname{enc}(x)$, $\hat x=\operatorname{dec}(z)$; có thể học bằng $\lVert x-\hat x\rVert^2 $. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* này không tự đưa ra quy tắc lấy mẫu cho $ z$.

**Encoder VAE.** Xuất hai vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* $\mu(x)$ và $\log\sigma^2(x)$, định nghĩa hậu nghiệm gần đúng $\mathcal N(\mu,\operatorname{diag}(\sigma^2))$.

**Tái tham số hóa.** Tách nhiễu chuẩn $\epsilon\sim\mathcal N(0,I)$ độc lập với tham số. Viết mẫu $ z=\mu+\sigma\epsilon $. Khi giữ $\epsilon $ cố định trong lượt tính, gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* theo $\mu,\sigma$ đi qua biểu thức khả vi.

**Loss.** Tối thiểu hóa dạng âm của ELBO với MSE làm đại diện phần tái tạo Gaussian và $\beta$ làm trọng số KL:

$$
\begin{aligned}
\text{loss} &= \text{reconstruction} + \beta \cdot \mathrm{KL}[q(z \mid x) \,\Vert\, \mathcal{N}(0, I)] \\
&= \lVert x - \hat{x} \rVert^2 + \beta \cdot \sum_i \frac{\sigma_i^2 + \mu_i^2 - \log \sigma_i^2 - 1}{2}
\end{aligned}
$$

Phần tái tạo kéo $\hat x $ về $ x $. KL khuyến khích hậu nghiệm không rời prior quá xa. $\beta<1 $ thường ưu tiên tái tạo; $\beta>1$ tăng ràng buộc latent, có thể làm mất chi tiết. β-VAE dùng nút điều chỉnh này để nghiên cứu biểu diễn tách yếu tố.

**Lấy mẫu.** Rút $z\sim\mathcal N(0,I)$ rồi chạy decoder một forward.

![Ví dụ 2D tổng hợp. KL trong VAE khuyến khích posterior gần prior; điểm huấn luyện và hình chỉ minh họa.](assets/vae-latent-grid.png)

*Ví dụ 2D tổng hợp. KL trong VAE khuyến khích posterior gần prior; điểm huấn luyện và hình chỉ minh họa.*

## Thực hành

`code/main.py` dùng thư viện chuẩn, dữ liệu giả tám chiều từ hỗn hợp hai Gaussian, encoder và decoder là MLP một tầng ẩn. Tự tính tanh, forward, loss và lan truyền ngược để nhìn rõ các phép toán.

### Bước 1. Forward encoder

```python
def encode(x, enc):
    h = tanh(add(matmul(enc["W1"], x), enc["b1"]))
    mu = add(matmul(enc["W_mu"], h), enc["b_mu"])
    log_sigma2 = add(matmul(enc["W_sig"], h), enc["b_sig"])
    return mu, log_sigma2
```

Dự đoán log-phương-sai để đầu ra mạng không bị chặn dấu. Khi cần độ lệch chuẩn, dùng $\exp(0{,}5\log\sigma^2)$; theo dõi ổn định số với giá trị cực đoan.

### Bước 2. Tái tham số hóa rồi giải mã

```python
def reparameterize(mu, log_sigma2, rng):
    eps = [rng.gauss(0, 1) for _ in mu]
    sigma = [math.exp(0.5 * lv) for lv in log_sigma2]
    return [m + s * e for m, s, e in zip(mu, sigma, eps)]

def decode(z, dec):
    h = tanh(add(matmul(dec["W1"], z), dec["b1"]))
    return add(matmul(dec["W_out"], h), dec["b_out"])
```

### Bước 3. ELBO

```python
def elbo(x, x_hat, mu, log_sigma2, beta=1.0):
    recon = sum((a - b) ** 2 for a, b in zip(x, x_hat))
    kl = 0.5 * sum(math.exp(lv) + m * m - lv - 1 for m, lv in zip(mu, log_sigma2))
    return recon + beta * kl, recon, kl
```

Hai phân phối Gaussian cho KL dạng đóng. Tính trực tiếp thay vì tích phân hay lấy mẫu Monte Carlo cho KL trong ví dụ này. Hàm gốc trả loss cần **tối thiểu hóa**.

### Bước 4. Sinh mẫu

```python
def sample(dec, z_dim, rng):
    z = [rng.gauss(0, 1) for _ in range(z_dim)]
    return decode(z, dec)
```

Tạo vector Gaussian chuẩn đúng số chiều rồi chạy decoder.

## Các lỗi thường gặp

- **Posterior collapse.** $q(z\mid x)$ gần prior tới mức latent ít giữ nội dung của $ x $. Thử tăng $\beta$ từ mức thấp, free bits hoặc thay cách cân loss từng chiều.
- **Ảnh mờ.** Với MSE, trung bình của nhiều khả năng hợp lý có thể làm mờ chi tiết. Thử phân phối đầu ra khác, mã rời rạc hoặc thêm mô hình sinh trên latent như Stable Diffusion.
- **$\beta$ lớn quá sớm.** Bắt đầu nhỏ, ví dụ 0,01 trong phép thử, rồi tăng.
- **Latent quá nhỏ.** 16 chiều là ví dụ MNIST; ảnh lớn cần kiểm theo kiến trúc và miền. VAE của Stable Diffusion có thể biến $512\times512\times3 $ thành $ 64\times64\times4$: giảm tám lần theo mỗi cạnh, 64 lần về diện tích, khoảng 48 lần về số giá trị.

## Áp dụng

| Tình huống | Hướng thử |
| --- | --- |
| Latent ảnh cho diffusion | VAE Stable Diffusion, ví dụ `sd-vae-ft-ema`, hoặc autoencoder FLUX tương thích. |
| Latent audio | EnCodec, SoundStream hoặc DAC. |
| Latent video | Patch không gian–thời gian hoặc VAE video phù hợp. |
| Tách yếu tố | β-VAE, FactorVAE, TCVAE. |
| Token rời rạc | VQ-VAE hoặc RVQ. |
| Sinh latent liên tục | VAE và diffusion/flow hoạt động trong latent. |

Trong latent diffusion, encoder nén và decoder tái tạo, còn mô hình diffusion học phép sinh trong không gian nén. Với video có thể ghép VAE và DiT; với audio có thể ghép codec và Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* dự đoán mã.

## Đầu ra của bài

Lưu mẫu `outputs/skill-vae-trainer.md` để chọn kiến trúc, kích thước latent, phân phối decoder và cách đánh giá.

```markdown
---
name: vae-trainer
description: Đặc tả kiến trúc VAE, kích thước latent, lịch beta và cách đánh giá theo dữ liệu và ứng dụng.
version: 1.0.0
phase: 8
lesson: 02
tags: [vae, latent, generative]
---

Với hồ sơ dữ liệu (phương thức, độ phân giải, quy mô) và mục đích (tái tạo, lấy mẫu, hay mã hóa đầu vào cho latent diffusion hoặc token tự hồi quy), hãy trả về:
1. Biến thể. Chọn VAE chuẩn, beta-VAE, VQ-VAE, RVQ hoặc NVAE. Giải thích bằng một câu theo dữ liệu và việc dùng sau đó.
2. Kiến trúc. Đặc tả encoder/decoder, hệ số giảm kích thước, số kênh, chiều ẩn và khối attention. Nêu trọng số công khai như `sd-vae-ft-ema`, EnCodec, DAC, WAN-VAE nếu phù hợp.
3. Kích thước latent. Nêu chiều không gian, số kênh, bit mỗi mẫu và tỷ lệ nén so với dữ liệu thô.
4. Lịch beta. Nêu đoạn tăng dần, giá trị cuối và ngưỡng free bits nếu dùng.
5. Đánh giá. Dùng MSE, SSIM hoặc PSNR tái tạo, KL mỗi chiều, số chiều hoạt động, ngưỡng báo động posterior collapse và Fréchet distance giữa `q(z|x)` và prior.
Theo tiêu chí của mẫu, yêu cầu hạ beta nếu beta khi khởi động vượt 0,5. Dùng VAE Gaussian thường làm encoder tiềm ẩn cho diffusion hoặc flow matching khi cần mẫu ảnh sắc nét. Đánh dấu VQ-VAE có mức sử dụng codebook dưới 20% để rà quy tắc đặt lại mã.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/02-autoencoders-vae/outputs/skill-vae-trainer.md)

## Bài tập

1. **Dễ.** Đổi $\beta$ trong `code/main.py` thành 0,01; 0,1; 1,0; 5,0. Ghi MSE tái tạo và KL cuối lượt. Xác định lựa chọn Pareto trên dữ liệu giả.
2. **Vừa.** Đổi likelihood Gaussian sang Bernoulli với cross-entropy. So mẫu trên dữ liệu giả đã nhị phân hóa.
3. **Khó.** Xây VQ-VAE nhỏ: thay $z $ liên tục bằng tra vector gần nhất trong codebook $ K=32$. So MSE và đếm số mục được dùng để phát hiện codebook collapse.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| Autoencoder | Encoder–decoder học tái tạo qua mã nén. |
| VAE | Autoencoder học phân phối hậu nghiệm và regularize theo prior. |
| ELBO | Cận dưới của bằng chứng; thường tối thiểu hóa dấu âm của nó. |
| Tái tham số hóa | Viết $z=\mu+\sigma\epsilon$ với nhiễu độc lập tham số. |
| KL | Đo khác biệt giữa hậu nghiệm gần đúng và prior. |
| Posterior collapse | Hậu nghiệm ít phụ thuộc vào dữ liệu đầu vào. |
| β-VAE | VAE có trọng số $\beta$ cho KL. |
| VQ-VAE | Chọn mã từ codebook rời rạc. |

## Ghi chú triển khai · Bộ nhớ của VAE khi phục vụ diffusion

Trong pipeline Stable Diffusion, Flux hoặc SD3, VAE giải mã latent ở cuối mỗi yêu cầu. Với img2img hoặc inpainting, VAE còn mã hóa ảnh đầu vào. Ở độ phân giải 1024², giải mã có thể tạo đỉnh bộ nhớ activation, chẳng hạn khi tăng kích thước từ latent 128×128×16 của SD3/Flux lên RGB 1024×1024×3.

- **Chia batch *(chú thích: nhóm mẫu xử lý cùng lúc)* hoặc chia vùng ảnh.** Diffusers có `pipe.vae.enable_slicing()` và `pipe.vae.enable_tiling()`. Slicing giảm số mẫu giải mã đồng thời. Tiling xử lý từng vùng chồng lấp để giảm bộ nhớ tạm theo kích thước vùng, đổi lại có thể thấy đường nối nhẹ.
- **Chọn độ chính xác bộ giải mã phù hợp.** Giải mã độ phân giải cao trong fp16 có thể tràn số ở một số checkpoint VAE. Có thể dùng bf16 khi phần cứng hỗ trợ hoặc tăng phần tính toán nhạy cảm lên fp32. Bản `madebyollin/sdxl-vae-fp16-fix` là một checkpoint VAE cho SDXL được điều chỉnh để chạy fp16.

## Đọc thêm

- [Kingma & Welling (2013). Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) · Bài báo VAE gốc.  
- [Higgins et al. (2017). β-VAE: Learning Basic Visual Concepts with a Constrained Variational Framework](https://openreview.net/forum?id=Sy2fzU9gl) · β-VAE và biểu diễn tách yếu tố.  
- [van den Oord et al. (2017). Neural Discrete Representation Learning](https://arxiv.org/abs/1711.00937) · VQ-VAE.  
- [Vahdat & Kautz (2021). NVAE: A Deep Hierarchical Variational Autoencoder](https://arxiv.org/abs/2007.03898) · VAE phân tầng NVAE.  
- [Rombach et al. (2022). High-Resolution Image Synthesis with Latent Diffusion Models](https://arxiv.org/abs/2112.10752) · Latent diffusion và autoencoder.  
- [Défossez et al. (2022). High Fidelity Neural Audio Compression](https://arxiv.org/abs/2210.13438) · Nén audio bằng EnCodec.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/generative-models-taxonomy-history) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/gans-generator-discriminator)
