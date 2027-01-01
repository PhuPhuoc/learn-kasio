---
schema: 1
id: video-language-temporal-grounding
legacyId: phase-12-multimodal-ai/17-video-language-temporal-grounding
title: "Mô hình video–ngôn ngữ: token thời gian và định vị sự kiện"
order: 17
numLabel: "17"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, bộ lấy mẫu và đánh giá temporal grounding
prereq: Bài 08
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/17-video-language-temporal-grounding/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/video-language-temporal-grounding/code/main.py)

> Clip ngắn có thứ tự, hành động và khoảng thời gian. Video-LLaMA nén cả clip qua Q-Former, Video-LLaVA dùng biểu diễn hình chung và Qwen2.5-VL đưa timestamp vào M-RoPE. Bài so ba cách giữ tín hiệu thời gian, xây lấy mẫu khung và chấm định vị.


## Mục tiêu học tập

- Giải thích vai trò thời gian độc lập với chất lượng encoder ảnh.
- So lấy đều, FPS động và theo sự kiện về token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*/giây và chính xác.
- Phân biệt Q-Former theo clip, gộp theo khung và M-RoPE theo token.
- Nêu VideoMME, TempCompass, EgoSchema và Video-MMMU.

## Bài toán

Một phút 30 FPS có 1.800 khung. Với 196 token/khung, tổng là 352.800, vượt trần của nhiều LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trong thời kỳ nêu ở bài. Ba cách giảm là lấy mẫu 1–8 FPS, pooling patch 3 × 3 hoặc 4 × 4, hay nén cả clip 16 khung về vài chục token bằng Q-Former. Lấy thưa mất diễn biến nhanh. Pooling mất chi tiết không gian. Q-Former đổi một phần cả hai lấy token ít hơn. Song song, cần biểu diễn để khung 5 đứng trước khung 6 và biết khoảng cách thời gian thật.

## Khái niệm

### Video-LLaMA: Q-Former theo clip và nhánh audio

Video-LLaMA (2023) dùng ví dụ 16 khung ở 2 FPS, khoảng tám giây. ViT mã hóa mỗi khung. Video Q-Former dùng 32 query đọc các khung rồi đưa vào LLM. Nhánh audio lấy waveform qua ImageBind, Audio Q-Former và 32 query. Có thể suy luận cả nghe và nhìn. Clip độ dài cố định làm khó định vị tùy ý.

### VideoChat và Video-LLaVA

VideoChat đơn giản hóa hướng nén clip và trong đối chiếu này tập trung hình ảnh. Video-LLaVA (Lin và cộng sự, 2023) căn chỉnh biểu diễn ảnh/video trước projection để cùng LLM hiểu hai dạng. Lộ trình là encoder thị giác đóng băng, cầu nối và LLM. Khoảng 8–16 khung trong ví dụ chưa phù hợp video dài.

### Qwen2.5-VL và M-RoPE theo timestamp

Token patch có $(t,h,w)$ với $ t$ lấy từ mốc thời gian thực, không chỉ số thứ tự. Mỗi token quay theo tọa độ riêng, nên khoảng lấy mẫu có thể khác nhau. Qwen2.5-Omni (bài 20) gọi bản đồng bộ audio/video là TMRoPE. Model có thể báo “4,2 giây” thay vì chỉ “đầu clip”, với độ chính xác vẫn phụ thuộc dữ liệu và khung quan sát.

```mermaid
flowchart TD
    N0["Video gốc"]
    N1["Đo chuyển động"]
    N2["Đoạn tĩnh: FPS thấp"]
    N3["Đoạn động: FPS cao"]
    N4["Gắn timestamp cho patch"]
    N5["VLM định vị khoảng sự kiện"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N2 --> N4
    N3 --> N4
    N4 --> N5
```

### Các chiến lược lấy khung

| Cách chọn | Ưu điểm | Điểm cần đo |
|---|---|---|
| Lấy đều N khung | Đơn giản và bao phủ đều | Có thể trượt đỉnh chuyển động |
| FPS động | Lấy dày khi optical flow hoặc chênh khung lớn | Có thể bỏ sự kiện ít chuyển động |
| Theo sự kiện | Detector tìm điểm cần đọc kỹ, như VideoAgent | Phụ thuộc recall detector |
| Keyframe và lân cận | Lấy điểm cắt cảnh và vài khung bên cạnh | Hợp video có cấu trúc shot |

### Pooling từng khung

Video năm phút ở 1 FPS và 576 token/khung tạo 172.800 token, vượt trần minh họa 128K. Trên lưới 24 × 24, pooling 3 × 3 còn 64 token/khung, tổng 19.200. Pooling 6 × 6 còn 16 token/khung khi chi tiết không gian ít quan trọng. Đổi FPS và pool theo mục tiêu định vị.

### Bốn benchmark

- **VideoMME.** Bao video ngắn, vừa và dài.
- **TempCompass.** Thứ tự chi tiết như sự kiện trước hay sau.
- **EgoSchema.** Video dài ngôi thứ nhất, suy luận nhiều phút.
- **Video-MMMU.** Câu hỏi video thuộc nhiều lĩnh vực.

Dùng các tập bao trục của sản phẩm để xem lỗi từ thời gian, hiểu cảnh hay dài hạn.

### Định dạng kết quả grounding

Văn bản tự do như “khoảng giây thứ tư” dễ đọc nhưng khó so chính xác. JSON như `{"event":"jump","start":4.1,"end":4.3}` dễ kiểm trường và đơn vị. Có hệ dùng `<time>4.1</time>`. Qwen2.5-VL mã thời gian trong vị trí M-RoPE và có thể trả chữ hoặc JSON. Để chấm, kiểm start ≤ end, khoảng nằm trong clip và độ phân giải mốc phù hợp với lấy mẫu.

### Cấu hình thực hành

Bài gợi ý encoder độ phân giải gốc như SigLIP 2 hoặc ViT phù hợp, vị trí tuyệt đối theo mốc ở LLM, FPS 1–4 theo chuyển động với giới hạn khung, pooling 3 × 3, JSON sự kiện/mốc. VideoMME và TempCompass làm mốc chung, EgoSchema kiểm tác vụ dài.

![Ảnh, audio và sự kiện trên cùng đồng hồ](assets/17-video-temporal-patches.png)

*Ảnh, audio và sự kiện trên cùng đồng hồ*

## Đưa vào sử dụng

`code/main.py` có sampler đều và FPS động, evaluator toy so mốc dự đoán với mốc chuẩn trong dung sai, và bảng Video-LLaMA 16 khung + Q-Former, Video-LLaVA tám khung + MLP, Qwen2.5-VL FPS động + thời gian tuyệt đối.

## Đóng gói sản phẩm

`outputs/skill-video-vlm-frame-planner.md` nhận tác vụ theo dõi, nhận diện, grounding hay tóm tắt. Trả sampler, pooling, format đầu ra và chất lượng dự kiến.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/video-language-temporal-grounding/outputs/skill-video-vlm-frame-planner.md)

## Bài tập

1. Với demo nấu ăn ba phút, chọn lấy đều hoặc FPS động và tính token.
2. Giải thích timestamp tuyệt đối cung cấp thông tin nào mà bảng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* theo số khung không cung cấp.
3. Viết JSON Schema cho sự kiện, mốc bắt đầu/kết thúc và lỗi.
4. Đọc Video-LLaVA mục 3, giải thích “Alignment Before Projection” so với học encoder ảnh, video tách.
5. Dựa leaderboard VideoMME tại mốc mà bạn tra, so model mở và đóng đứng đầu. Dùng ablation để xem phần nào do mã thời gian hay kích thước LLM, và nêu giới hạn suy luận từ thứ hạng.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Temporal grounding | Định vị thời gian | Trả timestamp hoặc khoảng của sự kiện |
| Time-aligned M-RoPE | RoPE bám mốc thật | Trục thời gian đi theo timestamp, TMRoPE đồng bộ thêm audio ở Omni |
| Dynamic FPS | FPS theo chuyển động | Dày ở đoạn động, thưa ở đoạn tĩnh |
| Frame pooling | Nén patch từng khung | Giảm lưới không gian trước LLM |
| Video Q-Former | Bộ nén clip | K query đọc đặc trưng của N khung |
| VideoMME | Bộ đánh giá video | Hỗn hợp độ dài và tác vụ; bài nêu hơn 2.500 mẫu |

## Đọc thêm

- [Zhang et al. — Video-LLaMA (arXiv:2306.02858)](https://arxiv.org/abs/2306.02858)
- [Li et al. — VideoChat (arXiv:2305.06355)](https://arxiv.org/abs/2305.06355)
- [Lin et al. — Video-LLaVA (arXiv:2311.10122)](https://arxiv.org/abs/2311.10122)
- [Qwen Team — Qwen2.5-VL (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)
- [Lin et al. — VILA-1.5 (arXiv:2312.07533)](https://arxiv.org/abs/2312.07533)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/mio-any-to-any-streaming) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/long-video-million-token)
