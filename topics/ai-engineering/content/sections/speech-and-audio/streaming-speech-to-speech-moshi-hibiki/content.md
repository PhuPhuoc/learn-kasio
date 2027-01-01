---
schema: 1
id: streaming-speech-to-speech-moshi-hibiki
legacyId: phase-06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki
title: Tiếng nói sang tiếng nói theo luồng — Moshi, Hibiki và hội thoại full-duplex
order: 15
numLabel: "15"
durationMin: 75
type: Lý thuyết
language: Python
prereq: Phase 06, bài 13 (Codec âm thanh) và bài 11 (Audio thời gian thực),
  Phase 07, bài 05 (Transformer đầy đủ)
summary: Moshi nghe và nói đồng thời trên một mô hình. Hibiki dịch tiếng nói
  liên tục theo từng khúc. Cả hai học trên các luồng token codec thay cho chuỗi
  ASR, LLM và TTS độc lập.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/docs/en.md
---

## Vấn đề

Với trợ lý nối tầng kiểu bài 11–12, VAD xác nhận lời, STT xử lý, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* sinh câu rồi TTS phát đoạn đầu. Mỗi khâu có thời gian tối thiểu, nên bài lấy khoảng 300–500 ms làm sàn thực tế trong một số hệ thống. Tối ưu và chạy song song giảm được một phần, còn cấu trúc pipeline vẫn tạo phụ thuộc.

Moshi của Kyutai đặt câu hỏi: liệu một mô hình có thể nhận và phát tiếng liên tục, với văn bản là một luồng trung gian đi cùng audio? Kết quả là hội thoại tiếng nói hai chiều đồng thời. Bài báo nêu độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* lý thuyết 160 ms gồm khung Mimi 80 ms và lệch âm học 80 ms, với mức thực nghiệm khoảng 200 ms trên L4.

## Khái niệm

```mermaid
flowchart TD
    U["Luồng token Mimi của người dùng"] --> T["Temporal Transformer"]
    H["Token audio Moshi trước đó"] --> T
    T --> X["Token chữ của phản hồi"]
    T --> D["Depth Transformer"]
    X --> D
    D --> O["Mã Mimi của phản hồi"]
    O --> H
    O --> P["Giải mã và phát audio"]
```

### Kiến trúc Moshi

**Đầu vào.** Hai luồng Mimi theo 12,5 khung/giây với tám codebook trong cấu hình được nêu: audio người dùng đến liên tục và audio Moshi đã sinh.

**Temporal Transformer.** Mô hình khoảng bảy tỉ tham số xử lý hai luồng audio cùng luồng chữ trung gian. Ở mỗi bước 80 ms, mô hình:

1. Nhận token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* Mimi mới nhất của người dùng, thuộc tám codebook.
2. Nhận token audio Moshi đã sinh từ bước trước theo lịch căn chỉnh.
3. Sinh token chữ tiếp theo của phản hồi, hay *inner monologue*.
4. Sinh các token Mimi của phản hồi bằng một Depth Transformer nhỏ.

Ba luồng diễn tiến song song, giúp Moshi nghe trong lúc phát, dừng khi người dùng chen lời và có thể phản hồi ngắn như “ừm” mà vẫn giữ lượt.

**Depth Transformer.** Trong một khung, mã của các codebook phụ thuộc lẫn nhau. Transformer chiều sâu nhỏ dự đoán chúng theo thứ tự trong khung 80 ms. Họ LM tự hồi quy trên codec như VALL-E và VibeVoice cũng khai thác cách phân tầng tương tự.

### Vai trò của luồng chữ

Nếu chỉ học audio, mô hình phải mang cấu trúc ngôn ngữ ngầm trong các token âm học. Moshi phát thêm token văn bản để biểu diễn nội dung đang nói. Cách này giúp mạch ngữ nghĩa ổn định hơn, giữ được bản chép và làm rõ vị trí có thể thay thành phần xử lý ngôn ngữ. Luồng ấy là chuỗi chữ của lời phát ra.

### Hibiki và dịch đồng thời

Hibiki dùng kiến trúc nhiều luồng tương tự, học từ các cặp dịch. Âm thanh nguồn đến theo luồng, mô hình phát tiếng và văn bản ngôn ngữ đích khi đã có đủ ngữ cảnh. Hibiki ban đầu công bố Pháp → Anh. Hibiki-Zero (tháng 2/2026) học từ bản dịch cấp câu và tinh chỉnh bằng GRPO theo mục tiêu cân bằng chất lượng với độ trễ, bỏ yêu cầu căn chỉnh từng từ. Công bố Kyutai nêu tiếng Pháp, Tây Ban Nha, Bồ Đào Nha và Đức sang Anh. Bài gốc nêu khoảng 1.000 giờ như quy mô điều chỉnh sang ngôn ngữ mới trong ví dụ.

### Hệ công cụ Kyutai

- **Moshi.** Hội thoại tiếng nói full-duplex. Kiểm tra ngôn ngữ theo checkpoint.
- **Hibiki / Hibiki-Zero.** Dịch tiếng nói đồng thời.
- **Kyutai STT.** ASR theo luồng với lookahead khoảng 500 ms hoặc 2,5 giây tùy bản.
- **Kyutai Pocket TTS.** TTS khoảng 100 triệu tham số có thể chạy CPU, công bố đầu 2026.
- **Unmute.** Pipeline kết hợp các thành phần trên.

Bài nêu mốc trên L40S tới 64 phiên đồng thời ở khoảng ba lần thời gian thực trong thiết lập thử. Đo lại theo runtime và ngân sách mỗi phiên.

### Sesame CSM

CSM (2025) dùng backbone Llama-3 với đầu codec Mimi. Hệ nhận văn bản và ngữ cảnh rồi sinh tiếng nói, theo hướng một chiều. Đây là ví dụ TTS điều kiện hóa theo hội thoại, có chức năng khác với cơ chế lắng nghe và phát đồng thời của Moshi.

### Các mốc so sánh trong bài

| Mô hình | Độ trễ hoặc nhịp | Tác vụ | Giấy phép hoặc cách truy cập |
| --- | --- | --- | --- |
| Moshi | 200 ms trên L4 | Hội thoại full-duplex | Trọng số CC BY 4.0 theo bản công bố. |
| Hibiki | 12,5 Hz | Dịch streaming Pháp → Anh | CC BY 4.0 theo checkpoint. |
| Hibiki-Zero | Theo khung codec | Nhiều ngôn ngữ nguồn sang Anh, không cần căn chỉnh từ | CC BY 4.0 theo checkpoint. |
| Sesame CSM-1B | 200 ms TTFA | TTS có ngữ cảnh | Apache-2.0. |
| GPT-4o Realtime | Khoảng 300 ms | API thoại | Thương mại. |
| Gemini 2.5 Live | Khoảng 350 ms | API thoại | Thương mại. |

![Luồng người dùng, văn bản và tiếng trả lời cùng chia đồng hồ khung. Khung chen lời có thể trùng lúc máy đang phát.](assets/sp-fullduplex.png)

*Luồng người dùng, văn bản và tiếng trả lời cùng chia đồng hồ khung. Khung chen lời có thể trùng lúc máy đang phát.*

## Thực hành

### Bước 1. Giao diện

Bài mô phỏng server WebSocket nhận và trả âm thanh liên tục. Bên trong, mô hình bước theo khung Mimi 80 ms. Giao thức mạng cụ thể có thể vận chuyển audio rồi mã hóa Mimi phía server, thay vì gửi trực tiếp token Mimi. Code dưới là phác thảo của bài.

```python
import asyncio
import websockets
from moshi.client_utils import encode_audio_mimi, decode_audio_mimi

async def moshi_chat():
    async with websockets.connect("ws://localhost:8998/api/chat") as ws:
        mic_task = asyncio.create_task(stream_mic_to(ws))
        spk_task = asyncio.create_task(stream_from_to_speaker(ws))
        await asyncio.gather(mic_task, spk_task)
```

### Bước 2. Vòng lặp full-duplex

```python
async def stream_mic_to(ws):
    async for chunk_80ms in mic_stream_at_12_5_hz():
        mimi_tokens = encode_audio_mimi(chunk_80ms)
        await ws.send(serialize(mimi_tokens))

async def stream_from_to_speaker(ws):
    async for msg in ws:
        mimi_tokens, text_token = deserialize(msg)
        audio = decode_audio_mimi(mimi_tokens)
        await play(audio)
```

Hai chiều chạy đồng thời. Có thể dùng Python asyncio hoặc futures trong Rust.

### Bước 3. Mục tiêu huấn luyện

Ở khung $t$ dài 80 ms:

- Đầu vào gồm `user_mimi[0..t]`, `moshi_mimi[0..t-1]` và `moshi_text[0..t-1]`.
- Dự đoán `moshi_text[t]` rồi `moshi_mimi[t, codebook_0..7]`.

Token chữ đi trước mã audio. Depth Transformer dự đoán thứ tự giữa các codebook trong một khung.

### Bước 4. Điểm phù hợp và giới hạn của Moshi

Moshi phù hợp khi cần đáp lời dưới khoảng 250 ms, phản hồi đệm ngắn và chen lời tự nhiên. Dùng một mô hình giảm mã nối giữa ASR, LLM và TTS. Việc gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, suy luận dài, trả lời lĩnh vực hẹp bằng nguồn đáng tin và quy trình doanh nghiệp có thể cần một LLM riêng hoặc pipeline có kiểm soát từng khâu.

## Áp dụng

| Tình huống | Phương án trong bài |
| --- | --- |
| Bạn đồng hành bằng giọng ưu tiên độ trễ | Moshi. |
| Dịch khi gọi trực tiếp | Hibiki theo cặp ngôn ngữ hỗ trợ. |
| Demo và nghiên cứu tiếng nói | Moshi hoặc CSM. |
| Trợ lý doanh nghiệp dùng công cụ | Pipeline bài 12. |
| TTS với ngữ cảnh giọng tùy chỉnh | Sesame CSM. |
| Speech-to-speech qua API | GPT-4o Realtime hoặc Gemini 2.5 Live, chọn theo ngôn ngữ và tính năng. |

## Các lỗi thường gặp

- **Kỳ vọng gọi công cụ sẵn.** Ghép đường LLM và runtime công cụ khi cần chức năng này.
- **Điều kiện hóa một giọng mới.** Checkpoint Moshi có nhân vật đã học. Cần giải pháp riêng để thay giọng.
- **Độ phủ ngôn ngữ.** Phụ thuộc checkpoint và dữ liệu. Phân biệt hội thoại đa ngôn ngữ với dịch đồng thời.
- **Chi phí phiên.** Phiên thoại giữ trạng thái mô hình và dùng GPU liên tục. Đo quy mô phiên đồng thời trước triển khai.

## Đầu ra của bài

Lưu tại `outputs/skill-duplex-pipeline.md` để cân nhắc kiến trúc nối tầng và full-duplex theo tác vụ.

```markdown
---
name: duplex-pipeline
description: Chọn full-duplex hoặc pipeline VAD, STT, LLM và TTS theo nhu cầu hội thoại.
version: 1.0.0
phase: 6
lesson: 15
tags: [moshi, hibiki, full-duplex, voice-agent, streaming]
---

Với độ trễ, yêu cầu gọi công cụ, ngôn ngữ, phần cứng và chạy đám mây hay thiết bị, hãy trả về:
1. Kiến trúc. Full-duplex (Moshi, GPT-4o Realtime, Gemini Live) hoặc nối tầng kiểu LiveKit. Nêu lý do một câu.
2. Mô hình. Moshi, Hibiki, Hibiki-Zero, Sesame CSM, GPT-4o Realtime, Gemini 2.5 Live hoặc pipeline truyền thống.
3. Quy mô. GPU cần mỗi phiên, số phiên đồng thời tối đa và ảnh hưởng khởi động lạnh.
4. Công cụ. Nếu cần, thiết kế hệ lai duplex và LLM ngoài hoặc dùng pipeline để kiểm soát gọi công cụ.
5. Ngôn ngữ. Xác minh độ phủ của từng checkpoint và từng chiều dịch.
Với tác tử doanh nghiệp cần công cụ và truy hồi, thử pipeline hoặc phương án lai. Với mục tiêu dưới 250 ms, đo cả thời gian luân phiên. Dùng tải thử để xác định số phiên Moshi mỗi GPU thay vì suy rộng mốc bốn phiên.

Ví dụ đầu vào: “Bạn luyện nói ngoại ngữ Anh và Pháp, đáp dưới 250 ms, 10.000 người hoạt động mỗi ngày.”
Ví dụ đầu ra:
- Kiến trúc: full-duplex, vì mục tiêu trễ và hội thoại tự nhiên phù hợp thế mạnh Moshi.
- Mô hình: Chọn checkpoint Moshi theo từng ngôn ngữ và kiểm giấy phép CC BY 4.0 của trọng số tương ứng.
- Quy mô: Nếu đỉnh là 10% của 10.000 người, 1.000 phiên đỉnh. Với 4–6 phiên trên một L4 trong thử nghiệm, cần khoảng 167–250 GPU trước dự phòng, thay vì 1.500 GPU như mốc nguyên bản chưa khớp phép tính. Có thể thử chế độ nhẹ với Pocket TTS và ASR chạy tại chỗ.
- Công cụ: Gợi ý ngữ pháp và dịch cụm câu chuyển qua một LLM nhỏ; phần còn lại là hội thoại.
- Ngôn ngữ: Đo Anh và Pháp riêng. Phân biệt hỗ trợ hội thoại của Moshi với cặp dịch Hibiki-Zero; các mở rộng cần dữ liệu huấn luyện.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/15-streaming-speech-to-speech-moshi-hibiki/outputs/skill-duplex-pipeline.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để mô phỏng tượng trưng hai luồng audio và luồng chữ.
2. **Vừa.** Lấy checkpoint Moshi từ Hugging Face, chạy server và thử một hội thoại. Đo thời gian từ khi nói xong tới tiếng đầu tiên của phản hồi.
3. **Khó.** So độ trễ P50 của trợ lý bài 12 với Moshi trên 20 phát ngôn giống nhau. Viết rõ điều kiện mà kiến trúc pipeline vẫn phù hợp hơn.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Full-duplex | Nghe và nói cùng lúc | Hai luồng audio cùng hoạt động qua một mô hình. |
| Inner monologue | Luồng chữ | Token chữ được phát cùng nội dung audio của Moshi. |
| Depth Transformer | Bộ dự đoán giữa codebook | Mạng nhỏ dự đoán mã theo tầng trong một khung 80 ms. |
| Mimi | Codec Kyutai | 12,5 Hz, cấu hình tám codebook trong ví dụ Moshi. |
| Streaming S2S | Tiếng nói vào và ra trực tiếp | Xử lý từng khúc cho hội thoại hay dịch. |
| Back-channeling | Tiếng đệm | Phản hồi ngắn để xác nhận đang nghe trong khi giữ mạch hội thoại. |

## Đọc thêm

- [Défossez et al. (2024). Moshi — speech-text foundation model](https://arxiv.org/html/2410.00037v2) · Mô hình nền audio–text Moshi.  
- [Kyutai Labs (2026). Hibiki-Zero](https://arxiv.org/abs/2602.11072) · Hibiki-Zero và huấn luyện không cần căn chỉnh từng từ.  
- [Sesame (2025). Crossing the uncanny valley of voice](https://www.sesame.com/research/crossing_the_uncanny_valley_of_voice) · Đặc tả Sesame CSM.  
- [Kyutai — Moshi repo](https://github.com/kyutai-labs/moshi) · Hướng dẫn cài và chạy server Moshi.  
- [OpenAI — Realtime API](https://platform.openai.com/docs/guides/realtime) · API tiếng nói tương tác.  
- [Kyutai — Delayed Streams Modeling](https://github.com/kyutai-labs/delayed-streams-modeling) · Framework Delayed Streams Modeling.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/voice-activity-detection-turn-taking) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/anti-spoofing-audio-watermarking)
