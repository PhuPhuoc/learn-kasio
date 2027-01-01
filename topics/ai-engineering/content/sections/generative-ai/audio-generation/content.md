---
schema: 1
id: audio-generation
legacyId: phase-08-generative-ai/11-audio-generation
title: Sinh âm thanh
order: 11
numLabel: "11"
durationMin: 45
type: Thực hành xây dựng
language: Python
prereq: Phase 06 · Bài 02 (Đặc trưng âm thanh), Bài 04 (ASR), Phase 08 · Bài 06 (DDPM)
summary: Âm thanh là tín hiệu 1D lấy mẫu khoảng 16–48 kHz. Clip 5 giây chứa
  80.000–240.000 mẫu. Để tránh attention trực tiếp trên chuỗi dài như vậy, nhiều
  hệ thống dùng codec nơ-ron như EnCodec, SoundStream hoặc DAC. Codec nén
  waveform thành token rời rạc trên lưới thời gian khoảng 50–75 Hz. Transformer
  hoặc mô hình diffusion xử lý biểu diễn nén đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/11-audio-generation/docs/en.md
---

## Bài toán

Ba tác vụ sinh âm thanh:

1. **Tổng hợp tiếng nói (TTS).** Sinh lời nói từ văn bản. Tiếng nói sạch có băng tần tương đối hẹp và cấu trúc ngữ âm mạnh. Nhiều hệ thống dùng Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* trên token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Ví dụ VALL-E, NaturalSpeech 3, ElevenLabs và OpenAI TTS.
2. **Sinh nhạc.** Nhận mô tả chữ, giai điệu, vòng hợp âm hoặc thể loại làm điều kiện. Miền dữ liệu đa dạng hơn tiếng nói. Ví dụ MusicGen, Stable Audio 2.5, Suno v4, Udio và Riffusion.
3. **Sinh hiệu ứng âm thanh.** Tạo âm thanh môi trường hoặc Foley từ prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Ví dụ AudioGen, AudioLDM 2 và Stable Audio Open.

Cả ba có thể triển khai bằng codec nơ-ron kết hợp mô hình token tự hồi quy hoặc diffusion.

## Khái niệm

### Codec âm thanh nơ-ron

EnCodec (Meta, 2022), SoundStream (Google, 2021) và Descript Audio Codec (DAC, 2023) dùng encoder tích chập để nén waveform thành một vectơ trên mỗi bước thời gian. Lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* vectơ theo phần dư (RVQ) chuyển vectơ thành chuỗi $K$ chỉ số, mỗi tầng dùng một codebook. Decoder khôi phục waveform từ biểu diễn lượng tử hóa.

```mermaid
flowchart TD
    A["Waveform"] --> E["Encoder tích chập"]
    E --> R1["RVQ tầng 1"]
    R1 -->|"Phần dư"| R2["RVQ tầng 2 đến K"]
    R1 -->|"Chỉ số codebook 1"| U["Token theo từng khung"]
    R2 -->|"Các chỉ số còn lại"| U
    U --> D["Decoder codec"]
    D --> W["Waveform tái tạo"]
```

Ví dụ, lưới 75 Hz và 8 codebook cho 600 chỉ số mỗi giây. Với 1.024 mục/codebook, mỗi chỉ số dùng 10 bit, tương đương khoảng 6 kbit/s trước overhead. Tần số lấy mẫu waveform, tốc độ khung codec và số token mỗi giây là ba đại lượng riêng.

### Hai hướng sinh trên biểu diễn nén

**Tự hồi quy trên token.** Dùng Transformer chỉ có decoder để sinh dãy token RVQ. MusicGen dùng sơ đồ sinh song song lệch bước giữa các luồng codebook. VALL-E dùng điều kiện văn bản và một mẫu giọng nói ngắn để sinh token giọng.

**Diffusion trong latent.** Mô hình có thể sinh latent âm thanh liên tục hoặc dùng categorical diffusion với token rời rạc. Stable Audio 2.5 dùng flow matching trên latent liên tục. AudioLDM 2 dùng diffusion với biểu diễn âm thanh nén.

Giai đoạn 2024–2026, flow matching được dùng nhiều cho sinh nhạc nhờ khả năng giảm số bước. Mô hình tự hồi quy phù hợp với tiếng nói vì có thể sinh tuần tự và truyền trực tiếp.

## Các hệ thống theo mốc của bài gốc

| Hệ thống | Tác vụ | Kiến trúc mô tả trong bài | Độ trễ tham khảo trong bài |
|---|---|---|---|
| ElevenLabs V3 | TTS | Token tự hồi quy và vocoder nơ-ron | Khoảng 300 ms tới token đầu |
| OpenAI GPT-4o audio | Thoại hai chiều | Tự hồi quy đa phương thức đầu-cuối | Khoảng 200 ms |
| NaturalSpeech 3 | TTS | Diffusion trên biểu diễn codec phân rã | Theo đoạn |
| Stable Audio 2.5 | Nhạc và hiệu ứng | DiT dùng flow matching trên latent | Khoảng 10 giây cho clip một phút |
| Suno v4 | Ca khúc | Chưa công bố chi tiết | Khoảng 30 giây mỗi bài |
| Udio v1.5 | Ca khúc | Chưa công bố chi tiết | Khoảng 30 giây mỗi bài |
| MusicGen 3.3B | Nhạc | Tự hồi quy trên EnCodec 32 kHz | Phụ thuộc cấu hình |
| AudioCraft 2 | Nhạc và hiệu ứng | Mục flow matching theo bài gốc | Mốc tham khảo khoảng 5 giây cho clip 5 giây |
| Riffusion v2 | Nhạc | Diffusion phổ theo mô tả bài gốc | Khoảng 10 giây |

![Ví dụ Gaussian chuẩn hai chiều. Score ∇ log p(x) = −x chỉ về vùng mật độ cao hơn.](assets/score-matching.png)

*Ví dụ Gaussian chuẩn hai chiều. Score ∇ log p(x) = −x chỉ về vùng mật độ cao hơn.*

## Tự xây dựng

`code/main.py` học dự đoán token kế tiếp trên hai loại chuỗi tổng hợp. Phong cách A luân phiên giữa token thấp và cao, còn B tăng theo bậc. Đặt điều kiện bằng nhãn phong cách rồi lấy mẫu. Trong đoạn code minh họa ngay dưới đây, hai kiểu thực tế lần lượt tăng theo bước 1 và bước 3 rồi lấy modulo theo kích thước từ vựng.

### Bước 1. Token âm thanh tổng hợp

```python
def make_tokens(style, length, vocab_size, rng):
    if style == 0:  # "speech-like": alternating
        return [i % vocab_size for i in range(length)]
    # "music-like": ramp
    return [(i * 3) % vocab_size for i in range(length)]
```

### Bước 2. Huấn luyện bộ dự đoán token nhỏ

Ví dụ xây dựng bộ dự đoán kiểu bigram có điều kiện. Quy trình minh họa là token codec, huấn luyện với cross-entropy, rồi lấy mẫu tự hồi quy.

### Bước 3. Lấy mẫu có điều kiện

Cho token phong cách và token khởi đầu. Lấy token kế tiếp từ phân phối dự đoán rồi lặp đến khi có 20–40 token.

## Những lỗi thường gặp

- **Codec giới hạn chất lượng.** Bộ sinh không thể khôi phục chi tiết mà codec loại bỏ một cách có hệ thống. DAC là một codec mở để tham khảo.
- **Lỗi tích lũy trong RVQ.** Tầng sau lượng tử hóa phần dư của tầng trước. Lỗi tầng đầu ảnh hưởng các tầng còn lại. Có thể thử nhiệt độ 0 ở các tầng tinh chỉnh.
- **Cấu trúc âm nhạc dài hạn.** 30 giây ở 75 khung/giây tương đương 2.250 khung. Với 8 codebook là 18.000 chỉ số. Có thể giảm chi phí bằng cửa sổ trượt, tiếp tục từ prompt hoặc tạo đoạn ngắn rồi nối chuyển mềm.
- **Lỗi tại chỗ nối.** Crossfade cần cộng chồng (overlap-add) đúng cách.
- **Nhu cầu dữ liệu có quyền sử dụng.** Mô hình nhạc cần lượng lớn dữ liệu được cấp phép. Bài gốc nhắc đến vụ kiện RIAA liên quan Suno và Udio năm 2024.
- **Sử dụng giọng nói có sự đồng ý.** Các hệ thống như VALL-E, XTTS và ElevenLabs có thể tái tạo đặc trưng giọng từ mẫu ngắn. Triển khai cần xác nhận đồng ý, phát hiện lạm dụng và có cơ chế loại trừ giọng.

## Ứng dụng

| Tác vụ | Hệ thống nêu trong bài gốc |
|---|---|
| TTS thương mại | ElevenLabs, OpenAI TTS hoặc Azure Neural |
| Tái tạo giọng đã có đồng ý | XTTS v2 hoặc ElevenLabs Pro |
| Nhạc nền nhanh | Stable Audio 2.5 API, Suno hoặc Udio |
| Nhạc có lời | Suno v4 hoặc Udio v1.5 |
| Hiệu ứng hoặc Foley | AudioCraft 2, ElevenLabs SFX hoặc Stable Audio Open |
| Trợ lý thoại thời gian thực | GPT-4o realtime hoặc Gemini Live |
| Nghiên cứu với trọng số mở | MusicGen 3.3B, Stable Audio Open 1.0 hoặc AudioLDM 2 |
| Lồng tiếng và dịch | HeyGen hoặc ElevenLabs Dubbing |

## Sản phẩm đầu ra

Lưu `outputs/skill-audio-brief.md`. Skill nhận tác vụ, thời lượng, phong cách, giọng và yêu cầu giấy phép. Đầu ra gồm mô hình, nơi chạy, định dạng prompt, chuỗi codec–generator–vocoder, cách cố định seed và kế hoạch đánh giá như MOS, CLAP score, CER cho TTS hoặc kiểm thử A/B.

```markdown
---
name: audio-brief
description: Chuyển brief tiếng nói, nhạc hoặc hiệu ứng thành lựa chọn mô hình, prompt và phương án đánh giá.
version: 1.0.0
phase: 8
lesson: 11
tags: [audio, tts, music, sfx, codec]
---

Với tác vụ (TTS, nhạc, hiệu ứng hoặc tái tạo giọng), thời lượng, phong cách, giọng hay thể loại, giấy phép, chạy trực tiếp hay ngoại tuyến và ngưỡng chất lượng, hãy trả về:
1. Mô hình và nơi chạy. ElevenLabs V3, OpenAI TTS, XTTS v2, Suno v4, Udio, Stable Audio 2.5, MusicGen 3.3B, AudioCraft 2 hoặc GPT-4o realtime theo danh sách của bài. Giải thích một câu.
2. Định dạng prompt. TTS dùng chữ, mẫu giọng 3–10 giây hoặc ID, cảm xúc và nhịp nói. Nhạc dùng thể loại, nhạc cụ, sắc thái, BPM và mốc cấu trúc. Hiệu ứng dùng từ tượng thanh, nguồn và gợi ý thời lượng.
3. Chuỗi tạo âm thanh. Chỉ tên codec (EnCodec 32 kHz, DAC 44 kHz hoặc codec riêng), generator tự hồi quy hay flow matching và vocoder.
4. Tái lập. Ghim seed, phiên bản và hash của prompt.
5. Đánh giá. MOS hoặc A/B cho TTS, CLAP cho nhạc, CER cho bản phiên âm TTS và nghe thử đối với hiệu ứng.
6. Kiểm soát. Xác minh đồng ý dùng giọng, watermark như PerTh hoặc SynthID-audio, rà bản quyền đầu ra và chính sách dữ liệu huấn luyện.
Chỉ tái tạo giọng có đồng ý được xác minh và dùng tham chiếu có giấy phép. Nếu cần phản hồi dưới 200 ms, kiểm tra mô hình token tự hồi quy truyền trực tiếp và đo TTFB.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/11-audio-generation/outputs/skill-audio-brief.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` với từng phong cách chỉ định rõ. Kiểm tra chuỗi sinh ra có khớp mẫu của phong cách hay không.
2. **Trung bình.** Thêm giải mã song song lệch bước. Mô phỏng hai luồng token lệch một bước và huấn luyện bộ dự đoán chung.
3. **Khó.** Dùng Hugging Face transformers để chạy MusicGen-small cục bộ. Dùng ba prompt khác nhau cho các đoạn nhạc mới dài 10 giây. So sánh A/B về độ bám phong cách.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| Codec | Bộ nén nơ-ron | Encoder/decoder âm thanh, thường làm việc trên lưới thời gian khoảng 50–75 Hz. |
| RVQ | VQ theo phần dư | Chuỗi $K$ bộ lượng tử hóa; mỗi tầng xử lý phần dư tầng trước. |
| Token | Ký hiệu codec | Chỉ số một mục trong codebook, thường có 1.024 hoặc 2.048 mục. |
| Delayed parallel | Codebook lệch bước | Phát $K$ luồng với độ lệch thời gian để giảm chiều dài trình tự giải mã. |
| Flow matching | Học trường vận tốc | Có thể dùng đường đi đơn giản và ít bước lấy mẫu. |
| Voice prompt | Mẫu giọng vài giây | Embedding người nói hoặc tiền tố token để điều kiện hóa giọng. |
| Mel spectrogram | Phổ mel | Phổ trên thang mel, thường ở thang log, dùng trong TTS. |
| Vocoder | Chuyển sang waveform | Mô-đun phục hồi tín hiệu âm thanh từ mel hoặc biểu diễn phù hợp. |

## Ghi chú triển khai truyền âm thanh trực tiếp

Người nghe kỳ vọng có thể bật âm thanh trong lúc hệ thống còn sinh. Với codec 75 khung/giây, phải duy trì ít nhất 75 khung giải mã mỗi giây để phát liên tục. Nếu mỗi khung có nhiều codebook, thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* chỉ số bằng tốc độ khung nhân số codebook. Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* mỗi bước sinh (TPOT) phụ thuộc cách sắp xếp các luồng.

Kiến trúc flow matching thường sinh một đoạn có độ dài cố định qua nhiều bước khử nhiễu. Muốn phát liên tục, có thể sinh theo cửa sổ chồng lấp rồi nối đoạn. Bài gốc ước tính cách này tăng độ trễ khoảng 100–300 ms trong cấu hình minh họa. Mô hình codec tự hồi quy thích hợp với thoại trực tiếp hoặc nối nhạc theo thời gian thực. Flow matching thích hợp với yêu cầu render cả clip, chẳng hạn đoạn 30 giây.

## Đọc thêm

- [Défossez et al. (2022). Encodec: High Fidelity Neural Audio Compression](https://arxiv.org/abs/2210.13438) · EnCodec.  
- [Zeghidour et al. (2021). SoundStream](https://arxiv.org/abs/2107.03312) · Codec nơ-ron SoundStream.  
- [Kumar et al. (2023). High-Fidelity Audio Compression with Improved RVQGAN (DAC)](https://arxiv.org/abs/2306.06546) · Codec DAC với RVQ cải tiến.  
- [Wang et al. (2023). Neural Codec Language Models are Zero-Shot Text to Speech Synthesizers (VALL-E)](https://arxiv.org/abs/2301.02111) · VALL-E.  
- [Copet et al. (2023). Simple and Controllable Music Generation (MusicGen)](https://arxiv.org/abs/2306.05284) · MusicGen.  
- [Liu et al. (2023). AudioLDM 2: Learning Holistic Audio Generation with Self-supervised Pretraining](https://arxiv.org/abs/2308.05734) · Sinh âm thanh với AudioLDM 2.  
- [Stability AI (2025). Stable Audio 2.5](https://stability.ai/news-updates/stability-ai-introduces-stable-audio-25-the-first-audio-model-built-for-enterprise-sound-production-at-scale) · Stable Audio 2.5 dùng flow matching.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/video-generation) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/3d-generation)
