---
schema: 1
id: realtime-voice-assistant
legacyId: phase-19-capstone-projects/03-realtime-voice-assistant
title: Trợ lý giọng nói thời gian thực — ASR đến LLM đến TTS (Capstone)
order: 3
numLabel: "03"
durationMin: 1800
type: Capstone
language: Python (tác nhân + pipeline), TypeScript (client web)
prereq: Phase 6 (giọng nói và âm thanh), Phase 7 (transformer ), Phase 11 (kỹ
  thuật LLM ), Phase 13 (công cụ ), Phase 14 (tác nhân), Phase 17 (hạ tầng)
summary: 'Một tác nhân giọng nói cảm thấy "đúng" có độ trễ đầu-cuối dưới 800ms,
  biết khi nào bạn ngừng nói, xử lý được chen ngang (barge-in), và gọi được công
  cụ mà không làm treo luồng âm thanh. Retell, Vapi, LiveKit Agents, và Pipecat
  đều chạm ngưỡng này năm 2026. Họ làm được nhờ cùng một hình hài: một ASR dạng
  dòng, một bộ phát hiện hết lượt, một LLM dạng dòng, và một TTS dạng dòng, tất
  cả nối qua WebRTC với ngân sách độ trễ khắt khe ở mọi chặng. Hãy xây một cái,
  đo WER và MOS cùng tỉ lệ cắt nhầm, và chạy nó dưới tình trạng mất gói tin.'
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/03-realtime-voice-assistant/docs/en.md
---

**Phase liên quan:** P6 · P7 · P11 · P13 · P14 · P17

## Bài toán

Giọng nói là hạng mục UX AI chuyển động nhanh nhất trong 2025-2026. Trần kỹ thuật hạ xuống mỗi quý. OpenAI Realtime API, Gemini 2.5 Live, Cartesia Sonic-2, ElevenLabs Flash v3, LiveKit Agents 1.0, và Pipecat 0.0.70 đều đưa mốc phát âm thanh đầu tiên dưới 800ms vào tầm tay. Ngưỡng yêu cầu không chỉ là độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*. Đó là cảm giác tương tác: không cắt ngang người dùng, không bị cắt ngang, phục hồi từ một lần ngắt giữa câu, gọi công cụ giữa cuộc trò chuyện mà không làm dừng âm thanh, chịu được mạng di động chập chờn.

Bạn không thể đạt điều đó bằng cách ghép ba lời gọi REST. Kiến trúc là dòng chảy pipelined xuyên suốt. Hãy xây nó và các kiểu thất bại sẽ lộ ra: một VAD được tinh chỉnh cho âm thanh điện thoại lại kích hoạt trên ti vi ở nền, một bộ phát hiện hết lượt chờ dấu câu sẽ không bao giờ đến, một TTS đệm 400ms trước khi phát. Capstone là sửa từng lỗi này dưới tải và công bố một báo cáo độ trễ-và-chất lượng.

## Khái niệm

Pipeline có năm tầng dạng dòng: **âm thanh vào** (WebRTC từ trình duyệt hoặc PSTN), **ASR** (bản ghi chép từng phần dạng dòng từ Deepgram Nova-3 hoặc faster-whisper), **phát hiện lượt** (VAD cộng một model phát hiện lượt nhỏ đọc bản ghi chép từng phần để tìm dấu hiệu hoàn tất), **LLM** (phát token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* dạng dòng ngay khi lượt được xem là hoàn tất), **TTS** (phát âm thanh dạng dòng trong khoảng ~200ms kể từ token đầu tiên của LLM).

Ba mối quan tâm xuyên suốt. **Chen ngang (Barge-in)**: khi người dùng bắt đầu nói trong lúc tác nhân đang nói, TTS bị huỷ và ASR tiếp nhận ngay lập tức. **Dùng công cụ**: lời gọi hàm giữa cuộc trò chuyện (thời tiết, lịch) phải chạy trên một kênh phụ mà không làm dừng âm thanh; tác nhân phát trước một token xác nhận ("một giây...") nếu độ trễ vượt 300ms. **Áp lực ngược (Backpressure)**: dưới mất gói tin, bản ghi chép từng phần được giữ lại, VAD nâng ngưỡng cổng tiếng nói, và tác nhân tránh nói đè lên một thông điệp chưa được xác nhận.

Ngưỡng đo lường mang tính định lượng. WER dưới 8% trên bộ đánh giá VAD Hamming ở SNR 15 dB. Thời điểm phát âm thanh đầu tiên p50 dưới 800ms trên 100 cuộc gọi được đo. Tỉ lệ cắt nhầm dưới 3%. MOS trên TTS lớn hơn 4,2. 50 cuộc gọi đồng thời trên một g5.xlarge. Những con số này chính là sản phẩm bàn giao.

## Kiến trúc

```
browser / Twilio PSTN
        |
        v
   WebRTC / SIP edge
        |
        v
  LiveKit Agents 1.0  (or Pipecat 0.0.70)
        |
   +----+--------------+--------------+-----------------+
   |                   |              |                 |
   v                   v              v                 v
  ASR              VAD v5         turn-detector     side-channel
(Deepgram         (Silero)          (LiveKit)        tools
 Nova-3 /         speech-gate    completion score    (weather,
 Whisper-v3)      per 20ms        on partials        calendar)
   |                   |              |
   +--------+----------+--------------+
            v
        LLM (streaming)
     GPT-4o-realtime / Gemini 2.5 Flash /
     cascaded Claude Haiku 4.5
            |
            v
        TTS streaming
     Cartesia Sonic-2 / ElevenLabs Flash v3
            |
            v
     audio back to caller
            |
            v
   OpenTelemetry voice traces -> Langfuse
```

## Ngăn xếp công nghệ

- Truyền tải: LiveKit Agents 1.0 (WebRTC) cộng cổng Twilio PSTN; Pipecat 0.0.70 làm khung thay thế
- ASR: Deepgram Nova-3 (dạng dòng, bản từng phần đầu tiên dưới 300ms) hoặc faster-whisper Whisper-v3-turbo tự lưu trữ
- VAD: Silero VAD v5 cộng bộ phát hiện lượt của LiveKit (transformer nhỏ đọc bản ghi chép từng phần)
- LLM: OpenAI GPT-4o-realtime để tích hợp chặt, Gemini 2.5 Flash Live, hoặc Claude Haiku 4.5 ghép tầng (phản hồi dạng dòng, đường âm thanh riêng)
- TTS: Cartesia Sonic-2 (byte đầu tiên nhanh nhất), ElevenLabs Flash v3, hoặc mã nguồn mở Orpheus để tự lưu trữ
- Công cụ: kênh phụ FastMCP cho thời tiết/lịch/đặt chỗ; tác nhân phát trước câu đệm nếu công cụ mất > 300ms
- Quan sát: span giọng nói OpenTelemetry, vết giọng nói Langfuse có phát lại âm thanh
- Triển khai: một g5.xlarge (24GB VRAM) cho Whisper + Orpheus tự lưu trữ; API dạng dịch vụ để có độ trễ thấp nhất

![Sơ đồ minh họa](assets/ce-voice-latency.png)

## Xây dựng

1. **Phiên WebRTC.** Dựng một phòng LiveKit và một client web truyền âm thanh từ micro. Trên máy chủ, gắn một worker tác nhân tham gia phòng.

2. **ASR dạng dòng.** Đưa khung PCM 20ms vào Deepgram Nova-3 (hoặc faster-whisper trên GPU). Đăng ký nhận bản ghi chép từng phần và bản cuối. Ghi lại độ trễ từng bản từng phần.

3. **VAD và bộ phát hiện lượt.** Chạy Silero VAD v5 trên luồng khung. Khi có sự kiện hết tiếng, kích hoạt bộ phát hiện lượt của LiveKit trên bản ghi chép từng phần mới nhất. Chỉ chốt "lượt hoàn tất" khi VAD báo im lặng 500ms và bộ phát hiện lượt chấm điểm hoàn tất > 0,6.

4. **Luồng LLM.** Khi lượt hoàn tất, bắt đầu lời gọi LLM với cuộc trò chuyện đang chạy cộng bản ghi chép cuối. Phát token ra dạng dòng. Ở token đầu tiên, chuyển giao cho TTS.

5. **Luồng TTS.** Cartesia Sonic-2 phát các khối âm thanh trở lại. Khối đầu tiên phải rời máy chủ trong vòng 200ms kể từ token đầu tiên của LLM. Phát khối vào phòng LiveKit; client phát qua bộ đệm jitter WebRTC.

6. **Chen ngang.** Khi VAD phát hiện tiếng nói mới của người dùng trong lúc TTS đang phát, huỷ luồng TTS ngay lập tức, bỏ phần còn lại của đầu ra LLM, và vũ trang lại ASR. Phát một span `tts_canceled`.

7. **Kênh phụ công cụ.** Đăng ký thời tiết và lịch làm công cụ gọi hàm. Khi được gọi, kích hoạt lời gọi đồng thời; nếu không có kết quả trong 300ms, cho LLM phát "một giây, để tôi kiểm tra" làm câu đệm; tiếp tục khi công cụ trả về.

8. **Khung đánh giá.** Ghi 100 cuộc gọi. Tính WER (đối chiếu bản ghi chép giữ riêng), tỉ lệ cắt nhầm (TTS bị huỷ khi người dùng còn đang nói giữa câu), thời điểm phát âm đầu tiên p50, MOS của TTS (người chấm hoặc NISQA), và bài kiểm tra jitter-mất gói (làm mất 3% gói tin).

9. **Thử tải.** Dẫn 50 cuộc gọi đồng thời trên một g5.xlarge với người gọi tổng hợp. Đo p95 thời điểm phát âm đầu tiên duy trì.

## Cách dùng

```
caller: "what is the weather in tokyo tomorrow"
[asr  ] partial @280ms: "what is the"
[asr  ] partial @540ms: "what is the weather"
[turn ] completion score 0.82 at @820ms; commit
[llm  ] tool call emitted @880ms
[tool ] weather.tokyo tomorrow -> 68/52 partly cloudy @940ms
[llm  ] first token @990ms
[tts  ] first audio-out @1040ms: "Tokyo tomorrow will be partly cloudy..."
turn latency: 1040ms user-stop -> audio-out
```

## Bàn giao

`outputs/skill-voice-agent.md` là sản phẩm bàn giao. Cho một lĩnh vực (chăm sóc khách hàng, lên lịch, hoặc kiosk), nó dựng một tác nhân LiveKit với pipeline ASR/VAD/LLM/TTS được tinh chỉnh theo ngưỡng đo lường. Tiêu chí chấm:

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Độ trễ đầu-cuối | Thời điểm phát âm đầu tiên p50 dưới 800ms trên 100 cuộc gọi được ghi |
| 20 | Chất lượng nhường lượt | Tỉ lệ cắt nhầm dưới 3% trên bộ đánh giá VAD Hamming |
| 20 | Tính đúng đắn khi dùng công cụ | Lời gọi công cụ giữa cuộc trò chuyện trả đúng dữ liệu mà không làm dừng âm thanh |
| 20 | Độ tin cậy dưới mất gói tin | WER và độ ổn định nhường lượt khi tiêm 3% mất gói |
| 15 | Độ đầy đủ của khung đánh giá | Các phép đo tái lập được với cấu hình công khai |
| **100** | | |

## Bài tập

1. Đổi Deepgram Nova-3 sang faster-whisper v3 turbo trên một g5.xlarge. Đo khoảng cách về độ trễ và WER. Chỉ ra nơi các quyết định CPU-so-với-GPU có ý nghĩa.

2. Thêm chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* trọng tài khi bị ngắt: tác nhân làm gì khi người dùng chen ngang trong lúc một lời gọi công cụ đang chạy? So sánh ba chính sách (huỷ cứng, chạy xong công cụ rồi dừng, xếp hàng lượt kế tiếp).

3. Chạy bài kiểm tra đối kháng cho bộ phát hiện lượt: cho người dùng im lặng dài giữa câu. Tinh chỉnh ngưỡng im lặng của VAD và ngưỡng điểm của bộ phát hiện lượt để cắt nhầm thấp nhất mà không vượt quá 900ms.

4. Triển khai cùng tác nhân trên PSTN qua Twilio. So sánh thời điểm phát âm đầu tiên của PSTN với WebRTC. Giải thích khác biệt về bộ đệm jitter và codec.

5. Thêm phát hiện hoạt động tiếng nói cho các ngôn ngữ không phải tiếng Anh (tiếng Nhật, tiếng Tây Ban Nha). Đo tỉ lệ kích hoạt nhầm của Silero VAD v5 so với các bản tinh chỉnh theo ngôn ngữ.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Thực chất nghĩa là gì |
|------|-----------------|------------------------|
| Phát hiện lượt | "Hết lời nói" | Bộ phân loại, dựa vào độ im lặng của VAD và bản ghi chép từng phần, quyết định người dùng đã nói xong |
| Chen ngang (Barge-in) | "Xử lý ngắt lời" | Huỷ TTS giữa lúc phát khi VAD phát hiện tiếng nói mới của người dùng |
| Thời điểm phát âm đầu tiên | "Độ trễ" | Thời gian từ lúc người dùng ngừng nói đến khi gói âm thanh đầu tiên rời máy chủ |
| VAD | "Cổng tiếng nói" | Model phân loại khung âm thanh là tiếng nói hay im lặng; Silero VAD v5 là mặc định năm 2026 |
| Bộ đệm jitter | "Làm mượt âm thanh" | Bộ đệm phía client giữ gói tin một chút để hấp thụ biến thiên mạng |
| Câu đệm | "Token xác nhận" | Cụm từ ngắn tác nhân phát ra để tránh im lặng khi công cụ chậm |
| MOS | "Điểm ý kiến trung bình" | Điểm chất lượng giọng nói cảm nhận được; NISQA là đại diện tự động |

## Đọc thêm

- [LiveKit Agents 1.0](https://github.com/livekit/agents) — khung tác nhân WebRTC tham chiếu
- [Pipecat](https://github.com/pipecat-ai/pipecat) — khung tác nhân dạng dòng ưu tiên Python thay thế
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime) — tham chiếu cho model giọng nói tích hợp
- [Tài liệu Deepgram Nova-3](https://developers.deepgram.com/docs) — tham chiếu ASR dạng dòng
- [Silero VAD v5](https://github.com/snakers4/silero-vad) — model VAD tham chiếu
- [Cartesia Sonic-2](https://docs.cartesia.ai) — tham chiếu TTS độ trễ thấp
- [Kiến trúc Retell AI](https://docs.retellai.com) — kiến trúc tác nhân giọng nói trong sản xuất
- [Ngăn xếp sản xuất của Vapi.ai](https://docs.vapi.ai) — tham chiếu sản xuất thay thế

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/rag-over-codebase) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/multimodal-document-qa)
