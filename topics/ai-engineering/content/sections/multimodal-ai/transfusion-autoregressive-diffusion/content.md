---
schema: 1
id: transfusion-autoregressive-diffusion
legacyId: phase-12-multimodal-ai/13-transfusion-autoregressive-diffusion
title: "Transfusion: văn bản tự hồi quy và ảnh diffusion trong cùng transformer"
order: 13
numLabel: "13"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, hai loss trên dữ liệu mô phỏng kiểu MNIST
prereq: Bài 11, Phase 08
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/transfusion-autoregressive-diffusion/code/main.py)

> Chameleon và Emu3 rời rạc hóa ảnh trước khi sinh. Transfusion (Zhou và cộng sự, 8/2024) giữ biểu diễn ảnh liên tục, dùng NTP cho chữ và diffusion cho ảnh. Hai loss cập nhật cùng backbone. MMDiT của Stable Diffusion 3 có họ hàng ở attention chung giữa hình và chữ, với mục tiêu riêng của model sinh ảnh.


## Mục tiêu học tập

- Nối cross-entropy dự đoán chữ và MSE khử nhiễu ảnh vào cùng backbone.
- Giải thích attention nhân quả theo chuỗi và hai chiều bên trong khối ảnh.
- So biểu diễn liên tục và token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* VQ về compute, chất lượng và độ phức tạp.
- Mô tả trọng số riêng từng modality và attention chung của MMDiT.

## Bài toán

Pixel hoặc latent VAE liên tục giữ chi tiết. ID lượng tử đi thẳng vào từ vựng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* nhưng có mất mát tại codebook. Chameleon/Emu3 có một loss và trần fidelity của tokenizer *(chú thích: công cụ chia văn bản thành token)*. Diffusion ảnh có chất lượng tốt nhưng thường chạy như một pipeline riêng với scheduler và encoder chữ. Transfusion đặt hai mục tiêu cạnh nhau để huấn luyện chung trong một bước gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.

## Khái niệm

### Kiến trúc hai loss

Chuỗi gồm token BPE, các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* patch ảnh liên tục và mốc `<image>`, `</image>`. Bài mô phỏng patch như khối pixel 16 × 16 rồi chiếu; Transfusion gốc dùng các latent ảnh liên tục được chia patch. Cùng một forward cho backbone:

- Ở vị trí chữ, head từ vựng và cross-entropy NTP.
- Ở vị trí ảnh, head dự đoán tín hiệu khử nhiễu và loss hồi quy.

Hai nhánh đều truyền gradient qua thân transformer dùng chung.

### Mask: chữ nhân quả, khối ảnh hai chiều

Token chữ không đọc tương lai khi teacher forcing. Các patch của cùng ảnh có thể đọc lẫn nhau vì được khử nhiễu đồng thời. Ví dụ giả mã nguồn:

```
M[i, j] = 1 if:
  (i is text and j is text and j <= i)   # causal for text
  OR (i is image and j is image and same_image_block(i, j))   # bidirectional within image
  OR (i is text and j is image and j < i)   # text attends to images that closed before it
  OR (i is image and j is text and j < i_image_start)   # image attends to preceding text
```

Mask thực tế có thể bắt đầu từ causal trên toàn chuỗi và mở toàn khối từng ảnh. Quy tắc đọc của ví dụ tập trung vào một ảnh. Với nhiều ảnh, cần quy định rõ đâu là các khối trước được phép làm điều kiện.

```mermaid
flowchart TD
    N0["Token chữ"]
    N1["Patch ảnh liên tục có nhiễu"]
    N2["Transformer chung"]
    N3["Logit từ vựng"]
    N4["Dự đoán khử nhiễu"]
    N5["Cross-entropy"]
    N6["MSE"]
    N0 --> N2
    N1 --> N2
    N2 --> N3
    N2 --> N4
    N3 --> N5
    N4 --> N6
```

### Loss diffusion trong transformer

Bài minh họa flow matching để thấy cách cộng loss với NTP. Báo cáo Transfusion gốc mô tả mục tiêu diffusion trên ảnh liên tục. Ví dụ flow của bài:

1. Lấy patch sạch $x_0 $ và thời điểm ngẫu nhiên $ t$.
2. Lấy nhiễu $\epsilon $, trộn $ x_t=(1-t)x_0+t\epsilon$.
3. Dự đoán trường vận tốc $v_\theta(x_t,t)$ và dùng $\operatorname{MSE}(v_\theta,\epsilon-x_0)$.
4. Lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* cùng loss chữ.

Với quy ước này, mô hình học hướng tăng nhiễu từ dữ liệu đến nhiễu. Lấy mẫu tích phân theo hướng ngược. Khi sinh chữ, lấy mỗi token một bước. Khi gặp mốc ảnh, khử nhiễu song song toàn nhóm patch trong nhiều vòng, ví dụ 10–30.

### MMDiT của Stable Diffusion 3

Esser và cộng sự (3/2024) dùng các bộ Q, K, V, MLP riêng cho chữ và ảnh ở từng block. Tích attention chạy chung qua hai nhóm. SD3 dùng rectified flow và biến thể cỡ 2B/8B theo bài. Transfusion thử tới 7B. MMDiT lấy chữ làm điều kiện sinh ảnh, còn Transfusion còn học sinh chữ tự hồi quy.

### So với kiểu Chameleon

Bản gốc nêu FID của Transfusion 7B tốt hơn khoảng 3–5 điểm so baseline rời rạc cùng cỡ. Không cần học codebook VQ rời rạc, còn biểu diễn latent và các lớp chiếu vẫn là phần pipeline. Khử nhiễu patch song song tránh phát một ID ảnh mỗi forward. Đổi lại phải cân loss và lịch học, vì một nhánh có thể chi phối gradient.

### Các hướng phát triển

Janus-Pro tách encoder hiểu và sinh (bài 15). Show-o thay khử nhiễu liên tục bằng dự đoán mã rời rạc bị che (bài 14). Thiết kế đóng của model thương mại có thể không công bố, nên các liên hệ về kiến trúc cần giữ ở mức giả thuyết.

![Attention nhân quả có vùng ảnh hai chiều](assets/13-cfg-guidance-scale.png)

*Attention nhân quả có vùng ảnh hai chiều*

## Đưa vào sử dụng

`code/main.py` dùng chuỗi số làm caption cho chữ số và lưới byte 4 × 4 làm ảnh, thay transformer thật bằng phép chiếu tuyến tính nhỏ. Vòng học minh họa NTP và MSE theo lượt, sau đó in mask của chuỗi chữ–ảnh–chữ. Demo chưa chạy vòng sinh ảnh. Khi suy luận thật, forward sinh chữ nối tiếp, còn các patch ảnh được khử nhiễu cùng lúc theo số bước đã chọn.

## Đóng gói sản phẩm

`outputs/skill-two-loss-trainer-designer.md` nhận tác vụ chữ cộng ảnh, audio hay video, trả lịch và trọng số loss, mask, lớp dùng chung hoặc riêng và lỗi cần kiểm nghiệm.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/transfusion-autoregressive-diffusion/outputs/skill-two-loss-trainer-designer.md)

## Bài tập

1. Với dữ liệu 70% token chữ, 30% patch và loss ảnh lớn gấp 10 lần, chọn trọng số cân bằng. Nêu rõ mỗi loss được chuẩn hóa theo số vị trí hay toàn batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.
2. Lập mask 0/1 cho `[T, T, <image>, P, P, P, P, </image>, T]`. Nêu cách xử lý token mốc.
3. Ước lượng overhead nếu mỗi modality có QKV riêng như MMDiT so với trọng số chung. Với 7B, đánh giá có đáng theo tác vụ.
4. Nếu sinh 50 token chữ rồi khử nhiễu 256 patch qua 20 bước, tính số lần forward với giả định rõ cách đếm mốc ảnh và CFG.
5. Đọc SD3 mục 3. Mô tả rectified flow và lý do có thể dùng ít bước lấy mẫu hơn DDPM trong thiết lập phù hợp.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Two-loss training | NTP và diffusion | Cross-entropy chữ cùng hồi quy khử nhiễu ảnh |
| Flow matching | Khớp trường vận tốc | Học trường liên hệ giữa phân bố nhiễu và dữ liệu |
| MMDiT | Transformer diffusion đa phương thức | Attention chung, trọng số riêng theo modality |
| Block-triangular mask | Nhân quả và khối hai chiều | Chữ đọc prefix, patch đọc cả ảnh đang xử lý |
| Biểu diễn ảnh liên tục | Không dùng ID VQ | Patch latent thực-valued |
| Velocity prediction | Dự đoán vận tốc | Dự đoán hướng dịch giữa sạch và nhiễu |

## Đọc thêm

- [Zhou et al. — Transfusion (arXiv:2408.11039)](https://arxiv.org/abs/2408.11039)
- [Esser et al. — Stable Diffusion 3 / MMDiT (arXiv:2403.03206)](https://arxiv.org/abs/2403.03206)
- [Peebles & Xie — DiT (arXiv:2212.09748)](https://arxiv.org/abs/2212.09748)
- [Zhao et al. — MonoFormer (arXiv:2409.16280)](https://arxiv.org/abs/2409.16280)
- [Xie et al. — Show-o (arXiv:2408.12528)](https://arxiv.org/abs/2408.12528)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/emu3-next-token-for-generation) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/show-o-discrete-diffusion-unified)
