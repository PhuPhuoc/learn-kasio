---
schema: 1
id: text-to-speech
legacyId: phase-06-speech-and-audio/07-text-to-speech
title: Tổng hợp tiếng nói (TTS) — Từ Tacotron đến F5 và Kokoro
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 06, bài 02 (Spectrogram và mel), Phase 05, bài 09 (Seq2Seq), Phase
  07, bài 05 (Transformer đầy đủ)
summary: TTS biến văn bản thành tiếng nói. Tách pipeline thành xử lý văn bản, mô
  hình âm học và vocoder giúp truy lỗi dù có mô hình học các khâu này đầu cuối.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/07-text-to-speech/docs/en.md
---

## Vấn đề

Từ “Please remind me to water the plants at 6 pm.”, cần tạo một đoạn khoảng ba giây nghe tự nhiên, ngắt và nhấn đúng, đọc chính xác nguyên âm của “plants” và chạy dưới 300 ms trên CPU cho trợ lý đáp trực tiếp. Hệ thống cũng phải có khả năng đổi giọng, xử lý câu pha ngôn ngữ như “remind me at 6 pm, daijoubu?” và đọc tên riêng.

1. **Tiền xử lý văn bản.** Chuẩn hóa ngày tháng, số và email. Đổi sang âm vị hoặc token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* từ con, rồi biểu diễn thông tin ngữ điệu khi mô hình yêu cầu.
2. **Mô hình âm học.** Sinh mel spectrogram hoặc biểu diễn âm học từ đầu vào tiếng. Ví dụ Tacotron 2 (2017), FastSpeech 2 (2020), VITS (2021), F5-TTS và Kokoro (2024).
3. **Vocoder.** Từ biểu diễn âm học tạo dạng sóng. Ví dụ WaveNet, WaveRNN, HiFi-GAN, BigVGAN và decoder codec thần kinh.

Mô hình diffusion và flow matching đầu cuối có thể làm mờ ranh giới âm học–vocoder. Ba chức năng ấy vẫn hữu ích khi dò lỗi.

## Khái niệm

```mermaid
flowchart TD
    T["Văn bản thô"] --> N["Chuẩn hóa số, ngày và tên"]
    N --> P["Âm vị hoặc token"]
    P --> A["Mô hình âm học"]
    S["Giọng và ngữ điệu"] --> A
    A --> V["Vocoder hoặc decoder codec"]
    V --> W["Dạng sóng"]
```

- **Tacotron 2 (2017).** Seq2seq với embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* ký tự, BiLSTM encoder, attention nhạy theo vị trí và LSTM decoder tự hồi quy phát từng khung mel. Tốc độ chậm hơn và có thể mất căn chỉnh ở câu dài. Vẫn hữu ích như baseline lịch sử.
- **FastSpeech 2 (2020).** Bộ dự đoán thời lượng cho biết số khung mel trên mỗi âm vị. Mô hình không tự hồi quy, sinh một lượt và được bài nêu nhanh hơn Tacotron khoảng 10 lần. Căn chỉnh đơn điệu đổi một phần tính linh hoạt của ngữ điệu để lấy tốc độ.
- **VITS (2021).** Huấn luyện chung encoder, mô-đun thời lượng dựa trên flow và bộ sinh kiểu HiFi-GAN bằng suy diễn biến phân. Biến thể gồm YourTTS nhiều giọng zero-shot và XTTS v2 của Coqui.
- **F5-TTS (2024).** Transformer trên flow matching, khoảng 335 triệu tham số. Có thể lấy đoạn tham chiếu khoảng năm giây để điều kiện hóa âm sắc và ngữ điệu.
- **Kokoro.** Khoảng 82 triệu tham số, hỗ trợ chạy CPU và giấy phép Apache 2.0 theo thẻ mô hình. Bài tập dùng tiếng Anh. Các giọng đã công bố còn có một số ngôn ngữ khác. [Danh sách giọng Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
- **Dịch vụ thương mại.** Bài nêu OpenAI TTS-1-HD, ElevenLabs v2.5 và Google Chirp-3. Thẻ cảm xúc, phong cách và giọng nhân vật có thể hữu ích cho sách nói. Kiểm tra tính năng theo phiên bản.

### Tiến hóa của vocoder

| Thời điểm | Vocoder | Mốc độ trễ trong bài | Đặc tính |
| --- | --- | --- | --- |
| 2016 | WaveNet | Ngoại tuyến | Kết quả mạnh lúc ra mắt. |
| 2018 | WaveRNN | Khoảng thời gian thực | Chất lượng tốt trong cấu hình phù hợp. |
| 2020 | HiFi-GAN | Tới khoảng 100× thời gian thực | Giọng có thể rất tự nhiên. |
| 2022 | BigVGAN | Khoảng 50× thời gian thực | Khái quát sang nhiều giọng và ngôn ngữ. |
| 2024 | SNAC, DAC | Tích hợp mô hình tự hồi quy | Token rời rạc với bitrate thấp. |

Ở hệ đầu cuối, mel có thể là biểu diễn nội bộ hoặc được thay bằng latent và token codec.

### Đánh giá

- **MOS.** Người nghe chấm chất lượng trên thang 1–5. Có giá trị trực tiếp nhưng mất công thu điểm.
- **CMOS.** So cặp A/B. Trong nhiều thiết kế thí nghiệm, cho khoảng tin cậy hẹp hơn với cùng công sức.
- **UTMOS, DNSMOS.** Mô hình dự đoán chất lượng không cần tham chiếu. DNSMOS nhắm tới chất lượng tiếng nói trong thiết lập có nhiễu.
- **CER qua ASR.** Chạy Whisper trên âm thanh sinh và so ký tự với văn bản đầu vào để ước lượng mức dễ hiểu.
- **SECS.** Cosine giữa embedding tiếng nói tham chiếu và đầu ra, dùng để kiểm mức giữ giọng.

| Mô hình | UTMOS | CER qua Whisper | Kích thước |
| --- | --- | --- | --- |
| Thu âm gốc | 4,08 | 1,2% | — |
| F5-TTS | 3,95 | 2,1% | 335 triệu |
| XTTS v2 | 3,81 | 3,5% | 470 triệu |
| VITS | 3,62 | 3,1% | 25 triệu |
| Kokoro v0.19 | 3,87 | 1,8% | 82 triệu |
| Parler-TTS Large | 3,76 | 2,8% | 2,3 tỉ |

Các mốc trên là bảng LibriTTS test-clean được dẫn trong bài, phụ thuộc ASR và cấu hình chấm.

![Tên riêng đọc sai thường liên quan frontend. Ngắt, nhấn và âm sắc còn phụ thuộc mô hình âm học và vocoder.](assets/sp-tts-stack.png)

*Tên riêng đọc sai thường liên quan frontend. Ngắt, nhấn và âm sắc còn phụ thuộc mô hình âm học và vocoder.*

## Thực hành

### Bước 1. Đổi đầu vào sang âm vị

```python
from phonemizer import phonemize
ph = phonemize("Hello world", language="en-us", backend="espeak")
# 'həloʊ wɜːld'
```

Âm vị làm cầu nối giữa chữ viết và cách phát âm. Dùng đúng frontend đã chọn thay vì đưa văn bản chưa chuẩn hóa thẳng vào mô hình đòi âm vị.

### Bước 2. Chạy Kokoro trên CPU

```python
from kokoro import KPipeline
tts = KPipeline(lang_code="a")  # "a" = American English
audio, sr = tts("Please remind me to water the plants at 6 pm.", voice="af_bella")
# audio: float32 tensor, sr=24000
```

Có thể chạy ngoại tuyến sau khi lấy đủ trọng số và phụ thuộc. Mô hình minh họa có khoảng 82 triệu tham số.

### Bước 3. Chạy F5-TTS với giọng tham chiếu

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(
    ref_file="my_voice_5s.wav",
    ref_text="The quick brown fox jumps over the lazy dog.",
    gen_text="Please remind me to water the plants.",
)
```

Đưa đoạn giọng tham chiếu khoảng năm giây kèm bản chép tương ứng để điều kiện hóa âm sắc và ngữ điệu.

### Bước 4. Cấu trúc vocoder HiFi-GAN

Triển khai đầy đủ quá lớn cho một đoạn hướng dẫn, nhưng khung kiến trúc như sau.

```python
class HiFiGAN(nn.Module):
    def __init__(self, mel_channels=80, upsample_rates=[8, 8, 2, 2]):
        super().__init__()
        # 4 upsample blocks, total 256x to go from mel-rate to audio-rate
        ...
    def forward(self, mel):
        return self.blocks(mel)  # -> waveform
```

Huấn luyện kết hợp loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* đối kháng trên cửa sổ ngắn, loss tái tạo mel và loss feature matching. Có thể dùng checkpoint từ repo HiFi-GAN hoặc NVIDIA NeMo.

### Bước 5. Pipeline đầy đủ dưới dạng giả mã

```python
text = "Please remind me at 6 pm."
phones = phonemize(text)
mel = acoustic_model(phones, speaker=alice)      # [T, 80]
wav = vocoder(mel)                                # [T * 256]
soundfile.write("out.wav", wav, 24000)
```

## Áp dụng

| Tình huống | Lựa chọn trong bài |
| --- | --- |
| Trợ lý tiếng Anh đáp trực tiếp | Kokoro trên CPU hoặc XTTS v2 trên GPU. |
| Điều kiện hóa với mẫu giọng năm giây | F5-TTS. |
| Giọng nhân vật thương mại | ElevenLabs v2.5. |
| Đọc sách nói | ElevenLabs v2.5 hoặc XTTS v2 tinh chỉnh. |
| Ngôn ngữ ít dữ liệu | Huấn luyện VITS với 5–20 giờ tiếng đích. |
| Giọng biểu cảm hoặc thẻ cảm xúc | ElevenLabs v2.5 hoặc StyleTTS 2 tinh chỉnh. |

Bài xem F5-TTS là lựa chọn thử về chất lượng và Kokoro về hiệu quả. Tacotron là mốc đối chiếu lịch sử.

## Các lỗi thường gặp

- **Thiếu chuẩn hóa chữ.** “Dr.” có thể là “Doctor” hay “Drive”. “2026” đọc theo năm hay từng chữ số tùy ngữ cảnh. Chuẩn hóa trước phonemizer.
- **Tên riêng ngoài từ vựng.** Thêm fallback grapheme-to-phoneme và có thể dùng từ điển phát âm riêng.
- **Clipping.** Lệch chuẩn hóa mel có thể làm vocoder vượt ±1,0. Kiểm tra biên độ đầu ra trước khi ghi, và dùng `np.clip(wav, -1, 1)` ở khâu ghi nếu cần.
- **Lệch tần số.** Kokoro thường xuất 24 kHz. Nếu khâu sau cần 16 kHz, giảm mẫu với lọc phù hợp.

## Đầu ra của bài

Lưu mẫu tại `outputs/skill-tts-designer.md` để chọn pipeline theo giọng, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và ngôn ngữ.

```markdown
---
name: tts-designer
description: Chọn mô hình TTS, giọng, phạm vi chuẩn hóa và phép đo theo ngôn ngữ, phong cách và độ trễ.
version: 1.0.0
phase: 6
lesson: 07
tags: [audio, tts, speech-synthesis]
---

Với ngôn ngữ, kiểu giọng, độ trễ, CPU/GPU, giấy phép, miền, mật độ từ ngoài vocab và dấu câu, hãy trả về:
1. Mô hình. Kokoro, XTTS v2, F5-TTS, VITS, StyleTTS 2 hoặc API thương mại. Nêu lý do một câu.
2. Frontend. Chuẩn hóa số, ngày, URL; phonemizer eSpeak NG hay g2p-en; cơ chế dự phòng với từ mới.
3. Giọng. Tên giọng có sẵn hoặc yêu cầu mẫu về thời lượng, nhiễu và giọng địa phương.
4. Chất lượng. UTMOS, CER qua Whisper và SECS nếu sao chép giọng.
5. Kiểm thử. 20 phát ngôn gồm số, từ đồng hình, tên riêng và câu dài.
Triển khai kèm chuẩn hóa chữ. Sao chép giọng cần sự đồng ý và dấu nhận biết. Kiểm tra ngôn ngữ được hỗ trợ của checkpoint Kokoro trước triển khai.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/07-text-to-speech/outputs/skill-tts-designer.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để tạo từ điển âm vị nhỏ, ước lượng thời lượng âm vị và in lịch khung “mel” giả lập.
2. **Vừa.** Cài Kokoro, sinh cùng câu với `af_bella` và `am_adam`. So thời lượng và chất lượng nghe.
3. **Khó.** Thu năm giây giọng của chính mình. Dùng F5-TTS với mẫu này rồi báo SECS giữa bản tham chiếu và đầu ra.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Phoneme | Âm vị | Đơn vị âm trừu tượng, hệ tiếng Anh ARPAbet cơ bản có khoảng 39. |
| Duration predictor | Ước lượng độ dài âm | Cho số khung theo âm vị trong mô hình không tự hồi quy. |
| Vocoder | Biểu diễn sang dạng sóng | Khâu sinh mẫu âm thanh từ mel hoặc biểu diễn trung gian. |
| HiFi-GAN | Vocoder GAN | Phương án phổ biến từ 2020. |
| MOS | Điểm nghe trung bình | Trung bình chấm 1–5 của người nghe. |
| SECS | Độ tương đồng giọng | Cosine của embedding đầu ra và giọng đích. |
| F5-TTS | TTS flow matching | Hỗ trợ điều kiện hóa giọng zero-shot. |
| Kokoro | TTS nhẹ cho CPU | Mô hình 82 triệu tham số theo thẻ mô hình. |

## Đọc thêm

- [Shen et al. (2017). Tacotron 2](https://arxiv.org/abs/1712.05884) · Baseline seq2seq Tacotron 2.  
- [Kim, Kong, Son (2021). VITS](https://arxiv.org/abs/2106.06103) · TTS đầu cuối dựa trên flow.  
- [Chen et al. (2024). F5-TTS](https://arxiv.org/abs/2410.06885) · Kiến trúc F5-TTS và huấn luyện.  
- [Kong, Kim, Bae (2020). HiFi-GAN](https://arxiv.org/abs/2010.05646) · Vocoder GAN HiFi-GAN.  
- [Kokoro-82M on HuggingFace](https://huggingface.co/hexgrad/Kokoro-82M) · Thẻ mô hình Kokoro nhẹ chạy CPU.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/speaker-recognition-verification) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/voice-cloning-conversion)
