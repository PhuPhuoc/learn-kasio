---
schema: 1
id: flamingo-gated-cross-attention
legacyId: phase-12-multimodal-ai/04-flamingo-gated-cross-attention
title: "Flamingo: cross-attention có cổng cho VLM few-shot"
order: 4
numLabel: "04"
durationMin: 120
type: Tìm hiểu
language: Python thuần, demo Perceiver resampler và attention có cổng
prereq: Bài 03
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/04-flamingo-gated-cross-attention/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/flamingo-gated-cross-attention/code/main.py)

> Flamingo (DeepMind, 2022) đưa ảnh, video và chữ vào cùng prompt xen kẽ. Sau vài cặp ảnh–caption mẫu, mô hình viết caption cho ảnh mới mà không cập nhật trọng số. Nó đặt cross-attention giữa các lớp LLM đóng băng và khởi tạo cổng tanh bằng 0 để giữ hành vi chữ ban đầu.


## Mục tiêu học tập

- Giải thích cổng $\tanh(0)=0$ giữ nguyên khả năng chữ lúc khởi tạo.
- Theo dõi resampler biến $N $ patch thành $ K$ latent cố định.
- Xây mask tôn trọng thứ tự ảnh và chữ xen kẽ.
- Tạo prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* vài cặp ảnh–caption, sau đó thêm ảnh cần dự đoán.

## Bài toán

BLIP-2 đưa 32 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ảnh vào đầu LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Với chuỗi “ảnh A, caption A, ảnh B, caption B, ảnh C, hãy viết caption”, cần kiểm soát vị trí chữ nhìn ảnh nào. Flamingo giữ luồng self-attention chữ nhân quả rồi chèn một nhánh cross-attention đọc đặc trưng ảnh ở mỗi vài block. Ban đầu nhánh bằng 0, sau khi học cổng mới mở. Để mỗi ảnh có cùng chiều dài dù số patch đầu vào đổi, dùng Perceiver resampler. Tổng latent tăng theo số ảnh, còn một token chữ chỉ đọc số latent cố định của ảnh gần nhất.

## Khái niệm

### LLM đóng băng

Flamingo dùng Chinchilla 70B ở biến thể lớn. Self-attention và FFN chữ giữ nguyên trọng số. Những thành phần hình ảnh mới học để bổ sung ngữ cảnh.

### Perceiver resampler

ViT/encoder ảnh tạo $N $ patch hoặc đặc trưng. Resampler có $ K $ latent học được, thường $ K=64$. Latent làm Q để lấy thông tin từ patch rồi được cập nhật bằng attention và FFN. Mô tả hai bước của bài làm rõ nguyên lý. Khi đối chiếu công thức Flamingo gốc, lưu ý K/V trong resampler có thể ghép latent hiện tại với đặc trưng ảnh.

Sau sáu block, đầu ra có 64 latent 1.024 chiều dù ví dụ đầu vào có 196 hay 900 patch. Với video, đặc trưng khung có vị trí thời gian để encoder biết $t $. Bài thực hành minh họa chi phí $ 64T$ nếu nén riêng từng khung. Flamingo gốc dùng resampler trên đặc trưng không gian–thời gian của mỗi mục media và trả số latent cố định cho mục đó.

### Cross-attention có cổng

Cứ $M $ lớp chữ đóng băng, thêm block mới. Ví dụ trong bài dùng $ M=4$.

```
x_after_llm_block = llm_block(x_before)
cross = cross_attn(x_after, resampler_output)
gated = tanh(alpha) * cross + x_after
x_before_next_block = gated
```

`alpha` học được và bắt đầu bằng 0. $\tanh(0)=0$ nên đầu ra giữ đúng đường residual chữ. Khi alpha rời 0, nhánh ảnh đóng góp dần. Ngay cả khi cổng mở rộng, nhánh ảnh cộng vào biểu diễn thay vì ghi đè.

```mermaid
flowchart TD
    N0["Ảnh"]
    N1["Resampler"]
    N2["Token chữ"]
    N3["Block LLM đóng băng"]
    N4["Cross-attention"]
    N5["Nhân tanh của alpha"]
    N6["Cộng đường residual"]
    N7["Block LLM tiếp theo"]
    N0 --> N1
    N2 --> N3
    N1 --> N4
    N3 --> N4
    N4 --> N5
    N3 --> N6
    N5 --> N6
    N6 --> N7
```

### Mask cross-attention khi ảnh và chữ xen kẽ

Với “ảnh A, caption A, ảnh B, caption B, ảnh C, ?”, token chữ tại vị trí $t $ chỉ đọc latent của ảnh gần nhất đứng trước nó, tức $ i_t$. Mask các ảnh khác và ảnh tương lai. Có thể thiết kế cho đọc mọi ảnh đã thấy, nhưng lựa chọn ảnh gần nhất giúp giữ phạm vi đọc cố định. Self-attention chữ có thể chuyển tiếp thông tin từ các đoạn đã đọc ảnh trước.

### Học few-shot trong ngữ cảnh

```
<image1> A photo of a cat. <image2> A photo of a dog. <image3> A photo of a
```

Ví dụ đưa mèo rồi chó và yêu cầu hoàn tất mô tả ảnh thứ ba, có thể là chim. LLM tận dụng mẫu trong prompt và đặc trưng ảnh. Không cần bước cập nhật gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.

### Dữ liệu huấn luyện

1. M3W có khoảng 43 triệu trang web với ảnh/chữ xen kẽ theo thứ tự đọc.
2. ALIGN khoảng 1,8 tỷ cặp, LTIP khoảng 312 triệu, tổng khoảng 2,1 tỷ cặp ảnh–chữ.
3. VTP có khoảng 27 triệu clip ngắn kèm chữ.

OBELICS (2023) là kho xen kẽ mở dùng trong họ Idefics và các hệ thống tương tự.

### OpenFlamingo và Otter

OpenFlamingo (2023) tái hiện Perceiver cùng gated cross-attention trên LLaMA hoặc MPT đóng băng, có checkpoint 3B, 4B và 9B. Model nền và dữ liệu nhỏ hơn ảnh hưởng chất lượng. Otter tinh chỉnh chỉ dẫn từ MIMIC-IT để cải thiện bám tác vụ.

### Các hướng phát triển

Họ Idefics thay đổi cơ chế ghép hình qua các phiên bản. Bài gốc đặt chúng trong dòng kế thừa Flamingo, tiếp đến các biến thể đơn giản hóa hoặc pooling. Kiểm tra kiến trúc từng checkpoint khi dùng. Chameleon (bài 11) đại diện early fusion bằng chuỗi token chung. Gemini hỗ trợ ảnh/chữ xen kẽ ở giao diện, còn cơ chế bên trong thuộc nhà cung cấp.

### So với BLIP-2

| Tiêu chí | BLIP-2 | Flamingo |
|---|---|---|
| Cầu nối | Q-Former một lần ở đầu vào | Cross-attention có cổng sau mỗi nhóm lớp |
| Token ảnh | 32/ảnh | 64 latent cho mỗi media được đọc |
| LLM | Đóng băng | Đóng băng |
| Few-shot xen kẽ | Hạn chế trong thiết kế ban đầu | Mục tiêu chính |
| Dữ liệu | Mốc khoảng 130M ảnh trong bài | ~2,1B cặp, 27M clip, 43M trang |
| Tham số học | 188M | Cỡ 10B ở biến thể lớn |
| Compute minh họa | Vài ngày trên tám A100 | Nhiều tuần trên cụm TPUv4 lớn |

BLIP-2 hợp VQA ảnh đơn với ngân sách gọn. Kiểu Flamingo hợp khi cần ảnh xen kẽ, nhiều ảnh và few-shot.

![Tanh quyết định độ lớn nhánh thị giác](assets/04-cross-attention-fusion.png)

*Tanh quyết định độ lớn nhánh thị giác*

## Đưa vào sử dụng

`code/main.py` mô phỏng 36 patch, 8 latent, sau đó cho cổng `alpha=0` để kiểm đầu ra bằng đầu vào và `alpha=2.0` để thêm đặc trưng ảnh. Cuối cùng dựng mask 2D cho trình tự ảnh 1, chữ 1, ảnh 2, chữ 2.

## Đóng gói sản phẩm

`outputs/skill-gated-bridge-diagnostic.md` đọc cấu hình resampler, chu kỳ chèn attention và cổng. Nó chỉ ra thành phần thuộc dòng Flamingo, đường gradient nào đóng băng và cách kiểm chất lượng chữ khi độ mở cổng tăng quá nhanh.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/flamingo-gated-cross-attention/outputs/skill-gated-bridge-diagnostic.md)

## Bài tập

1. Với 9B LLM, 1,4B lớp có cổng và 64M resampler theo giả định của đề, tính phần tham số thị giác học được trên tổng.
2. Cài `y = tanh(alpha) * cross + x` trong PyTorch và kiểm `y == x` lúc `alpha=0`.
3. Đọc OpenFlamingo mục 3.2, arXiv:2308.01390, mô tả padding khi các prompt trong batch *(chú thích: nhóm mẫu xử lý cùng lúc)* có số ảnh khác nhau.
4. Đọc Flamingo mục 2.4. Vì sao token chữ đọc ảnh gần nhất thay vì mọi ảnh trước? Nêu lợi ích và giới hạn.
5. Lập prompt bốn ví dụ ảnh → màu vật chính. Dự đoán xu hướng độ chính xác khi tăng ví dụ từ 0 lên 8 rồi thử.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Perceiver resampler | Cross-attention với latent cố định | Rút số patch biến đổi về K token |
| Gated cross-attention | Cầu nối cổng tanh | Cộng residual, alpha khởi tạo 0 |
| Interleaved | Đầu vào xen kẽ | Ảnh, video và chữ theo thứ tự đọc |
| Frozen LLM | LLM đóng băng | Trọng số chữ giữ nguyên, các lớp mới học |
| Few-shot | Ví dụ ngay trong prompt | Cặp ảnh–đáp án hỗ trợ tổng quát hóa |
| OBELICS | Kho web xen kẽ mở | Kho khoảng 141M trang |
| Chinchilla | Model chữ nền | LLM DeepMind 70B dùng trong Flamingo lớn |
| Gate schedule | Lịch mở cổng | Tốc độ alpha thay đổi trong lúc học |
| Tần suất cross-attention | Mỗi M lớp | Khoảng cách chèn các block thị giác |
| OpenFlamingo | Tái hiện mở | Họ checkpoint 3–9B giữ cấu trúc cốt lõi |

## Đọc thêm

- [Alayrac et al. — Flamingo (arXiv:2204.14198)](https://arxiv.org/abs/2204.14198) — Flamingo gốc.
- [Awadalla et al. — OpenFlamingo (arXiv:2308.01390)](https://arxiv.org/abs/2308.01390) — tái hiện mở và cách xử lý batch.
- [Laurençon et al. — OBELICS (arXiv:2306.16527)](https://arxiv.org/abs/2306.16527) — kho web xen kẽ.
- [Jaegle et al. — Perceiver IO (arXiv:2107.14795)](https://arxiv.org/abs/2107.14795) — Perceiver tổng quát.
- [Li et al. — Otter (arXiv:2305.03726)](https://arxiv.org/abs/2305.03726) — biến thể tinh chỉnh chỉ dẫn.
- [Laurençon et al. — Idefics2 (arXiv:2405.02246)](https://arxiv.org/abs/2405.02246) — hướng thiết kế Idefics2.

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/blip2-qformer-bridge) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/llava-visual-instruction-tuning)
