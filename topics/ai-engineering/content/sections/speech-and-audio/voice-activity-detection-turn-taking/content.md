---
schema: 1
id: voice-activity-detection-turn-taking
legacyId: phase-06-speech-and-audio/14-voice-activity-detection-turn-taking
title: Phát hiện tiếng nói và luân phiên lượt — Silero, Cobra và flush
order: 14
numLabel: "14"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 06, bài 11 (Âm thanh thời gian thực) và bài 12 (Trợ lý giọng nói)
summary: VAD xác định khung hiện tại có tiếng nói. Xác định hết lượt cần kết hợp
  VAD, thời gian chờ khi im lặng và có thể thêm mô hình ngữ nghĩa. Chọn sai dễ
  làm trợ lý cắt lời hoặc chờ quá lâu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/docs/en.md
---

## Vấn đề

Trên mỗi khối audio khoảng 20 ms, tách ba quyết định.

1. **Khung có tiếng nói?** VAD dự đoán nhị phân theo khung.
2. **Người dùng vừa bắt đầu phát ngôn?** Phát hiện khởi phát.
3. **Người dùng đã nói xong?** Endpointing xác định hết lượt.

Ngưỡng năng lượng đơn thuần dễ phản ứng với xe cộ, bàn phím và tiếng nói nền. Bài đề xuất phối hợp VAD học sâu như Silero với thời gian chờ im lặng và mô hình nhận biết điểm kết thúc theo ngữ nghĩa.

## Khái niệm

```mermaid
flowchart TD
    X["Khung âm thanh"] --> E{"Qua cổng năng lượng?"}
    E -->|"Có"| V["Silero: chấm xác suất có lời"]
    E -->|"Im lặng hoặc thấp"| W["Cập nhật bộ đếm im lặng"]
    V --> T["Theo dõi trạng thái lượt"]
    W --> T
    T --> D{"Kết thúc theo thời gian và ngữ cảnh?"}
    D -->|"Có"| F["Flush STT nếu được hỗ trợ"]
    D -->|"Chưa"| K["Tiếp tục nhận khung"]
```

### Ba tầng phát hiện

- **Cổng năng lượng.** So RMS theo dBFS, ví dụ −40 dBFS. Chi phí thấp và bỏ được im lặng rõ rệt, nhưng bất kỳ nhiễu nào vượt ngưỡng đều có thể kích hoạt.
- **Silero VAD.** VAD mở theo MIT. Bài mô tả khoảng một triệu tham số, dữ liệu nhiều ngôn ngữ và tốc độ khoảng 1 ms cho khung cỡ 30 ms trên một luồng CPU. Mốc 87,7% TPR ở 5% FPR đến từ bảng so sánh được dẫn.
- **Mô hình hết lượt theo ngữ nghĩa.** LiveKit turn detector hoặc bộ phân loại riêng phân biệt dừng nghỉ giữa câu với kết thúc. Có thể lấy từ gần nhất hoặc tín hiệu ngữ điệu tùy kiến trúc.

### Tham số và thiết lập khởi đầu

- **Ngưỡng.** Silero trả xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*, thường lấy 0,5 hoặc thử 0,3 để nhạy hơn. Hạ ngưỡng có thể giảm cụt từ đầu, đồng thời tăng báo nhầm.
- **Độ dài lời tối thiểu.** Ngưỡng khoảng 250 ms có thể bỏ ho và tiếng ghế. Đo tác động lên phản hồi rất ngắn.
- **Thời gian chờ im lặng.** Sau khi VAD trả không có lời, thường đợi 500–800 ms trước khi chốt lượt. Quá ngắn cắt lời, quá dài tạo cảm giác ì.
- **Pre-roll.** Giữ khoảng 300–500 ms trước khi bật VAD để giữ từ mở đầu như “hey”.

### Mẹo flush của Kyutai

Mô hình streaming có lookahead. Bài nêu 500 ms ở Kyutai STT-1B, 2,5 giây ở STT-2.6B. Khi VAD báo hết lời, báo STT xử lý nốt khung đang chờ để lấy bản chép cuối. Nếu chạy gấp bốn lần thời gian thực, 500 ms audio mất khoảng 125 ms để xử lý sau dấu hết lượt. Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* tổng còn gồm thời gian VAD chốt lượt, vận chuyển và tải của runtime.

### So sánh VAD

| VAD | TPR ở FPR 5% theo bài | Độ trễ minh họa | Giấy phép |
| --- | --- | --- | --- |
| WebRTC VAD | 50,0% | 30 ms | BSD |
| Silero VAD | 87,7% | ~1 ms tính toán | MIT |
| Picovoice Cobra | 98,9% | ~1 ms tính toán | Thương mại |
| pyannote segmentation | 95% | ~10 ms | Theo mô hình và phiên bản |

Silero là điểm khởi đầu mở trong bài. Cobra là một phương án thương mại. So trên kênh và tiếng ồn đích vì mốc thử và độ dài cửa sổ có thể khác nhau.

![VAD kích hoạt ở 0,35 giây, lấy thêm phần âm trước đó và chốt lúc 1,55 giây nếu không có lời mới.](assets/sp-vad-cascade.png)

*VAD kích hoạt ở 0,35 giây, lấy thêm phần âm trước đó và chốt lúc 1,55 giây nếu không có lời mới.*

## Thực hành

### Bước 1. Cổng năng lượng

```python
def energy_vad(chunk, threshold_dbfs=-40.0):
    rms = (sum(x * x for x in chunk) / len(chunk)) ** 0.5
    dbfs = 20.0 * math.log10(max(rms, 1e-10))
    return dbfs > threshold_dbfs
```

### Bước 2. Silero trong Python

```python
from silero_vad import load_silero_vad, get_speech_timestamps

vad = load_silero_vad()
audio = torch.tensor(waveform_16k, dtype=torch.float32)
segments = get_speech_timestamps(
    audio, vad, sampling_rate=16000,
    threshold=0.5,
    min_speech_duration_ms=250,
    min_silence_duration_ms=500,
    speech_pad_ms=300,
)
for s in segments:
    print(f"{s['start']/16000:.2f}s - {s['end']/16000:.2f}s")
```

### Bước 3. Máy trạng thái xác định hết lượt

```python
class TurnDetector:
    def __init__(self, silence_hangover_ms=500, min_speech_ms=250):
        self.state = "idle"
        self.speech_ms = 0
        self.silence_ms = 0
        self.silence_hangover_ms = silence_hangover_ms
        self.min_speech_ms = min_speech_ms

    def update(self, is_speech, chunk_ms=20):
        if is_speech:
            self.speech_ms += chunk_ms
            self.silence_ms = 0
            if self.state == "idle" and self.speech_ms >= self.min_speech_ms:
                self.state = "speaking"
                return "START"
        else:
            self.silence_ms += chunk_ms
            if self.state == "speaking" and self.silence_ms >= self.silence_hangover_ms:
                self.state = "idle"
                self.speech_ms = 0
                return "END"
        return None
```

Trong khung code minh họa, `speech_ms` có thể cộng các đợt lời rời nhau khi còn ở trạng thái `idle`. Nếu tác vụ đòi lời liên tục mới mở lượt, đặt lại bộ đếm khi khoảng nghỉ vượt giới hạn đã chọn.

### Bước 4. Khung code flush

```python
def flush_on_end(stt_client, audio_buffer):
    stt_client.send_audio(audio_buffer)
    stt_client.send_flush()
    return stt_client.recv_transcript(timeout_ms=150)
```

Chỉ dùng flush nếu dịch vụ hoặc mô hình STT hỗ trợ, như các giao diện được bài nêu cho Kyutai, Deepgram hoặc AssemblyAI. Whisper xử lý theo cửa sổ, nên wrapper có thể phải trả theo cách chia khúc riêng.

## Áp dụng

| Tình huống | Phương án trong bài |
| --- | --- |
| Chung, nhanh, mở | Silero VAD. |
| Tổng đài thương mại | Cobra VAD. |
| Điện thoại | Silero VAD ONNX. |
| Nghiên cứu hoặc diarization | Phân đoạn pyannote. |
| Baseline rất nhẹ | WebRTC VAD. |
| Cần chốt lượt chính xác | Silero và turn detector của LiveKit. |

Dùng cổng năng lượng làm baseline hoặc tầng lọc rẻ. Đánh giá trước khi dùng riêng trong môi trường có nhiễu.

## Các lỗi thường gặp

- **Ngưỡng cố định.** Ngưỡng ổn trong phòng yên có thể sai với nhiễu khác. Hiệu chỉnh trên thiết bị hoặc dùng mô hình học sâu.
- **Chờ quá ngắn.** Cắt ở giữa câu. Dùng 500–800 ms làm mốc thử.
- **Chờ quá dài.** Trợ lý phản hồi chậm. Chạy A/B với người dùng đích.
- **Thiếu pre-roll.** Có thể mất 200–300 ms đầu câu. Giữ đoạn lăn trước khi VAD mở.
- **Bỏ ngữ cảnh.** “Hmm, để tôi nghĩ…” có thể kèm một khoảng dừng dài. Dùng mô hình chốt lượt khi nhu cầu này quan trọng.

## Đầu ra của bài

Lưu mẫu tại `outputs/skill-vad-tuner.md` để chọn mô hình, ngưỡng, thời gian chờ, pre-roll và cách chốt lượt.

```markdown
---
name: vad-tuner
description: Chọn detector, ngưỡng, chờ im lặng, pre-roll và cách chốt lượt theo điều kiện triển khai.
version: 1.0.0
phase: 6
lesson: 14
tags: [vad, silero, cobra, turn-detection, flush-trick]
---

Với nhóm người dùng, thiết bị, nền nhiễu, hỗn hợp ngôn ngữ và mục tiêu độ trễ, hãy trả về:
1. VAD. Silero, Cobra, pyannote hoặc WebRTC VAD. Nêu lý do.
2. Tham số. Ngưỡng 0,3–0,5, lời tối thiểu 200–300 ms, chờ im lặng 400–800 ms và pre-roll 250–500 ms làm dải thử.
3. Chốt ngữ nghĩa. Dùng LiveKit turn detector, MLP riêng, hoặc bỏ nếu tác vụ phù hợp. Giải thích theo thói quen người nói.
4. Flush. Bật khi STT hỗ trợ (ví dụ Kyutai hay Deepgram), nêu số trễ dự kiến tiết kiệm.
5. Kiểm soát. Kiểm tra phát ngôn quá ngắn, luôn giữ pre-roll, giới hạn mức người dùng đổi hangover. Nếu dịch vụ VAD hỏng, có thể chuyển sang phương án nhận audio rộng hơn kèm đo chi phí và báo sai.
Ưu tiên VAD chuyên dụng thay cổng năng lượng đơn lẻ. Dùng chờ im lặng hoặc tín hiệu hết lượt tương đương để tránh cắt câu.

Ví dụ đầu vào: “IVR đổi chuyến bay. Nền nhiễu sân bay, tiếng Anh và Tây Ban Nha, muốn chốt lượt dưới 500 ms.”
Ví dụ đầu ra:
- VAD: Cobra, dự phòng Silero nếu chi phí cao.
- Tham số ban đầu: ngưỡng 0,4, lời tối thiểu 300 ms, chờ 600 ms vì khách có thể đọc số chuyến, pre-roll 400 ms.
- Chốt ngữ nghĩa: bật bộ phát hiện LiveKit để nhận các khoảng nghỉ giữa câu đổi chuyến.
- Flush: dùng khi Deepgram hỗ trợ. Ví dụ mốc tiết kiệm sau xác nhận hết lời là từ 400 xuống 150 ms. Nếu mục tiêu toàn lượt dưới 500 ms, thử xác nhận ngữ nghĩa sớm hơn mức chờ dự phòng 600 ms.
- Kiểm soát: Có phương án dự phòng khi dịch vụ lỗi, ghi sự kiện bật VAD để hiệu chỉnh.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/14-voice-activity-detection-turn-taking/outputs/skill-vad-tuner.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để mô phỏng chuỗi có lời, im lặng, lời và tiếng ho. So ba tầng VAD.
2. **Vừa.** Dùng `silero-vad` xử lý bản ghi năm phút. Điều chỉnh ngưỡng để giảm cụt từ đầu và giảm kích hoạt sai. Báo precision và recall.
3. **Khó.** Ghép Silero và MLP ba tầng trên embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* 10 từ gần nhất, dùng sentence-transformers. Huấn luyện bằng nhãn hết lượt tự gán và thử vượt baseline chỉ có Silero khoảng 10% F1.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| VAD | Phát hiện có lời | Quyết định theo từng khung có tiếng nói hay không. |
| Turn detection | Chốt lượt | Kết hợp VAD, thời gian im lặng và có thể thêm ngữ nghĩa. |
| Silence hangover | Chờ sau lời | Thời gian đợi khi không có khung tiếng nói mới. |
| Pre-roll | Đệm trước lời | Giữ audio trước lúc VAD bật. |
| Flush | Giải phóng khung chờ | Báo STT hoàn tất các khung trong bộ đệm, ví dụ 125 ms xử lý cho 500 ms audio. |
| Semantic endpoint | Hết ý hay tạm dừng | Ước lượng điểm hết lượt từ lời gần nhất và thông tin bổ trợ. |
| TPR @ FPR 5% | Điểm trên ROC | So độ nhạy ở cùng mức báo sai 5%. |

## Đọc thêm

- [Silero VAD](https://github.com/snakers4/silero-vad) · VAD mở Silero.  
- [Picovoice Cobra VAD](https://picovoice.ai/products/voice/voice-activity-detection/) · Detector Cobra của Picovoice.  
- [Kyutai — Unmute + flush trick](https://kyutai.org/stt) · Kyutai STT và flush đoạn đang chờ.  
- [LiveKit — turn detection](https://docs.livekit.io/agents/logic/turns/) · Chốt lượt theo ngữ nghĩa khi triển khai.  
- [WebRTC VAD](https://webrtc.googlesource.com/src/) · Baseline WebRTC VAD.  
- [pyannote segmentation](https://github.com/pyannote/pyannote-audio) · Phân đoạn tiếng nói cho diarization.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/neural-audio-codecs) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/streaming-speech-to-speech-moshi-hibiki)
