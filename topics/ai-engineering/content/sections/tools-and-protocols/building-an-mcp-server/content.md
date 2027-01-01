---
schema: 1
id: building-an-mcp-server
legacyId: phase-13-tools-and-protocols/07-building-an-mcp-server
title: Xây dựng máy chủ MCP phi trạng thái bằng Python và TypeScript
order: 7
numLabel: "07"
durationMin: 85
type: Thực hành xây dựng
language: Python, TypeScript
prereq: Bài 06, Phase 13
summary: Máy chủ MCP hiện đại kiểm tra metadata trên từng yêu cầu, chạy một
  trình xử lý rồi trả về một kết quả có kiểu xác định. Máy chủ không cần ghi nhớ
  lần bắt tay.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/07-building-an-mcp-server/docs/en.md
---

## Mục tiêu học tập

- Triển khai `server/discover` bắt buộc trong MCP `2026-07-28`.
- Xác thực phiên bản giao thức và năng lực phía máy khách trên từng yêu cầu.
- Công bố công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, tài nguyên và prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* theo thứ tự danh sách xác định.
- Trả về `resultType`, danh tính máy chủ và chỉ dẫn bộ nhớ đệm đúng loại kết quả.
- Dùng Python và TypeScript để cung cấp cùng một hợp đồng phi trạng thái qua stdio phân cách bằng ký tự xuống dòng.

## Vấn đề

Việc lưu năng lực của máy khách sau thông điệp đầu tiên giúp viết máy chủ đơn giản nhưng khiến vận hành khó khăn. Một tiến trình có thể lần lượt phục vụ nhiều máy khách, yêu cầu từ xa có thể đến worker khác, và bản khai năng lực cũ có thể làm rò rỉ hành vi qua ranh giới phân quyền.

MCP `2026-07-28` giải quyết phần giao thức bằng cách cho mỗi yêu cầu tự mô tả. Ứng dụng vẫn có thể lưu ghi chú, công việc hoặc mã tham chiếu trạng thái bền vững. Cách giải mã một yêu cầu sau đó phải dựa trên dữ liệu của chính yêu cầu.

Bài học xây dựng máy chủ ghi chú với Python và TypeScript. Phần giao thức cốt lõi chỉ dùng thư viện chuẩn của hai ngôn ngữ. Cả hai bản triển khai cung cấp cùng phương thức và tuân thủ cùng hợp đồng trên đường truyền.

## Khái niệm

### Vòng lặp điều phối hiện đại

```text
read one JSON-RPC line
parse the envelope
if it is a notification, do not respond
validate params._meta for this request
route by method
wrap success with resultType and serverInfo
write one JSON-RPC response line
forget request-scoped metadata
```

Ba quy tắc stdio:

- Chỉ ghi thông điệp JSON-RPC ra stdout. Ghi chẩn đoán ra stderr.
- Kết thúc mỗi thông điệp bằng ký tự xuống dòng và flush sau mỗi phản hồi.
- Thoát ngay khi stdin đến EOF.

Vòng đời tiến trình tương ứng với vòng đời kênh truyền tải.

### Xác thực yêu cầu

Mỗi yêu cầu chứa:

```json
{
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "notes-client",
        "version": "1.0.0"
      }
    }
  }
}
```

Hai trường đầu tiên là bắt buộc. Nên có `clientInfo`. Khi máy khách cung cấp danh tính, hãy kiểm tra cấu trúc, còn xác thực danh tính cần cơ chế riêng.

Nếu không hỗ trợ phiên bản, trả mã `-32022` kèm `requested` và `supported`. Nếu thiếu metadata của yêu cầu, trả lỗi tham số `-32602`. Không lấy dữ liệu của cuộc gọi trước để điền trường còn thiếu.

### Khám phá máy chủ bắt buộc

Máy chủ hiện đại phải triển khai `server/discover`. Kết quả hoàn chỉnh chứa các phiên bản hiện đại được hỗ trợ, các năng lực, chỉ dẫn tùy chọn, chỉ dẫn bộ nhớ đệm và danh tính máy chủ trong `_meta` của kết quả:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {"listChanged": false},
    "resources": {"listChanged": false, "subscribe": false},
    "prompts": {"listChanged": false}
  },
  "ttlMs": 3600000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "notes-server",
      "version": "2.0.0"
    }
  }
}
```

Máy khách có thể gọi `tools/list` ngay vì yêu cầu đó đã mang cùng loại metadata.

### Công cụ

`tools/list` trả danh sách mô tả công cụ theo thứ tự xác định. Thứ tự ổn định giúp lưu phản hồi vào bộ nhớ đệm và giữ ngữ cảnh của mô hình nhất quán. Kết quả cũng phải có `ttlMs` và `cacheScope`.

`tools/call` trả các khối nội dung và `isError`. Dùng lỗi JSON-RPC khi bao gói giao thức hoặc tham số phương thức không hợp lệ. Khi lời gọi hợp lệ nhưng công cụ gặp lỗi trong lúc chạy, trả `isError: true`.

Các thuộc tính chú thích giúp máy chủ chủ quản trình bày thông tin và hỏi xác nhận:

- `readOnlyHint`
- `destructiveHint`
- `idempotentHint`
- `openWorldHint`

Việc thực thi chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* phân quyền nằm ở máy chủ cung cấp công cụ.

### Tài nguyên

`resources/list` liệt kê các URI ổn định. `resources/read` trả nội dung có kiểu. MCP `2026-07-28` cho phép lưu đệm cả hai kết quả, nên cả hai phải có `ttlMs` và `cacheScope`.

Dùng `cacheScope: "private"` cho ghi chú riêng. Bộ nhớ đệm dùng chung phải ngăn tái sử dụng phản hồi riêng tư ở ngữ cảnh phân quyền khác.

Để nhận thông báo thay đổi, máy khách mở `subscriptions/listen` và yêu cầu `resourceSubscriptions` hoặc các loại sự kiện thay đổi danh sách. `resources/subscribe` thuộc phiên bản cũ. Bài 10 triển khai luồng hiện đại.

### Prompt

`prompts/list` cho phép lưu đệm và trả thứ tự xác định. `prompts/get` kết xuất prompt có tên từ các đối số. Kết quả kết xuất hoàn chỉnh nằm ngoài nhóm kết quả list hoặc read bắt buộc cung cấp chỉ dẫn bộ nhớ đệm.

### Kết quả thành công có kiểu

Các ví dụ dùng một hàm bao chung cho mọi ca thành công:

```python
def complete(payload):
    return {
        "resultType": "complete",
        **payload,
        "_meta": {SERVER_INFO_KEY: SERVER_INFO},
    }
```

Trình xử lý list, read và discover bổ sung `ttlMs` và `cacheScope`. Gom phần bao gói vào một chỗ giúp tránh bỏ sót trường của giao thức hiện đại.

### Yêu cầu do máy khách khởi tạo

Máy chủ hiện đại có thể gửi thông báo liên quan đến yêu cầu của máy khách hoặc thông báo trên luồng `subscriptions/listen` do máy khách mở. Máy chủ không tự gửi yêu cầu JSON-RPC.

Khi cần sampling, elicitation hoặc roots, trình xử lý trả `input_required`. Máy khách xử lý các yêu cầu đầu vào nằm trong phản hồi, rồi gửi lại phương thức ban đầu với ID mới. Bài 11 trình bày mẫu Multi Round-Trip Request.

### Tương thích rõ ràng với phiên bản cũ

Một máy chủ hỗ trợ hai thế hệ có thể triển khai quy trình bắt tay `2025-11-25` trong một nhánh riêng. Yêu cầu có các trường `_meta` hiện đại bắt buộc đi vào nhánh hiện đại, còn `initialize` đi vào nhánh cũ.

Giữ yêu cầu `2026-07-28` ngoài luồng bắt tay cũ. Kết quả khởi tạo cũ cũng giữ định dạng của phiên bản đó, không gắn `resultType` hiện đại. Code bài này chỉ triển khai nhánh hiện đại để làm rõ các điều kiện bất biến.

```mermaid
flowchart TD
    N0["Dòng từ stdin"]
    N1["Phân tích JSON-RPC"]
    N2["Kiểm metadata"]
    N3["Tìm handler"]
    N4["Kết quả có kiểu"]
    N5["stdout"]
    N6["Lỗi giao thức"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N2 --> N6
    N6 --> N5
    N3 --> N6
```

[Hình PNG · Vòng điều phối của MCP server](/api/media/ai-engineering/sections/tools-and-protocols/assets/07-04.png)

## Sử dụng

Chạy demo hữu hạn và kiểm thử của máy chủ Python:

```bash
cd code
python3 main.py --demo
python3 -m unittest discover tests -v
```

Chạy bản TypeScript bằng trình thực thi TypeScript:

```bash
npx tsx main.ts --demo
```

Demo gửi `server/discover`, liệt kê từng nhóm đối tượng, gọi công cụ và minh họa lỗi không hỗ trợ phiên bản. Mỗi yêu cầu hiện đại nhắc lại metadata. Mọi phản hồi thành công chứa danh tính máy chủ.

## Đóng gói để dùng lại

Bài học cung cấp `outputs/skill-mcp-server-scaffolder.md`. Skill này tạo bản thiết kế máy chủ hiện đại với hợp đồng khám phá, xác thực từng yêu cầu, danh sách xác định có thể lưu đệm và bộ điều hợp riêng tùy chọn cho bản cũ.

## Bài tập

1. Xóa phần khai báo năng lực khỏi một yêu cầu và chứng minh máy chủ không dùng lại phần khai báo của yêu cầu trước.
2. Đảo thứ tự thêm mục trong `TOOLS`, `PROMPTS` và ghi chú. Xác nhận thứ tự mọi kết quả liệt kê vẫn ổn định.
3. Thêm công cụ xóa `notes_delete` và kiểm tra phân quyền trong trình thực thi. Giữ `destructiveHint` làm chỉ dẫn giao diện.
4. Thêm `resources/templates/list` với `ttlMs`, `cacheScope` và thứ tự xác định.
5. Xây bộ điều hợp riêng cho `2025-11-25`. Thêm kiểm thử cho thấy yêu cầu hiện đại không vào nhánh đó.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| Máy chủ phi trạng thái | Xử lý từng yêu cầu bằng metadata của chính yêu cầu mà không ghi nhớ phiên giao thức |
| `server/discover` | Phương thức bắt buộc công bố phiên bản và năng lực |
| Kết quả hoàn chỉnh | Phản hồi thành công hiện đại có `resultType: "complete"` |
| Kết quả có thể lưu đệm | Phản hồi discover, list hoặc đọc tài nguyên có `ttlMs` và `cacheScope` |
| Danh sách theo thứ tự xác định | Cùng một danh mục logic cho cùng thứ tự phần tử |
| Danh tính máy chủ | Trường khuyến nghị `io.modelcontextprotocol/serverInfo` trong `_meta` của kết quả |
| Lỗi công cụ | Lời gọi hợp lệ trả nội dung kèm `isError: true` |
| Lỗi giao thức | Yêu cầu JSON-RPC hoặc MCP không hợp lệ, thể hiện qua `error` |

## Đọc thêm

- [MCP Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/)
- [MCP Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [MCP stdio Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-fundamentals) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/building-an-mcp-client)
