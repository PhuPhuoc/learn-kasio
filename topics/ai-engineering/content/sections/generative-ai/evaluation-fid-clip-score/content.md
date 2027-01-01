---
schema: 1
id: evaluation-fid-clip-score
legacyId: phase-08-generative-ai/14-evaluation-fid-clip-score
title: Đánh giá mô hình sinh bằng FID, CLIP score và lựa chọn của người dùng
order: 14
numLabel: "14"
durationMin: 45
type: Thực hành xây dựng
language: Python
prereq: Phase 08 · Bài 01 (Phân loại mô hình), Phase 02 · Bài 04 (Chỉ số đánh giá)
summary: Bảng xếp hạng mô hình sinh thường dùng FID, CLIP score và tỷ lệ thắng
  khi người dùng so sánh trực tiếp. Mỗi chỉ số đều có điểm yếu. Hiểu các điểm
  yếu đó giúp phân biệt cải thiện chất lượng với cải thiện điểm số.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md
---

## Bài toán

Mô hình sinh được đánh giá theo chất lượng mẫu và độ bám điều kiện. Khi sinh 10.000 ảnh, cần đo bằng cách có thể so sánh giữa các mô hình và lặp lại qua nhiều độ phân giải. Ba hướng phổ biến:

- **FID (Fréchet Inception Distance).** Đo khoảng cách giữa phân phối ảnh thật và ảnh sinh trong không gian đặc trưng Inception. Thấp hơn thường tốt hơn.
- **CLIP score.** Dùng cosine similarity giữa embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* ảnh sinh và embedding prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Cao hơn cho thấy chúng gần nhau trong không gian CLIP.
- **Ưa thích của con người.** So sánh hai mô hình trên cùng prompt, lấy lựa chọn của người chấm hoặc mô hình chấm và tổng hợp thành điểm, ví dụ Elo.

Các tên thường gặp khác gồm IS, KID, CMMD, ImageReward, PickScore, HPSv2 và tập đánh giá MJHQ-30k.

## Khái niệm

```mermaid
flowchart TD
    A["Ảnh sinh"] --> F["FID trên tập ảnh"]
    B["Ảnh thật để riêng"] --> F
    A --> C["CLIP score theo cặp"]
    T["Prompt tương ứng"] --> C
    A --> P["So cặp ẩn tên"]
    G["Ảnh từ mô hình đối chứng"] --> P
    F --> R["Báo cáo đánh giá"]
    C --> R
    P --> R
```

### FID đo khoảng cách phân phối đặc trưng

Heusel và cộng sự (2017) đưa ra quy trình:

1. Trích đặc trưng Inception-v3 2.048 chiều từ $N $ ảnh thật và $ N$ ảnh sinh.
2. Khớp Gaussian cho mỗi tập qua trung bình $\mu_r,\mu_g $ và hiệp phương sai $\Sigma_r,\Sigma_g$.
3. Tính $\text{FID}=\lVert\mu_r-\mu_g\rVert^2+\operatorname{Tr}(\Sigma_r+\Sigma_g-2(\Sigma_r\Sigma_g)^{1/2})$. Có thể tính căn ma trận *(chú thích: bảng số xếp theo hàng và cột)* bằng dạng đối xứng $\Sigma_r^{1/2}\Sigma_g\Sigma_r^{1/2}$ dưới dấu trace.

FID thấp nghĩa là hai phân phối Gaussian xấp xỉ gần nhau hơn trong không gian đặc trưng. Các điểm yếu:

- **Thiên lệch với cỡ mẫu nhỏ.** Trung bình và hiệp phương sai ước lượng dao động. FID có thể lệch có hệ thống, thường tăng ở cỡ mẫu hữu hạn. Dùng cùng cỡ mẫu, chẳng hạn ít nhất 10.000 theo giao thức bài gốc, và cùng bộ trích đặc trưng.
- **Phụ thuộc Inception.** Inception-v3 học trên ImageNet. Với artwork, khuôn mặt chuyên biệt hoặc ảnh nhiều chữ, cân nhắc bộ đặc trưng phù hợp miền.
- **Tối ưu quá mức theo bộ chấm.** Mô hình có thể cải thiện FID mà người dùng khó thấy chất lượng tốt hơn. So thêm CMMD hoặc đánh giá trực quan.

### CLIP score đo độ bám prompt

Với CLIP của Radford và cộng sự (2021), tính cosine similarity cho từng cặp ảnh sinh và prompt:

```
clip_score = cos_sim( CLIP_image(x_gen), CLIP_text(prompt) )
```

Lấy trung bình, chẳng hạn trên 30.000 ảnh, để so sánh mô hình khi giao thức giữ cố định.

- **Hạn chế về kết hợp khái niệm.** CLIP có thể xử lý kém mô tả “khối lập phương đỏ nằm trên quả cầu xanh”, nhất là khi cần hiểu quan hệ không gian hoặc đếm.
- **Ảnh hưởng của độ dài prompt.** Prompt ngắn và dài có phân bố điểm khác nhau. Dùng tập prompt giống nhau giữa các mô hình.
- **Tối ưu theo từ khóa.** Các cụm “chất lượng cao”, “4K” hoặc “kiệt tác” có thể làm điểm đổi dù liên kết nội dung ảnh–chữ ít thay đổi.

CMMD (Jayasumana và cộng sự, 2024) dùng đặc trưng ảnh từ CLIP và maximum mean discrepancy để so sánh **phân phối ảnh**. Dùng thêm CLIP score theo cặp nếu cần đo độ bám từng prompt.

### Mức ưa thích của con người

Sinh ảnh bằng A và B trên cùng bộ prompt. Trình bày thành cặp cho người chấm, hoặc mô hình chấm mạnh. Tổng hợp bằng Elo hoặc Bradley–Terry. Các nguồn chuẩn và mô hình chấm:

- **PartiPrompts.** 1.600 prompt đa dạng trong 12 nhóm.
- **HPSv2.** Khoảng 107.000 nhãn, có thể dùng làm mô hình chấm tự động.
- **ImageReward.** Khoảng 137.000 cặp prompt–ảnh có đánh giá ưu tiên, phát hành theo MIT.
- **PickScore.** Dựa trên dữ liệu chọn ảnh Pick-a-Pic.
- **Đấu trường ảnh.** Ví dụ [Image Arena](https://imagearena.ai/).

Sai lệch có thể do nhóm người chấm, do lựa prompt thiên về một họ mô hình, hoặc do mô hình chấm thích ảnh bắt mắt dù sai yêu cầu. Dùng cả người dùng phổ thông và chuyên gia phù hợp, công khai phân phối prompt và so kết quả mô hình chấm với người thật.

## Phối hợp các phép đo

1. Đo FID từ 10.000–30.000 ảnh sinh so với ảnh thật giữ riêng.
2. Đo CLIP score trên từng ảnh cùng prompt. Dùng CMMD để kiểm chứng khoảng cách phân phối ảnh.
3. Đo tỷ lệ thắng với phiên bản trước trên các cặp ẩn danh.
4. Chọn ngẫu nhiên 50 đầu ra để rà lỗi như tay, chữ hoặc số lượng vật thể.

![Trường hợp 1D: FID = bình phương chênh lệch trung bình cộng bình phương chênh lệch độ lệch chuẩn.](assets/gx-fid-distributions.png)

*Trường hợp 1D: FID = bình phương chênh lệch trung bình cộng bình phương chênh lệch độ lệch chuẩn.*

## Tự xây dựng

`code/main.py` dùng vectơ tổng hợp 4 chiều thay đặc trưng Inception. Bài so sánh FID ước lượng ở hai cỡ mẫu, mô phỏng CLIP score bằng cosine similarity và tổng hợp chuỗi lựa chọn bằng Elo.

### Bước 1. Tính FID

```python
def fid(real_features, gen_features):
    mu_r, cov_r = mean_and_cov(real_features)
    mu_g, cov_g = mean_and_cov(gen_features)
    mean_diff = sum((a - b) ** 2 for a, b in zip(mu_r, mu_g))
    trace_term = trace(cov_r) + trace(cov_g) - 2 * sqrt_cov_product(cov_r, cov_g)
    return mean_diff + trace_term
```

### Bước 2. Cosine similarity kiểu CLIP

```python
def clip_like(image_feat, text_feat):
    dot = sum(a * b for a, b in zip(image_feat, text_feat))
    norm = math.sqrt(dot_self(image_feat) * dot_self(text_feat))
    return dot / max(norm, 1e-8)
```

### Bước 3. Tổng hợp Elo

```python
def elo_update(r_a, r_b, winner, k=32):
    expected_a = 1 / (1 + 10 ** ((r_b - r_a) / 400))
    actual_a = 1.0 if winner == "a" else 0.0
    r_a_new = r_a + k * (actual_a - expected_a)
    r_b_new = r_b - k * (actual_a - expected_a)
    return r_a_new, r_b_new
```

## Những lỗi thường gặp

- **FID ở $N=1.000$.** Bài gốc khuyên dùng ít nhất 10.000 cho kết luận chính. Ở tập nhỏ, báo cáo cỡ mẫu và sai số.
- **So FID giữa độ phân giải hoặc tiền xử lý khác nhau.** Cách đổi kích thước sang 299×299 ảnh hưởng đặc trưng. Ghim toàn bộ pipeline.
- **Chỉ báo cáo một seed.** Chạy tối thiểu ba seed và báo cáo độ lệch chuẩn.
- **CLIP score tăng do prompt âm.** Kiểm tra bão hòa và mức bám từng yêu cầu của prompt.
- **Prompt Elo trùng dữ liệu huấn luyện.** Dùng prompt giữ riêng để hạn chế rò rỉ.
- **Thiên lệch nhóm chấm có trả phí.** Kết hợp rater trên nền tảng như Prolific và MTurk với chuyên gia thiết kế hoặc mỹ thuật.

## Ứng dụng

| Khía cạnh | Tối thiểu | Khuyến nghị |
|---|---|---|
| Chất lượng mẫu | FID 10.000 so với ảnh thật giữ riêng | Thêm CMMD trên 5.000 ảnh và FID theo danh mục |
| Bám prompt | CLIP score trên 30.000 cặp | Thêm HPSv2, ImageReward và câu hỏi kiểu VQA |
| Mức ưa thích | 200 cặp ẩn tên so với baseline | 2.000 lượt so cặp bởi người thật, mô hình chấm và đấu trường |
| Phân tích lỗi | 50 mẫu gắn cờ thủ công | 500 mẫu và bộ phân loại an toàn tự động |

## Sản phẩm đầu ra

Lưu `outputs/skill-eval-report.md`. Skill nhận checkpoint mới và baseline, rồi đưa ra kế hoạch đánh giá với cỡ mẫu, chỉ số, phép thử tìm lỗi và tiêu chí duyệt.

```markdown
---
name: eval-report
description: Lập kế hoạch đánh giá chất lượng mẫu, mức bám điều kiện, mức ưa thích và lỗi của mô hình sinh.
version: 1.0.0
phase: 8
lesson: 14
tags: [evaluation, fid, clip, elo]
---

Với checkpoint mới, baseline và phương thức ảnh, video, âm thanh hoặc 3D, hãy trả về:
1. Chất lượng mẫu. Đo FID, FD-DINO hoặc CMMD trên 10.000–30.000 mẫu so với dữ liệu thật giữ riêng, cùng độ phân giải. Báo trung bình và độ lệch chuẩn trên ba seed.
2. Mức bám điều kiện. Dùng CLIP score theo cặp ảnh–prompt, CMMD cho phân phối, thêm HPSv2, ImageReward và PickScore. Video có thể thêm V-Eval, âm thanh thêm CLAP và MOS.
3. Chọn theo cặp. Thử A/B ẩn danh trên 200–2.000 prompt với baseline, có người thật và mô hình chấm, bao phủ các nhóm PartiPrompts.
4. Tách theo nhóm. Đo riêng người, động vật, chữ, bố cục, phong cách. Đánh dấu hồi quy từng nhóm kể cả khi điểm chung tăng.
5. An toàn và lạm dụng. Rà nội dung nhạy cảm, deepfake, watermark và độ tương đồng bản quyền trên nhóm top-K.
6. Tiêu chí duyệt. Mốc của mẫu là FID không tăng quá 5%, hoặc thắng trên 55% theo người chấm, hoặc có ưu thế định tính được ghi lại. Kết luận dựa trên báo cáo nhiều phép đo.
Yêu cầu ít nhất 5.000 mẫu khi báo FID theo mẫu này. Giữ riêng prompt chưa xuất hiện trong huấn luyện. Đối chiếu mô hình chấm với người thật. Khi báo thay đổi 20%, nêu cả giá trị gốc và mức dao động qua nhiều seed.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/14-evaluation-fid-clip-score/outputs/skill-eval-report.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`. So sánh FID ở $N=100 $ và $ N=1.000$ trên cùng các phân phối tổng hợp. Báo cáo độ lớn sai lệch.
2. **Trung bình.** Cài CMMD từ đặc trưng tổng hợp kiểu CLIP, theo công thức Jayasumana và cộng sự (2024). So độ nhạy với chênh lệch chất lượng của FID.
3. **Khó.** Mô phỏng quy trình HPSv2. Lấy 1.000 cặp ảnh–prompt từ một phần Pick-a-Pic, tinh chỉnh bộ chấm nhỏ dựa trên CLIP theo nhãn ưa thích và đo độ đồng thuận trên tập riêng.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| FID | Fréchet Inception Distance | Khoảng cách dựa trên hai Gaussian trong không gian đặc trưng Inception. |
| CLIP score | Độ giống ảnh–chữ | Cosine similarity của embedding ảnh và chữ. |
| CMMD | CLIP-feature MMD | Đo khoảng cách phân phối ảnh, không giả định Gaussian. |
| IS | Inception score | $\exp(\mathbb E_x[\mathrm{KL}(p(y\mid x)\Vert p(y))])$. Ít dùng hơn với mô hình mới. |
| HPSv2, ImageReward, PickScore | Mô hình chấm thay thế | Học từ lựa chọn của người chấm. |
| Elo | Điểm xếp hạng kiểu cờ vua | Cập nhật điểm theo thắng thua giữa các cặp, liên hệ với xác suất thắng kiểu Bradley–Terry. |
| PartiPrompts | Tập prompt benchmark | 1.600 prompt do Google tuyển chọn từ nhiều nhóm. |
| FD-DINO | Fréchet distance trên DINOv2 | Dùng đặc trưng tự giám sát cho các miền ít giống ImageNet. |

## Ghi chú triển khai đánh giá như một tải suy luận

Đo FID trên 10.000 mẫu nghĩa là phải sinh 10.000 ảnh. Bài gốc ước tính khoảng 11 giờ với SDXL-base 50 bước ở 1024² trên một L4, chạy từng yêu cầu. Đánh giá ngoại tuyến ưu tiên thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)*:

- **Tăng batch *(chú thích: nhóm mẫu xử lý cùng lúc)* trong giới hạn bộ nhớ.** `pipe(...).images` với `num_images_per_prompt=8` có thể giảm thời gian tổng trên H100 80 GB. Bài gốc nêu mốc tăng 4–6 lần.
- **Cache đặc trưng ảnh thật.** Lưu đặc trưng Inception hoặc CLIP thành `.npz` để tái sử dụng khi checkpoint thay đổi. Đổi bộ trích hoặc tiền xử lý thì xây lại cache.
- **Chia lịch đánh giá.** Mẫu nhỏ 500 ảnh có thể làm kiểm tra hồi quy nhanh với giao thức cố định. Chạy quy trình đầy đủ 10.000 ảnh, HPSv2 và Elo theo lịch riêng.

## Đọc thêm

- [Heusel et al. (2017). GANs Trained by a Two Time-Scale Update Rule Converge to a Local Nash Equilibrium (FID)](https://arxiv.org/abs/1706.08500) · Bài báo giới thiệu FID.  
- [Jayasumana et al. (2024). Rethinking FID: Towards a Better Evaluation Metric for Image Generation (CMMD)](https://arxiv.org/abs/2401.09603) · CMMD.  
- [Radford et al. (2021). Learning Transferable Visual Models from Natural Language Supervision (CLIP)](https://arxiv.org/abs/2103.00020) · CLIP.  
- [Wu et al. (2023). HPSv2: A Comprehensive Human Preference Score](https://arxiv.org/abs/2306.09341) · HPSv2.  
- [Xu et al. (2023). ImageReward: Learning and Evaluating Human Preferences for Text-to-Image Generation](https://arxiv.org/abs/2304.05977) · ImageReward.  
- [Yu et al. (2023). Scaling Autoregressive Models for Content-Rich Text-to-Image Generation (Parti + PartiPrompts)](https://arxiv.org/abs/2206.10789) · PartiPrompts.  
- [Stein et al. (2023). Exposing flaws of generative model evaluation metrics](https://arxiv.org/abs/2306.04675) · Khảo sát lỗi của các phép đo.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/flow-matching-rectified-flows) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/visual-autoregressive-var)
