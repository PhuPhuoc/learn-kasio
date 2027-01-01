---
schema: 1
id: mcp-roots-and-elicitation
legacyId: phase-13-tools-and-protocols/12-mcp-roots-and-elicitation
title: Phạm vi tường minh và elicitation phi trạng thái
order: 12
numLabel: "12"
durationMin: 60
type: Thực hành xây dựng
language: Python
prereq: Bài 07 và 11, Phase 13
summary: MCP 2026-07-28 đánh dấu Roots là tính năng không còn khuyến nghị. Dùng
  đối số công cụ hoặc URI để thể hiện phạm vi, phân quyền ở máy chủ và dùng MRTR
  khi công cụ cần người dùng quyết định. Người dùng thấy quyết định, mô hình
  thấy mã tham chiếu và mọi bản sao máy chủ đều xử lý được lần thử lại.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/docs/en.md
---

## Mục tiêu học tập

- Thay Roots bằng tham số workspace, URI tài nguyên hoặc cấu hình máy chủ tường minh.
- Tách gợi ý phạm vi, phân quyền, kiểm tra biên đường dẫn và sandbox hệ điều hành.
- Chuyển `elicitation/create` dạng form trong phản hồi MRTR `input_required`.
- Khai năng lực elicitation ở từng yêu cầu và từ chối chế độ không hỗ trợ.
- Kiểm tra riêng các kết quả `accept`, `decline` và `cancel`.
- Ràng buộc xác nhận phá hủy với chủ thể xác thực, đối số gốc, tập ứng viên và thời hạn.

## Hai vấn đề dễ nhầm

Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* ghi chú nhận yêu cầu “Xóa báo cáo TPS cũ”. Máy chủ cần biết workspace nào người dùng được phép tác động và họ muốn chọn ghi chú nào trong ba lựa chọn khớp. Luồng thứ nhất kiểm tra phạm vi và quyền. Luồng thứ hai hỏi người dùng để giải quyết mơ hồ. Thư mục do máy khách đưa lên chưa chứng minh quyền xóa nội dung.

## Di chuyển khỏi Roots

MCP đời trước cho khai Roots và thông báo khi danh sách thay đổi. Roots chỉ cung cấp thông tin cho máy chủ, không thực thi quyền của người gọi, không giới hạn tiến trình đọc và không tạo sandbox hệ điều hành.

MCP 2026-07-28 đánh dấu `roots/list` và `notifications/roots/list_changed` là các phương thức cũ. Dùng `workspaceUri` hoặc `directory` nếu phạm vi thay đổi theo lượt gọi. Dùng URI tài nguyên khi đích đã là tài nguyên, hoặc cấu hình máy chủ khi một triển khai chỉ quản lý một workspace. Nếu code phải bị chặn kỹ thuật khi vượt biên, dùng sandbox tiến trình hoặc hệ thống tệp bị giới hạn.

Trong lúc chuyển đổi, tích hợp hiện có vẫn có thể nhúng `roots/list` vào `inputRequests` của MRTR. Trình xử lý mới ưu tiên phạm vi tường minh. Mô hình thấy và lặp lại được mã tham chiếu, thuận tiện kiểm tra, tái hiện, kiểm toán và định tuyến.

### Ba lớp bảo vệ

1. **Phân quyền:** Chủ thể đã xác thực có được phép dùng workspace?
2. **Ranh giới:** URI đích sau chuẩn hóa có nằm trong workspace được phép?
3. **Sandbox:** Hệ điều hành có chặn được khi tiến trình máy chủ bị xâm phạm?

Máy chủ mẫu lưu danh sách URI workspace được phép, chuẩn hóa đường dẫn mã hóa phần trăm, so theo thành phần đường dẫn và kiểm tra lại ngay trước lúc xóa. So sánh tiền tố chuỗi đơn thuần có thể sai:

```text
allowed:   file:///work/notes
attacker:  file:///work/notes-evil/secret.md
traversal: file:///work/notes/%2e%2e/private.md
```

Cả hai đường dẫn ví dụ đều có phần đầu gây nhầm lẫn. Chuẩn hóa rồi so từng thành phần. Máy chủ tệp thực tế cần xử lý race liên kết tượng trưng và ngữ nghĩa đường dẫn theo hệ điều hành.

## Cách chuyển elicitation

Elicitation thu đầu vào người dùng trong `tools/call`, `prompts/get` hoặc `resources/read`. Phương thức vẫn là `elicitation/create`. Với 2026-07-28, máy chủ trả `InputRequiredResult`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "delete_choice": {
        "method": "elicitation/create",
        "params": {
          "mode": "form",
          "message": "Choose one matching note and confirm deletion.",
          "requestedSchema": {
            "type": "object",
            "properties": {
              "note_id": {
                "type": "string",
                "enum": ["note-3", "note-7", "note-14"]
              },
              "confirm": {"type": "boolean"}
            },
            "required": ["note_id", "confirm"]
          }
        }
      }
    },
    "requestState": "integrity-protected-delete-state"
  }
}
```

Host hiển thị form. Người dùng có thể chấp nhận, từ chối rõ ràng hoặc đóng. Máy khách gửi lại `tools/call` gốc với ID mới:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "notes_delete",
    "arguments": {
      "workspaceUri": "file:///Users/alice/Documents/Notes",
      "title": "TPS report"
    },
    "inputResponses": {
      "delete_choice": {
        "action": "accept",
        "content": {"note_id": "note-14", "confirm": true}
      }
    },
    "requestState": "integrity-protected-delete-state",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {"form": {}}
      }
    }
  }
}
```

Máy chủ xác thực trạng thái gửi lại, kiểm tra phản hồi theo schema, xác nhận ghi chú thuộc tập ứng viên đã ký, kiểm tra lại quyền trên workspace và ranh giới trước khi xóa. Hai lần gọi độc lập ở tầng giao thức.

## Thương lượng năng lực theo yêu cầu

Máy khách hỗ trợ form khai:

```json
{
  "io.modelcontextprotocol/clientCapabilities": {
    "elicitation": {"form": {}}
  }
}
```

`"elicitation": {}` tương đương chỉ form để tương thích. `"elicitation": {"form": {}}` hỗ trợ form tường minh. `"elicitation": {"url": {}}` chỉ cho URL. Máy chủ chỉ nhúng chế độ nằm trong năng lực của yêu cầu hiện tại.

Mỗi yêu cầu mang `io.modelcontextprotocol/protocolVersion`. Thiếu hoặc sai kiểu chuỗi trả `-32602`. Phiên bản chuỗi không hỗ trợ trả `-32022` với đúng `supported` và `requested`. Thiếu form hoặc chỉ có URL trả `-32021` với `data.requiredCapabilities` bằng `{"elicitation":{"form":{}}}`.

Thông báo thiếu JSON-RPC `id` không nhận phản hồi JSON-RPC. Streamable HTTP trả `202 Accepted` với thân rỗng khi chấp nhận. `clientInfo` tự khai hữu ích cho chẩn đoán, còn quyết định quyền dựa trên danh tính đã xác thực.

`server/discover` công bố `supportedVersions`, năng lực, `ttlMs`, `cacheScope`, `resultType: "complete"`. Bản hiện đại này không công bố Roots. Do công bố công cụ, máy chủ phải có `tools/list`, trả mô tả `notes_delete` ổn định, `inputSchema` kiểu object, danh tính và chỉ dẫn đệm công khai.

## Chế độ form

Dùng JSON Schema hạn chế cho hộp thoại. Gốc là object, thuộc tính là kiểu nguyên thủy phẳng hoặc mảng enum được hỗ trợ. Dùng để chọn ứng viên, xác nhận thao tác phá hủy, thu sở thích không nhạy cảm hoặc vài giá trị do người dùng quyết định. Đưa mật khẩu, khóa API, token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và thông tin thanh toán qua kênh riêng để tránh lộ ở client, log hoặc ngữ cảnh mô hình. Máy chủ xác thực nội dung gửi lại, kể cả khi giao diện đã kiểm tra.

## Chế độ URL

Chế độ URL gửi địa chỉ web an toàn cho tương tác ngoài băng:

```json
{
  "method": "elicitation/create",
  "params": {
    "mode": "url",
    "message": "Connect the report service to continue.",
    "url": "https://mcp.example.com/connect/report-service"
  }
}
```

Dùng khi thông tin nhạy cảm đi thẳng tới luồng web do máy chủ kiểm soát, chẳng hạn cấp quyền bên thứ ba. Máy khách hiện đầy đủ đích, xin đồng ý trước khi mở và tránh tải trước. `accept` chỉ thể hiện người dùng đồng ý mở URL. Khi thử lại, máy chủ kiểm tra trạng thái của luồng ngoài rồi hoàn tất hoặc trả thêm `input_required`. Máy chủ gắn người dùng trình duyệt với chủ thể đã xác thực ban đầu. Phân quyền giữa máy khách và máy chủ MCP dùng cơ chế riêng.

## Các nhánh phản hồi

| Hành động | Ý nghĩa | Xử lý an toàn |
|---|---|---|
| `accept` | Người dùng gửi tương tác | Xác thực nội dung rồi tiếp tục |
| `decline` | Người dùng từ chối rõ ràng | Hoàn tất với kết quả từ chối thông thường |
| `cancel` | Người dùng đóng hoặc chưa hoàn tất | Dừng an toàn, cho phép thử sau |

Nội dung thiếu không thể hiện đồng ý. Tôn trọng từ chối và dừng hỏi lại.

## Bảo vệ trạng thái MRTR cho thao tác phá hủy

Máy khách kiểm soát dữ liệu gửi lại, do đó danh sách ứng viên cần được bảo vệ tính toàn vẹn. Payload đã ký chứa chủ thể xác thực, phương thức ban đầu, digest của `workspaceUri` và `title`, các ID ghi chú đã hiển thị, giai đoạn thao tác và thời hạn ngắn.

Trước khi sửa dữ liệu, kiểm tra bản ghi hiện tại để phát hiện ghi chú đã bị xóa hoặc chuyển ra ngoài workspace sau khi hiển thị form. Với thao tác tài chính hoặc không thể đảo ngược, HMAC vẫn cho phép phát lại trạng thái còn hạn. Lưu và tiêu thụ nonce đúng một lần trong kho phát lại dùng chung. Bài học đưa vào kho có giới hạn và dọn mục hết TTL, giữ quyền chiếm nonce nguyên tử trong lúc xóa trên bộ nhớ. Cơ sở dữ liệu thực tế nên thực hiện cả giữ nonce và sửa dữ liệu trong một giao dịch hoặc một phép ghi có điều kiện tương đương.

Xác thực phản hồi trước khi giữ nonce. Dữ liệu sai và `cancel` không sửa dữ liệu, có thể thử lại tới khi hết hạn. `decline` là kết quả cuối nên tiêu thụ nonce mà không xóa.

```mermaid
flowchart TD
    N0["Chủ thể + workspace URI"]
    N1["Kiểm quyền"]
    N2["Kiểm biên đường dẫn"]
    N3["Sandbox hệ điều hành"]
    N4["Ứng viên hợp lệ"]
    N5["Form xác nhận"]
    N6["Kiểm lại trước khi xóa"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
```

[Hình PNG · Ba lớp bảo vệ thao tác xóa](/api/media/ai-engineering/sections/tools-and-protocols/assets/12-05.png)

## Xây dựng

`code/main.py` minh họa `notes_delete` hiện đại. `tools/list` trả mô tả ổn định có thể lưu đệm và schema bắt buộc workspace, tiêu đề. Phạm vi là `workspaceUri`, cấu hình cấp quyền cho chủ thể mẫu. Chuẩn hóa URI chặn lỗi tiền tố và traversal mã hóa. Lần xóa nào cũng yêu cầu form trong `resultType: "input_required"`. `requestState` đã ký ràng buộc đúng tập ứng viên và đối số gốc. Kho phát lại dùng chung chặn xác nhận đã chấp nhận hay từ chối nếu dùng lần nữa trên bản sao khác. Lần gửi lại có ID mới và trả `resultType: "complete"`. Kho trong bộ nhớ giúp quan sát giao thức, các ràng buộc bảo mật vẫn áp dụng khi thay bằng cơ sở dữ liệu.

## Sử dụng

Từ gốc repo:

```bash
cd phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code
python3 main.py
python3 -m unittest discover tests -v
```

Điểm kiểm tra: khám phá chỉ công bố công cụ, danh mục trả `notes_delete` có kiểu kết quả, danh tính và chỉ dẫn đệm. ID `1` trả form tại `inputRequests.delete_choice`. ID `2` gửi lại trạng thái đã ký và xóa. Đường dẫn đánh lừa tiền tố và traversal mã hóa đều trượt kiểm tra. Đổi tiêu đề không dùng lại được xác nhận. Từ chối giữ ghi chú. Hai máy chủ dùng chung kho chỉ thực thi xác nhận một lần. Khai năng lực rỗng hoặc form tường minh hoạt động, chỉ URL trả đúng lỗi `-32021` yêu cầu form. Lỗi phiên bản có đúng cấu trúc `-32022`. Thông báo thiếu ID không có phản hồi JSON-RPC.

## Đóng gói để dùng lại

`outputs/skill-elicitation-form-designer.md` thiết kế phạm vi, phân quyền, form MRTR, nhánh phản hồi và ràng buộc trạng thái. Skill giữ Roots ngoài ranh giới sandbox và chỉ dùng form cho dữ liệu không nhạy cảm.

## Bài tập

1. Thay kho phát lại trong bộ nhớ bằng SQLite. Dùng một giao dịch để giữ nonce rồi xóa ghi chú. Chứng minh hai tiến trình không thể cùng commit.
2. Thêm thương lượng năng lực `url` và luồng thiết lập ngoài băng. Không đưa thông tin xác thực bên thứ ba vào `inputResponses`.
3. Thay bản đồ ghi chú bằng cơ sở dữ liệu SQLite tạm. Kiểm tra lại quyền và biên trong giao dịch sửa dữ liệu.
4. Thêm chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* symlink cho hệ thống tệp thật. Giải thích vì sao kiểm tra từ vựng trên URI không chặn được truy cập qua symlink.
5. Thiết kế adapter 2025-11-25 chuyển đầu ra MRTR thành elicitation do máy chủ khởi tạo kiểu cũ. Cô lập khỏi trình xử lý hiện tại.

## Thuật ngữ chính

| Thuật ngữ | Nghĩa trong 2026-07-28 |
|---|---|
| Roots | Gợi ý workspace kiểu cũ |
| Phạm vi tường minh | Workspace, thư mục hoặc tham chiếu tài nguyên nằm trong đối số |
| Kiểm tra ranh giới | Kiểm tra đích chuẩn hóa theo thành phần đường dẫn |
| Elicitation | Tính năng máy khách thu đầu vào người dùng khi đang xử lý thao tác MCP |
| Chế độ form | Đầu vào có cấu trúc trong băng với schema phẳng hạn chế |
| Chế độ URL | Luồng ngoài băng cho tương tác nhạy cảm hoặc bên ngoài |
| MRTR | Phản hồi cần đầu vào rồi gửi yêu cầu mới phi trạng thái |
| `requestState` | Trạng thái opaque gửi nguyên văn và được máy chủ kiểm tra tính toàn vẹn |
| Decline | Người dùng từ chối rõ ràng |
| Cancel | Đóng hoặc bỏ dở tương tác trước khi đồng ý |

## Tương thích phiên bản cũ

Đối tác cố định ở 2025-11-25 có thể còn `roots/list`, `notifications/roots/list_changed` và `elicitation/create` được máy chủ gửi trực tiếp. Gắn nhãn adapter cũ. Luôn kiểm tra quyền máy chủ bất kể danh sách Roots và tách giả định về phiên khỏi trình xử lý hiện đại.

## Đọc thêm

- [MCP 2026-07-28 Elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)
- [MCP 2026-07-28 Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP 2026-07-28 Roots deprecation](https://modelcontextprotocol.io/specification/2026-07-28/client/roots)
- [MCP 2026-07-28 server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-sampling) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-async-tasks)
