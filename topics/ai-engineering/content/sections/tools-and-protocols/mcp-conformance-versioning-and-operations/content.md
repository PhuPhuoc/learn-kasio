---
schema: 1
id: mcp-conformance-versioning-and-operations
legacyId: phase-13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
title: "Kỹ thuật kiểm chứng tuân thủ MCP: Phiên bản, bằng chứng và vận hành"
order: 31
numLabel: "31"
durationMin: 100
type: Xây dựng
language: Python
prereq: Phase 13 · 09 (transport), Phase 13 · 17 (gateway), Phase 13 · 30 (tiếp
  nhận registry)
summary: Một server không vì đường thuận lợi của nó chạy được qua một SDK mà trở
  thành tuân thủ. Tính tuân thủ sống ở tầng wire, ở ranh giới phiên bản, xuyên
  qua các intermediary, và trong lúc rollback.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md
---

## Mục tiêu học tập

- Biến các quy tắc chuẩn tắc của MCP thành các bản ghi wire golden và negative.
- Tách biệt hành vi nghiêm ngặt của `2026-07-28` khỏi fallback legacy có giới hạn.
- Phân biệt trường không xác định dạng bổ sung với `resultType` không xác định không hợp lệ.
- So sánh bằng chứng JSON-RPC thô với khung nhìn đã chuẩn hóa bởi SDK.
- Chứng minh tính toàn vẹn của header và thân qua một ranh giới proxy thật.
- Chặn phát hành bằng bản ghi đã che dữ liệu, dữ liệu sức khỏe và bằng chứng rollback.

## Vấn đề

Client của bạn gọi `tools/list` qua một SDK và nhận được danh sách công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Bài kiểm thử tích hợp đều đạt.

Kết quả đó vẫn để ngỏ những câu hỏi quan trọng:

- Yêu cầu có mang metadata giao thức theo từng request kiểu hiện đại không?
- `MCP-Protocol-Version`, `Mcp-Method`, và `Mcp-Name` có khớp với thân JSON-RPC không?
- Phản hồi có `resultType` hợp lệ trên wire, hay SDK đã tự sinh ra nó?
- Client có giữ lại một trường bổ sung trong tương lai không?
- Một lỗi hiện đại được nhận diện có vô tình kích hoạt bắt tay legacy không?
- Proxy có giữ nguyên status của origin và lỗi JSON-RPC không?
- Bộ tuần tự hóa notification có phát ra phản hồi bị cấm không?
- Vận hành có chứng minh được vì sao một bản phát hành được promote hay rollback mà không lưu bí mật không?

Tính tuân thủ là một tập các bất biến quan sát được. Hãy xây một khung điều khiển (harness) thu thập những bất biến đó trước khi lưu lượng production phải tự phát hiện chúng.

![Sơ đồ minh họa](assets/mcp-conformance-operations.png)

## Bắt đầu từ các thế hệ phiên bản

MCP `2026-07-28` dùng metadata theo từng request tự chứa. Một request hiện đại mang `params._meta.io.modelcontextprotocol/protocolVersion` và `params._meta.io.modelcontextprotocol/clientCapabilities`. Tên khóa có namespace chính xác rất quan trọng; các alias trống như `protocolVersion` hay `clientCapabilities` đều bị coi là sai định dạng. Khi có các header định tuyến sao chép ở ranh giới HTTP, giá trị của chúng phải khớp với thân JSON-RPC. Kết quả thành công hiện đại mang `resultType`.

Các phiên bản tới `2025-11-25` dùng thế hệ khởi tạo trước đó. Một kết quả legacy không có `resultType` chỉ được hiểu là hoàn tất sau khi client đã chọn thế hệ trước đó.

Đừng tạo một validator dễ dãi chấp nhận cả hai dạng cùng lúc. Hãy dùng hai nhánh:

| Nhánh | Bằng chứng đầu vào | Thiếu `resultType` | Khởi tạo |
|---|---|---|---|
| Hiện đại | `server/discover` thành công hoặc phản hồi hiện đại được nhận diện | Không hợp lệ | Không phải đường mặc định |
| Legacy | Allowlist đã cấu hình cộng với kết quả `initialize` legacy hợp lệ sau một phép dò hiện đại bất phân định | Được hiểu là hoàn tất | Bắt buộc với thế hệ đó |

Sự tách biệt này ngăn một peer hiện đại bị lỗi định dạng được thưởng bằng kiểm tra yếu hơn.

### Chế độ strict

Chế độ strict đòi hỏi bằng chứng về hành vi hiện đại. Một `server/discover` thành công chứng minh nhánh hiện đại. Một lỗi JSON-RPC hiện đại được nhận diện cũng chứng minh điều đó. Hãy sửa request hoặc dừng lại. Không bao giờ hạ cấp chỉ vì server trả về `-32020`, `-32021`, hoặc `-32022`.

### Chế độ fallback

Chế độ fallback thực hiện một phép dò hiện đại có giới hạn. Timeout, phản hồi rỗng, kết nối đóng, hay phản hồi không nhận diện được đều là bất phân định. Chúng không chứng minh peer là legacy. Chỉ endpoint được cấu hình hoặc allowlist rõ ràng cho tương thích mới được nhận một phép dò legacy có giới hạn, và client chỉ chọn nhánh legacy sau khi xác thực kết quả `initialize` của phép dò đó cùng phiên bản legacy đã thương lượng.

Fallback không phải là "thử legacy sau bất kỳ lỗi nào". Một lỗi hiện đại được nhận diện chứa thông tin chỉnh sửa hữu ích. Hạ cấp sau lỗi đó có thể che giấu header không khớp, thiếu khai báo năng lực, hoặc phiên bản không được hỗ trợ.

Điều này ngăn kẻ tấn công, sự cố, hoặc proxy lọc ép buộc hạ cấp bằng cách bỏ phản hồi hiện đại. Hãy ghi lại cùng nhau: chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* endpoint, quan sát hiện đại bất phân định, bằng chứng legacy tích cực chính xác, và thế hệ được chọn.

Ghi thế hệ được chọn bên cạnh mọi bản ghi. Thiếu dữ kiện đó, một trường bị thiếu có thể trông chấp nhận được ở lượt chạy này và không hợp lệ ở lượt khác.

## Xây dựng corpus bản ghi

Một fixture bản ghi ghi lại những gì đã vượt qua ranh giới, không chỉ lời gọi SDK:

```json
{
  "name": "golden-modern-list",
  "era": "modern",
  "headers": {
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list"
  },
  "request": {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list",
    "params": {
      "_meta": {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {}
      }
    }
  },
  "responseStatus": 200,
  "responseBody": {
    "jsonrpc": "2.0",
    "id": 1,
    "result": {
      "resultType": "complete",
      "tools": []
    }
  }
}
```

Giữ hai lớp fixture.

### Bản ghi golden

Bản ghi golden chứng minh hành vi được chấp nhận:

- discovery hiện đại hoặc yêu cầu phương thức với metadata và header khớp
- kết quả hoàn tất với các trường bắt buộc
- kết quả `input_required` khi phương thức có thể yêu cầu thêm đầu vào
- kết quả phần mở rộng chỉ sau khi năng lực tương ứng đã được quảng bá
- kết quả legacy không có `resultType`, nhưng chỉ trong thế hệ legacy đã chọn
- xử lý notification không có phản hồi JSON-RPC

Bản ghi golden chính xác, không cần đồ sộ. Giữ các ID và dấu thời gian biến đổi theo cách tất định hoặc chuẩn hóa chúng trước khi so sánh.

### Bản ghi negative

Bản ghi negative chứng minh hành vi từ chối:

- header và thân không khớp
- thiếu năng lực theo từng request
- phiên bản giao thức khớp nhưng không được hỗ trợ
- thiếu `resultType` hiện đại
- `resultType` không xác định hoặc chưa được quảng bá
- phản hồi có `jsonrpc` khác `2.0` hoặc ID khác về giá trị hoặc kiểu JSON
- phản hồi chứa cả `result` và `error`, hoặc không chứa cái nào
- lỗi thiếu `code` kiểu số nguyên và `message` kiểu chuỗi
- lỗi giao thức đã biết bị ánh xạ sang HTTP status sai
- phản hồi được phát ra cho một notification
- bao gói JSON-RPC sai định dạng
- proxy làm sụp một lỗi giao thức

Với mỗi ca negative, hãy khẳng định ranh giới từ chối và mã lỗi ổn định. "Lời gọi thất bại" là quá yếu. Một lỗi 500 do proxy sinh ra và một lỗi `-32020` từ origin có thể đều trông như thất bại trong khi kể cho người vận hành hai câu chuyện hoàn toàn khác nhau.

Fixture lệch header phải bao gồm phản hồi HTTP 400 JSON-RPC thực tế của server với ID yêu cầu khớp và mã lỗi `-32020`. Hãy thực thi điều này tự động mỗi khi validator cục bộ quan sát thấy `HeaderMismatch`; đừng biến việc xác minh phản hồi thành cờ fixture tùy chọn. Một ca có HTTP 500 và không có thân vẫn thất bại dù mã từ chối cục bộ đúng. Một harness dừng ngay sau khi validator request của chính nó ném lỗi mới chỉ kiểm thử chính nó chứ chưa kiểm thử hành vi wire của server.

Dự án conformance chính thức của MCP hữu ích như một bộ kiểm thử bên ngoài và tham chiếu có phiên bản. Hãy giữ bản ghi cục bộ của bạn nữa. Chúng ghi lại proxy, SDK, xác thực, phần mở rộng và đường phát hành của bạn, những thứ một bộ kiểm thử tổng quát không thể biết.

## Giá trị header phải khớp thân RPC

Trong Streamable HTTP hiện đại, các intermediary có thể định tuyến hoặc thực thi chính sách bằng header sao chép. Thân JSON-RPC vẫn là nguồn sự thật của giao thức. Sự không khớp là lỗi toàn vẹn, không phải gợi ý để chọn một giá trị.

Hãy xác thực theo thứ tự này:

1. Phân tích và xác thực bao gói JSON-RPC cùng kiểu metadata.
2. So sánh `MCP-Protocol-Version` với `params._meta.io.modelcontextprotocol/protocolVersion`.
3. So sánh `Mcp-Method` với `method`.
4. Khi phương thức có tên định tuyến, so sánh `Mcp-Name` với giá trị tương ứng trong thân.
5. Sau khi đã thiết lập sự bằng nhau, quyết định xem phiên bản khớp và tập năng lực có được hỗ trợ không.

Thứ tự này phân biệt không khớp `-32020` với phiên bản không hỗ trợ `-32022`. Nó cũng ngăn một gateway cấp quyền cho tên trong header trong khi origin thực thi tên khác trong thân.

Tên trường HTTP không phân biệt hoa thường, còn giá trị của chúng vẫn phân biệt hoa thường. Chuẩn hóa tên header trước khi tra cứu và từ chối các bản trùng xung đột. Với một `Mcp-Name` không an toàn, không phải ASCII, hoặc có khoảng trắng đầu/cuối, hãy giải mã sentinel UTF-8 `=?base64?{Base64EncodedValue}?=` chính xác trước khi so với thân. Từ chối sentinel không đầy đủ, Base64 không hợp lệ, UTF-8 không hợp lệ, hoặc giá trị thô không an toàn bằng `-32020`. Khoảng trắng thô xung quanh đều không hợp lệ kể cả khi thân chứa đúng các ký tự đó, vì giá trị đó cần mã hóa sentinel trước khi truyền.

Một intermediary có thể từ chối HTTP sai định dạng trước khi request đến server MCP, nên lỗi của nó có thể là lỗi HTTP không có JSON-RPC. Hãy ghi lại việc từ chối đến từ intermediary hay origin. Server MCP origin nên dùng hợp đồng lỗi giao thức khi nó xử lý một yêu cầu JSON-RPC hợp lệ.

## Trường lạ không phải kết quả lạ

Tương thích tiến về phía trước đòi hỏi hai quy tắc khác nhau.

### Trường bổ sung chưa biết

Đối tượng kết quả và các map `_meta` có thể có thêm trường. Validator nên giữ hoặc bỏ qua một trường bổ sung tùy theo vai trò của nó, trừ khi trường đó vi phạm một hợp đồng dành riêng. Bản mẫu giữ nguyên kết quả thô đầy đủ trong bằng chứng và chấp nhận `futureHint` bên cạnh kết quả đã biết.

Nếu bạn là proxy trong suốt, giữ trường không xác định thường an toàn hơn là loại bỏ nó. Nếu bạn là client ứng dụng, bỏ qua nó có thể là hợp lệ. Bài kiểm thử khác biệt của bạn vẫn nên chỉ ra rằng SDK đã bỏ nó để hành vi là có chủ đích.

### `resultType` không xác định

`resultType` là một discriminator. Kết quả hiện đại cốt lõi dùng `complete` hoặc `input_required`. Một phần mở rộng chỉ có thể thêm giá trị khác khi năng lực của nó đã được quảng bá. Ví dụ, phần mở rộng Tasks có thể thêm `task` trong ngữ cảnh năng lực đã thương lượng đó.

Một discriminator không xác định hoặc chưa được quảng bá không thể được xử lý an toàn như hoàn tất. Client không biết vòng đời nào nó sẽ bỏ đi. Hãy từ chối nó.

Do đó cùng một phản hồi thô có thể chứa một trường không xác định chấp nhận được và một kiểu kết quả không xác định không chấp nhận được. Hãy kiểm thử cả hai ca.

Discriminator chỉ là lớp đầu tiên. Hãy xác thực payload theo phương thức sau đó. Một kết quả `tools/list` hoàn tất cần một mảng `tools` mà các descriptor có tên không rỗng duy nhất, mô tả hữu ích, và `inputSchema` gốc là object. Một kết quả `task` chỉ hợp lệ với `tools/call` đủ điều kiện có năng lực Tasks và yêu cầu `taskId`, status đã biết, dấu thời gian tạo và cập nhật, và `ttlMs`, cùng khoảng thăm dò polling tùy chọn hợp lệ. Một kết quả `completion/complete` hoàn tất yêu cầu một đối tượng `completion` có không quá 100 giá trị chuỗi, một `total` số nguyên không âm tùy chọn không nhỏ hơn các giá trị trả về, và một `hasMore` kiểu Boolean tùy chọn. Một `resultType` viết đúng chính tả không thể làm payload sai định dạng trở nên tuân thủ.

## Bất biến của notification

Một notification JSON-RPC không có `id`. Bên nhận không được gửi phản hồi thành công hay lỗi JSON-RPC.

Với một dạng notification HTTP được chấp nhận, harness mong đợi HTTP `202` với thân rỗng. MCP `2026-07-28` không định nghĩa notification cốt lõi nào từ client tới server qua Streamable HTTP. Bản mẫu dùng một notification phần mở rộng có namespace của khóa học chỉ để kiểm thử bất biến bộ tuần tự hóa một chiều. Đừng trình bày nó như một phương thức cốt lõi mới.

Hãy kiểm thử bộ tuần tự hóa, không chỉ handler. Một handler có thể trả về `None` trong khi middleware bọc nó trong một đối tượng thành công JSON. Hãy thu thập các byte egress cuối cùng.

## Thêm so khác biệt SDK

Các SDK thường chuyển đối tượng wire thành kiểu ngôn ngữ tiện dụng. Điều đó hữu ích, nhưng một đối tượng đã chuẩn hóa không thể chứng minh những gì đã nhận.

Với mỗi fixture rủi ro cao, hãy thu thập:

1. Status, header, và thân phản hồi thô trước khi SDK giải mã.
2. Giá trị trả về hoặc exception đã chuẩn hóa bởi SDK.
3. Phép chiếu ngữ nghĩa kỳ vọng cho thế hệ đã chọn.
4. Các trường do SDK nâng lên, tự sinh, loại bỏ, hoặc thay đổi.

Bản mẫu cho phép SDK chỉ loại bỏ những metadata ghi sổ wire đã biết như `resultType`, `_meta`, `ttlMs`, và `cacheScope` khi so sánh payload ứng dụng. Nó báo cáo một `futureHint` bị bỏ vì trường ngữ nghĩa chưa biết đó đã biến mất.

Đừng cho rằng mọi khác biệt đều là lỗi SDK. Mục đích là làm cho phép biến đổi được nhìn thấy. Hãy quyết định xem thành phần của bạn là endpoint ứng dụng, có thể bỏ qua trường bổ sung, hay intermediary trong suốt, nên giữ nó.

Chạy so khác biệt trên mọi SDK và phiên bản bạn phát hành. Nếu hai SDK chuẩn hóa cùng một bản ghi khác nhau, chính sách phát hành nên nói rõ hành vi nào là chấp nhận được thay vì chọn đầu ra tiện nhất sau đó.

## Thu bằng chứng proxy

Hầu hết lỗi MCP production xảy ra qua nhiều hơn một tiến trình. Hãy ghi lại ba khung nhìn:

| Khung nhìn | Bằng chứng tối thiểu |
|---|---|
| Ingress | header yêu cầu, thân JSON-RPC, content type, tuyến đã xác thực, thời điểm nhận |
| Origin | header được chuyển tiếp và digest thân, status origin, header và thân phản hồi |
| Egress | status, header, thân nhìn thấy từ client, và thời điểm gửi |

Bản mẫu phát hiện hai phép biến đổi phổ biến:

- một lỗi JSON-RPC origin HTTP 400 hoặc 404 trở thành lỗi proxy 500 chung chung
- thân JSON-RPC egress khác với thân origin

Hãy thêm các khẳng định đặc thù theo triển khai cho content type, `Accept`, nén, SSE theo phạm vi request, header cache, và tương quan trace. Ghi lại cả hai phía của việc kết thúc TLS khi chính sách cho phép. Đừng bao giờ ghi log thông tin xác thực chỉ để chứng minh đường đi.

## Che dữ liệu trước khi bằng chứng rời bộ nhớ

Che dữ liệu là một phần của vận hành tuân thủ, không phải công việc dọn dẹp sau này. Hãy áp dụng nó trước khi tuần tự hóa, băm, ghi log, tạo artifact kiểm thử, hoặc tải lên khi thất bại.

Bản mẫu chuẩn hóa chữ thường tên khóa và loại bỏ dấu phân cách trước khi so khớp, sau đó thay thế đệ quy các giá trị dưới những khóa như `Authorization`, `Cookie`, `Set-Cookie`, `X-Api-Key`, `accessToken`, `clientSecret`, `registrationAccessToken`, `token`, `password`, `secret`, và `api_key`. Chuẩn hóa và danh sách cấm phải dùng cùng dạng để các biến thể camelCase, gạch ngang, gạch dưới, và dấu chấm không vượt qua được chính sách của nhau. Một bộ thu thập production nên thêm chính sách đối số theo phương thức, vì một khóa vô hại như `query` vẫn có thể chứa dữ liệu cá nhân hoặc dữ liệu bị quản chế.

Hãy băm gói bằng chứng đã che dữ liệu. Chỉ giữ bản chụp thô trong một hệ thống đã được phê duyệt có thời hạn ngắn khi một cuộc điều tra cụ thể cần chúng. Một digest chứng minh gói đã che dữ liệu nào dẫn đến quyết định; nó không tiết lộ giá trị đã bị xóa.

## Đưa sức khỏe và rollback thành một phần của gate

Tuân thủ giao thức là cần thiết nhưng chưa đủ để phát hành. Một ứng viên tuân thủ vẫn có thể timeout, rò rỉ bộ nhớ, hoặc làm quá tải một phụ thuộc.

Định nghĩa một cửa sổ sức khỏe trước khi triển khai:

- số mẫu tối thiểu
- tỷ lệ lỗi tối đa
- phân vị độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* tối đa
- giới hạn bão hòa hoặc tài nguyên
- thời lượng quan sát
- so sánh với baseline đã được chấp nhận

Định nghĩa bằng chứng rollback trước khi triển khai luôn:

- phiên bản trước đó chính xác
- digest bằng chứng tiếp nhận
- các pin artifact và descriptor SHA-256
- trạng thái Registry hiện tại
- kết quả sức khỏe hiện tại
- quy trình khôi phục tuyến
- một attestation trên đúng các trường đó từ một danh tính release-controller tin cậy

Yêu cầu đích rollback được xác minh và khỏe mạnh trước khi promote, không chỉ sau khi ứng viên thất bại. Một bản phát hành thành công không có đường khôi phục khả dụng chưa sẵn sàng cho production.

Nếu ứng viên thất bại và đích rollback thiếu bằng chứng đó, hãy giữ lưu lượng thay vì đoán. "Rollback về bất cứ thứ gì đang ở đó" không phải là một biện pháp kiểm soát vận hành.

Đừng rút gọn điều kiện sẵn sàng thành các kiểm tra truthiness như phiên bản không rỗng, `healthy: "yes"`, hay một chuỗi bằng chứng tùy ý. Bản mẫu yêu cầu kiểu chính xác, trạng thái active, ba digest SHA-256, một người ký tin cậy, và một attestation HMAC-SHA-256 hợp lệ trên toàn bộ payload rollback. Khóa demo tất định của nó là một fixture không bí mật. Hãy tiêm một khóa được bảo vệ, kết quả xác minh KMS, hoặc bộ xác minh attestation khóa công khai tại ranh giới phát hành trong production.

Release gate cũng từ chối bằng chứng transcript, so khác biệt SDK, hoặc proxy rỗng. Mỗi nguồn phải mang digest bằng chứng hợp lệ. Một cửa sổ sức khỏe xanh không thể bù lấp một ranh giới chưa từng được quan sát.

## Xây dựng

Chạy harness thư viện chuẩn:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
python3 code/main.py
```

Bản demo chạy đúng mười lăm bản ghi golden và negative, bao gồm các kết quả completion hợp lệ và sai định dạng, so sánh một kết quả thô với khung nhìn SDK, kiểm tra một proxy đã làm sụp lỗi origin, đánh giá sức khỏe, xác thực bằng chứng rollback, và chọn đích đó.

Dạng kết quả mong đợi:

```json
{
  "transcriptsPassed": 15,
  "transcriptsTotal": 15,
  "sdkDroppedFields": ["futureHint"],
  "proxyIssues": [
    "proxy collapsed a protocol error into HTTP 500",
    "proxy changed the origin JSON-RPC body"
  ],
  "releaseAction": "rollback",
  "evidenceDigest": "..."
}
```

Đọc `code/main.py` theo thứ tự này:

1. `validate_request()` thực thi các quy tắc request và header theo thế hệ.
2. `validate_result()` phân biệt discriminator legacy bị thiếu, giá trị hiện đại hợp lệ, phần mở rộng, và giá trị không xác định.
3. `select_era()` cài đặt chính sách strict và fallback có giới hạn.
4. `run_transcript()` đánh giá các fixture golden và negative.
5. `compare_sdk_view()` phơi bày các khác biệt chuẩn hóa.
6. `inspect_proxy()` so sánh bằng chứng ingress, origin, và egress.
7. `redact()` xóa các bí mật rõ ràng trước khi băm bằng chứng.
8. `rollback_evidence_ready()` xác thực các trường pin chính xác và attestation phát hành tin cậy.
9. `ReleaseGate.evaluate()` kết hợp bằng chứng tuân thủ, SDK, proxy, sức khỏe, và rollback không rỗng.

## Sử dụng

Chạy harness tại bốn điểm:

1. Trên mỗi thay đổi triển khai với một bộ thích ứng kiểm thử in-process.
2. Trên các binary client và server đã build qua transport thật.
3. Xuyên qua proxy hoặc gateway đã triển khai trong môi trường staging.
4. Trong lúc canary rollout với bằng chứng sức khỏe và rollback trực tiếp.

Giữ nguyên các tên ca ổn định qua các lớp. `negative-header-body-mismatch` nên mang cùng bất biến trong báo cáo unit, end-to-end, proxy, và canary. Digest bằng chứng sẽ khác vì ranh giới đã thay đổi; yêu cầu thì không nên.

Lưu schema fixture trong quản lý phiên bản. Lưu bằng chứng lượt chạy đã che dữ liệu trong hệ thống phát hành của bạn. Chỉ lưu bản chụp thô ngắn hạn dưới các kiểm soát truy cập sự cố.

## Lab tương tác

### Lab A: chứng minh ranh giới thế hệ

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/code
python3 -q
```

Chạy:

```python
from main import *
validate_result({"tools": []}, "legacy")
validate_result({"tools": []}, "modern")
```

Lời gọi legacy suy ra `complete`. Lời gọi modern ném `ProtocolViolation`. Giờ hãy thử fallback:

```python
select_era({"kind": "timeout"}, "fallback")
select_era(
    {"kind": "timeout"},
    "fallback",
    legacy_allowed=True,
    legacy_evidence={"kind": "initialize_success", "protocolVersion": LEGACY_VERSION},
)
select_era({"kind": "jsonrpc_error", "code": -32021}, "fallback")
```

Timeout đầu tiên đóng an toàn (fail closed) vì im lặng không phải bằng chứng legacy. Lời gọi thứ hai chọn legacy chỉ vì cấu hình cho phép và một kết quả khởi tạo legacy hợp lệ đã được quan sát. Lỗi thiếu năng lực được nhận diện chứng minh nhánh hiện đại.

### Lab B: trường bổ sung so với discriminator

```python
validate_result({"resultType": "complete", "tools": [], "futureHint": True}, "modern")
validate_result({"resultType": "future_mode", "tools": []}, "modern")
```

Kết quả đầu tiên giữ `futureHint`. Kết quả thứ hai bị từ chối vì discriminator vòng đời không xác định.

### Lab C: kiểm tra một phép biến đổi SDK

```python
compare_sdk_view(
    {"resultType": "complete", "tools": [], "futureHint": {"mode": "new"}},
    {"tools": []},
)
```

Quyết định xem thành phần của bạn có thể bỏ qua `futureHint` hay phải chuyển tiếp nó. Viết lựa chọn đó vào chính sách phát hành. Đừng lặng lẽ xóa bỏ phần khác biệt.

### Lab D: sửa proxy

Sửa trao đổi demo sao cho egress giữ nguyên status và thân của origin. Chạy lại `python3 main.py`. Các vấn đề proxy nên biến mất, nhưng khác biệt SDK vẫn chặn promote. Sau đó đưa `futureHint` vào khung nhìn SDK và quan sát hành động đổi thành `promote` khi mọi nguồn bằng chứng đều đạt.

## Lab thực hành

Thêm bản ghi SSE theo phạm vi request vào harness.

Yêu cầu:

- Thu thập status phản hồi, content type, các SSE event theo thứ tự, và sự kết thúc luồng.
- Chứng minh mỗi event JSON-RPC có kết quả hoặc lỗi hợp lệ theo thế hệ.
- Thêm một ca negative cho proxy đệm toàn bộ luồng trước khi chuyển tiếp.
- Thêm một ca negative cho SSE event có id JSON-RPC khác với request.
- Che dữ liệu event trước khi ghi bằng chứng.
- Đưa thời lượng luồng, độ trễ tới event đầu tiên, và số lượng event vào cửa sổ sức khỏe.
- Khi luồng thất bại, làm cho release gate chỉ chọn đích rollback có bằng chứng.

Thành công nghĩa là cùng một ca chạy trực tiếp và qua proxy, với một báo cáo xác định chính xác ranh giới đã thay đổi hành vi.

## Tệp bàn giao

Bài học này bàn giao `outputs/skill-mcp-conformance-release-gate.md`. Dùng nó để biến một thay đổi server, client, gateway, hoặc SDK thành một ma trận *(chú thích: bảng số xếp theo hàng và cột)* tuân thủ có phiên bản và một quyết định phát hành. Artifact yêu cầu bằng chứng wire thô, ca negative, lựa chọn thế hệ rõ ràng, so khác biệt SDK, chứng minh proxy, che dữ liệu, ngưỡng sức khỏe, và bằng chứng rollback.

## Xác minh

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Việc xác minh nên chứng minh:

- mọi bản ghi golden và negative được đưa vào đều đạt kết quả mong đợi
- yêu cầu hiện đại cần các khóa metadata có namespace chính xác
- tên header HTTP được so khớp không phân biệt hoa thường và các giá trị `Mcp-Name` được mã hóa được giải mã chính xác
- header và thân không khớp trả về mã lệch hiện đại
- phiên bản phản hồi, ID, tính loại trừ giữa result và error, dạng lỗi, và ánh xạ HTTP được xác thực
- yêu cầu payload theo từng phương thức cho tool-list, task, và completion được thực thi
- mọi `HeaderMismatch` quan sát được đòi hỏi một phản hồi HTTP 400 JSON-RPC `-32020` thực tế
- khoảng trắng thô trong `Mcp-Name` bị từ chối trong khi khoảng trắng được mã hóa sentinel chính xác round-trip
- `resultType` bị thiếu chỉ hợp lệ trong thế hệ legacy đã chọn
- trường bổ sung sống sót qua xác thực thô trong khi kiểu kết quả không xác định thất bại
- kiểu kết quả phần mở rộng yêu cầu năng lực đã được quảng bá của chúng
- lỗi hiện đại được nhận diện không bao giờ gây ra fallback legacy
- notification không tạo ra phản hồi JSON-RPC
- việc SDK loại bỏ metadata ghi sổ và mất trường ngữ nghĩa được phân biệt
- proxy làm sụp lỗi được phát hiện và thông tin xác thực được che đệ quy qua các biến thể camelCase và dấu phân cách
- promote yêu cầu bằng chứng transcript, SDK, proxy, và vận hành sức khỏe không rỗng
- cả promote và rollback đều yêu cầu một đích rollback đã xác thực, được pin, active, và khỏe mạnh

## Kiểu lỗi ở production

| Lỗi | Bài kiểm thử yếu báo cáo gì | Harness phải chứng minh điều gì |
|---|---|---|
| SDK tự sinh discriminator bị thiếu | "tools/list đã đạt" | Kết quả hiện đại thô thiếu `resultType` và không hợp lệ |
| Client hạ cấp sau `-32021` | "thử lại legacy đã chạy" | Lỗi hiện đại được nhận diện cấm fallback |
| Kiểu kết quả không xác định bị xử lý như hoàn tất | "đã phân tích phản hồi" | Discriminator vòng đời chưa được quảng bá bị từ chối |
| Proxy cho phép một công cụ còn origin thực thi công cụ khác | "yêu cầu đã tới server" | `Mcp-Name` bằng tên định tuyến trong thân ở mọi chặng |
| Harness ném lỗi trước khi đọc phản hồi server | "bài kiểm thử lệch header đã đạt" | Phản hồi HTTP 400 và JSON-RPC `-32020` được chụp và xác thực |
| Proxy biến lỗi 400 của origin thành 500 chung chung | "lỗi upstream" | Status và thân JSON-RPC của origin và egress được giữ nguyên |
| Middleware notification phát ra `{result: null}` | "handler trả về none" | Thân egress cuối cùng rỗng và không có phản hồi JSON-RPC |
| SDK loại bỏ một trường bổ sung | "các đối tượng có kiểu khớp nhau" | Khung nhìn thô và chuẩn hóa cho thấy chính xác trường bị bỏ |
| Artifact thất bại làm rò rỉ bearer token | "gói debug đã tải lên" | Việc che dữ liệu xảy ra trước khi băm, ghi log, hoặc tải lên |
| Kiểu khóa thông tin xác thực vượt qua che dữ liệu | "danh sách cấm chứa api_key" | Các biến thể camelCase và dấu phân cách dùng chung một dạng danh sách cấm chuẩn hóa |
| Canary không có mẫu nhưng trông khỏe mạnh | "không có lỗi" | Số mẫu tối thiểu được thực thi |
| Rollback chọn một bản build không xác định | "bản triển khai trước đã được khôi phục" | Phiên bản đích, digest tiếp nhận, pin, trạng thái, và sức khỏe đều có mặt |

## Quy tắc vận hành

Hãy kiểm thử các byte bạn gửi, các byte mọi intermediary chuyển tiếp, ngữ nghĩa từng SDK phơi bày, và bằng chứng mà vận hành sẽ dùng dưới áp lực. Tương thích là một nhánh rõ ràng. Rollback là một hành động phát hành có bằng chứng hậu thuẫn. Không cái nào nên là tác dụng phụ tình cờ của một bộ phân tích dễ dãi.

## Đọc thêm

- [MCP 2026-07-28 base protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [MCP version negotiation](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Official MCP conformance project](https://github.com/modelcontextprotocol/conformance)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-registry-supply-chain-and-drift) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/program-anatomy-elf-from-scratch)
