---
schema: 1
id: inpainting-outpainting-editing
legacyId: phase-08-generative-ai/09-inpainting-outpainting-editing
title: Inpainting, outpainting và chỉnh sửa ảnh
order: 9
numLabel: "09"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Phase 08 · Bài 07 (Latent Diffusion), Bài 08 (ControlNet và LoRA)
summary: Text-to-image tạo ảnh mới. Inpainting chỉnh sửa nội dung hiện có. Trong
  công việc thực tế, một phần lớn yêu cầu có thể tính phí nằm ở việc thay nền,
  xóa logo, mở rộng khung hình hoặc sinh lại bàn tay. Đây là ứng dụng quan trọng
  của diffusion.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/09-inpainting-outpainting-editing/docs/en.md
---

## Bài toán

Khách hàng gửi một ảnh sản phẩm đẹp, nhưng biển hiệu ở hậu cảnh gây mất tập trung. Mục tiêu là xóa biển hiệu và giữ nguyên từng pixel còn lại. Sinh lại ảnh từ đầu có thể đổi màu sắc, ánh sáng hoặc góc chụp. Ta cần sinh riêng vùng mặt nạ sao cho nội dung mới khớp phần xung quanh.

- **Inpainting.** Sinh lại phần trong mặt nạ và giữ phần ngoài.
- **Outpainting.** Mở rộng canvas, sinh phần ngoài khung cũ và giữ phần trong.
- **Chỉnh sửa ảnh.** Sinh lại cả ảnh nhưng tìm cách giữ ngữ nghĩa hoặc cấu trúc của ảnh gốc, như SDEdit và InstructPix2Pix.

Flux.1-Fill, Stable Diffusion Inpaint, SDXL-Inpaint và các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* chỉnh sửa ảnh bằng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* vận dụng những ý tưởng tương tự.

## Khái niệm

```mermaid
flowchart TD
    A["Ảnh nguồn"] --> R["Thêm nhiễu phù hợp bước t"]
    X["Latent hiện tại"] --> D["Dự đoán bước khử nhiễu"]
    M["Mặt nạ"] --> S["Chọn nội dung theo vùng"]
    R -->|"Ngoài mặt nạ"| S
    D -->|"Trong mặt nạ"| S
    S --> X
```

### Cách đơn giản và vấn đề ở ranh giới

Dùng diffusion text-to-image chuẩn và một mặt nạ. Ở mỗi bước ngược, thay phần ngoài mặt nạ bằng ảnh sạch đã đưa qua bước thêm nhiễu tương ứng. Mô hình có thể tạo đường nối rõ ở biên vì không được huấn luyện để hoàn tất nội dung theo mặt nạ.

### Mô hình được huấn luyện cho inpainting

Một biến thể dùng U-Net nhận 9 kênh thay cho 4:

```
input = concat([ noisy_latent (4ch), encoded_image (4ch), mask (1ch) ], dim=channel)
```

Latent nhiễu chiếm 4 kênh. Bốn kênh tiếp theo là latent từ ảnh nguồn đã che vùng cần sửa, và kênh cuối mang mặt nạ. Khi huấn luyện, chọn vùng che ngẫu nhiên rồi dạy mạng khử nhiễu với vùng xung quanh làm điều kiện. Khi suy luận, nhờ quan sát ngữ cảnh, mô hình sinh phần mới nhất quán hơn.

SD-Inpaint, SDXL-Inpaint và Flux-Fill dùng điều kiện kiểu này, với cách ghép tùy kiến trúc. Diffusers có `StableDiffusionInpaintPipeline` và `FluxFillPipeline`.

### SDEdit (Meng và cộng sự, 2022) để chỉnh sửa tự do

Thêm nhiễu vào ảnh nguồn tới bước trung gian `t`, rồi chạy chuỗi ngược từ `t` về 0 với prompt mới. Chọn `t` để cân bằng độ trung thành và tự do chỉnh sửa:

- `t/T = 0.3` cho thay đổi phong cách nhỏ và giữ gần như nguyên ảnh.
- `t/T = 0.6` cho thay đổi vừa, vẫn giữ cấu trúc thô.
- `t/T = 0.9` bắt đầu gần nhiễu, giữ rất ít ảnh nguồn.

### InstructPix2Pix (Brooks và cộng sự, 2023)

Tinh chỉnh diffusion trên bộ ba (ảnh đầu vào, chỉ dẫn, ảnh đầu ra). Khi suy luận, đặt điều kiện đồng thời bằng ảnh và chỉ dẫn chữ như “chuyển thành cảnh hoàng hôn” hoặc “thêm một con rồng”. Dùng hai hệ số CFG cho ảnh và chữ.

### RePaint (Lugmayr và cộng sự, 2022)

Dùng mô hình diffusion vô điều kiện có sẵn. Trong quá trình khử nhiễu, định kỳ quay lại trạng thái nhiều nhiễu hơn rồi lấy mẫu lại. Cách này giúp giảm đường nối rõ khi chưa có mô hình chuyên inpainting.

![Trong chuỗi ngược, chèn lại vùng đã biết sau khi thêm nhiễu theo t. Minh họa tại đầu và cuối chuỗi.](assets/inpaint-mask-reinject.png)

*Trong chuỗi ngược, chèn lại vùng đã biết sau khi thêm nhiễu theo t. Minh họa tại đầu và cuối chuỗi.*

## Tự xây dựng

`code/main.py` minh họa inpainting trên các vectơ 5 chiều từ hỗn hợp hai cụm. Huấn luyện DDPM trên dữ liệu đầy đủ. Khi suy luận, che 2 trong 5 chiều, chèn lại phiên bản có nhiễu phù hợp của 3 chiều đã biết ở mỗi bước và chỉ sinh lại 2 chiều bị che.

### Bước 1. Dữ liệu DDPM 5 chiều

```python
def sample_data(rng):
    cluster = rng.choice([0, 1])
    center = [-1.0] * 5 if cluster == 0 else [1.0] * 5
    return [c + rng.gauss(0, 0.2) for c in center], cluster
```

### Bước 2. Huấn luyện bộ khử nhiễu trên cả 5 chiều

DDPM chuẩn nhận đầu vào nhiễu 5 chiều và dự đoán nhiễu 5 chiều.

### Bước 3. Chạy bước ngược có xét mặt nạ

```python
def inpaint_step(x_t, mask, clean_image, alpha_bars, t, rng):
    # replace unmasked dims with a freshly noised version of the clean source
    a_bar = alpha_bars[t]
    for i in range(len(x_t)):
        if not mask[i]:
            x_t[i] = math.sqrt(a_bar) * clean_image[i] + math.sqrt(1 - a_bar) * rng.gauss(0, 1)
    # ...then run the normal reverse step on x_t
```

Cách chèn lại trực tiếp hoạt động trên dữ liệu đơn giản 5 chiều. Ảnh thật nhạy hơn với ranh giới và texture. Mô hình 9 kênh cung cấp thêm ngữ cảnh để xử lý.

### Bước 4. Outpainting

Mở rộng canvas rồi tạo mặt nạ cho phần mới chưa có pixel. Giữ vùng ảnh cũ làm điều kiện. Mục tiêu huấn luyện giống inpainting.

## Những lỗi thường gặp

- **Đường nối ở rìa.** Ghép vùng thô dễ để lộ biên. Có thể nới mặt nạ thêm 8–16 pixel hoặc dùng mô hình chuyên inpainting.
- **Nhiễu từ ảnh điều kiện.** Vùng đã biết có chất lượng thấp có thể làm nhiễu vùng sinh. Thử khử nhiễu hoặc làm mờ nhẹ.
- **CFG và kích thước mặt nạ tương tác.** CFG cao trên một vùng nhỏ dễ làm mảng mới bão hòa. Thử giảm CFG với sửa đổi nhỏ.
- **SDEdit có ngưỡng mất độ trung thành.** Tăng `t/T` từ 0,5 lên 0,6 có thể làm mất danh tính chủ thể. Quét tham số và lưu kết quả trung gian.
- **Prompt thiếu bối cảnh.** Mô tả toàn cảnh, chẳng hạn “một con mèo ngồi trên ghế”, để phối hợp vùng mới và ảnh có sẵn.

## Ứng dụng

| Tác vụ | Pipeline |
|---|---|
| Xóa vật thể với mặt nạ nhỏ | SD-Inpaint hoặc Flux-Fill với prompt thường |
| Thay bầu trời | SD-Inpaint và prompt “bầu trời xanh lúc hoàng hôn” |
| Mở rộng canvas | Chế độ outpaint của SDXL, biên chuyển mềm 8 px, hoặc Flux-Fill |
| Sinh lại tay hoặc khuôn mặt | SD-Inpaint, prompt mô tả lại chủ thể, ControlNet-Openpose |
| Đổi phong cách một vùng | SDEdit với `t/T=0.5` trên vùng được chọn |
| Chuyển thành cảnh hoàng hôn | InstructPix2Pix hoặc Flux-Kontext |
| Thay hậu cảnh | Mặt nạ từ SAM đưa vào SD-Inpaint |
| Yêu cầu độ trung thành rất cao | Flux-Fill hoặc GPT-Image lưu trữ sẵn |

SAM (Segment Anything, Meta, 2023) tạo mặt nạ ảnh. SAM 2 (2024) mở rộng sang video.

## Sản phẩm đầu ra

Lưu `outputs/skill-editing-pipeline.md`. Skill nhận ảnh gốc, mô tả chỉnh sửa và tùy chọn mặt nạ hoặc prompt SAM. Đầu ra gồm phương pháp lấy mặt nạ, mô hình nền, CFG ảnh và chữ, giá trị `t` cho SDEdit hoặc chế độ inpainting, cùng checklist QA.

```markdown
---
name: editing-pipeline
description: Lập pipeline chỉnh sửa từ ảnh nguồn và mô tả tới đầu ra dùng được.
version: 1.0.0
phase: 8
lesson: 09
tags: [inpaint, outpaint, edit, sam]
---

Với ảnh nguồn, yêu cầu (xóa, thay, mở rộng canvas, đổi phong cách, đổi mùa hoặc thời điểm trong ngày) và mức chất lượng, hãy trả về:
1. Chiến lược mặt nạ. Chọn cọ, điểm/hộp với SAM 2, Grounded-SAM theo cụm từ hoặc RMBG để bỏ nền. Giải thích một câu.
2. Mô hình và chế độ. SD-Inpaint, SDXL-Inpaint, Flux-Fill, Flux-Kontext cho sửa theo chỉ dẫn hoặc SDEdit với mức 0,3/0,6/0,9 nếu không có mask.
3. Khung prompt. Mô tả toàn bộ ảnh sau khi chỉnh và thêm prompt âm.
4. CFG, strength, feather. Biên mềm 8–16 px. CFG khoảng 5–7 cho SDXL-inpaint và 3–4 cho Flux theo mẫu. Strength 0,8–1,0 nếu sinh lại toàn bộ hoặc 0,3–0,5 nếu cần giữ ảnh.
5. Kiểm soát. Kiểm tra nội dung nhạy cảm, deepfake, nhãn hiệu và chính sách đổi mặt. Lưu mặt nạ và seed để có thể quay lại.
Kiểm tra chính sách trước khi sửa danh tính người của công chúng. Khi mở rộng ảnh, dùng ít nhất 30% nội dung gốc làm neo theo mẫu. Mức SDEdit t/T > 0,7 có thể xung đột với yêu cầu giữ chủ thể.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/09-inpainting-outpainting-editing/outputs/skill-editing-pipeline.md)

## Bài tập

1. **Dễ.** Trong `code/main.py`, thay tỷ lệ chiều bị che từ 0,2 đến 0,8. Tỷ lệ nào khiến sai số ở vùng che ngang với sinh vô điều kiện?
2. **Trung bình.** Cài đặt RePaint. Sau mỗi 10 bước ngược, lùi lại 5 bước bằng cách thêm nhiễu, rồi khử nhiễu lại. Đo sai số ở rìa mặt nạ để xem có giảm không.
3. **Khó.** Dùng Hugging Face diffusers so sánh SD 1.5 Inpaint cùng ControlNet-Openpose với Flux.1-Fill trên 20 tác vụ sinh lại khuôn mặt. Chấm riêng mức bám tư thế và mức giữ danh tính.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| Inpainting | Lấp vùng trống | Sinh trong mặt nạ, giữ pixel ngoài vùng. |
| Outpainting | Mở rộng canvas | Tạo nội dung ngoài khung cũ và giữ phần trong. |
| U-Net 9 kênh | U-Net chuyên inpainting | Nhận `noisy \| encoded-source \| mask`. |
| SDEdit | Img2img theo mức nhiễu | Thêm nhiễu tới `t` rồi khử nhiễu bằng prompt mới. |
| InstructPix2Pix | Sửa bằng chỉ dẫn | Diffusion tinh chỉnh trên (ảnh, chỉ dẫn, ảnh đích). |
| RePaint | Lấy mẫu lại trong quá trình khử nhiễu | Định kỳ thêm nhiễu để giảm lỗi ở biên. |
| SAM | Segment Anything | Tạo mặt nạ từ điểm nhấp hoặc hộp chọn. |
| Flux-Kontext | Chỉnh sửa theo ngữ cảnh | Biến thể Flux nhận ảnh tham chiếu và chỉ dẫn. |

## Ghi chú triển khai pipeline chỉnh sửa nhạy với độ trễ

Người dùng thường kỳ vọng phản hồi dưới 5 giây. Bài gốc ước tính SDXL-Inpaint 30 bước ở 1024² mất khoảng 3–4 giây trên L4, tạo mặt nạ SAM khoảng 200 ms và mã hóa/giải mã VAE tổng khoảng 500 ms. Bài toán tối ưu thời gian phản hồi cần giảm chi phí từng giai đoạn ở batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 1:

- **Chọn biến thể SAM.** Bài gốc nêu SAM-H khoảng 200 ms ở 1024² và SAM-ViT-B khoảng 40 ms, đổi lại giảm một phần chất lượng. Xử lý video bằng SAM 2 có thêm chi phí theo thời gian.
- **Tái sử dụng latent phù hợp.** `image_processor.preprocess(img)` chuẩn bị tensor ảnh. VAE mới mã hóa tensor đó. Trong giao diện sửa lặp, có thể tái sử dụng latent tương thích với tham số của pipeline để giảm mã hóa lại.
- **Tối ưu vùng tính toán.** Mặt nạ nhỏ vẫn có thể chạy U-Net trên toàn ảnh, kể cả U-Net 9 kênh. Cắt theo vùng mặt nạ kèm viền ngữ cảnh có thể giảm diện tích xử lý nếu pipeline hỗ trợ.
- **Ghép các bước chỉnh sửa.** Flux-Kontext nhận cặp ảnh và chỉ dẫn trong một pipeline, vẫn thực hiện nhiều bước lấy mẫu. Bài gốc nêu mốc khoảng 1,5 giây trên H100 cho cấu hình tham chiếu.

## Đọc thêm

- [Lugmayr et al. (2022). RePaint: Inpainting using Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2201.09865) · Inpainting không cần huấn luyện thêm.  
- [Meng et al. (2022). SDEdit: Guided Image Synthesis and Editing with Stochastic Differential Equations](https://arxiv.org/abs/2108.01073) · SDEdit.  
- [Brooks, Holynski, Efros (2023). InstructPix2Pix](https://arxiv.org/abs/2211.09800) · Chỉnh sửa theo chỉ dẫn chữ.  
- [Kirillov et al. (2023). Segment Anything](https://arxiv.org/abs/2304.02643) · Mô hình dùng để lấy mặt nạ.  
- [Ravi et al. (2024). SAM 2: Segment Anything in Images and Videos](https://arxiv.org/abs/2408.00714) · SAM mở rộng sang video.  
- [Hertz et al. (2022). Prompt-to-Prompt Image Editing with Cross-Attention Control](https://arxiv.org/abs/2208.01626) · Chỉnh ảnh thông qua attention.  
- [Black Forest Labs (2024). Flux.1-Fill and Flux.1-Kontext](https://blackforestlabs.ai/flux-1-tools/) · Bộ công cụ Flux cho chỉnh sửa ảnh.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/controlnet-lora-conditioning) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/video-generation)
