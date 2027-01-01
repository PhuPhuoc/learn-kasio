---
schema: 1
id: jsonrpc-stdio-transport
legacyId: phase-19-capstone-projects/22-jsonrpc-stdio-transport
title: JSON-RPC 2.0 trên Stdio phân tách bằng xuống dòng
order: 20
numLabel: "22"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 13 bài 01-07, Phase 14 bài 01
summary: Transport giữa một model client và một tool server là JSON-RPC qua
  stdio. Tự viết nó một lần sẽ dạy cho bạn biết mỗi lớp đóng khung (framing)
  đang phải trả giá cho điều gì.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/22-jsonrpc-stdio-transport/docs/en.md
---

## Mục tiêu bài học
- Nói JSON-RPC 2.0 được đóng khung dưới dạng JSON phân tách bằng xuống dòng qua stdin và stdout.
- Ánh xạ năm mã lỗi chuẩn (-32700, -32600, -32601, -32602, -32603) và hiển lộ chúng với ngữ nghĩa đúng.
- Phân biệt request, response, notification và batch *(chú thích: nhóm mẫu xử lý cùng lúc)* mà không tự sáng chế thêm khóa envelope mới.
- Xử lý lỗi phân tích cú pháp trên một dòng mà không làm hỏng phần còn lại của luồng.
- Xây dựng một demo tự kết thúc dùng `io.BytesIO` để bài học chạy được mà không cần khởi chạy tiến trình con.

![Sơ đồ minh họa](assets/cf-jsonrpc-frames.png)

## Vì sao JSON-RPC vẫn là ngôn ngữ chung

Một coding agent vào năm 2026 nói chuyện với có lẽ mười hai tool server trong một phiên. Mỗi server là một tiến trình riêng hoặc một endpoint từ xa. Định dạng truyền tải đã giữ nguyên kể từ năm 2013. JSON-RPC 2.0 là bản đặc tả dài hai trang. Nó tồn tại được vì các lựa chọn thay thế (gRPC, HTTP cho từng lời gọi, định dạng nhị phân tự chế) đều phải chịu một sự đánh đổi mà JSON-RPC không có: chúng chọn hoặc streaming, hoặc batching, hoặc gắn chặt với transport. JSON-RPC thì đối xứng qua stdio, socket, websocket và HTTP, và một client có thể điều khiển một server mà nó chưa từng thấy nếu cả hai đều tuân thủ đặc tả.

Bài học này xây dựng biến thể stdio. JSON phân tách bằng xuống dòng. Mỗi request là một dòng. Mỗi response là một dòng. Ranh giới transport là `\n`.

## Hình dạng trên đường truyền

Có bốn hình dạng envelope. Hai loại do client nói. Hai loại do server nói.

```mermaid
sequenceDiagram
    participant Client
    participant Server
    Client->>Server: request {jsonrpc:"2.0", id:7, method:"foo", params:{...}}
    Server-->>Client: success {jsonrpc:"2.0", id:7, result:{...}}
    Client->>Server: notification {jsonrpc:"2.0", method:"bar", params:{...}} (no id)
    Note over Server: no response for notifications
    Client->>Server: request that fails
    Server-->>Client: error {jsonrpc:"2.0", id:7 or null, error:{code, message, data?}}
```

Một notification không có `id`. Server không được phản hồi nó. Nếu server trả về một response cho một notification, client không có cách nào gắn nó vào một vị trí gọi. Chính quy tắc đơn nhất đó giữ cho phép tính đóng khung đơn giản.

Một batch là một mảng JSON gồm các request hoặc notification. Server trả lời bằng một mảng các response, theo bất kỳ thứ tự nào, mỗi mục không phải notification có một response. Nếu mọi mục trong batch đều là notification, server không gửi gì trả về.

## Năm mã lỗi

```text
-32700  Parse error      JSON could not be parsed
-32600  Invalid Request  Envelope shape is wrong
-32601  Method not found
-32602  Invalid params
-32603  Internal error
```

Các mã từ -32000 đến -32099 được dành cho các lỗi do server tự định nghĩa. Mọi mã còn lại do ứng dụng tự định nghĩa. Bài học chỉ dùng năm mã này. Nếu handler của bạn ném ngoại lệ, transport bọc nó thành -32603 với tên lớp ngoại lệ trong `data.exception`.

Lỗi phân tích cú pháp có một quy tắc đặc biệt. `id` trong response là `null`, bởi vì request chưa từng được phân tích cú pháp đủ để trích xuất một id.

## Đóng khung xuống dòng và demo BytesIO

Transport đọc từng dòng một. Một dòng là các byte cho đến và bao gồm `\n`. Nếu một dòng không phân tích cú pháp được, transport ghi một response -32700 với `id: null` rồi tiếp tục. Luồng không bị hỏng. Dòng tiếp theo được phân tích cú pháp lại từ đầu.

Cho bài học, chúng ta bọc một cặp `io.BytesIO` làm stdin và stdout. Server đọc các request cho đến EOF, ghi response cho từng request, rồi trả về. Client đọc lại các response. Không khởi chạy tiến trình. Không có timeout. Hành vi transport giống hệt một pipe của tiến trình con thật vì giao diện `io` của Python trình bày cùng hợp đồng `.readline()` và `.write()`.

## Điều phối phương thức

Transport không biết những phương thức nào tồn tại. Nó giao việc cho một callable `handler(method, params)` do harness cung cấp. Handler trả về một kết quả hoặc ném ngoại lệ. Ba lớp ngoại lệ hiển lộ các mã cụ thể.

```text
MethodNotFound -> -32601
InvalidParams  -> -32602
Anything else  -> -32603 with exception name in data
```

Transport không bao giờ nhìn thấy tool registry. Registry nằm sau handler. Đây là cách phân lớp mà ta muốn. Transport nói JSON-RPC. Registry nói hình dạng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Bộ điều phối (dispatcher, bài hai mươi ba) nối chúng với nhau.

## Hành vi của luồng khi có lỗi

```text
client writes              server reads             server writes
---------------            -----------              -------------
{...valid request...}      parses ok                {...response, id matches...}
{...broken json...         parse fails              {id:null, error: -32700}
{...valid request...}      parses ok                {...response, id matches...}
{...missing method...}     invalid envelope         {id:X, error: -32600}
```

Một dòng JSON hỏng không dừng vòng lặp. Một trường `method` bị thiếu không dừng vòng lặp. Một ngoại lệ trong handler không dừng vòng lặp. Transport tiếp tục đọc cho đến EOF.

## Notification và luồng bất đối xứng

Một notification là gửi đi rồi quên. Harness dùng notification cho các sự kiện tiến độ, tín hiệu hủy và các dòng log. Notification là cách một công cụ chạy lâu có thể truyền cập nhật trạng thái liên tục mà không cần đi vòng cho từng cập nhật.

Bài học hiện thực một helper notification đi ra, `write_notification`. Server dùng nó để phát tiến độ trong khi một request đang chạy. Demo cho thấy mẫu này: một request đi vào, handler phát hai notification tiến độ, rồi ghi response cuối cùng.

## Cách đọc mã nguồn

`code/main.py` định nghĩa `StdioTransport`, helper phân tích cú pháp (`parse_request`), ba helper ghi (`write_response`, `write_error`, `write_notification`), và vòng lặp điều phối `serve`. Các hằng số mã lỗi nằm ở phạm vi module.

`code/tests/test_transport.py` bao phủ năm mã lỗi, notification (không ghi response), batch (mảng vào, mảng ra, bỏ qua notification), JSON hỏng (lỗi phân tích cú pháp rồi tiếp tục), và luồng bất đối xứng nơi handler ghi một notification giữa lời gọi.

## Đi xa hơn

Transport này đủ cho những bài tiếp theo. Transport production thêm ba thứ. Một trường correlation id sống sót qua chuyển tiếp (`id` của bạn vốn đã là trường này, nhưng trong một mesh bạn còn cần một trace id bên ngoài). Một kênh hủy (một notification như `$/cancelRequest` với id của lời gọi đang chạy). Và một bắt tay thương lượng content-type để cùng một socket có thể nói JSON-RPC và Streamable HTTP. Không thứ nào trong số đó thay đổi đường truyền. Chúng chỉ thêm metadata.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/tool-registry-schema-validation) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/function-call-dispatcher)
