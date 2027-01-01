---
schema: 1
id: generative-models-taxonomy-history
legacyId: phase-08-generative-ai/01-generative-models-taxonomy-history
title: Mô hình sinh — Phân loại và lịch sử
order: 1
numLabel: "01"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 02 (ML), Phase 03 (Deep Learning), Phase 07 bài 14 (Transformer )
summary: Các mô hình sinh ảnh, chữ, video và 3D trong bài được xếp vào năm nhóm.
  Nhìn vào điều mỗi nhóm mô hình hóa và cách nó lấy mẫu giúp chọn công cụ phù
  hợp với bài toán.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/01-generative-models-taxonomy-history/docs/en.md
---

## Vấn đề

Cho các mẫu lấy từ một phân phối chưa biết $p_{\text{data}}(x)$, mô hình sinh học cách tạo mẫu mới trông như cùng đến từ phân phối ấy. Khuôn mặt, câu chữ, tệp MIDI và cấu trúc protein đều có thể xét theo khung này.

Không gian dữ liệu có thể rất lớn. Một ảnh RGB 512×512 đã có khoảng 786 nghìn giá trị. Dữ liệu thật thường tập trung trên một vùng mỏng của không gian đó, trong khi ta có thể chỉ có chừng 10 triệu mẫu. Ước lượng mật độ trực tiếp cho toàn bộ không gian khó khả thi. Mỗi họ mô hình thay bài toán này bằng một bài toán có cấu trúc dễ xử lý hơn. Hiểu đánh đổi giải thích vì sao cùng một họ có thể mạnh ở miền này và yếu ở miền khác.

## Khái niệm

```mermaid
flowchart TD
    X["Dữ liệu và mục tiêu lấy mẫu"] --> A["Mật độ tường minh, tính được"]
    X --> B["Mật độ tường minh, dùng cận dưới"]
    X --> C["Bộ lấy mẫu ẩn"]
    X --> D["Score hoặc trường vận tốc"]
    X --> E["Codec rời rạc và mô hình tự hồi quy"]
```

1. **Mật độ tường minh, tính được.** Autoregressive như PixelCNN, WaveNet và GPT phân rã $p(x)=\prod_i p(x_i\mid x_{<i})$. Normalizing flow như RealNVP hoặc Glow biến đổi một phân phối đơn giản bằng hàm khả nghịch. Cả hai cho likelihood tính được. Tự hồi quy sinh tuần tự, còn flow phải giữ khả nghịch và tính được Jacobian.
2. **Mật độ tường minh với mục tiêu xấp xỉ.** Tối ưu cận dưới ELBO của $\log p(x)$. VAE (Kingma, 2013) dùng encoder–decoder với hậu nghiệm biến phân. DDPM (Ho và cộng sự, 2020) có diễn giải qua cận biến phân; loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* dự đoán nhiễu đơn giản hóa tương ứng một cách chọn trọng số. Diffusion được dùng rộng rãi cho ảnh, video và 3D.
3. **Mật độ ẩn.** GAN (Goodfellow, 2014) học generator $G(z)$ cho mẫu và discriminator $ D(x)$ phân biệt thật–giả. Một forward cho mẫu khi suy luận, nhưng huấn luyện đối kháng có thể mất ổn định. StyleGAN là ví dụ có chất lượng tốt trong miền ảnh hẹp.
4. **Score và thời gian liên tục.** Score là $\nabla_x\log p(x)$. Score matching và diễn giải SDE cho phép mô tả quá trình thêm/bỏ nhiễu liên tục. Flow matching (Lipman và cộng sự, 2023) học trường vận tốc với mục tiêu hồi quy không cần chạy solver trong lượt huấn luyện điển hình. Một số đường đi thẳng hơn có thể cần ít bước lấy mẫu. Stable Diffusion 3 và FLUX là ví dụ trong bài.
5. **Tự hồi quy trên mã rời rạc.** VQ-VAE hoặc lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* phần dư nén dữ liệu thành token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* rồi dùng Transformer học chuỗi. Bài nêu Parti, MuseNet, AudioLM và VALL-E. Cách này là mật độ tự hồi quy với tokenizer *(chú thích: công cụ chia văn bản thành token)* học được. Patch của hệ video như Sora minh họa việc nén đầu vào, còn cách sinh có thể là diffusion thay vì tự hồi quy trên mã rời rạc.

## Lược sử

| Mốc trong bài | Mô hình hoặc công trình | Ý nghĩa |
| --- | --- | --- |
| 2013 | VAE | Mục tiêu biến phân thực dụng cho mô hình sinh sâu. |
| 2014 | GAN | Học bộ sinh bằng tín hiệu thật–giả. |
| 2015–2016 | DRAW, PixelCNN | Sinh ảnh qua các bước phụ thuộc. |
| 2016–2018 | RealNVP, Glow | Flow khả nghịch với likelihood tính được. |
| 2017–2018 | Progressive GAN | Huấn luyện tăng dần độ phân giải ảnh. |
| 2019–2020 | StyleGAN, StyleGAN2 | Chất lượng và khả năng điều khiển trong miền hẹp. |
| 2020 | DDPM | Diffusion rời rạc trở thành phương án thực dụng. |
| 2021 | CLIP, DALL·E, VQGAN | Liên kết chữ và ảnh, sinh trên token ảnh. |
| 2022 | Imagen, SD 1, DALL·E 2 | Sinh ảnh theo chữ trở nên phổ biến. |
| 2021–2023 | LoRA, ControlNet | Thích ứng và điều kiện hóa mô hình. |
| 2023 | SDXL, Midjourney v5, flow matching | Tăng quy mô và đổi mục tiêu huấn luyện. |
| 2024 | Sora, SD3, FLUX.1 | Sinh video và rectified flow. |
| 2024–2025 | Veo, Kling, Runway Gen-3, Nano Banana | Sản phẩm sinh/chỉnh video hoặc ảnh dùng trong thực tế. |
| Mốc 2026 | Consistency và rectified flow | Tập trung vào lấy mẫu rất ít bước. |

## Năm câu hỏi để phân loại

1. Mô hình học pixel, latent, token rời rạc, Gaussian 3D, mesh hay waveform?
2. Có tính được $\log p(x)$ hay chỉ có bộ lấy mẫu?
3. Một forward hay nhiều bước lấy mẫu? Distillation hoặc huấn luyện đối kháng có thể rút số bước.
4. Điều kiện là gì: nhãn, chữ, ảnh, pose hay không điều kiện? Điều này ảnh hưởng loss và khối ghép.
5. Chấm bằng FID, CLIP score, IS, người đánh giá hay độ chính xác downstream? Mỗi chỉ số có giới hạn riêng (bài 14).

![Loss tái tạo so sánh đầu ra decoder với đầu vào. Chiều latent nhỏ hơn giúp nén dữ liệu.](assets/autoencoder-bottleneck.png)

*Loss tái tạo so sánh đầu ra decoder với đầu vào. Chiều latent nhỏ hơn giúp nén dữ liệu.*

## Thực hành

Demo khớp hỗn hợp hai Gaussian một chiều từ 2.000 mẫu. So histogram, KDE và một bộ sinh minh họa dựa trên lấy mẫu gần điểm có sẵn. Chạy `code/main.py`; màn hình cho kết quả kiểu:

```
explicit density (histogram): p(x in [-0.5, 0.5]) ≈ 0.38
approximate density (KDE):     p(x in [-0.5, 0.5]) ≈ 0.41
implicit (nearest-sample gen): 20 new samples printed, no p(x)
```

Histogram và KDE cho phép ước tính mật độ hoặc khối lượng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* trong khoảng $[-0{,}5,0{,}5]$. Bộ sinh minh họa trả mẫu, không cung cấp trực tiếp $ p(x)$ cho điểm bất kỳ.

## Áp dụng

| Bài toán | Hướng nên thử trong bài |
| --- | --- |
| Khuôn mặt miền cố định | StyleGAN2/3 để sinh nhanh. |
| Ảnh theo chữ đa miền | Latent diffusion hoặc flow matching, ví dụ SD3 hay FLUX. |
| Ảnh theo chữ nhanh | Distillation ít bước, như SDXL-Turbo hay LCM. |
| Video theo chữ | Diffusion Transformer hoặc flow matching, tùy hệ. |
| Tiếng nói và âm thanh | Mô hình tự hồi quy trên codec hoặc sinh latent audio. |
| Cảnh 3D | Tối ưu 3D Gaussian Splatting để tái tạo; prior sinh cho khung nhìn mới. |
| Ước lượng mật độ | Flow hoặc họ tự hồi quy có likelihood tính được. |
| Mô phỏng và vật lý | Flow matching hoặc SDE theo score để mô hình hóa trường liên tục. |

## Đầu ra của bài

Lưu tại `outputs/skill-model-chooser.md` để chọn họ, xếp phương án tự vận hành hoặc hosted, kiểm lỗi và tính chi phí.

```markdown
---
name: generative-model-chooser
description: Chọn họ mô hình sinh, backbone và phương án dịch vụ theo tác vụ và ngân sách.
version: 1.0.0
phase: 8
lesson: 01
tags: [generative, taxonomy]
---

Với mô tả tác vụ gồm phương thức dữ liệu, miền, ngân sách độ trễ, ngân sách tính toán và tín hiệu điều kiện, hãy trả về:
1. Họ mô hình. Chọn mô hình xác suất tường minh dễ tính, tường minh xấp xỉ (VAE hoặc diffusion), ngầm định (GAN), score/flow matching hoặc token tự hồi quy. Giải thích bằng một câu sát phương thức dữ liệu và độ trễ.
2. Backbone và bản tham chiếu mở. Nêu một mô hình có trọng số công khai để tinh chỉnh ngay, chẳng hạn SD3, Flux.1-dev, AudioCraft 2, StyleGAN3 hoặc 3D Gaussian Splatting.
3. Phương án dịch vụ. Xếp ba API theo đánh đổi chất lượng, giá và độ trễ, ví dụ fal.ai, Replicate, Stability, Runway, Veo, Kling hoặc ElevenLabs.
4. Lỗi đặc trưng. Nêu mode collapse, exposure bias, sampler drift, lỗi tokenizer hoặc hiện tượng tối ưu lệch theo CLIP score tùy họ.
5. Ngân sách. Ước tính số giờ huấn luyện trên một A100, chi phí suy luận mỗi mẫu và VRAM tối thiểu.
Loại GAN nếu tác vụ phải tính likelihood và loại tự hồi quy trên pixel nếu cần độ phân giải cao theo thời gian thực. Đánh dấu đề xuất tự huấn luyện từ đầu khi backbone mở đã bao phủ miền.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/01-generative-models-taxonomy-history/outputs/skill-model-chooser.md)

## Bài tập

1. **Dễ.** Với ChatGPT Image, Midjourney v7, Sora, Runway Gen-3 và ElevenLabs, tìm họ mô hình và backbone theo tài liệu kỹ thuật công khai. Ghi rõ mục nào chưa công bố.
2. **Vừa.** Một bài báo nói lấy mẫu nhanh hơn diffusion 100 lần. Viết ba câu hỏi kiểm mức tăng tốc khi thêm điều kiện và tăng độ phân giải.
3. **Khó.** Chọn miền như cấu trúc protein, CAD, phân tử hoặc quỹ đạo. Trả lời năm câu phân loại cho một mô hình dẫn đầu và phác thảo điểm cần thay đổi để cải thiện.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| Mô hình sinh | Học cách lấy mẫu theo phân phối dữ liệu; có thể cung cấp likelihood. |
| Mật độ tường minh | Có mô hình xác suất để tính hoặc xấp xỉ $\log p(x)$. |
| Mật độ ẩn | Mô hình biểu diễn phân phối bằng các mẫu tạo được. |
| ELBO | Cận dưới biến phân cho log-likelihood. |
| Score | Gradient theo dữ liệu của log-mật độ. |
| Giả thuyết đa tạp | Dữ liệu nhiều chiều tập trung gần cấu trúc ít chiều hơn. |
| Autoregressive | Phân rã phân phối chung thành tích các phân phối có điều kiện. |
| Latent | Biểu diễn ẩn mà decoder dùng để dựng dữ liệu. |

## Ghi chú triển khai · Chi phí suy luận theo họ

- **Tự hồi quy (nhóm 1 và 5).** Tách prefill và decode; có thể dùng KV cache, continuous batching và speculative decoding.
- **Diffusion và flow matching (nhóm 2 và 4).** Chi phí xấp xỉ số bước nhân chi phí một forward Transformer/U-Net tại kích thước latent. Chỉnh solver, distillation, batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và precision. Bản thân VAE đơn lẻ có thể lấy mẫu qua một decoder forward.
- **GAN (nhóm 3).** Một forward của $G$ cho mẫu. Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* tới mẫu đầu gần độ trễ toàn lượt, hợp với miền hẹp.

Khi đọc “nhanh hơn diffusion”, kiểm số bước, thời gian mỗi bước và cấu hình phần cứng, độ phân giải, điều kiện và chất lượng.

## Đọc thêm

- [Goodfellow et al. (2014). Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) · GAN gốc.  
- [Kingma & Welling (2013). Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) · Công trình VAE.  
- [Ho, Jain, Abbeel (2020). Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) · DDPM.  
- [Song et al. (2021). Score-Based Generative Modeling through SDEs](https://arxiv.org/abs/2011.13456) · Score và SDE.  
- [Lipman et al. (2023). Flow Matching for Generative Modeling](https://arxiv.org/abs/2210.02747) · Flow matching.  
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) · Rectified Flow Transformer trong SD3.

---

[Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/autoencoders-vae)
