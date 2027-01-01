---
schema: 1
id: audio-fundamentals
legacyId: phase-06-speech-and-audio/01-audio-fundamentals
title: Nền tảng âm thanh — Dạng sóng, lấy mẫu và biến đổi Fourier
order: 1
numLabel: "01"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 01, bài 06 (Vector và ma trận ) và bài 14 (Phân phối xác suất )
summary: Dạng sóng là tín hiệu thô, spectrogram là biểu diễn theo thời gian và
  tần số, còn đặc trưng mel thuận tiện cho học máy. Nắm lấy mẫu và Fourier là
  bước đầu để hiểu một pipeline ASR hoặc TTS.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/01-audio-fundamentals/docs/en.md
---

## Vấn đề

Micro thu tín hiệu áp suất theo thời gian, trong khi mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* nhận tensor. Ở giữa là một loạt quy ước dễ sai âm thầm. Quá trình huấn luyện vẫn chạy nhưng WER có thể tăng gấp đôi, tiếng tổng hợp bị rè hoặc hệ sao chép giọng học đặc tính của micro thay cho đặc tính của người nói.

Khi dò lỗi hệ thống tiếng nói, hãy hỏi ba câu.

1. Dữ liệu được thu ở tần số lấy mẫu nào và mô hình yêu cầu tần số nào?
2. Tín hiệu có lẫn phổ do lấy mẫu không?
3. Khâu đang xét làm việc trên mẫu thô hay trên một biểu diễn tần số?

Xử lý đúng ba điểm này giúp các bước sau của Phase 06 dễ kiểm chứng. Sai từ đầu có thể làm hỏng cả kết quả của một mô hình ASR lớn.

## Khái niệm

```mermaid
flowchart TD
    P["Áp suất âm theo thời gian"] --> S["ADC lấy mẫu và lượng tử hóa"]
    S --> W["Dạng sóng số"]
    W --> F["FFT toàn đoạn"]
    W --> T["Cắt khung và FFT từng khung"]
    F --> B["Các ô tần số"]
    T --> M["Spectrogram theo thời gian"]
```

**Dạng sóng (waveform).** Với một kênh đã chuẩn hóa, đây là mảng số thực một chiều trong `[-1.0, 1.0]`, đánh chỉ số bằng số thứ tự mẫu. Đổi sang giây bằng `t = n / sr`. Đoạn 10 giây ở 16 kHz có 160.000 mẫu.

**Tần số lấy mẫu (sr).** Số mẫu trong mỗi giây. Bảng ghi các mức thường gặp được nêu trong bài.

| Tần số | Ứng dụng |
| --- | --- |
| 8 kHz | Điện thoại, VoIP đời cũ. Nyquist ở 4 kHz làm mất một phần phổ phụ âm, bất lợi cho ASR khi có nguồn rộng băng hơn. |
| 16 kHz | Mức phổ biến cho ASR, chẳng hạn Whisper, Parakeet và SeamlessM4T v2. |
| 22,05 kHz | Huấn luyện vocoder của một số mô hình TTS trước đây. |
| 24 kHz | Nhiều hệ TTS hiện đại như Kokoro, F5-TTS và xTTS v2. |
| 44,1 kHz | CD và sản xuất âm nhạc. |
| 48 kHz | Phim, âm thanh chuyên nghiệp và TTS độ trung thực cao. Bản gốc nêu VALL-E 2 và NaturalSpeech 3 trong nhóm này. |

**Nyquist–Shannon.** Tần số Nyquist là `sr/2`. Các thành phần dưới mốc này có thể được biểu diễn không nhập nhằng nếu tín hiệu được giới hạn băng phù hợp. Năng lượng trên mốc sẽ gập vào tần số thấp hơn, tạo *aliasing* hay lẫn phổ. Lọc thông thấp trước khi giảm tần số lấy mẫu.

**Độ sâu bit.** PCM 16 bit có dấu có miền từ −32.768 đến 32.767 và thường dùng để trao đổi tệp. PCM 24 bit phổ biến trong âm nhạc, số thực 32 bit tiện cho DSP nội bộ. Thư viện như `soundfile` có thể đọc PCM int16 rồi đưa ra mảng số thực đã chuẩn hóa.

**Biến đổi Fourier.** Có thể phân rã dãy hữu hạn thành các thành phần hình sin. DFT nhận `N` mẫu và trả `N` hệ số phức. Ô `k` tương ứng `k · sr / N` Hz theo quy ước chỉ số. Độ lớn phản ánh biên độ thành phần, góc cho pha.

**FFT.** Thuật toán tính DFT nhanh. FFT cơ số 2 có độ phức tạp `O(N log N)` khi `N` là lũy thừa của 2. Với FFT 1.024 mẫu ở 16 kHz, khoảng cách giữa hai ô là 15,625 Hz. Phổ một phía có 513 ô nếu tính cả DC và ô Nyquist 8 kHz.

**Chia khung và áp cửa sổ.** Để biết phổ thay đổi ra sao theo thời gian, chia dạng sóng thành các khung chồng nhau, thường dài 25 ms với bước 10 ms. Nhân từng khung với cửa sổ Hann hoặc Hamming để làm dịu biên rồi tính FFT. Đó là biến đổi Fourier thời gian ngắn (STFT), chủ đề tiếp theo của bài 02.

![Công thức mel nén quãng tần số cao, dù hai cặp điểm đều cách nhau đúng 1.000 Hz.](assets/mel-scale.png)

*Công thức mel nén quãng tần số cao, dù hai cặp điểm đều cách nhau đúng 1.000 Hz.*

## Thực hành

### Bước 1. Đọc đoạn âm thanh và vẽ dạng sóng

`code/main.py` dùng mô-đun `wave` trong thư viện chuẩn để bản demo chạy được mà không cài thêm gói. Khi triển khai có thể dùng `soundfile` hoặc `torchaudio.load`. Cả hai cung cấp dạng sóng và tần số lấy mẫu.

```python
import soundfile as sf
waveform, sr = sf.read("clip.wav", dtype="float32")  # shape (T,), sr=int
```

### Bước 2. Tự tạo tín hiệu hình sin

```python
import math

def sine(freq_hz, sr, seconds, amp=0.5):
    n = int(sr * seconds)
    return [amp * math.sin(2 * math.pi * freq_hz * i / sr) for i in range(n)]
```

Một tín hiệu hình sin 440 Hz (nốt La chuẩn) dài một giây ở 16 kHz có 16.000 mẫu. Có thể ghi PCM 16 bit qua `wave.open(..., "wb")`.

### Bước 3. Tự tính DFT

```python
def dft(x):
    N = len(x)
    out = []
    for k in range(N):
        re = sum(x[n] * math.cos(-2 * math.pi * k * n / N) for n in range(N))
        im = sum(x[n] * math.sin(-2 * math.pi * k * n / N) for n in range(N))
        out.append((re, im))
    return out
```

Độ phức tạp `O(N²)` đủ để xác minh kết quả với `N=256`. Dùng `numpy.fft.rfft` hoặc `torch.fft.rfft` cho dữ liệu thực tế.

### Bước 4. Tìm tần số trội

Đỉnh độ lớn ở chỉ số `k_star` ánh xạ sang `k_star * sr / N` Hz. Với tín hiệu 440 Hz, đỉnh gần `440 * N / sr`. Nếu tần số rơi đúng tâm một ô, công thức cho chỉ số chính xác.

### Bước 5. Quan sát aliasing

Lấy mẫu tín hiệu 7 kHz ở 10 kHz, với Nyquist là 5 kHz. Thành phần 7 kHz gập xuống `10 − 7 = 3 kHz`. FFT của dãy đã lấy mẫu vì thế cho đỉnh ở 3 kHz. Đây là lý do đặt bộ lọc chống lẫn phổ trước ADC hoặc trước khi giảm mẫu, và dùng lọc tái tạo khi cần ở đầu ra DAC.

## Áp dụng

| Tác vụ | Công cụ | Lý do |
| --- | --- | --- |
| Đọc và ghi WAV, FLAC, OGG | `soundfile` (bọc libsndfile) | Nhanh, ổn định, có thể chọn đầu ra float32. |
| Đổi tần số lấy mẫu | `torchaudio.transforms.Resample` hoặc `librosa.resample` | Có lọc chống lẫn phổ. |
| STFT và mel | `torchaudio` hoặc `librosa` | Công cụ xử lý đặc trưng thông dụng, có lựa chọn trong hệ PyTorch. |
| Luồng thời gian thực | `sounddevice` hoặc `pyaudio` | Giao diện PortAudio đa nền tảng. |
| Kiểm tra tệp | `ffprobe` hoặc `soxi` | CLI nhanh, cho tần số, số kênh và codec. |

Ưu tiên khớp tần số lấy mẫu trước. Whisper thường nhận mono float32 ở 16 kHz tại tầng xử lý dạng sóng. Đưa thẳng stereo 44,1 kHz vào mà bỏ chuyển đổi có thể tạo lỗi trông giống lỗi mô hình.

## Đầu ra của bài

Lưu mẫu sau ở `outputs/skill-audio-loader.md`. Mẫu kiểm tra đầu vào so với yêu cầu của mô hình và lên kế hoạch đổi tần số lấy mẫu.

```markdown
---
name: audio-loader
description: Kiểm tra tệp âm thanh theo yêu cầu của mô hình đích và lập kế hoạch đổi tần số lấy mẫu đúng cách.
version: 1.0.0
phase: 6
lesson: 01
tags: [audio, speech, preprocessing]
---

Với thông tin tệp âm thanh (đường dẫn, số kênh, tần số lấy mẫu, độ sâu bit, codec) và yêu cầu của mô hình đích (ASR, TTS hoặc phân loại), hãy trả về:
1. Sai lệch. Liệt kê các mục không khớp, gồm tần số, số kênh, thời lượng tối thiểu và kiểm tra clipping.
2. Kế hoạch đổi tần số. Tần số nguồn và đích, thư viện (`torchaudio.transforms.Resample` hoặc `librosa.resample`) và kiểu lọc chống lẫn phổ.
3. Kênh âm thanh. Chọn lấy trung bình hoặc chỉ lấy kênh trái khi trộn mono. Giữ đa kênh nếu mô hình hỗ trợ.
4. Chuẩn hóa. Chọn peak hoặc RMS, mức đích dBFS và cơ chế kiểm clipping.
5. Đoạn Python kiểm chứng. Nạp tệp, chạy biến đổi và xác nhận tần số đích, kiểu dữ liệu, số kênh, khoảng giá trị.
Lọc chống lẫn phổ trước khi giảm tần số. Dùng lọc tái tạo nếu tăng hơn hai lần. Đánh dấu đầu vào có giá trị đỉnh vượt ±0,999 hoặc độ lệch DC vượt ±0,01.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/01-audio-fundamentals/outputs/skill-audio-loader.md)

## Bài tập

1. **Dễ.** Trộn các sóng sin 220, 440 và 880 Hz thành tín hiệu dài một giây ở 16 kHz. Tính DFT và xác nhận ba đỉnh nằm ở các ô dự đoán.
2. **Vừa.** Thu giọng mình ba giây thành WAV ở 48 kHz. Giảm xuống 16 kHz bằng `torchaudio.transforms.Resample` có lọc chống lẫn phổ. Lặp lại từ nguồn bằng cách lấy một trong mỗi ba mẫu. Tính FFT của cả hai và tìm vùng xuất hiện aliasing.
3. **Khó.** Tự triển khai STFT bằng `math` và DFT ở bước 3. Dùng khung 400 mẫu, bước 160 mẫu và Hann. Vẽ độ lớn bằng `matplotlib.pyplot.imshow` để thu được spectrogram của bài 02.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Sample rate | Số mẫu mỗi giây | Tần số ADC đo tín hiệu, tính bằng Hz. |
| Nyquist | Biên tần số | `sr/2`, phía trên biên xảy ra gập phổ. |
| Bit depth | Độ phân giải mỗi mẫu | Int16 có 65.536 mức. Float32 có 24 bit độ chính xác phần định trị, tính cả bit ẩn. |
| DFT | Fourier cho dãy | Đổi `N` mẫu thành `N` hệ số tần số phức. |
| FFT | DFT nhanh | `O(N log N)` với các thuật toán phổ biến, bản cơ số 2 dùng `N` là lũy thừa của 2. |
| Bin | Ô tần số | Ô `k` ứng với `k · sr / N` Hz, độ phân giải `sr / N`. |
| STFT | Cách tạo spectrogram | FFT theo thời gian trên từng khung đã áp cửa sổ. |
| Aliasing | Tần số bị gập | Năng lượng trên Nyquist xuất hiện ở các ô thấp hơn sau lấy mẫu. |

## Đọc thêm

- [Shannon (1949). Communication in the Presence of Noise](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf) · Bài báo nền tảng của định lý lấy mẫu.  
- [Smith — The Scientist and Engineer's Guide to Digital Signal Processing](https://www.dspguide.com/ch8.htm) · Giáo trình DSP chuẩn và miễn phí.  
- [librosa docs — audio primer](https://librosa.org/doc/latest/auto_tutorials/index.html) · Hướng dẫn thực hành xử lý âm thanh kèm code.  
- [Heinrich Kuttruff — Room Acoustics (6th ed.)](https://www.taylorfrancis.com/books/mono/10.1201/9781315372150/room-acoustics-heinrich-kuttruff) · Vì sao tín hiệu thực tế phức tạp hơn sóng sin lý tưởng.  
- [Steve Eddins — FFT Interpretation notebook](https://blogs.mathworks.com/steve/2020/03/30/fft-spectrum-and-spectral-densities/) · Cách đọc phổ FFT và ý nghĩa các ô tần số.

---

[Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/spectrograms-mel-features)
