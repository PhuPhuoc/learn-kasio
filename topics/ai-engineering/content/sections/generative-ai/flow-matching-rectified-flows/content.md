---
schema: 1
id: flow-matching-rectified-flows
legacyId: phase-08-generative-ai/13-flow-matching-rectified-flows
title: Flow Matching và Rectified Flow
order: 13
numLabel: "13"
durationMin: 45
type: Thực hành xây dựng
language: Python
prereq: Phase 08 · Bài 06 (DDPM), Phase 01 (Giải tích)
summary: Các bộ lấy mẫu diffusion thường dùng 20–50 bước để đi từ nhiễu đến dữ
  liệu. Flow matching (Lipman và cộng sự, 2023) và rectified flow (Liu và cộng
  sự, 2022) cho phép huấn luyện với nội suy thẳng. Nếu quỹ đạo học được đủ
  thẳng, có thể giảm số bước lấy mẫu. SD3 và Flux.1 áp dụng hướng này.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/13-flow-matching-rectified-flows/docs/en.md
---

## Bài toán

Chuỗi ngược của DDPM là quá trình ngẫu nhiên từ $\mathcal N(0,I)$ về phân phối dữ liệu, thường có lịch gốc 1.000 bước. DDIM có thể lấy mẫu tất định trong khoảng 20–50 bước. Mục tiêu là giảm nữa, lý tưởng đến một bước. Khi đường đi cong hoặc trường vận tốc thay đổi mạnh, bước Euler lớn tích lũy sai số.

Nếu đường từ nhiễu tới dữ liệu là đường thẳng với vận tốc hằng, một bước Euler từ $t=1 $ về $ t=0 $ là đủ. Flow matching đặt nội suy giữa nhiễu $ x_1\sim\mathcal N(0,I)$ và dữ liệu $ x_0 $, huấn luyện trường $ v_\theta(x,t)$ để khớp đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* theo thời gian rồi tích phân khi suy luận. Rectified flow dùng reflow để đường học được gần đường thẳng hơn. Các kết quả 2 bước tương đương bộ lấy mẫu nhiều bước phụ thuộc mô hình và benchmark.

## Khái niệm

```mermaid
flowchart TD
    A["Mẫu dữ liệu x₀"] --> I["Nội suy tại t"]
    B["Mẫu nhiễu x₁"] --> I
    A --> U["Vận tốc đích x₁ − x₀"]
    B --> U
    I --> V["Mạng dự đoán vận tốc"]
    U --> L["MSE vận tốc"]
    V --> L
```

### Nội suy đường thẳng

Định nghĩa:

$$
x_t = t \cdot x_1 + (1 - t) \cdot x_0, \quad t \in [0, 1]
$$

Trong đó $x_0 $ lấy từ dữ liệu và $ x_1\sim\mathcal N(0,I)$. Đạo hàm dọc đoạn thẳng là hằng số:

$$
\frac{dx_t}{dt} = x_1 - x_0
$$

Huấn luyện trường vectơ nơ-ron $v_\theta(x_t,t)$ để khớp đạo hàm:

$$
L = \mathbb{E}_{x_0, x_1, t} \left\lVert v_\theta(x_t, t) - (x_1 - x_0) \right\rVert^2
$$

Đây là loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* **conditional flow matching**. Huấn luyện chỉ cần lấy mẫu $(x_0,x_1,t)$ và hồi quy, không cần giải ODE cho mỗi cập nhật.

### Lấy mẫu

Khi suy luận, tích phân trường vận tốc ngược thời gian:

$$
x_{t-\Delta t} = x_t - \Delta t \cdot v_\theta(x_t, t)
$$

Bắt đầu với $x_1\sim\mathcal N(0,I)$ rồi đi Euler tới $ t=0$.

### Rectified flow (Liu, 2022)

Từng cặp huấn luyện có nội suy thẳng. Trường chung lấy trung bình các vận tốc có thể gặp tại cùng vị trí và thời điểm, nên quỹ đạo khi tích phân có thể cong. Reflow làm như sau:

1. Huấn luyện trường $v_1$ với cặp nhiễu và dữ liệu ngẫu nhiên.
2. Tạo $N $ cặp $(x_1,x_0)$ bằng cách tích phân $ v_1 $ từ mỗi $ x_1 $ đến điểm đáp $ x_0$.
3. Huấn luyện $v_2$ trên các cặp điểm đầu–cuối có liên hệ qua ODE. Nội suy mới có thể dễ học thành quỹ đạo phẳng hơn.
4. Lặp lại nếu cần.

Bài gốc dùng hai vòng reflow để minh họa hướng tới lấy mẫu 2–4 bước. SD3-Turbo dùng nền flow, còn SDXL-Turbo và LCM minh họa chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* từ diffusion.

### Lý do phương pháp phổ biến cho ảnh từ 2024

1. **Huấn luyện trực tiếp.** Lấy mẫu nội suy và hồi quy vận tốc mà không cần chạy từng bước ODE.
2. **Mục tiêu đơn giản.** Nội suy thẳng có vận tốc đích hằng theo từng cặp. SNR vẫn thay đổi theo thời gian và cách lấy mẫu.
3. **Suy luận nhanh.** Có thể dùng bộ lấy mẫu ít bước nếu quỹ đạo đủ thẳng. Chưng cất consistency là một hướng giảm tiếp tới một bước.

## Liên hệ giữa flow matching và DDPM

Với đường Gaussian $x_t=\alpha(t)x_0+\sigma(t)x_1 $, vận tốc đích theo quy ước nội suy này là $\alpha'(t)x_0+\sigma'(t)x_1$. Dấu trừ xuất hiện khi tích phân ngược như ở công thức Euler. Với lịch hệ số tương ứng, trường vận tốc biên liên hệ với probability-flow ODE của diffusion. Flow matching cho cách viết mục tiêu bằng vận tốc và cho phép thử các đường nội suy ngoài dạng Gaussian quen thuộc.

![Mỗi cặp huấn luyện có đường nội suy thẳng. Lúc lấy mẫu, tích phân trường học được đi từ nhiễu tới dữ liệu.](assets/normalizing-flow.png)

*Mỗi cặp huấn luyện có đường nội suy thẳng. Lúc lấy mẫu, tích phân trường học được đi từ nhiễu tới dữ liệu.*

## Tự xây dựng

`code/main.py` cài đặt flow matching 1D trên hỗn hợp hai mode Gaussian. Dùng MLP nhỏ cho trường $v_\theta(x,t)$ rồi tích phân Euler với 1, 2, 4 và 20 bước để so sánh mẫu.

### Bước 1. Loss huấn luyện

```python
def train_step(x0, net, rng, lr):
    x1 = rng.gauss(0, 1)
    t = rng.random()
    x_t = t * x1 + (1 - t) * x0
    target = x1 - x0
    pred = net_forward(x_t, t)
    loss = (pred - target) ** 2
    # backprop + update
```

### Bước 2. Suy luận qua nhiều bước

```python
def sample(net, num_steps):
    x = rng.gauss(0, 1)
    for i in range(num_steps):
        t = 1.0 - i / num_steps
        dt = 1.0 / num_steps
        x -= dt * net_forward(x, t)
    return x
```

### Bước 3. So sánh số bước

Kiểm tra liệu 4 bước đã cho chất lượng gần 20 bước chưa. Giảm số bước có thể giảm mạnh độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.

## Những lỗi thường gặp

- **Quy ước trục thời gian.** Bài này đặt $t=0 $ ở dữ liệu, $ t=1 $ ở nhiễu. DDPM dùng $ 0 $ tới $ T$. Một số tài liệu flow matching đảo hướng, nên cần kiểm tra dấu vận tốc và hướng tích phân.
- **Chọn lịch nội suy và phân phối thời gian.** Nội suy thẳng là lựa chọn của rectified flow. Có thể thay quỹ đạo bằng lịch cosine hoặc đổi trọng số lấy mẫu $t$ sang logit-normal như SD3. Hai quyết định tác động vào các phần khác nhau của thuật toán.
- **Chi phí reflow.** Tạo dữ liệu bắt cặp yêu cầu một lượt suy luận cho mỗi mẫu. Chi phí đáng cân nhắc nếu cần giảm tới 1–2 bước.
- **Classifier-free guidance.** Thay dự đoán nhiễu bằng vận tốc, $v_{\text{cfg}}=(1+w)v_{\text{cond}}-wv_{\text{uncond}}$.

## Ứng dụng

| Tác vụ | Phương án |
|---|---|
| Text-to-image chất lượng cao | Flow matching như SD3 hoặc Flux.1-dev |
| Text-to-image 1–4 bước | Flux.1-schnell, SD3-Turbo hoặc SDXL-Turbo với kỹ thuật chưng cất phù hợp |
| Suy luận gần thời gian thực | Chưng cất consistency, ví dụ LCM hoặc PCM |
| Sinh âm thanh | Flow matching trên latent âm thanh, ví dụ Stable Audio 2.5 |
| Sinh video | Flow matching hoặc diffusion trên latent không-thời gian |
| Khoa học, quỹ đạo hạt, phân tử | Flow matching với trường vectơ equivariant |

Giảm số bước có thể đến từ đường vận chuyển thuận lợi, chưng cất hoặc phối hợp cả hai.

## Sản phẩm đầu ra

Lưu `outputs/skill-fm-tuner.md`. Skill chuyển đặc tả mô hình diffusion sang cấu hình flow matching, gồm lịch nội suy, phân phối $t$ (đều hoặc logit-normal), optimizer, kế hoạch reflow, số bước đích và phương pháp đánh giá.

```markdown
---
name: fm-tuner
description: Chuyển kế hoạch huấn luyện diffusion sang cấu hình flow matching hoặc rectified flow.
version: 1.0.0
phase: 8
lesson: 13
tags: [flow-matching, rectified-flow, diffusion]
---

Với dữ liệu, tài nguyên, lịch, số bước đích và ngưỡng chất lượng, hãy trả về kế hoạch tương đương:
1. Lịch và nội suy. Chọn tuyến tính (rectified flow), optimal transport (OT-CFM của Lipman), variance-preserving hoặc cosine. Nêu lý do.
2. Lấy mẫu thời gian. Đều, logit-normal như SD3 hoặc có trọng số theo mode. Rà khả năng dư mẫu ở đầu mút khi có 1.000 mức thời gian lấy đều.
3. Mục tiêu. Với rectified flow, v = x_1 - x_0. Với CFM, lấy đạo hàm của nội suy đã chọn, ví dụ alpha'(t)x_1 + sigma'(t)x_0 nếu x_t = alpha(t)x_1 + sigma(t)x_0. Nêu quy ước rõ.
4. Optimizer và warmup. Đề xuất AdamW với beta2 = 0,95 để ổn định ở quy mô Transformer.
5. Reflow. Dự kiến 0, 1 hoặc 2 vòng, ngân sách mỗi vòng tương đương một lượt suy luận cho toàn tập con đã tuyển.
6. Số bước. Nêu số bước huấn luyện, số bước suy luận (20, 4, 2, 1) và khoảng guidance scale.
7. Đánh giá. So FID và CLIP score với diffusion, vẽ chất lượng theo số bước.
Chờ v_1 hội tụ trước reflow. Với mục tiêu một bước, kiểm tra chưng cất consistency. Nếu mục tiêu vẫn vượt 20 bước, đánh giá lại lợi ích của cấu hình flow theo ngân sách đã đặt.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/13-flow-matching-rectified-flows/outputs/skill-fm-tuner.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`, so sánh MSE của một bước và 20 bước với phân phối dữ liệu thật. Dùng cùng cách ghép hoặc cách so sánh thống kê cho hai cấu hình.
2. **Trung bình.** Đổi lấy mẫu $t$ đều sang logit-normal tập trung vùng giữa. Chất lượng có tăng không?
3. **Khó.** Cài một vòng reflow. Tạo cặp $(x_0,x_1)$ qua tích phân mô hình thứ nhất, huấn luyện mô hình thứ hai trên cặp đó rồi so chất lượng lấy mẫu một bước.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| Flow matching | Học dòng vận chuyển | Hồi quy $v_\theta(x,t)$ vào vận tốc đích, ví dụ $ x_1-x_0$. |
| Rectified flow | Làm thẳng dòng | Dùng reflow để quỹ đạo học được gần đường thẳng hơn. |
| Velocity field | Trường $v_\theta $ | Vectơ vận tốc tại $ x_t $ và thời điểm $ t$. |
| Straight-line interpolant | Nội suy tuyến tính | $x_t=(1-t)x_0+tx_1$, đạo hàm hằng theo cặp. |
| Euler sampler | Bộ giải ODE bậc một | Tích phân đơn giản, hiệu quả khi vận tốc thay đổi ít. |
| Logit-normal t | Cách lấy mẫu thời gian ở SD3 | Điều chỉnh mật độ lấy mẫu trong khoảng thời gian. |
| Consistency distillation | Bộ lấy mẫu nhanh | Dạy mô hình con đưa $x_t$ về đầu mút tương ứng. |
| CFG với vận tốc | v-CFG | Kết hợp tuyến tính dự đoán có điều kiện và vô điều kiện. |

## Ghi chú triển khai Flux.1-schnell với ít bước suy luận

Flux.1-schnell là DiT flow-matching được chưng cất để lấy mẫu trong 1–4 bước. Notebook chạy Flux trên GPU 8 GB của Niels minh họa mã hóa T5 và CLIP, khử nhiễu bằng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* rồi giải mã qua VAE. Các mốc của bài gốc:

| Biến thể | Số bước | Độ trễ 1024² trên L4 | FLOP tương đối |
|---|---|---|---|
| Flux.1-dev | 50 | Khoảng 15 giây | 1,0× |
| Flux.1-schnell | 4 | Khoảng 1,2 giây | 0,08× |
| SDXL-base | 30 | Khoảng 4 giây | 0,25× |
| SDXL-Lightning 2 bước | 2 | Khoảng 0,3 giây | 0,03× |

Flow matching kết hợp chưng cất là một hướng triển khai text-to-image độ trễ thấp. SD3-Turbo, Flux-schnell và CogView-4-Flash là các ví dụ được bài gốc nhắc tới. Mốc độ trễ phụ thuộc số bước, phần cứng và cấu hình.

## Đọc thêm

- [Liu, Gong, Liu (2022). Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow](https://arxiv.org/abs/2209.03003) · Rectified flow.  
- [Lipman et al. (2023). Flow Matching for Generative Modeling](https://arxiv.org/abs/2210.02747) · Flow matching.  
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) · SD3 và rectified flow ở quy mô lớn.  
- [Albergo, Vanden-Eijnden (2023). Stochastic Interpolants](https://arxiv.org/abs/2303.08797) · Khung tổng quát cho flow matching và diffusion.  
- [Song et al. (2023). Consistency Models](https://arxiv.org/abs/2303.01469) · Consistency model.  
- [Sauer et al. (2023). Adversarial Diffusion Distillation (SDXL-Turbo)](https://arxiv.org/abs/2311.17042) · Chưng cất đối kháng dùng cho SDXL-Turbo.  
- [Black Forest Labs (2024). Flux.1 models](https://blackforestlabs.ai/announcing-black-forest-labs/) · Các mô hình Flux.1.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/3d-generation) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/evaluation-fid-clip-score)
