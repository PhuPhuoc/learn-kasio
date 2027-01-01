---
schema: 1
id: communication-protocols
legacyId: phase-16-multi-agent-and-swarms/03-communication-protocols
title: Giao thức truyền thông giữa các tác nhân
order: 3
numLabel: "03"
durationMin: 120
type: Thực hành
language: TypeScript
prereq: Phase 14 (Agent Engineering), Phase 16 · 01 (Khi nào nên dùng nhiều tác nhân ).
summary: Để cộng tác, các tác nhân cần thống nhất cấu trúc thông điệp, cách tìm
  nhau và cách theo dõi công việc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/03-communication-protocols/docs/en.md
---

## Mục tiêu học tập

- Triển khai khám phá và gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* MCP từ máy chủ bên ngoài.
- Xây Agent Card và endpoint tác vụ A2A để một tác nhân giao việc cho tác nhân khác qua HTTP.
- So mục đích của MCP, A2A, ACP và ANP, gồm dùng công cụ, cộng tác, audit và niềm tin phi tập trung.
- Ghép các mẫu trong một hệ, với MCP để khám phá công cụ và A2A để giao tác vụ.

## Vấn đề

Researcher, coder và reviewer có thể làm tốt phần riêng. Chuyển chuỗi văn bản qua lại ban đầu đơn giản. Khi coder hiểu sai bản tóm tắt, các tác nhân chờ nhau đến deadlock hoặc hai đội cần tích hợp, cách đó khó audit và mở rộng.

Hợp đồng truyền thông quy định cách trao đổi giữa các thành phần. MCP dùng cho công cụ. A2A dùng cho cộng tác ngang hàng. ACP nhấn mạnh audit doanh nghiệp. ANP phục vụ danh tính và niềm tin phi tập trung. Bài đọc ví dụ trên đường truyền, dựng mô phỏng hoạt động và ghép bốn mẫu.

## Khái niệm

### Vị trí của bốn giao thức

Mỗi giao thức giải một câu hỏi ở một lớp.

| Giao thức | Câu hỏi chính | Thành phần liên quan |
| --- | --- | --- |
| MCP | Tác nhân gọi công cụ thế nào? | Khám phá, gọi công cụ, chia sẻ ngữ cảnh |
| A2A | Tác nhân hợp tác theo mục tiêu thế nào? | Agent Card, vòng đời Task, streaming, thương lượng |
| ACP | Trao đổi có dấu vết kiểm toán thế nào? | Run, TrajectoryMetadata, tiếp tục phiên |
| ANP | Tác nhân ngoài tổ chức xác minh nhau thế nào? | DID, E2EE, thương lượng giao thức |

### Ôn lại MCP

Phase 13 trình bày MCP chi tiết. Đây là giao thức client-server để LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* kết nối công cụ và dữ liệu ngoài. Tác nhân khám phá rồi gọi công cụ do máy chủ cung cấp.

| Thứ tự | Bên gửi | Thông điệp |
| --- | --- | --- |
| 1 | Tác nhân → server MCP | Liệt kê công cụ. |
| 2 | Server MCP → tác nhân | Trả định nghĩa các công cụ truy cập DB, API hoặc tệp. |
| 3 | Tác nhân → server MCP | Gọi công cụ X. |
| 4 | Server MCP → tác nhân | Trả kết quả. |

Trong hệ nhiều tác nhân, lớp MCP nối tác nhân với công cụ. Cộng tác theo mục tiêu giữa các tác nhân cần hợp đồng bổ sung.

### A2A (Agent2Agent Protocol)

Google khởi xướng A2A, nay thuộc Linux Foundation theo bản gốc, với tên miền giao thức `lf.a2a.v1` và phiên bản 1.0.1 trong ví dụ. Mục tiêu là để các tác nhân tự chủ tìm nhau, thương lượng và giao tác vụ. Mỗi tác nhân công bố Agent Card tại URL quy ước.

#### Cách A2A hoạt động

```mermaid
sequenceDiagram
    participant C as Tác nhân client
    participant R as Tác nhân từ xa
    C->>R: GET /.well-known/agent-card.json
    R-->>C: Agent Card với kỹ năng, chế độ và yêu cầu bảo mật
    alt Thăm dò trạng thái
        C->>R: POST /message:send với returnImmediately
        R-->>C: Task đã nhận hoặc đang xử lý
        C->>R: GET /tasks/{id}
        R-->>C: Trạng thái Task và artifact
    else Gửi yêu cầu mới và theo dõi bằng SSE
        C->>R: POST /message:stream
        R-->>C: Task và statusUpdate
        R-->>C: artifactUpdate
        R-->>C: statusUpdate COMPLETED, đóng stream
    end
```

Với Task đã gửi qua `message:send`, máy chủ có hỗ trợ streaming có thể cung cấp `/tasks/{id}:subscribe` để đăng ký sự kiện của Task đang chạy.

#### Agent Card theo ví dụ

Ví dụ Agent Card trả về qua `GET /.well-known/agent-card.json`.

```json
{
  "name": "Research Agent",
  "description": "Searches documentation and summarizes findings",
  "version": "1.0.0",
  "supportedInterfaces": [
    {
      "url": "https://research-agent.example.com/a2a/v1",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    },
    {
      "url": "https://research-agent.example.com/a2a/rest",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ],
  "provider": {
    "organization": "Your Company",
    "url": "https://example.com"
  },
  "capabilities": {
    "streaming": true,
    "pushNotifications": false
  },
  "defaultInputModes": ["text/plain", "application/json"],
  "defaultOutputModes": ["text/plain", "application/json"],
  "skills": [
    {
      "id": "web-research",
      "name": "Web Research",
      "description": "Searches the web and synthesizes findings",
      "tags": ["research", "search", "summarization"],
      "examples": ["Research the latest changes in React 19"]
    },
    {
      "id": "doc-analysis",
      "name": "Documentation Analysis",
      "description": "Reads and analyzes technical documentation",
      "tags": ["docs", "analysis"],
      "inputModes": ["text/plain", "application/pdf"],
      "outputModes": ["application/json"]
    }
  ],
  "securitySchemes": {
    "bearer": {
      "httpAuthSecurityScheme": {
        "scheme": "Bearer",
        "bearerFormat": "JWT"
      }
    }
  },
  "securityRequirements": [{ "schemes": { "bearer": { "list": [] } } }]
}
```

- **Skills.** Khả năng của tác nhân có ID, thẻ và MIME type đầu vào, đầu ra. Client dùng chúng để chọn tác nhân phù hợp.
- **`supportedInterfaces`.** Một tác nhân có thể công bố cùng lúc các binding JSON-RPC, REST và gRPC.
- **Bảo mật.** `securitySchemes` đặt tên cơ chế và `securityRequirements` quy định cơ chế áp dụng, giúp client xác định cách xác thực trước khi gọi.

#### Vòng đời Task

Task là đơn vị công việc. Sơ đồ viết tắt tiền tố `TASK_STATE_` và tập trung vào các nhánh chính.

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED
    SUBMITTED --> WORKING
    SUBMITTED --> REJECTED: Từ chối
    WORKING --> INPUT_REQUIRED: Yêu cầu bổ sung dữ liệu
    INPUT_REQUIRED --> WORKING: Client bổ sung dữ liệu
    WORKING --> AUTH_REQUIRED: Yêu cầu xác thực hoặc cấp quyền
    AUTH_REQUIRED --> WORKING: Đã thỏa yêu cầu
    WORKING --> COMPLETED: Thành công
    WORKING --> FAILED: Lỗi
    WORKING --> CANCELED: Hủy
    COMPLETED --> [*]
    FAILED --> [*]
    CANCELED --> [*]
    REJECTED --> [*]
```

| Trạng thái | Kết thúc? | Ý nghĩa |
|---|---|---|
| `TASK_STATE_SUBMITTED` | Không | Đã nhận, chờ xử lý |
| `TASK_STATE_WORKING` | Không | Đang xử lý |
| `TASK_STATE_INPUT_REQUIRED` | Không | Tạm chờ dữ liệu từ client |
| `TASK_STATE_AUTH_REQUIRED` | Không | Tạm chờ xác thực hoặc cấp quyền |
| `TASK_STATE_COMPLETED` | Có | Hoàn tất thành công |
| `TASK_STATE_FAILED` | Có | Kết thúc vì lỗi |
| `TASK_STATE_CANCELED` | Có | Đã hủy |
| `TASK_STATE_REJECTED` | Có | Tác nhân từ chối thực hiện |

Đặc tả còn có giá trị `TASK_STATE_UNSPECIFIED`. Khi Task ở trạng thái kết thúc, gửi việc bổ sung bằng Task mới có cùng `contextId`.

#### Định dạng trên đường truyền

Ví dụ JSON-RPC 2.0 cho yêu cầu và phản hồi A2A, sau đó là ví dụ SSE qua HTTP.

**Client gửi tin nhắn**

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "msg-001",
      "role": "ROLE_USER",
      "parts": [{ "text": "Research React 19 compiler features" }]
    },
    "configuration": {
      "acceptedOutputModes": ["text/plain", "application/json"],
      "historyLength": 10
    }
  }
}
```

**Tác nhân trả Task**

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "task": {
      "id": "task-abc-123",
      "contextId": "ctx-xyz-789",
      "status": {
        "state": "TASK_STATE_COMPLETED",
        "timestamp": "2026-03-27T10:30:00Z"
      },
      "artifacts": [
        {
          "artifactId": "art-001",
          "name": "research-results",
          "parts": [{
            "data": {
              "findings": [
                "React 19 compiler auto-memoizes components",
                "No more manual useMemo/useCallback needed",
                "Compiler runs at build time, not runtime"
              ]
            },
            "mediaType": "application/json"
          }]
        }
      ]
    }
  }
}
```

**Luồng SSE**

```text
POST /message:stream HTTP/1.1
Content-Type: application/a2a+json
A2A-Version: 1.0

data: {"task":{"id":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_WORKING"}}}

data: {"statusUpdate":{"taskId":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_WORKING","message":{"messageId":"msg-002","role":"ROLE_AGENT","parts":[{"text":"Searching documentation..."}]}}}}
data: {"artifactUpdate":{"taskId":"task-123","contextId":"ctx-123","artifact":{"artifactId":"art-1","parts":[{"text":"partial findings..."}]},"append":true,"lastChunk":false}}

data: {"statusUpdate":{"taskId":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_COMPLETED"}}}
```

### ACP (Agent Communication Protocol)

IBM/BeeAI thiết kế ACP. Bài dùng đặc tả 0.2.0 theo OpenAPI 3.1.1 và ghi trạng thái đang hợp nhất vào A2A dưới Linux Foundation. ACP ưu tiên audit, tiếp tục phiên và theo dõi quỹ đạo. REST/JSON và kiểu `TrajectoryMetadata` cho phép đính kèm dấu vết bước xử lý hay lời gọi công cụ trong phản hồi.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Tác nhân ACP
    participant L as Nhật ký kiểm toán
    C->>A: POST /runs với mode sync
    A->>A: Chạy tác vụ
    A->>L: Ghi bước xử lý và lượt gọi công cụ
    A-->>C: Kết quả kèm TrajectoryMetadata
```

Mỗi lượt gọi có thể ghi tên công cụ, đầu vào, đầu ra và trường mô tả bước xử lý.

#### Khám phá tác nhân trong ACP

Bốn cách tìm tác nhân:

| Cách khám phá | Nơi lấy mô tả tác nhân |
| --- | --- |
| Runtime | `GET /agents` |
| Công khai | `.well-known/agent.yml` |
| Registry | Danh mục tập trung |
| Nhúng | Nhãn của container |

AgentManifest có cấu trúc gọn hơn Agent Card của A2A.

```json
{
  "name": "summarizer",
  "description": "Summarizes documents with source citations",
  "input_content_types": ["text/plain", "application/pdf"],
  "output_content_types": ["text/plain", "application/json"],
  "metadata": {
    "tags": ["summarization", "RAG"],
    "framework": "BeeAI",
    "capabilities": [
      {
        "name": "Document Summarization",
        "description": "Condenses long documents into key points"
      }
    ],
    "recommended_models": ["llama3.3:70b-instruct-fp16"],
    "license": "Apache-2.0",
    "programming_language": "Python"
  }
}
```

#### Vòng đời Run

ACP gọi mỗi lần thực thi là Run, có ba chế độ.

| Chế độ | Hành vi |
|---|---|
| `sync` | Chờ và trả kết quả đầy đủ |
| `async` | Trả 202 ngay, client truy vấn `GET /runs/{id}` |
| `stream` | Phát sự kiện SSE trong lúc làm |

```mermaid
stateDiagram-v2
    [*] --> created
    created --> in_progress
    in_progress --> completed: Thành công
    in_progress --> failed: Lỗi
    in_progress --> awaiting: Chờ dữ liệu
    awaiting --> in_progress: Client tiếp tục
    in_progress --> cancelling: Nhận yêu cầu hủy
    cancelling --> cancelled
    completed --> [*]
    failed --> [*]
    cancelled --> [*]
```

#### TrajectoryMetadata và dấu vết audit

Từng phần thông điệp có thể mang metadata mô tả hành động đã quan sát.

```json
{
  "role": "agent/researcher",
  "parts": [
    {
      "content_type": "text/plain",
      "content": "The weather in San Francisco is 72F and sunny.",
      "metadata": {
        "kind": "trajectory",
        "message": "I need to check the weather for this location",
        "tool_name": "weather_api",
        "tool_input": { "location": "San Francisco, CA" },
        "tool_output": { "temperature": 72, "condition": "sunny" }
      }
    }
  ]
}
```

Bộ audit có thể biết công cụ nào được gọi và đầu vào, đầu ra tương ứng. Dấu vết thực thi giúp kiểm lại kết quả. Chất lượng bằng chứng phụ thuộc log được ghi và kiểm soát.

ACP cũng có `CitationMetadata` để ghi nguồn.

```json
{
  "kind": "citation",
  "start_index": 0,
  "end_index": 47,
  "url": "https://weather.gov/sf",
  "title": "NWS San Francisco Forecast"
}
```

### ANP (Agent Network Protocol)

ANP là giao thức cộng đồng mã nguồn mở do GaoWei Chang khởi xướng. Nó đặt câu hỏi cách các tác nhân thuộc tổ chức khác nhau xác minh danh tính mà không cần cơ quan cấp danh tính chung. Dùng DID của W3C và mã hóa đầu cuối trong thiết kế. [Repo ANP](https://github.com/agent-network-protocol/AgentNetworkProtocol).

Ba lớp trong ví dụ:

| Lớp ANP | Trách nhiệm | Thành phần |
| --- | --- | --- |
| 3. Giao thức ứng dụng | Công bố và khám phá năng lực | Agent Description Document và endpoint khám phá |
| 2. Siêu giao thức | Thương lượng định dạng trên lớp tin cậy | Thương lượng bằng AI, sinh mã xử lý định dạng |
| 1. Danh tính và kênh an toàn | Làm nền cho các lớp trên | `did:wba`, xác minh chữ ký, HPKE (RFC 9180) |

#### Cấu trúc tài liệu DID

Ví dụ dùng phương thức `did:wba`. DID `did:wba:example.com:user:alice` phân giải tới `https://example.com/user/alice/did.json`.

```json
{
  "@context": [
    "https://www.w3.org/ns/did/v1",
    "https://w3id.org/security/suites/jws-2020/v1",
    "https://w3id.org/security/suites/secp256k1-2019/v1"
  ],
  "id": "did:wba:example.com:user:alice",
  "verificationMethod": [
    {
      "id": "did:wba:example.com:user:alice#key-1",
      "type": "EcdsaSecp256k1VerificationKey2019",
      "controller": "did:wba:example.com:user:alice",
      "publicKeyJwk": {
        "crv": "secp256k1",
        "x": "NtngWpJUr-rlNNbs0u-Aa8e16OwSJu6UiFf0Rdo1oJ4",
        "y": "qN1jKupJlFsPFc1UkWinqljv4YE0mq_Ickwnjgasvmo",
        "kty": "EC"
      }
    },
    {
      "id": "did:wba:example.com:user:alice#key-x25519-1",
      "type": "X25519KeyAgreementKey2019",
      "controller": "did:wba:example.com:user:alice",
      "publicKeyMultibase": "z9hFgmPVfmBZwRvFEyniQDBkz9LmV7gDEqytWyGZLmDXE"
    }
  ],
  "authentication": [
    "did:wba:example.com:user:alice#key-1"
  ],
  "keyAgreement": [
    "did:wba:example.com:user:alice#key-x25519-1"
  ],
  "humanAuthorization": [
    "did:wba:example.com:user:alice#key-1"
  ],
  "service": [
    {
      "id": "did:wba:example.com:user:alice#agent-description",
      "type": "AgentDescription",
      "serviceEndpoint": "https://example.com/agents/alice/ad.json"
    }
  ]
}
```

- Ví dụ tài liệu tách khóa ký secp256k1 và khóa thỏa thuận X25519.
- `humanAuthorization` mô tả khóa có bước người duyệt, có thể gắn sinh trắc, mật khẩu hoặc HSM. Một giao dịch như chuyển tiền có thể đi qua đường này.
- `keyAgreement` là quan hệ cho khóa dùng trong mã hóa đầu cuối HPKE theo RFC 9180.
- `service` trỏ tới tài liệu Agent Description.

#### ANP xác minh niềm tin thế nào

Hai bên xác minh trực tiếp cho mỗi phiên tương tác, theo mẫu sau.

```mermaid
sequenceDiagram
    participant A as Tác nhân A
    participant M as Miền của A
    participant B as Tác nhân B
    A->>B: Gửi HTTP request kèm DID và chữ ký
    B->>M: Lấy tài liệu DID qua HTTPS
    M-->>B: Tài liệu DID và khóa công khai
    B->>B: Xác minh chữ ký
    B-->>A: Cấp access token phạm vi tối thiểu
    A->>B: Dùng token ở các yêu cầu tiếp theo
```

- TLS xác minh miền cung cấp tài liệu DID.
- Kiểm chữ ký theo DID xác minh quyền kiểm soát danh tính tương ứng.
- Cấp quyền tối thiểu cần thiết.

Các bên dùng bằng chứng trực tiếp từ DID thay cho điểm PageRank hoặc độ tin cậy lan truyền qua gossip.

#### Thương lượng siêu giao thức

Hai tác nhân có thể trao đổi khả năng để thống nhất định dạng khi chưa có schema chung.

```json
{
  "action": "protocolNegotiation",
  "sequenceId": 0,
  "candidateProtocols": "I can communicate using:\n1. JSON-RPC with hotel booking schema\n2. REST with OpenAPI 3.1 spec\n3. Natural language over HTTP",
  "modificationSummary": "Initial proposal",
  "status": "negotiating"
}
```

| Bước | Thông điệp `protocolNegotiation` | Nội dung |
| --- | --- | --- |
| 1. A → B | Đề xuất | Gửi `candidateProtocols`. |
| 2. B → A | Đề xuất lại | Chọn phương án phù hợp hoặc đưa phương án khác. |
| 3. A → B | Chấp nhận | Xác nhận định dạng đã thống nhất. |
| Khi chưa thống nhất | Trao đổi thêm | Tối đa 10 vòng trong ví dụ của bài, sau đó timeout. |

Ví dụ đề xuất qua tối đa 10 vòng. Trạng thái gồm `negotiating`, `rejected`, `accepted` và `timeout`. Khi đã thống nhất, hệ có thể sinh mã xử lý định dạng. Với triển khai thật, xác thực định dạng nhận được và cô lập phần mã sinh động trước khi chạy.

### Bảng so sánh

| Thuộc tính | MCP | A2A | ACP | ANP |
|---|---|---|---|---|
| Bên khởi xướng | Anthropic | Google / Linux Foundation | IBM / BeeAI | Cộng đồng |
| Định dạng | JSON-RPC | JSON-RPC, REST, gRPC | OpenAPI 3.1 REST | JSON-RPC |
| Dùng chính | Tác nhân gọi công cụ | Tác nhân giao việc | Tác nhân trao đổi có audit | Tác nhân xác minh danh tính |
| Khám phá | Danh sách công cụ | `/.well-known/agent-card.json` | `GET /agents`, `/.well-known/agent.yml` | `/.well-known/agent-descriptions` và endpoint DID |
| Danh tính | Theo transport và cấu hình | Cơ chế như OAuth, mTLS | Cấp máy chủ | `did:wba` và E2EE |
| Audit | Tùy hệ triển khai | Lịch sử Task cơ bản | TrajectoryMetadata | Tùy triển khai, chưa đặc tả đồng nhất |
| Máy trạng thái | Không có máy Task kiểu A2A trong ví dụ | 8 trạng thái Task và một giá trị chưa xác định | 7 trạng thái Run trong bài | Tùy giao thức ứng dụng |
| Streaming | SSE với Streamable HTTP phù hợp | SSE | SSE | Độc lập transport |
| Điểm riêng | Schema công cụ | Agent Card và Skill | Dấu vết quỹ đạo | Thương lượng định dạng |
| Nhu cầu | Công cụ và dữ liệu | Cộng tác động | Audit doanh nghiệp | Niềm tin xuyên tổ chức |
| Bối cảnh bản gốc | Ổn định | v1.0 | Đang hợp nhất vào A2A | Đang phát triển |

Bảng gốc ghi streaming của MCP là không áp dụng. [Đặc tả transport của MCP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) mô tả SSE trong Streamable HTTP.

### Cách ghép các giao thức

Có thể dùng nhiều giao thức trong một hệ.

```mermaid
flowchart TD
    subgraph I["Nội bộ"]
        R["Tác nhân nghiên cứu"] <-->|A2A| C["Tác nhân lập trình"]
        R -->|MCP| S["Công cụ tìm kiếm"]
        C -->|MCP| G["Công cụ GitHub"]
    end
    subgraph E["Ngoài tổ chức"]
        P["Tác nhân ngoài"]
        Q["Tác nhân đối tác"]
    end
    R <-->|ANP rồi A2A| P
    C <-->|ANP rồi A2A| Q
```

Phản hồi có thể kèm `TrajectoryMetadata` theo mẫu ACP để kiểm toán.

- MCP nối tác nhân với công cụ.
- A2A chuyển giao tác vụ cho tác nhân nội bộ hay đối tác.
- Mẫu ACP thêm metadata để audit.
- ANP xác minh danh tính bên ngoài biên quản lý.

![Giao tiếp đa tác nhân qua các lớp giao thức](assets/03-communication-protocols.png)

## Thực hành xây dựng

### Bước 1 · Kiểu thông điệp chung

Định nghĩa kiểu dữ liệu tương ứng ví dụ trong các giao thức.

```typescript
import crypto from "node:crypto";

type MessageRole = "ROLE_USER" | "ROLE_AGENT";

type MessagePart =
  | { text: string }
  | { data: unknown; mediaType: string }
  | { url: string; filename: string; mediaType: string };

type TrajectoryEntry = {
  reasoning: string;
  toolName?: string;
  toolInput?: unknown;
  toolOutput?: unknown;
  timestamp: number;
};

type AgentMessage = {
  id: string;
  role: MessageRole;
  parts: MessagePart[];
  trajectory?: TrajectoryEntry[];
  replyTo?: string;
  timestamp: number;
};

function createMessage(
  role: MessageRole,
  parts: MessagePart[],
  replyTo?: string
): AgentMessage {
  return {
    id: crypto.randomUUID(),
    role,
    parts,
    replyTo,
    timestamp: Date.now(),
  };
}

function textMessage(role: MessageRole, text: string): AgentMessage {
  return createMessage(role, [{ text }]);
}
```

`MessagePart` phân biệt văn bản, dữ liệu cấu trúc và tệp theo trường `text`, `data` hoặc `url` như ví dụ A2A 1.0, không cần thêm nhãn `kind`. `TrajectoryEntry` ghi dấu vết theo mẫu ACP.

### Bước 2 · Agent Card và registry

Xây khám phá tác nhân theo mẫu A2A.

```typescript
type Skill = {
  id: string;
  name: string;
  description: string;
  tags: string[];
  inputModes: string[];
  outputModes: string[];
};

type AgentInterface = {
  url: string;
  protocolBinding: string;
  protocolVersion: string;
};

type AgentCard = {
  name: string;
  description: string;
  version: string;
  supportedInterfaces: AgentInterface[];
  capabilities: {
    streaming: boolean;
    pushNotifications: boolean;
  };
  defaultInputModes: string[];
  defaultOutputModes: string[];
  skills: Skill[];
};

class AgentRegistry {
  private cards: Map<string, AgentCard> = new Map();

  register(card: AgentCard) {
    this.cards.set(card.name, card);
  }

  discoverBySkillTag(tag: string): AgentCard[] {
    return [...this.cards.values()].filter((card) =>
      card.skills.some((skill) => skill.tags.includes(tag))
    );
  }

  discoverByInputMode(mimeType: string): AgentCard[] {
    return [...this.cards.values()].filter(
      (card) =>
        card.defaultInputModes.includes(mimeType) ||
        card.skills.some((skill) => skill.inputModes.includes(mimeType))
    );
  }

  resolve(name: string): AgentCard | undefined {
    return this.cards.get(name);
  }

  listAll(): AgentCard[] {
    return [...this.cards.values()];
  }
}
```

Có thể tìm theo thẻ kỹ năng, MIME type đầu vào và tên, với nhiều ngữ cảnh hơn ánh xạ tên sang khả năng.

### Bước 3 · Vòng đời Task A2A

Xây máy trạng thái tác vụ.

```typescript
type TaskState =
  | "TASK_STATE_SUBMITTED"
  | "TASK_STATE_WORKING"
  | "TASK_STATE_INPUT_REQUIRED"
  | "TASK_STATE_AUTH_REQUIRED"
  | "TASK_STATE_COMPLETED"
  | "TASK_STATE_FAILED"
  | "TASK_STATE_CANCELED"
  | "TASK_STATE_REJECTED";

const TERMINAL_STATES: TaskState[] = [
  "TASK_STATE_COMPLETED",
  "TASK_STATE_FAILED",
  "TASK_STATE_CANCELED",
  "TASK_STATE_REJECTED",
];

type TaskStatus = {
  state: TaskState;
  message?: AgentMessage;
  timestamp: number;
};

type Artifact = {
  id: string;
  name: string;
  parts: MessagePart[];
};

type Task = {
  id: string;
  contextId: string;
  status: TaskStatus;
  artifacts: Artifact[];
  history: AgentMessage[];
};

type TaskEvent =
  | { statusUpdate: { taskId: string; status: TaskStatus } }
  | {
      artifactUpdate: {
        taskId: string;
        artifact: Artifact;
        append: boolean;
        lastChunk: boolean;
      };
    };

type TaskHandler = (
  task: Task,
  message: AgentMessage
) => AsyncGenerator<TaskEvent>;

class TaskManager {
  private tasks: Map<string, Task> = new Map();
  private handlers: Map<string, TaskHandler> = new Map();
  private listeners: Map<string, ((event: TaskEvent) => void)[]> = new Map();

  registerHandler(agentName: string, handler: TaskHandler) {
    this.handlers.set(agentName, handler);
  }

  subscribe(taskId: string, listener: (event: TaskEvent) => void) {
    const existing = this.listeners.get(taskId) ?? [];
    existing.push(listener);
    this.listeners.set(taskId, existing);
  }

  async sendMessage(
    agentName: string,
    message: AgentMessage,
    contextId?: string
  ): Promise<Task> {
    const handler = this.handlers.get(agentName);
    if (!handler) {
      const task = this.createTask(contextId);
      task.status = {
        state: "TASK_STATE_REJECTED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", `No handler for ${agentName}`),
      };
      return task;
    }

    const task = this.createTask(contextId);
    task.history.push(message);
    task.status = { state: "TASK_STATE_SUBMITTED", timestamp: Date.now() };

    this.processTask(task, handler, message).catch((err) => {
      task.status = {
        state: "TASK_STATE_FAILED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", String(err)),
      };
    });
    return task;
  }

  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  cancelTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || TERMINAL_STATES.includes(task.status.state)) return false;
    task.status = { state: "TASK_STATE_CANCELED", timestamp: Date.now() };
    this.emit(taskId, {
      statusUpdate: { taskId, status: task.status },
    });
    return true;
  }

  private createTask(contextId?: string): Task {
    const task: Task = {
      id: crypto.randomUUID(),
      contextId: contextId ?? crypto.randomUUID(),
      status: { state: "TASK_STATE_SUBMITTED", timestamp: Date.now() },
      artifacts: [],
      history: [],
    };
    this.tasks.set(task.id, task);
    return task;
  }

  private async processTask(
    task: Task,
    handler: TaskHandler,
    message: AgentMessage
  ) {
    task.status = { state: "TASK_STATE_WORKING", timestamp: Date.now() };
    this.emit(task.id, {
      statusUpdate: { taskId: task.id, status: task.status },
    });

    try {
      for await (const event of handler(task, message)) {
        if (TERMINAL_STATES.includes(task.status.state)) break;

        if ("statusUpdate" in event) {
          task.status = event.statusUpdate.status;
        }
        if ("artifactUpdate" in event) {
          const update = event.artifactUpdate;
          const existing = task.artifacts.find(
            (a) => a.id === update.artifact.id
          );
          if (existing && update.append) {
            existing.parts.push(...update.artifact.parts);
          } else {
            task.artifacts.push(update.artifact);
          }
        }
        this.emit(task.id, event);
      }
    } catch (err) {
      task.status = {
        state: "TASK_STATE_FAILED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", String(err)),
      };
      this.emit(task.id, {
        statusUpdate: { taskId: task.id, status: task.status },
      });
    }
  }

  private emit(taskId: string, event: TaskEvent) {
    for (const listener of this.listeners.get(taskId) ?? []) {
      listener(event);
    }
  }
}
```

Demo chuyển từ `TASK_STATE_SUBMITTED` sang `TASK_STATE_WORKING`, có thể chờ `TASK_STATE_INPUT_REQUIRED` rồi kết thúc. Handler là async generator phát `statusUpdate` và `artifactUpdate` theo dạng sự kiện SSE.

### Bước 4 · Dấu vết audit theo ACP

Bọc trao đổi bằng bộ theo dõi quỹ đạo.

```typescript
type AuditEntry = {
  runId: string;
  agentName: string;
  input: AgentMessage[];
  output: AgentMessage[];
  trajectory: TrajectoryEntry[];
  status: "created" | "in-progress" | "completed" | "failed" | "awaiting";
  startedAt: number;
  completedAt?: number;
  sessionId?: string;
};

class AuditableRunner {
  private log: AuditEntry[] = [];
  private handlers: Map<
    string,
    (input: AgentMessage[]) => Promise<{
      output: AgentMessage[];
      trajectory: TrajectoryEntry[];
    }>
  > = new Map();

  registerAgent(
    name: string,
    handler: (input: AgentMessage[]) => Promise<{
      output: AgentMessage[];
      trajectory: TrajectoryEntry[];
    }>
  ) {
    this.handlers.set(name, handler);
  }

  async run(
    agentName: string,
    input: AgentMessage[],
    sessionId?: string
  ): Promise<AuditEntry> {
    const entry: AuditEntry = {
      runId: crypto.randomUUID(),
      agentName,
      input: structuredClone(input),
      output: [],
      trajectory: [],
      status: "created",
      startedAt: Date.now(),
      sessionId,
    };
    this.log.push(entry);

    const handler = this.handlers.get(agentName);
    if (!handler) {
      entry.status = "failed";
      return entry;
    }

    entry.status = "in-progress";
    try {
      const result = await handler(input);
      entry.output = structuredClone(result.output);
      entry.trajectory = structuredClone(result.trajectory);
      entry.status = "completed";
      entry.completedAt = Date.now();
    } catch (err) {
      entry.status = "failed";
      entry.trajectory.push({
        reasoning: `Error: ${String(err)}`,
        timestamp: Date.now(),
      });
      entry.completedAt = Date.now();
    }
    return entry;
  }

  getFullAuditLog(): AuditEntry[] {
    return structuredClone(this.log);
  }

  getAuditLogForAgent(agentName: string): AuditEntry[] {
    return structuredClone(
      this.log.filter((e) => e.agentName === agentName)
    );
  }

  getAuditLogForSession(sessionId: string): AuditEntry[] {
    return structuredClone(
      this.log.filter((e) => e.sessionId === sessionId)
    );
  }

  getTrajectoryForRun(runId: string): TrajectoryEntry[] {
    const entry = this.log.find((e) => e.runId === runId);
    return entry ? structuredClone(entry.trajectory) : [];
  }
}
```

Mỗi lần chạy ghi đầu vào, đầu ra và sự kiện công cụ. Có thể truy vấn theo agent, phiên hay lượt chạy.

### Bước 5 · Xác minh danh tính theo mẫu ANP

```typescript
type VerificationMethod = {
  id: string;
  type: string;
  controller: string;
  publicKeyDer: string;
};

type DIDDocument = {
  id: string;
  verificationMethod: VerificationMethod[];
  authentication: string[];
  keyAgreement: string[];
  humanAuthorization: string[];
  service: { id: string; type: string; serviceEndpoint: string }[];
};

type AgentIdentity = {
  did: string;
  document: DIDDocument;
  privateKey: crypto.KeyObject;
  publicKey: crypto.KeyObject;
};

class IdentityRegistry {
  private documents: Map<string, DIDDocument> = new Map();

  publish(doc: DIDDocument) {
    this.documents.set(doc.id, doc);
  }

  resolve(did: string): DIDDocument | undefined {
    return this.documents.get(did);
  }

  verify(did: string, signature: string, payload: string): boolean {
    const doc = this.documents.get(did);
    if (!doc) return false;

    const authKeyIds = doc.authentication;
    const authKeys = doc.verificationMethod.filter((vm) =>
      authKeyIds.includes(vm.id)
    );

    for (const key of authKeys) {
      const publicKey = crypto.createPublicKey({
        key: Buffer.from(key.publicKeyDer, "base64"),
        format: "der",
        type: "spki",
      });
      const isValid = crypto.verify(
        null,
        Buffer.from(payload),
        publicKey,
        Buffer.from(signature, "hex")
      );
      if (isValid) return true;
    }
    return false;
  }

  requiresHumanAuth(did: string, operationKeyId: string): boolean {
    const doc = this.documents.get(did);
    if (!doc) return false;
    return doc.humanAuthorization.includes(operationKeyId);
  }
}

function createIdentity(domain: string, agentName: string): AgentIdentity {
  const did = `did:wba:${domain}:agent:${agentName}`;
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");

  const publicKeyDer = publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64");

  const keyId = `${did}#key-1`;
  const encKeyId = `${did}#key-x25519-1`;

  const document: DIDDocument = {
    id: did,
    verificationMethod: [
      {
        id: keyId,
        type: "Ed25519VerificationKey2020",
        controller: did,
        publicKeyDer,
      },
      {
        id: encKeyId,
        type: "X25519KeyAgreementKey2019",
        controller: did,
        publicKeyDer,
      },
    ],
    authentication: [keyId],
    keyAgreement: [encKeyId],
    humanAuthorization: [],
    service: [
      {
        id: `${did}#agent-description`,
        type: "AgentDescription",
        serviceEndpoint: `https://${domain}/agents/${agentName}/ad.json`,
      },
    ],
  };

  return { did, document, privateKey, publicKey };
}

function signPayload(identity: AgentIdentity, payload: string): string {
  return crypto
    .sign(null, Buffer.from(payload), identity.privateKey)
    .toString("hex");
}
```

`IdentityRegistry` mô phỏng phân giải DID từ bộ nhớ, còn hệ thực dùng tài liệu DID lấy qua HTTPS. Demo dùng Ed25519 cho chữ ký. Mục mang nhãn X25519 dùng dữ liệu mẫu, không khởi tạo cặp khóa X25519 hoặc phiên HPKE dùng được. Các mục `humanAuthorization` và `keyAgreement` minh họa cấu trúc, chưa thực thi toàn bộ cơ chế ANP.

### Bước 6 · Gateway giao thức

```mermaid
flowchart TD
    R["Yêu cầu đến"] --> V{"ANP xác minh DID"}
    V -->|Hợp lệ| D{"A2A tìm tác nhân"}
    V -->|Không hợp lệ| X["Từ chối"]
    D -->|Tìm thấy| A["Ghi lượt audit theo mẫu ACP"]
    D -->|Không tìm thấy| X
    A --> T["A2A tạo Task"]
    T --> O["Task và mục nhật ký audit"]
```

```typescript
class ProtocolGateway {
  private registry: AgentRegistry;
  private taskManager: TaskManager;
  private auditRunner: AuditableRunner;
  private identityRegistry: IdentityRegistry;

  constructor(
    registry: AgentRegistry,
    taskManager: TaskManager,
    auditRunner: AuditableRunner,
    identityRegistry: IdentityRegistry
  ) {
    this.registry = registry;
    this.taskManager = taskManager;
    this.auditRunner = auditRunner;
    this.identityRegistry = identityRegistry;
  }

  async delegateTask(
    fromDid: string,
    signature: string,
    targetAgent: string,
    message: AgentMessage,
    sessionId?: string
  ): Promise<{ task: Task; audit: AuditEntry } | { error: string }> {
    if (!this.identityRegistry.verify(fromDid, signature, message.id)) {
      return { error: "Identity verification failed" };
    }

    const card = this.registry.resolve(targetAgent);
    if (!card) {
      return { error: `Agent ${targetAgent} not found in registry` };
    }

    const audit = await this.auditRunner.run(
      targetAgent,
      [message],
      sessionId
    );
    const task = await this.taskManager.sendMessage(targetAgent, message);

    return { task, audit };
  }

  discoverAndDelegate(
    fromDid: string,
    signature: string,
    skillTag: string,
    message: AgentMessage
  ): Promise<{ task: Task; audit: AuditEntry } | { error: string }> {
    const candidates = this.registry.discoverBySkillTag(skillTag);
    if (candidates.length === 0) {
      return Promise.resolve({
        error: `No agents found with skill tag: ${skillTag}`,
      });
    }
    return this.delegateTask(
      fromDid,
      signature,
      candidates[0].name,
      message
    );
  }
}
```

Gateway xác minh chữ ký DID theo mẫu ANP, tìm tác nhân đích theo A2A, bọc thực thi để ghi audit theo ACP và tạo Task để theo dõi trạng thái.

### Bước 7 · Ghép hệ thống

```typescript
async function protocolDemo() {
  const registry = new AgentRegistry();
  registry.register({
    name: "researcher",
    description: "Searches and summarizes findings",
    version: "1.0.0",
    supportedInterfaces: [
      {
        url: "https://researcher.local/a2a/v1",
        protocolBinding: "JSONRPC",
        protocolVersion: "1.0",
      },
    ],
    capabilities: { streaming: true, pushNotifications: false },
    defaultInputModes: ["text/plain"],
    defaultOutputModes: ["text/plain", "application/json"],
    skills: [
      {
        id: "web-research",
        name: "Web Research",
        description: "Searches the web",
        tags: ["research", "search", "summarization"],
        inputModes: ["text/plain"],
        outputModes: ["application/json"],
      },
    ],
  });
  registry.register({
    name: "coder",
    description: "Writes code from specs",
    version: "1.0.0",
    supportedInterfaces: [
      {
        url: "https://coder.local/a2a/v1",
        protocolBinding: "JSONRPC",
        protocolVersion: "1.0",
      },
    ],
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["text/plain"],
    skills: [
      {
        id: "code-gen",
        name: "Code Generation",
        description: "Generates code",
        tags: ["coding", "generation"],
        inputModes: ["text/plain", "application/json"],
        outputModes: ["text/plain"],
      },
    ],
  });

  const taskManager = new TaskManager();
  const auditRunner = new AuditableRunner();

  const researchTrajectory: TrajectoryEntry[] = [];

  taskManager.registerHandler(
    "researcher",
    async function* (task, message) {
      yield {
        statusUpdate: {
          taskId: task.id,
          status: {
            state: "TASK_STATE_WORKING" as const,
            timestamp: Date.now(),
          },
        },
      };

      researchTrajectory.push({
        reasoning: "Searching for React 19 documentation",
        toolName: "web_search",
        toolInput: { query: "React 19 compiler features" },
        toolOutput: {
          results: ["react.dev/blog/react-19", "github.com/react/react"],
        },
        timestamp: Date.now(),
      });

      researchTrajectory.push({
        reasoning: "Extracting key findings from search results",
        toolName: "doc_analysis",
        toolInput: { url: "react.dev/blog/react-19" },
        toolOutput: {
          summary:
            "React 19 compiler auto-memoizes, no manual useMemo needed",
        },
        timestamp: Date.now(),
      });

      yield {
        artifactUpdate: {
          taskId: task.id,
          artifact: {
            id: crypto.randomUUID(),
            name: "research-results",
            parts: [
              {
                data: {
                  findings: [
                    "React 19 compiler auto-memoizes components",
                    "No more manual useMemo/useCallback needed",
                    "Compiler runs at build time, not runtime",
                  ],
                  sources: ["react.dev/blog/react-19"],
                },
                mediaType: "application/json",
              },
            ],
          },
          append: false,
          lastChunk: true,
        },
      };

      yield {
        statusUpdate: {
          taskId: task.id,
          status: {
            state: "TASK_STATE_COMPLETED" as const,
            timestamp: Date.now(),
          },
        },
      };
    }
  );

  auditRunner.registerAgent("researcher", async () => ({
    output: [
      textMessage("ROLE_AGENT", "React 19 compiler auto-memoizes components"),
    ],
    trajectory: researchTrajectory,
  }));

  const identityRegistry = new IdentityRegistry();

  const coderIdentity = createIdentity("coder.local", "coder");
  const researcherIdentity = createIdentity("researcher.local", "researcher");

  identityRegistry.publish(coderIdentity.document);
  identityRegistry.publish(researcherIdentity.document);

  const gateway = new ProtocolGateway(
    registry,
    taskManager,
    auditRunner,
    identityRegistry
  );

  console.log("=== Protocol Demo ===\n");

  console.log("1. Agent Discovery (A2A)");
  const researchAgents = registry.discoverBySkillTag("research");
  console.log(
    `   Found ${researchAgents.length} agent(s):`,
    researchAgents.map((a) => a.name)
  );

  console.log("\n2. Identity Verification (ANP)");
  const message = textMessage("ROLE_USER", "Research React 19 compiler features");
  const signature = signPayload(coderIdentity, message.id);
  const verified = identityRegistry.verify(
    coderIdentity.did,
    signature,
    message.id
  );
  console.log(`   Coder DID: ${coderIdentity.did}`);
  console.log(`   Signature verified: ${verified}`);

  console.log("\n3. Task Delegation (A2A + ACP + ANP)");
  const result = await gateway.delegateTask(
    coderIdentity.did,
    signature,
    "researcher",
    message,
    "session-001"
  );

  if ("error" in result) {
    console.log(`   Error: ${result.error}`);
    return;
  }

  console.log(`   Task ID: ${result.task.id}`);
  console.log(`   Task state: ${result.task.status.state}`);
  console.log(`   Artifacts: ${result.task.artifacts.length}`);

  console.log("\n4. Audit Trail (ACP)");
  console.log(`   Run ID: ${result.audit.runId}`);
  console.log(`   Status: ${result.audit.status}`);
  console.log(`   Trajectory steps: ${result.audit.trajectory.length}`);
  for (const step of result.audit.trajectory) {
    console.log(`     - ${step.reasoning}`);
    if (step.toolName) {
      console.log(`       Tool: ${step.toolName}`);
    }
  }

  console.log("\n5. Full Audit Log");
  const fullLog = auditRunner.getFullAuditLog();
  console.log(`   Total runs: ${fullLog.length}`);
  for (const entry of fullLog) {
    const duration = entry.completedAt
      ? `${entry.completedAt - entry.startedAt}ms`
      : "in-progress";
    console.log(`   ${entry.agentName}: ${entry.status} (${duration})`);
  }
}

protocolDemo().catch((err) => {
  console.error("Protocol demo failed:", err);
  process.exitCode = 1;
});
```

## Các lỗi khi triển khai

- **Trôi schema.** Card vẫn nói `application/json` dù cấu trúc đổi. Client cũ đọc sai. Quản lý phiên bản kỹ năng và schema đầu ra. Card có trường `version`.
- **Sai máy trạng thái.** Handler phát `TASK_STATE_COMPLETED` rồi tiếp tục gửi artifact. Task đã bất biến nên sự kiện có thể bị bỏ hoặc báo lỗi. `TaskManager` trong demo thoát vòng ở trạng thái kết thúc.
- **Phân giải niềm tin thất bại.** Miền không phục vụ tài liệu DID. Cần quy định chặn khi chưa xác minh để giữ nguyên tắc cấp quyền tối thiểu.
- **Log quỹ đạo phình to.** Hai trăm lần gọi công cụ có thể tạo bản ghi lớn. Cấu hình mức chi tiết, ghi tên và I/O cần thiết, che dữ liệu nhạy cảm và đặt thời hạn lưu tương ứng.
- **Khám phá dồn tải.** Năm mươi tác nhân cùng gọi `GET /agents` lúc mở phiên. Dùng cache Card có TTL, phân tán thời điểm gọi hoặc đăng ký kiểu push.

## Áp dụng

### Triển khai tham khảo

**A2A.** Đặc tả mã nguồn mở dưới Linux Foundation có SDK Python và TypeScript. Dùng cho cộng tác và khám phá động. [Đặc tả A2A](https://a2a-protocol.org/latest/specification/).

**ACP.** BeeAI tạo giao diện REST. Có thể dùng mẫu vòng đời Run và audit quỹ đạo cùng transport A2A. [Repo ACP](https://github.com/i-am-bee/acp).

**ANP.** Hệ cộng đồng đang phát triển, có SDK Python theo bài. Siêu giao thức là hướng thử nghiệm cho hệ xuyên tổ chức. [Repo ANP](https://github.com/agent-network-protocol/AgentNetworkProtocol).

**MCP.** Xem Phase 13 để tích hợp công cụ vào tác nhân.

### Chọn giao thức theo nhu cầu

```mermaid
flowchart TD
    S{"Cần gọi công cụ?"} -->|Có| M["MCP"]
    S -->|Không| T{"Tác nhân cần trao đổi?"}
    T -->|Không| N["Hàm nội bộ hoặc xử lý tại chỗ"]
    T -->|Có| C{"Cần dấu vết tuân thủ?"}
    C -->|Có| A["A2A và metadata theo mẫu ACP"]
    C -->|Không| O{"Cùng tổ chức?"}
    O -->|Có| I["A2A: Agent Card và Task"]
    O -->|Không| F{"Có hạ tầng chung?"}
    F -->|Có| B["A2A và message broker"]
    F -->|Không| D["ANP xác minh DID, A2A giao việc"]
```

Áp dụng câu hỏi theo từng đường giao tiếp. Một tác nhân có thể đồng thời dùng MCP để gọi công cụ và A2A để giao việc.

## Đưa vào dự án

- [`code/main.ts`](/api/resources/ai-engineering/multi-agent-and-swarms/communication-protocols/code/main.ts) mô phỏng nối các mẫu giao thức trong cùng chương trình.
- [`outputs/prompt-protocol-selector.md`](/api/resources/ai-engineering/multi-agent-and-swarms/communication-protocols/outputs/prompt-protocol-selector.md) hướng dẫn chọn các lớp phù hợp.

## Bài tập

1. **Giao việc qua nhiều chặng.** Mở rộng `TaskManager` để hàm xử lý của tác nhân có thể giao việc con cho tác nhân khác. Researcher nhận một tác vụ, giao riêng phần tìm kiếm và tóm tắt cho hai tác nhân chuyên trách, đợi cả hai hoàn thành rồi gộp kết quả vào artifact của mình.
2. **Phát luồng nhật ký kiểm toán.** Sửa `AuditableRunner` để hỗ trợ chế độ streaming. Dùng async generator phát từng bản chụp `AuditEntry` theo thời gian thực mỗi khi thêm một mục truy vết, trước khi có kết quả hoàn chỉnh.
3. **Luân chuyển khóa DID.** Mở rộng `IdentityRegistry` để công bố tài liệu với khóa cập nhật và liên kết `previousDid`. Trong demo, chấp nhận chữ ký từ khóa mới và khóa trước trong thời hạn chuyển tiếp đã xác định.
4. **Thương lượng giao thức.** Hai tác nhân trao đổi `protocolNegotiation`, chẳng hạn đề xuất JSON-RPC hoặc REST. Tối đa ba vòng rồi thống nhất hoặc timeout. Kết quả chọn `TaskManager` hoặc `AuditableRunner`.
5. **Giới hạn tốc độ khám phá.** Viết `RateLimitedRegistry` cache theo TTL và giới hạn truy vấn mỗi tác nhân mỗi giây. Mô phỏng 100 tác nhân khởi động đồng thời rồi đo chênh lệch.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| MCP | Giao thức công cụ | Client khám phá và dùng công cụ của server |
| A2A | Giao thức cộng tác | Agent Card, vòng đời Task, SSE và binding JSON-RPC, REST, gRPC |
| ACP | Tin nhắn tác nhân có audit | REST của IBM/BeeAI cho Run và metadata quỹ đạo |
| ANP | Danh tính tác nhân phi tập trung | Giao thức cộng đồng dùng DID, HPKE và thương lượng định dạng |
| Agent Card | Hồ sơ năng lực tác nhân | JSON ở URL quy ước mô tả Skill, MIME type, bảo mật và binding |
| DID | Định danh phi tập trung | Chuẩn W3C cho danh tính xác minh được. ANP dùng `did:wba` |
| TrajectoryMetadata | Dấu vết audit | Metadata về bước chạy, công cụ, đầu vào, đầu ra |
| Meta-protocol | Giao thức về cách trao đổi | Thương lượng định dạng khi chưa có schema chung |
| Task | Đơn vị công việc | Đối tượng có trạng thái, bất biến khi đã kết thúc |

## Đọc thêm

- [Google A2A specification](https://github.com/google/A2A)
- Đặc tả OpenAPI 3.1 cho lượt chạy và dữ liệu truy vết. [IBM/BeeAI ACP specification](https://github.com/i-am-bee/acp)
- Danh tính DID, mã hóa đầu cuối và thương lượng giao thức. [Agent Network Protocol](https://github.com/agent-network-protocol/AgentNetworkProtocol)
- [Model Context Protocol docs](https://modelcontextprotocol.io/)
- Chuẩn danh tính làm nền tảng cho ANP. [W3C Decentralized Identifiers](https://www.w3.org/TR/did-core/)
- Cơ chế mã hóa mà ANP dùng cho E2EE. [RFC 9180 (HPKE)](https://www.rfc-editor.org/rfc/rfc9180)
- Tiền thân học thuật của các giao thức tác nhân. [FIPA Agent Communication Language](http://www.fipa.org/specs/fipa00061/SC00061G.html)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/fipa-acl-heritage) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/primitive-model)
