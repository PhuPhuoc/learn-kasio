---
schema: 1
id: a2a-protocol
legacyId: phase-13-tools-and-protocols/19-a2a-protocol
title: A2A, giao thức liên lạc giữa các tác nhân
order: 19
numLabel: "19"
durationMin: 75
type: Thực hành xây dựng
language: Python, thư viện chuẩn
prereq: Bài 06 và 08, Phase 13
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/19-a2a-protocol/docs/en.md
---

## Mục tiêu học tập

- Khám phá tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* qua Agent Card và xác minh thẻ đã ký.
- Đọc vòng đời Task, Message, Part và Artifact.
- Chọn cách truyền A2A và hiểu ranh giới quan sát khi giao việc.

## Vấn đề

MCP giúp tác nhân gọi một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* cụ thể. Khi máy nghiên cứu muốn giao trọn việc viết cho một tác nhân khác, nó cần khám phá đối tác, gửi đầu vào, theo dõi công việc dài và nhận kết quả. A2A cung cấp hợp đồng cho việc đó và bảo toàn phần triển khai độc lập của đối tác.

## Khái niệm

### Agent Card

Tác nhân A2A công bố thẻ tại `/.well-known/agent-card.json`:

```json
{
  "name": "research-agent",
  "description": "Summarizes academic papers and drafts citations.",
  "version": "1.2.0",
  "supportedInterfaces": [
    {
      "url": "https://research.example.com/a2a",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {"streaming": true, "pushNotifications": true},
  "securitySchemes": {
    "bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}
  },
  "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/markdown"],
  "skills": [
    {
      "id": "summarize_paper",
      "name": "Summarize a paper",
      "description": "Read a paper PDF and produce a 3-paragraph summary.",
      "tags": ["research", "summarization"],
      "inputModes": ["text/plain", "application/pdf"],
      "outputModes": ["text/markdown"]
    }
  ]
}
```

Tải thẻ theo URL, chọn mục `supportedInterfaces` đầu tiên có `protocolBinding` tương thích, rồi đọc danh mục skill. Chế độ đầu vào và đầu ra là media type.

### Agent Card đã ký

`signatures` gồm các mục JWS RFC 7515 ký JSON chuẩn hóa RFC 8785 sau khi bỏ trường `signatures`. Bên đọc chuẩn hóa giống vậy và kiểm chữ ký theo khóa tin cậy để phát hiện giả mạo.

### Vòng đời Task

```text
TASK_STATE_SUBMITTED
  -> TASK_STATE_WORKING
  -> TASK_STATE_COMPLETED | TASK_STATE_FAILED | TASK_STATE_CANCELED | TASK_STATE_REJECTED

TASK_STATE_WORKING
  -> TASK_STATE_INPUT_REQUIRED
  -> TASK_STATE_WORKING (the client sends a message with the same taskId)
```

`SendMessage` bắt đầu, máy chủ tạo Task và chuyển trạng thái. Client đọc qua `GetTask` hoặc nghe SSE qua `SendStreamingMessage` và `SubscribeToTask`. Stream chứa `statusUpdate` và `artifactUpdate`, đóng khi đến trạng thái cuối.

### Message và Part

Message có `messageId`, `role` (`ROLE_USER` hay `ROLE_AGENT`) và một hoặc nhiều Part. Một Part có đúng một trường nội dung. `text` là văn bản, `raw` là byte tệp mã Base64 trong JSON thường kèm `filename` và `mediaType`, `url` là liên kết, `data` là JSON có cấu trúc. Kiểu được xác định từ trường hiện diện.

```json
{
  "messageId": "msg-001",
  "role": "ROLE_USER",
  "parts": [
    {"text": "Summarize this paper."},
    {"raw": "...", "filename": "paper.pdf", "mediaType": "application/pdf"},
    {"data": {"targetLength": "3 paragraphs"}, "mediaType": "application/json"}
  ]
}
```

### Artifact

Artifact là kết quả đã đặt tên, có kiểu.

```json
{
  "artifactId": "art-001",
  "name": "summary",
  "parts": [{"text": "...", "mediaType": "text/markdown"}]
}
```

Khi chia khối, mỗi `artifactUpdate` mang artifact, `append` và `lastChunk`. Bên gọi ghép khối.

### Ba cách ánh xạ giao thức

1. JSON-RPC 2.0 qua HTTP (`JSONRPC`), POST và SSE. Tên phương thức PascalCase: `SendMessage`, `SendStreamingMessage`, `GetTask`, `ListTasks`, `CancelTask`, `SubscribeToTask`, `CreateTaskPushNotificationConfig`, `GetTaskPushNotificationConfig`, `ListTaskPushNotificationConfigs`, `DeleteTaskPushNotificationConfig` và `GetExtendedAgentCard`.
2. `GRPC` dùng cùng phương thức trong môi trường gRPC.
3. `HTTP+JSON` dùng URL tài nguyên, ví dụ `POST /message:send` và `GET /tasks/{id}`.

Cả ba dùng chung mô hình dữ liệu. `supportedInterfaces` ghi binding và `protocolVersion`. Gửi `A2A-Version: 1.0` mỗi lần, vì thiếu tiêu đề được đọc như bản 0.3.

```http
POST /a2a HTTP/1.1
Host: research.example.com
Content-Type: application/json
A2A-Version: 1.0
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "msg-001",
      "role": "ROLE_USER",
      "parts": [{"text": "Summarize this paper."}]
    }
  }
}
```

### Giữ nội bộ tác nhân làm hộp đen

Bên gọi thấy trạng thái tác vụ và artifact. Lập luận nội bộ, thao tác công cụ và giao việc tiếp thuộc triển khai của bên nhận. Nhờ vậy các tổ chức cộng tác được mà giữ riêng cách triển khai.

### Mốc thời gian

- 09/04/2025, Google công bố A2A.
- 23/06/2025, chuyển sang Linux Foundation.
- 08/2025, hợp nhất ACP của IBM.
- 09/2025, có phần mở rộng AP2 cho thanh toán tác nhân.
- 04/2026, phát hành v1.0 với hơn 150 tổ chức hỗ trợ, theo bài gốc.

### Quan hệ với MCP

| Chiều so sánh | MCP | A2A |
|---|---|---|
| Công việc | Tác nhân gọi công cụ | Tác nhân giao việc cho tác nhân |
| Quan sát | Thấy lời gọi công cụ | Thấy ranh giới giao việc |
| Bên gọi | Runtime tác nhân | Tác nhân khác |
| Trạng thái | Kết quả gọi công cụ | Task có vòng đời |
| Phân quyền | OAuth 2.1, bài 16 | `securitySchemes` và `securityRequirements` trong Agent Card |
| Truyền tải | stdio, Streamable HTTP | JSON-RPC, gRPC, HTTP+JSON |

Hệ thống có thể dùng MCP làm lớp công cụ và A2A làm lớp cộng tác.

```mermaid
flowchart TD
    N0["SendMessage"]
    N1["Submitted"]
    N2["Working"]
    N3["Input required"]
    N4["Phản hồi người dùng"]
    N5["Completed"]
    N6["Artifact"]
    N7["Failed hoặc Cancelled"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N2
    N2 --> N5
    N5 --> N6
    N2 --> N7
```

[Hình PNG · Task A2A: làm việc, xin bổ sung và trả artifact](/api/media/ai-engineering/sections/tools-and-protocols/assets/19-05.png)

## Sử dụng

`code/main.py` mô phỏng qua bộ nhớ. Tác nhân viết công bố thẻ. Tác nhân nghiên cứu gửi `SendMessage` kèm một Part PDF và chỉ dẫn văn bản. Task đi qua `WORKING`, `INPUT_REQUIRED`, `WORKING`, `COMPLETED` rồi trả artifact văn bản. Quan sát JSON của thẻ, cách máy chủ gán ID, loại Part theo trường, lượt đặt câu hỏi và kết quả cuối.

## Đóng gói để dùng lại

`outputs/skill-a2a-agent-spec.md` tạo Agent Card JSON, schema skill và thiết kế đầu cuối cho tác nhân muốn nhận công việc từ tác nhân khác.

## Bài tập

1. Chạy `code/main.py` và theo cả vòng đời, gồm lượt `TASK_STATE_INPUT_REQUIRED` để xin làm rõ.
2. Thêm Agent Card đã ký. Tạo một JWS `HS256` trong `signatures`, ký JSON chuẩn hóa sau khi bỏ trường đó. Viết trình xác thực rồi thử sửa thẻ để kiểm lỗi.
3. Triển khai `SendStreamingMessage`. Tác nhân viết phát `task`, ba khối `artifactUpdate` và `statusUpdate` `TASK_STATE_COMPLETED` rồi đóng. Bên gọi tích lũy các khối.
4. Thiết kế tác nhân A2A bao máy chủ MCP. Ánh xạ từng công cụ thành một skill A2A và giải thích nội bộ nào sẽ bị lộ.
5. Đọc thông báo v1.0 và tìm tính năng chưa có framework nào triển khai vào 04/2026 theo bài gốc. Gợi ý là giao việc qua nhiều chặng.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| Agent Card | Tài liệu khám phá giao diện và năng lực |
| Skill | Năng lực công bố của tác nhân |
| Task | Đơn vị công việc có trạng thái |
| Message | Thông điệp có vai trò và các Part |
| Part | Một mục nội dung có kiểu |
| Artifact | Kết quả có định danh và kiểu |
| Binding | Cách ánh xạ cùng mô hình dữ liệu sang kênh truyền |
| JWS | Dạng chữ ký kiểm tính xác thực của thẻ |
| Opacity | Bảo toàn phần triển khai nội bộ phía nhận |

## Đọc thêm

- [a2a-protocol.org](https://a2a-protocol.org/latest/)
- [a2aproject/A2A — GitHub](https://github.com/a2aproject/A2A)
- [A2A v1.0.1 release](https://github.com/a2aproject/A2A/tree/v1.0.1)
- [Linux Foundation — A2A launch press release](https://www.linuxfoundation.org/press/linux-foundation-launches-the-agent2agent-protocol-project-to-enable-secure-intelligent-communication-between-ai-agents)
- [Google Cloud — A2A protocol upgrade](https://cloud.google.com/blog/products/ai-machine-learning/agent2agent-protocol-is-getting-an-upgrade)
- [Google Dev — A2A 1.0 milestone](https://discuss.google.dev/t/the-a2a-1-0-milestone-ensuring-and-testing-backward-compatibility/352258)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-auth-production) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/opentelemetry-genai)
