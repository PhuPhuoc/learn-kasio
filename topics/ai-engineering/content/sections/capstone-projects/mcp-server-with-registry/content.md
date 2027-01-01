---
schema: 1
id: mcp-server-with-registry
legacyId: phase-19-capstone-projects/13-mcp-server-with-registry
title: MCP server không trạng thái với Registry và quản trị
order: 13
numLabel: "13"
durationMin: 1500
type: Capstone
language: Mô hình tham chiếu Python và TypeScript; bất kỳ ngôn ngữ sản xuất nào
prereq: Phase 11, Phase 13, Phase 14, Phase 17 và Phase 18
summary: "MCP sản xuất không phải là một tiến trình server đơn lẻ. Nó là một
  chuỗi các hợp đồng: siêu dữ liệu có thể công bố, khám phá trực tiếp, phong bì
  request không trạng thái, phân quyền, chính sách, kiểm toán và bằng chứng
  triển khai."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/13-mcp-server-with-registry/docs/en.md
---

**Các bài chuyên sâu MCP bắt buộc:** [Bài 28: Hợp đồng công cụ](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-tool-contracts-and-content), [Bài 29: Độ tin cậy](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-reliability-cancellation-and-flow-control), [Bài 30: Chuỗi cung ứng Registry](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-registry-supply-chain-and-drift), và [Bài 31: Vận hành tuân thủ](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-conformance-versioning-and-operations)
**Mẫu giao thức:** MCP `2026-07-28`

## Mục tiêu học tập

- Cài đặt phong bì request và kết quả MCP không trạng thái.
- Giữ siêu dữ liệu Registry tách biệt với khám phá giao thức trực tiếp.
- Xây dựng khám phá công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* có tính nhận biết cache, đảm bảo tính xác định.
- Thực thi chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* issuer, audience, scope và phê duyệt cho mọi lời gọi công cụ.
- Triển khai Streamable HTTP không phụ thuộc session affinity.
- Chứng minh hành vi tại các ranh giới wire, phân quyền, chính sách, registry và kiểm toán.

## Lộ trình chuẩn bị MCP bắt buộc

Hoàn thành bốn bài Phase 13 được liên kết theo thứ tự trước khi coi capstone này là sẵn sàng cho sản xuất:

1. [Bài 28](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-tool-contracts-and-content) định nghĩa các hợp đồng về công cụ, schema, nội dung, phân trang, hoàn thành, định tuyến và lỗi mà server này phải phơi ra.
2. [Bài 29](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-reliability-cancellation-and-flow-control) định nghĩa các tình huống tranh chấp hủy, deadline, idempotency, backpressure, retry và reconnect.
3. [Bài 30](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-registry-supply-chain-and-drift) định nghĩa namespace, nguồn gốc xuất xứ, admission pin, trạng thái Registry, drift, sổ cái và bằng chứng rollback.
4. [Bài 31](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-conformance-versioning-and-operations) định nghĩa bản ghi hội thoại golden và negative, các thời kỳ phiên bản nghiêm ngặt, kiểm tra khác biệt SDK, bằng chứng proxy, redaction, health và điều kiện chặn phát hành.

Capstone tích hợp những tạo phẩm đó. Nó không thay thế chúng bằng một bài kiểm tra SDK theo happy-path duy nhất.

## Vấn đề

Một nền tảng nội bộ cần các công cụ dữ liệu chỉ đọc và một tập nhỏ công cụ thay đổi trạng thái. Nhà phát triển phải có thể khám phá server, hiểu cách kết nối, xem các khả năng trực tiếp của nó và chỉ gọi những thao tác mà họ được phép dùng.

Phần khó không phải là đăng ký một hàm. Phần khó là giữ cho sáu sự thật khác nhau luôn khớp nhau:

1. `server.json` nói server có thể được cài đặt hoặc truy cập ở đâu.
2. `server/discover` nói tiến trình đang chạy hỗ trợ những gì lúc này.
3. Mỗi request nói nó dùng phiên bản giao thức và khả năng client nào.
4. Phân quyền gắn người gọi với đúng issuer, resource và scopes.
5. Chính sách quyết định hành động cụ thể này có được phép chạy không.
6. Bằng chứng kiểm toán ghi lại những gì đã đi qua ranh giới mà không làm lộ bí mật hay payload nhạy cảm.

Nếu bất kỳ một trong số này trôi lệch, nền tảng có thể liệt kê một server không thể truy cập, định tuyến một client không tương thích, chấp nhận token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* được phát cho resource khác, hoặc để lộ một hành động phá hủy mà không có bước rà soát như kỳ vọng.

## Hai lớp khám phá

Registry và server MCP trực tiếp trả lời những câu hỏi khác nhau.

| Lớp | Hợp đồng | Câu hỏi được trả lời |
|---|---|---|
| Công bố | `server.json` và Registry API | Server này là gì, gói hoặc endpoint từ xa của nó ở đâu, và nó được cấu hình ra sao? |
| Runtime | `server/discover` | Tiến trình này hỗ trợ những phiên bản giao thức, khả năng, phần mở rộng và định danh server nào? |

Registry chính thức dùng schema `server.json` có phiên bản. Một mục từ xa có thể nêu URL Streamable HTTP:

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "com.example/internal-readonly",
  "title": "Internal Read-Only Tools",
  "description": "Read-only incident and data lookup tools.",
  "version": "1.0.0",
  "remotes": [
    {
      "type": "streamable-http",
      "url": "https://mcp.internal.example.com/readonly"
    }
  ]
}
```

Phiên bản schema Registry và phiên bản giao thức MCP là độc lập nhau. Đừng sửa ngày của cái này để khớp với cái kia. Hãy kiểm tra tính hợp lệ của từng tài liệu theo hợp đồng riêng của nó.

Tính hợp lệ schema không chứng minh quyền sở hữu namespace. Một nhà xuất bản đã được xác minh cho `example.com` dùng namespace reverse-DNS `com.example/*` hoặc một namespace con của nó. Luồng xác thực của Registry chứng minh quyền sở hữu đó. Giữ các nhãn tên miền theo thứ tự thông thường sẽ đặt tên một namespace khác.

Hàm `validate_registry_document` của mô hình stdlib cố ý là một validator hồ sơ từ xa cục bộ (một phần). Nó kiểm tra các trường bắt buộc chính thức `name`, `description` và `version`; trường tùy chọn `title`; các ràng buộc tên đã công bố và độ dài; hình dạng phiên bản cụ thể; và hình dạng URL HTTP(S) của từng remote `streamable-http` hoặc `sse`. Nó bổ sung thêm yêu cầu danh sách `remotes` không rỗng vì capstone này luôn thăm dò trực tiếp một remote. `validate_publisher_namespace` kiểm tra riêng tên so với tên miền nhà xuất bản đã xác minh, trong khi `validate_runtime_alignment` so sánh tên và phiên bản công bố với `serverInfo` trực tiếp. Schema chính thức còn hỗ trợ các bản ghi chỉ có gói (package-only) và nhiều trường remote hơn. Trước khi công bố, hãy kiểm tra toàn bộ tài liệu với JSON Schema chính thức đã ghim hoặc `mcp-publisher`; đừng trình bày tập con không phụ thuộc này như một bước kiểm tra schema đầy đủ.

Server phải cài đặt `server/discover`; client có thể gọi nó trước các phương thức khác. Client của capstone này làm như vậy sau khi phân giải endpoint, và nhận về phiên bản giao thức hiện tại cùng các khả năng trực tiếp:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {
      "listChanged": false
    }
  },
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "com.example/internal-readonly",
      "version": "1.0.0"
    }
  },
  "ttlMs": 3600000,
  "cacheScope": "public"
}
```

Một danh mục riêng tư có thể đánh chỉ mục thêm dữ liệu về quyền sở hữu, rà soát hoặc vòng đời, nhưng nó không được bịa dữ liệu đó thành trường wire của MCP hay trường gốc của `server.json`. Hãy lưu chính sách tổ chức bên cạnh bản ghi đã công bố. Khi bắt buộc phải có siêu dữ liệu tùy chỉnh công khai, hãy dùng phần mở rộng `_meta.io.modelcontextprotocol.registry/publisher-provided` của Registry và giữ trong giới hạn 4 KB của nó.

## Phần lõi MCP không trạng thái

Phiên bản MCP `2026-07-28` loại bỏ các phiên giao thức và bắt tay `initialize` / `notifications/initialized`. Nó cũng loại bỏ `Mcp-Session-Id`.

Mỗi request mang ngữ cảnh giao thức trong `params._meta`:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
  "io.modelcontextprotocol/clientInfo": {
    "name": "internal-platform-client",
    "version": "1.0.0"
  }
}
```

Phiên bản và các khả năng là sự thật của từng request, không phải của kết nối. Bộ cân bằng tải có thể gửi các request liên tiếp đến những bản sao khỏe mạnh khác nhau vì bản sao nào cũng có thể xác thực request từ chính thông điệp.

Kết quả thông thường có `resultType: "complete"`. Server nên đặt định danh của mình trong `_meta.io.modelcontextprotocol/serverInfo` trên mỗi kết quả. Phiên bản giao thức bị thiếu hoặc không phải chuỗi là lỗi tham số không hợp lệ `-32602`. Lỗi `-32022` chỉ dành cho một chuỗi được cung cấp nhưng không được hỗ trợ, với dữ liệu chính xác là `{"supported": ["2026-07-28"], "requested": "..."}`.

### Khám phá có thể cache

`tools/list` phải xác định được đối với cùng một tập công cụ hiệu lực. Kết quả bao gồm:

- `ttlMs`, gợi ý độ tươi mới cho client;
- `cacheScope`, là `public` hoặc `private`;
- thứ tự công cụ ổn định để các danh sách giống hệt nhau có thể tái sử dụng cache prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*;
- `resultType: "complete"` và siêu dữ liệu định danh server.

Phân quyền theo từng người dùng thường nên tạo ra `cacheScope: "private"`. Đừng đặt khả năng hiển thị công cụ riêng theo người dùng phía sau một cache công khai dùng chung.

## Streamable HTTP

Một server mạng phơi ra một endpoint MCP chấp nhận POST. Mỗi request hoặc notification JSON-RPC có POST riêng của nó.

Với một request, server trả về một đối tượng JSON hoặc một luồng SSE có phạm vi cho request đó. Một request `subscriptions/listen` sống lâu mang các thông báo thay đổi mà client đã đăng ký nhận. Không có luồng GET độc lập, xóa phiên bằng DELETE, header phiên hay phát lại `Last-Event-ID` trong transport hiện tại.

Mỗi request bao gồm:

- `MCP-Protocol-Version`, khớp với siêu dữ liệu trong body;
- `Mcp-Method`, khớp với phương thức JSON-RPC;
- `Mcp-Name` cho `tools/call`, `resources/read` và `prompts/get`;
- `Accept: application/json, text/event-stream`.

Từ chối các header phản chiếu không khớp bằng lỗi `-32020` như được chỉ định. Xác thực `Origin`, gắn server phát triển cục bộ với loopback, xác thực client từ xa, và coi một phản hồi SSE có phạm vi request đã đóng là yêu cầu hủy.

```mermaid
flowchart LR
  R[Registry API] --> J[server.json]
  J --> C[MCP client]
  C --> D[server/discover]
  C --> L[tools/list]
  C --> G[Authorization and policy gateway]
  G --> RO[Read-only MCP replicas]
  G --> RW[State-changing MCP replicas]
  RO --> A[Audit sink]
  RW --> H[Approval record]
  RW --> A
```

![Sơ đồ minh họa](assets/cf-mcp-gate.png)

## Phân quyền và chính sách

Siêu dữ liệu transport không phải là phân quyền. Hãy xác thực phân quyền trên mọi lời gọi.

Với server từ xa:

1. Khám phá siêu dữ liệu protected-resource.
2. Chọn authorization server cho resource đó.
3. Ưu tiên Client ID Metadata Documents để đăng ký client. Coi Dynamic Client Registration là hỗ trợ tương thích.
4. Gửi resource indicator trong lúc phân quyền.
5. Xác thực giá trị `iss` được trả về so với authorization server đã ghi cho luồng đó.
6. Khóa thông tin xác thực client theo issuer. Không bao giờ tái sử dụng dữ liệu đăng ký giữa các issuer.
7. Xác thực issuer, audience hoặc resource, thời hạn và scopes của token tại MCP server.
8. Áp dụng quyết định chính sách thứ hai cho công cụ cụ thể và các đối số.

Các annotation công cụ như `readOnlyHint` và `destructiveHint` giúp client trình bày rủi ro. Chúng không phải là cơ chế kiểm soát phân quyền đáng tin cậy.

### Phê duyệt là một bản ghi, không phải một scope phép thuật

Một lời gọi thay đổi trạng thái cần một bản ghi phê duyệt gắn với tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*, công cụ, đối số chuẩn hóa hoặc digest, môi trường đích, thời hạn và chính sách một lần hay dùng lặp lại. Một tin nhắn chat đơn thuần không phải bằng chứng phê duyệt.

Mô hình Python băm JSON chuẩn tắc với các khóa được sắp xếp, rồi gắn digest đó với subject của token, tên công cụ, URL server và thời hạn. Phát lại bản ghi sau khi thay đổi dù chỉ một đối số sẽ thất bại trước khi handler chạy. Phê duyệt là bằng chứng tách biệt, không phải một scope thêm vào access token.

Hãy giữ các công cụ rủi ro cao trên một bề mặt có thể rà soát riêng khi điều đó làm giảm đáng kể bán kính ảnh hưởng. Việc tách biệt chỉ hữu ích nếu thông tin xác thực, chính sách, định danh triển khai và kiểm soát kiểm toán cũng tách biệt.

## Xây dựng nó

### 1. Mô hình hóa siêu dữ liệu công bố

Tạo và kiểm tra schema cho `server.json`. Bao gồm một tên ổn định bên trong namespace đã được xác thực cho nhà xuất bản, cùng phiên bản, mô tả, siêu dữ liệu `repository` hoặc `packages` chính thức khi áp dụng được, và transport remote hoặc stdio. Hãy giữ bí mật dưới dạng biến môi trường khai báo, không bao giờ là giá trị nguyên văn.

### 2. Cài đặt khám phá trực tiếp

Cài đặt `server/discover` trước bất kỳ RPC tính năng nào. Quảng bá các phiên bản giao thức được hỗ trợ, khả năng, phần mở rộng và định danh server. Thêm một tình huống từ chối phiên bản dùng `-32022`.

### 3. Cài đặt phong bì không trạng thái

Yêu cầu phiên bản giao thức và khả năng client trong mọi request. Trả về `resultType` và định danh server trong mọi kết quả. Loại bỏ trạng thái khởi tạo, các cache khả năng theo phạm vi kết nối và mã nhận diện phiên.

### 4. Xây dựng bề mặt công cụ

Bắt đầu với hai công cụ chỉ đọc và một công cụ thay đổi trạng thái. Cấp cho mỗi công cụ một JSON Schema có giới hạn, mô tả chính xác, hình dạng kết quả xác định và annotation trung thực. Thêm output schema khi client dựa vào kết quả có cấu trúc.

### 5. Thêm liệt kê nhận biết cache

Trả về công cụ theo thứ tự ổn định với `ttlMs` và `cacheScope`. Thử nghiệm riêng hành vi hết hạn cache và thông báo thay đổi danh sách.

### 6. Thêm phân quyền và chính sách

Xác thực issuer, audience, thời hạn và scope. Chạy quyết định chính sách cho mọi lời gọi công cụ. Gắn phê duyệt với hành động rủi ro cao chính xác. Từ chối phê duyệt bị thiếu hoặc hết hạn trước khi thực thi handler.

### 7. Tách kiểm tra registry và runtime

Kiểm tra bản ghi tĩnh `server.json`, rồi thăm dò endpoint từ xa bằng `server/discover`. Báo drift khi remote đã công bố, định danh, phiên bản hoặc các khả năng bắt buộc không khớp với tiến trình trực tiếp.

### 8. Thêm bằng chứng kiểm toán

Ghi lại tác nhân, issuer, resource, công cụ, quyết định chính sách, mã request, ngữ cảnh trace, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và kết quả. Che thông tin hoặc băm các đối số và kết quả nhạy cảm trước khi lưu bền. Giữ điểm đích kiểm toán bên ngoài ngữ cảnh mà model nhìn thấy.

### 9. Thử nghiệm mở rộng ngang

Đặt hai bản sao không trạng thái sau một bộ cân bằng tải. Gửi ít nhất 100 request đồng thời. Chứng minh tính đúng đắn không phụ thuộc vào affinity. Nếu một công cụ cần trạng thái xuyên lời gọi, hãy cấp một handle mờ tường minh và lưu nó trong một hệ thống bền vững dùng chung.

### 10. Đi qua wire thật sự

Chạy các kiểm tra tuân thủ trên binary server thật. Ghi lại header request và body JSON, không chỉ đối tượng SDK. Thử phiên bản sai, header không khớp, thiếu scope, sai audience, đối số sai định dạng, handler thất bại, hủy và hết hạn cache.

## Gói bằng chứng bắt buộc

Một bài nộp chưa hoàn chỉnh cho đến khi nó chứa đầy đủ cả năm lớp bằng chứng:

| Bằng chứng | Bằng chứng tối thiểu | Bài học nguồn |
|---|---|---|
| Wire | Header thô và body JSON-RPC đã được che cho các tình huống golden và negative, gồm lỗi kiểu siêu dữ liệu, header không khớp, phiên bản không được hỗ trợ, `resultType` bị thiếu hoặc không xác định, notification không có phản hồi, và khớp ID phản hồi | [Bài 31](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-conformance-versioning-and-operations) |
| Proxy | Cùng một tình huống ổn định chạy trực tiếp và qua trung gian đã triển khai, với trạng thái ingress, origin và egress cùng digest body; chứng minh lỗi giao thức không bị gộp thành phản hồi 500 chung chung và streaming không bị đệm | [Bài 29](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-reliability-cancellation-and-flow-control) và [31](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-conformance-versioning-and-operations) |
| Admission | Namespace nhà xuất bản đã xác minh, digest bản ghi Registry bất biến, nguồn gốc tạo phẩm hoặc remote, quan sát định danh và khả năng `server/discover` trực tiếp, descriptor pin, trạng thái Registry hiện tại và sự kiện sổ cái admission | [Bài 30](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-registry-supply-chain-and-drift) |
| Retry | Một tình huống tranh chấp hủy đối với hoàn thành, timeout tường minh, retry đọc an toàn, khóa idempotency cho thao tác thay đổi, tải lại khi reconnect, và bằng chứng rằng việc hủy request không thể âm thầm trở thành hủy tác vụ bền vững | [Bài 29](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-reliability-cancellation-and-flow-control) |
| Rollback | Phiên bản trước chính xác, digest admission và tạo phẩm, descriptor pin, trạng thái Registry đang hoạt động, cửa sổ health hiện tại, kết quả khôi phục tuyến đường và bằng chứng quyết định đã được che | [Bài 30](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-registry-supply-chain-and-drift) và [31](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-conformance-versioning-and-operations) |

Lưu một digest của gói đã được che cùng với bản phát hành. Nếu thiếu bất kỳ lớp nào, hãy giữ bản phát hành lại. Đừng suy ra hành vi proxy từ một dispatcher trong tiến trình, admission từ sự hiện diện trong Registry, độ an toàn của retry từ một JSON-RPC id mới, hay sự sẵn sàng rollback từ "bản triển khai trước".

## Các mô hình tham chiếu cục bộ

Mô hình Python trình diễn siêu dữ liệu registry, kiểm tra namespace nhà xuất bản reverse-DNS, kiểm tra khớp định danh từ công bố đến runtime, khám phá trực tiếp, liệt kê công cụ xác định, siêu dữ liệu theo từng request, kiểm tra trusted-issuer, audience, thời hạn và scope, phê duyệt gắn với hành động, một validator Registry cục bộ đã được ghi tài liệu, chính sách và kiểm toán mà không mở socket mạng:

```bash
cd phases/19-capstone-projects/13-mcp-server-with-registry
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Dự án TypeScript phơi hình dạng JSON-RPC không trạng thái qua stdio mà không dùng MCP SDK. Đường đi `tools/call` của nó thực thi cùng các schema đầu vào có giới hạn như được quảng bá bởi `tools/list`; đối số không hợp lệ cho một công cụ đã biết trả về kết quả hoàn chỉnh với `isError: true` mà không gọi executor:

```bash
cd phases/19-capstone-projects/13-mcp-server-with-registry/code/ts
npm install
npm run typecheck
npm test
npm run demo
```

Các mô hình này chứng minh logic hợp đồng cục bộ. Chúng không chứng minh header HTTP, trao đổi OAuth, công bố Registry, tích hợp OPA, cân bằng tải hay việc tiếp nhận tại collector.

## Ví dụ wire

```http
POST /mcp HTTP/1.1
Host: mcp.internal.example.com
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: postgres.readonly
Authorization: Bearer REDACTED

{
  "jsonrpc": "2.0",
  "id": 42,
  "method": "tools/call",
  "params": {
    "name": "postgres.readonly",
    "arguments": {"sql": "SELECT 1"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "internal-platform-client",
        "version": "1.0.0"
      }
    }
  }
}
```

## Giao nộp nó

Giao nộp một repository chứa:

- một `server.json` hợp lệ theo schema;
- các bề mặt server chỉ đọc và thay đổi trạng thái;
- `server/discover`, `tools/list` xác định và `tools/call` được chặn bởi chính sách;
- một triển khai Streamable HTTP với hai bản sao có thể thay thế cho nhau;
- tích hợp phân quyền và phê duyệt;
- một publisher Registry hoặc adapter Registry API riêng tư;
- định nghĩa chính sách và bản ghi phê duyệt gắn với hành động;
- đầu ra kiểm toán đã được che và truyền trace;
- bằng chứng lỗi tại wire và proxy;
- bằng chứng admission, retry, health và rollback cùng digest của gói đã được che.

| Trọng số | Tiêu chí | Bằng chứng |
|---:|---|---|
| 25 | Tính đúng đắn giao thức | Siêu dữ liệu request không trạng thái, khám phá, kết quả, header và các tình huống negative |
| 20 | Phân quyền | Các tình huống issuer, audience, thời hạn, scope và phê duyệt gắn với hành động |
| 15 | Tính toàn vẹn Registry | `server.json` hợp lệ, bản ghi công bố, thăm dò khám phá trực tiếp và báo cáo drift |
| 15 | Chính sách và an toàn | Các tình huống cho phép, từ chối, sai định dạng, phê duyệt cũ và dữ liệu nhạy cảm |
| 15 | Quy mô và độ tin cậy | Hai bản sao, không phụ thuộc affinity, hủy, timeout và phục hồi |
| 10 | Khả năng kiểm toán | Bằng chứng kiểm toán và trace phía người nhận đã được che |

## Bài tập

1. Đổi URL remote đã công bố trong khi giữ nguyên server trực tiếp. Hãy làm cho bước kiểm tra registry báo đúng drift.
2. Gửi `tools/list` hai lần với đầu vào giống hệt và chứng minh thứ tự công cụ ổn định từng byte. Sau đó để `ttlMs` hết hạn và làm mới.
3. Gửi body hợp lệ với một header `MCP-Protocol-Version` khác. Trả về `-32020` và không gọi chính sách hay công cụ.
4. Phát một token cho server chỉ đọc và trình nó cho server thay đổi trạng thái. Chứng minh kiểm tra audience thất bại trước khi handler chạy.
5. Gắn một phê duyệt với một digest đối số chuẩn hóa. Đổi một trường và chứng minh phê duyệt không thể phát lại.
6. Định tuyến các lời gọi liên tiếp tới các bản sao xen kẽ. Thay bộ nhớ tiến trình ẩn bằng một handle dùng chung tường minh ở bất cứ nơi nào quy trình cần lưu bền.
7. Ngắt một kết nối SSE có phạm vi request và thử lại với một ID request JSON-RPC mới. Xác minh rằng không có đường khôi phục `Last-Event-ID` nào được dùng.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|---|---|---|
| MCP không trạng thái | "Không có trạng thái ở đâu cả" | Không có phiên giao thức; trạng thái xuyên lời gọi là tường minh và do server quản lý |
| `server.json` | "Manifest công cụ" | Siêu dữ liệu Registry cho việc đặt tên, đóng gói, cấu hình và transport |
| `server/discover` | "Bắt tay" | Một RPC bắt buộc thông thường cho phiên bản và khả năng trực tiếp, không phải bước khởi tạo phiên |
| Phạm vi cache | "Tôi có thể cache nó không?" | Liệu một kết quả có thể cache được có an toàn cho việc dùng chung hay dùng riêng không |
| Quyết định chính sách | "Token cho phép rồi" | Một quyết định tách biệt trên tác nhân, công cụ, mục tiêu, đối số và ngữ cảnh |
| Bản ghi phê duyệt | "Một người đã bấm đồng ý" | Bằng chứng gắn với một tác nhân và hành động hệ trọng theo chính sách hết hạn |
| Handle tường minh | "Một session ID" | Dữ liệu ứng dụng thông thường cho trạng thái do server quản lý có tên, không phải trạng thái kết nối giao thức |

## Đọc thêm

- [Những thay đổi chính của MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Khám phá server](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Phân quyền MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [Yêu cầu server.json của Registry chính thức](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [Hợp đồng OpenAPI của Registry chính thức](https://registry.modelcontextprotocol.io/openapi.yaml)

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/video-understanding-pipeline) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/speculative-decoding-server)
