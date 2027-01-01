---
schema: 1
id: anti-spoofing-audio-watermarking
legacyId: phase-06-speech-and-audio/16-anti-spoofing-audio-watermarking
title: Chống giả mạo giọng và dấu âm thanh — ASVspoof 5, AudioSeal, WaveVerify
order: 16
numLabel: "16"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 06, bài 06 (Nhận dạng người nói) và bài 08 (Sao chép giọng)
summary: Detector giúp phát hiện tiếng tổng hợp hoặc phát lại. Watermark giúp
  nhận biết âm thanh do một hệ có đóng dấu phát hành. Hai lớp này cùng với xác
  thực xuất xứ có ích khi dựng hệ thống giọng nói.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/docs/en.md
---

## Vấn đề

Ba lớp phòng vệ liên quan đến nhau:

1. **Phát hiện giả giọng.** Phân biệt tiếng thực với tiếng tổng hợp, biến đổi hoặc phát lại. ASVspoof 2019, 2021 và ASVspoof 5 là các benchmark được bài dùng.
2. **Dấu âm thanh.** Nhúng tín hiệu khó nghe ra vào audio sinh để trình dò nhận biết sau này. Hai ví dụ mở là AudioSeal và WavMark.
3. **Xuất xứ có xác thực.** Ký tệp hoặc metadata để kiểm tra khai báo về quá trình tạo. C2PA và Content Authenticity Initiative cung cấp quy ước liên quan.

Detector có thể xét cả đầu vào do bên khác cung cấp. Watermark có ích khi nhà phát hành chủ động đánh dấu. Manifest đã ký cung cấp nguồn gốc nếu còn khả năng xác minh. Bài phối hợp nhiều lớp vì từng lớp có giới hạn riêng.

## Khái niệm

```mermaid
flowchart TD
    G["Âm thanh do hệ sinh"] --> W["Nhúng dấu trong dạng sóng"]
    G --> M["Ký manifest xuất xứ"]
    W --> F["Tệp phát hành"]
    M --> F
    F --> V["Dò dấu và xác minh manifest"]
    X["Audio nguồn bên ngoài"] --> A["Detector chống giả"]
    F --> A
```

### ASVspoof 5

- Dữ liệu thu góp từ nhiều người trong điều kiện đời thực, thay vì chỉ bản ghi phòng thu.
- Khoảng 2.000 người nói, so với cỡ 100 trong một số bộ trước đây.
- 32 thuật toán tạo mẫu giả, gồm TTS, chuyển đổi giọng và nhiễu đối kháng.
- Hai nhánh: **CM** cho detector độc lập và **SASV** cho xác minh người nói có chống giả.

Bản gốc nêu khoảng 7,23% EER trên ASVspoof 5 và 0,42% trên ASVspoof 2019 LA ở các thiết lập được dẫn. Đo trên dữ liệu ngoài thực tế vì khác miền có thể tạo EER khoảng 5–10% hoặc hơn.

### AASIST, RawNet2 và biến thể TDNN

- **AASIST.** Dùng graph attention trên đặc trưng phổ để phát hiện giả giọng.
- **RawNet2.** Baseline học trực tiếp từ waveform với frontend tích chập và backbone của mô hình phát hiện.
- **NeXt-TDNN kết hợp SSL.** Bài nêu biến thể kiểu ECAPA với WavLM và focal loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, đạt mốc khoảng 0,42% EER trên ASVspoof 2019 LA trong so sánh.

### AudioSeal

Meta công bố AudioSeal năm 2024. Generator và detector học chung. Generator nhúng tín hiệu, detector học nhận ra tín hiệu dưới các biến đổi thường gặp. Phép dò định vị ở mức mẫu trong stream 16 kHz, tức $1/16000$ giây ở cấu hình nêu. Bài liệt kê các kiểm tra nén MP3/AAC, EQ, biến đổi tốc độ và nhiễu. Mức chịu đựng thực tế phụ thuộc loại và cường độ biến đổi.

Mốc của bài là detector chạy khoảng 485 lần thời gian thực trong một thiết lập, nhanh đáng kể so với WavMark. Payload 16 bit có thể chứa mã rút gọn để tra thông tin mô hình hay phiên sinh trong hệ thống riêng.

### WavMark

Dùng mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* khả nghịch và lưu khoảng 32 bit trong một giây theo thiết lập nêu. Khâu định vị đồng bộ có thể tốn thời gian, còn nhiễu và nén mạnh có thể làm giảm tỉ lệ khôi phục. Bài dùng làm mốc đối chiếu với detector chạy nhanh.

### WaveVerify

Bản gốc dẫn WaveVerify năm 2025 như hướng cải thiện độ bền trước biến đổi theo thời gian. Kiến trúc dùng generator điều kiện hóa bằng FiLM và detector hỗn hợp chuyên gia. So chất lượng trên cùng tập biến đổi với AudioSeal.

### Giới hạn của dấu

Trong phép thử đổi cao độ mà AudioMarkBench được bài dẫn, tỉ lệ khôi phục bit của các dấu thử giảm xuống dưới 0,6. Mức đó cho thấy dấu có thể quá yếu để nhận biết đáng tin trong điều kiện thử. Vì vậy nên đo khả năng phát hiện trên bản phân phối thực tế và có detector chống giả làm lớp bổ sung.

### C2PA và Content Authenticity Initiative

C2PA mô tả manifest chứa thông tin như công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tạo, tác giả và thời gian, kèm chữ ký có thể xác minh. Một số quy trình âm thanh dùng manifest để ghi xuất xứ. Nếu bản sao không còn manifest, bên nhận thiếu bằng chứng metadata từ lớp này, nên dấu trong tín hiệu vẫn có giá trị bổ trợ.

![Thử nghiệm tổng hợp minh họa cách báo số bit khôi phục. Các số không phải kết quả đo AudioSeal.](assets/v4-audio-watermark.png)

*Thử nghiệm tổng hợp minh họa cách báo số bit khôi phục. Các số không phải kết quả đo AudioSeal.*

## Thực hành

### Bước 1. Detector minh họa với đặc trưng phổ

```python
def spectral_rolloff(spec, percentile=0.85):
    cum = 0
    total = sum(spec)
    if total == 0:
        return 0
    threshold = total * percentile
    for k, v in enumerate(spec):
        cum += v
        if cum >= threshold:
            return k
    return len(spec) - 1

def is_suspicious(audio):
    spec = magnitude_spectrum(audio)
    rolloff = spectral_rolloff(spec)
    return rolloff / len(spec) > 0.92
```

Tiếng tổng hợp đôi khi có phân bố năng lượng cao tần phẳng khác thường. Đây là tín hiệu minh họa, còn detector thực tế cần backbone học được và kiểm định trên nhiều miền.

### Bước 2. Nhúng và dò AudioSeal

```python
from audioseal import AudioSeal
import torch

generator = AudioSeal.load_generator("audioseal_wm_16bits")
detector = AudioSeal.load_detector("audioseal_detector_16bits")

audio = load_wav("generated.wav", sr=16000)[None, None, :]
payload = torch.tensor([[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0]])
watermark = generator.get_watermark(audio, sample_rate=16000, message=payload)
watermarked = audio + watermark

result, decoded_payload = detector.detect_watermark(watermarked, sample_rate=16000)
# result: float in [0, 1] — probability of watermark presence
# decoded_payload: 16 bits; match against embedded payload
```

### Bước 3. Đánh giá EER

```python
def eer(real_scores, fake_scores):
    thresholds = sorted(set(real_scores + fake_scores))
    best = (1.0, 0.0)
    for t in thresholds:
        far = sum(1 for s in fake_scores if s >= t) / len(fake_scores)
        frr = sum(1 for s in real_scores if s < t) / len(real_scores)
        if abs(far - frr) < best[0]:
            best = (abs(far - frr), (far + frr) / 2)
    return best[1]
```

### Bước 4. Ghép vào pipeline phát hành

```python
def safe_tts(text, voice, clone_reference=None):
    if clone_reference is not None:
        verify_consent(user_id, clone_reference)
    audio = tts_model.synthesize(text, voice)
    audio_with_wm = audioseal_embed(audio, payload=build_payload(user_id, model_id))
    manifest = c2pa_sign(audio_with_wm, user_id, timestamp=now())
    return audio_with_wm, manifest
```

Pipeline trong bài gắn dấu, ký manifest và ghi nhật ký theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* lưu dữ liệu.

## Áp dụng

| Trường hợp | Lớp phòng vệ được bài nêu |
| --- | --- |
| TTS hoặc sao chép giọng | Nhúng AudioSeal theo quy trình, rồi xác minh dấu trên đầu ra. |
| Mở khóa sinh trắc | AASIST, ECAPA và thử thách liveness. |
| Rà lừa đảo tổng đài | Detector chống giả theo ngưỡng và chiến lược lấy mẫu; bài nêu 20% làm ví dụ. |
| Xác thực podcast | Ký C2PA khi đăng, đánh dấu tín hiệu nếu là audio tổng hợp. |
| Nghiên cứu detector | Chia train, dev, eval ASVspoof 5. |

## Các lỗi thường gặp

- **Nhúng dấu nhưng chưa kiểm dò.** Chạy detector trong CI với các dạng đã phát hành.
- **Detector chưa hiệu chỉnh.** Điểm học trên ASVspoof LA có thể suy giảm ngoài miền. Hiệu chỉnh ngưỡng trên dữ liệu sử dụng.
- **Dấu yếu trước đổi cao độ.** Bổ sung detector tín hiệu và lập ma trận *(chú thích: bảng số xếp theo hàng và cột)* kiểm độ bền.
- **Thiếu xuất xứ sau khi phát lại tệp.** Xác minh manifest nếu còn, dùng dấu cảm nhận như lớp bổ sung.
- **Xem liveness là đủ.** Yêu cầu đọc cụm bất ngờ có thể ngăn phát lại sẵn. Vẫn cần detector cho giọng tổng hợp thời gian thực.

## Đầu ra của bài

Lưu tại `outputs/skill-spoof-defender.md` để chọn detector, dấu, manifest và quy trình xử lý sự kiện.

```markdown
---
name: spoof-defender
description: Chọn detector, dấu, manifest xuất xứ và cách vận hành hệ sinh giọng hoặc xác minh giọng.
version: 1.0.0
phase: 6
lesson: 16
tags: [anti-spoofing, watermark, audioseal, asvspoof, c2pa, voice-fraud]
---

Với hệ sinh hoặc xác minh, quy mô, vùng và mô hình kẻ giả mạo, hãy trả về:
1. Detector. AASIST, RawNet2, NeXt-TDNN + WavLM hoặc dịch vụ Pindrop/Validsoft. Chọn ASVspoof 2019, ASVspoof 5 và dữ liệu miền. Đặt EER đích.
2. Dấu đầu ra. AudioSeal 16 bit, WaveVerify hoặc lý do dùng phương án khác. Mã ngắn có thể trỏ bản ghi mô hình, phiên và thời điểm trong kho riêng. Kiểm tra detector trong CI.
3. Xuất xứ. Manifest C2PA ký bởi bên triển khai, metadata IPTC hoặc cấu hình phù hợp nếu audio chỉ dùng nội bộ.
4. Xác thực. Thử thách liveness bằng cụm ngẫu nhiên, detector phát lại và hiệu chỉnh sinh trắc theo kênh.
5. Vận hành. Ghi thời gian lưu nhật ký và đồng ý, phát hiện đột biến yêu cầu hoặc tên riêng nhạy cảm, nêu cách tạm dừng.
Dùng dấu phù hợp với đầu ra giọng, detector cho xác minh sinh trắc, và kiểm độ bền xuất xứ cùng dấu. Hiệu chỉnh ngưỡng lại trên kênh thật.

Ví dụ đầu vào: “Tổng đài ngân hàng xác thực bằng giọng và có trợ lý giọng AI, 10 triệu cuộc/tháng tại Mỹ và EU.”
Ví dụ đầu ra:
- Detector: Pindrop hoặc NeXt-TDNN + WavLM, ASVspoof 5 và 100.000 mẫu cuộc gọi đúng miền có quyền sử dụng. Mốc EER dưới 0,5% trên tập miền.
- Dấu: AudioSeal trên mọi đầu ra TTS. Mã 16 bit trỏ tới bản ghi phiên qua ánh xạ, xác minh trước truyền.
- Xuất xứ: Gắn manifest C2PA cho audio xuất tới khách khi luồng hỗ trợ.
- Xác thực: Yêu cầu nhắc lại bốn chữ số ngẫu nhiên. Dò giả mỗi lần thử, với ngưỡng minh họa FAR 0,1% và FRR 1%.
- Vận hành: Thiết lập lưu giữ theo phạm vi áp dụng (bài minh họa bảy năm cho hồ sơ đồng ý và kiểm toán), ghim vùng theo yêu cầu. Báo đột biến trên hai độ lệch chuẩn và có cơ chế ngắt.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/16-anti-spoofing-audio-watermarking/outputs/skill-spoof-defender.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để thử detector và dấu đồ chơi trên âm thanh tổng hợp.
2. **Vừa.** Dùng `audioseal` để nhúng 16 bit vào đầu ra TTS tự tạo. Thử giải mã gốc và bản có nhiễu, đo Bit Recovery Accuracy.
3. **Khó.** Tinh chỉnh RawNet2 hoặc AASIST trên ASVspoof 2019 LA, đo EER. Kiểm tra trên tập đầu ra F5-TTS giữ lại và so mức suy giảm khi khác phân phối.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| ASVspoof | Benchmark chống giả | Chuỗi thử thách chống giả tiếng nói, có ASVspoof 5. |
| CM | Detector chống giả | Bộ phân loại tiếng thật, tổng hợp hoặc biến đổi. |
| SASV | Xác minh có chống giả | Tích hợp xác minh người nói và countermeasure. |
| AudioSeal | Watermark của Meta | Dấu định vị theo thời gian, tùy chọn payload 16 bit. |
| Bit Recovery Accuracy | Độ chính xác khôi phục bit | Phần payload được đọc đúng sau phép biến đổi. |
| C2PA | Manifest xuất xứ | Metadata có chữ ký về nguồn tạo và các bước xử lý. |
| AASIST | Họ detector | Dùng graph attention để nhận biết dấu hiệu giả giọng. |

## Đọc thêm

- [Todisco et al. (2024). ASVspoof 5](https://dl.acm.org/doi/10.1016/j.csl.2025.101825) · Benchmark ASVspoof 5.  
- [Defossez et al. (2024). AudioSeal](https://arxiv.org/abs/2401.17264) · Phương pháp watermark AudioSeal.  
- [Chen et al. (2025). WaveVerify](https://arxiv.org/abs/2507.21150) · WaveVerify và detector hỗn hợp chuyên gia.  
- [Jung et al. (2022). AASIST](https://arxiv.org/abs/2110.01200) · Backbone chống giả AASIST.  
- [AudioMarkBench (2024)](https://proceedings.neurips.cc/paper_files/paper/2024/file/5d9b7775296a641a1913ab6b4425d5e8-Paper-Datasets_and_Benchmarks_Track.pdf) · Đánh giá độ bền của watermark.  
- [C2PA specification](https://spec.c2pa.org/specifications/specifications/2.4/index.html) · Đặc tả manifest xác thực xuất xứ.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/streaming-speech-to-speech-moshi-hibiki) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/audio-evaluation-metrics)
