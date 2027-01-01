---
schema: 1
id: latent-diffusion-stable-diffusion
legacyId: phase-08-generative-ai/07-latent-diffusion-stable-diffusion
title: Latent Diffusion và Stable Diffusion
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Phase 08 · Bài 02 (VAE), Bài 06 (DDPM), Phase 07 · Bài 09 (ViT)
summary: Chạy diffusion trực tiếp trên ảnh (512×512) rất tốn tài nguyên. Rombach
  và cộng sự (2022) nhận ra bài toán sinh ảnh chỉ cần đủ chiều để nắm cấu trúc
  ngữ nghĩa. Bộ giải mã riêng sẽ phục hồi phần chi tiết còn lại. Stable
  Diffusion dựa trên ý tưởng chạy diffusion trong không gian latent của VAE.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/07-latent-diffusion-stable-diffusion/docs/en.md
---

## Bài toán

Với ảnh (512²), diffusion trong không gian pixel khiến U-Net phải xử lý tensor `[B, 3, 512, 512]`. Bài gốc ước tính U-Net 500 triệu tham số tốn khoảng 100 GFLOP mỗi bước lấy mẫu, tức 5 TFLOP cho 50 bước trên một ảnh. Huấn luyện với một tỷ ảnh sẽ rất tốn kém.

Phần lớn phép tính xử lý các chi tiết mà thị giác ít nhạy, chẳng hạn texture tần số cao mà VAE nén có mất mát có thể lược đi. Rombach huấn luyện VAE một lần ở giai đoạn đầu, đóng băng rồi chạy diffusion hoàn toàn trên latent 4 kênh (64×64) ở giai đoạn hai. U-Net xử lý số vị trí không gian giảm 64 lần. Nếu tính cả kênh, latent có số phần tử bằng khoảng 1/48 tensor RGB. Mức tiết kiệm FLOP thực tế phụ thuộc kiến trúc.

SD 1.x/2.x dùng U-Net khoảng 860 triệu tham số trên latent `64×64×4`. SDXL có U-Net 2,6 tỷ tham số trên latent `128×128×4`. SD3 dùng Diffusion Transformer (DiT) với flow matching. Flux.1-dev của Black Forest Labs (2024) dùng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* diffusion khoảng 12 tỷ tham số. Tất cả đều dựa trên thiết kế hai giai đoạn.

## Khái niệm

```mermaid
flowchart TD
    A["Ảnh huấn luyện"] --> B["VAE encoder cố định"]
    B --> C["Latent sạch"]
    C --> D["Thêm nhiễu"]
    D --> E["U-Net hoặc DiT"]
    T["Token văn bản"] --> E
    N["Nhiễu khởi tạo khi suy luận"] --> E
    E --> F["Latent đã khử nhiễu"]
    F --> G["VAE decoder"]
    G --> H["Ảnh sinh"]
```

**Hai giai đoạn được huấn luyện riêng.**

1. **VAE.** Encoder $E(x) \to z $, decoder $ D(z) \to x $. Giảm 8 lần mỗi trục không gian và điều chỉnh số kênh để nén dữ liệu. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* gồm tái tạo (L1 và LPIPS theo cảm nhận) cùng KL có trọng số nhỏ, vì ta không cần lấy mẫu trực tiếp từ prior của $ z$. Có thể thêm adversarial loss để ảnh giải mã sắc nét.
2. **Diffusion trên $z $.** Dùng $ z=E(x_{\text{real}})$ làm dữ liệu. Huấn luyện U-Net hoặc DiT để khử nhiễu $ z_t $. Khi suy luận, lấy mẫu $ z_0 $ qua diffusion rồi dùng $ x=D(z_0)$.

**Điều kiện văn bản.** Text encoder cố định mã hóa prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Họ SD dùng các biến thể CLIP, còn SD3 và Flux phối hợp CLIP với T5-XXL. Qua cross-attention, đặc trưng ảnh làm query còn token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* văn bản làm key và value. Nhờ vậy đặc trưng ảnh nhận được thông tin từ prompt.

**Loss giữ nguyên nguyên lý của Bài 06.** Thay dữ liệu pixel bằng latent. Với DDPM dự đoán nhiễu, dùng MSE trên nhiễu. Với flow matching, mục tiêu hồi quy là vận tốc dọc đường nội suy.

## Các biến thể kiến trúc

| Mô hình | Năm | Kiến trúc lõi | Dạng latent | Text encoder | Quy mô hoặc số bước |
|---|---|---|---|---|---|
| SD 1.5 | 2022 | U-Net | 64×64×4 | CLIP-L (77 token) | 860 triệu |
| SD 2.1 | 2022 | U-Net | 64×64×4 | OpenCLIP-H | 865 triệu |
| SDXL | 2023 | U-Net và refiner | 128×128×4 | CLIP-L và OpenCLIP-G | 2,6 tỷ ở base |
| SDXL-Turbo | 2023 | Bản chưng cất | 128×128×4 | Như SDXL | Lấy mẫu 1–4 bước |
| SD3 | 2024 | MMDiT (DiT đa phương thức) | 128×128×16 | T5-XXL, CLIP-L, CLIP-G | 2 hoặc 8 tỷ |
| Flux.1-dev | 2024 | Transformer đa phương thức | 128×128×16 | T5-XXL và CLIP-L | 12 tỷ |
| Flux.1-schnell | 2024 | Transformer chưng cất | 128×128×16 | T5-XXL và CLIP-L | 12 tỷ, 1–4 bước |

Xu hướng là dùng DiT trên các patch latent, mở rộng text encoder để bám prompt chi tiết hơn và tăng số kênh latent từ 4 lên 16 để giữ thêm chi tiết.

![Trong DDPM, căn của tích α theo thời gian là hệ số nhân với latent sạch. Hai lịch minh họa dùng 1.000 bước.](assets/noise-schedule.png)

*Trong DDPM, căn của tích α theo thời gian là hệ số nhân với latent sạch. Hai lịch minh họa dùng 1.000 bước.*

## Tự xây dựng

`code/main.py` đặt một bộ mã hóa 1D minh họa trước DDPM của Bài 06 rồi thêm điều kiện lớp bằng classifier-free guidance. Encoder nhân với 0,5, decoder dùng phép nghịch đảo. VAE thực tế dùng các mạng học được. Ví dụ cho thấy cùng một diffusion loss hoạt động trên cả dữ liệu thô và dữ liệu đã mã hóa.

### Bước 1. Encoder và decoder

```python
def encode(x):    return x * 0.5          # toy "compression" to smaller scale
def decode(z):    return z * 2.0
```

Ánh xạ tuyến tính là đủ để thấy diffusion trên $z$ có thể hoạt động độc lập với cách biểu diễn dữ liệu gốc.

### Bước 2. Diffusion trong không gian z

Giữ DDPM của Bài 06. Dữ liệu vào mạng là $z=E(x)$. Sau khi lấy mẫu $ z_0 $, giải mã bằng $ D(z_0)$.

### Bước 3. Classifier-free guidance

Khi huấn luyện, thay nhãn lớp bằng token rỗng trong 10% mẫu. Khi suy luận, tính cả $\epsilon_{\text{cond}}$ và $\epsilon_{\text{uncond}}$ rồi kết hợp:

```python
eps_cfg = (1 + w) * eps_cond - w * eps_uncond
```

Theo quy ước trong công thức này, $w=0 $ dùng đúng dự đoán có điều kiện, $ w=3 $ là mức mặc định của ví dụ và $ w\ge7 $ có thể tạo ảnh quá nét hoặc bão hòa. API dùng $\epsilon_{\text{uncond}}+s(\epsilon_{\text{cond}}-\epsilon_{\text{uncond}})$ có $ s=1+w$.

### Bước 4. Điều kiện văn bản về mặt kiến trúc

Thay nhãn lớp bằng đầu ra text encoder cố định. Đưa embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* văn bản vào U-Net qua cross-attention:

```python
h = h + CrossAttention(Q=h, K=text_embed, V=text_embed)
```

Đây là thay đổi chính của ví dụ khi đi từ điều kiện lớp sang điều kiện văn bản.

## Những lỗi thường gặp

- **Sai thang đo VAE.** VAE SD 1.x áp dụng `scaling_factor ≈ 0.18215` sau mã hóa. Bỏ qua hệ số khiến U-Net thấy latent có phương sai khác hẳn lúc huấn luyện. Kiểm tra cấu hình checkpoint.
- **Dùng sai text encoder.** SD3 có thể dùng T5-XXL cho prompt dài, chẳng hạn từ 128 token. Bỏ nhánh T5 và dùng riêng CLIP có thể giảm độ bám prompt. Kiểm tra thành phần và độ dài văn bản trong cấu hình pipeline.
- **Trộn không gian latent.** SDXL, SD3 và Flux dùng VAE khác nhau. LoRA phải tương thích với kiến trúc mô hình đích. Kiểm tra cảnh báo tải checkpoint.
- **CFG quá cao.** Bài gốc gợi ý thử `w = 3–7`. Ở `w > 10`, ảnh có thể bão hòa và mất độ đa dạng.
- **Prompt âm thay đổi nhánh nền.** Prompt âm rỗng dùng embedding rỗng. Prompt âm có nội dung đưa embedding của chính prompt đó vào nhánh thường ký hiệu $\epsilon_{\text{uncond}}$. Kiểm tra mặc định của pipeline đang dùng.

## Ứng dụng

Các lựa chọn theo mốc 2026 của bài gốc:

| Mục tiêu | Mô hình hoặc hướng làm |
|---|---|
| Miền hẹp, có dữ liệu cặp | Tinh chỉnh SDXL bằng LoRA hoặc toàn phần |
| Sinh ảnh đa chủ đề, có trọng số công khai | Flux.1-dev theo giấy phép dành cho bản dev hoặc SD3.5-Large |
| Suy luận nhanh, trọng số công khai | Flux.1-schnell (1–4 bước, Apache) hoặc SDXL-Lightning |
| Bám prompt tốt, dịch vụ lưu trữ sẵn | GPT-Image, DALL-E 3, Midjourney v7, Imagen 4 |
| Chỉnh sửa ảnh | Flux.1-Kontext nhận ảnh kèm chỉ dẫn |
| Baseline nghiên cứu | SD 1.5 có nhiều tài liệu và kết quả đối chiếu |

## Sản phẩm đầu ra

Lưu `outputs/skill-sd-prompter.md`. Skill nhận prompt và phong cách đích, rồi trả về mô hình, checkpoint, thang CFG, sampler, prompt âm, độ phân giải, tổ hợp ControlNet/IP-Adapter nếu cần và checklist QA từng bước.

```markdown
---
name: sd-prompter
description: Cấu hình Stable Diffusion hoặc Flux theo prompt, phong cách và yêu cầu chất lượng.
version: 1.0.0
phase: 8
lesson: 07
tags: [stable-diffusion, flux, latent-diffusion]
---

Với prompt, phong cách đích và mức chất lượng (xem thử, portfolio hoặc in), hãy trả về:
1. Mô hình và checkpoint. Chọn SD 1.5 cho công cụ cũ, SDXL-base và refiner, SDXL-Turbo, SD3.5-Large, Flux.1-dev, Flux.1-schnell hoặc API như DALL-E 3, Imagen 4, Midjourney v7. Giải thích một câu.
2. Sampler. Euler A, DPM-Solver++ 2M Karras, LCM hoặc sampler flow matching cho SD3/Flux. Nêu số bước.
3. CFG. Tham khảo 0 cho turbo/LCM, 3–4 cho Flux, 5–7 cho SDXL, 7–10 cho SD 1.5, kiểm tra quy ước của pipeline và nêu đánh đổi.
4. Thành phần bổ sung. ControlNet cho pose, depth, canny hay seg, IP-Adapter cho ảnh tham chiếu, LoRA cho phong cách hay chủ thể và lựa chọn T5 với SD3 trở lên.
5. Prompt âm. Chỉ rõ khi dùng chuỗi rỗng và khi điền mô tả lỗi, chất lượng thấp hoặc sai giải phẫu.
Mẫu đặt ngưỡng CFG 10 cho SDXL trở lên và 50 bước cho checkpoint mới, vì có thể bão hòa hoặc lợi ích giảm sau khoảng 30 bước. Kiểm tra tương thích base của LoRA. Với người chân thực, rà chính sách nội dung, deepfake và bản quyền.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/07-latent-diffusion-stable-diffusion/outputs/skill-sd-prompter.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` với $w \in \lbrace 0,1,3,7,15\rbrace $. Ghi trung bình mẫu mỗi lớp. Từ $ w$ nào, trung bình các lớp lệch ra xa hơn trung bình của dữ liệu thật?
2. **Trung bình.** Thay encoder tuyến tính bằng cặp encoder/decoder MLP dùng tanh và loss tái tạo. Huấn luyện lại diffusion trên latent mới. Chất lượng mẫu thay đổi thế nào?
3. **Khó.** Dùng diffusers tải `sdxl-base`, chạy 30 bước Euler với CFG=7 và đo thời gian. Chuyển sang `sdxl-turbo` với 4 bước và CFG=0. Giữ cùng chủ đề rồi mô tả chất lượng thay đổi ra sao và tại sao.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| Giai đoạn đầu | VAE | Encoder/decoder đã huấn luyện, nén từ lưới 512² về 64². |
| Giai đoạn hai | U-Net | Mô hình diffusion trên không gian latent. |
| CFG | Guidance scale | Kết hợp hai dự đoán để điều chỉnh độ mạnh của điều kiện. |
| Null token | Embedding prompt rỗng | Embedding dùng ở nhánh $\epsilon_{\text{uncond}}$. |
| Cross-attention | Đường đưa văn bản vào mô hình | Đặc trưng ảnh truy vấn các token văn bản ở K và V. |
| DiT | Diffusion Transformer | Transformer trên các patch latent. |
| MMDiT | DiT đa phương thức | Các luồng ảnh và chữ dùng attention chung như ở SD3. |
| VAE scaling factor | Hệ số scale latent | Với SD 1.x, nhân latent khoảng 0,18215 để đưa phương sai tới gần 1. |

## Ghi chú triển khai Flux-12B trên GPU phổ thông 8 GB

Bài gốc dùng ba kỹ thuật để đưa một pipeline DiT lớn lên GPU có giới hạn VRAM:

1. **Nạp theo giai đoạn.** Mã hóa prompt bằng T5-XXL và CLIP-L, giải phóng encoder, nạp DiT 12 tỷ tham số để khử nhiễu, giải phóng DiT rồi nạp VAE để giải mã. Không cần bốn mạng nằm đồng thời trong VRAM.
2. **Lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* 4 bit bằng bitsandbytes.** Dùng `BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.bfloat16)` cho T5 và DiT. Khối trọng số 4 bit lý tưởng nhỏ hơn 8 lần so với fp32. Chênh lệch chất lượng phụ thuộc checkpoint và prompt.
3. **Offload sang CPU.** `pipe.enable_model_cpu_offload()` chuyển mô-đun giữa CPU và GPU khi pipeline chạy. Bài gốc ước tính tăng 10–20% độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* cho cấu hình tham chiếu.

Ví dụ, 12 tỷ trọng số nhân 0,5 byte tốn khoảng 6 GB, cộng bộ nhớ activation và metadata lượng tử hóa. Con số 10 GB cho T5 trong bản gốc gần với 5 tỷ trọng số 16 bit. Ước lượng thực tế cần tính cả dtype và overhead. Cách làm tương ứng với TP=1. Hệ phục vụ lớn có thể dùng TP=2 hoặc TP=4 trên H100.

## Đọc thêm

- [Rombach et al. (2022). High-Resolution Image Synthesis with Latent Diffusion Models](https://arxiv.org/abs/2112.10752) · Nền tảng Stable Diffusion.  
- [Podell et al. (2023). SDXL: Improving Latent Diffusion Models for High-Resolution Image Synthesis](https://arxiv.org/abs/2307.01952) · SDXL.  
- [Peebles & Xie (2023). Scalable Diffusion Models with Transformers (DiT)](https://arxiv.org/abs/2212.09748) · Kiến trúc DiT.  
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) · SD3 và MMDiT.  
- [Ho & Salimans (2022). Classifier-Free Diffusion Guidance](https://arxiv.org/abs/2207.12598) · Classifier-free guidance.  
- [Labs (2024). Flux.1 — Black Forest Labs announcement](https://blackforestlabs.ai/announcing-black-forest-labs/) · Giới thiệu họ Flux.1.  
- [Hugging Face Diffusers docs](https://huggingface.co/docs/diffusers/index) · Các pipeline tham chiếu.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/diffusion-ddpm-from-scratch) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/controlnet-lora-conditioning)
