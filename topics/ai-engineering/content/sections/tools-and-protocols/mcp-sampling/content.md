---
schema: 1
id: mcp-sampling
legacyId: phase-13-tools-and-protocols/11-mcp-sampling
title: Đầu vào mô hình trong MCP với di chuyển Sampling và MRTR phi trạng thái
order: 11
numLabel: "11"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Bài 07 và 10, Phase 13
summary: MCP 2026-07-28 đánh dấu Sampling là tính năng không còn khuyến nghị cho
  thiết kế mới và bỏ kênh yêu cầu ngược từ máy chủ. Workflow cũ cần mô hình phía
  máy khách có thể nhận `input_required` rồi gửi lại yêu cầu với đầu ra mô hình.
  Vòng lặp trở nên tường minh, có giới hạn, phi trạng thái ở tầng giao thức.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/11-mcp-sampling/docs/en.md
---

## Mục tiêu học tập

- Giải thích vì sao Sampling bị đánh dấu ngừng khuyến nghị và chọn tích hợp mô hình trực tiếp cho máy chủ mới.
- Triển khai workflow tương thích với `sampling/createMessage` qua Multi Round-Trip Requests (MRTR).
- Gửi phiên bản giao thức và năng lực máy khách trong từng `_meta`.
- Trả `resultType: "input_required"` và gửi lại phương thức gốc với ID JSON-RPC mới.
- Bảo vệ tính toàn vẹn của `requestState`, ràng buộc với chủ thể, phương thức, đối số và thời hạn.
- Giới hạn vòng lặp mô hình bằng kiểm tra năng lực, phê duyệt, xác thực phản hồi và số lượt tối đa.

## Quyết định kiến trúc trước giao thức

Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* `summarize_repo` cần xử lý xác định, như liệt kê, kiểm tra đường dẫn, đọc tệp cho phép và ghép nội dung. Phần mô hình chọn các tệp tiêu biểu rồi tổng hợp tóm tắt. Có hai thiết kế.

### Máy chủ mới tích hợp trực tiếp với nhà cung cấp mô hình

Đây là lựa chọn mặc định hiện nay. Máy chủ quản lý chọn mô hình, thông tin xác thực, ngân sách, thử lại và quan sát, rồi trả một kết quả `tools/call` thông thường. Phù hợp với dịch vụ được lưu trữ tập trung hoặc khi cần hành vi mô hình dễ dự đoán hơn lợi ích của việc dùng mô hình host.

### Workflow Sampling hiện có chuyển sang MRTR

Trong thời gian chuyển đổi, Sampling vẫn tồn tại. Máy chủ `2026-07-28` nhúng `sampling/createMessage` trong `InputRequiredResult` để lấy dữ liệu từ máy khách. Dùng nhánh này nếu dùng mô hình và thông tin xác thực của máy khách thật sự là yêu cầu sản phẩm. Ghi lại kế hoạch loại bỏ.

## Hợp đồng phi trạng thái

Giao thức tháng 7/2026 thay trao đổi `initialize`, `notifications/initialized` và `Mcp-Session-Id` bằng thông tin kèm từng yêu cầu.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "summarize_repo",
    "arguments": {"audience": "developer"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {"sampling": {}},
      "io.modelcontextprotocol/clientInfo": {
        "name": "lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

Máy chủ xác thực mỗi phiên bản. Thiếu phiên bản hoặc dùng kiểu khác chuỗi trả `-32602`. Phiên bản chuỗi không hỗ trợ trả `-32022` với đúng `{"supported":["2026-07-28"],"requested":"<client version>"}`. Thiếu năng lực Sampling thì trả `-32021` với `data.requiredCapabilities` bằng `{"sampling":{}}`.

Bao gói thiếu `id` là thông báo. Bên nhận có thể xử lý nhưng không phát phản hồi JSON-RPC thành công hay lỗi. Với Streamable HTTP, thông báo được chấp nhận nhận `202 Accepted` và thân rỗng.

`server/discover` dùng đúng khóa `supportedVersions`, kèm năng lực, `ttlMs` và `cacheScope` để máy khách khám phá và lưu đệm trước khi gọi. Do công bố `tools`, máy chủ có `tools/list` bắt buộc. Mô tả `summarize_repo` theo thứ tự xác định, với `inputSchema` kiểu object hợp lệ, `resultType: "complete"`, danh tính máy chủ và chỉ dẫn lưu đệm công khai.

Mọi phản hồi thành công hiện đại có trường phân biệt:

- `resultType: "complete"` khi hoàn tất.
- `resultType: "input_required"` khi máy khách cần đáp ứng yêu cầu nhúng và thử lại.
- Phần mở rộng có thể thêm kiểu. Tasks bổ sung `"task"` ở bài 13.

## Một lượt MRTR

Trong lúc xử lý, máy chủ trả kết quả sau để xin đầu vào:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "pick_files": {
        "method": "sampling/createMessage",
        "params": {
          "messages": [
            {
              "role": "user",
              "content": {
                "type": "text",
                "text": "Choose three representative files and return a JSON array."
              }
            }
          ],
          "systemPrompt": "Return only the requested value.",
          "modelPreferences": {
            "costPriority": 0.8,
            "intelligencePriority": 0.2
          },
          "maxTokens": 400
        }
      }
    },
    "requestState": "opaque-integrity-protected-value"
  }
}
```

Máy khách kiểm tra mình hỗ trợ Sampling, áp chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* phê duyệt và mô hình, lấy phản hồi rồi gửi yêu cầu có ID khác:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "summarize_repo",
    "arguments": {"audience": "developer"},
    "inputResponses": {
      "pick_files": {
        "role": "assistant",
        "content": {
          "type": "text",
          "text": "[\"README.md\", \"server.py\", \"docs/intro.md\"]"
        },
        "model": "host-model",
        "stopReason": "endTurn"
      }
    },
    "requestState": "opaque-integrity-protected-value",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {"sampling": {}}
    }
  }
}
```

Yêu cầu mới nhắc lại phương thức và đối số gốc, thêm `inputResponses` chỉ của lượt hiện tại và gửi nguyên từng byte của `requestState`. Chỉ dùng MRTR với `tools/call`, `prompts/get` và `resources/read`.

## Trạng thái qua nhiều lượt

Bài cần hai lần gọi mô hình: `pick_files` trả mảng JSON và `summary` trả phần tổng hợp cuối. Mỗi lần gửi lại chỉ chứa phản hồi của lượt đó, nên máy chủ ghi giai đoạn và dữ liệu trung gian đã xác thực vào `requestState` tiếp theo.

Máy khách có thể sửa dữ liệu gửi lại. Ràng buộc trạng thái với chủ thể đã xác thực, phương thức gốc, digest của đối số gốc, thời hạn ngắn, giai đoạn hiện tại và các giá trị trung gian đã xác thực. Danh tính tự khai trong `clientInfo` không đủ.

Dùng HMAC khi chỉ cần tính toàn vẹn. Nếu máy khách không được đọc trạng thái, dùng mã hóa có xác thực. Trả `-32602` với chữ ký sai, giá trị hết hạn, đổi chủ thể hoặc đổi đối số. Máy khách chỉ gửi nguyên chuỗi `requestState`.

## Ưu tiên mô hình là gợi ý

`costPriority`, `speedPriority` và `intelligencePriority` độc lập, không cần tổng bằng một. Máy khách sở hữu chính sách mô hình và có thể bỏ qua. Với Sampling cũ, giữ `includeContext` ở `"none"`. Các chế độ khác tăng nguy cơ lộ dữ liệu và đã bị đánh dấu ngừng khuyến nghị. Truyền ngữ cảnh tối thiểu, tường minh.

## Điều kiện an toàn

Máy khách là ranh giới tin cậy cho yêu cầu Sampling nhúng:

- Khi chính sách yêu cầu phê duyệt, hiển thị cho người dùng biết máy chủ muốn mô hình làm gì.
- Giới hạn số lượt để tránh vòng lặp phát sinh chi phí.
- Xác thực phản hồi Sampling trước khi dùng làm tên tệp, URL hay đầu vào công cụ.
- Giới hạn byte và token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* mỗi lượt.
- Từ chối yêu cầu đầu vào ngoài năng lực đã khai cho yêu cầu hiện tại.
- Giữ đầu ra mô hình ngoài quyết định phân quyền.
- Ghi phương thức gốc và khóa yêu cầu đầu vào vào log, giữ riêng nội dung prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* nhạy cảm.

`clientInfo` và `serverInfo` chỉ phục vụ hiển thị và chẩn đoán.

```mermaid
flowchart TD
    N0["Yêu cầu gốc"]
    N1["Máy chủ"]
    N2["input_required"]
    N3["Host lấy đầu vào"]
    N4["Request ID mới"]
    N5["complete"]
    N6["Giữ nguyên requestState"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N1
    N1 --> N5
    N2 --> N6
    N6 --> N4
```

[Hình PNG · Hai lượt gọi qua MRTR](/api/media/ai-engineering/sections/tools-and-protocols/assets/11-03.png)

## Xây dựng

`code/main.py` chạy luồng hai lượt bằng thư viện chuẩn:

- `server/discover` trả `supportedVersions`, công bố công cụ và chỉ dẫn lưu đệm.
- `tools/list` trả mô tả `summarize_repo` theo thứ tự xác định, có thể lưu đệm và schema đầu vào kiểu object.
- `tools/call` xác thực metadata từng yêu cầu.
- Kết quả đầu tiên nhúng `sampling/createMessage` để chọn tệp.
- Lần thử lại đầu tiên xác thực đầu ra mô hình và nhúng yêu cầu thứ hai.
- HMAC bảo vệ `requestState` chứa giai đoạn giữa các yêu cầu độc lập.
- Kết quả cuối có `resultType: "complete"`.

Mô hình host giả lập cho kết quả ổn định. Khi kết nối host thật, chỉ thay `fake_host_model`. Giữ máy trạng thái phía máy chủ có hành vi xác định và kiểm thử được.

## Sử dụng

Từ gốc repo:

```bash
cd phases/13-tools-and-protocols/11-mcp-sampling/code
python3 main.py
python3 -m unittest discover tests -v
```

Kỳ vọng: khám phá trả kết quả hoàn chỉnh với `ttlMs` và `cacheScope`. Danh sách công cụ giữ mô tả đã sắp xếp, `resultType`, danh tính và metadata lưu đệm. Thiếu năng lực và sai phiên bản trả đúng dữ liệu lỗi `-32021` và `-32022`, thông báo thiếu ID không có phản hồi. Ba yêu cầu dùng ID `[1, 2, 3]`. Hai phản hồi đầu là `input_required`, phản hồi cuối `complete` chứa tệp đã chọn và tóm tắt. Đổi đối số gốc ở lượt thử lại khiến kiểm tra trạng thái thất bại.

## Đóng gói để dùng lại

`outputs/skill-sampling-loop-designer.md` đánh giá có thể chuyển Sampling sang tích hợp trực tiếp hay không. Nếu cần tương thích, nó thiết kế lượt MRTR, ràng buộc trạng thái, kiểm tra năng lực, ngân sách, xác thực và kế hoạch loại bỏ.

## Bài tập

1. Đổi phản hồi chọn tệp thành JSON sai. Xác nhận máy chủ trả `-32602`.
2. Thay `audience` giữa lời gọi đầu và lần thử lại. Giải thích vì sao trạng thái được bảo vệ ngăn việc dùng lại ở yêu cầu khác.
3. Thêm lượt ba để host đánh giá phần tóm tắt. Mang phần tóm tắt trước trong trạng thái đã ký và giới hạn toàn luồng ở ba lượt.
4. Bỏ Sampling bằng cách thay callback host giả bằng adapter mô hình thuộc máy chủ. Liệt kê các trách nhiệm phê duyệt, tính phí và quan sát được chuyển sang máy chủ.
5. Kiểm thử một giá trị trạng thái quá hạn đúng một giây.

## Thuật ngữ chính

| Thuật ngữ | Nghĩa trong 2026-07-28 |
|---|---|
| Sampling | Tính năng cũ yêu cầu mô hình của máy khách tạo phản hồi |
| MRTR | Mẫu thử lại phi trạng thái khi cần đầu vào của máy khách |
| `InputRequiredResult` | Kết quả có `resultType: "input_required"` |
| `inputRequests` | Ánh xạ yêu cầu elicitation, sampling hoặc roots do máy chủ gán |
| `inputResponses` | Kết quả của máy khách ở lượt hiện tại, khóa khớp `inputRequests` |
| `requestState` | Trạng thái opaque, máy khách gửi nguyên văn và máy chủ xác thực |
| `resultType` | Trường phân biệt kết quả MCP hiện đại |
| Tích hợp mô hình trực tiếp | Phương án khuyến nghị cho máy chủ mới cần suy luận |
| Kiểm tra năng lực | Chỉ gửi yêu cầu nhúng do máy khách công bố |
| Ngân sách vòng lặp | Giới hạn lượt, token, byte, thời gian và chi phí |

## Tương thích phiên bản cũ

Máy khách cố định ở 2025-11-25 có thể dùng `sampling/createMessage` do máy chủ gửi trên kết nối đang mở. Cô lập vào adapter của phiên bản. SDK chính thức có thể chuyển đổi trình xử lý `input_required` hiện đại để dùng với đối tác cũ. Giữ logic phụ thuộc phiên trong ranh giới tương thích đó.

## Đọc thêm

- [MCP 2026-07-28 Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP 2026-07-28 changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [MCP Sampling deprecation](https://modelcontextprotocol.io/seps/2577-deprecate-roots-sampling-and-logging)
- [MCP 2026-07-28 server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-resources-and-prompts) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-roots-and-elicitation)
