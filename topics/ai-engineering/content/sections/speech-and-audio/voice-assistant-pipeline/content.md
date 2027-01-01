---
schema: 1
id: voice-assistant-pipeline
legacyId: phase-06-speech-and-audio/12-voice-assistant-pipeline
title: Xây pipeline trợ lý giọng nói — Bài tổng hợp Phase 06
order: 12
numLabel: "12"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 06, các bài 04, 05, 06, 07, 11, Phase 11, bài 09 (Function
  Calling), Phase 14, bài 01 (Agent Loop)
summary: Ghép các phần từ bài 01–11 để xây trợ lý có thể nghe, suy luận và trả
  lời. Khả năng hoạt động phụ thuộc việc các thành phần giao tiếp với nhau và xử
  lý được lỗi theo lượt.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/12-voice-assistant-pipeline/docs/en.md
---

## Vấn đề

Xây một trợ lý từ đầu vào đến đầu ra:

1. Thu micro ở mono 16 kHz.
2. Phát hiện đầu và cuối lời người dùng.
3. Chép lời theo luồng.
4. Chuyển bản chép tới LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* có thể gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, chẳng hạn hẹn giờ, thời tiết và lịch.
5. Đưa chữ do LLM sinh theo luồng tới TTS.
6. Phát tiếng nói lại cho người dùng.
7. Dừng khi người dùng chen lời giữa phản hồi.

Mục tiêu minh họa là phát được byte âm thanh TTS đầu trong 800 ms sau khi người dùng dứt lời, trên CPU laptop. Kiểm tra bỏ sót từ, chữ sinh từ im lặng, việc dùng giọng ngoài luồng đã được phép và khả năng chống prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection trong tập thử.

## Khái niệm

```mermaid
flowchart TD
    M["Micro"] --> V["VAD và bộ gom lượt"]
    V --> S["STT theo luồng"]
    S --> L["LLM"]
    L <-->|"Tham số và kết quả"| F["Công cụ"]
    L --> T["TTS theo luồng"]
    T --> P["Loa"]
    V -->|"Chen lời"| I["Hủy sinh và dừng phát"]
    I --> P
```

### Bảy thành phần

1. **Thu âm.** Micro → mono 16 kHz → khối 20 ms. Dùng `sounddevice` trong Python hoặc AudioUnit, ALSA, WASAPI ở lớp nền tảng.
2. **VAD (bài 11).** Ví dụ Silero với ngưỡng 0,5, lời tối thiểu 250 ms và giữ lượt 500 ms trong im lặng. Phát tín hiệu bắt đầu và kết thúc.
3. **STT streaming (bài 04–05).** Whisper-Streaming, Parakeet-TDT hoặc Deepgram Nova-3. Cần cả bản chép tạm và bản cuối.
4. **LLM gọi công cụ.** Ví dụ GPT-4o, Claude 3.5 hoặc Gemini 2.5 Flash. Công cụ nhận tham số theo JSON Schema. Đưa token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ra theo luồng.
5. **TTS streaming (bài 07).** Kokoro-82M hoặc Cartesia Sonic. Bài minh họa bắt đầu sau khoảng 20 token LLM.
6. **Phát lại.** Đưa audio ra loa, mã hóa Opus cho đường truyền hẹp băng.
7. **Xử lý chen lời.** Khi VAD báo người dùng nói trong lúc phát, dừng TTS, hủy LLM và cho STT nhận lượt mới.

### Ba lỗi dễ gặp

1. **Cụt từ đầu.** VAD mở trễ làm mất “hey”. Thử ngưỡng 0,3 và giữ pre-roll thay vì chỉ cắt ở ngưỡng 0,5.
2. **Phản hồi vẫn nói sau khi bị ngắt.** Nối sự kiện chen lời tới cả cơ chế hủy LLM và phát tiếng.
3. **Sinh chữ trong im lặng.** Whisper có thể nói ra “Thanks for watching” trên khung làm nóng. Lọc bằng VAD.

### Cấu hình tham chiếu

| Cấu hình | Độ trễ trong bài | Điều khoản | Ghi chú |
| --- | --- | --- | --- |
| LiveKit + Deepgram + GPT-4o + Cartesia | 350–500 ms | API thương mại | Nối tầng dịch vụ. |
| Pipecat + Whisper-Streaming + GPT-4o + Kokoro | 500–800 ms | Hỗn hợp | Có thể tự tích hợp nhiều lớp. |
| Moshi full-duplex | 200–300 ms | Trọng số CC BY 4.0 theo cấu hình nêu | Một mô hình, xem bài 15. |
| Vapi hoặc Retell | 300–500 ms | Thương mại | Khởi động nhanh, tùy biến theo nền tảng. |
| Whisper.cpp + llama.cpp + Kokoro-ONNX | Ngoại tuyến | Tùy cấu phần | Phương án chạy tại thiết bị. |

![Ví dụ cho thấy thời gian có thể chồng nhau. Khi đo thực tế, tính tới tiếng đầu tiên ở đầu phát.](assets/v4-voice-latency.png)

*Ví dụ cho thấy thời gian có thể chồng nhau. Khi đo thực tế, tính tới tiếng đầu tiên ở đầu phát.*

## Thực hành

### Bước 1. Thu micro theo khúc

```python
import sounddevice as sd

def mic_stream(chunk_ms=20, sr=16000):
    q = queue.Queue()
    def cb(indata, frames, time, status):
        q.put(indata.copy().flatten())
    with sd.InputStream(channels=1, samplerate=sr, blocksize=int(sr * chunk_ms/1000), callback=cb):
        while True:
            yield q.get()
```

### Bước 2. Gom lượt có VAD

```python
def capture_turn(stream, vad, pre_roll_ms=300, silence_ms=500):
    buf, pre, triggered = [], collections.deque(maxlen=pre_roll_ms // 20), False
    silent = 0
    for chunk in stream:
        pre.append(chunk)
        if vad(chunk):
            if not triggered:
                buf = list(pre)
                triggered = True
            buf.append(chunk)
            silent = 0
        elif triggered:
            silent += 20
            buf.append(chunk)
            if silent >= silence_ms:
                return b"".join(buf)
```

### Bước 3. Nối STT, LLM và TTS theo luồng

```python
async def turn(audio_bytes):
    transcript = await stt.transcribe(audio_bytes)
    async for token in llm.stream(transcript):
        async for audio in tts.stream(token):
            await speaker.play(audio)
```

### Bước 4. Gọi công cụ trong vòng lặp LLM

```python
tools = [
    {"name": "get_weather", "parameters": {"location": "string"}},
    {"name": "set_timer", "parameters": {"seconds": "int"}},
]

async for chunk in llm.stream(user_text, tools=tools):
    if chunk.type == "tool_call":
        result = dispatch(chunk.name, chunk.args)
        continue_streaming(result)
    if chunk.type == "text":
        await tts.stream(chunk.text)
```

### Bước 5. Xử lý chen lời

```python
tts_task = asyncio.create_task(tts_loop())
while True:
    chunk = await mic.get()
    if vad(chunk):
        tts_task.cancel()
        await speaker.stop()
        await new_turn()
        break
```

## Áp dụng

`code/main.py` có mô phỏng chạy được với bảy thành phần giả lập. Dùng để quan sát đường đi của dữ liệu khi chưa có phần cứng hoặc API. Khi nối thật, thay các phần tương ứng bằng `silero-vad`, `deepgram-sdk` hoặc `openai-whisper`, `openai` hoặc `anthropic`, `kokoro` hoặc `cartesia`, và `sounddevice` cho I/O.

## Các lỗi thường gặp

- **Giữ bản ghi định danh vô thời hạn.** Bản ghi toàn lượt có thể chứa dữ liệu cá nhân. Bài lấy 30 ngày và mã hóa lúc lưu làm ví dụ chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*. Thời hạn thực phụ thuộc mục đích và yêu cầu áp dụng.
- **Không xử lý chen lời.** Người dùng có thể nói trong lúc bot trả lời. Dừng phát và tiếp tục nhận.
- **TTS đồng bộ chặn vòng lặp.** Đưa sang I/O bất đồng bộ hoặc luồng khác.
- **Lỗi khi gọi công cụ.** Trả lỗi về vòng lặp. Có thể thử lại một lần khi thao tác an toàn để lặp, sau đó báo tình trạng có thể xử lý.
- **Bộ lọc quá mạnh hoặc quá yếu.** Đo trên tập giữ lại để tránh vừa từ chối vô cớ vừa phát câu thiếu căn cứ.
- **Thiếu lựa chọn từ khóa kích hoạt.** Với thiết bị nghe liên tục, cân nhắc Porcupine hoặc openWakeWord làm cổng kích hoạt theo thiết kế.

## Đầu ra của bài

Lưu tại `outputs/skill-voice-assistant-architect.md` và dùng ngân sách, quy mô, ngôn ngữ cùng yêu cầu triển khai để lập cấu hình hoàn chỉnh.

```markdown
---
name: voice-assistant-architect
description: Lập đặc tả trợ lý giọng nói từ thành phần, độ trễ và quan sát đến điều kiện áp dụng.
version: 1.0.0
phase: 6
lesson: 12
tags: [voice-assistant, architecture, livekit, pipecat, compliance]
---

Với trường hợp người dùng phổ thông, hỗ trợ, tiếp cận hay thiết bị biên, số phiên/phút, ngôn ngữ, trễ và yêu cầu áp dụng, hãy trả về:
1. Bảy lớp. Micro và chia khối, VAD, streaming STT, LLM và công cụ, streaming TTS, phát lại, chen lời. Ghi mô hình hoặc nhà cung cấp từng lớp.
2. Ngân sách trễ. P50/P95/P99 từng bước và đầu cuối. Nêu bước nào độc lập, bước nào tuần tự. Xác minh percentile tổng bằng đo đầu cuối.
3. Schema công cụ. JSON cho từng công cụ, xử lý lỗi và câu dự phòng nếu thất bại hai lần.
4. Kiểm soát. Phòng prompt injection, giới hạn sao chép giọng, từ khóa đánh thức khi luôn nghe, che dữ liệu cá nhân trong log và thời hạn lưu phù hợp (ví dụ 30 ngày).
5. Quan sát. Phân vị từng bước, báo nhầm chen lời, tỉ lệ gọi công cụ thành công, WER theo 100 cuộc, chi phí mỗi phút và tỉ lệ bỏ cuộc.
6. Điều kiện áp dụng. Phát thông báo trợ lý AI, ghim vùng xử lý dữ liệu, quy trình giữ nhật ký và cách từ chối.
Bảo đảm cơ chế kích hoạt cho thiết bị luôn nghe, phát TTS theo luồng cho hội thoại nhanh và đo P95. Nếu muốn giữ audio thô lâu hơn mốc ví dụ 30 ngày, rà yêu cầu phù hợp trước.

Ví dụ đầu vào: “Giao diện thoại cho người thị lực thấp dùng ứng dụng email. Tiếng Anh. P95 dưới 600 ms, khoảng 10.000 người đồng thời.”
Ví dụ đầu ra:
- Lớp: micro/WebRTC qua LiveKit Agents, Silero, Deepgram Nova-3, GPT-4o có công cụ email, Cartesia Sonic 2 streaming, WebRTC phát lại và hủy LLM/TTS khi VAD phát hiện chen lời.
- Ngân sách minh họa: thu 120 ms, VAD 40, STT 150, token LLM đầu 100, audio TTS đầu 150. Tổng mốc thiết kế 560 ms; đo P95 ở đầu cuối.
- Công cụ: `read_message({id})`, `compose_reply({message_id, body})`, `mark_read({id})`, `search({query})`. Trả JSON, giới hạn lần thử và có câu báo lỗi.
- Kiểm soát: xem email và kết quả công cụ là dữ liệu không đáng tin, dùng từ khóa “Hey Mail”, giọng định sẵn và che nội dung email trước ghi log.
- Quan sát: Hamming AI, histogram Prometheus từng tầng. Báo khi báo nhầm chen lời trên 5% hoặc P95 trên 800 ms.
- Điều kiện áp dụng: thông báo AI lần đầu, đánh giá yêu cầu riêng cho dữ liệu y tế và dùng vùng EU khi phù hợp.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/12-voice-assistant-pipeline/outputs/skill-voice-assistant-architect.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để mô phỏng trọn một lượt qua các mô-đun giả và in độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* từng khâu.
2. **Vừa.** Thay STT giả bằng Whisper thật trên `.wav` thu sẵn. Đo WER và độ trễ từ đầu tới cuối.
3. **Khó.** Thêm `get_weather` dùng API bất kỳ và `set_timer`. Kiểm tra khi nói “set a 5 minute timer”, runtime gọi đúng hàm và phản hồi bằng giọng xác nhận.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Turn | Lượt hội thoại | Một phát ngôn người dùng có biên VAD và một phản hồi LLM–TTS. |
| Barge-in | Chen lời | Người dùng nói khi trợ lý đang phát và hệ phải dừng lượt ấy. |
| Wake word | Từ khóa đánh thức | Từ ngắn kích hoạt, ví dụ với Porcupine, Snowboy hoặc openWakeWord. |
| Endpointing | Xác định hết lượt | Kết hợp VAD và đủ khoảng im lặng hoặc mô hình ngữ nghĩa. |
| Pre-roll | Đệm trước khi có lời | Giữ 200–400 ms trước lúc VAD mở để khỏi mất từ đầu. |
| Tool call | Gọi hàm | LLM phát tham số có cấu trúc, runtime thực thi rồi đưa kết quả vào vòng lặp. |

## Đọc thêm

- [LiveKit — voice agent quickstart](https://docs.livekit.io/agents/) · Tham chiếu LiveKit cho trợ lý thoại.  
- [Pipecat — voice agent examples](https://github.com/pipecat-ai/pipecat) · Ví dụ và framework tự ghép pipeline.  
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime) · API tiếng nói tương tác do nhà cung cấp quản lý.  
- [Kyutai Moshi](https://github.com/kyutai-labs/moshi) · Moshi và kiến trúc full-duplex ở bài 15.  
- [Porcupine wake-word](https://picovoice.ai/products/porcupine/) · Kích hoạt bằng từ khóa.  
- [Anthropic — tool use guide](https://docs.anthropic.com/en/docs/build-with-claude/tool-use) · Cách nối công cụ với mô hình ngôn ngữ.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/real-time-audio-processing) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/neural-audio-codecs)
