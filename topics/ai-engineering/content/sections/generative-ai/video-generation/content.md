---
schema: 1
id: video-generation
legacyId: phase-08-generative-ai/10-video-generation
title: Sinh video
order: 10
numLabel: "10"
durationMin: 45
type: Thực hành xây dựng
language: Python
prereq: Phase 08 · Bài 07 (Latent Diffusion), Bài 06 (DDPM), Phase 07 · Bài 09 (ViT)
summary: Ảnh có hai trục không gian. Video thêm trục thời gian, khiến chi phí
  tăng lên khoảng 10–100 lần theo ước lượng của bài. Sora (tháng 2/2024) chứng
  minh hướng này khả thi ở quy mô lớn. Bài gốc so sánh các dịch vụ như Veo,
  Kling, Runway và Pika với những mô hình có trọng số mở như CogVideoX,
  HunyuanVideo, Mochi-1 và WAN 2.2.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/10-video-generation/docs/en.md
---

## Bài toán

Video 1080p dài 10 giây ở 24 fps có 240 khung hình, mỗi khung `1920×1080×3`. Dữ liệu RGB 8 bit thô chiếm khoảng 1,5 GB. Chạy diffusion trên từng pixel rất tốn kém. Cần:

1. **Nén không-thời gian.** Video VAE mã hóa cả đoạn thành biểu diễn có thể cắt thành các patch theo không gian và thời gian.
2. **Nhất quán theo thời gian.** Giữ nội dung, ánh sáng và danh tính qua nhiều khung. Mạng cần học chuyển động.
3. **Ngân sách tính toán.** Bài gốc ước tính chi phí huấn luyện video cao gấp 10–100 lần ảnh cùng cỡ mô hình.
4. **Điều kiện.** Văn bản, ảnh đầu tiên, âm thanh hoặc một video khác, tùy mô hình.

Giải pháp trong bài là Diffusion Transformer (DiT) trên các patch không-thời gian, được huấn luyện với dữ liệu video và mô tả. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* tuân theo nguyên lý của Bài 06.

## Khái niệm

```mermaid
flowchart TD
    A["Clip hoặc ảnh điều kiện"] --> B["VAE video 3D"]
    B --> C["Latent chia patch"]
    T["Vị trí theo t, y, x"] --> C
    C --> D["DiT khử nhiễu chung"]
    E["Token văn bản"] --> D
    D --> F["VAE decoder"]
    F --> G["Chuỗi khung hình"]
```

### Chia thành patch

VAE 3D nén không gian và thời gian. Latent có dạng `[T_latent, H_latent, W_latent, C_latent]`. Tách thành patch `[t_p, h_p, w_p]`. Một hệ thống kiểu Sora có thể dùng `t_p = 1` hoặc `t_p = 2`, tức lấy patch qua một hoặc hai lát thời gian latent. Bài gốc ước tính khoảng 20.000–100.000 patch cho clip 1080p 10 giây, tùy cấu hình nén và patch.

### DiT không-thời gian

Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* xử lý chuỗi patch đã trải phẳng. Mỗi patch mang embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* vị trí 3D theo thời gian, trục y và trục x. Attention có thể phân rã:

- **Attention không gian** giữa các patch cùng khung thời gian.
- **Attention thời gian** giữa các lát thời gian ở cùng vị trí không gian.
- **Attention 3D đầy đủ** tốn hơn nhiều. Bài gốc nêu mức 16–100 lần tùy kích thước, thường giới hạn ở độ phân giải thấp hoặc mô hình nghiên cứu.

### Điều kiện văn bản

Cross-attention đọc embedding từ text encoder lớn, chẳng hạn T5-XXL trong CogVideoX-5B. Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* dài và mô tả chi tiết có ích. Sora dùng quy trình tạo lại caption với mô hình sinh văn bản để có mô tả giàu thông tin hơn cho video huấn luyện.

### Huấn luyện

Dùng diffusion loss dự đoán $\epsilon $ hoặc $ v$ trên latent không-thời gian. Dữ liệu gồm video web, clip tuyển chọn và caption tổng hợp. Bài gốc đưa ra các mốc quy mô khoảng 100 triệu clip, 10.000 giờ GPU trở lên cho một thử nghiệm nghiên cứu và trên 100.000 giờ GPU ở quy mô Sora. Đây là ước lượng minh họa của bài.

## Các mô hình theo mốc của bài gốc

| Mô hình | Thời điểm | Độ dài tối đa nêu trong bài | Độ phân giải | Trọng số mở | Điểm đáng chú ý |
|---|---|---|---|---|---|
| Sora (OpenAI) | 02/2024 | 60 giây | 1080p | Không | Cho thấy đặc tính mô phỏng thế giới ở quy mô lớn |
| Sora Turbo | 12/2024 | 20 giây | 1080p | Không | Bản phục vụ nhanh hơn |
| Veo 2 (Google) | 12/2024 | 8 giây | 4K | Không | Chất lượng hình ảnh và mô phỏng vật lý |
| Veo 3 (Google) | 2025 | 15 giây | 4K | Không | Âm thanh gốc và điều khiển camera |
| Kling 1.5/2.1 (Kuaishou) | 2024–2025 | 10 giây | 1080p | Không | Chuyển động người |
| Runway Gen-3 Alpha | 06/2024 | 10 giây | 768p | Không | Công cụ dựng và điều khiển clip |
| Pika 2.0 | 2024 | 5 giây | 1080p | Không | Giữ nhất quán nhân vật |
| CogVideoX (THUDM) | 2024 | 10 giây | 720p | Có (2B, 5B) | Mô hình video mở quy mô 5 tỷ |
| HunyuanVideo (Tencent) | 12/2024 | 5 giây | 720p | Có (13B) | Mô hình mở mạnh cuối 2024 |
| Mochi-1 (Genmo) | 10/2024 | 5,4 giây | 480p | Có (10B) | Giấy phép tương đối thoáng |
| WAN 2.2 (Alibaba) | 07/2025 | 5 giây | 720p | Có | Mô hình mở mạnh giữa 2025 |

Bài gốc ghi nhận các quy trình trọng số mở tiến nhanh, nhất là với HunyuanVideo, WAN 2.2 và LoRA.

![Các khung ảnh tổng hợp giữ cùng một vật thể chuyển động. Attention theo thời gian liên kết các patch.](assets/video-diffusion-denoise.png)

*Các khung ảnh tổng hợp giữ cùng một vật thể chuyển động. Attention theo thời gian liên kết các patch.*

## Tự xây dựng

`code/main.py` dùng Python thuần để minh họa chia video tổng hợp thành patch, thêm embedding vị trí và khử nhiễu chung. Ví dụ mô phỏng ý tưởng của DiT không-thời gian với chuỗi 1D, trong đó các khung liền kề chia sẻ bộ khử nhiễu.

### Bước 1. Tạo video 1D tổng hợp

```python
def make_video(T_frames=8, rng=None):
    # a "video" is a sequence of 1-D values following a smooth trajectory
    base = rng.gauss(0, 1)
    return [base + 0.3 * t + rng.gauss(0, 0.1) for t in range(T_frames)]
```

### Bước 2. Embedding vị trí mỗi khung hình

```python
def pos_embed(t, dim):
    return sinusoidal(t, dim)
```

### Bước 3. Cho mạng quan sát cả chuỗi

Nối giá trị mọi khung với embedding tương ứng rồi dự đoán nhiễu cho tất cả khung cùng lúc.

### Bước 4. Kiểm tra nhất quán theo thời gian

Lấy mẫu video sau huấn luyện và đo sai khác giữa các khung kế tiếp. Nếu mạng học được cấu trúc thời gian, sai khác sẽ nhỏ hơn cách sinh từng khung riêng lẻ.

## Những lỗi thường gặp

- **Lấy mẫu từng khung gây nhấp nháy.** Diffusion ảnh chạy độc lập dùng nhiễu riêng cho mỗi khung. Diffusion video liên kết chúng bằng attention hoặc nhiễu có tương quan.
- **Attention 3D trực tiếp dễ hết bộ nhớ.** Với latent 10 giây ở 1080p, số phép tính có thể lên đến hàng trăm tỷ. Tách attention theo không gian và thời gian để giảm chi phí.
- **Chất lượng caption quan trọng.** Sora dùng caption chi tiết hơn nhờ tái mô tả clip. Báo cáo kỹ thuật giải thích vai trò của bước này.
- **Điều kiện ở khung đầu.** Image-to-video nhận thêm ảnh làm khung khởi đầu. Mô hình cần gặp dạng dữ liệu đó khi huấn luyện.
- **Sai lệch vật lý tích lũy.** Clip dài hơn 10 giây có thể phát sinh nhiều bất nhất nhỏ. Cửa sổ trượt và khung neo giúp ổn định.

## Ứng dụng

| Tác vụ | Gợi ý theo bài gốc |
|---|---|
| Text-to-video chất lượng cao qua dịch vụ | Veo 3 hoặc Sora |
| Video điện ảnh điều khiển camera | Runway Gen-3 với motion brush |
| Giữ nhân vật qua nhiều clip | Pika 2.0 hoặc Kling 2.1 |
| Trọng số mở, tinh chỉnh nhanh | WAN 2.2 và LoRA |
| Image-to-video | WAN 2.2-I2V, Kling 2.1 I2V hoặc Runway |
| Đồng bộ môi với âm thanh | Veo 3 hoặc mô hình lip-sync chuyên dụng |
| Chỉnh sửa video | Runway Act-Two, Kling Motion Brush hoặc Flux-Kontext cho khung tĩnh |

Chi phí mỗi giây video cùng mức chất lượng được bài gốc ước tính giảm khoảng 20 lần từ 2024 đến 2026.

## Sản phẩm đầu ra

Lưu `outputs/skill-video-brief.md`. Skill nhận brief gồm thời lượng, tỷ lệ khung, phong cách, kế hoạch camera, yêu cầu giữ chủ thể và âm thanh. Đầu ra gồm mô hình và nơi chạy, khung prompt cho camera, chủ thể và chuyển động, seed cùng quy trình tái lập và checklist QA từng khung.

```markdown
---
name: video-brief
description: Chuyển brief video thành lựa chọn mô hình, prompt và kế hoạch cảnh quay.
version: 1.0.0
phase: 8
lesson: 10
tags: [video, diffusion, sora, veo, kling]
---

Với thời lượng, tỷ lệ, phong cách, chủ thể, kế hoạch camera, âm thanh, mức trung thành và ngân sách, hãy trả về:
1. Mô hình và nơi chạy. Sora, Veo 3, Kling 2.1, Runway Gen-3, Pika 2.0, CogVideoX, HunyuanVideo, WAN 2.2 hoặc Mochi-1. Giải thích theo thời lượng, chất lượng và giấy phép.
2. Khung prompt. Nêu ngôn ngữ camera (establishing, tracking, dolly, crane, handheld), chủ thể và hành động, ánh sáng và phong cách, prompt âm hoặc tùy chọn phong cách. Mốc bài gốc là 50–150 token cho Sora và 20–60 cho Runway.
3. Kế hoạch cảnh. Chọn một clip hay ghép nhiều cảnh, neo khung đầu/keyframe và I2V hay T2V.
4. Tái lập. Ghim seed từng cảnh, phiên bản và repo công cụ.
5. QA. Kiểm tra từng khung về nhấp nháy, danh tính, vật lý và watermark.
6. Âm thanh. Dùng âm thanh gốc của Veo 3 khi phù hợp, hoặc thêm thoại, nhạc có quyền sử dụng và bước đồng bộ môi.
Kiểm tra giới hạn gói trước khi cam kết clip 1080p chuyển động liên tục dài hơn 10 giây. Chỉ dùng hình ảnh của người thật khi có quyền. Đánh dấu yêu cầu 4K theo thời gian thực nếu vượt khả năng phục vụ theo mốc của bài.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/10-video-generation/outputs/skill-video-brief.md)

## Bài tập

1. **Dễ.** Trong `code/main.py`, so sánh sai khác giữa các khung liền kề khi lấy mẫu độc lập từng khung và khi lấy mẫu cả chuỗi. Báo cáo trung bình và phương sai của sai khác.
2. **Trung bình.** Thêm điều kiện khung đầu. Ghim khung 0 vào một giá trị rồi lấy mẫu phần còn lại. Đo mức ảnh hưởng của giá trị ghim.
3. **Khó.** Dùng Hugging Face diffusers chạy CogVideoX-2B trên GPU cục bộ. Đo thời gian 20 bước suy luận ở 720p cho clip 6 giây. Dùng profiler trên attention không-thời gian để tìm nút thắt. Ghi độ phân giải và thời lượng thực tế nếu checkpoint dùng giá trị cố định.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| Video VAE | VAE 3D | Bộ mã hóa nén tensor `(T,H,W,C)` thành latent không-thời gian. |
| Patch | Token video | Khối latent 3D kích thước cố định đưa vào DiT. |
| Factorized attention | Attention không gian và thời gian | Tách attention thành hai lượt thay cho ma trận 3D đầy đủ. |
| Image-to-video (I2V) | Làm ảnh chuyển động | Dùng ảnh và chữ để sinh clip bắt đầu từ ảnh. |
| Keyframe conditioning | Neo bằng khung chính | Ghim một số khung để điều khiển diễn biến clip. |
| Motion brush | Cọ hướng chuyển động | Giao diện vẽ vectơ chuyển động lên ảnh. |
| Re-captioning | Tạo caption chi tiết | Dùng mô hình ngôn ngữ mô tả lại video huấn luyện. |
| Flicker | Nhấp nháy theo thời gian | Thiếu nhất quán giữa các khung; khử nhiễu chung giúp giảm lỗi. |

## Ghi chú triển khai latent video và băng thông bộ nhớ

Clip RGB 10 giây ở 1080p/24 fps chiếm khoảng 1,5 GB nếu lưu thô 8 bit. VAE nén theo chiều không gian và thời gian, nên latent có thể giảm xuống cỡ 100 MB trong một cấu hình minh họa. Việc vận chuyển activation và trọng số qua HBM lặp lại ở mỗi bước DiT. Dung lượng và băng thông thực dùng phụ thuộc cấu hình model, kernel, dtype và batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.

- **Tensor parallel (TP) cho DiT.** Các mô hình lớn thường từ 10 tỷ tham số. Bài gốc ví dụ TP=4 trên bốn H100, hoặc PP=2 cùng TP=2 cho mô hình rất lớn. Lợi ích độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* tăng chậm dần khi all-reduce chiếm tỷ trọng cao.
- **Lập lịch khung đang chạy.** Kiến trúc cửa sổ trượt có thể bắt đầu khung `t+1` trong lúc trả khung `t-1`. Với mô hình khử nhiễu chung cả clip, đơn vị lập lịch tự nhiên có thể là clip hoặc một cửa sổ latent.
- **Cache điều kiện ở cấp clip.** Image-to-video có thể tính embedding khung đầu một lần và tái sử dụng. Ý tưởng tương tự cache kết quả prefill của LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.

## Đọc thêm

- [Brooks et al. (2024). Video generation models as world simulators](https://openai.com/index/video-generation-models-as-world-simulators/) · Báo cáo kỹ thuật Sora.  
- [Yang et al. (2024). CogVideoX: Text-to-Video Diffusion Models with An Expert Transformer](https://arxiv.org/abs/2408.06072) · CogVideoX.  
- [Kong et al. (2024). HunyuanVideo: A Systematic Framework for Large Video Generative Models](https://arxiv.org/abs/2412.03603) · HunyuanVideo.  
- [Genmo (2024). Mochi 1 preview model card](https://huggingface.co/genmo/mochi-1-preview) · Thẻ mô hình Mochi-1.  
- [Alibaba (2025). WAN 2.2](https://wanvideo.io/) · WAN 2.2.  
- [Ho, Salimans, Gritsenko et al. (2022). Video Diffusion Models](https://arxiv.org/abs/2204.03458) · Nghiên cứu nền tảng về video diffusion.  
- [Blattmann et al. (2023). Align your Latents (Video LDM)](https://arxiv.org/abs/2304.08818) · Tiền thân của Stable Video Diffusion.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/inpainting-outpainting-editing) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/audio-generation)
