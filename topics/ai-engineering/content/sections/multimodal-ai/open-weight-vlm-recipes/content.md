---
schema: 1
id: open-weight-vlm-recipes
legacyId: phase-12-multimodal-ai/07-open-weight-vlm-recipes
title: "Công thức VLM trọng số mở: yếu tố nào tạo khác biệt?"
order: 7
numLabel: "07"
durationMin: 180
type: Tìm hiểu và thực hành
language: Python thuần, bộ đọc bảng ablation và gợi ý cấu hình
prereq: Bài 05
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/07-open-weight-vlm-recipes/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/open-weight-vlm-recipes/code/main.py)

> MM1 thử 13 tổ hợp encoder, connector và dữ liệu. Molmo/PixMo thử caption chi tiết do người viết. Cambrian-1 đối chiếu hơn 20 encoder. Idefics2 mô tả năm trục thiết kế. Prismatic VLMs thử 27 công thức trong môi trường kiểm soát. Khi giữ ngân sách token bằng nhau, encoder và dữ liệu thường tác động mạnh hơn việc đổi connector.


## Mục tiêu học tập

- Nêu năm trục: encoder ảnh, connector, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, hỗn hợp dữ liệu và lịch độ phân giải.
- Đọc bảng MM1, Idefics2 hoặc Cambrian-1 để biết thay đổi nào tác động lên benchmark nào.
- Chọn công thức theo tác vụ và giới hạn compute.
- Giải thích lợi ích của caption người viết chi tiết so với chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* GPT-4V ở cùng ngân sách theo dữ liệu bài.

## Bài toán

Năm 2023, LLaVA-1.5, InstructBLIP và MiniGPT-4 lấy cặp ảnh–caption rồi tinh chỉnh với LLaVA-Instruct-150k. Bản gốc lấy khoảng 35% MMMU làm đường cơ sở của nhóm. Sang 2024, MM1, Idefics2, Molmo, Cambrian-1 và Prismatic thử thay từng biến. Hiểu biến nào đáng thử trước giúp tránh lãng phí các lượt huấn luyện rất lớn.

## Khái niệm

### Năm trục thiết kế

| Trục | Lựa chọn minh họa |
|---|---|
| Encoder ảnh | CLIP ViT-L/14, SigLIP SO400m/14, DINOv2 ViT-g/14, InternViT-6B, khác patch, độ phân giải và mục tiêu học |
| Connector | MLP 2–4 tầng, Q-Former 32 query, Perceiver 64 query, C-Abstractor với convolution/pooling |
| LLM | Llama-3 8B/70B, Mistral 7B, Phi-3, Gemma-2, Qwen2.5, là phần lớn tham số |
| Dữ liệu | Caption CC3M/LAION, xen kẽ OBELICS/MMC4, chỉ dẫn LLaVA-Instruct, ShareGPT4V, PixMo, Cauldron |
| Độ phân giải | Cố định 224/336/448, AnyRes hoặc động, giữ nguyên hoặc tăng dần |

Nhiều thay đổi điểm MMMU trong bài đi cùng encoder, dữ liệu và lịch độ phân giải.

```mermaid
flowchart TD
    N0["Encoder ảnh"]
    N1["Connector"]
    N2["LLM nền"]
    N3["Dữ liệu"]
    N4["Độ phân giải"]
    N5["Công thức VLM"]
    N6["So điểm theo tác vụ và chi phí"]
    N0 --> N5
    N1 --> N5
    N2 --> N5
    N3 --> N5
    N4 --> N5
    N5 --> N6
```

### Trục 1. Encoder thường tác động hơn connector

Bài dẫn MM1 mục 3.2 với mức tăng hơn ba điểm MMMU khi đổi CLIP ViT-L/14 sang SigLIP SO400m/14, còn đổi MLP sang Perceiver dưới một điểm. Idefics2 cho kết quả tương tự ở ngân sách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bằng nhau. Cambrian-1 so hơn 20 encoder trên CV-Bench; DINOv2/SigLIP ở nhóm đầu, CLIP giữa bảng, ImageBind và ViT-MAE thấp hơn trong phép thử. Mức chênh CLIP ViT-L và DINOv2 ViT-g/14 được bài nêu khoảng 5–7 điểm. Có thể chọn SigLIP 2 cho ngữ nghĩa và ghép đặc trưng dày DINOv2 khi cần grounding hoặc phân đoạn, như ý tưởng Spatial Vision Aggregator.

### Trục 2. Connector và số token

MM1, Idefics2, Prismatic và MM-Interleaved cho thấy connector thay đổi ít nếu cùng số token. Ví dụ MLP hai tầng trên patch đã pool có thể cách Q-Former 32 query dưới một điểm. Nhiều token cải thiện đến một mức rồi lợi ích biên giảm. Khoảng 64 token/ảnh thường thiếu cho OCR, 576–1.024 là khoảng khởi đầu, 2.048+ có thể giúp tài liệu và biểu đồ. Q-Former khóa số token khoảng 32–64 ở mọi ảnh, MLP có thể giữ toàn bộ patch. Đánh đổi rõ hơn ở ảnh lớn.

### Trục 3. Kích thước LLM

Bản gốc nêu mức tăng khoảng 2–4 điểm MMMU khi đi từ 7B lên 13B và xu hướng chững lại ở một số benchmark với 70B. Năng lực suy luận chữ của nền giới hạn suy luận đa phương thức. Encoder cấp dữ liệu hình, không thay được mô hình suy luận. Qwen2.5-VL-72B và Claude Opus 4.7 được bài dùng làm ví dụ ở MMMU-Pro/ScreenSpot-Pro. Connector khéo không tự xóa khoảng cách năng lực giữa model 7B và 70B.

### Trục 4. Dữ liệu và caption chi tiết

Molmo + PixMo (Deitke và cộng sự, 2024) dùng người mô tả ảnh bằng lời trong khoảng 1–3 phút rồi chuyển chữ. Bài nêu 712 nghìn ảnh, tránh chưng cất GPT-4V trong công thức. Mô tả dày có thể giữ nhiều chi tiết đúng hơn caption web ngắn và giảm lỗi thừa hưởng từ model giáo viên. Bản nguồn nêu Molmo-72B vượt Llama-3.2-90B-Vision ở 11/11 benchmark được chọn. Kết quả còn phụ thuộc nền, thiết kế và tập thử. ShareGPT4V và Cauldron là ví dụ kết hợp nhiều nguồn, kể cả caption tổng hợp. Ưu tiên mật độ thông tin có căn cứ trước khi tăng số cặp.

### Trục 5. Độ phân giải và lịch tăng

Trong đối chiếu của bài, Idefics2 tăng 384 → 448 thêm khoảng 1–2 điểm, rồi dùng split tới 980 thêm 3–5 điểm ở một số bài OCR. Có thể bắt đầu 224 để căn chỉnh nhanh, sau đó lên 448 hoặc lưới gốc. Cambrian-1 đối chiếu chi tiết ảnh và số token dưới ngân sách cố định: độ phân giải cao có lợi cho OCR, còn nhiều token trên biểu diễn thô có thể hợp hiểu toàn cảnh. Công thức minh họa bắt đầu căn chỉnh ở 384 rồi tăng động tới 1.280 cho OCR.

### Thử nghiệm kiểm soát Prismatic

Giữ LLM 13B, dữ liệu chỉ dẫn và đánh giá tương đương, đổi từng trục. Bản gốc đưa cách phân rã xấp xỉ: số token thị giác giải thích 60%, encoder 20%, connector 5%, phần còn lại 15% gồm dữ liệu, scheduler và learning rate. Dùng nó để ưu tiên ablation, với điều kiện phương sai phụ thuộc tập thử.

### Chọn công thức tham khảo

- Encoder SigLIP 2 SO400m/14 NaFlex, thêm DINOv2 nếu cần đặc trưng dày.
- MLP hai tầng cho patch, Q-Former nếu trần token rất chặt.
- Qwen2.5, Llama-3.1 hoặc Gemma 2, cỡ 7B để giảm chi phí hoặc 70B khi ưu tiên chất lượng.
- PixMo, ShareGPT4V, Cauldron và chỉ dẫn đúng miền.
- Độ phân giải động, cạnh dài khoảng 256–1.280 theo ví dụ.
- Căn chỉnh projector, tinh chỉnh chung, rồi tinh chỉnh tác vụ.

[Năm quyết định cần kiểm soát khi ablation (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/07-l5-vlm-recipe-knobs.png)

## Đưa vào sử dụng

`code/main.py` mã hóa các bảng MM1/Idefics2 rút gọn. Hỏi công thức theo chi phí và tác vụ, dự đoán delta khi đổi encoder trên 7B hoặc tìm biến nên ablate trước. Bảng trả thứ hạng, mốc chênh điểm và lý do.

## Đóng gói sản phẩm

`outputs/skill-vlm-recipe-picker.md` nhận tỷ lệ tác vụ, compute và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, trả encoder, connector, LLM, dữ liệu, lịch ảnh và bảng ablation biện minh từng quyết định.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/open-weight-vlm-recipes/outputs/skill-vlm-recipe-picker.md)

## Bài tập

1. Đọc MM1 mục 3.2. Với LLM 2B và 50M ảnh, encoder nào tốt hơn? Nếu lên 13B, kết luận có đổi không?
2. Dự đoán benchmark nào tăng khi ghép DINOv2 và SigLIP theo Cambrian-1, benchmark nào đứng yên như MMMU trong đối chiếu.
3. Thiết kế VLM 2B cho agent UI di động. Chọn encoder, cầu nối, độ phân giải và dữ liệu, mỗi lựa chọn trích một bảng ablation.
4. Molmo 4B có kết quả cạnh tranh với model đóng cỡ 7B và 72B có thể vượt Llama-3.2-90B-Vision trên nhóm bài nêu trên. Điều đó nói gì về giả thuyết điểm bão hòa theo kích thước LLM?
5. Lập đối chiếu chất lượng dữ liệu với encoder trên 7B. Cần ít nhất bao nhiêu lượt? Đề xuất bốn tổ hợp mức của hai trục.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Ablation | Đổi một biến | So các lượt chỉ khác một lựa chọn cần đo |
| Connector | Cầu nối | Đưa đầu ra ảnh vào không gian token LLM |
| Dense human caption | Caption người viết chi tiết | Mô tả nhiều câu, thường 80–300 token trong bài |
| Distillation | Caption model giáo viên | Thuận tiện nhưng có thể thừa hưởng bịa nội dung |
| AnyRes/dynamic res | Đường ảnh lớn | Dùng tiling hoặc quy trình vị trí linh hoạt |
| Resolution ramp | Tăng dần độ phân giải | Căn chỉnh ở ảnh nhỏ trước |
| Vision-centric benchmark | CV-Bench/BLINK | Nhấn vào nhận thức hình chi tiết |
| PixMo | Dữ liệu Molmo | Kho mô tả người chuyển thành chữ, mốc 712K ảnh trong bài |

## Đọc thêm

- [McKinzie et al. — MM1 (arXiv:2403.09611)](https://arxiv.org/abs/2403.09611)
- [Laurençon et al. — Idefics2 / What matters building VLMs (arXiv:2405.02246)](https://arxiv.org/abs/2405.02246)
- [Deitke et al. — Molmo and PixMo (arXiv:2409.17146)](https://arxiv.org/abs/2409.17146)
- [Tong et al. — Cambrian-1 (arXiv:2406.16860)](https://arxiv.org/abs/2406.16860)
- [Karamcheti et al. — Prismatic VLMs (arXiv:2402.07865)](https://arxiv.org/abs/2402.07865)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/any-resolution-patch-n-pack) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/llava-onevision-single-multi-video)
