---
schema: 1
id: stable-diffusion
legacyId: phase-04-computer-vision/11-stable-diffusion
title: Stable Diffusion — Kiến trúc và tinh chỉnh
order: 11
numLabel: "11"
durationMin: 75
type: Lý thuyết và sử dụng
language: Python
prereq: Phase 04, bài 10 và Phase 07, bài 02
summary: Stable Diffusion khử nhiễu trong không gian tiềm ẩn của VAE tiền huấn
  luyện, đưa văn bản vào bằng cross-attention và điều khiển kết quả bằng
  classifier-free guidance.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/11-stable-diffusion/docs/en.md
---

## Mục tiêu học tập

- Theo dõi vai trò VAE, encoder văn bản, U-Net, scheduler và bộ kiểm tra an toàn.
- Giải thích latent diffusion và vì sao tensor 4 × 64 × 64 có ít phần tử hơn 48 lần so với 3 × 512 × 512.
- Dùng `diffusers` cho sinh ảnh, image-to-image, inpainting và điều kiện ControlNet.
- Tinh chỉnh LoRA trên tập nhỏ rồi nạp adapter khi suy luận.

## Vấn đề

Khuếch tán trực tiếp ở 512 × 512 RGB khiến U-Net xử lý 786.432 giá trị đầu vào ở mỗi lượt backward và cần nhiều lượt forward để lấy mẫu. Bài gốc minh họa chi phí ở cỡ chất lượng SD 1.5 bằng ước lượng 256 tháng GPU và 10–30 giây mỗi ảnh trên GPU tiêu dùng. Latent diffusion của Rombach và cộng sự (CVPR 2022) nén ảnh qua VAE rồi chạy diffusion trên 16.384 giá trị, giảm kích thước tensor 48 lần. Mức tăng tốc thực tế còn tùy kiến trúc và thiết bị, nhưng phép nén làm việc với ảnh lớn khả thi hơn. SDXL, SD3, FLUX, HunyuanDiT và Wan-Video phát triển cùng mẫu, thay đổi autoencoder, denoiser hoặc cách đưa điều kiện vào.

## Khái niệm

### Pipeline

```mermaid
flowchart TD
    P["Prompt"] --> T["Encoder văn bản CLIP hoặc T5"]
    T --> U["Denoiser nhận điều kiện qua cross-attention"]
    N["Nhiễu latent 4 × 64 × 64"] --> U
    U --> S["Scheduler cập nhật latent"]
    S -->|"Lặp đến bước cuối"| L["Latent sạch"]
    L --> V["Decoder của VAE"]
    V --> I["Ảnh RGB 512 × 512"]
    I --> C["Bộ kiểm tra đầu ra tùy chọn"]
```

Encoder VAE cố định ánh xạ ảnh vào latent để huấn luyện và img2img, decoder đổi ngược. Encoder chữ dùng họ CLIP trong SD 1.x/2.x, CLIP-L và CLIP-G trong SDXL, hoặc T5-XXL trong một số pipeline SD3/FLUX. U-Net đọc embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* chữ ở nhiều mức. Scheduler như DDIM, Euler hay DPM-Solver++ chọn mức nhiễu và bước cập nhật. Một số pipeline có bộ lọc ảnh đầu ra tùy chọn.

### Classifier-free guidance

Khi học, bỏ điều kiện văn bản khoảng 10% lượt để cùng mạng học dự đoán nhiễu có và không có điều kiện. Khi suy luận kết hợp hai dự đoán.

$$
\epsilon = \epsilon_{\text{uncond}} + w \cdot (\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})
$$

$w=0 $ cho bản vô điều kiện, $ w=1 $ là điều kiện thông thường. $ w>1$ tăng mức bám prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và có thể giảm đa dạng. Mốc phổ biến của SD là 7,5.

### Hình học latent

Latent bốn kênh vừa nén ảnh vừa mang cấu trúc học được để nội suy và chỉnh sửa. Một tensor nhiễu ngẫu nhiên đưa thẳng vào decoder khó thành ảnh tự nhiên vì nằm ngoài vùng mã hóa ảnh hợp lệ. Img2img mã hóa ảnh, thêm nhiễu một phần, khử nhiễu theo prompt rồi giải mã, vì vậy còn giữ bố cục. Inpainting tập trung thay đổi vùng mask, còn vùng ngoài mask được giữ theo cơ chế của pipeline.

### Kiến trúc U-Net

So với TinyUNet bài 10, U-Net Stable Diffusion có khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* với self-attention và cross-attention qua nhiều mức, MLP thời gian dựa trên sinusoid và các đường tắt encoder–decoder. Bài nêu denoiser SD 1.5 khoảng 860 triệu tham số, SDXL 2,6 tỷ và FLUX khoảng 12 tỷ với họ kiến trúc khác.

### Tinh chỉnh LoRA

Tinh chỉnh toàn bộ U-Net có thể cần trên 20 GB VRAM. LoRA giữ trọng số gốc và học cập nhật hạng thấp ở attention. Adapter thường khoảng 10–50 MB, hạng 4–32 và có thể học 10–60 phút trên GPU tiêu dùng theo ví dụ của bài.

Với $W_q $ cố định kích thước $ d_{\rm in}\times d_{\rm out}$, dùng $ W_q+\alpha AB $ với $ A $ kích thước $ d_{\rm in}\times r $, $ B $ kích thước $ r\times d_{\rm out}$. Adapter phân phối riêng phổ biến trên CivitAI và Hugging Face.

### Các scheduler thường gặp

- **DDIM** · Có thể tất định, khoảng 50 bước.
- **Euler ancestral** · Có ngẫu nhiên, khoảng 30–50 bước.
- **DPM-Solver++ 2M Karras** · Solver nhanh, khoảng 20–30 bước.
- **LCM, TCD, Turbo** · Nhất quán hoặc chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)*, 1–4 bước với đánh đổi chất lượng.

Đổi scheduler tương thích có thể cải thiện lấy mẫu mà không cần học lại U-Net.

![Với ví dụ SD 1.5, latent chứa ít phần tử hơn 48 lần. Mức tăng tốc thực tế phụ thuộc hệ thống.](assets/cv3-latent-compression.png)

*Với ví dụ SD 1.5, latent chứa ít phần tử hơn 48 lần. Mức tăng tốc thực tế phụ thuộc hệ thống.*

## Thực hành

Bài dùng `diffusers` để thao tác pipeline hoàn chỉnh. Các thành phần kiến trúc đã được tìm hiểu riêng.

### Bước 1. Text-to-image

```python
import torch
from diffusers import StableDiffusionPipeline

pipe = StableDiffusionPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,
).to("cuda")

image = pipe(
    prompt="a dog riding a skateboard in tokyo, studio ghibli style",
    guidance_scale=7.5,
    num_inference_steps=25,
    generator=torch.Generator("cuda").manual_seed(42),
).images[0]
image.save("dog.png")
```

`float16` giảm dung lượng tensor so với float32. Thử 25 bước DPM-Solver++ và 50 bước DDIM để so chất lượng và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.

### Bước 2. Đổi scheduler

```python
from diffusers import DPMSolverMultistepScheduler, EulerAncestralDiscreteScheduler

pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
```

Scheduler có cấu hình riêng, tách với trọng số U-Net. Đổi sampler phải giữ kiểu tham số hóa dự đoán tương thích.

### Bước 3. Image-to-image

```python
from diffusers import StableDiffusionImg2ImgPipeline
from PIL import Image

img2img = StableDiffusionImg2ImgPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,
).to("cuda")

init_image = Image.open("dog.png").convert("RGB").resize((512, 512))
out = img2img(
    prompt="a dog riding a skateboard, oil painting",
    image=init_image,
    strength=0.6,
    guidance_scale=7.5,
).images[0]
```

`strength` điều khiển lượng nhiễu trước khử nhiễu. Gần 0 giữ ảnh, gần 1 sinh lại mạnh. Khoảng 0,5–0,7 dùng được khi thử chuyển phong cách.

### Bước 4. Inpainting

```python
from diffusers import StableDiffusionInpaintPipeline

inpaint = StableDiffusionInpaintPipeline.from_pretrained(
    "runwayml/stable-diffusion-inpainting",
    torch_dtype=torch.float16,
).to("cuda")

image = Image.open("dog.png").convert("RGB").resize((512, 512))
mask = Image.open("dog_mask.png").convert("L").resize((512, 512))

out = inpaint(
    prompt="a cat",
    image=image,
    mask_image=mask,
    guidance_scale=7.5,
).images[0]
```

Vùng trắng trong mask được sinh lại. Vùng đen được giữ.

### Bước 5. Nạp LoRA

```python
pipe.load_lora_weights(
    "artificialguybr/studioghibli-redmond-1-5v-studio-ghibli-lora-for-liberteredmond-sd-1-5",
    weight_name="StudioGhibliRedmond-15V-LiberteRedmond-StdGBRedmAF-StudioGhibli.safetensors",
)
pipe.fuse_lora(lora_scale=0.8)

image = pipe(prompt="a village square, StdGBRedmAF, Studio Ghibli").images[0]
```

Cụm kích hoạt theo thẻ mô hình của ví dụ là `StdGBRedmAF, Studio Ghibli`. `lora_scale` từ 0 đến 1 điều khiển ảnh hưởng. `fuse_lora` gộp adapter vào trọng số để suy luận, dùng `pipe.unfuse_lora()` trước khi đổi adapter.

### Bước 6. Phác thảo huấn luyện LoRA

Ví dụ là mã giả. Tích hợp thực tế thường dùng `peft` hoặc công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* huấn luyện `diffusers`.

```python
# Pseudocode
for step, batch in enumerate(dataloader):
    images, prompts = batch
    latents = vae.encode(images).latent_dist.sample() * 0.18215

    t = torch.randint(0, num_train_timesteps, (batch_size,))
    noise = torch.randn_like(latents)
    noisy_latents = scheduler.add_noise(latents, noise, t)

    text_emb = text_encoder(tokenizer(prompts))

    pred_noise = unet(noisy_latents, t, text_emb)  # LoRA weights injected here

    loss = F.mse_loss(pred_noise, noise)
    loss.backward()
    optimizer.step()
```

Chỉ ma trận *(chú thích: bảng số xếp theo hàng và cột)* LoRA nhận gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. U-Net gốc, VAE và encoder văn bản giữ nguyên. Batch 1 và gradient checkpointing có thể vừa 8 GB VRAM trong thiết lập nhỏ.

## Áp dụng

Chọn SD 1.5 nếu cần hệ sinh thái adapter, SDXL để thử chất lượng cao hơn hoặc SD3/FLUX khi trọng số và giấy phép phù hợp. Cân nhắc DPM-Solver++ 2M Karras khoảng 20–30 bước hoặc LCM-LoRA khi độ trễ rất thấp. Bài gợi ý `float16` trên 4080/4090, `bfloat16` trên A100 hoặc GPU hỗ trợ, `int8` qua bitsandbytes khi thiếu bộ nhớ. ControlNet bổ sung điều kiện cạnh Canny, depth, pose hoặc mặt nạ. AUTO1111/ComfyUI dùng cho sinh hàng loạt. API triển khai có thể dùng diffusers cùng accelerate hoặc TensorRT qua optimum-nvidia.

## Đầu ra của bài

- `outputs/prompt-sd-pipeline-planner.md` · Chọn họ mô hình, scheduler, precision theo độ trễ, độ trung thực và giấy phép.
- `outputs/skill-lora-training-setup.md` · Tạo cấu hình LoRA từ caption, hạng, batch và LR.

## Bài tập

1. **Dễ.** Sinh cùng prompt với `guidance_scale` trong `[1,3,5,7.5,10,15]`. Mô tả thay đổi và mức bắt đầu có tạo tác.
2. **Vừa.** Chạy ảnh thật qua `StableDiffusionImg2ImgPipeline` với `strength` `[0.2,0.4,0.6,0.8,1.0]`. Mức nào giữ bố cục mà đổi phong cách? Giải thích vì sao ở 1,0 thông tin ảnh đầu vào suy giảm mạnh.
3. **Khó.** Học LoRA trên 10–20 ảnh một đối tượng như thú cưng, logo hoặc nhân vật, rồi sinh cảnh mới có đối tượng. Báo hạng và số bước giữ nhận dạng tốt mà ít quá khớp.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Latent diffusion | Khử nhiễu trong tensor VAE nén |
| Hệ số VAE | Ví dụ 0,18215 ở SD 1.x, đưa latent về thang phù hợp |
| CFG | Kết hợp dự đoán có và không có điều kiện |
| Scheduler | Quy tắc biến nhiễu và dự đoán thành quỹ đạo latent |
| LoRA | Phần cập nhật hạng thấp trên trọng số cố định |
| Cross-attention | Token latent truy vấn token văn bản |
| ControlNet | Nhánh điều kiện cấu trúc như cạnh, độ sâu, pose |
| DPM-Solver++ | Họ solver ODE dùng được với ít bước |

## Đọc thêm

[High-Resolution Image Synthesis with Latent Diffusion (Rombach et al., 2022)](https://arxiv.org/abs/2112.10752) · Các thí nghiệm đối chứng của latent diffusion.  
[Classifier-Free Diffusion Guidance (Ho & Salimans, 2022)](https://arxiv.org/abs/2207.12598) · Công thức classifier-free guidance.  
[LoRA: Low-Rank Adaptation of Large Language Models (Hu et al., 2021)](https://arxiv.org/abs/2106.09685) · LoRA từ mô hình ngôn ngữ sang thị giác.  
[diffusers documentation](https://huggingface.co/docs/diffusers) · API các pipeline diffusion.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/image-generation-diffusion) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/video-understanding)
