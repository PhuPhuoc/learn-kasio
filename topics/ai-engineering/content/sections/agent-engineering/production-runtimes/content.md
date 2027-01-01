---
schema: 1
id: production-runtimes
legacyId: phase-14-agent-engineering/29-production-runtimes
title: "Runtime production: hàng đợi, sự kiện và lịch chạy"
order: 29
numLabel: "29"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Bài 13 và 22, Phase 14.
summary: Sáu cấu trúc thường gặp là request–response, streaming, thực thi bền
  vững, hàng đợi nền, sự kiện và lịch. Chọn theo yêu cầu sản phẩm trước khi chọn
  framework. Luôn có khả năng quan sát ở từng chặng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/29-production-runtimes/docs/en.md
---

## Mục tiêu học tập

- Nêu sáu cấu trúc runtime và ví dụ framework hoặc sản phẩm.
- Giải thích giá trị của checkpoint với tác vụ kéo dài.
- Mô tả runtime theo sự kiện và tình huống phù hợp Managed Agents.
- Giải thích vì sao cần trace trong tác vụ nhiều bước.

## Vấn đề

Production gặp timeout mạng ở bước 37, người dùng ngắt điện thoại, cron mất vì restart hoặc worker nền hết RAM. Hình dạng runtime quyết định lỗi nào giữ được công việc và phục hồi được.

## Khái niệm

### Request–response

HTTP đồng bộ, người dùng đợi hết. Theo ví dụ, phù hợp tác vụ ngắn dưới khoảng 30 giây. Dùng Agno FastAPI hoặc Mastra trên Express/Hono/Fastify/Koa. Quan sát bằng access log và span OTel.

### Streaming

Phát kết quả dần qua SSE hay WebSocket. LiveKit dùng WebRTC cho voice/video (bài 22). Frontend cần đọc stream. Đo thời gian từng chunk, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu và độ trễ đuôi.

### Thực thi bền vững

Checkpoint state sau mỗi bước để resume. Actor model AutoGen v0.4 (bài 14) giữ lỗi ở một agent. LangGraph (bài 13) lấy checkpoint làm điểm mạnh. Quan trọng khi không rõ số bước hoặc chi phí chạy lại cao.

### Hàng đợi và worker nền

Producer gửi job vào queue, worker lấy xử lý, trả kết quả qua webhook hoặc pub/sub. Hữu ích khi tác vụ có hàng chục tới hàng trăm bước. Dùng Celery, BullMQ, SQS và Lambda, hoặc cài đặt riêng. Theo dõi chiều sâu queue, phân phối thời gian mỗi job và số lượng trong DLQ.

### Theo sự kiện

Agent đăng ký sự kiện như email mới, mở PR hoặc trigger cron. Claude Managed Agents ở bài 17 hỗ trợ cách này, CrewAI Flows (bài 15) dựng graph theo sự kiện. Ghi nguồn trigger, độ trễ từ trigger tới lúc bắt đầu và độ trễ của agent.

### Theo lịch

Cron chạy định kỳ. Ghép với checkpoint nếu lượt chạy ban đêm lỗi cần tiếp tục. Dùng Kubernetes CronJob với framework bền vững hoặc dịch vụ cron của Render, Vercel.

### Các cấu hình triển khai được bài nêu

CrewAI Flows cho sự kiện, Agno FastAPI cho microservice Python, adapter Mastra để nhúng vào server, Pipecat/LiveKit Cloud cho voice quản lý, Claude Managed Agents cho chạy bất đồng bộ dài.

### Vai trò của observability

Span OTel GenAI (bài 23) kết hợp Langfuse, Phoenix hay Opik (bài 24) giúp tìm bước lỗi ở lần chạy dài. Khi có trace, có thể đọc thời gian, trạng thái và nguồn lỗi trước khi quyết định replay.

### Lỗi runtime điển hình

- Dùng request đồng bộ cho tác vụ năm phút làm client bỏ chờ và retry dồn.
- Thiếu DLQ khiến lỗi worker không có chỗ chờ xem xét.
- Job nền không xuất trace nên khó phát hiện sự cố.
- Bỏ checkpoint ở lượt dài không thể chịu chi phí khởi động lại.

```mermaid
flowchart TD
    N0["Yêu cầu ngắn"]
    N1["Request–response hoặc streaming"]
    N2["Phản hồi người dùng"]
    N3["Công việc kéo dài"]
    N4["Queue"]
    N5["Worker"]
    N6["Checkpoint"]
    N7["Kết quả job"]
    N8["Thất bại đã quá retry"]
    N9["DLQ"]
    N10["Sự kiện hoặc lịch"]
    N0 --> N1
    N1 --> N2
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
    N10 --> N4
```

[Hình PNG · Chọn runtime theo vòng đời tác vụ](/api/media/ai-engineering/sections/agent-engineering/assets/29-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/production-runtimes/code/main.py) chạy demo thư viện chuẩn: endpoint đồng bộ bằng hàm, streaming bằng generator, worker có DLQ, registry sự kiện và scheduler kiểu cron.

```bash
python3 code/main.py
```

Năm trace dùng cùng logic tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* để so vỏ runtime. Dạng thứ sáu, thực thi bền vững, được thực hành qua checkpoint ở bài 13.

## Sử dụng

Dùng đồng bộ cho chat ngắn, stream cho phản hồi tăng dần, checkpoint cho việc dài, queue cho batch *(chú thích: nhóm mẫu xử lý cùng lúc)*/nền, sự kiện cho phản ứng theo trigger và cron cho dọn bộ nhớ, eval hay báo cáo chi phí.

## Đóng gói để dùng lại

[`outputs/skill-runtime-shape.md`](/api/resources/ai-engineering/agent-engineering/production-runtimes/outputs/skill-runtime-shape.md) chọn cấu trúc và thêm phép đo cần theo dõi.

## Bài tập

1. Chuyển ReAct bài 01 sang cả sáu dạng trên stack hiện có. Ánh xạ từng dạng vào bề mặt sản phẩm.
2. Thêm DLQ ở demo queue, mô phỏng 10% job lỗi và báo kích thước DLQ.
3. Tạo eval agent chạy cron ban đêm trên 20 trace chính trong ngày.
4. Thêm backpressure cho streaming, tạm dừng tác nhân khi client đọc chậm. Việc này ảnh hưởng trần lượt thế nào?
5. Đọc Managed Agents và cân nhắc thời điểm chuyển từ tự host sang dịch vụ quản lý cho tác vụ dài.

## Thuật ngữ chính

| Thuật ngữ | Tên thường dùng | Ý nghĩa |
|---|---|---|
| Request–response | Đồng bộ | Chờ hết, thích hợp việc ngắn |
| Streaming | SSE/WS | Phát dần, đo độ trễ per chunk |
| Durable execution | Tiếp tục sau lỗi | Khôi phục state từ checkpoint |
| Queue-based | Job nền | Producer, worker pool và DLQ |
| Event-driven | Theo trigger | Chạy khi có sự kiện ngoài |
| DLQ | Dead-letter queue | Kho job không xử lý được |
| Claude Managed Agents | Harness quản lý | Chạy nền dài với cache và nén |

## Đọc thêm

- Chi tiết thực thi bền vững. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- Thực thi dài hạn bất đồng bộ có quản lý. [Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview)
- Tác vụ có thể cần hàng chục đến hàng trăm bước. [Anthropic, Introducing computer use](https://www.anthropic.com/news/3-5-models-and-computer-use)
- Cô lập lỗi theo mô hình actor. [AutoGen v0.4 (Microsoft Research)](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/orchestration-patterns) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/eval-driven-agent-development)
