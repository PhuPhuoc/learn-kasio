---
schema: 1
id: mcp-transports
legacyId: phase-13-tools-and-protocols/09-mcp-transports
title: Truyền tải MCP qua stdio và Streamable HTTP phi trạng thái
order: 9
numLabel: "09"
durationMin: 65
type: Lý thuyết
language: Python
prereq: Bài 07 và 08, Phase 13
summary: Kênh truyền tải mang thông điệp MCP. Trong `2026-07-28`, stdio cục bộ
  và Streamable HTTP từ xa đều chuyển các yêu cầu tự mô tả, với thông tin giao
  thức nằm trong từng yêu cầu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/09-mcp-transports/docs/en.md
---

## Mục tiêu học tập

- Chọn stdio cho tiến trình con cục bộ và Streamable HTTP cho dịch vụ qua mạng.
- Triển khai hợp đồng Streamable HTTP hiện đại trên một đầu cuối chỉ nhận POST.
- Phản chiếu phiên bản, phương thức và tên MCP vào tiêu đề rồi xác thực chúng với thân JSON-RPC.
- Cung cấp SSE giới hạn theo yêu cầu và luồng `subscriptions/listen` kéo dài.
- Chuyển đổi các triển khai dùng phiên hoặc HTTP+SSE cũ, phân biệt rõ hai thế hệ.

## Vấn đề

Các phiên bản Streamable HTTP trước đây kết hợp thương lượng giao thức với hành vi kết nối và phiên. Máy chủ có thể phát `Mcp-Session-Id`, mở luồng GET riêng, nhận DELETE để kết thúc phiên và tiếp tục SSE bằng `Last-Event-ID`.

MCP `2026-07-28` loại bỏ các cơ chế đó ở chế độ hiện đại. Mỗi yêu cầu mang phiên bản giao thức và năng lực máy khách trong thân, nên có thể đến bất kỳ worker nào đang hoạt động. Các tiêu đề HTTP phản chiếu một số trường để định tuyến và áp dụng chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*. Máy chủ phải kiểm tra tiêu đề khớp với thân trước khi thực thi.

Cách này giúp mở rộng và phân tích lỗi dễ hơn. Khi học cách xử lý lỗi và bảo mật của phiên bản mới, cần phân biệt với mô hình truyền tải năm 2025.

## Khái niệm

### stdio

Máy khách khởi động một tiến trình con:

- Máy khách ghi một thông điệp JSON-RPC UTF-8 trên mỗi dòng vào stdin.
- Máy chủ ghi một thông điệp JSON-RPC UTF-8 trên mỗi dòng ra stdout.
- Máy chủ ghi chẩn đoán ra stderr.
- Máy chủ thoát ngay khi stdin đến EOF.
- Mỗi yêu cầu hiện đại mang phiên bản và năng lực máy khách trong `params._meta`.

Một tiến trình phục vụ được nhiều lời gọi. Nếu tiến trình thoát bất ngờ, các yêu cầu đang xử lý sẽ mất. Khởi động lại, khám phá, liệt kê lại, mở lại các đăng ký và chỉ thử lại thao tác an toàn với ID mới.

### Streamable HTTP trong 2026-07-28

Máy chủ hiện đại cung cấp một đầu cuối MCP, ví dụ `/mcp`, nhận POST. Mỗi yêu cầu hoặc thông báo JSON-RPC đi trong một POST mới chứa đúng một thông điệp. Máy khách không gửi phản hồi JSON-RPC cho máy chủ.

Với một yêu cầu, máy chủ trả một trong hai dạng:

- `Content-Type: application/json` với đúng một phản hồi JSON-RPC.
- `Content-Type: text/event-stream` với thông báo của yêu cầu đó và phản hồi JSON-RPC cuối.

Khi chấp nhận một thông báo, máy chủ trả `202 Accepted` với thân rỗng. Máy khách khai báo chấp nhận cả hai kiểu phản hồi:

```http
Accept: application/json, text/event-stream
```

### Chỉ dùng POST

Streamable HTTP hiện đại bỏ luồng GET riêng và đầu cuối xóa phiên:

- `GET /mcp` trả `405 Method Not Allowed`.
- `DELETE /mcp` trả `405 Method Not Allowed`.
- Bỏ qua `Mcp-Session-Id`, không tạo và không trả lại.
- Bỏ qua `Last-Event-ID` vì luồng hiện đại không hỗ trợ tiếp tục.

Nếu luồng theo yêu cầu đứt trước phản hồi cuối, yêu cầu đang chạy đó bị mất. Máy khách có thể gửi yêu cầu mới cùng ID JSON-RPC mới khi an toàn để thử lại.

### Xác thực Origin

Máy chủ kiểm tra `Origin` để phòng DNS rebinding. Nếu tiêu đề này xuất hiện nhưng không nằm trong cấu hình cho phép, trả `403 Forbidden`. Quy tắc truyền tải cho phép máy khách ngoài trình duyệt bỏ trường này.

Máy chủ cục bộ nên lắng nghe trên `127.0.0.1`. Dịch vụ qua mạng vẫn phải xác thực danh tính và phân quyền trên mỗi yêu cầu. So khớp origin chính xác theo cấu hình đã chuẩn hóa. So khớp tiền tố như `origin.startswith("https://trusted.example")` có thể vô tình chấp nhận hậu tố do bên khác kiểm soát.

### Tiêu đề metadata HTTP bắt buộc

Mỗi POST hiện đại có:

```http
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes_search
```

Quy tắc:

- `MCP-Protocol-Version` bắt buộc và bằng `params._meta.io.modelcontextprotocol/protocolVersion`.
- `Mcp-Method` bắt buộc và bằng `method` trong JSON-RPC.
- `Mcp-Name` bắt buộc đối với `tools/call`, `resources/read` và `prompts/get`.
- `Mcp-Name` bằng `params.name`, riêng `resources/read` dùng `params.uri`.
- Giá trị tiêu đề phân biệt hoa thường. Tên tiêu đề thì không.

Khi giá trị `Mcp-Name` không an toàn trong tiêu đề hoặc chứa ký tự ngoài ASCII, mã hóa UTF-8 rồi dùng mẫu Base64 chính xác sau:

```text
=?base64?{Base64EncodedValue}?=
```

Máy chủ giải mã giá trị trước khi so với thân. Tiêu đề phản chiếu bị thiếu, sai định dạng hoặc không khớp trả HTTP `400` và JSON-RPC `-32020`. Nếu cả tiêu đề và thân cùng khai một phiên bản không được hỗ trợ, trả HTTP `400` với `-32022` và dữ liệu chính xác, ví dụ `{"supported":["2026-07-28"],"requested":"2027-01-01"}`.

Phương thức hiện đại chưa biết trả HTTP `404` và JSON-RPC `-32601`. Thân JSON-RPC giúp máy khách hai thế hệ đánh giá liệu đang gặp lỗi hiện đại hay gọi nhầm đầu cuối của thế hệ cũ.

### SSE giới hạn theo yêu cầu

Máy chủ có thể chọn SSE cho yêu cầu kéo dài:

```text
POST tools/call id=41
  <- notifications/progress related to id=41
  <- notifications/progress related to id=41
  <- JSON-RPC response id=41
stream closes
```

Luồng này chỉ cho thông báo liên quan và phản hồi cuối. Tương tác sampling, elicitation và roots dùng Multi Round-Trip Request. Đóng luồng phản hồi sẽ hủy yêu cầu đó. Không thêm ID sự kiện để phát lại, vì phiên bản hiện đại không hỗ trợ tiếp tục qua `Last-Event-ID`.

### Theo dõi thay đổi lâu dài với subscriptions/listen

Máy khách mở yêu cầu sau để nhận thông báo thay đổi:

```json
{
  "jsonrpc": "2.0",
  "id": "listen-1",
  "method": "subscriptions/listen",
  "params": {
    "notifications": {
      "toolsListChanged": true,
      "resourceSubscriptions": ["notes://note-1"]
    },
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

Phản hồi POST là một luồng SSE kéo dài. Thông điệp giao thức đầu tiên là `notifications/subscriptions/acknowledged`. Xác nhận, từng thông báo thay đổi và kết quả cuối đều mang `io.modelcontextprotocol/subscriptionId` trong `_meta`, bằng ID yêu cầu listen. Máy chủ có thể gửi chú thích SSE để giữ luồng hoạt động. Khi luồng đứt, máy khách gửi `subscriptions/listen` với ID mới và lấy lại dữ liệu bị ảnh hưởng.

`resources/subscribe` và `resources/unsubscribe` thuộc phiên bản cũ.

### Trạng thái ứng dụng tường minh

Workflow có trạng thái vẫn hoạt động. Máy chủ phát một mã tham chiếu trạng thái dạng opaque, trả bằng kết quả công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* rồi nhận lại mã đó như tham số ở lời gọi sau.

Gắn mã tham chiếu với chủ thể đã xác thực. Mã phải khó đoán, có thời hạn và phải được kiểm tra quyền ở từng lần dùng. Nhờ đó trạng thái hiện diện ở tầng ứng dụng.

Một ví dụ lỗi khi trạng thái chỉ nằm trong một bản sao:

1. Yêu cầu A tới bản sao 1 và tạo bản nháp trong bộ nhớ tiến trình.
2. Phản hồi không trả mã bản nháp vì bản triển khai dùng kết nối để nhận diện.
3. Yêu cầu B là POST mới và đến bản sao 2.
4. Dù metadata giao thức hợp lệ, bản sao 2 không có mã để nạp bản nháp, khiến workflow lỗi hoặc lấy nhầm đối tượng cục bộ.
5. Ghim định tuyến tạm che được triệu chứng cho đến khi khởi động lại, triển khai bản mới, dời lịch hay chuyển đổi dự phòng.

Giữ ngữ cảnh giao thức trong mỗi yêu cầu và lưu trạng thái bền vững trong kho dùng chung. Máy chủ phát mã tham chiếu để máy khách mang theo, mọi bản sao nạp được đúng bản ghi. Kiểm tra quyền ràng buộc bản ghi với chủ thể và tenant đã xác thực. Bộ nhớ tiến trình có thể lưu đệm nhưng cần kho chung để bảo đảm tính đúng đắn.

Chọn cơ chế theo vòng đời. Biến cục bộ chỉ phục vụ một yêu cầu. Lượt tiếp nối MRTR ngắn có thể dùng `requestState` bảo vệ tính toàn vẹn. Bản nháp hoặc tác vụ dài cần mã tham chiếu, lưu trữ chung, hết hạn, điều khiển đồng thời và tính lũy đẳng. Mỗi cơ chế có ranh giới ở tầng ứng dụng.

### Tương thích HTTP hai thế hệ

Máy khách hỗ trợ cả hai thế hệ thử POST hiện đại trước. Nếu nhận HTTP `400`, `404` hoặc `405`, kiểm tra thân:

- Lỗi JSON-RPC hiện đại nhận diện được xác nhận chế độ hiện đại. Sửa yêu cầu hoặc thử lại với phiên bản được công bố.
- Thân rỗng hoặc phản hồi không nhận diện được có thể đến từ máy chủ HTTP+SSE cũ. Khi đó thử đầu cuối GET cũ và chờ sự kiện `endpoint` của phiên bản cũ.

Trong giai đoạn di chuyển, máy chủ chuyển yêu cầu mang metadata hiện đại tới triển khai chỉ POST và duy trì các đầu cuối cũ tách riêng cho những máy khách cũ. GET, DELETE, ID phiên và phát lại thuộc nhánh cũ.

```mermaid
flowchart TD
    N0["Máy khách"]
    N1["stdio"]
    N2["JSON-RPC theo dòng"]
    N3["Kiểm metadata"]
    N4["HTTP POST"]
    N5["So header và thân"]
    N6["Kết quả JSON"]
    N7["Luồng SSE của POST"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N0 --> N4
    N4 --> N5
    N5 --> N3
    N3 --> N6
    N3 --> N7
```

[Hình PNG · Hai đường truyền mang cùng hợp đồng](/api/media/ai-engineering/sections/tools-and-protocols/assets/09-05.png)

## Sử dụng

`code/main.py` dùng thư viện chuẩn Python để triển khai máy chủ Streamable HTTP hiện đại chạy hữu hạn. Nó kiểm tra Origin và tiêu đề phản chiếu, bỏ qua tiêu đề phiên đã loại bỏ, trả JSON cho lời gọi thường và minh họa luồng SSE hữu hạn của `subscriptions/listen`.

```bash
cd code
python3 main.py --probe
python3 -m unittest discover tests -v
```

Đoạn thăm dò kiểm tra:

- Origin không hợp lệ bị từ chối.
- Khám phá thành công không cần ID phiên.
- Bỏ qua `Mcp-Session-Id` và `Last-Event-ID`.
- Tiêu đề không khớp trả `-32020`.
- Phiên bản không được hỗ trợ trả `-32022` với đúng `supported` và `requested`.
- Thông báo không có ID khi được chấp nhận nhận HTTP `202` với thân rỗng.
- GET và DELETE trả `405`.
- `subscriptions/listen` là luồng phản hồi POST. Xác nhận, thông báo và kết quả cuối đều mang ID đăng ký.

## Đóng gói để dùng lại

`outputs/skill-mcp-transport-migrator.md` hướng dẫn bỏ phiên giao thức hiện đại, xác thực tiêu đề với thân, thay GET riêng bằng `subscriptions/listen` và tách cầu nối phiên bản cũ.

## Bài tập

1. Xóa `Mcp-Method` khỏi POST. Xác nhận HTTP `400` và lỗi `-32020`.
2. Đặt `2027-01-01` ở cả tiêu đề lẫn thân. Xác nhận HTTP `400`, `-32022` và đúng dữ liệu `{"supported":["2026-07-28"],"requested":"2027-01-01"}`.
3. Gửi `Mcp-Name` theo mẫu Base64 cho URI tài nguyên có ký tự ngoài ASCII. Xác nhận giá trị giải mã được so với `params.uri`.
4. Ngắt luồng listen hữu hạn trước phản hồi cuối. Gửi lại với ID JSON-RPC mới và lấy lại danh sách công cụ.
5. Thêm mã tham chiếu workflow tường minh vào công cụ ping. Ràng buộc mã với chủ thể được phân quyền, không phụ thuộc việc ghim kết nối vào một bản sao.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| stdio | JSON-RPC phân cách bằng ký tự xuống dòng qua tiến trình con do máy khách khởi động |
| Streamable HTTP | Một đầu cuối, mỗi thông điệp hiện đại đi trong một POST mới |
| SSE theo yêu cầu | Luồng phản hồi POST chứa thông báo liên quan và phản hồi cuối |
| `subscriptions/listen` | POST kéo dài để nhận loại thông báo thay đổi đã lựa chọn |
| Tiêu đề không khớp | HTTP `400` và JSON-RPC `-32020` khi tiêu đề phản chiếu bất đồng với thân |
| Xác thực Origin | Biện pháp phòng DNS rebinding cho kết nối đến |
| Mã tham chiếu trạng thái tường minh | Token ở tầng ứng dụng được truyền như đối số thông thường |
| Cầu nối bản cũ | Hành vi của phiên bản trước được giữ tách riêng để tương thích |

## Đọc thêm

- [MCP Transport Overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)
- [MCP stdio Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [MCP Subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [MCP 2026-07-28 Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/building-an-mcp-client) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-resources-and-prompts)
