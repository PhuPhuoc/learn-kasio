---
schema: 1
id: gans-generator-discriminator
legacyId: phase-08-generative-ai/03-gans-generator-discriminator
title: GAN — Generator và discriminator
order: 3
numLabel: "03"
durationMin: 75
type: Thực hành
language: Python
prereq: Lan truyền ngược , optimizer và Phase 08 bài 02 (VAE)
summary: GAN học trực tiếp cách tạo mẫu. Generator cố tạo mẫu hợp lý, còn
  discriminator học dấu hiệu phân biệt mẫu thật với mẫu do generator tạo.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/03-gans-generator-discriminator/docs/en.md
---

## Vấn đề

MSE của decoder có thể chọn trung bình giữa nhiều khả năng; trung bình của ảnh chữ số hợp lý thường thiếu sắc nét. Ta muốn thưởng tính hợp lý của ảnh. Goodfellow và cộng sự cho discriminator $D(x)$ học từ ảnh thật và ảnh sinh. Generator $ G(z)$ cập nhật dựa trên điểm của $ D $. Tín hiệu này thay đổi khi hai mạng học; nếu đi tới cân bằng lý tưởng, $ G $ khớp phân phối dữ liệu mà không cần tính $\log p(x)$.

Đây là bài toán minimax:

$$
\min_G \max_D \; \mathbb{E}_{\text{real}}[\log D(x)] + \mathbb{E}_{\text{fake}}[\log(1 - D(G(z)))]
$$

Diffusion và flow matching phổ biến hơn cho sinh đa miền. GAN vẫn được dùng cho miền hẹp, cho discriminator bổ sung loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* về tính thật của ảnh và cho một số phương pháp distillation sinh ít bước như SDXL-Turbo. LCM cũng giảm bước nhưng dùng mục tiêu consistency, không đồng nhất với adversarial distillation.

## Khái niệm

```mermaid
flowchart TD
    Z["Nhiễu z"] --> G["Generator"]
    G --> F["Mẫu sinh"]
    X["Mẫu thật"] --> D["Discriminator"]
    F --> D
    D --> LD["Cập nhật discriminator"]
    D --> LG["Gradient qua D để cập nhật G"]
    LG --> G
```

**Generator.** Ánh xạ nhiễu $z\sim\mathcal N(0,I)$ thành mẫu $\hat x$. Dạng mạng thường giống decoder.

**Discriminator.** Trả điểm hoặc xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* mẫu thật. Dạng BCE dùng nhãn 1 cho thật và 0 cho sinh.

**Hai lượt cập nhật.** Loss của $D $ là $-[\log D(x)+\log(1-D(G(z)))]$. Loss generator không bão hòa là $-\log D(G(z))$. Dạng minimax gốc cho $ G $ có thể rất ít gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* khi $ D $ phân biệt mẫu giả với độ tin cậy cao. Huấn luyện luân phiên hai mạng, ví dụ một lượt $ D $ rồi một lượt $ G$.

Nếu $G $ khớp phân phối dữ liệu, $ D$ tối ưu không phân biệt được và ra 0,5. Trên thực tế, có thể mất mode, mất gradient hoặc dao động do LR, batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và tương quan tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* hai mạng.

## Các biến thể giúp GAN ổn định

| Mốc | Biến thể | Thay đổi |
| --- | --- | --- |
| 2015 | DCGAN | Conv, conv chuyển vị, normalization và LeakyReLU. |
| 2017 | WGAN/WGAN-GP | Dùng critic Wasserstein, có thể áp gradient penalty. |
| 2017–2018 | Spectral normalization | Hạn chế chuẩn toán tử của lớp trong discriminator. |
| 2017–2018 | Progressive GAN | Học từ độ phân giải thấp rồi tăng dần. |
| 2019–2020 | StyleGAN/StyleGAN2 | Mapping network và điều chế style để sinh ảnh miền hẹp. |
| 2021 | StyleGAN3 | Xử lý aliasing và cải thiện tính đẳng biến khi dịch. |
| 2022 | StyleGAN-XL | Mở quy mô và điều kiện theo lớp. |
| Mốc 2024 | R3GAN | Mục tiêu và regularization cải tiến. |

![Khi D(G(z)) gần 0, loss không bão hòa vẫn tạo tín hiệu mạnh trên logit của discriminator.](assets/gan-minimax.png)

*Khi D(G(z)) gần 0, loss không bão hòa vẫn tạo tín hiệu mạnh trên logit của discriminator.*

## Thực hành

`code/main.py` huấn luyện GAN nhỏ trên hỗn hợp hai Gaussian một chiều. $G $ và $ D$ là MLP một tầng ẩn. Tự viết forward, backward và vòng minimax để quan sát gradient yếu và mất mode.

### Bước 1. Loss không bão hòa

Khi $D(G(z))$ rất nhỏ, $\log(1-D(G(z)))$ gần 0 và tín hiệu gradient qua logit có thể yếu. Với $-\log D(G(z))$, gradient theo logit vẫn mạnh hơn ở vùng đó.

```python
def g_loss(d_fake):
    # maximize log D(G(z))  <=>  minimize -log D(G(z))
    return -sum(math.log(max(p, 1e-8)) for p in d_fake) / len(d_fake)
```

### Bước 2. Luân phiên cập nhật

```python
for step in range(steps):
    # train D
    real_batch = sample_real(batch_size)
    fake_batch = [G(z) for z in sample_noise(batch_size)]
    update_D(real_batch, fake_batch)

    # train G
    fake_batch = [G(z) for z in sample_noise(batch_size)]  # fresh fakes
    update_G(fake_batch)
```

Tạo mẫu mới cho lượt $G $ và kiểm luồng gradient qua $ D$ khi cập nhật riêng từng mạng.

### Bước 3. Theo dõi mất mode

```python
if step % 200 == 0:
    samples = [G(z) for z in sample_noise(500)]
    mode_a = sum(1 for s in samples if s < 0)
    mode_b = 500 - mode_a
    if min(mode_a, mode_b) < 50:
        print("  [!] mode collapse: one mode is starved")
```

Nếu tỉ lệ mẫu dồn vào một trong hai mode, xem phân bố theo thời gian để phát hiện. Điểm loss đơn lẻ có thể chưa phản ánh mode còn thiếu.

## Các lỗi thường gặp

- **$D $ học quá nhanh.** Thử giảm LR của $ D$ 2–5 lần hoặc thêm nhiễu đầu vào; xem chất lượng mẫu thay vì dùng ngưỡng accuracy cứng.
- **$G$ chỉ sinh một mode.** Thử minibatch discrimination, nhiễu đầu vào hoặc WGAN-GP.
- **Rò thống kê qua batch norm.** Xem cách xử lý batch thật và giả. Cân nhắc normalization theo mẫu hoặc spectral normalization.
- **FID và IS nhiễu khi ít mẫu.** Ghi số mẫu cố định khi so; bản gốc gợi ý cỡ 10.000 mẫu cho đánh giá.
- **Một lần sinh vẫn có thể cần chọn lại mẫu.** Tác vụ có điều kiện có thể dùng truncation, chọn mẫu hoặc guidance tùy họ.

## Áp dụng

| Tình huống | Hướng trong bài |
| --- | --- |
| Khuôn mặt miền cố định | StyleGAN3. |
| Ảnh cách điệu | StyleGAN-XL hoặc diffusion gắn LoRA. |
| Chuyển đổi ảnh–ảnh | Pix2Pix, CycleGAN hoặc ControlNet. |
| Ảnh theo chữ ít bước | Distillation như SDXL-Turbo hoặc SD3-Turbo. |
| Loss perceptual bổ sung | Discriminator nhỏ trên patch hoặc ảnh cắt. |
| Đa phương thức, miền mở | Cân nhắc diffusion hay flow matching. |

## Đầu ra của bài

Lưu `outputs/skill-gan-debugger.md` để đọc loss, mẫu, cỡ dữ liệu, rồi lập thứ tự nguyên nhân và phép thử.

```markdown
---
name: gan-debugger
description: Chẩn đoán lỗi huấn luyện GAN từ đường loss và lưới ảnh mẫu, rồi nêu một thay đổi cụ thể.
version: 1.0.0
phase: 8
lesson: 03
tags: [gan, adversarial, debugging]
---

Với lượt chạy GAN bị lỗi (loss của D và G, lưới mẫu, cỡ dữ liệu, optimizer), hãy trả về:
1. Chẩn đoán. Chọn một nguyên nhân trong mode collapse, D quá mạnh/yếu, gradient tiêu biến, rò batch norm, D overfit, learning rate lệch hoặc khởi tạo xấu.
2. Bằng chứng. Chỉ vị trí trên đường loss hoặc mẫu, ví dụ `D(fake) < 0.05` tại bước 500 gợi ý D quá mạnh.
3. Cách sửa. Chọn một thay đổi cụ thể như `lr_D = lr_G / 2`, đổi BN sang IN, thêm spectral norm cho D, WGAN-GP với lambda 10, giảm nửa batch hoặc thêm nhiễu Gaussian 0,1 vào đầu vào D.
4. Quy trình chạy lại. Nêu seed, số bước trước khi đo lại và điều kiện đạt, ví dụ FID dưới baseline ở bước 20.000.
5. Dự phòng. Nếu một lượt chạy lại chưa cải thiện, cân nhắc StyleGAN hoặc R3GAN, hoặc diffusion hay flow matching nếu dữ liệu quá đa dạng.
Khi D đã bão hòa, ưu tiên xử lý D trước và tránh tăng learning rate của G hoặc thêm regularization cho G để chữa lỗi của D. Nếu huấn luyện sụp trong 100 bước, rà khởi tạo và learning rate trước.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/03-gans-generator-discriminator/outputs/skill-gan-debugger.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` theo mặc định. Đổi `D_LR=5*G_LR`, chạy lại và đo thời điểm loss $G$ gần hằng.
2. **Vừa.** Đổi BCE sang WGAN với $L_D=\mathbb E[D(\text{giả})]-\mathbb E[D(\text{thật})]$ và $ L_G=-\mathbb E[D(\text{giả})]$. Clip trọng số $ D$ vào `[-0.01,0.01]`. So ổn định và thời gian hội tụ.
3. **Khó.** Mở rộng sang hỗn hợp tám Gaussian 2D trên vòng. Đếm mode ở bước 1K, 5K, 10K. Thêm minibatch discrimination rồi đo lại.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| Generator | Ánh xạ từ nhiễu sang mẫu. |
| Discriminator | Chấm điểm thật–giả. |
| Minimax | Tối thiểu theo $G $ và tối đa theo $ D$. |
| Loss không bão hòa | Dùng $-\log D(G(z))$ cho $ G$. |
| Mode collapse | Bộ sinh bỏ sót một phần các mode của phân phối dữ liệu. |
| WGAN | Học critic để xấp xỉ khoảng cách Wasserstein. |
| Spectral norm | Ràng buộc chuẩn toán tử nhằm kiểm soát độ dốc. |
| StyleGAN | Họ GAN điều khiển generator bằng style qua các tầng. |

## Ghi chú triển khai · Một forward

GAN sinh một forward, nên không có prefill/decode như LM. Không cần KV cache; bộ nhớ chủ yếu là trọng số và activation. Khi các yêu cầu cùng kích thước, batching tĩnh có thể đủ. Adversarial distillation dùng discriminator trong huấn luyện để rút một mạng sinh nhiều bước thành rất ít lượt forward, giữ chất lượng trong giới hạn xác minh.

## Đọc thêm

- [Goodfellow et al. (2014). Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) · GAN gốc.  
- [Radford et al. (2015). Unsupervised Representation Learning with DCGAN](https://arxiv.org/abs/1511.06434) · DCGAN.  
- [Arjovsky, Chintala, Bottou (2017). Wasserstein GAN](https://arxiv.org/abs/1701.07875) · Wasserstein GAN.  
- [Miyato et al. (2018). Spectral Normalization for GANs](https://arxiv.org/abs/1802.05957) · Spectral normalization.  
- [Karras et al. (2020). Analyzing and Improving the Image Quality of StyleGAN](https://arxiv.org/abs/1912.04958) · Cải tiến StyleGAN2.  
- [Karras et al. (2021). Alias-Free Generative Adversarial Networks](https://arxiv.org/abs/2106.12423) · StyleGAN3 giảm aliasing.  
- [Sauer et al. (2023). Adversarial Diffusion Distillation](https://arxiv.org/abs/2311.17042) · Adversarial Diffusion Distillation.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/autoencoders-vae) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/conditional-gans-pix2pix)
