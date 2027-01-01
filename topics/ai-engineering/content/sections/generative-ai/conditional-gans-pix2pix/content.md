---
schema: 1
id: conditional-gans-pix2pix
legacyId: phase-08-generative-ai/04-conditional-gans-pix2pix
title: GAN có điều kiện và Pix2Pix
order: 4
numLabel: "04"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 08 bài 03 (GAN), U-Net và CNN
summary: Điều kiện như nhãn, hình ảnh hoặc văn bản giúp chọn nội dung GAN cần
  sinh. Pix2Pix dùng ảnh nguồn và học từ các cặp đầu vào–đầu ra.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/04-conditional-gans-pix2pix/docs/en.md
---

## Vấn đề

GAN không điều kiện có thể sinh khuôn mặt bất kỳ. Chuyển phác thảo thành ảnh, bản đồ thành ảnh trên không, ngày thành đêm hoặc ảnh xám thành ảnh màu cần đầu ra $y $ tương ứng ảnh nguồn $ x $. Có thể có nhiều $ y$ hợp lý; tối ưu MSE đơn thuần có xu hướng trung bình hóa. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* đối kháng học dấu hiệu về tính chân thực.

Conditional GAN của Mirza–Osindero (2014) đưa điều kiện $c $ vào cả $ G $ lẫn $ D $. Pix2Pix của Isola và cộng sự dùng toàn ảnh làm điều kiện, U-Net cho generator, PatchGAN cho discriminator và loss gồm đối kháng cộng $ L_1$. Cặp dữ liệu cho tín hiệu trực tiếp trong miền hẹp, nên vẫn là baseline tốt cả về độ trung thực với nguồn lẫn tốc độ.

## Khái niệm

```mermaid
flowchart TD
    X["Ảnh nguồn x"] --> G["U-Net có skip"]
    G --> S["Ảnh sinh"]
    X & S --> F["Cặp nguồn và ảnh sinh"]
    X & Y["Ảnh đích thật"] --> R["Cặp nguồn và ảnh thật"]
    F & R --> D["PatchGAN chấm từng vùng"]
    S & Y --> L["Loss L1"]
```

**Generator có điều kiện.** $G(x,z)\to y$. Pix2Pix dùng dropout bên trong để duy trì một phần ngẫu nhiên; bài báo thấy đầu vào nhiễu tường minh dễ bị mạng bỏ qua.

**Discriminator có điều kiện.** $D $ đọc cặp $(x,y)$ hoặc $(x,G(x))$. Nó học tương ứng giữa hai ảnh bên cạnh việc nhận ra ảnh đầu ra có chân thực hay không.

**U-Net.** Skip connection nối đặc trưng encoder với decoder cùng độ phân giải. Điều này giúp giữ cấu trúc chung như biên và hình dáng, nhất là khi ảnh nguồn và đích căn hàng.

**PatchGAN.** Trả lưới điểm thay vì một điểm toàn ảnh. Mỗi ô đánh giá một receptive field, điển hình 70×70 pixel trong Pix2Pix. Gộp các điểm hoặc loss theo patch để học tính chân thực cục bộ với ít tham số hơn.

**Loss.**

$$
\begin{aligned}
\text{loss}_G &= -\log D(x, G(x)) + \lambda \cdot \lVert y - G(x) \rVert_1 \\
\text{loss}_D &= -\log D(x, y) - \log(1 - D(x, G(x)))
\end{aligned}
$$

$L_1 $ neo kết quả vào ảnh đích. Với mục tiêu sai số tuyệt đối, điểm trung tâm có xu hướng là median thay vì mean; điều này có thể giữ biên sắc hơn MSE trong một số trường hợp. Pix2Pix dùng $\lambda=100$ làm mặc định trong bài.

## CycleGAN khi thiếu cặp

CycleGAN có hai generator $G:X\to Y $ và $ F:Y\to X $. Cộng ràng buộc nhất quán chu trình $ F(G(x))\approx x $ và $ G(F(y))\approx y$. Như vậy có thể học giữa ngựa và ngựa vằn, mùa hè và mùa đông với hai tập riêng. Ràng buộc chu trình vẫn hữu ích trong thích ứng miền. Với tác vụ không có cặp, cũng có thể thử prior diffusion cùng điều kiện cấu trúc hoặc tham chiếu.

![Mỗi ô điểm nhìn một vùng ảnh. Các vùng tiếp nhận của hai ô liền kề có thể chồng lên nhau.](assets/gx-patchgan.png)

*Mỗi ô điểm nhìn một vùng ảnh. Các vùng tiếp nhận của hai ô liền kề có thể chồng lên nhau.*

## Thực hành

`code/main.py` minh họa conditional GAN một chiều với nhãn 0 hoặc 1. Mô hình cần khớp phân phối theo từng nhãn.

### Bước 1. Ghép điều kiện vào G và D

```python
def G(z, c, params):
    return mlp(concat([z, one_hot(c)]), params)

def D(x, c, params):
    return mlp(concat([x, one_hot(c)]), params)
```

One-hot là dạng dễ nhất. Mô hình lớn có thể dùng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* học được, FiLM hoặc cross-attention.

### Bước 2. Huấn luyện có điều kiện

```python
for step in range(steps):
    x, c = sample_real_conditional()
    noise = sample_noise()
    update_D(x_real=x, x_fake=G(noise, c), c=c)
    update_G(noise, c)
```

So $p(y\mid c)$ theo từng $ c$ thay vì chỉ so phân phối gộp hai lớp.

### Bước 3. Kiểm tra từng lớp

```python
for c in [0, 1]:
    samples = [G(noise, c) for noise in batch]
    mean_c = mean(samples)
    assert_near(mean_c, real_mean_for_class_c)
```

## Các lỗi thường gặp

- **Mô hình bỏ qua điều kiện.** Ghép điều kiện từ sớm vào $D$ hoặc thử projection discriminator.
- **$L_1 $ quá nhỏ.** Ảnh sinh có thể hợp lý nhưng lệch nguồn. Với Pix2Pix, thử quanh $\lambda=100$ và đo.
- **$L_1$ quá lớn.** Ưu tiên khớp pixel có thể làm mất chi tiết, điều chỉnh trọng số sau khi huấn luyện ổn định.
- **Discriminator chỉ đọc ảnh đích.** Cả nhánh thật lẫn nhánh giả cần có cùng nguồn $x$ để chấm độ nhất quán.
- **Mất mode trong một lớp.** Đo độ đa dạng riêng theo điều kiện.

## Áp dụng

| Tác vụ | Phương án |
| --- | --- |
| Phác thảo sang ảnh cùng miền, có cặp | Pix2Pix/Pix2PixHD. |
| Phác thảo sang ảnh thiếu cặp | ControlNet điều kiện scribble. |
| Bản đồ phân đoạn sang ảnh | SPADE/GauGAN hoặc diffusion với ControlNet-Seg. |
| Chuyển style | IP-Adapter hoặc LoRA trên diffusion. |
| Depth sang ảnh | ControlNet-Depth. |
| Tăng phân giải | Real-ESRGAN, ESRGAN hoặc diffusion upscaler. |
| Tô màu | ColTran, diffusion hoặc Pix2Pix. |
| Ngày–đêm, mùa, thời tiết | CycleGAN hoặc hướng ControlNet. |

Thử Pix2Pix khi có đủ dữ liệu cặp, đầu vào lặp theo miền hẹp và yêu cầu suy luận nhanh. Với miền mở, so cùng baseline diffusion.

## Đầu ra của bài

Lưu `outputs/skill-img2img-chooser.md` để chọn giải pháp dựa trên loại dữ liệu, latency, chất lượng, LPIPS/FID và chỉ số theo tác vụ.

```markdown
---
name: img2img-chooser
description: Chọn cách chuyển đổi ảnh dựa trên dữ liệu có cặp, miền ứng dụng và ngân sách độ trễ.
version: 1.0.0
phase: 8
lesson: 04
tags: [pix2pix, img2img, conditional]
---

Với miền nguồn, miền đích, dữ liệu có cặp hay không và số mẫu, ngân sách độ trễ và ngưỡng chất lượng, hãy trả về:
1. Cách làm. Pix2Pix (có cặp, miền hẹp), Pix2PixHD (có cặp, độ phân giải cao), CycleGAN (không cặp), SPADE (bản đồ phân đoạn sang ảnh) hoặc ControlNet trên SD3/Flux.1 (miền mở).
2. Dữ liệu huấn luyện. Nêu số cặp tối thiểu, độ phân giải, tăng cường và giấy phép.
3. Kiến trúc. Nêu độ sâu U-Net và kênh của G, receptive field PatchGAN và spectral norm của D, cùng trọng số adversarial, L1 và VGG perceptual loss.
4. Độ trễ suy luận. Nêu mục tiêu ms/ảnh trên thiết bị phổ thông như RTX 4090 hoặc M3 Max, và đánh đổi độ phân giải.
5. Đánh giá. LPIPS trên cặp giữ riêng, FID trên 5.000 mẫu, chỉ số theo tác vụ (mIoU cho phân đoạn, PSNR cho siêu phân giải) và chọn ảnh của người chấm.
Với dữ liệu không cặp, ưu tiên CycleGAN hoặc ControlNet. Nếu dưới 500 cặp, cần đề xuất tăng cường hoặc tận dụng mô hình huấn luyện trước. Với prompt văn bản tùy ý, chuyển sang diffusion phối hợp ControlNet.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/04-conditional-gans-pix2pix/outputs/skill-img2img-chooser.md)

## Bài tập

1. **Dễ.** Thêm lớp thứ ba vào `code/main.py` rồi xác nhận $G$ sinh đúng mode theo lớp.
2. **Vừa.** Đổi $L_1 $ sang loss kiểu perceptual, ví dụ đặc trưng từ $ D$ nhỏ đã đóng băng. So độ tập trung của phân phối có điều kiện một chiều.
3. **Khó.** Phác thảo CycleGAN một chiều với hai phân phối, hai generator và cycle loss. Thử học ánh xạ mà không cho cặp.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| Conditional GAN | Cả generator và discriminator đều nhận điều kiện. |
| Pix2Pix | cGAN dữ liệu cặp với U-Net, PatchGAN và $L_1$. |
| U-Net | Encoder–decoder với skip connection giữa các mức. |
| PatchGAN | Chấm thật–giả ở từng vùng ảnh. |
| CycleGAN | Chuyển hai chiều và bắt buộc khôi phục khi đi hết chu trình. |
| SPADE | Chuẩn hóa đặc trưng theo bản đồ ngữ nghĩa không gian. |
| FiLM | Scale và bias đặc trưng theo điều kiện. |

## Ghi chú triển khai · Baseline độ trễ thấp

Các mốc trong bài cho ảnh 512² trên một L4 là phép so minh họa, phụ thuộc runtime, precision và batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.

| Pipeline | Bước | Độ trễ trong bài |
| --- | ---: | ---: |
| Pix2Pix | 1 | ~30 ms |
| SD-Inpaint/Img2Img | 20 | ~1,2 s |
| SDXL-Turbo Img2Img | 1–4 | ~0,15–0,35 s |
| SDXL và ControlNet | 20–30 | ~3–5 s |

Một hướng phục vụ là dùng pipeline một bước ở trường hợp quen thuộc, dùng diffusion cho đầu vào ngoài miền cần linh hoạt hơn. Đo cả chất lượng và thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* trong batch tĩnh.

## Đọc thêm

- [Mirza & Osindero (2014). Conditional Generative Adversarial Nets](https://arxiv.org/abs/1411.1784) · GAN có điều kiện.  
- [Isola et al. (2017). Image-to-Image Translation with Conditional Adversarial Networks](https://arxiv.org/abs/1611.07004) · Pix2Pix.  
- [Zhu et al. (2017). Unpaired Image-to-Image Translation using Cycle-Consistent Adversarial Networks](https://arxiv.org/abs/1703.10593) · CycleGAN.  
- [Wang et al. (2018). High-Resolution Image Synthesis with Conditional GANs](https://arxiv.org/abs/1711.11585) · Pix2PixHD.  
- [Park et al. (2019). Semantic Image Synthesis with Spatially-Adaptive Normalization](https://arxiv.org/abs/1903.07291) · SPADE và GauGAN.  
- [Miyato & Koyama (2018). cGANs with Projection Discriminator](https://arxiv.org/abs/1802.05637) · Projection discriminator.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/gans-generator-discriminator) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/stylegan)
