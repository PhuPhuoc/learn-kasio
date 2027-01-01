---
schema: 1
id: audio-transformers-whisper
legacyId: phase-07-transformers-deep-dive/10-audio-transformers-whisper
title: Transformer âm thanh — Kiến trúc Whisper
order: 10
numLabel: "10"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 07, bài 05 (Transformer đầy đủ), bài 08 (Encoder–Decoder) và bài 09 (ViT)
summary: Spectrogram thể hiện tần số theo thời gian. Whisper mã hóa chuỗi khung
  log-mel và dùng decoder transformer để sinh chữ hoặc timestamp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/10-audio-transformers-whisper/docs/en.md
---

## Vấn đề

Trước Whisper, wav2vec 2.0 và HuBERT dùng biểu diễn tiếng nói học tự giám sát rồi tinh chỉnh đầu ASR. Cách này cho chất lượng tốt, nhưng cần quy trình dữ liệu và tinh chỉnh theo miền hoặc ngôn ngữ. Whisper năm 2022 chọn ba hướng.

1. **Dữ liệu giám sát yếu quy mô lớn.** Công trình gốc huấn luyện trên 680.000 giờ cặp âm thanh–văn bản từ web, gồm nhiều ngôn ngữ, không đòi nhãn âm vị.
2. **Một mô hình nhiều tác vụ.** Dùng tiền tố đặc biệt cho phiên âm, dịch, nhận diện ngôn ngữ, dấu không có tiếng nói và timestamp.
3. **Transformer encoder–decoder.** Encoder đọc log-mel, decoder sinh token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* chữ tự hồi quy. Pipeline ASR này không dùng vocoder, CTC hay HMM.

Large-v3 là baseline thường thử khi cần đa ngôn ngữ và bản thu có nhiễu hoặc nhiều giọng địa phương.

## Khái niệm

```mermaid
flowchart TD
    X["Audio mono 16 kHz"] --> M["Log-mel theo cửa sổ 30 giây"]
    M --> C["Hai lớp Conv1D"]
    C --> E["Transformer encoder"]
    T["Tiền tố ngôn ngữ và tác vụ"] --> D["Decoder"]
    E -->|"K/V qua cross-attention"| D
    D --> Y["Chữ và timestamp tùy chọn"]
```

### Bước 1 — Đổi tần số và chia cửa sổ

Đưa audio về 16 kHz. Cắt hoặc đệm để xử lý theo cửa sổ 30 giây. Với bước 10 ms có khoảng 3.000 khung. Các Whisper đời đầu dùng 80 ô mel, còn Large-v3 và Large-v3-turbo dùng 128. [Thẻ Whisper Large-v3 của OpenAI](https://huggingface.co/openai/whisper-large-v3)

### Bước 2 — Hai lớp tích chập đầu vào

Hai Conv1D kích thước kernel 3, lớp đầu stride 1 và lớp sau stride 2. Khoảng 3.000 khung mel giảm còn 1.500 vị trí, giảm độ dài chuỗi encoder.

### Bước 3 — Encoder

Chồng các tầng self-attention và FFN GELU lên tín hiệu vị trí sinusoidal. Bản Medium có 24 tầng và chiều 1.024. Bản Large có 32 tầng và chiều 1.280, cho tensor khoảng `(1500,1280)` với một cửa sổ.

### Bước 4 — Decoder

Decoder có self-attention nhân quả và cross-attention tới encoder. Các biến thể thường chia sẻ kích thước biểu diễn với encoder, nhưng Turbo rút số tầng decoder. Đầu ra dùng từ vựng BPE và token đặc biệt cho tiếng nói.

### Bước 5 — Token điều khiển

Ví dụ đầu phiên âm tiếng Anh có timestamp:

```
<|startoftranscript|>  <|en|>  <|transcribe|>  <|0.00|>
```

Ví dụ đầu dịch tiếng Pháp sang tiếng Anh:

```
<|startoftranscript|>  <|fr|>  <|translate|>   <|0.00|>
```

Tiền tố cho biết tác vụ, ngôn ngữ và chế độ thời gian. Token thời gian `<|0.00|>` minh họa đầu ra tại mốc đầu; khi xây prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* thật, dùng tokenizer *(chú thích: công cụ chia văn bản thành token)* và quy tắc của bộ giải mã. Vị trí timestamp được sinh không phải khi nào cũng là thành phần bắt buộc của tiền tố.

### Bước 6 — Đầu ra

Có thể dùng beam width 5 và ngưỡng log-xác suất trong giải mã khi cấu hình phù hợp. Timestamp biểu diễn trên lưới mỗi 0,02 giây. Dùng `<|notimestamps|>` nếu muốn chế độ chỉ chữ.

### Các cỡ Whisper

| Mô hình | Tham số | Tầng encoder | $d_{\rm model}$ | Đầu attention | VRAM fp16 tham khảo |
| --- | ---: | ---: | ---: | ---: | --- |
| Tiny | 39M | 4 | 384 | 6 | ~1 GB |
| Base | 74M | 6 | 512 | 8 | ~1 GB |
| Small | 244M | 12 | 768 | 12 | ~2 GB |
| Medium | 769M | 24 | 1.024 | 16 | ~5 GB |
| Large | 1.550M | 32 | 1.280 | 20 | ~10 GB |
| Large-v3 | 1.550M | 32 | 1.280 | 20 | ~10 GB |
| Large-v3-turbo | 809M | 32 | 1.280 | 20 | ~6 GB, decoder còn bốn tầng |

Turbo (2024) giảm từ 32 tầng decoder còn 4. Bài dùng mốc tăng tốc khoảng tám lần và chênh WER nhỏ để minh họa lợi ích giảm số bước decoder. Đo lại với phần cứng, batching và beam của mình.

### Giới hạn vận hành

- Whisper trả văn bản và timestamp, nhãn người nói cần mô hình diarization như pyannote.
- Cửa sổ chuẩn dài 30 giây. Streaming dùng wrapper, cửa sổ gối, VAD hoặc cơ chế giữ kết quả từng phần.
- Khi phiên âm dài, chia và ghép khúc ở tầng ngoài. Ngữ cảnh truyền giữa các cửa sổ phụ thuộc runtime và cài đặt.

### Bản đồ ứng dụng

| Tác vụ | Lựa chọn trong bài | Ghi chú |
| --- | --- | --- |
| ASR tiếng Anh | Whisper Turbo, Moonshine | Moonshine hướng đến thiết bị biên. |
| ASR đa ngôn ngữ | Whisper Large-v3 | Kiểm độ phủ tiếng đích và miền thu. |
| Giả streaming hoặc chia khúc | faster-whisper + VAD | Đo tới bản chép từng phần và bản cuối. |
| TTS | Piper, XTTS-v2, Kokoro | Hệ sinh tiếng nói riêng, không dùng Whisper làm vocoder. |
| Mô hình có audio và chữ | AudioLM, SeamlessM4T | Ví dụ về học trên biểu diễn audio và ngôn ngữ. |

![Lớp tích chập thứ hai stride 2 giảm chuỗi 3.000 còn khoảng 1.500 vị trí encoder.](assets/n5-mel-decode.png)

*Lớp tích chập thứ hai stride 2 giảm chuỗi 3.000 còn khoảng 1.500 vị trí encoder.*

## Thực hành

`code/main.py` minh họa frontend đặc trưng và định dạng tiền tố. Không huấn luyện Whisper trong bài.

### Bước 1. Tạo tín hiệu thử

Tạo tín hiệu sin thử 440 Hz một giây ở 16 kHz, gồm 16.000 mẫu.

### Bước 2. Đặc trưng theo khung đơn giản hóa

Spectrogram mel đầy đủ cần FFT và bộ lọc mel. Code bên dưới dùng năng lượng mỗi khung để minh họa cách chuẩn bị chuỗi mà không cần `librosa`.

```python
def frame_signal(x, frame_size=400, hop=160):
    frames = []
    for start in range(0, len(x) - frame_size + 1, hop):
        frames.append(x[start:start + frame_size])
    return frames
```

Cửa sổ 25 ms, bước 10 ms. Năng lượng một khung chỉ là đại lượng minh họa cho nhiều ô mel thật.

### Bước 3. Đệm hoặc cắt về 30 giây

Chuẩn hóa đầu vào về khoảng 3.000 khung đối với cửa sổ encoder. Khi dùng bản thật, theo đúng cách đệm và tính log-mel của checkpoint.

### Bước 4. Dựng tiền tố

```python
def whisper_prompt(lang="en", task="transcribe", timestamps=True):
    tokens = ["<|startoftranscript|>", f"<|{lang}|>", f"<|{task}|>"]
    if not timestamps:
        tokens.append("<|notimestamps|>")
    return tokens
```

Đoạn code minh họa ngôn ngữ, tác vụ và cờ timestamp. Xác nhận token trong tokenizer vì tiền tố thật có thể có độ dài khác nhau tùy lựa chọn.

## Áp dụng

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe("meeting.wav", language="en", task="transcribe")
print(result["text"])
print(result["segments"][0]["start"], result["segments"][0]["end"])
```

Một runtime khác tương thích kiểu sử dụng:

```python
from faster_whisper import WhisperModel
model = WhisperModel("large-v3-turbo", compute_type="int8_float16")
segments, info = model.transcribe("meeting.wav", vad_filter=True)
for s in segments:
    print(f"{s.start:.2f} - {s.end:.2f}: {s.text}")
```

Thử Whisper khi cần ASR đa ngôn ngữ, khả năng chịu nhiễu và baseline nghiên cứu nhanh. Cân nhắc Moonshine hoặc streaming ASR chuyên biệt cho thiết bị biên, trợ lý dưới 200 ms và kết quả từng phần. Ghép pyannote nếu cần biết người nói.

## Đầu ra của bài

Lưu mẫu ở `outputs/skill-asr-configurator.md` để chọn mô hình ASR, giải mã và tiền xử lý.

```markdown
---
name: asr-configurator
description: Chọn biến thể ASR, runtime, tiền xử lý và giải mã theo độ trễ cùng chất lượng.
version: 1.0.0
phase: 7
lesson: 10
tags: [transformers, whisper, asr, speech]
---

Với phiên âm, dịch, streaming hay chạy tại thiết bị, và ngôn ngữ, nhiễu, giọng địa phương, thời lượng và độ trễ, hãy trả về:
1. Model. faster-whisper Large-v3-turbo, Whisper Large-v3, Medium, Moonshine Base hoặc distil-whisper. Nêu một lý do theo miền và thiết bị.
2. Kiểu tính. Chọn int8 cho CPU khi phù hợp, fp16 hoặc int8_float16 trên thiết bị hỗ trợ, fp32 để đối chiếu. Báo RAM/VRAM.
3. Giải mã. Beam width, ví dụ 5 khi offline hoặc 1 để đo streaming nhanh; temperature fallback, ngưỡng log-prob, ngưỡng không lời và VAD.
4. Chia khúc. Cửa sổ 30 giây hoặc thử khúc 10 giây gối 2 giây, có phân đoạn theo VAD. Ghi quy tắc ghép phần trùng.
5. Hậu xử lý. Căn chỉnh từ bằng WhisperX, chỉnh dấu câu và diarization qua pyannote theo yêu cầu.
So Whisper tham chiếu với faster-whisper trên cùng giải mã và phần cứng. Khi streaming không dùng VAD, ghi lý do và đo lỗi trên im lặng. Rà giả định một người nói nếu âm thanh có nhiều giọng.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/10-audio-transformers-whisper/outputs/skill-asr-configurator.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`. Kiểm số khung gần 100 cho một giây và gần 3.000 cho 30 giây ở 16 kHz, bước 10 ms. Nếu không đệm biên, chấp nhận chênh lệch vài khung theo cửa sổ.
2. **Vừa.** Tự viết log-mel với `numpy.fft`. So phần mel 80 ô với `librosa.feature.melspectrogram(n_mels=80)` khi dùng cùng cửa sổ, công suất, đệm và bộ lọc; áp cùng log để so log-mel.
3. **Khó.** Chia audio thành cửa sổ 10 giây gối nhau 2 giây. Chạy Whisper từng khúc và gộp chữ. So WER với việc đưa tệp podcast năm phút vào pipeline một lần, dùng chung tham chiếu.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Mel spectrogram | Phổ thời gian–mel | Ma trận năng lượng theo ô mel và thời gian. |
| Log-mel | Đầu vào kiểu Whisper | Phổ mel biến đổi log và chuẩn hóa theo checkpoint. |
| Frame | Khung thời gian | Cửa sổ mẫu, ví dụ 25 ms dịch 10 ms. |
| Task token | Token tác vụ | Điều khiển cách chép lời, dịch, ngôn ngữ và thời gian. |
| VAD | Phát hiện có lời | Đánh dấu khúc nên đưa vào ASR. |
| CTC | Loss căn chỉnh tự động | Một họ mục tiêu ASR khác với loss sinh token của Whisper. |
| Whisper Turbo | Encoder lớn, decoder ngắn | Dùng encoder Large-v3 với decoder bốn tầng. |
| faster-whisper | Runtime CTranslate2 | Cài đặt ASR hỗ trợ lượng tử hóa và batch. |

## Đọc thêm

- [Radford et al. (2022). Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) · Bài báo Whisper gốc.  
- [OpenAI Whisper repo](https://github.com/openai/whisper) · Mã tham chiếu encoder, Conv1D và decoder.  
- [OpenAI Whisper — `whisper/decoding.py`](https://github.com/openai/whisper/blob/main/whisper/decoding.py) · Beam search, task token và timestamp.  
- [Baevski et al. (2020). wav2vec 2.0: A Framework for Self-Supervised Learning of Speech Representations](https://arxiv.org/abs/2006.11477) · wav2vec 2.0 và biểu diễn tự giám sát.  
- [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) · Runtime faster-whisper.  
- [Jia et al. (2024). Moonshine: Speech Recognition for Live Transcription and Voice Commands](https://arxiv.org/abs/2410.15608) · ASR chạy trên thiết bị Moonshine.  
- [HuggingFace blog — "Fine-Tune Whisper For Multilingual ASR with 🤗 Transformers"](https://huggingface.co/blog/fine-tune-whisper) · Cách tinh chỉnh Whisper đa ngôn ngữ.  
- [HuggingFace `modeling_whisper.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/whisper/modeling_whisper.py) · Mã Whisper trong Hugging Face Transformers.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/vision-transformers) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/mixture-of-experts)
