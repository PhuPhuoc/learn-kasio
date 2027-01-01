---
schema: 1
id: mio-any-to-any-streaming
legacyId: phase-12-multimodal-ai/16-mio-any-to-any-streaming
title: MIO và streaming đa phương thức any-to-any
order: 16
numLabel: "16"
durationMin: 120
type: Tìm hiểu
language: Python thuần, cấp dải ID và mô phỏng truyền theo luồng
prereq: Bài 11, Phase 06
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/16-mio-any-to-any-streaming/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/mio-any-to-any-streaming/code/main.py)

> Một trợ lý có thể nghe, thấy và phát lời nói trong cùng phiên. MIO (Wang và cộng sự, 9/2024) đưa chữ, ảnh, video và lời nói vào chuỗi token dùng chung. AnyGPT thử thêm miền âm nhạc; demo bài này dùng miền đó để minh họa cách mở rộng không gian ID. Unified-IO 2 đi thêm về phía grounding hành động.


## Mục tiêu học tập

- Phân bổ ID chữ, ảnh, lời nói và miền mở rộng trong một từ vựng.
- So nén và tái tạo giữa SEED-Tokenizer ảnh và residual-VQ lời nói.
- Theo dõi chương trình bốn giai đoạn của any-to-any.
- Phân biệt MIO, AnyGPT và Unified-IO 2.

## Bài toán

Pipeline nhiều tầng như ảnh → chữ → lời nói thêm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, truyền mất thông tin giữa các lần biểu diễn và phức tạp huấn luyện. GPT-4o minh họa trải nghiệm thời gian thực bằng một giao diện chung. Để làm tương tự, cần tokenizer *(chú thích: công cụ chia văn bản thành token)* đủ nén và đủ tốt cho từng miền, dải từ vựng không đè nhau, dữ liệu ghép cặp đủ nhiều chiều và khả năng phát token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kịp tốc độ hội thoại. Bản gốc dùng mốc dưới 500 ms tới byte audio đầu.

## Khái niệm

### Tokenizer và dải ID

- **Chữ.** BPE khoảng 32.000 mục.
- **Ảnh.** SEED-Tokenizer, codebook 8.192, khoảng 32 token mỗi ảnh trong cấu hình bài.
- **Lời nói.** SpeechTokenizer residual-VQ mã hóa waveform 16 kHz, có tám tầng codebook; tầng đầu giữ nội dung, tầng sau bổ sung ngữ điệu và giọng. Ví dụ cấp ID cho một tầng nội dung và ba tầng đầu còn lại, 1.024 mã/tầng.
- **Miền nhạc trong demo.** Cấp thêm dải ID theo trực giác residual-VQ. MIO thật dùng video qua tokenizer ảnh cho miền còn lại. Việc gán dải trong bài chỉ minh họa bộ điều phối token.

```
text:   0..31999
image:  32000..40191  (8192 image tokens)
speech: 40192..44287  (4 codebooks x 1024 speech tokens)
music:  44288..52479  (8192 music tokens, the toy's extension)
sep:    52480..52485  (<image>, <speech>, <music>, </...>)
```

Embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* và đầu chiếu logits *(chú thích: vector điểm số thô trước khi qua softmax)* bao toàn bộ khoảng 52 nghìn mục. Dấu mở/đóng xác định các đoạn theo modality.

```mermaid
flowchart TD
    N0["Chữ"]
    N1["Ảnh hoặc video"]
    N2["Lời nói"]
    N3["Chuỗi token và mốc modality"]
    N4["Transformer nhân quả"]
    N5["Chữ"]
    N6["Giải mã media phù hợp"]
    N0 --> N3
    N1 --> N3
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N4 --> N6
```

### Giải mã theo luồng

Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* dự đoán mã lời nói tầng cơ sở, rồi một nhánh residual có thể bổ sung tầng sau đồng thời. Mỗi token cơ sở đại diện khoảng 50 ms trong sơ đồ thời gian của bài.

1. Tokenizer mic gửi token mỗi khoảng 50 ms.
2. MIO prefill ngữ cảnh rồi xử lý từng token tới.
3. Khi có token đầu ra, decoder speech đổi thành mẫu audio. Bản gốc lấy khoảng 50–150 ms làm mốc.
4. TTFAB theo phép cộng ví dụ tốt nhất khoảng 300 ms. Báo cáo MIO không công bố phép đo tương ứng, nên đây là ngân sách.

Mini-Omni, GLM-4-Voice và Moshi là các hướng liên quan. Bài dẫn Moshi khoảng 160 ms trong thiết lập công bố.

### Chương trình bốn giai đoạn

1. **Căn chỉnh.** Học cặp chữ–ảnh, chữ–lời nói và các modality có dữ liệu phù hợp, với dải ID riêng.
2. **Xen kẽ.** Dùng tài liệu đa phương thức như blog ảnh/video và podcast kèm transcript để học liên kết.
3. **Tăng cường lời nói.** Bổ sung dữ liệu audio để nâng chất lượng giọng mà vẫn gìn giữ chữ.
4. **SFT.** Tinh chỉnh VQA, caption, đọc lời và hội thoại lời nói–lời nói.

Thiếu giai đoạn xen kẽ làm yếu liên kết ngữ cảnh. Thiếu bước audio có thể làm chất lượng lời nói kém.

### Chuỗi suy luận bằng hình

Với câu “Con mèo đang trèo cây phải không?”, mô hình có thể phát biểu diễn hình hoặc phác thảo trung gian, sau đó dùng chữ phân tích tương quan rồi trả đáp án. Biểu diễn trung gian có thể giúp bài không gian nhưng thêm token và độ trễ.

### Các kiến trúc liên quan

| Hệ thống | Hướng chính |
|---|---|
| AnyGPT | Chữ, ảnh, lời nói và nhạc với một transformer token |
| Unified-IO 2 | Kết hợp thêm hành động, độ sâu và pháp tuyến thị giác |
| NExT-GPT | LLM liên kết các decoder diffusion theo modality |
| CoDi | Diffusion hợp thành trong latent chung |
| MIO | Chuỗi token xen kẽ và sinh nhiều modality |

### Ngân sách độ trễ

Ví dụ: mic → token 50 ms, prefill lịch sử khoảng 100 ms, token đầu khoảng 50 ms, residual-VQ và decoder 100–150 ms. Tổng khoảng 300–350 ms nếu nối tuần tự, có thể chồng công đoạn. Mốc nguồn khoảng 250 ms GPT-4o và 160 ms Moshi đến từ thiết lập khác nhau. MIO và AnyGPT không nêu một phép đo tương đương trong bài.

### Giới hạn còn lại

Residual-VQ mất thông tin nên độ tự nhiên của lời nói vẫn khác giữa hệ thống. Suy luận xuyên miền, ví dụ diễn đạt hình ảnh qua một cách trình bày âm thanh, khó hơn chỉ hỏi đáp ảnh. Bài 20 theo dõi nỗ lực Qwen3-Omni.

[Điều phối ID và phát theo luồng (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/16-any-to-any-stream.png)

## Đưa vào sử dụng

`code/main.py` cấp và in dải ID, định tuyến một danh sách mẫu qua các tokenizer giả lập, mô phỏng text-to-speech bằng số lượng token, rồi cộng thời gian encoder, prefill và decoder.

## Đóng gói sản phẩm

`outputs/skill-any-to-any-pipeline-auditor.md` nhận các modality vào/ra và yêu cầu độ trễ, kiểm tuyến tokenizer, dải ID và công đoạn phát, rồi dự toán TTFAB.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/mio-any-to-any-streaming/outputs/skill-any-to-any-pipeline-auditor.md)

## Bài tập

1. Đặt mục tiêu độ trễ cho speech-to-speech, liệt kê từng công đoạn tiêu thời gian và chỗ có thể chồng.
2. SpeechTokenizer có tám codebook. Giải thích lợi ích dự đoán tầng residual song song so với lần lượt.
3. Với 32K chữ, 8K ảnh, 4K lời nói, thêm 8K ID miền nhạc và khoảng 10 dấu, tính kích thước ma trận *(chú thích: bảng số xếp theo hàng và cột)* embedding ở chiều 4.096.
4. Câu hỏi nào hưởng lợi từ ảnh trung gian? Câu nào chỉ tốn thêm token?
5. Đọc Moshi (arXiv:2410.00037), mô tả inner monologue và so với đường suy luận hình của MIO.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Any-to-any | Đa phương thức vào và ra | Cùng model phục vụ nhiều cặp modality được hỗ trợ |
| Residual-VQ | Nhiều codebook | Mỗi tầng thêm thông tin cho tái tạo |
| SEED-Tokenizer | Mã ảnh | Tokenizer rời rạc K=8.192 trong bài |
| Chain-of-visual-thought | Hình trung gian | Biểu diễn hình trợ giúp tác vụ không gian |
| TTFAB | Thời gian tới byte audio đầu | Mốc để đo phản hồi hội thoại |
| Four-stage curriculum | Bốn bước học | Căn chỉnh, xen kẽ, tăng cường speech và SFT |

## Đọc thêm

- [Wang et al. — MIO (arXiv:2409.17692)](https://arxiv.org/abs/2409.17692)
- [Zhan et al. — AnyGPT (arXiv:2402.12226)](https://arxiv.org/abs/2402.12226)
- [Lu et al. — Unified-IO 2 (arXiv:2312.17172)](https://arxiv.org/abs/2312.17172)
- [Wu et al. — NExT-GPT (arXiv:2309.05519)](https://arxiv.org/abs/2309.05519)
- [Tang et al. — CoDi (arXiv:2305.11846)](https://arxiv.org/abs/2305.11846)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/janus-pro-decoupled-encoders) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/video-language-temporal-grounding)
