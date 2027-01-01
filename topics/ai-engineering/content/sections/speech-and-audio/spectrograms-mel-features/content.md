---
schema: 1
id: spectrograms-mel-features
legacyId: phase-06-speech-and-audio/02-spectrograms-mel-features
title: Spectrogram, thang mel và đặc trưng âm thanh
order: 2
numLabel: "02"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 06, bài 01 (Nền tảng âm thanh)
summary: Đặc trưng quyết định mô hình nhìn thấy gì. Spectrogram biểu diễn phổ
  thay đổi theo thời gian, còn thang mel bố trí các dải tần gần hơn với cảm nhận
  cao độ của người.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/02-spectrograms-mel-features/docs/en.md
---

## Vấn đề

Một đoạn 10 giây ở 16 kHz là 160.000 số thực trong `[-1,1]`. Quan hệ trực tiếp giữa từng giá trị với nhãn như “chó sủa” hoặc “từ cat” rất yếu. Tín hiệu thô chứa thông tin, nhưng hai âm vị giống nhau nói cách nhau 100 ms tạo ra hai dãy mẫu ở vị trí khác nhau.

Spectrogram bỏ bớt chi tiết thời gian ít quan trọng cho cảm nhận, như dao động ở cấp micro giây, và giữ lại tần số nào có năng lượng lớn trong từng cửa sổ khoảng 10–25 ms. Mel spectrogram còn biến đổi trục tần số theo cảm nhận cao độ. Hai quãng 100–200 Hz và 1.000–2.000 Hz có cùng tỉ lệ 2:1. Thang mel dành độ phân giải khác nhau cho các vùng phổ, vì vậy trở thành đặc trưng quan trọng trong xử lý tiếng nói từ thập niên 2010.

## Khái niệm

```mermaid
flowchart TD
    S["Dạng sóng"] --> W["Chia khung và áp Hann"]
    W --> F["FFT từng khung"]
    F --> A["Phổ độ lớn hoặc công suất"]
    A --> B["Tổng có trọng số theo bộ lọc mel"]
    B --> L["Log-mel"]
    L --> C["DCT-II và giữ hệ số MFCC"]
```

**STFT (Short-Time Fourier Transform).** Chia dạng sóng thành các khung gối nhau. Ở 16 kHz, cửa sổ 25 ms và bước 10 ms tương ứng 400 và 160 mẫu. Nhân từng khung với Hann (hoặc dùng Hamming với đánh đổi khác), tính FFT rồi xếp các phổ độ lớn thành ma trận *(chú thích: bảng số xếp theo hàng và cột)* `(n_frames, n_freq_bins)`.

**Log độ lớn.** Biên độ có thể trải qua năm đến sáu bậc độ lớn. Dùng `log(|X| + 1e-6)` hoặc `20 * log10(|X|)` để nén dải động. Chọn đúng quy ước độ lớn hoặc công suất của mô hình.

**Thang mel.** Đổi tần số $f $ Hz sang $ m=2595\log_{10}(1+f/700)$. Gần tuyến tính ở vùng thấp và gần logarit ở vùng cao. 80 ô mel trong dải 0–8 kHz là cấu hình ASR thường gặp.

**Bộ lọc mel.** Các bộ lọc tam giác đặt cách đều trên trục mel. Mỗi bộ lọc cộng có trọng số một nhóm ô FFT kề nhau. Nhân ma trận phổ với ma trận bộ lọc để lấy mel spectrogram.

**Log-mel spectrogram.** Ví dụ `log(mel_spec + 1e-10)`. Đây là họ đặc trưng mà Whisper, Parakeet và SeamlessM4T dùng. Số ô và chuẩn hóa cụ thể phụ thuộc checkpoint.

**MFCC.** Áp DCT loại II lên log-mel rồi giữ các hệ số đầu, thường là 13. Phép này nén và giảm tương quan đặc trưng. MFCC từng chiếm ưu thế đến khoảng 2015 trước khi CNN và transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* khai thác log-mel trực tiếp. Vẫn gặp trong nhận dạng người nói, như một số hệ x-vector và ECAPA.

**Đánh đổi độ phân giải.** Cửa sổ dài cho phân giải tần số tốt hơn nhưng giảm khả năng định vị theo thời gian. Bản gốc gợi ý cửa sổ/bước 25/10 ms cho tiếng nói, 50/12,5 ms cho nhạc và 5/2 ms cho âm khởi phát ngắn như tiếng trống hay phụ âm tắc.

![Khung gối nhau lấy phổ cục bộ. Dải sáng trong spectrogram đi lên khi tần số tín hiệu tăng.](assets/spectrogram-window.png)

*Khung gối nhau lấy phổ cục bộ. Dải sáng trong spectrogram đi lên khi tần số tín hiệu tăng.*

## Thực hành

### Bước 1. Chia khung dạng sóng

```python
def frame(signal, frame_len, hop):
    n = 1 + (len(signal) - frame_len) // hop
    return [signal[i * hop : i * hop + frame_len] for i in range(n)]
```

Đoạn 10 giây ở 16 kHz cho 998 khung nếu `frame_len=400`, `hop=160` và không đệm biên.

### Bước 2. Cửa sổ Hann

```python
import math

def hann(N):
    return [0.5 * (1 - math.cos(2 * math.pi * n / (N - 1))) for n in range(N)]
```

Nhân từng phần tử trước FFT để giảm rò rỉ phổ do cắt khung ở chỗ biên có biên độ khác 0.

### Bước 3. Độ lớn STFT

```python
def stft_magnitude(signal, frame_len=400, hop=160):
    win = hann(frame_len)
    frames = frame(signal, frame_len, hop)
    return [magnitudes(dft([w * s for w, s in zip(win, f)])) for f in frames]
```

Trong hệ thực tế dùng `torch.stft` hoặc `librosa.stft` để tính FFT vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa. Vòng lặp của bài nhằm minh họa, với đoạn ngắn trong `code/main.py`. Đoạn rời cần `dft` từ bài 01 và hàm `magnitudes` tính độ lớn của hệ số phức. Khi ghép với bộ lọc mel một phía ở bước sau, giữ `n_fft // 2 + 1` ô đầu.

### Bước 4. Bộ lọc mel

```python
def hz_to_mel(f):
    return 2595.0 * math.log10(1.0 + f / 700.0)

def mel_to_hz(m):
    return 700.0 * (10 ** (m / 2595.0) - 1)

def mel_filterbank(n_mels, n_fft, sr, fmin=0, fmax=None):
    fmax = fmax or sr / 2
    mels = [hz_to_mel(fmin) + (hz_to_mel(fmax) - hz_to_mel(fmin)) * i / (n_mels + 1)
            for i in range(n_mels + 2)]
    hzs = [mel_to_hz(m) for m in mels]
    bins = [int(h * n_fft / sr) for h in hzs]
    fb = [[0.0] * (n_fft // 2 + 1) for _ in range(n_mels)]
    for m in range(n_mels):
        for k in range(bins[m], bins[m + 1]):
            fb[m][k] = (k - bins[m]) / max(1, bins[m + 1] - bins[m])
        for k in range(bins[m + 1], bins[m + 2]):
            fb[m][k] = (bins[m + 2] - k) / max(1, bins[m + 2] - bins[m + 1])
    return fb
```

Với 80 ô mel từ 0 đến 8 kHz và `n_fft=400`, ma trận bộ lọc có dạng `(80, 201)`. Nhân STFT dạng `(n_frames, 201)` với chuyển vị của ma trận bộ lọc để lấy `(n_frames, 80)`.

### Bước 5. Log-mel

```python
def log_mel(mel_spec, eps=1e-10):
    return [[math.log(max(v, eps)) for v in frame] for frame in mel_spec]
```

Các lựa chọn khác gồm `librosa.power_to_db` với mức tham chiếu và `10 * log10(power + eps)`. Whisper còn có bước giới hạn và chuẩn hóa thêm trong `log_mel_spectrogram`.

### Bước 6. MFCC

```python
def dct_ii(x, n_coeffs):
    N = len(x)
    return [
        sum(x[n] * math.cos(math.pi * k * (2 * n + 1) / (2 * N)) for n in range(N))
        for k in range(n_coeffs)
    ]
```

Tính DCT cho từng khung log-mel, giữ 13 hệ số đầu để lập ma trận MFCC. Tùy quy ước, có thể bỏ hệ số đầu tiên vì nó phản ánh mức năng lượng tổng thể.

## Áp dụng

| Tác vụ | Đặc trưng khởi đầu trong bài |
| --- | --- |
| ASR (Whisper, Parakeet, SeamlessM4T) | Log-mel, thường 80 ô với bước 10 ms và cửa sổ 25 ms. Đối chiếu cấu hình checkpoint. |
| Mô hình âm học TTS (VITS, F5-TTS, Kokoro) | 80 ô mel, bước 5–12 ms để kiểm soát thời gian chi tiết. |
| Phân loại âm thanh (AST, PANNs, BEATs) | 128 ô log-mel, bước 10 ms ở các cấu hình điển hình. |
| Embedding người nói (ECAPA-TDNN, WavLM) | 80 ô log-mel hoặc học tự giám sát trên dạng sóng. |
| Sinh nhạc (MusicGen, Stable Audio 2) | Biểu diễn âm thanh nén. MusicGen dùng token codec rời rạc, Stable Audio dùng latent. |
| Phát hiện từ khóa | 40 MFCC trên thiết bị nhỏ. |

Với tác vụ tiếng nói chưa có cấu hình, 80 ô log-mel là một mốc khởi đầu. Thiết lập của checkpoint đã huấn luyện quyết định đặc trưng thực tế.

## Các lỗi thường gặp khi triển khai

- **Lệch số ô mel.** Học với 80 rồi chạy với 128. Ghi kích thước đặc trưng ở cả hai giai đoạn.
- **Lệch tần số lấy mẫu ở đầu vào.** Mel ở 22,05 kHz trông khác kết quả ở 16 kHz. Đổi tần số trước khi trích đặc trưng.
- **dB và log theo quy ước khác nhau.** Dùng đúng hàm biến đổi của Whisper. Một số pipeline đóng gói khâu này, còn code tự viết cần khai báo rõ.
- **Trôi quy tắc chuẩn hóa.** Học với thông số riêng từng phát ngôn rồi dùng thống kê tổng thể ở suy luận có thể làm WER tăng mạnh.
- **Đệm làm nhiễu đặc trưng.** Đệm 0 ở cuối tạo các khung phổ phẳng. Khi phù hợp với mô hình, cân nhắc đệm đối xứng, lặp biên hoặc dùng mặt nạ.

## Đầu ra của bài

Lưu mẫu ở `outputs/skill-feature-extractor.md`. Mẫu chọn loại đặc trưng, số ô mel, kích thước khung, bước và chuẩn hóa theo mô hình đích.

```markdown
---
name: feature-extractor
description: Chọn loại đặc trưng, số ô mel, khung, bước và chuẩn hóa theo mô hình âm thanh phía sau.
version: 1.0.0
phase: 6
lesson: 02
tags: [audio, features, spectrogram, mel]
---

Với mô hình đích (ASR, TTS, phân loại, người nói hoặc nhạc) và đầu vào (tần số lấy mẫu, miền), hãy trả về:
1. Loại đặc trưng. Chọn log-mel, mel, MFCC, dạng sóng hoặc codec rời rạc (EnCodec, SoundStream). Giải thích một câu.
2. Số ô mel và dải tần. Ghi `n_mels`, `fmin`, `fmax` và lý do theo miền và mô hình.
3. Khung và bước. Ghi `frame_len`, `hop_len` và kiểu cửa sổ theo độ phân giải thời gian cần có.
4. Chuẩn hóa. Chọn mean/variance theo phát ngôn, thống kê toàn tập hoặc dB với tham chiếu cố định. Nêu chạy trước hay sau trích đặc trưng.
5. Đoạn Python kiểm chứng. In kích thước, min/max, trung bình và độ lệch chuẩn trên đoạn tham chiếu một giây. Xác nhận khớp cấu hình huấn luyện.
Đối chiếu khung, bước và số ô mel với cấu hình huấn luyện công bố. Dùng log-mel cho Whisper và Parakeet. Đánh dấu pipeline thiếu phép kiểm chuẩn hóa.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/02-spectrograms-mel-features/outputs/skill-feature-extractor.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để tạo tín hiệu quét từ 200 lên 4.000 Hz và in ô mel có độ lớn cực đại theo khung. Có thể vẽ để xác nhận xu hướng quét.
2. **Vừa.** Chạy lại với `n_mels` trong `{40, 80, 128}` và `frame_len` trong `{200, 400, 800}`. Đo bề rộng đỉnh theo thời gian và tìm cấu hình phân giải tín hiệu quét tốt nhất.
3. **Khó.** Cài `power_to_db` và so ba biểu diễn trên bộ phân loại CNN nhỏ dùng AudioMNIST: (a) log-mel thô, (b) dB-mel với `ref=max`, (c) MFCC-13 cùng delta và delta-delta. Báo accuracy top-1 nhận dạng chữ số.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Frame | Lát tín hiệu | Khung mẫu, thường 25 ms, đưa vào một FFT. |
| Hop | Bước dịch | Số mẫu giữa điểm đầu hai khung, thường 10 ms cho ASR. |
| Window | Hann hoặc Hamming | Hệ số nhân từng mẫu để làm dịu biên khung. |
| STFT | Bộ tạo spectrogram | FFT theo khung đã áp cửa sổ, tạo ma trận thời gian × tần số. |
| Mel | Trục tần số biến đổi | Thang gần cảm nhận cao độ, với công thức $m=2595\log_{10}(1+f/700)$. |
| Filterbank | Ma trận bộ lọc | Các tam giác chiếu phổ STFT vào ô mel. |
| Log-mel | Đầu vào nhiều hệ ASR | Log của phổ mel theo quy ước ổn định số và chuẩn hóa đã chọn. |
| MFCC | Đặc trưng nén | Các hệ số DCT của log-mel, thường giữ khoảng 13. |

## Đọc thêm

- [Davis, Mermelstein (1980). Comparison of parametric representations for monosyllabic word recognition](https://ieeexplore.ieee.org/document/1163420) · Bài báo giới thiệu MFCC.  
- [Stevens, Volkmann, Newman (1937). A Scale for the Measurement of the Psychological Magnitude Pitch](https://pubs.aip.org/asa/jasa/article-abstract/8/3/185/735757/) · Công trình gốc về thang mel.  
- [OpenAI — Whisper source, log_mel_spectrogram](https://github.com/openai/whisper/blob/main/whisper/audio.py) · Mã tham chiếu hàm `log_mel_spectrogram`.  
- [librosa feature extraction docs](https://librosa.org/doc/latest/api/feature.html) · Tài liệu MFCC, melspectrogram, bước và cửa sổ.  
- [NVIDIA NeMo — audio preprocessing](https://docs.nvidia.com/deeplearning/nemo/user-guide/docs/en/main/asr/asr_all.html#featurizers) · Pipeline của NeMo cho Parakeet và Canary.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/audio-fundamentals) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/audio-classification)
