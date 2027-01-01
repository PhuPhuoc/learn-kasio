---
schema: 1
id: mcp-resources-and-prompts
legacyId: phase-13-tools-and-protocols/10-mcp-resources-and-prompts
title: Tài nguyên và prompt MCP cho máy chủ phi trạng thái
order: 10
numLabel: "10"
durationMin: 60
type: Thực hành xây dựng
language: Python
prereq: Bài 07 và 09, Phase 13
summary: Công cụ thực hiện thao tác. Tài nguyên cung cấp nội dung có địa chỉ.
  Prompt đóng gói mẫu thông điệp do người dùng chọn. Thiết kế máy chủ giữ các
  hợp đồng này riêng và nhất quán.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/10-mcp-resources-and-prompts/docs/en.md
---

## Mục tiêu học tập

- Chọn công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, tài nguyên hay prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* theo ý định của bên sử dụng.
- Công bố năng lực tài nguyên và prompt bằng `server/discover` bắt buộc.
- Trả kết quả `resources/list` và `prompts/list` theo thứ tự xác định.
- Dùng `ttlMs` và `cacheScope` mà không làm lộ dữ liệu người dùng.
- Trả lỗi JSON-RPC `-32602` nếu URI tài nguyên không hợp lệ hoặc không tồn tại.
- Mở luồng phản hồi POST của `subscriptions/listen` và đối chiếu sự kiện theo ID đăng ký.
- Coi nội dung tài nguyên và mẫu prompt là đầu ra chưa được tin cậy.

## Bắt đầu từ người sử dụng

Bắt đầu từ code dễ dẫn tới chọn sai đối tượng MCP: dùng công cụ cho truy vấn vì quen với hàm, dùng tài nguyên cho workflow vì lưu trong tệp, hoặc biến prompt thành chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ẩn vì host có thể chèn vào ngữ cảnh. Hãy xác định ai quyết định và họ cần kết quả gì.

| Đối tượng | Ý định chính | Bên lựa chọn | Kết quả điển hình |
|---|---|---|---|
| Công cụ | Thực hiện thao tác | Mô hình hoặc ứng dụng | Kết quả hành động có cấu trúc |
| Tài nguyên | Đọc nội dung ở một URI | Host, ứng dụng hoặc người dùng | Văn bản hoặc dữ liệu nhị phân |
| Prompt | Bắt đầu quy trình thông điệp dùng lại được | Người dùng qua UI của host | Một hoặc nhiều thông điệp prompt |

Ghi chú `notes://note-1` là tài nguyên vì có địa chỉ. `delete_note` là công cụ vì sửa trạng thái. `review_note` là prompt vì người dùng chọn workflow đánh giá soạn sẵn. Mỗi bề mặt đưa thêm vào cần khám phá, phân quyền, lưu đệm, xử lý lỗi, kiểm thử và tài liệu.

## Bao gói phi trạng thái 2026-07-28

Phiên bản `2026-07-28` bỏ bắt tay khởi tạo và phiên giao thức. Mỗi yêu cầu mang phiên bản giao thức và năng lực máy khách trong các khóa `_meta` dành riêng.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "resources/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      },
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

Máy chủ phải triển khai `server/discover`. Kết quả quảng bá phiên bản, năng lực tài nguyên và prompt, danh tính triển khai và chỉ dẫn lưu đệm. Máy khách có thể gọi trực tiếp phương thức khác. Khám phá cung cấp một ảnh chụp danh mục ổn định trước khi dựng UI.

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "resources": {"listChanged": true, "subscribe": true},
    "prompts": {"listChanged": true}
  },
  "ttlMs": 3600000,
  "cacheScope": "public"
}
```

Kết quả thông thường khai `"resultType": "complete"`. Phản hồi ghi `io.modelcontextprotocol/serverInfo` vào `_meta` để chẩn đoán. Xác thực danh tính dùng cơ chế riêng. Phiên bản không hỗ trợ trả `-32022` kèm phiên bản được yêu cầu và các phiên bản máy chủ hỗ trợ.

Danh sách phụ thuộc dữ liệu yêu cầu, không phụ thuộc lượt gọi trước. Khác biệt thông tin xác thực có thể làm thay đổi tập mục hiển thị.

## Tài nguyên có hợp đồng URI ổn định

Thiết kế URI trước trình xử lý. URI nên đủ ổn định để đánh dấu hoặc gửi ở yêu cầu sau, có namespace theo miền máy chủ, độc lập với PID và kết nối, được xác thực trước khi truy cập kho và được phân quyền mỗi lần đọc.

`notes://note-1` rõ namespace hơn `note-1`. Máy chủ tệp dùng `file://` vẫn phải kiểm tra biên thư mục sau khi phân giải liên kết tượng trưng và thành phần đường dẫn tương đối.

`resources/list` trả các tài nguyên người gọi được thấy. Sắp xếp theo khóa ổn định như URI để giảm cache miss do thay đổi thứ tự, tránh ảnh chụp nhiễu và giữ giao diện ổn định khi tải lại.

```json
{
  "resultType": "complete",
  "resources": [
    {
      "uri": "notes://note-1",
      "name": "Architecture decision",
      "description": "Why the service uses a stateless boundary",
      "mimeType": "text/markdown"
    }
  ],
  "ttlMs": 300000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "notes-server",
      "version": "2.0.0"
    }
  }
}
```

`resources/read` trả một hoặc nhiều mục nội dung. Theo đặc tả Resources, URI sai hay không tồn tại trả JSON-RPC `-32602`.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "error": {
    "code": -32602,
    "message": "Unknown or invalid resource URI",
    "data": {
      "uri": "notes://missing"
    }
  }
}
```

Phản hồi đó phân biệt tài nguyên vắng mặt và tài liệu rỗng hợp lệ, đồng thời tránh máy khách tự chuyển sang tra cứu rộng hơn.

### Mẫu tài nguyên

Mẫu mô tả họ URI có tham số khi không thể liệt kê hết hoặc chi phí liệt kê quá cao. `notes://projects/{project}/decisions/{decision}` cho biết cách tạo địa chỉ hợp lệ mà không phải gửi tất cả quyết định.

Phân tích biến, kiểm tra quyền, áp giới hạn ký tự và độ dài, rồi tạo truy vấn bằng đối số có kiểu. Không nối đuôi URI bất kỳ vào đường dẫn hệ thống tệp hoặc câu lệnh cơ sở dữ liệu.

### Coi nội dung là dữ liệu

Văn bản tài nguyên có thể mang prompt injection, bí mật, lệnh gây hiểu nhầm hoặc markup lỗi. Host giữ nguồn gốc và xử lý như dữ liệu. Máy chủ giới hạn kích thước, trả đúng MIME type, che trường người gọi không được xem và bỏ bản ghi ngoài phạm vi.

## Prompt là mẫu do người dùng chọn

Host có thể biểu diễn prompt bằng lệnh gạch chéo, mục menu hay nút workflow. `prompts/list` cho thứ tự xác định với cùng dữ liệu phân quyền. Mỗi prompt có tên ổn định, mô tả và khai báo tham số để host thu thập trước `prompts/get`.

```json
{
  "resultType": "complete",
  "prompts": [
    {
      "name": "review_note",
      "title": "Review a note",
      "description": "Review one note for a named concern",
      "arguments": [
        {
          "name": "uri",
          "description": "The note resource URI",
          "required": true
        }
      ]
    }
  ],
  "ttlMs": 600000,
  "cacheScope": "public"
}
```

`prompts/get` biến đối số thành thông điệp. Host quyết định cách đưa thông điệp vào ngữ cảnh và giữ chính sách hệ thống đáng tin cậy ở ưu tiên cao hơn. Xác thực đối số ở biên máy chủ, và áp cùng phép kiểm tra quyền cho URI bên trong prompt như cho lần đọc tài nguyên trực tiếp.

## Chỉ dẫn lưu đệm ảnh hưởng tính đúng đắn

`ttlMs` là thời gian tái sử dụng. `cacheScope` quy định ranh giới chia sẻ.

| Phạm vi | Ý nghĩa | Trường hợp điển hình |
|---|---|---|
| `public` | Có thể dùng qua nhiều người dùng khi quyền cho phép | Danh mục prompt công khai |
| `private` | Ràng buộc với người dùng hoặc ngữ cảnh thông tin xác thực | Nội dung ghi chú cá nhân |

Chọn TTL theo tần suất thay đổi và tác hại của dữ liệu cũ. Danh mục công khai có thể dùng năm phút, lượt đọc ghi chú riêng có thể dùng một phút.

MCP chỉ định nghĩa `public` và `private`. Với bí mật hoặc dữ liệu thay đổi nhanh, dùng `cacheScope: "private"` với `ttlMs: 0`, kết hợp chính sách `no-store` tại host nếu cần. `no-store` thuộc chính sách host.

Khóa đệm chứa mọi chiều chi phối ai nhìn thấy dữ liệu, như tenant, người dùng, phạm vi, locale và con trỏ phân trang. Nếu bộ đệm chia sẻ không biểu đạt an toàn mọi chiều, dùng `private`, TTL bằng 0 và `no-store` phía host. Vẫn phải kiểm tra quyền.

## Máy khách mở luồng đăng ký

`subscriptions/listen` thay cho RPC `resources/subscribe` và đầu cuối sự kiện GET cũ. Máy khách gửi yêu cầu JSON-RPC thông thường. Với Streamable HTTP, đó là POST để mở phản hồi SSE lâu dài. `notifications` là danh sách cho phép các loại sự kiện.

```json
{
  "jsonrpc": "2.0",
  "id": 17,
  "method": "subscriptions/listen",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      }
    },
    "notifications": {
      "resourcesListChanged": true,
      "promptsListChanged": true,
      "resourceSubscriptions": [
        "notes://note-1"
      ]
    }
  }
}
```

ID yêu cầu cũng là ID đăng ký. Trước sự kiện đầu tiên, máy chủ gửi `notifications/subscriptions/acknowledged`. Bộ lọc ở đó chỉ chứa tập con được chấp nhận.

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": 17
    },
    "notifications": {
      "resourcesListChanged": true,
      "resourceSubscriptions": [
        "notes://note-1"
      ]
    }
  }
}
```

Mọi sự kiện sau dùng cùng metadata.

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/resources/updated",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": 17
    },
    "uri": "notes://note-1"
  }
}
```

Thông báo cho biết có thay đổi. Máy khách gọi lại `resources/read` với quyền hiện tại để lấy tài liệu. Qua stdio, nhiều đăng ký có thể dùng chung kênh. ID đăng ký giúp tách luồng. Qua HTTP, đóng luồng sẽ hủy đăng ký. Khi kết thúc bình thường, máy chủ trả `resultType: "complete"` với ID yêu cầu gốc.

Yêu cầu đọc sau vẫn tự chứa thông tin và có thể đến bất kỳ bản sao máy chủ đang hoạt động.

```mermaid
flowchart TD
    N0["Thực hiện hành động"]
    N1["Công cụ"]
    N2["tools/call"]
    N3["Đọc nội dung theo URI"]
    N4["Tài nguyên"]
    N5["resources/read"]
    N6["Chọn mẫu thông điệp"]
    N7["Prompt"]
    N8["prompts/get"]
    N9["subscriptions/listen"]
    N0 --> N1
    N1 --> N2
    N3 --> N4
    N4 --> N5
    N6 --> N7
    N7 --> N8
    N4 --> N9
```

[Hình PNG · Chọn đối tượng theo ý định và bên lựa chọn](/api/media/ai-engineering/sections/tools-and-protocols/assets/10-08.png)

## Lab tương tác

Dùng hình để phân loại năm năng lực của hệ thống theo dõi dự án: đọc chi tiết issue, tạo issue, mẫu đánh giá sprint, chính sách dự án và đóng issue. Chọn danh sách nào lưu đệm công khai, lượt đọc nào phải riêng tư và tài nguyên nào cần thông báo cập nhật.

Với mỗi mục, nêu ai chọn. Hành động của mô hình dùng công cụ. Host đọc nội dung tại URI dùng tài nguyên. Người dùng bắt đầu quy trình thông điệp soạn sẵn dùng prompt.

## Lab thực hành

Chạy bộ mô phỏng từ gốc repo:

```bash
cd phases/13-tools-and-protocols/10-mcp-resources-and-prompts/code
python3 main.py
python3 -m unittest discover tests -v
```

Đọc bản ghi theo thứ tự:

1. Kiểm tra `server/discover` công bố phiên bản hiện tại và hai năng lực.
2. Kiểm tra hai kết quả danh sách đã sắp xếp, có `resultType: "complete"`.
3. Kiểm tra kết quả list và read mang chỉ dẫn lưu đệm có chủ đích.
4. Đổi URI đọc sang `notes://missing` và quan sát `-32602`.
5. Xác nhận thông điệp xác nhận đăng ký đến trước sự kiện tài nguyên.
6. Kiểm tra sự kiện và kết quả đóng bình thường đều mang ID đăng ký `5`.

Mô phỏng Python biểu diễn các thông điệp SDK phải đưa lên luồng phản hồi tương ứng. Hệ thống thực tế nên dùng SDK chính thức để định khung và truyền tải qua HTTP.

## Tệp bàn giao

`outputs/skill-primitive-splitter.md` dùng lại được cho đánh giá thiết kế khi chọn đối tượng MCP. Nó kiểm tra khám phá ổn định, phạm vi lưu đệm, xử lý URI lỗi và bộ lọc đăng ký hiện đại. Repo cũng có `assets/primitive-split.svg`, hình tĩnh về các đối tượng và ranh giới đăng ký.

## Xác minh

```bash
cd phases/13-tools-and-protocols/10-mcp-resources-and-prompts/code
python3 main.py
python3 -m unittest discover tests -v
```

Chương trình chính in bản ghi JSON. Lệnh kiểm thử báo ít nhất 12 kiểm thử đạt.

## Liên hệ capstone

Dùng hợp đồng này khi máy chủ capstone vừa mở nội dung có địa chỉ, vừa cung cấp hành động. Lưu bằng chứng cho một danh mục ổn định, một lượt đọc có phân quyền, một kết xuất prompt, một URI lỗi và một bản ghi đăng ký. Chứng minh danh sách độc lập với lịch sử kết nối và thông báo không cấp quyền đọc tài nguyên.

## Bài tập

1. Thêm mẫu `notes://projects/{project}/notes/{id}` rồi xác thực cả hai biến.
2. Thêm phân trang cho `resources/list` và giữ thứ tự xác định.
3. Chuyển một tài nguyên sang `cacheScope: "private"` với `ttlMs: 0`, đặt `no-store` tại host và giải thích mối đe dọa cần hai biện pháp.
4. Thêm đăng ký thay đổi danh sách prompt. Chứng minh máy chủ không gửi sự kiện nếu thiếu `promptsListChanged` trong bộ lọc.
5. Tạo hai đăng ký đồng thời và chứng minh mỗi sự kiện có đúng ID yêu cầu.
6. Thêm chủ thể phân quyền cho trình đọc và chứng minh mục đệm không bị dùng qua nhiều chủ thể.

## Thuật ngữ chính

- **Tài nguyên:** Nội dung máy chủ MCP cung cấp tại URI.
- **Prompt:** Mẫu thông điệp do người dùng chọn.
- **Danh sách theo thứ tự xác định:** Cùng dữ liệu yêu cầu cho cùng tập mục và thứ tự.
- **`ttlMs`:** Thời hạn dữ liệu đệm còn mới, tính bằng mili giây.
- **`cacheScope`:** Ranh giới chia sẻ dữ liệu đệm.
- **`subscriptions/listen`:** Yêu cầu kéo dài có luồng phản hồi chỉ chuyển thông báo nằm trong bộ lọc.
- **ID đăng ký:** ID yêu cầu listen gốc, lặp trong metadata thông báo.
- **Tham số không hợp lệ:** JSON-RPC `-32602`, áp dụng khi URI sai hoặc không tồn tại.
- **Phiên bản không hỗ trợ:** JSON-RPC `-32022` với `supported` và `requested`.
- **`server/discover`:** Phương thức bắt buộc trả phiên bản, năng lực, danh tính và có thể kèm chỉ dẫn lưu đệm.

## Đọc thêm

- [MCP 2026-07-28 Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP 2026-07-28 Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [MCP 2026-07-28 Subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [MCP 2026-07-28 Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-transports) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-sampling)
