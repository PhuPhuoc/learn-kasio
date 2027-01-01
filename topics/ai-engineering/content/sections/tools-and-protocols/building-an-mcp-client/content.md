---
schema: 1
id: building-an-mcp-client
legacyId: phase-13-tools-and-protocols/08-building-an-mcp-client
title: Xây dựng máy khách MCP với khám phá, định tuyến và tương thích hai thế hệ
order: 8
numLabel: "08"
durationMin: 85
type: Thực hành xây dựng
language: Python
prereq: Bài 07, Phase 13
summary: Máy khách MCP hiện đại gửi lại hợp đồng trong mỗi yêu cầu. Quyết định
  tương thích khó nhất là phân biệt máy chủ đời cũ với máy chủ hiện đại đang báo
  lỗi có thể sửa.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/08-building-an-mcp-client/docs/en.md
---

## Mục tiêu học tập

- Tạo từng yêu cầu MCP `2026-07-28` với metadata hiện hành.
- Thăm dò máy chủ stdio bằng `server/discover` và chọn phiên bản cả hai cùng hỗ trợ.
- Chỉ thử chế độ cũ với một đối tác có tên trong danh sách cho phép, trong thời hạn xác định.
- Chọn chế độ cũ sau khi xác thực một phản hồi `initialize` thành công cho một phiên bản được hỗ trợ.
- Hợp nhất các danh sách công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* theo thứ tự xác định mà không ghi đè tên trùng.
- Định tuyến lời gọi đến bên cung cấp công cụ mà không tạo phiên giao thức.

## Vấn đề

Host của tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thường kết nối với nhiều máy chủ MCP. Nó phải khám phá từng máy chủ, hợp nhất danh mục công cụ, xử lý tên trùng, định tuyến lời gọi và khôi phục khi kênh truyền tải hỏng.

Phiên bản `2026-07-28` đơn giản hóa vận hành vì mỗi yêu cầu tự chứa thông tin. Khởi động trong môi trường tương thích nhiều phiên bản có thêm các tình huống:

- Máy chủ hiện đại hỗ trợ phiên bản ưu tiên.
- Máy chủ hiện đại trả một lỗi phiên bản hoặc tiêu đề đã được đặc tả.
- Máy chủ cũ chưa có `server/discover`.
- Máy chủ cũ không phản hồi cho đến khi nhận `initialize`.

Coi mọi lỗi thăm dò là dấu hiệu của phiên bản cũ rất nguy hiểm. Yêu cầu hiện đại sai định dạng, quá tải, tiến trình chết và máy chủ cũ đều có thể gây hết giờ hoặc đóng kết nối. Để chọn chế độ cũ, máy khách cần cả cấu hình cho phép rõ ràng lẫn bằng chứng giao thức xác nhận.

## Khái niệm

### Bản ghi đối tác truyền tải

Giữ một bản ghi cho mỗi tiến trình hoặc đầu cuối máy chủ:

- Mã tham chiếu đến kênh truyền tải hoặc hàm gửi.
- Thế hệ giao thức và phiên bản đã chọn.
- Năng lực máy chủ được khám phá gần đây nhất.
- Danh sách công cụ ổn định gần đây nhất.
- ID các yêu cầu đang chờ để đối chiếu.
- Tình trạng kênh.

Đây là dữ liệu quản lý phía máy khách. Với MCP hiện đại, máy chủ vẫn nhận phiên bản và năng lực hiện tại trong mỗi yêu cầu.

### Tạo lại từng yêu cầu hiện đại

```python
def modern_request(request_id, method, params, version, capabilities):
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "method": method,
        "params": {
            **params,
            "_meta": {
                "io.modelcontextprotocol/protocolVersion": version,
                "io.modelcontextprotocol/clientCapabilities": capabilities,
                "io.modelcontextprotocol/clientInfo": CLIENT_INFO,
            },
        },
    }
```

Gắn metadata vào yêu cầu rồi kiểm tra thông điệp tuần tự hóa thực tế. Việc gắn một lần vào đối tượng kết nối chưa bảo đảm dữ liệu tới máy chủ.

### Khám phá hiện đại

`server/discover` trả các phiên bản hỗ trợ, năng lực máy chủ, chỉ dẫn, chỉ dẫn lưu đệm và danh tính máy chủ được khuyến nghị. Máy khách chọn phiên bản hiện đại cao nhất mà hai bên cùng hỗ trợ.

Khám phá là tùy chọn với máy khách chỉ hỗ trợ thế hệ hiện đại, nhưng được khuyến nghị qua stdio. Một số máy chủ cũ xử lý thao tác trước khi khởi tạo, nên thành công của `tools/list` gửi đầu tiên chưa đủ để xác định thế hệ. `server/discover` giúp phân biệt rõ hơn.

### Thăm dò tương thích qua stdio

Máy khách hai thế hệ gửi `server/discover` cùng metadata hiện đại ưu tiên trước mọi yêu cầu khác. Có ba nhóm kết quả:

1. **DiscoverResult.** Máy chủ hiện đại. Chọn phiên bản cả hai cùng hỗ trợ và tiếp tục đính kèm metadata cho từng yêu cầu.
2. **Lỗi hiện đại nhận diện được.** Với `-32022`, chọn từ `data.supported` rồi thử lại với ID mới. Với lỗi tiêu đề hay năng lực, sửa yêu cầu. Không gửi `initialize`.
3. **Tín hiệu mơ hồ.** Lỗi JSON-RPC không nhận diện được, hết giờ, kết nối đóng hoặc phản hồi rỗng đều chưa xác định thế hệ. Từ chối theo mặc định, trừ khi chính đối tác đó đã được cấu hình để thăm dò chế độ cũ.

Các lỗi hiện đại nhận diện được:

- `-32020` HeaderMismatch
- `-32021` MissingRequiredClientCapability
- `-32022` UnsupportedProtocolVersion

Ngay cả với đối tác nằm trong danh sách cho phép, lỗi hiện đại vẫn xác nhận thế hệ hiện đại. Gửi `initialize` lúc đó sẽ hạ cấp giao thức.

`-32601` chưa xác nhận máy chủ thuộc thế hệ cũ. Mã này chỉ mở đường cho một lần thăm dò ở đối tác đã được cho phép. Hết giờ, đóng kết nối và phản hồi rỗng cũng tuân theo quy tắc đó.

### Cấu hình danh sách cho phép và bằng chứng giao thức

Khai báo tương thích chế độ cũ cho từng cấu hình đối tác đã được cố định:

```python
client.add_server("archive", archive_transport, allow_legacy=True)
```

Gắn lựa chọn với lệnh hoặc đầu cuối đã cấu hình. Tránh mẫu đại diện cho phép một máy chủ bất kỳ tự chuyển sang ngữ nghĩa yếu hơn. Đối tác thiếu `allow_legacy=True` sẽ bị dừng khi khám phá cho kết quả mơ hồ và không nhận `initialize`.

Sau khi được cho phép, máy khách gửi một lượt `initialize` với thời hạn do kênh thực thi và kiểm tra tất cả:

- Phản hồi JSON-RPC `2.0` có ID khớp.
- Có đúng một `result` và không có `error`.
- `protocolVersion` nằm trong tập phiên bản cũ cấu hình phía máy khách.
- `capabilities` là đối tượng.
- `serverInfo` là đối tượng có `name` và `version` là chuỗi không rỗng.

Hết giờ, đóng kết nối, phản hồi lỗi, kết quả sai dạng, lệch ID hoặc phiên bản không hỗ trợ đều khiến quá trình thương lượng thất bại. Chỉ chọn chế độ cũ khi có phản hồi thành công và hợp lệ. Code chuyển `legacy_probe_timeout_ms` cho adapter truyền tải. Adapter stdio hoặc HTTP thực tế phải áp dụng giới hạn thời gian đó.

Lưu thế hệ đã chọn trong bản ghi đối tác để dùng cho các lời gọi sau.

### Nhánh tương thích cũ

Khi thăm dò có giới hạn trả bằng chứng hợp lệ, máy khách áp dụng đúng ngữ nghĩa của phiên bản cũ đã chọn:

1. Xác thực bao gói phản hồi và ID đối chiếu.
2. Kiểm tra phiên bản thương lượng nằm trong tập đã cấu hình.
3. Ghi lại năng lực và danh tính máy chủ đã xác thực.
4. Sau khi tất cả kiểm tra đạt, gửi `notifications/initialized`.
5. Dùng dạng yêu cầu cũ suốt vòng đời kênh.

Nhánh này phục vụ đối tác cũ đã biết. Khi khởi động lại kênh hoặc đổi đầu cuối, xóa bản ghi thế hệ của đối tác và thương lượng lại.

### Khám phá và lưu đệm công cụ

Gọi `tools/list` trên mỗi đối tác đang hoạt động. Phản hồi hiện đại gồm `resultType`, `ttlMs` và `cacheScope`. Tôn trọng thời hạn trong đúng ngữ cảnh phân quyền. Lấy lại dữ liệu khi mục đệm hết hạn hoặc nhận thông báo thay đổi danh sách đã đăng ký.

Khi `resultType` vắng mặt trong phản hồi từ máy chủ cũ, máy khách hiểu là `"complete"`. Áp dụng yêu cầu về trường lưu đệm theo phiên bản đã thương lượng.

Máy chủ nên trả thứ tự xác định. Máy khách cũng sắp xếp trước khi hợp nhất để thứ tự danh mục không phụ thuộc thời điểm từng tiến trình khởi động.

### Hợp nhất tên công cụ khi có trùng lặp

Hai máy chủ có thể cùng cung cấp `search`. Chọn một chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* và công bố rõ:

1. **Thêm tiền tố khi trùng.** Giữ tên chuẩn cho công cụ đầu tiên, công bố mục trùng tiếp theo dưới dạng `<server>/<tool>`.
2. **Từ chối khi trùng.** Bỏ mục trùng và đưa ra lỗi cấu hình dễ hiểu.
3. **Ghi đè âm thầm.** Tránh cách này vì sẽ che mất máy chủ nào nhận hành động mô hình đã chọn.

Lưu cả tên chuẩn và tên cục bộ. Mô hình thấy tên chuẩn, còn yêu cầu `tools/call` gửi tên cục bộ mà máy chủ sở hữu đã khai báo.

### Định tuyến lời gọi

Định tuyến chỉ cần tra cứu:

```text
canonical tool name
  -> peer name + local tool name
  -> new JSON-RPC request id
  -> modern request metadata or explicit legacy shape
  -> matching response id
```

Dừng gửi lời gọi khi kênh sở hữu không khả dụng. Kết nối hoặc khởi động lại kênh, sau đó khám phá và gọi `tools/list` lại. Với yêu cầu hiện đại bị mất giữa chừng, chỉ thử lại với ID JSON-RPC mới khi chính sách an toàn của thao tác cho phép.

### Thông báo và đăng ký

Thay đổi danh sách và tài nguyên đến qua luồng `subscriptions/listen` do máy khách mở. Máy khách gửi bộ lọc, đợi `notifications/subscriptions/acknowledged` và dùng ID yêu cầu listen trong metadata để đối chiếu sự kiện.

Khi mất kết nối, mở yêu cầu listen mới và lấy lại danh sách hoặc tài nguyên có liên quan. Phiên bản hiện đại không tiếp tục luồng từ `Last-Event-ID`.

### Yêu cầu do máy khách khởi tạo

Khi cần sampling, elicitation hoặc roots, máy chủ hiện đại trả `input_required`. Máy khách xử lý các yêu cầu đầu vào đi kèm rồi gửi lại yêu cầu ban đầu.

Trong khi xử lý đầu vào, giữ vòng đọc phản hồi của đối tác hoạt động. Giữ thông tin đối chiếu và tạo ID JSON-RPC mới cho lần thử lại.

```mermaid
flowchart TD
    N0["server/discover"]
    N1["Peer A"]
    N2["Danh sách A"]
    N3["Peer B"]
    N4["Danh sách B"]
    N5["Danh mục chuẩn hóa"]
    N6["Ánh xạ tool về peer"]
    N0 --> N1
    N1 --> N2
    N0 --> N3
    N3 --> N4
    N2 --> N5
    N4 --> N5
    N5 --> N6
```

[Hình PNG · Khám phá, hợp nhất và định tuyến](/api/media/ai-engineering/sections/tools-and-protocols/assets/08-03.png)

## Sử dụng

`code/main.py` dùng các hàm chạy cùng tiến trình để thể hiện rõ quyết định giao thức. Demo kết nối hai đối tác hiện đại và một đối tác cũ được cho phép rõ ràng, rồi hợp nhất danh mục và định tuyến lời gọi. Hàm truyền tải nhận ngân sách thời gian để thăm dò tương thích có điểm dừng.

```bash
cd code
python3 main.py
python3 -m unittest discover tests -v
```

Kiểm thử xác nhận các ranh giới sau:

- Yêu cầu hiện đại gửi lại metadata.
- `-32022` kích hoạt lần khám phá hiện đại mới, không khởi tạo phiên cũ.
- Lỗi hiện đại nhận diện được không hạ cấp, kể cả đối tác đã được cho phép.
- Hết giờ, đóng kết nối, phản hồi rỗng và lỗi không nhận diện được không kích hoạt `initialize` ngoài danh sách cho phép.
- Đối tác được phép chỉ chuyển sang chế độ cũ sau phản hồi `initialize` hợp lệ, thuộc phiên bản hỗ trợ.
- Kết quả cũ sai cấu trúc hoặc không hỗ trợ khiến đối tác không khả dụng.
- Quyết định thế hệ được lưu suốt vòng đời kênh truyền tải.

## Đóng gói để dùng lại

`outputs/skill-mcp-client-harness.md` tạo khung gắn metadata, thương lượng thế hệ qua stdio, hợp nhất tên ổn định, định tuyến và từ chối khi chưa đủ bằng chứng tương thích.

## Bài tập

1. Cho máy chủ giả trả `-32022` và không có phiên bản chung. Xác nhận máy khách báo thất bại và không gửi `initialize`.
2. Cho phép một máy chủ cũ giả lập. Để thăm dò `initialize` hết giờ và chứng minh đối tác vẫn ở trạng thái `unknown`, không khả dụng.
3. Tạo danh sách công cụ `cacheScope: "private"` ở hai ngữ cảnh phân quyền. Xác nhận máy khách không dùng kết quả đệm của bên này cho bên kia.
4. Thay chính sách trùng tên thành từ chối. Khi khởi động thất bại, thông báo lỗi phải nêu rõ tên cả hai đối tác.
5. Thêm mô phỏng `subscriptions/listen` hữu hạn. Khi mất luồng, đăng ký lại với ID mới và lấy lại danh sách công cụ.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| Đối tác | Bản ghi phía máy khách cho một kênh truyền tải máy chủ cùng dữ liệu đã khám phá |
| Thế hệ giao thức | Metadata gửi theo từng yêu cầu ở bản hiện đại, hoặc quy trình khởi tạo ở bản cũ |
| Thăm dò khám phá | `server/discover` đầu tiên dùng để xác định thế hệ qua stdio |
| Lỗi hiện đại nhận diện được | Lỗi xác nhận ngữ nghĩa hiện đại và chặn hạ cấp |
| Danh sách cho phép tương thích | Cấu hình của người vận hành cho phép một lượt thăm dò có giới hạn với đối tác cố định |
| Bằng chứng xác nhận phiên bản cũ | Phản hồi `initialize` hợp lệ, ID khớp, phiên bản cũ được hỗ trợ rõ ràng |
| Không gian tên hợp nhất | Các tên công cụ chuẩn trên mọi đối tác hoạt động |
| Chính sách trùng tên | Thêm tiền tố hoặc từ chối tên công cụ trùng |
| Bộ nhớ đệm thế hệ | Hành vi hiện đại hoặc cũ đã chọn cho một đối tác truyền tải |
| Khôi phục truyền tải | Khởi động hoặc kết nối lại, khám phá, lấy lại danh sách và thử lại an toàn với ID mới |

## Đọc thêm

- [MCP Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/)
- [MCP Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP stdio Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [MCP Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/building-an-mcp-server) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-transports)
