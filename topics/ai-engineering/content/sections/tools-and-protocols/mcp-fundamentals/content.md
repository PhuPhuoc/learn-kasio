---
schema: 1
id: mcp-fundamentals
legacyId: phase-13-tools-and-protocols/06-mcp-fundamentals
title: "Nền tảng MCP: yêu cầu phi trạng thái và JSON-RPC"
order: 6
numLabel: "06"
durationMin: 55
type: Tìm hiểu
language: Python
prereq: Phase 13, Bài 01 đến 05
summary: MCP hiện đại không có handshake và không có phiên giao thức. Mỗi yêu
  cầu phải mang đủ metadata để được hiểu, cấp quyền, định tuyến và thử lại một
  cách độc lập.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/06-mcp-fundamentals/docs/en.md
---

## Mục tiêu học tập

- Phân biệt các primitive phía server của MCP với các tính năng phía client.
- Xây dựng yêu cầu và phản hồi JSON-RPC 2.0 hợp lệ cho MCP `2026-07-28`.
- Gắn phiên bản giao thức, năng lực client và danh tính client vào mọi yêu cầu.
- Dùng `server/discover` và xử lý `UnsupportedProtocolVersionError` mà không cần handshake.
- Lần theo một yêu cầu độc lập từ lúc kiểm tra đến kết quả hoàn chỉnh.

## Vấn đề

Một server MCP có thể nhận hai yêu cầu liên tiếp từ hai client khác nhau, với năng lực khác nhau, trên cùng một tiến trình hoặc HTTP worker. Nếu server nhớ những gì yêu cầu trước đã khai báo, nó có thể áp dụng nhầm quyền hoặc trả về sai dạng dữ liệu trên đường truyền.

MCP `2026-07-28` loại bỏ sự mơ hồ đó. Lõi giao thức là phi trạng thái (stateless). Server phải quyết định cách xử lý yêu cầu hiện tại dựa trên chính yêu cầu hiện tại, không dựa vào lịch sử kết nối.

Điều này thay đổi mô hình tư duy. Trình tự cũ là kết nối trước, handshake sau, thao tác cuối. Trình tự hiện đại đơn giản hơn:

1. Client gửi một yêu cầu tự mô tả.
2. Server kiểm tra phiên bản và năng lực của yêu cầu đó.
3. Server xử lý phương thức.
4. Server trả về kết quả có kiểu hoặc lỗi JSON-RPC.

Yêu cầu tiếp theo lặp lại quy trình đó từ đầu.

## Khái niệm

### Các primitive phía server

Server MCP cung cấp ba primitive chính:

1. **Tools** là các hành động do model điều khiển, được phát hiện bằng `tools/list` và gọi bằng `tools/call`.
2. **Resources** là dữ liệu định địa chỉ bằng URI, được phát hiện bằng `resources/list` và lấy về bằng `resources/read`.
3. **Prompts** là các mẫu tái sử dụng, được phát hiện bằng `prompts/list` và kết xuất bằng `prompts/get`.

Roots, sampling và logging vẫn nằm trong schema `2026-07-28` để tương thích, nhưng đã bị đánh dấu lỗi thời (deprecated). Bản triển khai mới nên dùng đầu vào công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* hoặc tài nguyên tường minh cho roots, API nhà cung cấp model trực tiếp cho sampling, và stderr hoặc OpenTelemetry cho logging. Elicitation vẫn có sẵn qua Multi Round-Trip Requests, nơi server trả về một yêu cầu đầu vào và client thử lại thao tác ban đầu. Một server hiện đại không bao giờ tự khởi tạo một yêu cầu JSON-RPC độc lập.

### Phong bì JSON-RPC

MCP dùng JSON-RPC 2.0:

- Yêu cầu: `{jsonrpc, id, method, params}`
- Phản hồi: `{jsonrpc, id, result}` hoặc `{jsonrpc, id, error}`
- Thông báo: `{jsonrpc, method, params}` không có `id`

`id` của yêu cầu liên kết một phản hồi. Nó không tạo ra phiên giao thức.

### Metadata yêu cầu bắt buộc

Mọi yêu cầu hiện đại đều mang một đối tượng `_meta` bên trong `params`:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      }
    }
  }
}
```

Phiên bản giao thức và năng lực client là bắt buộc. Danh tính client được khuyến nghị. Đó là dữ liệu hiển thị và gỡ lỗi do client tự khai, không phải thông tin xác thực bảo mật.

Server không được suy ra bất kỳ giá trị nào trong số này từ một yêu cầu trước đó, một tiến trình stdio, một kết nối HTTP hay chỉ từ header vận chuyển.

### Kết quả hoàn chỉnh và danh tính server

Mọi kết quả hiện đại thành công đều có `resultType`. Kết quả cuối thông thường dùng `"complete"`. Server cũng nên tự nhận diện trong metadata kết quả:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "result": {
    "resultType": "complete",
    "tools": [],
    "ttlMs": 30000,
    "cacheScope": "public",
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "notes-server",
        "version": "1.0.0"
      }
    }
  }
}
```

`tools/list`, `resources/list`, `prompts/list`, `resources/templates/list`, `resources/read` và `server/discover` là các kết quả có thể lưu đệm (cacheable). Chúng có `ttlMs` và `cacheScope`. Mặc định an toàn là `ttlMs: 0` và `cacheScope: "private"`. Các phần tử trong danh sách nên có thứ tự xác định để các phản hồi tương đương tạo ra khóa cache ổn định và ngữ cảnh model ổn định.

### Khám phá không cần handshake

Mọi server hiện đại phải triển khai `server/discover`. Client có thể gọi nó trước phương thức khác để lấy:

- `supportedVersions`
- `capabilities` của server
- `instructions` sử dụng tùy chọn
- danh tính server trong `_meta` của kết quả
- gợi ý cache

Khám phá hữu ích, nhưng không phải cửa chặn. Client có thể gửi `tools/list` trước vì yêu cầu đó đã mang sẵn phiên bản giao thức và năng lực của nó.

Nếu phiên bản được yêu cầu không được hỗ trợ, server trả về mã JSON-RPC `-32022` với:

```json
{
  "requested": "2027-01-01",
  "supported": ["2026-07-28"]
}
```

Client chọn một phiên bản hiện đại mà cả hai bên cùng hỗ trợ và thử lại với một id yêu cầu JSON-RPC mới.

### Vòng đời một yêu cầu

Lần theo một yêu cầu hiện đại theo thứ tự sau:

1. Phân tích một phong bì JSON-RPC.
2. Xác nhận `jsonrpc` là `"2.0"`, có `id`, `method` là chuỗi và `params` là đối tượng.
3. Yêu cầu chuỗi phiên bản và đối tượng năng lực trong `params._meta`; metadata sai định dạng hoặc thiếu là `-32602`.
4. Ở ranh giới HTTP, đối chiếu phiên bản, phương thức và các header tên tương ứng với thân yêu cầu. Không khớp là `-32020`, kể cả khi một trong hai giá trị phiên bản không được hỗ trợ.
5. Sau khi xác lập sự bằng nhau, từ chối phiên bản khớp nhưng không được hỗ trợ với `-32022`.
6. Kiểm tra các năng lực cần thiết, rồi định tuyến theo `method` và kiểm tra các đối số riêng của phương thức.
7. Xác thực danh tính và cấp quyền cho thao tác cụ thể trước khi handler của nó chạy.
8. Trả về kết quả hoàn chỉnh kèm danh tính server.
9. Quên metadata giao thức gắn với yêu cầu.

Thứ tự đó ngăn hai thành phần giải thích khác nhau về cùng một lời gọi. Một gateway không được cấp quyền `Mcp-Name: notes.read` trong khi nguồn gốc thực thi `params.name: notes.delete`. Nó cũng giữ đầu vào sai định dạng, nhầm lẫn header, thương lượng phiên bản, lỗi năng lực, lỗi cấp quyền và lỗi handler thành những bằng chứng riêng biệt.

Đóng stdin hoặc một phản hồi HTTP kết thúc hoạt động vận chuyển. Nó không kết thúc một phiên giao thức vì MCP hiện đại không có phiên giao thức.

### Tương thích tường minh với bản cũ

Các phiên bản đến `2025-11-25` dùng `initialize`, `notifications/initialized`, năng lực gắn với kết nối và, trên Streamable HTTP đời sớm hơn, phiên giao thức tùy chọn. Hành vi đó vẫn còn liên quan khi một client hai thời kỳ nói chuyện với server cũ.

Hãy tách rời hai thời kỳ. Một yêu cầu hiện đại được nhận diện bởi metadata theo từng yêu cầu bắt buộc. Một kết nối cũ chỉ được chọn qua đường dự phòng được ghi tài liệu. Không gửi `initialize` làm mặc định cho server `2026-07-28`.

"Phi trạng thái" do đó có ý nghĩa riêng theo từng thời kỳ. Trong `2026-07-28`, đó là một bất biến của giao thức: mọi yêu cầu thông thường đều có thể được giải thích độc lập và không tồn tại phiên MCP nào. Trong các phiên bản đến `2025-11-25`, việc khởi tạo và năng lực đã thương lượng thuộc về một kết nối, nên một adapter tương thích có thể lưu giữ trạng thái kết nối cũ đó. Một bản triển khai hai thời kỳ không phải một máy trạng thái dễ dãi. Nó là một lõi hiện đại phi trạng thái bên cạnh một adapter cũ được cô lập, với quyết định chọn lựa tường minh trước khi một trong hai trình phân tích chạy.

Cả hai ý nghĩa đều không cấm trạng thái ứng dụng bền vững. Một quy trình làm việc, tác vụ hoặc bản nháp có thể nằm sau một handle mờ (opaque handle) trong kho dùng chung. Client gửi handle đó như đầu vào thông thường, và mọi bản sao đều xác thực và cấp quyền cho việc dùng nó. Ngữ cảnh giao thức không được rò rỉ vào kho đó thay cho phiên đã bị loại bỏ.

![Sơ đồ minh họa](assets/mcp-tool-call.png)

## Sử dụng

`code/main.py` xây dựng, kiểm tra, lần theo và điều phối các thông điệp MCP hiện đại mà không dùng framework. Chạy:

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Hãy để ý ba bất biến trong đầu ra:

- Mọi yêu cầu đều lặp lại các trường `_meta` của nó.
- Mọi kết quả thành công đều có `resultType: "complete"` và kèm danh tính server.
- Kết quả danh sách có thứ tự xác định và có gợi ý cache tường minh.

## Bàn giao

Bài này cung cấp `outputs/skill-mcp-handshake-tracer.md`. Tên tệp lịch sử được giữ ổn định, nhưng artifact giờ là bộ lần theo yêu cầu phi trạng thái. Nó kiểm tra từng thông điệp độc lập và chỉ gắn nhãn lưu lượng handshake cũ khi thực sự có.

## Bài tập

1. Đổi phiên bản giao thức của một yêu cầu thành `2027-01-01`. Xác nhận mã lỗi là `-32022` và dữ liệu quảng bá phiên bản được hỗ trợ.
2. Xóa `io.modelcontextprotocol/clientCapabilities` khỏi yêu cầu thứ hai. Xác nhận server không dùng lại năng lực từ yêu cầu thứ nhất.
3. Đảo ngược sổ đăng ký công cụ trong bộ nhớ. Xác nhận `tools/list` vẫn trả về cùng thứ tự xác định.
4. Đổi `cacheScope` từ `public` sang `private`. Giải thích ngữ cảnh cấp quyền nào được phép dùng lại phản hồi trong từng trường hợp.
5. Thêm một bài kiểm tra bỏ qua `clientInfo` tùy chọn. Yêu cầu vẫn phải hợp lệ vì danh tính client được khuyến nghị, không bắt buộc.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------|
| Giao thức phi trạng thái | Mọi yêu cầu tự cung cấp metadata cần để giải thích nó |
| Metadata yêu cầu | Phiên bản, năng lực client và danh tính client được khuyến nghị trong `params._meta` |
| `server/discover` | Phương thức server bắt buộc cho phiên bản, năng lực, hướng dẫn và danh tính |
| `resultType` | Trường phân biệt trên mọi kết quả hiện đại thành công |
| Kết quả có thể lưu đệm | Kết quả có gợi ý `ttlMs` và `cacheScope` bắt buộc |
| Thời kỳ giao thức | Metadata hiện đại theo từng yêu cầu hoặc khởi tạo cũ gắn với kết nối |
| Vòng đời vận chuyển | Vòng đời tiến trình, kết nối hoặc luồng phản hồi, không phải trạng thái phiên giao thức |
| `-32022` | Lỗi phiên bản giao thức không được hỗ trợ kèm phiên bản yêu cầu và được hỗ trợ |

## Đọc thêm

- [MCP Architecture](https://modelcontextprotocol.io/specification/2026-07-28/architecture)
- [MCP Base Protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [MCP Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP 2026-07-28 Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/tool-schema-design) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/building-an-mcp-server)
