---
schema: 1
id: mcp-async-tasks
legacyId: phase-13-tools-and-protocols/13-mcp-async-tasks
title: Phần mở rộng Tasks của MCP cho công việc bền vững trên lõi phi trạng thái
order: 13
numLabel: "13"
durationMin: 90
type: Thực hành xây dựng
language: Python
prereq: Bài 09, 11 và 12, Phase 13
summary: Công việc kéo dài có thể tiếp tục qua nhiều yêu cầu. Phần mở rộng Tasks
  cấp mã tham chiếu bền vững. Máy chủ có thể trả mã từ `tools/call`. Bất kỳ bản
  sao nào cũng trả lời được `tasks/get` và máy khách cung cấp đầu vào qua
  `tasks/update`.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/13-mcp-async-tasks/docs/en.md
---

## Mục tiêu học tập

- Phân biệt truyền tải phi trạng thái với trạng thái ứng dụng của tác vụ bền vững.
- Thương lượng `io.modelcontextprotocol/tasks` qua năng lực từng yêu cầu và `server/discover`.
- Trả `CreateTaskResult` với `resultType: "task"` chỉ sau khi lưu bền vững.
- Thăm dò bằng `tasks/get`, cấp đầu vào qua `tasks/update` và yêu cầu hủy hợp tác bằng `tasks/cancel`.
- Loại bỏ giả định cũ về `tasks/status`, `tasks/result` và `tasks/list`.
- Đăng ký thông báo tác vụ tùy chọn qua `subscriptions/listen` trên phản hồi SSE của POST.
- Mô hình hóa hết hạn, phục hồi sau khởi động lại, chống lặp khóa đầu vào và lỗi thực thi.

## Vì sao Tasks là phần mở rộng?

Tasks từng là tính năng thử nghiệm trong lõi 2025-11-25. Thiết kế tháng 7/2026 chuyển vòng đời bổ sung sang phần mở rộng chính thức `io.modelcontextprotocol/tasks` để hai bên tự chọn hỗ trợ. Đặc tả phần mở rộng hiện vẫn là bản nháp. Cố định bản SDK hỗ trợ, chạy kiểm thử tuân thủ và tách adapter giao thức khỏi worker và kho lưu trữ.

Dùng task khi công việc có thể lâu hơn timeout, hệ thống hàng đợi đã thực thi nó, máy khách cần phục hồi sau restart, công việc dừng đợi người dùng hoặc mô hình, hoặc sản phẩm cần hủy và lấy lại kết quả lâu dài. Tra cứu rẻ và xác định thường xử lý trong một lần gọi để tránh chi phí mã tham chiếu, lưu trữ, polling, hết hạn và hủy.

## Lõi phi trạng thái và ứng dụng có trạng thái

MCP 2026-07-28 bỏ `initialize`, `notifications/initialized`, phiên giao thức và `Mcp-Session-Id`. ID task là trạng thái ứng dụng tường minh. Lưu trước khi trả. Máy khách có thể giữ ID và tiếp tục thăm dò sau khi khởi động lại. ID định tuyến được tới bản sao dùng chung kho bền vững. Kiểm tra quyền ở từng phương thức. Các trường của task quy định hết hạn và xóa độc lập với kênh.

| Trạng thái | Vòng đời | Vị trí |
|---|---|---|
| Metadata giao thức | Một yêu cầu | `params._meta`, kiểm tra lại mỗi lần gọi |
| Công việc truyền tải | Một yêu cầu stdio hoặc phản hồi HTTP | Điều phối đang chạy với giới hạn thời gian |
| Lượt tiếp nối MRTR | Một chuỗi thử lại | `requestState` bảo vệ toàn vẹn, có kiểm soát phát lại khi cần |
| Task bền vững | Qua yêu cầu, bản sao, khởi động lại và kết nối lại | Kho ứng dụng dùng chung với `taskId` được phân quyền |

Nếu chỉ lưu task trong bộ nhớ tiến trình, một lần `tasks/get` tới bản sao khác sẽ không tìm thấy. Lưu trước khi trả mã và để mọi phương thức tra cùng bản ghi theo tenant và chủ thể.

## Thương lượng năng lực

Máy khách khai hỗ trợ trên từng yêu cầu thích hợp:

```json
{
  "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {
      "extensions": {
        "io.modelcontextprotocol/tasks": {}
      }
    },
    "io.modelcontextprotocol/clientInfo": {
      "name": "lesson-client",
      "version": "1.0.0"
    }
  }
}
```

`server/discover` trả đúng `supportedVersions`, năng lực, `ttlMs` và `cacheScope` cùng phần mở rộng trong năng lực. `tools/list` bắt buộc khi công bố tools, trả mô tả `generate_report` ổn định với `inputSchema` kiểu object, `resultType: "complete"`, danh tính máy chủ và chỉ dẫn đệm công khai.

Phương thức task thiếu khai báo trả `-32021` với `data.requiredCapabilities` bằng `{"extensions":{"io.modelcontextprotocol/tasks":{}}}`. Phiên bản chuỗi không hỗ trợ trả `-32022` với `supported` và `requested`. Thiếu hoặc sai kiểu phiên bản trả `-32602`. Thông báo thiếu ID không nhận phản hồi JSON-RPC. Streamable HTTP trả `202 Accepted` với thân rỗng khi chấp nhận.

Hiện chỉ `tools/call` hỗ trợ thực thi qua task. Thiết kế phần lưu trữ dùng chung được khi có thêm loại yêu cầu.

## Máy chủ quyết định tạo task

Cờ cũ `params._meta.task.required` đã bỏ. Máy khách khai năng lực, rồi máy chủ quyết định lời gọi nào trở thành task.

Yêu cầu:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "generate_report",
    "arguments": {"size": "large"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

Phản hồi:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "task",
    "taskId": "tsk_786512e29e0d",
    "status": "working",
    "statusMessage": "Preparing report outline.",
    "createdAt": "2026-08-21T10:30:00Z",
    "lastUpdatedAt": "2026-08-21T10:30:00Z",
    "ttlMs": 900000,
    "pollIntervalMs": 1000
  }
}
```

Chỉ trả mã sau khi `tasks/get` tra được. Kho nhất quán sau cùng phải đợi khả năng đọc thấy bản ghi. Máy khách không yêu cầu chế độ task trực tiếp, nhưng yêu cầu hiện tại phải công bố năng lực.

## Cấu trúc task

- `taskId` ổn định do máy chủ tạo.
- `status` là `working`, `input_required`, `completed`, `cancelled` hoặc `failed`.
- `createdAt` và `lastUpdatedAt` là thời gian ISO 8601.
- `ttlMs` là thời hạn tính từ khi tạo, hoặc `null` nếu không công bố.
- `pollIntervalMs` tùy chọn là khoảng cách thăm dò tối thiểu gợi ý hiện tại.
- `statusMessage` tùy chọn cung cấp ngữ cảnh cho người dùng hoặc mô hình.

`input_required` kèm `inputRequests`, `completed` kèm dạng `result` của yêu cầu gốc, `failed` kèm `error` JSON-RPC. Tôn trọng `pollIntervalMs`. Máy chủ có thể giới hạn tần suất hoặc đổi nhịp trong vòng đời.

## Thăm dò bằng tasks/get

Yêu cầu lấy ảnh chụp hiện tại:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/get
Mcp-Name: tsk_786512e29e0d
```
```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tasks/get",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

Bản thân RPC `tasks/get` đã hoàn tất nên luôn có `resultType: "complete"`. Task lồng bên trong vẫn có thể `working` hoặc `input_required`:

```text
result.resultType = complete    means the tasks/get RPC finished
result.status = working        means the represented job is still running
```

Khi hoàn tất, `tasks/get` trả `CallToolResult` gốc trực tiếp trong `result`.

```json
{
  "resultType": "complete",
  "taskId": "tsk_786512e29e0d",
  "status": "completed",
  "createdAt": "2026-08-21T10:30:00Z",
  "lastUpdatedAt": "2026-08-21T10:34:12Z",
  "ttlMs": 900000,
  "result": {
    "resultType": "complete",
    "content": [
      {"type": "text", "text": "Generated large report with approved outline."}
    ],
    "structuredContent": {"size": "large", "approved": true},
    "isError": false,
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "tasks-demo",
        "version": "1.0.0"
      }
    }
  },
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "tasks-demo",
      "version": "1.0.0"
    }
  }
}
```

`resultType` ngoài thuộc RPC `tasks/get`. `result.resultType` bên trong thuộc lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* gốc và là trường bắt buộc. `CallToolResult` lồng nên có `io.modelcontextprotocol/serverInfo` riêng, như ví dụ. Phiên bản hiện tại bỏ `tasks/result` và `tasks/list`. Nếu cần lịch sử, cung cấp công cụ nghiệp vụ có bộ lọc và quy tắc sở hữu tường minh.

## Đầu vào trong quá trình chạy

### Cần đầu vào trước khi tạo task

Trả MRTR lõi `resultType: "input_required"` từ `tools/call`. Máy khách cung cấp đầu vào rồi gọi lại phương thức gốc. Chỉ tạo task khi các lượt đồng bộ đã kết thúc.

### Cần đầu vào sau khi tạo task

Đặt task thành `input_required`. `tasks/get` cho biết `inputRequests` đang chờ. Máy khách đáp qua `tasks/update`.

Ảnh chụp:

```json
{
  "resultType": "complete",
  "taskId": "tsk_786512e29e0d",
  "status": "input_required",
  "createdAt": "2026-08-21T10:30:00Z",
  "lastUpdatedAt": "2026-08-21T10:31:00Z",
  "ttlMs": 900000,
  "inputRequests": {
    "approve_outline": {
      "method": "elicitation/create",
      "params": {
        "mode": "form",
        "message": "Approve the generated report outline?",
        "requestedSchema": {
          "type": "object",
          "properties": {"approved": {"type": "boolean"}},
          "required": ["approved"]
        }
      }
    }
  }
}
```

Cập nhật:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/update
Mcp-Name: tsk_786512e29e0d
```
```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tasks/update",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "inputResponses": {
      "approve_outline": {
        "action": "accept",
        "content": {"approved": true}
      }
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

Phản hồi thành công là xác nhận rỗng cùng `resultType: "complete"`. Trạng thái có thể cập nhật trễ, nên tiếp tục poll hoặc nghe. Mỗi khóa `inputRequests` là duy nhất suốt vòng đời task. Máy khách chống lặp UI khi một khóa xuất hiện nhiều lần. Máy chủ bỏ qua đáp án của khóa lạ, hết hiệu lực hoặc đã trả lời. Cập nhật một phần có thể giữ `input_required` đến khi đáp đủ.

## Hủy mang tính hợp tác

`tasks/cancel` ghi nhận ý định với xác nhận rỗng, `resultType: "complete"`. Worker có thể kết thúc trước, không hỗ trợ hủy hoặc chỉ đổi trạng thái sau đó.

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/cancel
Mcp-Name: tsk_786512e29e0d
```
```json
{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tasks/cancel",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

Trong ba phương thức task, `Mcp-Name` phản chiếu `params.taskId`. `make_http_request` trong `code/main.py` gom quy tắc đó. Worker mẫu hủy ngay, nên cuộc gọi lặp là lũy đẳng. Máy khách thực tế đọc trạng thái cuối qua cơ chế theo dõi.

`notifications/cancelled` dành cho yêu cầu đang chạy hoặc phản hồi HTTP của yêu cầu. Khi `tools/call` đã trả `resultType: "task"`, đóng kết nối không tác động tác vụ bền vững. `tasks/cancel` là RPC mới có phân quyền, mang ID để tìm backend, ghi nhận ý định và trả xác nhận. Gateway giữ hai bảng: điều phối yêu cầu có thể bỏ khi phản hồi xong, định tuyến task giữ đến khi task kết thúc và hết hạn lưu. Xem [bài 29](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-reliability-cancellation-and-flow-control) về race, timeout, idempotency, backpressure và thử lại.

## Thông báo tùy chọn

Polling là cơ chế cơ bản. Muốn push, gửi `subscriptions/listen` kèm các ID task. Với Streamable HTTP, POST trả luồng SSE. Máy chủ xác nhận tập ID bằng `notifications/subscriptions/acknowledged` rồi gửi ảnh chụp đầy đủ qua `notifications/tasks`. Tất cả mang `io.modelcontextprotocol/subscriptionId` trong `_meta`, bằng ID yêu cầu listen. Dữ liệu tương đương `tasks/get` tại thời điểm đó. Máy khách vẫn khai phần mở rộng và phục hồi từ ID bền vững khi mất kết nối.

## Ngữ nghĩa lỗi

### Lỗi giao thức

Tham số sai hoặc task lạ thường trả JSON-RPC `-32602`. Thiếu năng lực phần mở rộng trả `-32021` với đối tượng năng lực bắt buộc.

### Kết quả thực thi task

- Kết quả công cụ có `isError: true` vẫn là task `completed` vì có kết quả theo hợp đồng.
- Lỗi JSON-RPC trong thực thi hoãn đưa task về `failed`, lưu lỗi trong `error`.
- Người dùng từ chối có thể đưa task về `cancelled`, kết quả từ chối đã hoàn tất hoặc một kết quả nghiệp vụ an toàn được ghi rõ.

## Độ bền, hết hạn và quyền sở hữu

Lưu ít nhất ID, trạng thái, dấu thời gian, TTL, nhịp polling, quyền sở hữu thao tác gốc, kết quả hoặc lỗi, các yêu cầu đầu vào đang chờ và toàn bộ khóa đã phát. Khóa lưu trữ chứa hoặc tra được tenant và chủ thể có thẩm quyền. Kiểm tra quyền với `tasks/get`, `tasks/update`, `tasks/cancel` và đăng ký. Biết ID chưa đủ quyền.

`ttlMs` tính từ lúc tạo và có thể thay đổi. Máy khách dùng nó làm giới hạn dự phòng khi không còn cập nhật. Máy chủ có thể đánh lỗi rồi xóa khi quá hạn. Mốc này không bắt đầu lại lúc hoàn tất.

Dùng ghi nguyên tử hoặc giao dịch. Demo ghi tệp tạm rồi đổi tên nguyên tử. Nhiều bản sao cần kho chung và lease cho worker hoặc cơ chế kiểm soát đồng thời tương đương.

```mermaid
flowchart TD
    N0["Lưu task"]
    N1["working"]
    N2["input_required"]
    N3["tasks/update"]
    N4["completed"]
    N5["failed"]
    N6["cancelled"]
    N7["tasks/cancel"]
    N8["Ý định hủy"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N1
    N1 --> N4
    N1 --> N5
    N1 --> N6
    N7 --> N8
    N8 --> N1
```

[Hình PNG · Vòng đời của task bền vững](/api/media/ai-engineering/sections/tools-and-protocols/assets/13-12.png)

## Xây dựng

`code/main.py` triển khai dịch vụ xác định. Khám phá công bố Tasks và cache, danh mục trả `generate_report` có schema. `tools/call` lưu bền vững trước khi trả task. Bản sao mới tải lại cùng task. `tasks/get` trả ảnh chụp. Worker chuyển `working` sang `input_required`. `tasks/update` nhận form, xác nhận rỗng. Worker lưu `CallToolResult` lồng có kiểu kết quả và danh tính trước khi hoàn tất. Hủy là lũy đẳng. Các phương thức task gắn đúng `Mcp-Name`. Helper thông báo gắn đúng ID listen. Thông báo thiếu ID không có phản hồi. Worker được đẩy trạng thái chủ động, giúp quan sát từng bước mà không phụ thuộc luồng nền.

## Sử dụng

Từ gốc repo:

```bash
cd phases/13-tools-and-protocols/13-mcp-async-tasks/code
python3 main.py
python3 -m unittest discover tests -v
```

Chuỗi kết quả dự kiến:

```text
id=0 resultType=complete status=ack
id=1 resultType=task status=working
id=2 resultType=complete status=working
id=3 resultType=complete status=input_required
id=4 resultType=complete status=ack
id=5 resultType=complete status=completed
```

Kiểm tra `tasks/status`, `tasks/result` và `tasks/list` đều trả lỗi không tìm thấy phương thức. Xác nhận danh sách công cụ ổn định và tiêu đề `Mcp-Name` phản chiếu ID task ở mỗi phương thức HTTP hiện đại.

## Đóng gói để dùng lại

`outputs/skill-task-store-designer.md` thiết kế thương lượng năng lực, lưu trước khi trả, phương thức hiện tại, luồng cập nhật đầu vào, quyền, hết hạn, hủy, đăng ký và chuyển đổi khỏi giao diện thử nghiệm.

## Bài tập

1. Thêm khóa đầu vào chờ thứ hai. Gửi `tasks/update` một phần và chứng minh task vẫn `input_required` tới khi đủ cả hai.
2. Thêm quyền sở hữu theo tenant và từ chối ID hợp lệ do sai chủ thể xác thực.
3. Thêm lease worker có hạn. Chứng minh hai bản sao dịch vụ không thể hoàn tất cùng task đồng thời.
4. Triển khai adapter SSE trên phản hồi POST cho `subscriptions/listen`. Giữ kênh hiện đại chỉ có POST và tránh dùng tiêu đề phiên hay `Last-Event-ID`.
5. Thêm dọn task hết hạn. Phân biệt task hết hạn và ID sai định dạng mà không tiết lộ task thuộc tenant khác.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| Tasks | Phần mở rộng tùy chọn cho công việc bất đồng bộ bền vững |
| `CreateTaskResult` | Phản hồi `resultType: "task"` theo quyết định máy chủ |
| `tasks/get` | Lấy ảnh chụp task hiện tại, kể cả kết quả cuối hay đầu vào đang chờ |
| `tasks/update` | Gửi phản hồi cho `inputRequests` đang chờ |
| `tasks/cancel` | Xác nhận ý định hủy hợp tác |
| `input_required` | Trạng thái chờ đầu vào máy khách |
| `pollIntervalMs` | Khoảng chờ tối thiểu máy chủ gợi ý giữa hai lượt poll |
| `ttlMs` | Thời hạn tính từ lúc tạo |
| Lưu trước khi trả | Phải tra được ID trước khi gửi mã tham chiếu |
| `notifications/tasks` | Ảnh chụp task tùy chọn chuyển qua SSE đã đăng ký |

## Tương thích phiên bản cũ

Bề mặt thử nghiệm 2025-11-25 dùng cờ yêu cầu task phía máy khách, `tasks/status`, `tasks/result` và có thể có `tasks/list`. Giữ các tên đó trong adapter cố định theo phiên bản. Máy khách hiện đại khai phần mở rộng, nhận mã do máy chủ quyết định, poll `tasks/get`, cấp đầu vào qua `tasks/update` và đọc kết quả từ ảnh chụp.

## Đọc thêm

- [Official MCP Tasks extension](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)
- [MCP 2026-07-28 Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP 2026-07-28 Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-roots-and-elicitation) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-apps)
