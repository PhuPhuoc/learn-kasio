---
schema: 1
id: visual-autoregressive-var
legacyId: phase-08-generative-ai/19-visual-autoregressive-var
title: Visual Autoregressive Modeling (VAR) và dự đoán theo mức phân giải
order: 15
numLabel: "19"
durationMin: 90
type: Thực hành xây dựng
language: Python với PyTorch
prereq: Phase 07 · Bài 03 (Multi-Head Attention), Phase 08 · Bài 06 (DDPM)
summary: Diffusion lấy mẫu qua các bước khử nhiễu theo thời gian. VAR lấy mẫu
  theo độ phân giải. Nó dự đoán một token 1×1, rồi lưới 2×2, lưới 4×4 và tiếp
  tục tới mức cuối. Mỗi mức dựa trên các mức đã sinh. Bài báo năm 2024 cho thấy
  quy luật mở rộng kiểu GPT và kết quả tốt hơn DiT trong một số so sánh cùng
  ngân sách. Bài này xây dựng cơ chế cốt lõi đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/19-visual-autoregressive-var/docs/en.md
---

## Bài toán

Mô hình tự hồi quy phát triển mạnh trong ngôn ngữ vì khi tăng dữ liệu, tính toán và tham số, perplexity và chất lượng thường cải thiện theo xu hướng dự đoán được. Trước 2024, hai nhóm chính cho sinh ảnh là PixelRNN/PixelCNN sinh từng pixel, và những hệ thống như DALL-E đời đầu hoặc Parti sinh từng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ảnh đã lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)*.

Pixel hay token ảnh nằm trên lưới hai chiều. Trải phẳng theo hàng thành chuỗi một chiều khiến những vị trí được sinh sớm cam kết nội dung khi chưa thấy toàn bộ cấu trúc. Các hệ thống kiểu này khó theo kịp chất lượng diffusion ở mức chi phí tương đương trong bối cảnh bài gốc.

VAR đổi đơn vị dự đoán thành cả lưới theo mức. Đầu tiên là token 1×1 tóm tắt ảnh. Tiếp đến lưới 2×2 và 4×4 thêm cấu trúc. Mức cuối có thể là $(H/8)\times(W/8)$ nếu bộ mã hóa giảm không gian 8 lần. Mỗi mức dùng ngữ cảnh của các mức trước và dự đoán song song mọi vị trí cùng mức trong một lượt Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*.

## Khái niệm

### Tokenizer VQ-VAE đa mức

VAR cần tokenizer *(chú thích: công cụ chia văn bản thành token)* rời rạc đa mức. Encoder biến $x $ thành latent $ f$, rồi tạo các lưới token có độ phân giải tăng dần:

```mermaid
flowchart TD
    X["Ảnh x"] --> E["Encoder"]
    E --> F["Latent f"]
    F --> Z1["Mức 1×1"]
    F --> R["Phần dư sau các mức thô"]
    Z1 --> R
    R --> ZK["Các lưới chi tiết hơn"]
    Z1 --> U["Tra codebook, phóng to và cộng"]
    ZK --> U
    U --> D["Decoder ảnh"]
```

Lưới $z_1 $ có dạng $(1,1)$, $ z_2 $ có dạng $(2,2)$, và $ z_K $ đạt $(H/p,W/p)$ với hệ số giảm $ p $. Các lưới dùng chung codebook, thường từ 4.096 đến 16.384 mục theo bài gốc. Cộng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* từ các mức sau khi phóng về cùng kích thước để tái tạo $ f$:

$$
f \approx \mathop{\mathrm{upsample}}(\mathop{\mathrm{embed}}(z_1), \text{kích thước đích}) + \cdots + \mathop{\mathrm{upsample}}(\mathop{\mathrm{embed}}(z_K), \text{kích thước đích})
$$

Đây là một biến thể **residual VQ**. Mức $k $ biểu diễn phần còn thiếu sau các mức $ 1,\ldots,k-1$. Decoder dùng tổng biểu diễn để tạo ảnh. Tokenizer đa mức được huấn luyện trước rồi đóng băng. Transformer tự hồi quy học trên biểu diễn đó.

### Dự đoán mức tiếp theo

Transformer dự đoán token của mức $k$ từ thông tin các mức trước. Thứ tự khối trong chuỗi có dạng:

```
[START, z_1 tokens, z_2 tokens, z_3 tokens, ..., z_K tokens]
```

Embedding vị trí mã hóa mức, hàng và cột. Mặt nạ attention theo khối cho phép vị trí ở mức $k $ nhìn các vị trí đầu vào từ mức $ 1 $ tới $ k$. Đầu vào cho khối đang dự đoán được xây từ các mức đã biết, tránh lộ nhãn token đích trong cùng mức. Các vị trí cùng khối có thể trao đổi thông tin qua attention và được dự đoán đồng thời. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* là cross-entropy trên mã VQ của từng mức.

### Sinh ảnh

Bắt đầu từ phân phối của mức đầu, rồi cập nhật biểu diễn tích lũy sau mỗi mức:

```
generate z_1 = sample from p(z_1)                    # 1 token
generate z_2 = sample from p(z_2 | z_1)              # 4 tokens in parallel
generate z_3 = sample from p(z_3 | z_1, z_2)         # 16 tokens in parallel
...
decode: f = sum of embed-and-upsample scales 1..K
image = VAE_decoder(f)
```

Với $K=10$ mức, cần 10 lượt Transformer. Mỗi lượt dự đoán toàn bộ lưới hiện tại. Với ảnh 256×256, bài gốc so khoảng 10 lượt với 28–50 lượt ở những cấu hình DiT tham chiếu. Số lượt chỉ là một phần của chi phí thực.

### Lợi ích của dự đoán theo mức

1. **Thứ tự từ thô đến tinh phù hợp ảnh.** Cấu trúc tần số thấp tạo bối cảnh để dự đoán texture và biên độ phân giải cao.
2. **Sinh song song trong mức.** Một lượt tạo cả lưới. Với chuỗi mức tăng gần cấp số nhân, số lượt tuần tự tăng theo số mức thay vì số token của lưới cuối.
3. **Giảm thiên lệch quét theo hàng.** Mức $k$ thấy toàn bộ các mức thô hơn, nên cấu trúc nền không phụ thuộc thứ tự trái–phải hay trên–dưới.

### Quy luật mở rộng

Tian và cộng sự quan sát quan hệ theo luật lũy thừa trên các thước đo của VAR ở ImageNet, tương tự xu hướng đã thấy ở mô hình ngôn ngữ. FID cải thiện khi tăng tham số hoặc compute trong các thí nghiệm được báo cáo. Mức cải thiện khi nhân đôi ngân sách phụ thuộc số mũ của đường khớp và cấu hình thực nghiệm.

### Liên hệ với diffusion

Hai cách chia bài toán sinh ảnh thành một chuỗi bước có điều kiện:

- **Diffusion:** Xây quá trình thêm nhiễu rồi học khử nhiễu theo từng bước.
- **VAR:** Xây tháp biểu diễn độ phân giải rồi học dự đoán mức tiếp theo.

VAR có thể suy luận nhanh nhờ ít lượt tuần tự và sinh song song trong mỗi mức. Bài báo so sánh thuận lợi với DiT trên ImageNet có điều kiện lớp. Các hướng như VARclip và HART mở rộng sang điều kiện văn bản.

![Ba mức minh họa có 4 + 16 + 64 = 84 token. Mỗi mức dự đoán đồng thời các vị trí của nó.](assets/gx-var-next-scale.png)

*Ba mức minh họa có 4 + 16 + 64 = 84 token. Mỗi mức dự đoán đồng thời các vị trí của nó.*

## Tự xây dựng

Trong `code/main.py`:

1. Xây tokenizer VQ đa mức nhỏ trên dữ liệu ảnh tổng hợp là các vòng Gaussian 2D.
2. Huấn luyện Transformer kiểu VAR dự đoán token của mức tiếp theo.
3. Lấy mẫu bốn lần gọi Transformer cho bốn mức rồi giải mã.
4. Kiểm tra huấn luyện theo thứ tự mức vẫn cho phép dự đoán song song trong từng mức.

Quan sát trực tiếp mặt nạ attention theo mức và quá trình dự đoán cả lưới.

## Sản phẩm đầu ra

Lưu `outputs/skill-var-tokenizer-designer.md`. Skill thiết kế tokenizer đa mức, gồm số mức, tỷ lệ kích thước, cỡ codebook, cách dùng chung phần dư và kiến trúc decoder.

```markdown
---
name: var-tokenizer-designer
description: Thiết kế tokenizer VQ phần dư đa mức cho mô hình sinh ảnh tự hồi quy theo mức.
version: 1.0.0
phase: 8
lesson: 19
tags: [var, next-scale-prediction, vq-vae, residual-vq, image-generation, tokenizer]
---

Với độ phân giải đích, số kênh, ảnh màu hay xám, cỡ dữ liệu, ngân sách tính toán của Transformer và FID mong muốn, hãy trả về:
1. Lịch mức. Liệt kê K kích thước từ 1×1 lên (H/p)×(W/p). Mẫu gợi ý 10 mức cho ảnh 256×256 và 14 cho 512×512. Giải thích qua tổng diện tích lưới và ngân sách song song mỗi lượt.
2. Codebook. Dùng chung V mục cho mọi mức, thường 4.096, 8.192 hoặc 16.384. Chọn theo dữ liệu và năng lực decoder. Kiểm tra tỷ lệ sử dụng trên batch hiệu chuẩn trên 50%, hoặc giảm V.
3. Chia sẻ phần dư. Xác nhận cộng embedding đã phóng của các mức 1..K để tái tạo latent. Nêu patch p và backbone VAE, việc dùng discriminator kiểu VQGAN và trọng số perceptual loss.
4. Decoder. Chọn VQGAN, decoder theo bài VAR hoặc kiểu MAGVIT nhẹ hơn. Giải thích theo mục tiêu FID và VRAM.
5. Embedding vị trí. Dùng bộ (chỉ số mức, hàng, cột), embedding học được theo mức và sin-cos 2D trong mức. Giữ thông tin mức để Transformer biết điều kiện.
Dùng tokenizer phần dư để tái tạo theo đúng dạng cộng dồn. Nếu tách codebook, hiệu chuẩn V theo từng lưới nhỏ và theo dõi collapse. Giữ tổng diện tích lưới trong chiều dài chuỗi tối đa sau khi chừa chỗ dành cho điều kiện văn bản.
Ví dụ đầu vào: “ImageNet điều kiện lớp, 256×256, 1,2 triệu mẫu, ngân sách Transformer 1,5 tỷ tham số, FID dưới 5,0.”
Ví dụ đầu ra:
- Lịch K=10, kích thước cạnh 1, 2, 3, 4, 5, 6, 8, 10, 13, 16. Tổng theo danh sách này là 680 token.
- Codebook chung V=4.096. Kỳ vọng dùng 70–80% mục trên ImageNet ở 256.
- Phần dư dùng chung, p=16, backbone VQGAN với perceptual và adversarial loss. Cộng các phần để tái tạo f.
- Decoder VQGAN có 4 khối upsample, không thêm refiner.
- Embedding vị trí (mức, hàng, cột) với embedding mức đã học và sin-cos 2D.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/19-visual-autoregressive-var/outputs/skill-var-tokenizer-designer.md)

## Bài tập

1. **Thử bỏ bớt mức.** Huấn luyện VAR với 4, 6, 8 và 10 mức. Đo chất lượng tái tạo so với số lượt tự hồi quy. Nhiều mức xử lý phần dư tinh hơn và tốn thêm lượt.
2. **Kích thước codebook.** Huấn luyện tokenizer với 512, 4.096 và 16.384 mục. Codebook lớn có thể tăng chất lượng tái tạo nhưng làm dự đoán khó hơn. Tìm điểm lợi ích bắt đầu giảm.
3. **Kiểm tra song song trong một mức.** Đo mẫu attention của VAR đã huấn luyện. Kiểm tra khối mức $k$ nhìn các mức trước và các vị trí đầu vào hợp lệ trong mức hiện tại, chặn các mức sau và không nhận token nhãn của chính mức đang dự đoán. So kết quả với mặt nạ thật. Cách phát biểu ở bài tập tiếng Anh có thể bị đọc thành cấm cả attention cùng mức, trong khi định nghĩa của bài dùng attention đầy đủ trong khối.
4. **Quy mô VAR so với DiT.** Trên cùng tác vụ ImageNet có điều kiện lớp, huấn luyện hai mô hình với ngân sách tham số khớp nhau, ví dụ 33M, 130M và 458M. Vẽ FID theo compute và kiểm tra có tái lập ưu thế báo cáo của VAR ở quy mô nhỏ hay không.
5. **Điều kiện văn bản.** Cho VAR nhận thêm embedding CLIP đã pooling qua adaLN, theo hướng VAR có điều kiện chữ như HART. Đo FID trên tập sinh theo văn bản và kiểm tra độ bám prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| VAR | Visual Autoregressive | Sinh ảnh bằng dự đoán mức tiếp theo trên tháp lưới token VQ. |
| Next-scale prediction | Từ thô đến tinh | Dự đoán lưới mới dựa vào mọi mức trước. |
| Multi-scale VQ tokenizer | Bộ lượng tử hóa phần dư đa mức | Tạo $K$ lưới; decoder dùng tổng biểu diễn đã phóng. |
| Mức $k $ | Tầng $ k $ của tháp | Một mức từ 1×1 đến $(H/p)\times(W/p)$. |
| Parallel-within-scale | Một lượt mỗi mức | Dự đoán các vị trí cùng mức đồng thời. |
| Causal-across-scales | Attention nhân quả theo mức | Khối $k $ thấy các mức tới $ k $, chặn từ $ k+1$ trở đi. |
| Residual VQ | Token hóa cộng dồn | Mức mới mã hóa phần dư mà các mức trước bỏ lại. |
| VAR scaling law | Quy luật mở rộng kiểu GPT cho ảnh | Hiệu năng biến thiên theo compute trong các thực nghiệm VAR. |
| HART | Transformer tự hồi quy lai | Mô hình có điều kiện chữ, kết hợp biểu diễn rời rạc đa mức với chi tiết liên tục. |
| Scale position embedding | Tọa độ gồm mức, hàng, cột | Mã hóa độ phân giải lẫn vị trí không gian. |

## Đọc thêm

- [Tian et al., 2024 — "Visual Autoregressive Modeling: Scalable Image Generation via Next-Scale Prediction"](https://arxiv.org/abs/2404.02905) · Bài báo VAR.  
- [Peebles and Xie, 2022 — "Scalable Diffusion Models with Transformers"](https://arxiv.org/abs/2212.09748) · DiT làm baseline so sánh.  
- [Esser et al., 2021 — "Taming Transformers for High-Resolution Image Synthesis"](https://arxiv.org/abs/2012.09841) · VQGAN, họ tokenizer mà VAR mở rộng.  
- [van den Oord et al., 2017 — "Neural Discrete Representation Learning"](https://arxiv.org/abs/1711.00937) · VQ-VAE, nền tảng token hóa ảnh rời rạc.  
- [Tang et al., 2024 — "HART: Efficient Visual Generation with Hybrid Autoregressive Transformer"](https://arxiv.org/abs/2410.10812) · Mô hình tự hồi quy lai có điều kiện văn bản.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/evaluation-fid-clip-score) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai)
