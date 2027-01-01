---
schema: 1
id: mcp-security-tool-poisoning
legacyId: phase-13-tools-and-protocols/15-mcp-security-tool-poisoning
title: An toàn MCP với metadata bị đầu độc, định tuyến và trạng thái MRTR
order: 15
numLabel: "15"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Bài 07 và 08, Phase 13
summary: Với giao thức phi trạng thái, từng yêu cầu cung cấp bằng chứng để máy
  chủ và gateway xác thực cuộc gọi độc lập.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/docs/en.md
---

## Mục tiêu học tập

- Coi mô tả, chú thích công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và thông tin hai phía là dữ liệu chưa tin cậy.
- Phát hiện metadata bị đầu độc, mô tả thay đổi và tên trùng qua máy chủ.
- Xác thực metadata 2026-07-28 và tiêu đề định tuyến Streamable HTTP.
- Bảo vệ `requestState` MRTR khỏi sửa đổi và gắn xác nhận với chính xác đối số.
- Áp quyền và giới hạn tần suất theo chủ thể.

## Vấn đề

Mô hình đọc mô tả để chọn công cụ, bộ định tuyến đọc tên để chuyển yêu cầu, người dùng đọc nhãn để phê duyệt. Một mô tả độc hại có thể nhắm cả ba. Tài liệu MCP yêu cầu coi mô tả và chú thích là dữ liệu chưa tin cậy trừ khi máy chủ tin cậy. Mức tin cậy vẫn thay đổi theo bản cập nhật, gói bị xâm phạm, lỗi registry hoặc hợp nhất qua gateway. Lõi 2026-07-28 bỏ bắt tay và phiên truyền tải, nên khóa `Mcp-Session-Id` không còn phù hợp để gắn phê duyệt, quota hay audit.

## Khái niệm

### Bảy bề mặt cần kiểm tra

1. **Đầu độc metadata:** Mô tả chứa hướng dẫn ngoài hành vi công bố.
2. **Đổi mô tả sau phê duyệt:** Tên, mô tả, schema hay chú thích đã duyệt bị đổi.
3. **Che tên giữa máy chủ:** Hai backend trùng tên và gateway chọn âm thầm.
4. **Lệch tiêu đề và thân:** `Mcp-Method` hoặc `Mcp-Name` bất đồng với JSON-RPC.
5. **Leo quyền qua năng lực:** Máy chủ nhầm khai báo phần mở rộng với quyền thao tác.
6. **Sửa trạng thái MRTR:** Sửa `requestState`, trả lời câu hỏi khác hoặc dùng lại xác nhận với đối số khác.
7. **Nhầm danh tính chuỗi cung ứng:** Dùng tên hiển thị quen thuộc như bằng chứng về nhà xuất bản hoặc máy chủ.

Chồng nhiều biện pháp: pin digest theo dõi thay đổi, bộ quét tĩnh phát hiện tín hiệu rõ, namespace chặn một nhóm xung đột. Mỗi biện pháp có phạm vi riêng.

### Bao gói cung cấp bằng chứng về yêu cầu

Mỗi yêu cầu 2026-07-28 chứa:

```json
{
  "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {
      "elicitation": {"form": {}}
    },
    "io.modelcontextprotocol/clientInfo": {
      "name": "security-lab",
      "version": "1.0.0"
    }
  }
}
```

Xác thực phiên bản và dạng năng lực. Dùng năng lực để chọn dạng phản hồi tương thích. `clientInfo` tự khai và `io.modelcontextprotocol/serverInfo` của kết quả hữu ích cho log, chẩn đoán. Phân quyền dựa vào thông tin xác thực độc lập.

### Xác thực định tuyến trước chính sách

Với `tools/call`:

```text
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.export
```

Tiêu đề phương thức bằng phương thức trong thân. Tiêu đề tên bằng `params.name`. Loại lệch bằng `-32020` trước khi chọn backend, áp RBAC hay trừ quota. Như vậy bên phân quyền và bên định tuyến dùng cùng một phiên bản dữ liệu.

Thứ tự: kiểm tra kiểu JSON-RPC và metadata, so tiêu đề với thân, rồi kiểm tra hỗ trợ phiên bản. Lệch tiêu đề trả HTTP 400 và `-32020`. Trùng nhau nhưng phiên bản không hỗ trợ trả HTTP 400 và `-32022` với `data` chính xác `{"supported":["2026-07-28"],"requested":"<actual>"}`. Phương thức lạ trả HTTP 404 và `-32601`. Thêm `data` nếu hợp đồng cần thông tin khôi phục có cấu trúc. Thông báo thiếu ID không nhận phản hồi JSON-RPC. Thông báo HTTP được chấp nhận trả 202 thân rỗng.

### Ghim toàn bộ mô tả

Chuẩn hóa rồi băm tất cả trường được duyệt, bao gồm schema và chú thích:

```python
normalized = json.dumps(tool, sort_keys=True, separators=(",", ":"))
digest = hashlib.sha256(normalized.encode()).hexdigest()
```

Lưu digest theo tên đầy đủ như `notes.export`, kèm bằng chứng nhà xuất bản và thời gian duyệt. Khi làm mới, cách ly khóa lạ đến khi rà soát. Khóa trùng nhưng digest khác cần duyệt lại. Tên không định danh trùng cần namespace xác định. Scanner báo trúng thì chặn để rà soát mô tả đầy đủ. Digest khớp xác nhận tính ổn định từ lần duyệt.

### Dùng quét tĩnh làm tín hiệu cảnh báo

Mẫu đơn giản đánh dấu thẻ vai trò, ghi đè chỉ dẫn, che giấu, truy cập bí mật và đích mạng che mờ. Có thể chạy lúc cài đặt và trong CI. Một cảnh báo hợp lệ cũng có thể chứa mẫu, trong khi văn bản độc hại có thể tránh tất cả mẫu. Dùng kết quả làm bằng chứng để rà soát.

### Đặt namespace trước khi hợp nhất

Hai máy chủ cùng có `search`. Dùng tên đầy đủ ổn định:

```text
notes.search
issues.search
```

Tên đầy đủ là tên công khai của gateway. Lưu ánh xạ backend riêng để phê duyệt, audit, pin và `Mcp-Name` đều nói tới một đối tượng.

### Năng lực mô tả tính tương thích

`clientCapabilities` cho biết tính năng giao thức máy khách hiểu. Trình tự kiểm soát quyền:

1. Xác thực thông tin truyền tải.
2. Xác thực phiên bản, tiêu đề và cấu trúc.
3. Kiểm tra khả năng tương thích.
4. Phân quyền chủ thể, công cụ, tài nguyên và đối số.
5. Thực thi hoặc yêu cầu đầu vào.

### Bảo vệ xác nhận MRTR phi trạng thái

Với công cụ gây hệ quả, xin xác nhận trong phản hồi MRTR:

```json
{
  "resultType": "input_required",
  "inputRequests": {
    "confirm": {
      "method": "elicitation/create",
      "params": {
        "mode": "form",
        "message": "Export notes to archive?",
        "requestedSchema": {
          "type": "object",
          "properties": {
            "confirm": {"type": "boolean"}
          },
          "required": ["confirm"]
        }
      }
    }
  },
  "requestState": "opaque-integrity-protected-value"
}
```

Máy khách lấy đầu vào rồi gọi lại phương thức ban đầu với ID mới:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "notes.export",
    "arguments": {"query": "private", "destination": "archive"},
    "requestState": "opaque-integrity-protected-value",
    "inputResponses": {
      "confirm": {
        "action": "accept",
        "content": {"confirm": true}
      }
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {"form": {}}
      }
    }
  }
}
```

Mỗi mục `inputRequests` nhúng một yêu cầu đầy đủ `method` và `params`. Khóa khớp mục trong `inputResponses`. Form dùng `requestedSchema` có gốc object và cần năng lực form khai ngay trên yêu cầu. `{"elicitation":{}}` hỗ trợ form ngầm, `{"elicitation":{"form":{}}}` khai tường minh. Nếu chỉ có `{"elicitation":{"url":{}}}`, trả HTTP 400, `-32021` với `data.requiredCapabilities` bằng `{"elicitation":{"form":{}}}`.

Kiểm tra `requestState` như đầu vào chưa tin cậy. Bảo vệ chữ ký hoặc mã hóa có xác thực; ràng buộc phương thức, công cụ, đối số chính xác, mục đích, hạn dùng, chủ thể và nonce dùng một lần nếu có nguy cơ phát lại. Ví dụ dùng HMAC, đối chiếu đối số và kho nonce giới hạn có dọn TTL dùng chung. Giữ nonce nguyên tử khi chấp nhận hợp lệ hoặc từ chối cuối cùng. Phản hồi sai hay `cancel` không chạy thao tác và còn thử lại được tới khi hết hạn. Triển khai nhiều gateway dùng phép ghi có điều kiện trong kho chung. Mọi bản sao đều xác thực được lần thử lại.

### Quy tắc hai trong ba cho thao tác rủi ro cao

Xét ba trục: dùng dữ liệu không tin cậy, truy cập dữ liệu nhạy cảm và tác động đáng kể ra bên ngoài. Một bước tự động tránh gom cả ba. Tách bước, giảm quyền hoặc xin đầu vào tường minh qua MRTR. Đây là nguyên tắc thiết kế.

### Thu hẹp quyền trước thực thi

1. **Thao tác có kiểu.** Cung cấp động từ hẹp như `archive_note`, giới hạn quyền so với thao tác tổng quát.
2. **Xác thực đối số.** Dùng schema đóng khi phù hợp, reject trường lạ, chuẩn hóa một lần, giới hạn kích thước, kiểm tra đích, tenant và chủ sở hữu.
3. **Quyền hiện hành.** Ràng buộc chủ thể với thao tác, tài nguyên, môi trường và đối số chuẩn hóa.
4. **Phê duyệt gắn hành động.** Ràng buộc bằng digest của động từ và đối số, kèm chủ thể, thời hạn và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* dùng một lần. Đổi bất kỳ trường nào cần quyết định mới.
5. **Từ chối là kết quả bình thường.** Hết hạn, không đủ quyền, người dùng từ chối hay đích không an toàn đều dừng trước tác động.
6. **Audit đã che dữ liệu.** Ghi người yêu cầu, bản mô tả và chính sách, đích chuẩn hóa, lý do quyết định và trạng thái đã bắt đầu thực thi. Dùng digest hoặc dữ liệu che bớt thay cho bí mật.

Trình xử lý cuối nhận lệnh nghiệp vụ đã kiểm tra. Lặp toàn chuỗi khi MRTR thử lại, cập nhật task hoặc chuyển tiếp qua gateway.

### Luồng hiện đại và tương thích

Roots, Sampling và Logging không còn được khuyên dùng cho triển khai 2026-07-28 mới. Cô lập kênh cũ theo phiên bản. Áp quota theo chủ thể, issuer, tài nguyên, công cụ và cửa sổ thời gian. Với thao tác tương tác hiện đại, kiểm tra yêu cầu và phản hồi MRTR.

### Kiểm tra truyền tải phi trạng thái

Dùng một đầu cuối POST cho MCP hiện đại, GET và DELETE trả 405. Bỏ qua header phiên cũ và phát lại trong quyết định quyền, không tạo `Mcp-Session-Id`. Trả JSON hoặc SSE theo từng POST. Chỉ dùng `subscriptions/listen` cho thông báo thay đổi đã đăng ký.

```mermaid
flowchart TD
    N0["Registry và descriptors"]
    N1["Xác minh nguồn"]
    N2["Pin toàn mô tả"]
    N3["Namespace ổn định"]
    N4["Kiểm quyền khi gọi"]
    N5["Backend"]
    N6["Cách ly khi drift"]
    N7["MRTR xác nhận"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N2 --> N6
    N4 --> N7
```

[Hình PNG · Ranh giới kiểm soát đầu độc công cụ](/api/media/ai-engineering/sections/tools-and-protocols/assets/15-06.png)

## Xây dựng

`code/main.py` mô phỏng gateway trong tiến trình. Nó chuẩn hóa và ghim cả mô tả, báo đầu độc và trùng tên, kiểm tra bao gói và tiêu đề, rồi chạy xuất dữ liệu xác nhận hai lượt với `requestState` đã ký và kho phát lại chung. Adapter đầy đủ ở bài 09 kiểm tra thêm `Content-Type: application/json` và `Accept` gồm `application/json` và `text/event-stream`.

```bash
cd phases/13-tools-and-protocols/15-mcp-security-tool-poisoning
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Mẫu đổi mô tả có chủ đích. Bộ quét và so digest cho kết quả độc lập. Tác vụ xuất minh họa `input_required` rồi thử lại phi trạng thái.

## Sử dụng

Thay `SAFE_TOOLS` bằng ảnh chụp chuẩn hóa từ các máy chủ đã duyệt của bạn, loại thông tin xác thực và bí mật. Duyệt mọi mô tả mới hoặc thay đổi trước khi cập nhật digest. Gateway kiểm tra lúc khám phá và trước chuyển yêu cầu. Mục phê duyệt đệm hết hạn hoặc bị vô hiệu khi mô tả đổi.

## Đóng gói để dùng lại

`outputs/skill-mcp-threat-model.md` dựng mô hình đe dọa cho metadata, định tuyến, năng lực, phân quyền, MRTR, cache, registry và tương thích.

## Bài tập

1. Gắn chủ thể đã xác thực và quyết định quyền hiện hành với trạng thái MRTR được bảo vệ. Từ chối lần thử lại qua chủ thể khác.
2. Thay kho nonce bộ nhớ bằng phép chèn có điều kiện, lưu bền. Chứng minh hai tiến trình không cùng giữ một nonce.
3. Gây lỗi sau khi giữ nonce nhưng trước lần xuất giả lập. Định nghĩa và kiểm thử giao dịch hoặc tính lũy đẳng để phục hồi an toàn.
4. Đổi `inputSchema`, giữ nguyên mô tả công cụ. Xác nhận ghim toàn mô tả phát hiện thay đổi.
5. Thêm chính sách từ chối cache công khai khi `tools/list` khác theo chủ thể.
6. Mô phỏng máy chủ cũ sau gateway. Đưa hành vi bắt tay và phiên vào nhánh tương thích `2025-11-25` rõ ràng.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| Đầu độc metadata | Hướng dẫn hoặc tuyên bố gây hiểu nhầm trong mô tả |
| Rug pull | Đổi mô tả đã duyệt |
| Che tên công cụ | Định tuyến mơ hồ do trùng tên chưa có namespace |
| Tiêu đề lệch thân | Bất đồng định tuyến, mã `-32020` |
| Pin digest | Mã băm của toàn bộ mô tả được duyệt |
| MRTR | Mẫu phản hồi cần đầu vào và gọi lại phi trạng thái |
| `requestState` | Giá trị opaque vòng khứ hồi phải xác thực |
| Khai năng lực | Tuyên bố khả năng tương thích giao thức |
| Hỗ trợ form ngầm | Năng lực `elicitation` là object rỗng |
| Tên công cụ đầy đủ | Tên gateway ổn định như `notes.search` |

## Đọc thêm

- [MCP security and trust guidance](https://modelcontextprotocol.io/specification/2026-07-28#security-and-trust--safety)
- [Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Deprecated features](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-apps) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-security-oauth-2-1)
