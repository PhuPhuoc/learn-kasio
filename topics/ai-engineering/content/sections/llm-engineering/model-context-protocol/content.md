---
schema: 1
id: model-context-protocol
legacyId: phase-11-llm-engineering/14-model-context-protocol
title: Giao thức ngữ cảnh mô hình (MCP)
order: 14
numLabel: "14"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Bài 09, Bài 03
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/14-model-context-protocol/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/model-context-protocol/code/main.py) · [tests/test_main.py](/api/resources/ai-engineering/llm-engineering/model-context-protocol/code/tests/test_main.py)

> MCP cung cấp cho ứng dụng chủ AI một giao thức chung để khám phá và gọi công cụ, đọc tài nguyên và lấy prompt. Bản sửa đổi 2026-07-28 dùng yêu cầu phi trạng thái. Mỗi yêu cầu tự mang thông tin về phiên bản và năng lực của client, thay cho bước bắt tay gắn với kết nối.


## Mục tiêu học tập

- Phân biệt host, client, server, lớp truyền tải và các đối tượng cơ bản do server cung cấp.
- Tạo yêu cầu JSON-RPC có đủ metadata theo bản MCP 2026-07-28.
- Dùng `server/discover` để đọc phiên bản, danh tính và năng lực.
- Trả kết quả có kiểu và thông tin cache cho công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, tài nguyên và prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.
- Giải thích cách MCP phi trạng thái tương thích với server còn dùng bắt tay.
- Chọn ranh giới phù hợp cho trạng thái, truyền tải và phê duyệt.

## Bài toán

Ứng dụng cần truy vấn cơ sở dữ liệu, thao tác với lịch và đọc tệp. Nếu thiếu giao thức chung, mỗi host AI phải tự viết mã khám phá, gọi, xử lý lỗi, truyền tải và cấp quyền cho từng khả năng đó.

MCP giảm số tổ hợp tích hợp. Server công bố giao diện JSON-RPC chuẩn. Client tương thích có thể khám phá giao diện, trình bày cho mô hình hoặc người dùng, gọi và diễn giải kết quả mà không cần adapter riêng cho mỗi server. Việc chọn công cụ nào, xử lý nội dung thiếu tin cậy và lưu trạng thái ứng dụng bền vững vẫn thuộc trách nhiệm của host và server.

## Khái niệm

![MCP truyền ngữ cảnh trong từng yêu cầu](assets/mcp-architecture.png)

*MCP truyền ngữ cảnh trong từng yêu cầu*

### Ba loại đối tượng server cung cấp

1. **Công cụ** là hành động có thể gọi. Mỗi công cụ có tên, mô tả, JSON Schema đầu vào và hàm xử lý.
2. **Tài nguyên** là nội dung có tên, định địa chỉ bằng URI để client đọc.
3. **Prompt** là mẫu tái sử dụng mà host có thể cung cấp cho người dùng.

Host là ứng dụng AI. Một client trong host giao tiếp với một server. Lớp truyền tải chuyển thông điệp JSON-RPC giữa hai phía.

### Yêu cầu phi trạng thái thay bước bắt tay

MCP 2026-07-28 bỏ `initialize`, `notifications/initialized` và phiên ở cấp giao thức. Mỗi yêu cầu mang thông tin đủ để xử lý trong `params._meta`.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

Phiên bản giao thức và năng lực client là bắt buộc. Nên gửi cả danh tính client. Nếu thiếu `_meta`, thiếu trường bắt buộc hoặc sai kiểu, server trả Invalid Params (`-32602`). Nếu chuỗi phiên bản hợp lệ nhưng server chưa hỗ trợ, nó trả `UnsupportedProtocolVersionError` (`-32022`). Server có thể xử lý yêu cầu hợp lệ mà không cần đọc bản ghi bắt tay trước đó.

Ứng dụng vẫn có thể giữ trạng thái. Khi workflow cần tiếp tục qua nhiều lượt, server phát hành một định danh mờ để client truyền vào như tham số công cụ ở lượt sau. Server phải kiểm tra lại quyền mỗi lượt. Trạng thái ứng dụng vì vậy độc lập với kết nối và với `Mcp-Session-Id`.

### Khám phá và chọn phiên bản

Mọi server theo bản hiện đại triển khai `server/discover`. Kết quả công bố phiên bản hỗ trợ, năng lực và danh tính server.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {
      "tools": {},
      "resources": {},
      "prompts": {}
    },
    "ttlMs": 3600000,
    "cacheScope": "public",
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "demo-server",
        "version": "1.0.0"
      }
    }
  }
}
```

Client có thể gọi trực tiếp phương thức khác rồi xử lý lỗi phiên bản. Bước khám phá làm rõ năng lực cần hiển thị và phiên bản được chọn. Lỗi `-32022` chứa mảng `supported` và giá trị `requested` bị từ chối.

Với stdio, client hỗ trợ hai thế hệ bắt đầu bằng `server/discover`. Kết quả hợp lệ hoặc lỗi nhận diện được như `UnsupportedProtocolVersionError` xác nhận đây là server hiện đại. Lỗi chưa nhận diện được hoặc timeout cho phép quay về quy trình `initialize` của bản 2025-11-25.

### Kết quả có trạng thái rõ ràng

Mọi kết quả lõi của bản 2026-07-28 có `resultType`.

- `complete` cho biết thao tác đã xong.
- `input_required` cho biết server cần thêm một lượt Multi Round-Trip Requests (MRTR). Chỉ `tools/call`, `resources/read` và `prompts/get` được trả trạng thái này trong giao thức lõi.

Client xem kết quả từ server cũ thiếu `resultType` là hoàn tất. Server nên khai báo `io.modelcontextprotocol/serverInfo` trong `_meta` của mọi kết quả. Đây là danh tính tự khai dùng cho hiển thị, log và gỡ lỗi. Quyết định bảo mật cần dựa vào nguồn xác thực.

Kết quả liệt kê hoặc đọc có thêm `ttlMs` và `cacheScope`. Thứ tự `tools/list` ổn định và gợi ý độ mới cho phép cache khám phá đúng hạn, đồng thời giữ prefix prompt ổn định. `public` cho phép dùng cache chung. `private` giới hạn tái sử dụng trong ngữ cảnh gọi.

### Định dạng thông điệp và lớp truyền tải

MCP dùng JSON-RPC 2.0 qua stdio hoặc Streamable HTTP.

- Yêu cầu có `jsonrpc`, `id`, `method` và `params`.
- Phản hồi dùng cùng `id` và chứa `result` hoặc `error`.
- Thông báo thiếu `id` và chạy theo mô hình không đợi phản hồi.

Streamable HTTP hiện đại cung cấp một endpoint nhận POST. Mỗi thông điệp JSON-RPC dùng một POST. Với yêu cầu, server trả một object JSON hoặc một luồng SSE dành riêng cho yêu cầu, kết thúc bằng phản hồi cuối. POST chứa thông báo được chấp nhận trả HTTP 202 với body rỗng. Bản lõi này không định nghĩa thông báo từ client sang server qua Streamable HTTP.

Bản 2026-07-28 bỏ luồng GET MCP độc lập, endpoint DELETE phiên, `Mcp-Session-Id` và phát lại bằng `Last-Event-ID`. Thông báo thay đổi dài hạn dùng POST `subscriptions/listen` có phản hồi SSE mở.

### Yêu cầu client nhập thêm dữ liệu

Bản cũ cho server gửi `sampling/createMessage`, `roots/list` hoặc `elicitation/create` trên luồng. MRTR thay cơ chế này. Lời gọi công cụ, đọc tài nguyên hoặc lấy prompt đủ điều kiện sẽ trả `input_required` kèm ít nhất một trong `inputRequests` hoặc `requestState`.

Client thu thập dữ liệu được yêu cầu rồi thử lại phương thức gốc với ID JSON-RPC mới. Nó gửi `inputResponses` tương ứng và lặp lại chính xác `requestState` nếu có. Nếu bản đầu không có `inputRequests`, lần thử lại bỏ `inputResponses`.

Roots, Sampling và Logging vẫn hoạt động nhưng đã lỗi thời. Yêu cầu Roots hoặc Sampling hiện hữu đi trong `inputRequests` của MRTR. Với triển khai mới, ưu tiên tham số tệp/thư mục rõ ràng, URI tài nguyên, cấu hình server và tích hợp trực tiếp với nhà cung cấp mô hình. Dùng stderr để chẩn đoán qua stdio và OpenTelemetry cho telemetry production.

![Giao diện chung giảm số adapter theo cặp](assets/mcp-nxm-collapse.png)

*Giao diện chung giảm số adapter theo cặp*

## Tự xây dựng

### Bước 1. Đăng ký giao diện server

Hợp đồng yêu cầu đã đổi. Phần đăng ký vẫn gọn.

```python
server = MCPServer("demo-server")

@server.tool(
    "add",
    "Add two integers.",
    {
        "type": "object",
        "properties": {
            "a": {"type": "integer"},
            "b": {"type": "integer"}
        },
        "required": ["a", "b"]
    }
)
def add(a: int, b: int) -> dict:
    return {"sum": a + b}
```

`code/main.py` đăng ký thêm tài nguyên và prompt, dùng thư viện chuẩn để bạn theo dõi từng phong bì thông điệp mà SDK thường xử lý hộ.

### Bước 2. Đính kèm metadata vào mỗi yêu cầu

```python
def request(method, params=None):
    body_params = dict(params or {})
    body_params["_meta"] = {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {},
        "io.modelcontextprotocol/clientInfo": {
            "name": "demo-client",
            "version": "1.0.0"
        }
    }
    return {
        "jsonrpc": "2.0",
        "id": 1,
        "method": method,
        "params": body_params
    }
```

Server kiểm tra metadata ở mọi lượt, nên chỉ lưu trong đối tượng kết nối là không đủ.

### Bước 3. Có thể khám phá trước khi liệt kê

Gọi `server/discover`, chọn phiên bản hỗ trợ rồi gọi `tools/list`. Gọi thẳng `tools/list` cũng hợp lệ nếu đã biết phiên bản và xử lý được `-32022`.

Demo liệt kê công cụ theo tên và gắn `ttlMs`, `cacheScope`, `resultType` cùng danh tính server. Kết quả gọi công cụ hoàn tất và không cache, vì có thể phụ thuộc trạng thái hiện tại.

### Bước 4. Ánh xạ yêu cầu sang HTTP

POST `tools/call` từ xa mang các header tương ứng với body JSON-RPC.

```http
POST /mcp HTTP/1.1
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: add
```

`MCP-Protocol-Version` phải khớp phiên bản trong `_meta`. `Mcp-Method` bắt buộc trên mỗi yêu cầu JSON-RPC và phải khớp `method`. `Mcp-Name` bắt buộc cho `tools/call`, `resources/read`, `prompts/get` và phải khớp tên công cụ, URI tài nguyên hoặc tên prompt. Thiếu header bắt buộc hoặc sai giá trị sẽ trả HTTP 400 kèm `HeaderMismatch` (`-32020`).

### Bước 5. Thực thi kiểm soát an toàn bên ngoài trạng thái giao thức

- Kiểm tra quyền và audience trên mọi yêu cầu HTTP.
- Cho server cục bộ lắng nghe ở localhost, đồng thời kiểm tra `Origin` trên Streamable HTTP.
- Gắn `destructiveHint: true` cho công cụ sửa đổi dữ liệu và yêu cầu host phê duyệt.
- Truyền rõ phạm vi tệp và thư mục, thay cho Roots đã lỗi thời.
- Xem tài nguyên và đầu ra công cụ là dữ liệu thiếu tin cậy.
- Dành stdout cho JSON-RPC qua stdio. Ghi thông tin chẩn đoán vào stderr.

## Đưa vào sử dụng

Chạy từ thư mục bài trong repo.

```bash
python3 code/main.py
cd code
python3 -m unittest discover tests -v
```

Dòng đầu sẽ báo tìm thấy `demo-server` ở giao thức `2026-07-28`. Quan sát `MCPClient.request` dựng lại `_meta` ở từng lượt. Bỏ metadata khỏi một yêu cầu và kiểm tra server từ chối.

## Đóng gói sản phẩm

`outputs/skill-mcp-server-designer.md` biến một miền nghiệp vụ thành thiết kế MCP phi trạng thái. Tiêu chí nghiệm thu gồm kết quả khám phá, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* metadata từng yêu cầu, danh sách ổn định có thông tin cache, định danh trạng thái rõ ràng, header truyền tải, cấp quyền và phê duyệt.

**Mẫu thực hành kèm theo**

- [skill-mcp-server-designer.md](/api/resources/ai-engineering/llm-engineering/model-context-protocol/outputs/skill-mcp-server-designer.md) — Đặc tả `server/discover`, phiên bản được hỗ trợ và `_meta` từng request. Đặt kiểu kết quả, TTL/phạm vi cache, định danh trạng thái, mapping HTTP và lỗi. Thêm kiểm quyền mỗi lượt, phê duyệt thao tác sửa và bộ transcript nghiệm thu cho modern/legacy.

## Đào sâu MCP

Phase 13 tách bốn ranh giới production thành các bài xây dựng và kiểm chứng riêng.

1. [Hợp đồng và nội dung công cụ MCP](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md) trình bày schema đầu vào đóng, nội dung có cấu trúc, metadata định tuyến, phân trang bằng định danh mờ, cấp quyền cho gợi ý hoàn thành và phân biệt lỗi giao thức với lỗi nghiệp vụ công cụ.
2. [Độ tin cậy, hủy và điều tiết luồng MCP](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) trình bày hủy yêu cầu và tác vụ bền vững, deadline, idempotency, backpressure, buffering proxy và nối lại.
3. [Chuỗi cung ứng Registry MCP](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) trình bày bằng chứng namespace, nguồn gốc artifact, ghim phiên bản bất biến, sai lệch khi chạy, trạng thái Registry, bằng chứng chấp nhận và rollback.
4. [Kiểm tra tính tương thích MCP](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) trình bày bản ghi thông điệp chuẩn và lỗi, tách thế hệ phiên bản, so sánh SDK, bằng chứng proxy, che dữ liệu, kiểm tra sức khỏe và rollback.

Học theo thứ tự khi server đi qua ranh giới nhóm hoặc tin cậy. Bạn sẽ chuyển từ kiểm tra một phương thức chạy được sang kiểm tra hợp đồng vẫn an toàn và dễ chẩn đoán suốt quá trình triển khai.

## Bài tập

1. Thêm công cụ `subtract` và xác nhận `tools/list` vẫn đúng thứ tự chữ cái.
2. Bỏ khóa phiên bản và kiểm tra Invalid Params (`-32602`). Gửi phiên bản đúng định dạng nhưng chưa hỗ trợ `2025-11-25`. Xác nhận `-32022`, kiểm tra `requested` phản ánh phiên bản đó và chọn trong `supported`.
3. Cho server phát hành `draftId` khi tạo và yêu cầu trường này khi cập nhật. Giải thích vì sao đây là trạng thái ứng dụng.
4. Trả `input_required` từ công cụ cần người dùng xác nhận. Thử lại lời gọi với ID mới, mục `inputResponses` tương ứng và đúng `requestState`, theo quy trình MRTR.
5. Phác thảo client stdio hỗ trợ hai thế hệ. Xác định server hiện đại bằng kết quả hoặc lỗi nhận diện được. Chỉ quay về `initialize` sau lỗi không nhận diện hoặc timeout.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| MCP | Giao thức công cụ cho LLM | JSON-RPC chuẩn cho khám phá server, công cụ, tài nguyên, prompt và phần mở rộng |
| Host | Ứng dụng AI | Quản lý mô hình, giao diện và một hay nhiều client |
| Client | Bộ kết nối | Nói MCP với một server thay mặt host |
| MCP phi trạng thái | Không có phiên | Phiên bản và năng lực theo mỗi yêu cầu. Kết nối không chứa trạng thái giao thức |
| `server/discover` | Dò năng lực | Phương thức bắt buộc công bố phiên bản, năng lực và danh tính |
| `resultType` | Trạng thái kết quả | `complete` hoặc `input_required` |
| State handle | ID workflow | Định danh ứng dụng do server phát, gửi như tham số thường |
| Streamable HTTP | Truyền tải từ xa | Endpoint POST với phản hồi JSON hoặc SSE theo yêu cầu |
| MRTR | Hỏi rồi thử lại | Gắn yêu cầu nhập liệu vào kết quả, sau đó gọi lại thao tác gốc |

## Đọc thêm

- [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [MCP server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [MCP Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP deprecated features](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/production-app) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/prompt-caching)
