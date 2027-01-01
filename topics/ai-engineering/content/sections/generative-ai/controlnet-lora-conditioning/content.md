---
schema: 1
id: controlnet-lora-conditioning
legacyId: phase-08-generative-ai/08-controlnet-lora-conditioning
title: ControlNet, LoRA và điều kiện sinh ảnh
order: 8
numLabel: "08"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Phase 08 · Bài 07 (Latent Diffusion), Phase 10 (LLM từ đầu, nền tảng LoRA)
summary: Prompt văn bản khó chỉ định chính xác bố cục. ControlNet sao chép một
  phần mô hình diffusion đã huấn luyện rồi dùng bản đồ độ sâu, khung xương tư
  thế, nét phác hoặc ảnh biên để điều khiển kết quả. LoRA có thể tinh chỉnh mô
  hình hàng tỷ tham số bằng cách huấn luyện khoảng 10 triệu tham số bổ sung. Hai
  kỹ thuật này giúp Stable Diffusion trở thành công cụ triển khai thực tế.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/08-controlnet-lora-conditioning/docs/en.md
---

## Bài toán

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* “một phụ nữ mặc váy đỏ dắt chó trên phố đông” giúp chọn chủ thể nhưng khó xác định vị trí chú chó, tư thế người phụ nữ và phối cảnh đường phố. Nhiều yêu cầu dễ biểu đạt qua ảnh điều kiện hơn qua văn bản.

Huấn luyện một mô hình mới cho từng loại điều kiện như tư thế, chiều sâu, biên Canny hay phân đoạn rất tốn kém. Ta có thể đóng băng backbone SDXL 2,6 tỷ tham số rồi thêm nhánh đọc điều kiện và điều chỉnh đặc trưng trung gian. Đó là ControlNet.

Để học khuôn mặt, sản phẩm hay phong cách mới, LoRA thêm cập nhật hạng thấp vào trọng số attention. Bài gốc ước tính phần cập nhật có thể nhỏ hơn khoảng 100 lần so với tinh chỉnh toàn bộ. Pipeline thực tế có thể ghép nhiều LoRA, ControlNet và IP-Adapter trên nền SDXL, SD3 hoặc Flux.

## Khái niệm

```mermaid
flowchart TD
    X["Latent nhiễu"] --> B["Encoder gốc đóng băng"]
    X --> S["Encoder ControlNet"]
    C["Biên, độ sâu hoặc tư thế"] --> S
    S --> Z["Tích chập 1×1 khởi tạo bằng 0"]
    B --> F["Cộng đặc trưng"]
    Z --> F
    F --> D["Decoder gốc"]
```

### ControlNet (Zhang và cộng sự, 2023)

Với một checkpoint SD đã huấn luyện, sao chép nửa encoder của U-Net rồi đóng băng mô hình gốc. Huấn luyện bản sao với thêm ảnh điều kiện (biên, chiều sâu hoặc tư thế). Nối nhánh học được vào decoder của gốc qua các kết nối tắt có zero-conv (tích chập 1×1, trọng số và bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* khởi tạo zero).

```
SD U-Net decoder:   ... ← orig_enc_features + zero_conv(controlnet_enc(condition))
```

Tại bước đầu, zero-conv trả về 0 nên đặc trưng chuyển tới decoder giữ đúng như mô hình gốc. Nhánh huấn luyện học phần hiệu chỉnh dần. Bài gốc minh họa dùng một triệu bộ ba (prompt, điều kiện, ảnh) với diffusion loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* chuẩn.

Các biến thể theo điều kiện có kích thước khác nhau. Có thể phối hợp nhiều ControlNet khi suy luận:

```
features += weight_a * control_a(depth) + weight_b * control_b(pose)
```

### LoRA (Hu và cộng sự, 2021)

Với lớp tuyến tính vuông $W\in\mathbb R^{d\times d}$, đóng băng $ W$ rồi thêm cập nhật hạng thấp:

$$
W' = W + \Delta W, \quad \Delta W = B A, \quad A \in \mathbb{R}^{r \times d}, \quad B \in \mathbb{R}^{d \times r}
$$

Chọn $r\ll d $. Hạng 4–16 phổ biến cho attention, hạng 64–128 dùng cho tinh chỉnh mạnh hơn. Phần mới chỉ có $ 2dr $ tham số. Với $ d=640 $, $ r=16$, adapter có khoảng 20 nghìn tham số so với 410 nghìn của lớp gốc, giảm 20 lần. LoRA cho toàn mô hình thường khoảng 20–200 MB, còn base có thể khoảng 5 GB.

Khi suy luận, điều chỉnh độ mạnh bằng $W'=W+\alpha BA $, thường chọn $\alpha$ từ 0,5 đến 1,5. Cập nhật của nhiều LoRA cộng được ở mức trọng số. Hiệu ứng của chúng lên ảnh có thể tương tác phi tuyến.

### IP-Adapter (Ye và cộng sự, 2023)

Adapter nhỏ nhận **ảnh** cùng với văn bản. CLIP image encoder tạo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ảnh rồi IP-Adapter đưa chúng vào cross-attention song song với token chữ. Bản gốc nêu khoảng 20 MB mỗi base. Có thể dùng ảnh tham chiếu để điều khiển phong cách mà không cần huấn luyện LoRA.

## Bảng phối hợp công cụ

| Công cụ | Điều khiển | Dung lượng theo bài gốc | Khi dùng |
|---|---|---|---|
| ControlNet | Tư thế, chiều sâu, biên | 70–360 MB | Bố cục và cấu trúc chính xác |
| LoRA | Phong cách, chủ thể, khái niệm | 20–200 MB | Cá nhân hóa và học phong cách |
| IP-Adapter | Phong cách hoặc chủ thể từ ảnh tham chiếu | 20 MB | Khi mô tả bằng chữ khó diễn đạt |
| Textual Inversion | Khái niệm dưới dạng token mới | 10 KB | Pipeline cũ dùng embedding học được |
| DreamBooth | Tinh chỉnh mô hình theo chủ thể | 2–5 GB | Giữ danh tính mạnh, chấp nhận chi phí cao |
| T2I-Adapter | Điều kiện không gian theo nhánh nhẹ | 70 MB | Thiết bị hoặc ngân sách suy luận hạn chế |

Phối hợp ControlNet cho cấu trúc và LoRA cho nội dung hoặc phong cách.

![Zero-conv khởi tạo trọng số và bias bằng 0, vì vậy phần điều kiện cộng vào decoder ban đầu bằng đúng 0.](assets/v4-controlnet-zero.png)

*Zero-conv khởi tạo trọng số và bias bằng 0, vì vậy phần điều kiện cộng vào decoder ban đầu bằng đúng 0.*

## Tự xây dựng

`code/main.py` mô phỏng hai cơ chế với dữ liệu đơn giản:

1. **LoRA.** Đóng băng lớp tuyến tính $W $ đã huấn luyện. Huấn luyện $ BA $ để $ W+BA $ khớp lớp tuyến tính đích. Với cập nhật đích hạng 1, $ r=1$ đủ để khớp chính xác.
2. **ControlNet thu nhỏ.** Một bộ dự đoán gốc cố định và một mạng phụ đọc điều kiện. Nhân đầu ra mạng phụ với một hệ số học được, khởi tạo 0 để mô phỏng zero-conv. Huấn luyện rồi quan sát hệ số tăng dần.

### Bước 1. Phép tính LoRA

```python
def lora(W, A, B, x, alpha=1.0):
    # W is frozen; A, B are the trainable low-rank factors.
    return [W[i][j] * x[j] for i, j in ...] + alpha * (B @ (A @ x))
```

Đoạn trích mô tả ý tưởng; dùng `code/main.py` của bài để chạy thực nghiệm.

### Bước 2. Nhánh phụ khởi tạo bằng 0

```python
side_out = control_net(x, condition)
gated = gate * side_out  # gate initialized to 0
h = base(x) + gated
```

Ở bước 0, đầu ra trùng với base. Những cập nhật đầu tiên của `gate` cho phép điều chỉnh dần đặc trưng.

## Những lỗi thường gặp

- **LoRA quá mạnh.** $\alpha=2 $ hoặc $ 3 $ có thể làm hình ảnh bị cường điệu hoặc biến dạng. Gợi ý của bài gốc là thử $\alpha\le1{,}5$.
- **Điều kiện ControlNet xung đột.** Cùng đặt pose và depth ở 1,0 có thể áp đặt bố cục quá mạnh. Bắt đầu với tổng trọng số khoảng 1,0.
- **LoRA sai base.** Hình dạng trọng số attention SDXL và SD 1.5 khác nhau. Kiểm tra checkpoint tương thích và cảnh báo tải.
- **Textual Inversion sai checkpoint.** Embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* học ở checkpoint này có thể đổi nghĩa mạnh trên checkpoint khác. Tính chuyển đổi của adapter vẫn tùy kiến trúc.
- **Gộp LoRA vào trọng số.** Gộp trước có thể tăng tốc suy luận. Giữ bản adapter riêng nếu cần điều chỉnh $\alpha$ hoặc dùng chung base cho nhiều adapter.

## Ứng dụng

| Mục tiêu | Pipeline theo bài gốc |
|---|---|
| Tái hiện phong cách thương hiệu | LoRA hạng 32 từ khoảng 30 ảnh tuyển chọn |
| Đưa khuôn mặt của mình vào ảnh sinh | DreamBooth hoặc LoRA phối hợp IP-Adapter-FaceID |
| Tư thế cụ thể và prompt | ControlNet-Openpose, SDXL, văn bản |
| Bố cục theo độ sâu | ControlNet-Depth cho backbone tương thích, ví dụ SD3 |
| Ảnh tham chiếu cùng prompt | IP-Adapter và văn bản |
| Bố cục chính xác | ControlNet-Scribble hoặc ControlNet-Canny |
| Thay nền | ControlNet-Seg và inpainting (Bài 09) |
| Tạo phong cách nhanh trong một bước | LCM-LoRA trên checkpoint SDXL tương thích |

## Sản phẩm đầu ra

Lưu `outputs/skill-sd-toolkit-composer.md`. Skill nhận tác vụ và tài nguyên đi kèm (prompt, ảnh tham chiếu, tư thế, chiều sâu hoặc nét phác), rồi trả về tổ hợp công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, trọng số và cách cố định seed để tái lập.

```markdown
---
name: sd-toolkit-composer
description: Phối hợp ControlNet, LoRA và IP-Adapter trên SD hoặc Flux theo tài nguyên đầu vào.
version: 1.0.0
phase: 8
lesson: 08
tags: [controlnet, lora, ip-adapter, diffusion]
---

Với ảnh đích, prompt, ảnh tham chiếu, tư thế, độ sâu, nét phác hoặc phân đoạn, yêu cầu danh tính và base (SDXL, SD3.5 hoặc Flux.1-dev), hãy trả về:
1. Các ControlNet. Chọn canny, openpose, depth, scribble, seg, lineart hoặc tile. Nêu trọng số, thứ tự, giới hạn tổng trọng số 1,5 theo mẫu.
2. Các LoRA. Nêu tên, hạng và alpha. Cảnh báo khi alpha vượt 1,5 hoặc nhiều adapter cùng tác động một khái niệm.
3. IP-Adapter. Chọn bỏ qua, bản thường hay FaceID, với trọng số thường 0,4–0,8.
4. Prompt và prompt âm. Nêu thứ tự từ khóa, ngân sách token và các cụm loại trừ.
5. Sampler, CFG và seed. Chọn Euler A, DPM-Solver++ hoặc LCM và CFG theo base. Nêu quy trình tái lập.
6. QA. Rà lệch điều kiện, LoRA quá mạnh, lộ đặc điểm danh tính từ IP-Adapter và lỗi giải phẫu.
Dùng LoRA khớp base. Tránh đặt cùng mức 1,0 cho ba ControlNet trở lên vì có thể xung đột. Kiểm tra năng lực GPU trước khi chọn SD 1.5, và nguy cơ overfit nếu học danh tính từ dưới 10 ảnh.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/08-controlnet-lora-conditioning/outputs/skill-sd-toolkit-composer.md)

## Bài tập

1. **Dễ.** Trong `code/main.py`, đổi hạng LoRA `r` từ 1 đến 4. Hạng nào khớp chính xác cập nhật đích hạng 2?
2. **Trung bình.** Huấn luyện hai LoRA trên hai biến đổi đích. Nạp cả hai để kiểm tra phép cộng. Khi nào hiệu ứng đầu ra lệch khỏi tính tuyến tính?
3. **Khó.** Dùng diffusers để ghép SDXL-base, Canny-ControlNet (trọng số 0,8), LoRA phong cách ($\alpha=0{,}8$) và IP-Adapter (trọng số 0,6). Thay các trọng số rồi đo đánh đổi giữa FID và độ bám prompt.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| ControlNet | Điều khiển không gian | Encoder sao chép đọc ảnh điều kiện rồi nối vào base qua zero-conv. |
| Zero convolution | Khởi tạo không làm đổi đầu ra | Tích chập 1×1 có tất cả tham số ban đầu bằng 0. |
| LoRA | Adapter hạng thấp | $W+BA $ với $ r\ll d$, giảm mạnh số tham số cần học. |
| Hạng $r$ | Tham số nén | Thường 4–16, có thể từ 64 cho cá nhân hóa mạnh. |
| $\alpha$ | Độ mạnh LoRA | Hệ số nhân phần cập nhật trong suy luận. |
| IP-Adapter | Điều kiện ảnh tham chiếu | Adapter dùng token ảnh từ CLIP. |
| DreamBooth | Tinh chỉnh theo chủ thể | Huấn luyện mô hình từ một tập ảnh nhỏ của chủ thể. |
| Textual Inversion | Token mới | Chỉ học embedding từ mới. |

## Ghi chú triển khai nhiều LoRA và ControlNet trên một dịch vụ

Dịch vụ text-to-image có thể phục vụ hàng trăm LoRA và nhiều ControlNet trên cùng checkpoint. Bài gốc đối chiếu với continuous batching và LoRAX/S-LoRA trong phục vụ LLM:

- **Chuyển LoRA theo yêu cầu.** Gộp $W'=W+\alpha BA $ giúp suy luận mỗi bước nhanh thêm khoảng 3–5% theo ước lượng của bài, đồng thời cố định ảnh hưởng của $\alpha $. Giữ adapter hạng $ r$ sẵn trong VRAM để bật theo yêu cầu bằng `pipe.load_lora_weights()` và `pipe.set_adapters([...], adapter_weights=[...])`. Dữ liệu cần đổi khoảng `2 · d · r · num_layers` trọng số.
- **Tính chi phí nhánh ControlNet.** Mỗi ControlNet thêm lượt tính encoder ở mỗi bước, dù trọng số của nhánh sau đó được nhân nhỏ đi. Bài gốc dự trù khoảng 1,5 lần chi phí mỗi bước cho một nhánh. Batch *(chú thích: nhóm mẫu xử lý cùng lúc)* vừa dung lượng hay không phụ thuộc model và bộ nhớ activation.
- **Lượng tử hóa khi phù hợp.** Nếu base đã ở 4 bit như Bài 07, có thể phối hợp nhiều adapter với base lượng tử hóa để tiết kiệm VRAM. Độ chính xác và hỗ trợ lượng tử hóa adapter tùy backend.

Notebook Flux trên GPU 8 GB của Niels minh họa base 4 bit có thể nạp LoRA phong cách qua `pipe.load_lora_weights("user/style-lora")`, với `weight_name="pytorch_lora_weights.safetensors"`.

## Đọc thêm

- [Zhang, Rao, Agrawala (2023). Adding Conditional Control to Text-to-Image Diffusion Models](https://arxiv.org/abs/2302.05543) · Công trình ControlNet.  
- [Hu et al. (2021). LoRA: Low-Rank Adaptation of Large Language Models](https://arxiv.org/abs/2106.09685) · LoRA ban đầu cho LLM, sau đó được áp dụng cho diffusion.  
- [Ye et al. (2023). IP-Adapter: Text Compatible Image Prompt Adapter](https://arxiv.org/abs/2308.06721) · Công trình IP-Adapter.  
- [Mou et al. (2023). T2I-Adapter: Learning Adapters to Dig Out More Controllable Ability](https://arxiv.org/abs/2302.08453) · Adapter điều kiện nhẹ hơn.  
- [Ruiz et al. (2023). DreamBooth: Fine Tuning Text-to-Image Diffusion Models for Subject-Driven Generation](https://arxiv.org/abs/2208.12242) · Cá nhân hóa sinh ảnh theo chủ thể.  
- [HuggingFace Diffusers — ControlNet / LoRA / IP-Adapter docs](https://huggingface.co/docs/diffusers/training/controlnet) · Pipeline tham chiếu.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/latent-diffusion-stable-diffusion) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/inpainting-outpainting-editing)
