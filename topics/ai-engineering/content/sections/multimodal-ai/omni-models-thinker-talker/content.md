---
schema: 1
id: omni-models-thinker-talker
legacyId: phase-12-multimodal-ai/20-omni-models-thinker-talker
title: "Mô hình Omni: Qwen2.5-Omni và kiến trúc Thinker–Talker"
order: 20
numLabel: "20"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, mô phỏng độ trễ streaming và vòng VAD
prereq: Bài 19, Bài 16
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/20-omni-models-thinker-talker/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/omni-models-thinker-talker/code/main.py)

> Demo GPT-4o tháng 5/2024 cho thấy trợ lý có thể nghe, thấy camera và nói lại nhanh. Qwen2.5-Omni (3/2025) tách Thinker xử lý nội dung với Talker sinh giọng, cho hai phần chạy trên luồng thay vì chờ sinh hết chữ. Mini-Omni, Moshi và GLM-4-Voice có những cách khác để đạt hội thoại tương tác.


## Mục tiêu học tập

- Tách Thinker và Talker rồi giải thích chồng công việc khi streaming.
- Tính TTFAB theo từng công đoạn.
- Mô tả vị trí đồng bộ TMRoPE trong Thinker.
- So bán song công, song công và chuyển lượt theo VAD.

## Bài toán

Trợ lý phải mã hóa mic và xác định lúc dừng lời, có thể nhận camera ở 2–4 FPS, suy luận với lịch sử, rồi tạo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* giọng và phát waveform. Gom xong cả lượt mới chuyển tiếp làm độ trễ tăng. Bài lấy mục tiêu cảm giác hội thoại dưới 500 ms và nêu các mốc khoảng 250 ms GPT-4o, 160 ms Moshi, 350–500 ms Qwen2.5-Omni theo thiết lập tương ứng.

## Khái niệm

### Thinker và Talker

- **Thinker.** Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* lớn đọc chữ, ảnh và audio xen kẽ, tạo nội dung cần nói. 7B–80B là dải ví dụ khi xét nhiều thiết kế.
- **Talker.** Transformer nhỏ, mốc 200M–1B trong bài, đọc biểu diễn hoặc token từ Thinker và ngữ cảnh giọng gần để phát mã speech.
- **Decoder audio.** Chuyển dòng mã rời rạc, ví dụ residual-VQ, về mẫu waveform. Cơ chế codec tùy model.

Thinker phát $t_i $, Talker bắt đầu các mã $ s_i,\ldots,s_{i+k}$ cho phần đó, decoder có thể phát âm ngay khi đủ mã. Trong lúc đó Thinker tiếp tục phần chữ sau. Model lời nói nhỏ hơn có thể đạt tốc độ thời gian thực với ít compute hơn.

```mermaid
flowchart TD
    N0["Mic và camera"]
    N1["Đồng bộ mốc thời gian"]
    N2["Thinker: nội dung"]
    N3["Nhánh chữ"]
    N4["Talker: mã lời nói"]
    N5["Decoder waveform"]
    N6["Mẫu audio đầu"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N2 --> N4
    N4 --> N5
    N5 --> N6
```

### TMRoPE và đồng bộ thời gian

Thay vì đặt cả chuỗi video trước mọi audio, gán mốc cùng đồng hồ. Ví dụ frame ở 2,30 giây và audio ở 2,32 giây cùng khu vực thời gian, kèm chữ hoặc nội dung từ lượt tương ứng. TMRoPE giúp liên hệ động tác vẫy tay với tiếng chào. Trong checkpoint, ID chữ, audio và ảnh theo quy ước đồng bộ của từng modality.

### Sinh giọng theo luồng

Mini-Omni (2024) làm các dòng chữ và lời nói tiến đồng thời để phần giọng không phải đợi hết câu. Moshi kết hợp dòng chữ hỗ trợ nội dung và dòng audio song song, gọi phần chữ nội bộ là inner monologue. Bài dùng mốc 160 ms ở điều kiện phần cứng được công bố.

### VAD và chuyển lượt

- **Bán song công.** Một bên nói mỗi lúc. VAD dò đoạn lặng, ví dụ 200 ms, để chuyển lượt.
- **Song công.** Vừa nghe vừa nói, có thể phát tín hiệu đang nghe và cho phép ngắt. Moshi minh họa. Cấu hình Qwen2.5-Omni trong bài mặc định bán song công; ứng dụng cần điều phối thêm để xử lý ngắt/đồng thời.

### Qwen3-Omni

Bản sau mở rộng Thinker–Talker, encoder và vị trí đồng bộ, với nhiều chế độ phản hồi và trọng số mở. Bài mô tả độ trễ tiến gần các hệ thống thương mại và đối chiếu OmniBench với Gemini Live. Kiểm model card để chọn đúng biến thể và mốc đo.

### Ngân sách độ trễ

| Công đoạn | Mốc minh họa |
|---|---:|
| Mic thành token | 40–80 ms |
| Prefill prompt/lịch sử ở 7B | 100–200 ms |
| Token Thinker đầu | 40 ms |
| Talker nhận đầu ra đầu tiên | 20 ms |
| Chốt mã speech đầu | 40 ms |
| Giải mã tầng residual | 30 ms |
| Tạo waveform | 50–80 ms |

Cộng danh mục trên thành khoảng 320–490 ms với 7B, ước tính 600–900 ms với model 70B trong cấu hình bài. Nếu đo từ khi người dùng dừng nói, tính cả thời gian phát hiện hết lượt chưa được gộp. Streaming và chồng pha có thể thay phép cộng tuần tự.

### Tốc độ token

Với codec cơ sở 50 token/giây, Talker cần duy trì ít nhất 50 token/giây để không phát đứt đoạn. 16 kHz là tần số mẫu waveform. Đây là hai đơn vị khác nhau. Bài nêu mốc 30–80 token/giây của một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trên H100; Talker khoảng 200–300M giúp đạt thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* ở cấu hình nhẹ.

![Dự toán TTFAB theo từng công đoạn](assets/20-l5-thinker-talker.png)

*Dự toán TTFAB theo từng công đoạn*

## Đưa vào sử dụng

`code/main.py` mô phỏng tốc độ phát hai mô hình, tính TTFAB theo cỡ model và mẫu mic, rồi chạy chuyển lượt bán song công với ngưỡng lặng VAD.

## Đóng gói sản phẩm

`outputs/skill-omni-streaming-budget.md` nhận TTFAB mục tiêu, camera, song ngữ và song công. Nó chọn Qwen2.5-Omni, Qwen3-Omni, Moshi hoặc Mini-Omni, rồi đặt kích cỡ và throughput Thinker/Talker.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/omni-models-thinker-talker/outputs/skill-omni-streaming-budget.md)

## Bài tập

1. Đặt TTFAB 300 ms với Thinker 7B và Talker 300M. Cấp thời gian từng tầng và chỉ ra phần có thể chồng.
2. Người dùng bắt đầu nói ở 1 giây, camera bắt cử chỉ tại 1,2 giây. Vẽ cách TMRoPE gắn hai nguồn theo thời gian.
3. Đề xuất định dạng dữ liệu để học nghe và phát đồng thời, bao gồm khoảng chồng, ngắt và tín hiệu đang nghe.
4. Đọc Moshi mục 4, mô tả inner monologue và so với tách hai transformer.
5. Tính tốc độ Talker cho codec 50 token tầng cơ sở/giây ở waveform 16 kHz.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Thinker | Khối chọn nội dung | Transformer lớn nhận modality và sinh phần nội dung |
| Talker | Khối tạo lời nói | Transformer nhỏ sinh mã speech từ tín hiệu Thinker |
| TTFAB | Thời gian tới audio đầu | Mốc đo từ ranh giới lời người dùng đến mẫu âm đầu |
| TMRoPE | RoPE đồng bộ thời gian | Gắn các luồng media vào đồng hồ chung |
| Half-duplex | Bán song công | Nói theo lượt, VAD báo hết lời |
| Full-duplex | Song công | Nghe và phát đồng thời |
| Inner monologue | Dòng chữ Moshi | Biểu diễn hỗ trợ nội dung song song dòng giọng |

## Đọc thêm

- [Xu et al. — Qwen2.5-Omni (arXiv:2503.20215)](https://arxiv.org/abs/2503.20215)
- [Qwen Team — Qwen3-Omni (arXiv:2509.17765)](https://arxiv.org/html/2509.17765v1)
- [Xie & Wu — Mini-Omni (arXiv:2408.16725)](https://arxiv.org/abs/2408.16725)
- [Défossez et al. — Moshi (arXiv:2410.00037)](https://arxiv.org/abs/2410.00037)
- [Zeng et al. — GLM-4-Voice (arXiv:2412.02612)](https://arxiv.org/abs/2412.02612)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/audio-language-whisper-to-af3) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/embodied-vlas-openvla-pi0-groot)
