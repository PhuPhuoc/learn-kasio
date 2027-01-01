---
schema: 1
id: mcp-gateways-and-registries
legacyId: phase-13-tools-and-protocols/17-mcp-gateways-and-registries
title: Gateway MCP phi trạng thái và việc chấp nhận từ Registry
order: 17
numLabel: "17"
durationMin: 75
type: Learn
language: Python
prereq: Phase 13 · 15 (bảo mật), Phase 13 · 16 (phân quyền)
summary: Một gateway nên hiển thị rõ mọi tuyến đường. Giao thức 2026-07-28 trao
  cho nó các ranh giới về method, name, version, capability, identity, cache và
  trace mà không cần một phiên transport.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/17-mcp-gateways-and-registries/docs/en.md
---

## Mục tiêu học tập

- Gộp nhiều MCP server phía sau một endpoint 2026-07-28 mà không cần session affinity.
- Xác thực metadata và header định tuyến theo từng request trước khi áp dụng chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* hoặc chuyển tiếp.
- Gộp các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* với namespace ổn định, thứ tự tất định, descriptor pin, RBAC và cache riêng tư.
- Coi các bản ghi registry là bằng chứng khám phá vẫn cần chính sách chấp nhận.
- Định tuyến đúng SSE theo phạm vi request, `subscriptions/listen`, các lần thử lại MRTR và các lời gọi của phần mở rộng Tasks.
- Tách biệt hỗ trợ handshake và session kiểu cũ khỏi đường đi hiện đại.

## Vấn đề

Kết nối một client trực tiếp với một server thì đơn giản. Một triển khai lớn hơn cần câu trả lời nhất quán cho những câu hỏi khó hơn:

- Những server nào được phép?
- Principal nào được xem và gọi từng công cụ?
- Điều gì xảy ra khi hai backend cùng đưa ra một tên?
- Thay đổi descriptor được duyệt như thế nào?
- Rate limit và sự kiện audit được áp dụng ở đâu?
- Liệu bất kỳ instance nào có thể xử lý request tiếp theo không?

Gateway nằm giữa client và các backend MCP server. Nó trình bày một endpoint MCP duy nhất, áp dụng chính sách xuyên suốt và chuyển tiếp các request đã được chấp thuận.

Các thiết kế gateway cũ thường ghép nhiều phiên backend vào một phiên client và viết lại `Mcp-Session-Id`. Đó là thiết kế tương thích kiểu cũ. Phần lõi 2026-07-28 không có phiên giao thức.

## Khái niệm

### Đường đi hiện đại của gateway

Với mỗi request:

1. Xác thực principal từ transport authorization.
2. Xác thực `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name` và `params._meta`.
3. Phân quyền cho principal, resource, method, công cụ và các đối số.
4. Áp dụng chính sách descriptor, registry, rate và dữ liệu.
5. Tạo một request mới, tự chứa cho backend được chọn.
6. Xác thực kết quả từ backend và trả lại kết quả của gateway.
7. Ghi một sự kiện audit mà không ghi log bí mật.

Không bước nào cần một phiên giao thức ẩn. Trạng thái ứng dụng vẫn có thể tồn tại trong cơ sở dữ liệu, handle tường minh, Tasks, hoặc trạng thái MRTR được bảo vệ toàn vẹn.

### Chính sách lúc chạy là quyết định chính của gateway

Việc chấp nhận quyết định phiên bản backend nào được vào gateway. Nó không phân quyền cho một lời gọi trực tiếp. Với mỗi request, gateway tính lại chính sách từ principal đã xác thực, issuer và resource, tenant, method và name đã khớp, các đối số đã chuẩn hóa, pin descriptor đã được chấp nhận, tình trạng backend hiện tại, giao của các capability, phân loại dữ liệu, trạng thái rate và bất kỳ phê duyệt nào gắn với hành động.

Thứ tự này quan trọng. Một bản ghi Registry có thể vẫn active trong khi vai trò của người dùng bị thu hồi. Một descriptor có thể vẫn được pin trong khi một đối số đích vượt qua ranh giới tenant. Một backend có thể vẫn được phê duyệt trong khi chính sách sự cố cách ly các lời gọi thay đổi trạng thái. Vì vậy, chính sách lúc chạy là quyết định cho phép hay từ chối chính, với bằng chứng Registry và descriptor là các đầu vào.

Không cache quyết định cho phép theo kết nối hay theo một session identifier đã bị gỡ. Nếu chính sách không sẵn sàng, hãy tuân theo chính sách lỗi đã khai báo theo loại thao tác. Mặc định an toàn là từ chối khi thay đổi trạng thái và với các lượt đọc nhạy cảm, trong khi các đường đọc công khai đã được phê duyệt rõ ràng có thể dùng một chính sách ghi nhớ gần đây (last-known) ngắn hạn chỉ khi mô hình rủi ro của chúng cho phép. Ghi lại phiên bản chính sách và đường xử lý lỗi nào đã đưa ra quyết định, sau đó xác thực kết quả backend trước khi trả lại.

### Một endpoint POST duy nhất

Streamable HTTP hiện đại gửi mỗi thông điệp JSON-RPC qua POST:

```text
POST /mcp
Authorization: Bearer <gateway-token>
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.search
Accept: application/json, text/event-stream
```

Gateway có thể trả JSON hoặc SSE theo phạm vi request cho POST đó. GET và DELETE trả 405 với các request hiện đại. `Mcp-Session-Id` và `Last-Event-ID` không tạo ra thẩm quyền, session affinity hay hành vi phát lại.

Giá trị header và body phải khớp nhau. Từ chối sự không khớp với `-32020` trước khi tra cứu backend. Điều này cho phép các load balancer, gateway và bộ giới hạn tốc độ định tuyến mà không cần phân tích toàn bộ body, trong khi vẫn bảo toàn tính toàn vẹn đầu cuối.

Xác thực theo đúng một thứ tự: kiểu JSON-RPC và metadata, sự bằng nhau giữa header và body, rồi đến việc hỗ trợ phiên bản đã khớp. Không khớp sẽ trả HTTP 400 với `-32020`. Nếu header và body khớp về một phiên bản không được hỗ trợ, trả HTTP 400 với `-32022` và `data` đúng bằng `{"supported":["2026-07-28"],"requested":"<actual>"}`. Method không xác định trả HTTP 404 với `-32601`.

`ProtocolError` mang theo `data` tùy chọn, và gateway tuần tự hóa nó vào đối tượng lỗi JSON-RPC. Notification không có `id`, nên nó không bao giờ nhận kết quả thành công hay lỗi JSON-RPC. Một notification HTTP được chấp nhận trả 202 với body rỗng.

### Thực hiện khám phá ở mọi lớp

Gateway thực hiện `server/discover` cho client. Nó cũng khám phá từng backend để biết các phiên bản giao thức, capability và phần mở rộng.

Ví dụ kết quả của gateway:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {"listChanged": true}
  },
  "ttlMs": 30000,
  "cacheScope": "private",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "enterprise-gateway",
      "version": "2.0.0"
    }
  }
}
```

Chỉ quảng bá giao của các capability mà gateway có thể đáp ứng đầu cuối. Một tính năng backend không tự động an toàn để phơi ra. Một tính năng gateway không có đường đi tới backend thì không có ích gì để quảng bá.

`serverInfo` là dữ liệu hiển thị và chẩn đoán do server tự báo cáo. Không dùng nó làm bằng chứng registry hay publisher.

### Capability của client theo từng request

Mọi request được chuyển tiếp cần một envelope `_meta` hiện tại:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
  "io.modelcontextprotocol/clientInfo": {
    "name": "enterprise-gateway",
    "version": "1.0.0"
  }
}
```

Không sao chép mù quáng capability của client bên ngoài cho backend. Gateway là client của backend. Chỉ quảng bá những tính năng mà gateway sẽ môi giới đúng cách.

### Namespace tất định

Gộp các công cụ backend dưới những tên công khai ổn định:

```text
notes.search
notes.create
issues.list
issues.open
```

Giữ một ánh xạ từ tên công khai đến backend và tên công cụ gốc. Không bao giờ chọn xung đột đầu tiên hoặc cuối cùng. Tên công khai là một phần của hợp đồng phê duyệt và audit, nên thay đổi nó là một cuộc di trú.

`tools/list` phải tất định. Khi khả năng hiển thị khác nhau theo principal, trả `cacheScope: private`. Một `ttlMs` có giới hạn giúp giảm tải khám phá backend mà không cho phép một danh sách riêng theo người dùng rò rỉ sang ngữ cảnh phân quyền khác.

Mỗi descriptor công cụ được phơi ra gồm tên ổn định, mô tả và `inputSchema` có gốc là object. Việc đặt namespace không thể xóa bỏ các trường descriptor bắt buộc. Toàn bộ kết quả danh sách cũng gồm `resultType`, metadata định danh server và các gợi ý cache.

### Ghim các descriptor đã được phê duyệt

Tại thời điểm chấp nhận, chuẩn hóa toàn bộ descriptor và lưu digest của nó dưới tên công khai đã đủ điều kiện. Tại thời điểm liệt kê và gọi, so sánh descriptor hiện tại với digest đã được phê duyệt.

Nếu nó thay đổi:

- Loại nó khỏi `tools/list`.
- Từ chối các lời gọi trực tiếp.
- Phát một sự kiện audit.
- Yêu cầu chính sách hoặc con người phê duyệt lại trước khi cập nhật pin.

Gateway là một điểm thực thi tập trung hữu ích, nhưng nó không biến một descriptor xuất hiện lần đầu thành an toàn. Việc xem xét ban đầu vẫn là cần thiết.

### Registry giúp khám phá, không quyết định

Một `server.json` của Registry cung cấp metadata công bố. Một bản ghi dựa trên package có thể trông như sau:

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "com.example/notes",
  "description": "Example notes MCP server.",
  "version": "1.0.0",
  "packages": [
    {
      "registryType": "npm",
      "identifier": "@example/notes-mcp",
      "version": "1.0.0",
      "transport": {"type": "stdio"}
    }
  ]
}
```

Metadata công bố không mang quyết định bảo mật của gateway. Giữ bằng chứng publisher đã xác minh và provenance trong trạng thái chấp nhận riêng:

```json
{
  "registryName": "com.example/notes",
  "registryVersion": "1.0.0",
  "publisher": {"namespace": "com.example", "status": "verified"},
  "provenance": {
    "source": "registry.modelcontextprotocol.io",
    "recordId": "com.example/notes@1.0.0"
  },
  "admission": {"status": "approved", "reviewedBy": "gateway-policy"}
}
```

Gateway kiểm tra hình dạng của `server.json` và nối nó với trạng thái bên ngoài đó. Gateway vẫn cần một chính sách chấp nhận.

Với mỗi backend được chấp nhận, ghi lại:

- Registry và identifier bản ghi chính xác.
- Namespace hoặc bằng chứng tên miền của publisher đã xác minh.
- Transport và endpoint được phép.
- Phiên bản được ghim hoặc chính sách nâng cấp đã được phê duyệt.
- Digest của artifact hoặc descriptor.
- Issuer và resource phân quyền.
- Người xem xét, thời gian phê duyệt và thời hạn.

Không chấp nhận một server chỉ vì tên hiển thị của nó giống một sản phẩm quen thuộc. Không coi sự hiện diện trong registry là một cuộc đánh giá bảo mật vận hành. Các server riêng tư có thể được chấp nhận qua cùng schema bằng chứng đó ngay cả khi chúng không bao giờ xuất hiện trong một registry công khai.

Bài học này hiện thực hóa ranh giới (seam) của gateway: nối bằng chứng công bố với việc chấp nhận cục bộ trước khi một backend trở nên có thể định tuyến. [Bài 30: Chuỗi cung ứng MCP Registry, chấp nhận, trôi dạt và quay lui](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-registry-supply-chain-and-drift) xây dựng mặt phẳng điều khiển đầy đủ cho bằng chứng namespace chính xác, provenance artifact, pin bất biến, trôi dạt descriptor trực tiếp, đối chiếu trạng thái Registry, sổ cái chấp nhận có thể phát hiện giả mạo và quay lui dựa trên bằng chứng. Giữ trạng thái chuỗi cung ứng đó tách biệt khỏi quyết định chạy theo từng request ở trên.

### Môi giới thông tin xác thực

Gateway xác thực người gọi của nó và xác thực riêng với các backend. Thông tin xác thực backend không bao giờ được gửi cho client.

Giữ các ràng buộc này tường minh:

```text
outer principal -> gateway role and policy
backend issuer + resource -> backend registration and token
```

Không bao giờ chuyển token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* gateway bên ngoài cho backend. Không bao giờ tái sử dụng token backend ở một issuer hoặc resource khác. Nếu một công cụ hành động thay mặt người dùng cuối, hãy bảo toàn sự ủy quyền đó bằng một mô hình trao đổi hoặc claim được thiết kế, thay vì mạo danh người dùng bằng một thông tin xác thực dịch vụ dùng chung.

### Giới hạn tốc độ không cần phiên

Khóa giới hạn theo principal đã xác thực, issuer, resource, công cụ công khai, hạng chi phí và cửa sổ thời gian. Session id không tồn tại và thậm chí nếu có cũng dễ bị thay đổi.

Áp dụng xác thực rẻ trước khi tiêu tốn công việc đắt đỏ. Quyết định xem các lời gọi bị từ chối có tính vào giới hạn lạm dụng, hạn mức nghiệp vụ hay cả hai hay không.

### Audit chuỗi quyết định

Ghi lại đủ để tái dựng một lời gọi:

- Các định danh request và trace.
- Principal đã xác thực và issuer.
- Công cụ công khai và tuyến backend.
- Phiên bản descriptor pin.
- Quyết định chính sách và lý do.
- Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và loại kết quả.
- Vòng MRTR hoặc định danh task khi áp dụng.

Che giấu bearer token, authorization code, refresh token, bí mật thô và các đối số nhạy cảm không cần thiết.

### SSE theo phạm vi request

Một POST bình thường có thể trả SSE theo phạm vi request khi công việc được truyền dòng trong chính request đó. Đóng luồng response sẽ hủy request HTTP hiện đại đang bay đó.

Không tạo một luồng GET riêng và không hứa hẹn phát lại Last-Event-ID. Đó là những giả định transport cũ.

### Thông báo thay đổi chạy dài

Đối với các thông báo thay đổi danh sách và resource, một client hiện tại gửi `subscriptions/listen` qua POST và nhận một response SSE. Các bộ lọc notification dùng đúng các trường phẳng `toolsListChanged`, `promptsListChanged`, `resourcesListChanged` và `resourceSubscriptions`:

```json
{
  "jsonrpc": "2.0",
  "id": "listen-tools",
  "method": "subscriptions/listen",
  "params": {
    "notifications": {
      "toolsListChanged": true
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

Sự kiện đầu tiên xác nhận tập con được hỗ trợ. Định danh subscription của nó là id JSON-RPC của request đã mở luồng:

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": "listen-tools"
    },
    "notifications": {
      "toolsListChanged": true
    }
  }
}
```

Sau đó gateway chỉ chuyển tiếp các loại thay đổi đã được xác nhận. Mọi notification trên luồng đó mang cùng `io.modelcontextprotocol/subscriptionId` trong `params._meta`. Không có phát lại tự động hay tự động nghe lại. Khi kết nối lại, client mở lại subscription và làm mới các danh sách mà nó dựa vào. Một lần đóng duyên dáng do server khởi xướng trả về một kết quả hoàn tất cuối cùng được gắn thẻ với cùng subscription id.

Đường đi hiện đại thay thế `resources/subscribe`, `resources/unsubscribe` và stream GET độc lập không được yêu cầu. Chỉ giữ chúng trong một đường đi cũ được kiểm soát bởi phiên bản.

### MRTR qua gateway

Khi backend trả `resultType: input_required`, gateway chỉ có thể chuyển tiếp kết quả đó nếu client bên ngoài hỗ trợ request đầu vào cần thiết. Bảo toàn `requestState` từng byte trừ khi gateway cố ý kết thúc và phát hành lại tương tác.

Client thử lại công cụ công khai gốc với một id JSON-RPC mới và `inputResponses`. Gateway phân quyền lại lần thử, kiểm tra cùng tuyến công khai, rồi chuyển tiếp một request backend mới. Nó không được giả định rằng một vòng trước đã cấp phê duyệt vô hạn.

### Định tuyến phần mở rộng Tasks

Tasks là một phần mở rộng chính thức được định danh bởi `io.modelcontextprotocol/tasks`. Chúng không phải là sự thay thế phiên lõi.

Client khai báo phần mở rộng trong capability client theo từng request, và gateway chỉ quảng bá nó khi khám phá khi nó có thể bảo toàn vòng đời đầu cuối. Với một `tools/call` được hỗ trợ, chỉ backend quyết định trả kết quả thông thường hay `resultType: task`. Một kết quả task mang `taskId`, `status`, các timestamp, `ttlMs` và một `pollIntervalMs` tùy chọn trực tiếp trong kết quả. Task phải đã có thể đọc bền vững trước khi kết quả đó được gửi.

Gateway ghi lại principal đã xác thực và tuyến backend cho định danh task mờ. Các lời gọi tiếp theo `tasks/get`, `tasks/update` và `tasks/cancel` dùng `params.taskId` làm `Mcp-Name`, điều này cung cấp cho các trung gian một khóa định tuyến. `tasks/get` trả `resultType: complete` với trạng thái task hiện tại và nội tuyến kết quả cuối cùng hoặc lỗi giao thức trong trạng thái kết thúc. `tasks/update` gửi `inputResponses` theo khóa cho đầu vào task còn tồn đọng và trả về một xác nhận hoàn tất rỗng. `tasks/cancel` là một ý định hợp tác với một xác nhận hoàn tất rỗng, không phải một bảo đảm rằng công việc sẽ dừng.

Không hiện thực các method mới `tasks/list` hay `tasks/result`. Chúng thuộc về mô hình thử nghiệm cũ. Một task cần đầu vào phơi ra các request nhúng hoàn chỉnh qua `tasks/get`; client trả lời chúng qua `tasks/update`, không phải bằng cách thử lại lời gọi công cụ gốc. Client vẫn thăm dò theo khoảng thời gian được gợi ý; việc tạo task vẫn do server điều hướng.

Trạng thái tuyến task bền vững là dữ liệu ứng dụng được khóa theo handle của task, không phải một phiên giao thức.

### Ranh giới tương thích

Nếu gateway phải phục vụ một client hoặc backend cũ:

- Phát hiện thời kỳ một cách tường minh.
- Giữ initialization, phiên transport, luồng GET, đăng ký resource và từ vựng task cũ bên trong một bộ thích ứng kiểu cũ.
- Không bao giờ để session id kiểu cũ rò rỉ vào định tuyến hay phân quyền hiện đại.
- Ưu tiên một phép thử khám phá có giới hạn và chính sách hạ cấp tường minh hơn là hạ cấp âm thầm.

![Sơ đồ minh họa](assets/t3-gateway-funnel.png)

## Xây dựng nó

`code/main.py` hiện thực một gateway giao thức trong tiến trình và hai backend server. Mỗi backend nhận một request giao thức hiện tại mới. Gateway cung cấp khám phá, `tools/list` tất định được lọc theo người dùng, định tuyến theo namespace, `server.json` của Registry cùng trạng thái chấp nhận bên ngoài, descriptor pin, RBAC, giới hạn tốc độ theo khóa principal, quyết định audit, và một xác nhận SSE `subscriptions/listen` được mô hình hóa.

Mô hình nhận các body request đã phân tích, header định tuyến và một danh tính bearer đã xác thực. Nó không phải một bộ thích ứng HTTP hoàn chỉnh và không phân tích `Content-Type` hay toàn bộ hợp đồng `Accept`. Hãy kết nối nó với bộ thích ứng Streamable HTTP của Bài 09, vốn yêu cầu `Content-Type: application/json` và một giá trị `Accept` chứa cả `application/json` lẫn `text/event-stream`.

Chạy nó:

```bash
cd phases/13-tools-and-protocols/17-mcp-gateways-and-registries
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Bản demo in ra id request bên ngoài và id request backend mới để thấy rõ bước nhảy phi trạng thái.

## Sử dụng nó

Thay các đối tượng backend trong tiến trình bằng các client giao thức hiện tại thực sự. Giữ nguyên các ranh giới:

- Bản ghi chấp nhận trước khi kết nối.
- Khám phá backend trước khi phơi capability.
- Tên công khai đủ điều kiện trước khi phân quyền.
- Descriptor pin trước khi liệt kê hoặc gọi.
- Metadata theo từng request mới trước khi chuyển tiếp.
- Xác thực kết quả trước khi trả về.

## Đưa vào vận hành

Bài học này cung cấp `outputs/skill-gateway-bootstrap.md`. Nó tạo ra một thiết kế gateway hiện đại bao gồm ingress, khám phá, chấp nhận, namespace, phân quyền, cache, stream, subscription, MRTR, Tasks, khả năng quan sát và cô lập kiểu cũ.

## Bài tập

1. Thêm ngữ cảnh trace vào metadata request bên ngoài và được chuyển tiếp và ghi lại sự tương quan trong sự kiện audit.
2. Thêm một backend hỗ trợ Tasks và định tuyến `tasks/get` theo task id trong `Mcp-Name`.
3. Thay đổi một descriptor backend và chứng minh cả khám phá lẫn lời gọi trực tiếp đều bị chặn.
4. Thêm một server capability riêng theo principal và giải thích vì sao việc khám phá phải được cache riêng tư.
5. Viết một giao diện bộ thích ứng kiểu cũ mà không thêm bất kỳ trạng thái kiểu cũ nào vào lớp `Gateway` hiện đại.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------|
| MCP gateway | Server chính sách và định tuyến giữa client và các backend MCP server |
| Bản ghi chấp nhận | Bằng chứng và quyết định chính sách cho phép một backend vào gateway |
| Tên công cụ đủ điều kiện | Tuyến công khai ổn định như `notes.search` |
| Descriptor pin | Digest đã được phê duyệt được kiểm tra khi khám phá và điều phối |
| Phạm vi cache riêng tư | Kết quả được cache giới hạn trong một ngữ cảnh phân quyền |
| SSE theo phạm vi request | Response stream gắn với một request POST |
| `subscriptions/listen` | Luồng SSE do client mở cho các thông báo thay đổi chạy dài được chọn |
| Tuyến task | Ánh xạ ứng dụng từ id task mờ đến backend của nó |
| Bộ thích ứng kiểu cũ | Ranh giới kiểm soát theo phiên bản cho hành vi handshake và session cũ |

## Đọc thêm

- [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Official Registry server.json requirements](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [MCP Tasks extension](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-security-oauth-2-1) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-auth-production)
