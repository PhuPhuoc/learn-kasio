---
schema: 1
id: voice-agents-pipecat-livekit
legacyId: phase-14-agent-engineering/22-voice-agents-pipecat-livekit
title: Tác nhân giọng nói với Pipecat và LiveKit
order: 22
numLabel: "22"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Bài 01 và 12, Phase 14.
summary: Pipecat dùng pipeline frame Python cho VAD, STT, LLM, TTS và transport.
  LiveKit Agents kết nối mô hình với người dùng qua WebRTC. Bài gốc đưa khoảng
  450–600 ms đầu cuối làm mục tiêu cho cấu hình được tối ưu tốt.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/22-voice-agents-pipecat-livekit/docs/en.md
---

## Mục tiêu học tập

- Mô tả hai hướng frame DOWNSTREAM (nguồn đến đích) và UPSTREAM (điều khiển).
- Nêu các khâu giọng nói điển hình và transport Pipecat hỗ trợ.
- Phân biệt MultimodalAgent, VoicePipelineAgent của LiveKit và khi phù hợp.
- Dùng ngân sách độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* để chọn kiến trúc.

## Vấn đề

Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* giọng nói cần đáp ứng nhanh, chấp nhận audio từng phần, xác định lúc người dùng dứt lời và dùng transport từ SIP đến WebRTC. Kiến trúc xử lý frame như Pipecat cho phép lắp từng tầng, còn nền tảng như LiveKit đi sâu vào phần kết nối.

## Khái niệm

### Pipecat

Framework Python xử lý `Frame` qua chuỗi `FrameProcessor`. DOWNSTREAM mang audio vào và TTS ra. UPSTREAM mang hủy, metric và ngắt lời. `PipelineTask` theo dõi sự kiện `on_pipeline_started`, `on_pipeline_finished`, `on_idle_timeout`, với observer cho metrics, tracing và RTVI.

```
VAD (Silero) → STT → LLM (context alternates user/assistant) → TTS → transport
```

Transport gồm Daily, LiveKit, SmallWebRTCTransport, FastAPI WebSocket và WhatsApp. Pipecat Flows thêm hội thoại có cấu trúc qua máy trạng thái. Pipecat Cloud là runtime quản lý.

### LiveKit Agents

Kết nối mô hình với người qua WebRTC bằng `Agent`, `AgentSession`, `entrypoint` và `AgentServer`. Hai kiểu trong bài:

- **MultimodalAgent:** Audio trực tiếp qua OpenAI Realtime hoặc tương đương.
- **VoicePipelineAgent:** Chuỗi STT, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và TTS, có kiểm ở cấp văn bản.

Có phát hiện kết thúc lượt theo ngữ nghĩa bằng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, MCP tích hợp và điện thoại SIP. Bài nêu 50+ mô hình qua LiveKit Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* không cần khóa từng provider và hơn 200 qua plugin.

### Nền tảng thương mại

Theo số liệu bài dẫn, Vapi khoảng 450–600 ms trên cấu hình tối ưu, Retell khoảng 600 ms qua 180 cuộc gọi thử. Nền tảng quản lý có thể phù hợp khi không có nhóm WebRTC.

### Các lỗi thường gặp

- Người dùng chen lời nhưng agent vẫn phát tiếng. Dùng frame hủy hướng UPSTREAM hoặc cơ chế tương đương.
- Đưa transcript STT điểm thấp vào LLM như đã chắc chắn. Dùng ngưỡng hoặc xin nhắc lại.
- Khi hủy giữa câu, cần báo TTS và cắt audio còn chờ phát.
- Cộng độ trễ theo từng tầng trước khi triển khai. Một tầng có thể cộng thêm 50–200 ms.

### Mốc độ trễ trong bài

| Khâu | Khoảng thời gian |
|---|---|
| VAD | 20–60 ms |
| STT partial | 100–250 ms |
| LLM token đầu | 150–400 ms |
| TTS audio đầu | 100–200 ms |
| RTT transport | 30–80 ms |

450–600 ms đầu cuối là mức tối ưu. Khoảng 800–1.200 ms thường gặp. Trên 1.500 ms, người dùng dễ nhận thấy đoạn chờ dài.

```mermaid
flowchart TD
    N0["Âm thanh người dùng"]
    N1["VAD"]
    N2["STT"]
    N3["LLM"]
    N4["TTS"]
    N5["WebRTC hoặc SIP"]
    N6["Phát hiện chen lời"]
    N7["Hủy hướng UPSTREAM"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N1 --> N6
    N6 --> N7
    N7 --> N4
```

[Hình PNG · Giọng nói trực tuyến và tín hiệu ngắt lời](/api/media/ai-engineering/sections/agent-engineering/assets/22-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/voice-agents-pipecat-livekit/code/main.py) định nghĩa `Frame` (audio, transcript, text, tts_audio, control), interface `Processor.process(frame)`, năm tầng theo kịch bản và frame hủy UPSTREAM để minh họa chen lời.

```
python3 code/main.py
```

Trace có lượt bình thường và lượt người dùng ngắt khiến TTS dừng giữa câu.

## Sử dụng

Pipecat cho kiểm soát processor và nhà cung cấp theo Python. LiveKit phù hợp WebRTC và thoại. Vapi/Retell cho runtime được quản lý. OpenAI Realtime hoặc Gemini Live phù hợp audio-in/audio-out trực tiếp theo kiểu MultimodalAgent.

## Đóng gói để dùng lại

[`outputs/skill-voice-pipeline.md`](/api/resources/ai-engineering/agent-engineering/voice-agents-pipecat-livekit/outputs/skill-voice-pipeline.md) dựng pipeline kiểu Pipecat đủ VAD, STT, LLM, TTS, transport và xử lý chen lời.

## Bài tập

1. Thêm observer đếm frame mỗi tầng mỗi giây. Khâu nào làm độ trễ tích tụ?
2. Đặt ngưỡng tin cậy STT. Nếu dưới ngưỡng, hỏi người dùng nhắc lại.
3. Thêm phát hiện kết thúc lượt bằng quy tắc đơn giản cho transcript kết thúc bằng `?`.
4. Đọc tài liệu Pipecat transport, thay transport mẫu bằng cấu hình giả `SmallWebRTCTransport`.
5. So OpenAI Realtime với chuỗi STT+LLM+TTS trên cùng truy vấn. Kiểm soát ở cấp văn bản tốn thêm độ trễ bao nhiêu?

## Thuật ngữ chính

| Thuật ngữ | Tên thường gọi | Ý nghĩa |
|---|---|---|
| Frame | Sự kiện | Đơn vị dữ liệu có kiểu trong pipeline |
| Processor | Tầng xử lý | Handler có `process(frame)` |
| DOWNSTREAM | Luồng thuận | Audio từ nguồn đến đích phát |
| UPSTREAM | Luồng phản hồi | Điều khiển hủy, metric và ngắt lời |
| VAD | Phát hiện giọng | Xác định lúc người dùng nói |
| Semantic turn detection | Biết hết lượt | Quyết định bằng mô hình ngữ nghĩa |
| MultimodalAgent | Agent audio trực tiếp | Audio vào và audio ra |
| VoicePipelineAgent | Agent theo chuỗi | STT, LLM và TTS |

## Đọc thêm

- Pipeline theo frame, bộ xử lý và transport. [Pipecat docs](https://docs.pipecat.ai/getting-started/introduction)
- WebRTC và thành phần thoại. [LiveKit Agents docs](https://docs.livekit.io/agents/)
- Nền tảng thoại được quản lý. [Vapi](https://vapi.ai/)
- Thoại quản lý cùng benchmark độ trễ. [Retell AI](https://www.retellai.com/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/computer-use-agents) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/otel-genai-conventions)
