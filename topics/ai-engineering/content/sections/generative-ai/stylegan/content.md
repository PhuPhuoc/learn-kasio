---
schema: 1
id: stylegan
legacyId: phase-08-generative-ai/05-stylegan
title: StyleGAN — Điều khiển style theo độ phân giải
order: 5
numLabel: "05"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 08 bài 03 (GAN), chuẩn hóa và CNN
summary: StyleGAN ánh xạ $z $ sang latent trung gian $ w $, rồi đưa style vào
  các tầng tổng hợp thay vì dùng $ z$ trực tiếp làm tensor đầu vào ảnh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/05-stylegan/docs/en.md
---

## Vấn đề

DCGAN ánh xạ $z $ sang ảnh qua các tầng tích chập chuyển vị. Tư thế, ánh sáng, danh tính và nền có thể đan vào cùng biểu diễn, nên đổi một chiều của $ z$ dễ thay nhiều thuộc tính cùng lúc.

StyleGAN của Karras và cộng sự bắt đầu synthesis từ một hằng số học được $4\times4\times512 $. MLP tám tầng đưa $ z\in Z $ sang $ w\in W $. Các tầng dùng thông số affine từ $ w $ để điều chế style. Nhiễu riêng cho mỗi tầng điều khiển chi tiết ngẫu nhiên như sợi tóc. Có thể dùng $ w $ từ ảnh A ở tầng độ phân giải thấp, $ w$ từ ảnh B ở tầng cao để thử đổi cấu trúc thô và chi tiết tinh. Khả năng tách thuộc tính là xu hướng thực nghiệm, không bảo đảm từng chiều hoàn toàn độc lập.

## Khái niệm

```mermaid
flowchart TD
    Z["z từ Gaussian chuẩn"] --> W["MLP: z sang w"]
    W --> A["Affine ở từng mức"]
    C["Hằng số học được 4 × 4 × 512"] --> S["Tổng hợp từ thô đến tinh"]
    A --> S
    N["Nhiễu từng tầng"] --> S
    S --> Y["Ảnh đầu ra"]
```

**Mapping network.** MLP $f:Z\to W $. $ z $ thường là Gaussian chuẩn 512 chiều. Không buộc $ W$ có cùng dạng phân phối.

**Synthesis.** Từ hằng số học được, các block tăng độ phân giải qua 4, 8, 16,…, 1.024. StyleGAN đời đầu dùng tích chập, nhiễu và AdaIN tại nhiều mức. StyleGAN2 thay phần điều chế theo cách khác.

**AdaIN.**

$$
\mathop{\mathrm{AdaIN}}(x, y) = y_{\text{scale}} \cdot \frac{x - \mathop{\mathrm{mean}}(x)}{\mathop{\mathrm{std}}(x)} + y_{\text{bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*}}
$$

Scale và bias do phép chiếu affine của $w$ tạo. Chuẩn hóa mỗi feature map rồi đổi trung bình và độ lệch chuẩn. Khi triển khai, có epsilon để tránh chia gần 0.

**Nhiễu theo tầng.** Thêm một bản đồ Gaussian, nhân với hệ số theo kênh học được. Ảnh hưởng chủ yếu đến chi tiết ngẫu nhiên hơn cấu trúc lớn.

**Truncation.** Với $\bar w $ trung bình, dùng $ w'=\bar w+\psi(w-\bar w)$. $\psi<1 $ tập trung quanh vùng trung tâm, thường đổi đa dạng lấy mức ổn định cảm nhận. Bài dùng $\psi\approx0{,}7$ làm mốc thử.

## StyleGAN 1, 2 và 3

| Bản | Năm theo bài | Thay đổi |
| --- | --- | --- |
| StyleGAN | 2019 | Mapping, AdaIN, noise và tăng độ phân giải tiến dần. |
| StyleGAN2 | 2020 | Điều chế và demodulate trọng số, kiến trúc skip/residual và path-length regularization. |
| StyleGAN3 | 2021 | Xử lý aliasing, cải thiện đẳng biến khi dịch hoặc xoay tùy cấu hình. |
| StyleGAN-XL | 2022 | Điều kiện theo lớp, quy mô lớn và độ phân giải cao. |
| R3GAN | Mốc 2024 | Mục tiêu GAN đơn giản hơn với regularization mạnh. |

StyleGAN hữu ích cho sinh ảnh với FPS cao ở miền cố định, thích ứng miền ít dữ liệu và chỉnh ảnh sau khi tìm được latent khớp ảnh. Với prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* văn bản đa miền, mô hình diffusion có điều kiện phù hợp hơn để đối chiếu.

![Mỗi tầng nhận style từ w, còn mạng sinh ảnh truyền đặc trưng từ lưới thô đến lưới tinh.](assets/gx-stylegan-mapping.png)

*Mỗi tầng nhận style từ w, còn mạng sinh ảnh truyền đặc trưng từ lưới thô đến lưới tinh.*

## Thực hành

Demo một chiều trong `code/main.py` có mapping MLP, vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hằng học được, affine từ $w $ và nhiễu theo tầng. So điều chế style với cách ghép trực tiếp $ z$.

### Bước 1. Mapping network

```python
def mapping(z, M):
    h = z
    for i in range(num_layers):
        h = leaky_relu(add(matmul(M[f"W{i}"], h), M[f"b{i}"]))
    return h
```

### Bước 2. Adaptive instance normalization

```python
def adain(x, w_scale, w_bias):
    mu = mean(x)
    sd = std(x)
    x_norm = [(xi - mu) / (sd + 1e-8) for xi in x]
    return [w_scale * xi + w_bias for xi in x_norm]
```

Tính scale và bias theo feature map từ phép chiếu $w$.

### Bước 3. Nhiễu từng tầng

```python
def add_noise(x, sigma, rng):
    return [xi + sigma * rng.gauss(0, 1) for xi in x]
```

Hệ số biên độ nhiễu theo kênh có thể học.

## Các lỗi thường gặp

- **Vệt dạng giọt.** Liên quan thiết kế chuẩn hóa activation của StyleGAN1. StyleGAN2 dùng demodulation trên trọng số để khắc phục.
- **Texture bám lưới pixel.** Quan sát khi nội suy hoặc di chuyển vật thể; StyleGAN3 dùng lọc giảm aliasing.
- **Mất đa dạng do truncation.** So $\psi=1$ với mốc thấp hơn trên cùng seed để thấy vùng mẫu bị thu hẹp.
- **Inversion có sai số.** Tối ưu hoặc encoder e4e, ReStyle, HyperStyle có thể tái tạo ảnh gần đúng nhưng trôi thuộc tính khi chỉnh nhiều.

## Áp dụng

| Tác vụ | Hướng thử |
| --- | --- |
| Ảnh chân thực miền hẹp | StyleGAN3 FFHQ hoặc tinh chỉnh theo miền. |
| Chỉnh khuôn mặt có quyền sử dụng | Inversion e4e rồi dịch hướng StyleSpace/InterFaceGAN. |
| Đổi hoặc diễn lại biểu cảm giọng mặt | Encoder, StyleGAN và ghép ảnh theo mục đích phù hợp. |
| Avatar và ít dữ liệu | Thử họ StyleGAN với cơ chế tăng cường thích ứng. |
| Thích ứng vài ảnh | Đông cứng mapping, tinh chỉnh synthesis. |
| Văn bản và nhiều modality | Dùng baseline diffusion có điều kiện. |

## Đầu ra của bài

Lưu `outputs/skill-stylegan-inversion.md` để chọn cách inversion, ước lượng sai số và giới hạn của hướng chỉnh tuổi, biểu cảm hoặc pose.

```markdown
---
name: stylegan-inversion
description: Chọn pipeline tìm latent và chỉnh sửa ảnh thật bằng StyleGAN đã huấn luyện.
version: 1.0.0
phase: 8
lesson: 05
tags: [stylegan, inversion, editing]
---

Với ảnh thật, checkpoint StyleGAN (FFHQ-1024, StyleGAN-XL hoặc bản tinh chỉnh riêng) và đặc điểm cần sửa (tuổi, nụ cười, tư thế, tóc, mức giữ danh tính), hãy trả về:
1. Phương pháp inversion. e4e (nhanh, độ trung thành thấp hơn), ReStyle (encoder lặp), HyperStyle (hypernetwork), PTI (tinh chỉnh quanh một điểm) hoặc tối ưu W trực tiếp. Giải thích theo đánh đổi tốc độ và độ trung thành.
2. Không gian đích. W dễ tách thuộc tính hơn, W+ dùng w riêng mỗi tầng, còn StyleSpace chỉnh theo kênh. Nêu đánh đổi độ trung thành.
3. Hướng chỉnh. Chọn nguồn cụ thể giữa InterFaceGAN dựa trên SVM, kênh StyleSpace, PCA của GANSpace hoặc bộ phân loại đã học.
4. Biên độ giữ ảnh. Đặt ngưỡng LPIPS và quy tắc quay về trước khi đổi danh tính.
5. Đánh giá. Cosine ArcFace cho danh tính, LPIPS so với gốc, điểm phân loại thuộc tính để đo mức chỉnh.
Tránh chỉnh trong Z vì thuộc tính đan xen. Kiểm tra danh tính khi hiệu chỉnh lớn hơn 1,5 độ lệch chuẩn trong W. Với chỉnh sửa miền mở, ví dụ hoạt hình hóa, cân nhắc diffusion và IP-Adapter.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/05-stylegan/outputs/skill-stylegan-inversion.md)

## Bài tập

1. **Dễ.** So `adain_on=True` và `False` trong `code/main.py`. Đo phân bố đầu ra với latent cố định rồi latent bị nhiễu.
2. **Vừa.** Viết mixing regularization: dùng $w_a $ cho nửa đầu synthesis và $ w_b$ cho nửa sau ở một batch *(chú thích: nhóm mẫu xử lý cùng lúc)*. Kiểm mức tách style.
3. **Khó.** Dùng checkpoint StyleGAN3 FFHQ `ffhq-1024.pkl`. Học SVM trên các mẫu sinh có nhãn nụ cười để tìm hướng $w$. Đo đổi biểu cảm tới khi danh tính bắt đầu trôi.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| Mapping network | MLP từ $Z $ sang $ W$. |
| $W$ space | Không gian latent trung gian dùng để điều chế style. |
| AdaIN | Chuẩn hóa feature map rồi scale/bias theo style. |
| Truncation | Co latent về gần trung bình $\bar w$. |
| Path-length regularization | Điều chỉnh độ nhạy khi dịch chuyển trong không gian latent. |
| Weight demodulation | Chuẩn hóa tác động của trọng số đã điều chế trong conv. |
| Alias-free | Dùng thiết kế lọc hạn chế aliasing trong quá trình tổng hợp. |
| Inversion | Tìm latent sao cho ảnh tái tạo gần ảnh đưa vào. |

## Ghi chú triển khai · Độ trễ khi sinh miền hẹp

Bản gốc so mốc dưới 10 ms cho StyleGAN3 FFHQ 1.024² trên RTX 4090 với khoảng ba giây của pipeline SDXL 50 bước và VAE decode. Khoảng cách thay đổi theo cấu hình, nhưng một forward là ưu thế về chi phí. Batch tĩnh có thể hiệu quả khi ảnh cùng độ phân giải. Thay $\psi$ điều chỉnh vùng lấy mẫu và độ đa dạng; phép co latent không chứng minh làm riêng forward nhanh hơn.

## Đọc thêm

- [Karras et al. (2019). A Style-Based Generator Architecture for GANs](https://arxiv.org/abs/1812.04948) · Mapping và phân tầng style.  
- [Karras et al. (2020). Analyzing and Improving the Image Quality of StyleGAN](https://arxiv.org/abs/1912.04958) · StyleGAN2 và weight demodulation.  
- [Karras et al. (2021). Alias-Free Generative Adversarial Networks](https://arxiv.org/abs/2106.12423) · StyleGAN3 và alias-free.  
- [Tov et al. (2021). Designing an Encoder for StyleGAN Image Manipulation](https://arxiv.org/abs/2102.02766) · Inversion e4e.  
- [Sauer et al. (2022). StyleGAN-XL: Scaling StyleGAN to Large Diverse Datasets](https://arxiv.org/abs/2202.00273) · StyleGAN-XL.  
- [Huang et al. (2024). R3GAN: The GAN is dead; long live the GAN!](https://arxiv.org/abs/2501.05441) · R3GAN.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/conditional-gans-pix2pix) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/diffusion-ddpm-from-scratch)
