---
schema: 1
id: a2a-protocol
legacyId: phase-16-multi-agent-and-swarms/12-a2a-protocol
title: A2A — Giao thức giữa các tác nhân
order: 12
numLabel: "12"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn, `http.server`, `json`)
prereq: Phase 16 · 04 (Bốn thành phần).
summary: Google công bố A2A tháng 4/2025. Bài gốc ghi hơn 150 tổ chức ủng hộ đến
  tháng 4/2026. A2A bổ sung cho MCP. MCP nối tác nhân với công cụ, còn A2A nối
  tác nhân với tác nhân khác. A2A đặc tả Agent Card để khám phá, vòng đời Task,
  artifact có kiểu như văn bản, dữ liệu và video, cùng yêu cầu xác thực. Google
  Cloud đưa hỗ trợ A2A vào Vertex AI Agent Builder trong giai đoạn 2025–2026
  theo bài.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/12-a2a-protocol/docs/en.md
---

## Vấn đề

Khi tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* cần gọi tác nhân ở hệ khác, API HTTP và JSON tự thiết kế biến mỗi cặp thành một tích hợp riêng. A2A chuẩn hóa khám phá, tác vụ, binding truyền tin và artifact để hai hệ có thể hiểu hợp đồng của nhau.

## Khái niệm

### Bốn thành phần

**Agent Card.** Tài liệu JSON ở `/.well-known/agent-card.json` mô tả tên, kỹ năng, `supportedInterfaces` với URL, binding và phiên bản, loại dữ liệu mặc định và yêu cầu xác thực qua `securitySchemes`, `securityRequirements`. Client đọc card để khám phá.

```http
GET /.well-known/agent-card.json HTTP/1.1
Host: agent.example.com
```

```json
{
  "name": "code-review-agent",
  "description": "Reviews Python and TypeScript code.",
  "version": "1.0.0",
  "supportedInterfaces": [
    {
      "url": "https://agent.example.com",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {"streaming": false, "pushNotifications": false},
  "securitySchemes": {
    "bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}
  },
  "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
  "defaultInputModes": ["text/plain", "application/json"],
  "defaultOutputModes": ["application/json"],
  "skills": [
    {
      "id": "review-python",
      "name": "Review Python",
      "description": "Reviews Python code.",
      "tags": ["code-review", "python"]
    },
    {
      "id": "review-typescript",
      "name": "Review TypeScript",
      "description": "Reviews TypeScript code.",
      "tags": ["code-review", "typescript"]
    }
  ]
}
```

**Task.** Đơn vị việc bất đồng bộ có trạng thái. Luồng điển hình từ `TASK_STATE_SUBMITTED` sang `TASK_STATE_WORKING` rồi `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED` hoặc `TASK_STATE_CANCELED`. Client gửi tin nhắn và theo dõi qua polling hoặc đăng ký sự kiện.

**Artifact.** Kết quả có kiểu như văn bản, JSON cấu trúc, ảnh, video và âm thanh. Mỗi part chứa một dạng `text`, `raw`, `url` hoặc `data` và có thể ghi `mediaType`.

**Vòng đời ẩn cách giải.** Client thấy trạng thái và artifact. Server tự chọn framework, mô hình và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* dùng để xử lý.

### Phân vai giữa MCP và A2A

- **MCP** kết nối tác nhân với tool server qua JSON-RPC. Đặc tính trạng thái tùy transport và phiên bản.
- **A2A** trao đổi nhiệm vụ giữa các tác nhân có khả năng xử lý độc lập.

Một peer A2A có thể gọi MCP ở bên trong. Hai hợp đồng bao phủ hai lớp tích hợp.

### Luồng khám phá và theo dõi

| Thứ tự | Chiều | Ví dụ trong luồng polling |
| --- | --- | --- |
| 1 | Client → server | `GET /.well-known/agent-card.json` |
| 2 | Server → client | Agent Card dưới dạng JSON |
| 3 | Client → server | `POST /message:send` với `returnImmediately` |
| 4 | Server → client | Task có ID và trạng thái `TASK_STATE_SUBMITTED` |
| 5 | Client ↔ server | `GET /tasks/{id}` trả `TASK_STATE_WORKING` |
| 6 | Client ↔ server | `GET /tasks/{id}` trả `TASK_STATE_COMPLETED` kèm artifact |

Các tuyến trên dùng binding HTTP+JSON. Request ví dụ gửi `A2A-Version: 1.0`. `SendMessage` mặc định chờ đến trạng thái kết thúc hoặc gián đoạn. Client thăm dò đặt `configuration.returnImmediately` để nhận Task sớm.

`POST /message:stream` phát SSE, bắt đầu từ phản hồi `task` ở luồng tác vụ, rồi `statusUpdate` và `artifactUpdate`. `/tasks/{id}:subscribe` dùng để nối lại tác vụ còn hoạt động. Khi Task kết thúc, stream khép theo vòng đời phiên bản 1.0.

### Xác thực

- **Bearer token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.** Có thể dùng OAuth2 hoặc token opaque, mô tả bằng `httpAuthSecurityScheme` hoặc `oauth2SecurityScheme`.
- **mTLS.** Hai bên xác thực TLS, mô tả qua `mtlsSecurityScheme`.
- **API key.** Truyền qua header, query hoặc cookie theo `apiKeySecurityScheme`.

Card cho client biết `securitySchemes` và cơ chế cần thỏa qua `securityRequirements`. Server thực thi quyền trên từng request.

### Mức áp dụng theo bài đến tháng 4/2026

Bản gốc nêu hơn 150 tổ chức và ví dụ Vertex AI Agent Builder, Microsoft Agent Framework cùng adapter của LangGraph, CrewAI, AutoGen. Động lực là tích hợp qua biên tin cậy và kỹ thuật.

### Lúc A2A hữu ích

- Hai công ty cần trao đổi giữa tác nhân.
- Hai framework khác nhau cần hợp đồng gọi chung.
- Kết quả gồm video, JSON có cấu trúc hoặc âm thanh.
- Việc chạy hàng giờ cần trạng thái bất đồng bộ và theo dõi.

### Lúc chi phí giao thức lớn

- Với vi lời gọi dưới mili giây, ưu tiên RPC trực tiếp khi cần giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.
- Với tác nhân trong cùng tiến trình, hàm cục bộ có thể đủ.
- Nhóm nhỏ, hệ nội bộ và nhu cầu đơn giản có thể chưa cần đầy đủ mọi thành phần.

### A2A cùng ACP, ANP và NLIP

ACP của IBM/Linux Foundation là giao thức liên quan tập trung mạnh audit. ANP ưu tiên khám phá ngang hàng và danh tính phi tập trung. NLIP của Ecma, được bài ghi chuẩn hóa tháng 12/2025, dùng nội dung ngôn ngữ tự nhiên. Bài gốc xem A2A được dùng rộng nhất trong nhóm ngang hàng ở thời điểm tháng 4/2026. Đọc khảo sát Liu và cộng sự, arXiv:2505.02279, để so thêm.

![Khám phá tác nhân và theo dõi tác vụ A2A](assets/12-a2a-protocol.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/a2a-protocol/code/main.py) cài server và client A2A tối giản bằng `http.server` và JSON theo binding 1.0. Server mở Agent Card, nhận `POST /message:send`, quản lý trạng thái và trả artifact ở `GET /tasks/{id}`. Client đọc card, gửi tin với `returnImmediately`, thăm dò rồi đọc kết quả.

```
python3 code/main.py
```

Chương trình khởi động server ở localhost:8765 trên luồng nền và chạy client cùng máy. Demo minh họa khám phá, gửi, theo dõi và nhận artifact trong một lượt.

## Áp dụng

[`outputs/skill-a2a-integrator.md`](/api/resources/ai-engineering/multi-agent-and-swarms/a2a-protocol/outputs/skill-a2a-integrator.md) giúp chọn nội dung Agent Card, schema Task, xác thực và streaming hay polling.

## Đưa vào dự án

- Ghim phiên bản trong mỗi mục `supportedInterfaces` qua `protocolVersion` và gửi header phiên bản tương ứng.
- Thiết kế tạo tác vụ lũy đẳng. Khử yêu cầu trùng do thử mạng theo `messageId` hoặc khóa lũy đẳng có phạm vi client.
- Khai báo và kiểm schema artifact.
- Áp xác thực và giới hạn tần suất theo biên công bố endpoint.
- Giữ luồng riêng cho tác vụ lỗi để tìm kiểu lỗi lặp.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/a2a-protocol/code/main.py). Kiểm client tìm đúng server và nhận artifact.
2. Thêm skill như “summarize”, cập nhật card và cho client chọn theo loại việc. Request 1.0 không có trường skill chung theo mẫu, nên server định tuyến từ message parts.
3. Triển khai `POST /message:stream` với SSE, khởi đầu từ `task`, phát `statusUpdate` và đóng ở trạng thái kết thúc. Client cần đổi gì?
4. Đọc [đặc tả A2A](https://a2a-protocol.org/latest/specification/). Tìm ba yêu cầu bắt buộc còn thiếu trong demo.
5. So khám phá qua Agent Card và liệt kê công cụ MCP, chẳng hạn tên SDK `listTools`. Cân metadata tự mô tả với thăm dò năng lực trực tiếp.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| A2A | Agent-to-agent | Giao thức ngang hàng qua hệ thống, do Google khởi xướng năm 2025 |
| Agent Card | Hồ sơ tác nhân | JSON tại URL quy ước, mô tả kỹ năng, binding và yêu cầu xác thực |
| Task | Đơn vị công việc | Đối tượng lưu trạng thái và tài sản đầu ra |
| Artifact | Kết quả tác vụ | Dữ liệu có kiểu gồm văn bản, JSON và media |
| Opaque lifecycle | Ẩn cách giải | Client theo dõi trạng thái, server chọn cách làm |
| Discovery | Khám phá | Đọc card qua `GET /.well-known/agent-card.json` |
| MCP và A2A | Công cụ và peer | MCP nối agent–tool, A2A nối agent–agent |
| ACP / ANP / NLIP | Các giao thức liên quan | Các hướng audit, danh tính phi tập trung và nội dung tự nhiên |

## Đọc thêm

- Đặc tả chính thức. [A2A specification](https://a2a-protocol.org/latest/specification/)
- Bản gắn thẻ chứa docs/specification.md và specification/a2a.proto mà bài sử dụng. [A2A v1.0.1 release](https://github.com/a2aproject/A2A/tree/v1.0.1)
- Bài giới thiệu tháng 4/2025. [Google Developers Blog — A2A announcement](https://developers.googleblog.com/en/a2a-a-new-era-of-agent-interoperability/)
- Triển khai tham chiếu và SDK. [A2A GitHub repo](https://github.com/a2aproject/A2A)
- So sánh MCP, ACP, A2A và ANP. [Liu et al. — A Survey of Agent Interoperability Protocols](https://arxiv.org/html/2505.02279v1)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/handoffs-and-routines) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/shared-memory-blackboard)
