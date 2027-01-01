---
schema: 1
id: mcp-apps
legacyId: phase-13-tools-and-protocols/14-mcp-apps
title: MCP Apps trên giao thức phi trạng thái
order: 14
numLabel: "14"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Bài 07 và 10, Phase 13
summary: Kết quả tương tác vẫn đi qua trao đổi công cụ và tài nguyên MCP. Lõi
  2026-07-28 gói đủ ngữ cảnh theo từng yêu cầu, còn Apps bổ sung giao diện trình
  duyệt được cách ly.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/14-mcp-apps/docs/en.md
---

## Mục tiêu học tập

- Công bố Apps qua `server/discover` và năng lực từng yêu cầu.
- Khai tài nguyên `ui://` trên công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trước khi gọi.
- Trả kết quả công cụ và tài nguyên hoàn chỉnh trong phiên bản 2026-07-28.
- Phân biệt cầu nối Apps `ui/initialize` với bắt tay lõi cũ.
- Áp dụng xác thực origin, sandbox, CSP và quyền tối thiểu.

## Vấn đề

Kết quả văn bản mô tả được timeline, nhưng để lọc và thao tác cần giao diện. Với MCP Apps, định nghĩa công cụ trỏ tới tài nguyên `ui://`. Host đọc và duyệt trước, dựng trong iframe sandbox, rồi làm trung gian cho các hành động qua cầu JSON-RPC.

Trong 2026-07-28, lõi bỏ `initialize`, `notifications/initialized` và `Mcp-Session-Id`. Mỗi yêu cầu chứa phiên bản và năng lực trong `params._meta`. `server/discover` công bố phiên bản, năng lực lõi và phần mở rộng. Mỗi kết quả thành công có `resultType`. Streamable HTTP dùng POST cho từng yêu cầu, GET và DELETE trả 405. Phương thức `ui/initialize` vẫn có ở giao thức `postMessage` cục bộ của iframe.

## Khái niệm

### Các lớp tham gia

1. Lõi MCP mang `server/discover`, `tools/list`, `tools/call`, `resources/list` và `resources/read`.
2. Phần mở rộng Apps khai UI và cầu nối iframe tới host.
3. Sandbox trình duyệt giới hạn những gì giao diện có thể truy cập.

Hai bên chọn hỗ trợ `io.modelcontextprotocol/ui`. Máy khách khai trong năng lực ở từng yêu cầu:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/ui": {}
        }
      },
      "io.modelcontextprotocol/clientInfo": {
        "name": "timeline-host",
        "version": "1.0.0"
      }
    }
  }
}
```

`clientInfo` tự khai được khuyến nghị cho chẩn đoán. Phân quyền cần danh tính đã xác thực.

### Khám phá trước khi hiển thị

Kết quả khám phá công bố phần mở rộng:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {},
    "resources": {},
    "extensions": {
      "io.modelcontextprotocol/ui": {}
    }
  },
  "ttlMs": 300000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "timeline-app-server",
      "version": "2.0.0"
    }
  }
}
```

Máy chủ bắt buộc hỗ trợ khám phá. Máy khách không cần gọi lại trước từng hành động do mỗi yêu cầu đã có năng lực.

### Khai UI trong định nghĩa công cụ

`tools/list` gắn UI với công cụ:

```json
{
  "name": "notes_timeline",
  "description": "Render a timeline of notes.",
  "inputSchema": {
    "type": "object",
    "properties": {}
  },
  "_meta": {
    "ui": {
      "resourceUri": "ui://notes/timeline.html"
    }
  }
}
```

Host có thể tải trước, lưu đệm và rà soát HTML trước khi công cụ trả kết quả cần hiển thị. Adapter tương thích có thể chấp nhận metadata phẳng cũ. Máy chủ mới dùng cấu trúc lồng `_meta.ui.resourceUri`. Danh sách ổn định, có `ttlMs` và `cacheScope`, đặt `private` nếu công cụ hiển thị phụ thuộc người dùng hoặc token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.

### Trả dữ liệu để host gắn với giao diện

Lời gọi công cụ trả nội dung thông thường và dữ liệu có cấu trúc:

```json
{
  "resultType": "complete",
  "content": [
    {"type": "text", "text": "Timeline ready."}
  ],
  "structuredContent": {
    "notes": [
      {"id": "note-1", "title": "Discover", "created": "2026-07-28"}
    ]
  },
  "isError": false
}
```

Host đã biết giao diện gắn với công cụ qua danh mục và có thể dùng lại URI đã khai.

### Cung cấp Apps dưới dạng tài nguyên

Khi discovery công bố `resources`, phải triển khai `resources/list`. Mỗi mục ổn định gồm URI chuẩn, tên, mô tả và MIME type. Kết quả có `resultType`, danh tính, `ttlMs` và `cacheScope`. Host gọi `resources/read` với Streamable HTTP:

```text
POST /mcp
MCP-Protocol-Version: 2026-07-28
Mcp-Method: resources/read
Mcp-Name: ui://notes/timeline.html
```

Tiêu đề và thân JSON-RPC phải khớp, nếu lệch thì trả `-32020`. Kết quả chứa HTML và chỉ dẫn lưu đệm:

```json
{
  "resultType": "complete",
  "contents": [
    {
      "uri": "ui://notes/timeline.html",
      "mimeType": "text/html;profile=mcp-app",
      "text": "<!doctype html>...",
      "_meta": {
        "ui": {
          "csp": {
            "connectDomains": [],
            "resourceDomains": [],
            "frameDomains": [],
            "baseUriDomains": []
          },
          "permissions": {}
        }
      }
    }
  ],
  "ttlMs": 60000,
  "cacheScope": "public"
}
```

### Lưu đệm UI như nội dung thực thi được

Tài nguyên Apps có thể chạy code cầu nối, hiện dữ liệu công cụ và yêu cầu host hành động. Dùng URI `ui://` chuẩn, danh tính và phiên bản máy chủ đã duyệt, digest nội dung và ngữ cảnh phân quyền nếu `private` làm khóa đệm. Không chia sẻ mục đệm riêng qua nhiều chủ thể, vì HTML và metadata chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* có thể khác dù URI giống.

Hủy cache khi hết `ttlMs`, liên kết `_meta.ui.resourceUri` đổi, phiên bản máy chủ hoặc pin mô tả đã duyệt thay đổi, hoặc đăng ký nhận thông báo đổi URI. Tải lại rồi rà soát CSP và quyền trước khi dựng lại iframe. Thu hồi quyền đã thay đổi ngay cả khi phiên bản mới chưa tải xong.

### Xử lý bao gói trước chính sách tính năng

Kiểm tra khuôn dạng JSON-RPC, phiên bản kiểu chuỗi và bản đồ năng lực kiểu object. So tiêu đề định tuyến với thân trước khi kiểm tra máy chủ hỗ trợ phiên bản đã khớp. Nhờ đó proxy và máy chủ dùng cùng dữ liệu.

| Điều kiện | HTTP | Lỗi JSON-RPC |
|---|---|---|
| Phiên bản, phương thức hoặc tên không khớp | 400 | `-32020` |
| Hai bên khớp nhưng phiên bản không hỗ trợ | 400 | `-32022` với đúng `{"supported":["2026-07-28"],"requested":"<actual>"}` |
| `resources/read` thiếu năng lực Apps | 400 | `-32021` với `data.requiredCapabilities.extensions.io.modelcontextprotocol/ui` |
| Phương thức lạ | 404 | `-32601` |

Thông báo JSON-RPC thiếu `id` không có thân phản hồi JSON-RPC. HTTP có thể cấp trạng thái lỗi, còn nếu chấp nhận thì trả 202 thân rỗng.

### Ranh giới sandbox và quyền

Host kiểm soát iframe. App không trực tiếp đọc cookie, local storage hay DOM của host. Thao tác đặc quyền đi qua cầu nối.

- Để mặc định mọi danh sách miền CSP rỗng. Chỉ thêm origin cần thiết. `connectDomains` dùng cho fetch, XHR, WebSocket. `resourceDomains` dùng cho mã, CSS, ảnh và phông chữ.
- Đóng gói code cùng dữ liệu khi khả thi. Chỉ xin camera, mic hoặc vị trí cho tính năng thực sự cần.
- Đặt `postMessage` đúng origin đối tác và loại sự kiện từ origin khác.
- Coi đối số, kết quả, văn bản tài nguyên và thông điệp cầu nối là dữ liệu chưa tin cậy.
- Host quản lý đồng ý. Chọn cờ `sandbox` theo mô hình origin và kiến trúc cách ly của host.

Quyền kết nối tới `https://api.example.com` cũng cho script trong App chuyển dữ liệu tới địa chỉ đó. So origin chính xác kiểm soát điểm đến, còn payload cần chính sách riêng. Mặc định không cấp kết nối, tránh bearer token trong iframe, dùng host làm proxy cho thao tác hẹp, giới hạn kích thước gửi và nhận, ghi người dùng đã làm gì để tạo yêu cầu ra ngoài. Giữ quyền tải tài nguyên riêng khỏi quyền kết nối.

### Vòng đời cầu nối Apps

Cầu nối dùng biến thể JSON-RPC qua `postMessage`. Nó chuyển `ui/initialize`, thông báo `ui/*` và yêu cầu như `tools/call`. View gửi `ui/initialize` với `appInfo` và `appCapabilities`. Host trả năng lực và ngữ cảnh host. View mới gửi `ui/notifications/initialized`. Host đợi thông báo sẵn sàng trước khi gửi thông điệp xuống View.

Bắt tay cục bộ gắn một iframe với khung host. Nó không thương lượng phiên bản MCP, tạo trạng thái máy chủ hoặc phiên truyền tải. Tiền tố `ui/` phân biệt `ui/notifications/initialized` với `notifications/initialized` đã bỏ. Khi cầu nối phát lời gọi công cụ, host tạo yêu cầu lõi độc lập với ID mới và đầy đủ metadata.

### Ngữ cảnh host, hành động và thu hồi

View chỉ yêu cầu hành động, điều hướng, clipboard hoặc hiệu ứng đặc quyền qua năng lực host công bố. Host xác thực kiểu dữ liệu, người dùng hiện tại, đích và đối số, áp phê duyệt rồi có thể từ chối. Nút bấm thể hiện ý định của người dùng.

Chủ đề, kích thước và trợ năng có thể đổi trong lúc dùng:

- Áp token màu, kiểu chữ rồi cập nhật khi theme hay sở thích tương phản đổi.
- View báo kích thước mong muốn, host giới hạn và áp kích thước iframe để tránh tràn bố cục hay phủ giao diện giả.
- Giữ thứ tự bàn phím, chỉ báo focus, tên truy cập, thông báo đọc màn hình, tương phản, phóng to và giảm chuyển động.
- Kiểm tra focus giữa host và View sau khi đổi cỡ hoặc render lại.

Khi đổi tài khoản, thay chính sách, cách ly máy chủ hay thu hẹp đồng ý, quyền có thể bị thu hồi. Kiểm tra năng lực và quyền lúc hành động. Từ chối lời gọi đặc quyền đang chờ, dừng mạng ngoài chính sách, xóa trạng thái nhạy cảm đã hiển thị và dựng lại hoặc trả văn bản nếu UI không còn được duyệt. View xem từ chối là kết quả bình thường.

### Phương án hiển thị văn bản

Với host không công bố Apps, `tools/list` vẫn trả công cụ nhưng bỏ `_meta.ui`. `tools/call` vẫn trả văn bản hữu ích. `resources/read` đối với UI trả lỗi thiếu năng lực. Kết quả công cụ có thể hoàn tất độc lập với iframe.

```mermaid
flowchart TD
    N0["MCP server"]
    N1["Host MCP"]
    N2["Iframe sandbox"]
    N3["Cầu postMessage"]
    N4["Host kiểm quyền"]
    N5["Tài nguyên ui://"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N1
    N1 --> N5
    N5 --> N2
```

[Hình PNG · Tách lõi MCP, cầu Apps và sandbox](/api/media/ai-engineering/sections/tools-and-protocols/assets/14-06.png)

## Xây dựng

`code/main.py` xây mô hình giao thức trong tiến trình không dùng SDK. Nó xác thực bao gói và định tuyến, khám phá Apps, liệt kê công cụ và tài nguyên, thực thi và phục vụ HTML tự chứa. Đầu vào đã được phân tích thành thân và tiêu đề. Để có adapter HTTP đầy đủ, dùng bài 09 để kiểm tra `Content-Type: application/json` và `Accept` có cả `application/json`, `text/event-stream`.

```bash
cd phases/13-tools-and-protocols/14-mcp-apps
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Đầu ra cần cho thấy: cuộc gọi độc lập, metadata năng lực đầy đủ, mô tả `resources/list` ổn định trước khi đọc, kết quả có `resultType` và danh tính, không có ID phiên lõi.

## Sử dụng

Gọi `server/discover` và kiểm tra `io.modelcontextprotocol/ui`. Gọi `tools/list` hai lần có và không có Apps. Một phản hồi khai tài nguyên UI, phản hồi kia vẫn dùng được bằng văn bản. Đọc `ui://notes/timeline.html`, tìm `hostOrigin` và phép kiểm `event.origin` để xác nhận cầu nối giới hạn origin.

## Đóng gói để dùng lại

`outputs/skill-mcp-apps-spec.md` giúp rà soát bao gói lõi, thương lượng phần mở rộng, phương án văn bản, tài nguyên UI, cache, CSP, quyền, phương thức cầu nối và ranh giới đồng ý trước khi viết code framework.

## Bài tập

1. Đặt bản đồ phần mở rộng phía máy khách rỗng. Xác nhận `tools/list` giữ công cụ nhưng bỏ liên kết UI.
2. Gửi `Mcp-Name: ui://notes/other.html` với thân đọc timeline. Xác nhận `-32020`.
3. Đặt tài nguyên `cacheScope: private`. Mô tả điều kiện riêng theo người dùng khiến lựa chọn này cần thiết.
4. Chuyển script tới `https://static.example.com/app.js`. Thêm origin vào `resourceDomains` và giải thích rủi ro chuỗi cung ứng phát sinh.
5. Thêm công cụ `notes_open` và định tuyến nút bấm qua host. Để host quản lý phê duyệt.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| MCP Apps | Phần mở rộng tùy chọn để host hiển thị HTML tương tác |
| `io.modelcontextprotocol/ui` | ID phần mở rộng hai phía công bố |
| `ui://` | Lược đồ URI tài nguyên giao diện |
| `text/html;profile=mcp-app` | MIME type cho HTML của App |
| `server/discover` | RPC khám phá giao thức và năng lực |
| `resources/list` | Phương thức bắt buộc khi công bố năng lực tài nguyên |
| `resultType` | Trường phân biệt kết quả thành công hiện đại |
| `ui/initialize` | Yêu cầu đầu tiên của cầu nối Apps |
| `ui/notifications/initialized` | Thông báo View đã sẵn sàng sau khi host trả lời |
| CSP | Chính sách trình duyệt hạn chế nguồn script, CSS, ảnh và mạng |
| Phương án văn bản | Hành vi công cụ trên host thiếu Apps |

## Đọc thêm

- [MCP 2026-07-28 base protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [MCP Apps overview](https://modelcontextprotocol.io/extensions/apps/overview)
- [MCP Apps build guide](https://modelcontextprotocol.io/extensions/apps/build)
- [Official extension support matrix](https://modelcontextprotocol.io/extensions/client-matrix)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-async-tasks) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-security-tool-poisoning)
