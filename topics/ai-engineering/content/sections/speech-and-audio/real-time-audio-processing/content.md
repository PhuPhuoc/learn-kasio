---
schema: 1
id: real-time-audio-processing
legacyId: phase-06-speech-and-audio/11-real-time-audio-processing
title: Xử lý âm thanh thời gian thực
order: 11
numLabel: "11"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 06, bài 02 (Spectrogram), bài 04 (ASR) và bài 07 (TTS)
summary: Xử lý theo lô nhận cả tệp. Xử lý thời gian thực phải xử lý được 20 ms
  âm thanh trước khi 20 ms tiếp theo đến. Điều này quyết định trải nghiệm của
  thoại tương tác, phát sóng và tổng đài.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/11-real-time-audio-processing/docs/en.md
---

## Vấn đề

Bài lấy khoảng 230 ms từ khi một người ngừng nói đến phản hồi làm mốc hội thoại tự nhiên. Trên 500 ms có thể tạo cảm giác máy móc, còn trên 1.500 ms thường làm đứt mạch. Ngân sách minh họa của vòng nghe → hiểu → phản hồi → nói như sau.

| Bước | Ngân sách |
| --- | --- |
| Micro đến buffer | 20 ms |
| VAD | 10 ms |
| ASR theo luồng | 150 ms |
| Token đầu của LLM | 100 ms |
| Đoạn đầu của TTS | 100 ms |
| Phát ra loa | 20 ms |
| **Tổng** | **Khoảng 400 ms** |

Bài so Moshi full-duplex khoảng 200 ms, GPT-4o Realtime khoảng 320 ms và một số hệ nối tầng năm 2022 khoảng 2.500 ms. Kết quả phụ thuộc cách đo. Ba kỹ thuật được nêu là streaming xuyên suốt, pipeline bất đồng bộ nhận kết quả từng phần và khả năng ngắt quá trình sinh.

## Khái niệm

```mermaid
flowchart TD
    M["Micro và callback"] --> B["Ring buffer"]
    B --> V["VAD"]
    V --> A["ASR xuất kết quả từng phần"]
    A --> L["LLM streaming"]
    L --> T["TTS và phát audio"]
    V -->|"Người dùng chen lời"| C["Hủy sinh và dừng phát"]
    C --> T
```

**Khung, khúc và cửa sổ.** Audio đi theo khối kích thước cố định, ví dụ 20 ms hay 320 mẫu ở 16 kHz. Các khâu giữ kịp nhịp đó để không tích hàng đợi.

**Ring buffer.** Bộ đệm vòng kích thước cố định. Producer ghi các khung, consumer đọc. Cách này tránh cấp phát trong đoạn code chạy thường xuyên. Dung lượng xấp xỉ thời lượng tối đa cần giữ nhân tần số mẫu. Hai giây ở 16 kHz bằng 32.000 mẫu.

**VAD.** Phát hiện khung có tiếng nói để bỏ qua tính toán phía sau khi im lặng. Bản gốc nêu Silero VAD 4.0 có thể xử lý khung 30 ms dưới 1 ms trên CPU. `webrtcvad` là một phương án khác.

**ASR theo luồng.** Phát bản chép từng phần khi âm thanh còn đến. Bài nêu Parakeet-CTC-0.6B qua NeMo với mốc khoảng 2–5% WER ở độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* 320 ms và Whisper-Streaming chia đoạn với độ trễ khoảng hai giây trong một thiết lập. Kiểm tra khả năng streaming bản checkpoint và cấu hình cụ thể.

**Chen lời.** Khi người dùng nói trong lúc máy phát, phát hiện đầu lượt mới, dừng phát TTS và loại phần kết quả LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chưa dùng. Bài lấy dưới 100 ms từ khi phát hiện chen lời làm mục tiêu.

**Vận chuyển WebRTC và Opus.** Có thể dùng khung 20 ms, clock 48 kHz và bitrate thích ứng khoảng 8–128 kbps. LiveKit, Daily và Pion là các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trong bài.

**Jitter buffer.** Gói mạng đến muộn hoặc đảo thứ tự. Đệm để sắp lại và phát đều. Bộ đệm quá ngắn gây mất tiếng, quá dài gây tăng trễ. Bản gốc nêu khoảng 60–80 ms làm điểm tham khảo.

### Các tình huống dễ sai

- **Tranh tài nguyên giữa luồng.** GIL và khâu suy luận nặng có thể làm luồng âm thanh bị đói CPU. Giữ callback PortAudio ngắn, chuyển xử lý nặng sang worker.
- **Trễ khi đổi tần số.** Bài nêu 5–20 ms trong một số thiết lập. Chuyển trước khi có thể hoặc dùng resampler streaming ít trễ. Bộ lọc thực có độ trễ tùy thiết kế.
- **TTS chưa làm nóng.** Lần gọi đầu có thể thêm 100–200 ms. Nạp sẵn và chạy một yêu cầu thử.
- **Dội âm.** TTS trở lại micro có thể làm bot tự kích hoạt ASR. WebRTC AEC3 là một bộ khử dội được bài nêu.

![Hai sóng cosine có tần số 7 kHz và 3 kHz đi qua cùng các điểm lấy mẫu khi tần số lấy mẫu là 10 kHz.](assets/nyquist-aliasing.png)

*Hai sóng cosine có tần số 7 kHz và 3 kHz đi qua cùng các điểm lấy mẫu khi tần số lấy mẫu là 10 kHz.*

## Thực hành

### Bước 1. Ring buffer

```python
import collections

class RingBuffer:
    def __init__(self, capacity):
        self.buf = collections.deque(maxlen=capacity)
    def write(self, frame):
        self.buf.extend(frame)
    def read(self, n):
        return [self.buf.popleft() for _ in range(min(n, len(self.buf)))]
    def level(self):
        return len(self.buf)
```

Dung lượng quyết định mức đệm tối đa, chẳng hạn 32.000 mẫu ở 16 kHz tương ứng hai giây. Độ trễ thực còn phụ thuộc số mẫu đang chờ đọc.

### Bước 2. Khóa theo VAD

```python
def simple_energy_vad(frame, threshold=0.01):
    return sum(x * x for x in frame) / len(frame) > threshold ** 2
```

Có thể thay bộ dựa trên năng lượng bằng Silero:

```python
import torch
vad, _ = torch.hub.load("snakers4/silero-vad", "silero_vad")
is_speech = vad(torch.tensor(frame), 16000).item() > 0.5
```

### Bước 3. Streaming ASR

```python
# Parakeet-CTC-0.6B streaming via NeMo
from nemo.collections.asr.models import EncDecCTCModelBPE
asr = EncDecCTCModelBPE.from_pretrained("nvidia/parakeet-ctc-0.6b")
# chunk_ms=320 ms, look_ahead_ms=80 ms
for chunk in audio_stream():
    partial_text = asr.transcribe_streaming(chunk)
    print(partial_text, end="\r")
```

### Bước 4. Xử lý chen lời

```python
class Dialog:
    def __init__(self):
        self.tts_task = None

    def on_user_speech(self, frame):
        if self.tts_task and not self.tts_task.done():
            self.tts_task.cancel()   # barge-in
        # then feed to streaming ASR

    def on_final_user_utterance(self, text):
        self.tts_task = asyncio.create_task(self.reply(text))

    async def reply(self, text):
        async for tts_chunk in llm_then_tts(text):
            speaker.write(tts_chunk)
```

Cần I/O bất đồng bộ và TTS có thể hủy. Khi bị chen lời, dừng nguồn phát lượt hiện tại và dọn phần âm thanh còn trong đệm. API hủy phụ thuộc thư viện WebRTC và cơ chế phát sử dụng.

## Áp dụng

| Lớp | Phương án trong bài |
| --- | --- |
| Vận chuyển | LiveKit WebRTC hoặc Pion (Go). |
| VAD | Silero VAD 4.0. |
| ASR theo luồng | Parakeet-CTC-0.6B hoặc Whisper-Streaming tùy chế độ hỗ trợ. |
| LLM ra token sớm | Groq, Cerebras hoặc vLLM streaming. |
| TTS theo luồng | Kokoro hoặc ElevenLabs Turbo v2.5. |
| Khử dội | WebRTC AEC3. |
| Hệ tiếng nói đầu cuối | OpenAI Realtime API hoặc Moshi. |

## Các lỗi thường gặp

- **Đệm tới 500 ms để phòng xa.** Hàng đợi đã tích 500 ms sẽ cộng ít nhất mức chờ đó cho dữ liệu đang cuối hàng.
- **Ưu tiên luồng âm thanh thấp.** Luồng giao diện hoặc suy luận có thể gây tiếng giật khi tải nặng. Đo và phân công ưu tiên phù hợp.
- **Đoạn TTS quá nhỏ.** Đoạn dưới khoảng 200 ms có thể lộ lỗi nối. Bài nêu 320 ms là mốc để thử.
- **Thiếu jitter buffer.** Dao động mạng dễ nghe thành tiếng lách tách hoặc khoảng hẫng.
- **Xử lý lỗi một lần.** Một ngoại lệ có thể đứt phiên. Thiết kế khôi phục riêng cho kết nối, luồng âm và mô hình.

## Đầu ra của bài

Phần bài gốc gọi đích là `outputs/skill-realtime-designer.md`, còn mẫu trong repo mang tên `outputs/skill-realtime-pipeline.md`. Dùng mẫu bên dưới để thiết kế ngân sách độ trễ theo từng khâu.

```markdown
---
name: realtime-voice-pipeline
description: Chọn vận chuyển, VAD, STT, LLM, TTS theo luồng và điều phối theo mục tiêu độ trễ đầu cuối.
version: 1.0.0
phase: 6
lesson: 11
tags: [voice-agent, livekit, pipecat, silero, streaming, latency]
---

Với P50/P95, ngôn ngữ, kênh, chạy ngoại tuyến hoặc máy chủ và lượng cuộc gọi, hãy trả về:
1. Vận chuyển. WebRTC (LiveKit, Daily), WebSocket hoặc SIP (Twilio, Telnyx). Nêu yêu cầu chịu jitter.
2. VAD và lượt. Silero, Cobra hoặc LiveKit turn detector. Chốt ngưỡng, thời lượng tối thiểu và chờ im lặng.
3. STT theo luồng. Parakeet TDT, Kyutai STT có flush, Deepgram Nova-3 hoặc Whisper-Streaming. Nêu lý do.
4. LLM theo luồng. Cấu hình sinh, kiểm soát prompt injection và thời điểm chốt khoảng 20 token đầu để chuyển TTS.
5. TTS theo luồng. Kokoro-82M, Orpheus, Cartesia Sonic hoặc ElevenLabs Turbo. Ghi giọng preset hoặc bước kiểm nếu sao chép giọng.
6. Điều phối. LiveKit Agents, Pipecat, Vapi, Retell hoặc Rust tùy biến. Xét quy mô và năng lực đội.
7. Quan sát. Biểu đồ P50/P95/P99 từng bước, báo nhầm chen lời, rớt cuộc gọi và WER trên mẫu cuộc gọi.
Dùng STT và TTS theo luồng khi cần đáp tức thời. Báo P95 cùng trung bình nếu dùng trung bình. Với nền tảng quản lý trên 100.000 phút/tháng, so chi phí tự vận hành.

Ví dụ đầu vào: “Trợ lý báo giá bảo hiểm xe, tiếng Anh tại Mỹ, P95 dưới 500 ms, 50.000 phút/tuần. Loại dữ liệu cá nhân khỏi log.”
Ví dụ đầu ra:
- Vận chuyển: LiveKit Agents cùng Twilio SIP. Kiểm tra chế độ và điều khoản dữ liệu được chọn.
- VAD: Silero, ngưỡng 0,45, lời tối thiểu 220 ms, chờ 400 ms, thêm turn detector.
- STT: Deepgram Nova-3 tiếng Anh (mốc P95 khoảng 150 ms), Parakeet-TDT tại chỗ làm phương án thay thế khi yêu cầu kiểm toán.
- LLM: GPT-4o streaming qua Realtime API trong cấu hình bài, chốt 20 token trước khi gửi TTS và kiểm soát prompt injection.
- TTS: Cartesia Sonic 2 giọng có sẵn (mốc TTFA khoảng 150 ms).
- Điều phối: LiveKit Agents, quan sát sản xuất bằng Hamming AI.
- Nhật ký: Giảm hoặc loại CVV, SSN và ngày sinh trước lưu bằng cơ chế phù hợp. Ví dụ trong bài lấy thời hạn 30 ngày.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/11-real-time-audio-processing/outputs/skill-realtime-pipeline.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để mô phỏng ring buffer và VAD năng lượng trên luồng giả 10 giây rồi đọc độ trễ từng bước.
2. **Vừa.** Dùng `sounddevice` tạo vòng truyền trực tiếp, xử lý micro theo khung 20 ms và in trạng thái VAD từng khung.
3. **Khó.** Dùng `aiortc` xây vòng thử hai chiều trình duyệt → WebRTC → Python → WebRTC → trình duyệt. Đo độ trễ từ nguồn tới đầu phát bằng xung 1 kHz.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Ring buffer | Hàng đợi vòng | FIFO dung lượng cố định, có thể dùng mô hình một producer một consumer. |
| VAD | Bộ phát hiện tiếng nói | Mô hình hoặc luật đánh dấu khung có người nói. |
| Streaming ASR | STT theo luồng | Phát bản chép từng phần với giới hạn nhìn trước. |
| Jitter buffer | Đệm chống dao động mạng | Gom và sắp lại gói trước khi phát. |
| AEC | Khử dội | Ước lượng và loại đường phản hồi từ loa vào micro. |
| Barge-in | Chen lời | Phát hiện người dùng nói giữa lúc phát và dừng phản hồi hiện tại. |
| Full-duplex | Hai chiều đồng thời | Người dùng và hệ thống có thể nhận và phát cùng lúc. |

## Đọc thêm

- [Macháček et al. (2023). Whisper-Streaming](https://arxiv.org/abs/2307.14743) · Chiến lược chia khúc đưa Whisper gần streaming.  
- [Kyutai (2024). Moshi](https://kyutai.org/Moshi.pdf) · Full-duplex Moshi và mốc 200 ms.  
- [LiveKit Agents framework (2024)](https://docs.livekit.io/agents/) · Điều phối tác tử thoại.  
- [Silero VAD repo](https://github.com/snakers4/silero-vad) · Silero VAD trong môi trường CPU.  
- [WebRTC AEC3 paper](https://webrtc.googlesource.com/src/+/main/modules/audio_processing/aec3/) · Mô-đun khử dội WebRTC nguồn mở.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/audio-language-models) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/voice-assistant-pipeline)
