---
schema: 1
id: mcp-tool-contracts-and-content
legacyId: phase-13-tools-and-protocols/28-mcp-tool-contracts-and-content
title: Hợp đồng công cụ MCP và nội dung
order: 28
numLabel: "28"
durationMin: 120
type: Xây dựng
language: Python
prereq: Phase 13, các bài 07, 09 và 10
summary: Một công cụ chỉ an toàn để tự động hóa khi việc khám phá, đối số, kết
  quả, phân trang và metadata vận chuyển thống nhất trên cùng một hợp đồng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa đầu vào và đầu ra của công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* bằng JSON Schema 2020-12.
- Kiểm tra kết quả có cấu trúc mà không giả định chúng là đối tượng JSON.
- Chọn giữa văn bản, hình ảnh, âm thanh, liên kết tài nguyên và tài nguyên nhúng.
- Từ chối các định nghĩa `x-mcp-header` không an toàn trước khi công cụ đến với mô hình.
- Mã hóa giá trị tham số thành header và kiểm tra sự khớp chính xác giữa header và body.
- Duyệt phân trang bằng con trỏ mà không diễn giải giá trị con trỏ.
- Giới hạn và cấp quyền cho các gợi ý `completion/complete`.

## Vấn đề

Gọi một hàm Python thì dễ. Gọi một khả năng từ xa thông qua máy chủ AI lại là một bài toán hợp đồng.

Máy chủ công bố một mô tả. Máy khách chuyển mô tả đó thành ngữ cảnh cho mô hình và giao diện người dùng. Mô hình tạo ra các đối số. Một gateway có thể định tuyến yêu cầu dựa trên các header được sao chép. Máy chủ thực thi công cụ. Sau đó máy khách quyết định xem kết quả có đủ an toàn và hợp lệ để trả lại cho mô hình hay không.

Chỉ cần một ranh giới yếu là làm hỏng toàn bộ chuỗi.

Hãy xem xét năm lỗi:

- Mô tả nói kết quả là một đối tượng, nhưng máy chủ trả về một mảng.
- Máy khách dừng phân trang khi `nextCursor` là chuỗi rỗng.
- Một tham số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* được sao chép vào header HTTP và trở nên lộ diện với các bên trung gian.
- Một giá trị định tuyến Unicode được gửi dưới dạng header thô, sau đó gateway và máy chủ gốc diễn giải thành các byte khác nhau.
- Một endpoint hoàn thành gợi ý môi trường production cho một người gọi không có quyền truy cập.

Không lỗi nào trong số này được khắc phục bằng cách viết prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tốt hơn. Chúng đòi hỏi các hợp đồng giao thức và ứng dụng rõ ràng.

## Đường ống hợp đồng

Hãy coi mỗi lời gọi công cụ là năm cổng:

1. **Khám phá.** Đọc danh sách công cụ có tính xác định và được phân trang.
2. **Chấp nhận.** Kiểm tra từng mô tả và áp dụng chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* bảo mật cục bộ.
3. **Gọi.** Kiểm tra đối số và xây dựng metadata vận chuyển.
4. **Thực thi.** Chạy trình xử lý và phân loại lỗi đúng cách.
5. **Tiêu thụ.** Kiểm tra các khối nội dung và đầu ra có cấu trúc trước khi mô hình sử dụng.

![Sơ đồ minh họa](assets/mcp-contract-pipeline.png)

Máy chủ sở hữu các cổng chấp nhận và tiêu thụ. Máy chủ không thể buộc máy khách tin vào chú thích, schema hay đầu ra của nó.

## JSON Schema là một ranh giới lúc chạy

Trong MCP `2026-07-28`, `inputSchema` và `outputSchema` dùng JSON Schema. Khi không có `$schema`, phương ngữ mặc định là 2020-12.

Schema đầu vào phải là một đối tượng schema. Một công cụ không có đối số vẫn nên nói rõ chính xác nó chấp nhận gì:

```json
{
  "type": "object",
  "additionalProperties": false
}
```

Điều này nghiêm ngặt hơn `{ "type": "object" }`, vốn chấp nhận mọi thuộc tính tùy ý.

Schema đầu ra là tùy chọn. Khi máy chủ công bố một schema đầu ra, mọi kết quả công cụ hoàn chỉnh đều cam kết trả về `structuredContent` tuân thủ schema đó, kể cả các kết quả có `isError: true`. Cờ lỗi phân loại kết quả thực thi; nó không miễn trừ hợp đồng đầu ra đã công bố. Máy khách nên kiểm tra kết quả thay vì tin vào mô tả.

### Nội dung có cấu trúc là bất kỳ giá trị JSON nào

Đừng mã hóa cứng `structuredContent` là một từ điển. Nó có thể là:

- một đối tượng;
- một mảng;
- một chuỗi;
- một số;
- một boolean;
- `null`.

Công cụ này trả về một mảng:

```json
{
  "name": "tag_catalog",
  "inputSchema": {
    "type": "object",
    "additionalProperties": false
  },
  "outputSchema": {
    "type": "array",
    "items": {"type": "string"}
  }
}
```

Kết quả thành công của nó là hợp lệ:

```json
{
  "resultType": "complete",
  "content": [
    {
      "type": "text",
      "text": "[\"contracts\", \"mcp\", \"stateless\"]"
    }
  ],
  "structuredContent": ["contracts", "mcp", "stateless"],
  "isError": false
}
```

Để tương thích, kết quả có cấu trúc cũng nên chứa JSON được tuần tự hóa trong một khối văn bản. Văn bản đó không phải là nguồn để kiểm tra. `structuredContent` mới là nguồn kiểm tra.

### Một trình kiểm tra nhỏ vẫn dạy được ranh giới

Bài học sử dụng một tập con JSON Schema có chủ đích vì nó nằm trong thư viện chuẩn của Python. Nó kiểm tra các cơ chế được dùng bởi các công cụ mẫu:

- các kiểu object, array, string, integer, number, boolean và null;
- các thuộc tính bắt buộc;
- `additionalProperties: false`;
- các phần tử mảng;
- các giá trị enum;
- độ dài chuỗi tối thiểu.

Đây không phải sự thay thế cho một trình kiểm tra đầy đủ trong môi trường thực tế. Bài học có thể tái sử dụng là nơi việc kiểm tra diễn ra: sau khi khám phá đối với mô tả, trước khi thực thi đối với đối số, và trước khi tiêu thụ đối với kết quả có cấu trúc.

## Các khối nội dung mang chi phí khác nhau

Mảng `content` có thể kết hợp nhiều loại nội dung.

| Loại | Dùng cho | Ranh giới chính |
|------|----------|------------------|
| `text` | Tóm tắt cho người và mô hình đọc được | Coi văn bản là đầu ra không đáng tin cậy |
| `image` | Bằng chứng hình ảnh được mã hóa bằng base64 | Kiểm tra loại media và kích thước |
| `audio` | Đầu ra nói hoặc ghi âm được mã hóa bằng base64 | Kiểm tra loại media và giới hạn thời lượng |
| `resource_link` | Một URI mà máy khách có thể tải sau | Cấp quyền lại cho lần đọc tài nguyên sau |
| `resource` | Dữ liệu được nhúng trực tiếp trong kết quả | Áp dụng giới hạn tải trọng và nội dung ngay lúc này |

Một liên kết tài nguyên không phải là bằng chứng rằng tài nguyên đó xuất hiện trong `resources/list`. Nó là một tham chiếu được trả về bởi lời gọi công cụ này. Máy khách vẫn áp dụng chính sách tài nguyên của mình khi theo URI đó.

Tài nguyên nhúng tránh thêm một vòng khứ hồi nhưng làm tăng kích thước phản hồi hiện tại. Dùng liên kết cho các tạo phẩm lớn hoặc thay đổi độc lập. Dùng tài nguyên nhúng cho bằng chứng nhỏ phải đi kèm kết quả một cách nguyên tử.

Kết quả `evidence_bundle` của bài học bao gồm cả năm loại. Máy khách kiểm tra từng khối trước khi chấp nhận kết quả.

## `x-mcp-header` là metadata định tuyến

Một thuộc tính bên trong `inputSchema` có thể khai báo `x-mcp-header`. Qua Streamable HTTP, máy khách sao chép đối số đó vào `Mcp-Param-{name}`.

```json
{
  "region": {
    "type": "string",
    "x-mcp-header": "Region"
  }
}
```

Với `region: "eu-west"`, tầng vận chuyển có thể phát ra:

```http
Mcp-Param-Region: eu-west
```

Chú thích này tồn tại để bộ cân bằng tải, gateway hoặc bộ máy chính sách có thể định tuyến mà không cần phân tích body JSON. Đó không phải là nơi để đặt thông tin xác thực.

Giao thức ràng buộc chú thích:

- tên header không rỗng và theo cú pháp token của tên trường HTTP;
- tên header là duy nhất không phân biệt chữ hoa chữ thường;
- kiểu thuộc tính là string, integer hoặc boolean;
- `number` không được phép;
- chú thích chỉ xuất hiện trên một thành viên trực tiếp của `inputSchema.properties`;
- giá trị integer nằm trong khoảng `-9007199254740991` đến `9007199254740991`.

Quy tắc vị trí mang tính cú pháp và đóng an toàn (fail-closed). Hãy duyệt toàn bộ cây schema, không chỉ các thuộc tính mà trình kiểm tra của bạn tình cờ hiểu được. Từ chối chú thích nằm dưới `properties` của một đối tượng lồng nhau, một nhánh `oneOf`, `items`, một định nghĩa được truy cập qua `$ref`, hoặc bất kỳ schema đầu ra nào. Việc phân giải tham chiếu không biến nút được tham chiếu thành một thuộc tính cấp cao nhất trực tiếp.

Bài học này thêm một chính sách triển khai: từ chối các mô tả sao chép những tên như `password`, `secret`, `token`, `api_key` hoặc `authorization`. Đặc tả chính thức khuyên tác giả máy chủ không nên sao chép các tham số nhạy cảm. Máy khách có thể biến lời khuyên đó thành một quy tắc chấp nhận cứng.

Hãy kiểm tra tên header, không kiểm tra giá trị của nó. Mã mẫu ghi lại `Mcp-Param-Region` nhưng giữ `eu-west` ngoài sự kiện kiểm tra.

### Mã hóa giá trị trước khi xây dựng header HTTP

Một giá trị tham số chỉ có thể truyền dưới dạng văn bản thuần khi nó là một chuỗi ASCII hiển thị không rỗng từ `!` đến `~` và không giống ký tự đánh dấu mã hóa. Mọi trường hợp khác dùng đúng dạng này:

```text
=?base64?{Base64UTF8}?=
```

`Base64UTF8` là base64 chuẩn trên đúng các byte UTF-8. Không cắt bớt, chuẩn hóa hay thay thế giá trị trước. Hãy mã hóa Unicode, chuỗi rỗng, dấu cách, tab, ký tự điều khiển, CR hoặc LF, khoảng trắng đầu hoặc cuối, và bất kỳ giá trị nào bắt đầu bằng `=?base64?`. Mã hóa lại một giá trị trông giống ký tự đánh dấu là cách giúp bên nhận khôi phục đúng văn bản gốc thay vì giải mã nó thành cú pháp vận chuyển.

Boolean hiển thị thành `true` hoặc `false` viết thường. Integer hiển thị theo cơ số 10 và phải nằm trong phạm vi số nguyên an toàn của JavaScript. Các giá trị nằm ngoài phạm vi đó bị từ chối thay vì bị một bên trung gian làm tròn.

### Máy chủ kiểm tra bản sao được phản chiếu

Việc tạo header chỉ là nửa phía máy khách. Tại ranh giới Streamable HTTP, máy chủ phải:

1. tìm các tên `Mcp-Param-*` được nhận diện mà không phân biệt chữ hoa chữ thường của tên header;
2. giải mã đúng dạng ký tự đánh dấu base64 khi nó xuất hiện;
3. so sánh chính xác văn bản đã giải mã với đối số tương ứng trong body JSON;
4. từ chối một header được nhận diện nhưng bị thiếu, trùng lặp, bất ngờ, sai định dạng hoặc không khớp trước khi điều phối.

Việc từ chối là HTTP `400` với mã lỗi JSON-RPC `-32020`. Không đưa giá trị body hoặc dạng header đã mã hóa của nó vào bản ghi kiểm tra. Chỉ ghi lại tên header được nhận diện và danh mục từ chối.

`code/main.py` mô hình hóa trực tiếp ranh giới này. [Bài 09](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-transports) bao quát thứ tự kiểm tra rộng hơn của Streamable HTTP, bao gồm sự khớp của method và phiên bản giao thức.

## Con trỏ phân trang là không trong suốt

Các thao tác liệt kê của MCP dùng phân trang bằng con trỏ. Máy chủ chọn kích thước trang và định dạng con trỏ. Máy khách chỉ có một quyết định:

```python
if result.get("nextCursor") is None:
    break
cursor = result["nextCursor"]
```

Đừng viết thế này:

```python
if not result.get("nextCursor"):
    break
```

Chuỗi rỗng là một con trỏ hợp lệ. Giá trị chân lý sẽ dừng quá sớm.

Máy khách không được giải mã con trỏ, tăng nó, so sánh nó với con trỏ trước để xác định thứ tự, hoặc suy ra số trang. Máy chủ có thể ký con trỏ, gắn nó với một phiên bản catalog, hoặc ánh xạ nó tới trạng thái riêng. Đó là chi tiết triển khai của máy chủ.

Máy chủ mẫu cố ý trả về `""` sau trang đầu tiên. Máy khách phải gửi đúng giá trị đó trong yêu cầu thứ hai. Dấu vết của nó là:

```text
<yêu cầu đầu tiên không có con trỏ>
<yêu cầu thứ hai với con trỏ "">
```

Con trỏ không hợp lệ tạo ra lỗi JSON-RPC tham số không hợp lệ, mã `-32602`.

## Hoàn thành là một bề mặt cấp quyền

`completion/complete` cung cấp gợi ý cho đối số prompt và đối số mẫu tài nguyên. Nó hữu ích cho các biểu mẫu tương tác, nhưng có thể làm lộ các tên mà các phương thức liệt kê thông thường bảo vệ.

Một yêu cầu hoàn thành nêu tên một tham chiếu và đối số đang được hoàn thành:

```json
{
  "method": "completion/complete",
  "params": {
    "ref": {
      "type": "ref/prompt",
      "name": "deployment_review"
    },
    "argument": {
      "name": "environment",
      "value": "st"
    }
  }
}
```

Kết quả trả về tối đa 100 giá trị và có thể báo `total` cùng `hasMore`.

Hãy áp dụng cùng ranh giới cấp quyền được dùng bởi prompt hoặc tài nguyên được tham chiếu. Một nhà phân tích trong mẫu nhận được `development` và `staging`. Chỉ người vận hành mới nhận được `production`.

Hoàn thành cho production cũng cần:

- kiểm tra đầu vào;
- lọc theo người gọi;
- giảm tần suất yêu cầu (debouncing) ở máy khách;
- giới hạn tốc độ ở máy chủ;
- giới hạn số lượng kết quả;
- nhật ký không làm lộ các giá trị gợi ý nhạy cảm.

Hoàn thành là hỗ trợ, không phải cách vượt qua khám phá.

## Hai lớp lỗi

Hãy tách lỗi giao thức khỏi lỗi thực thi công cụ.

Dùng lỗi JSON-RPC khi yêu cầu MCP không thể được điều phối đúng cách:

- tên công cụ không xác định;
- hình dạng yêu cầu sai định dạng;
- thiếu metadata yêu cầu;
- con trỏ không hợp lệ.

Dùng một kết quả công cụ hoàn chỉnh với `isError: true` khi lời gọi đã đến được công cụ và công cụ báo một lỗi có thể xử lý được:

- một nguồn báo cáo không khả dụng;
- một ngày nằm ngoài phạm vi được hỗ trợ;
- một quy tắc kinh doanh từ chối thao tác được yêu cầu.

Mô hình thường có thể sửa một lỗi thực thi công cụ. Chúng không thể sửa một máy chủ đã vi phạm schema đầu ra của chính nó.

Nếu công cụ khai báo schema đầu ra, hãy mô hình hóa lỗi có thể xử lý được bên trong schema đó. Lỗi `route_report` mẫu trả lại vùng được yêu cầu với `accepted: false`, cùng với văn bản lỗi dễ đọc cho người và `isError: true`.

## Xây dựng

`code/main.py` xây dựng cả hai phía của ranh giới bằng thư viện chuẩn của Python.

Máy chủ triển khai:

- kiểm tra metadata MCP cho từng yêu cầu;
- `server/discover` với các khả năng tools và completions;
- phân trang `tools/list` có tính xác định;
- bốn mô tả công cụ, bao gồm một mô tả phải bị từ chối;
- đầu ra có cấu trúc dạng mảng;
- mọi loại khối nội dung công cụ hiện tại;
- một cổng kiểm tra tương đương Streamable HTTP, giải mã các header tham số được nhận diện và trả về HTTP `400` cùng JSON-RPC `-32020` khi không khớp;
- hoàn thành có cấp quyền và giới hạn tốc độ.

Máy khách triển khai:

- chấp nhận mô tả;
- kiểm tra vị trí `x-mcp-header` trên toàn bộ cây và chính sách trường nhạy cảm;
- mã hóa giá trị chính xác dạng ASCII hiển thị thuần hoặc base64 UTF-8;
- vòng lặp con trỏ không trong suốt theo sau chuỗi rỗng;
- kiểm tra đối số và kết quả;
- kiểm tra khối nội dung;
- các sự kiện kiểm tra header chứa tên nhưng không chứa giá trị.

Mô tả cố ý không an toàn là dữ liệu giảng dạy. Nó chứng minh rằng một công cụ bị từ chối không ngăn các công cụ hợp lệ khác tải được.

## Sử dụng

Từ thư mục gốc của kho:

```bash
cd phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/code
python3 main.py
python3 -m unittest discover tests -v
```

Bản demo in ra các công cụ được chấp nhận, mô tả bị từ chối, cả hai yêu cầu phân trang, nội dung mảng có cấu trúc, các loại khối nội dung, tên header được phản chiếu, giá trị có cần mã hóa hay không, trạng thái tương đương HTTP, và các giá trị hoàn thành đã lọc theo người gọi.

## Bài thực hành tương tác

Mở `code/main.py` và tìm `TOOLS`.

1. Đổi `tag_catalog.outputSchema.type` từ `array` thành `object`.
2. Chạy bản demo. Máy khách sẽ từ chối mảng được trả về.
3. Khôi phục schema.
4. Giữ `nextCursor` của trang đầu là `""`, sau đó cho trang cuối trả về `nextCursor: None` thay vì bỏ trường đi.
5. Chạy các kiểm thử và so sánh dấu vết con trỏ.
6. Thêm `x-mcp-header: "Authorization"` vào một thuộc tính chuỗi.
7. Xác nhận việc chấp nhận mô tả từ chối nó trước khi gọi.
8. Thử các giá trị `region` chứa Unicode, xuống dòng, khoảng trắng bao quanh, và văn bản đúng nghĩa `=?base64?SGVsbG8=?=`. Giải mã từng header được phát ra và chứng minh giá trị gốc được bảo toàn chính xác.
9. Chuyển chú thích xuống dưới `oneOf`, `items`, hoặc một định nghĩa `$ref`. Xác nhận từng mô tả bị từ chối kể cả khi nhánh đó không bao giờ được bản demo dùng đến.
10. Xóa header được nhận diện hoặc đổi giá trị đã giải mã của nó. Xác nhận ranh giới HTTP trả về trạng thái `400` và mã JSON-RPC `-32020`.

Mục đích không phải là ghi nhớ một hình dạng JSON. Mà là quan sát từng cổng thất bại tại ranh giới sở hữu nó.

## Bài thực hành mở rộng

Mở rộng bài thực hành hợp đồng với một công cụ `search_evidence`.

Yêu cầu:

1. Schema đầu vào chấp nhận `query`, `limit`, và một trường định tuyến `region` an toàn.
2. Schema đầu ra là một mảng các đối tượng với `uri`, `title`, và `score`.
3. Kết quả bao gồm văn bản tương thích và một liên kết tài nguyên cho mỗi mục.
4. Đối số từ chối các thuộc tính không xác định.
5. `limit` được giới hạn bởi kiểm tra của ứng dụng.
6. Một người gọi không có quyền truy cập một URI sẽ không bao giờ thấy URI đó qua hoàn thành hoặc đầu ra công cụ.
7. Kiểm thử bao gồm một điểm số không tuân thủ, một chú thích header không hợp lệ, và một danh sách hai trang.
8. Kiểm thử giá trị header bao gồm ASCII hiển thị, Unicode, ký tự điều khiển, khoảng trắng, văn bản trông giống ký tự đánh dấu, và cả hai giới hạn số nguyên an toàn của JavaScript.
9. Bộ thử HTTP chấp nhận tên header không phân biệt chữ hoa chữ thường nhưng từ chối các giá trị được nhận diện bị thiếu hoặc không khớp với trạng thái `400` và mã `-32020`.

## Tạo phẩm đi kèm

`outputs/skill-mcp-contract-reviewer.md` là một kỹ năng đánh giá phẳng, có thể tái sử dụng. Hãy đưa cho nó một mô tả công cụ, kết quả mẫu, hành vi phân trang và chính sách hoàn thành. Nó trả về quyết định chấp nhận, kế hoạch kiểm tra kết quả, chính sách header, và các kiểm thử lỗi cụ thể.

## Xác minh

Bài học hoàn tất khi các nhận định sau là đúng:

- `tools/list` trả về cùng thứ tự logic trong các lời gọi lặp lại.
- Máy khách thực hiện yêu cầu thứ hai khi `nextCursor` là `""`.
- Mô tả header nhạy cảm không an toàn bị loại trừ trong khi các công cụ khác vẫn khả dụng.
- Một mảng vượt qua schema đầu ra dạng mảng của nó.
- Một đối tượng không vượt qua cùng schema mảng đó.
- Kết quả lỗi không thể bỏ qua hoặc vi phạm schema đầu ra đã công bố.
- Các khối văn bản, hình ảnh, âm thanh, liên kết tài nguyên và tài nguyên nhúng đều được kiểm tra hợp lệ.
- Các sự kiện kiểm tra header chứa tên và không chứa giá trị.
- ASCII hiển thị thuần vẫn ở dạng thuần; các giá trị Unicode, điều khiển, có đệm, rỗng và trông giống ký tự đánh dấu được mã hóa vòng qua dạng base64 UTF-8 chính xác.
- Các số nguyên được phản chiếu nằm ngoài phạm vi an toàn của JavaScript bị từ chối.
- Các chú thích dưới `oneOf`, `items`, đối tượng lồng nhau, định nghĩa `$ref`, hoặc schema đầu ra bị từ chối trong lúc chấp nhận.
- Tên header được nhận diện không phân biệt chữ hoa chữ thường chỉ vượt qua khi giá trị đã giải mã khớp chính xác với body; bản sao bị thiếu hoặc không khớp tạo ra HTTP `400` và JSON-RPC `-32020`.
- Hoàn thành cho nhà phân tích không bao giờ trả về `production`.
- Một lỗi công cụ dùng `isError: true`; một lời gọi giao thức sai định dạng dùng `error` của JSON-RPC.

## Các chế độ thất bại trong thực tế

| Thất bại | Người học thấy gì | Phản ứng đúng |
|----------|-------------------|---------------|
| Máy khách giả định đầu ra là đối tượng | Mảng hợp lệ bị lỗi hoặc bị bọc ngầm | Kiểm tra theo schema đã công bố mà không chỉ dùng kiểu đối tượng |
| Con trỏ rỗng bị coi là false | Trang cuối biến mất | Tiếp tục bất cứ khi nào `nextCursor` hiện diện và khác null |
| Giá trị nhạy cảm bị phản chiếu | Bí mật xuất hiện trong dữ liệu proxy, WAF hoặc dấu vết | Từ chối mô tả và giữ bí mật trong dữ liệu yêu cầu được bảo vệ |
| Unicode thô hoặc khoảng trắng bị phản chiếu | Gateway và máy chủ gốc bất đồng hoặc giá trị bị chuẩn hóa | Dùng mã hóa ký tự đánh dấu base64 UTF-8 chính xác và so sánh sau khi giải mã |
| Chú thích ẩn trong một nhánh schema | Máy khách bỏ sót metadata định tuyến trong lúc chấp nhận | Duyệt toàn bộ cây schema và chỉ cho phép các thuộc tính trực tiếp cấp cao nhất |
| Số nguyên lớn bị phản chiếu | Bên trung gian JavaScript làm tròn giá trị định tuyến | Từ chối các giá trị nằm ngoài phạm vi số nguyên an toàn của JavaScript |
| Header và body bất đồng | Gateway định tuyến một đích trong khi máy chủ gốc thực thi đích khác | Từ chối trước khi điều phối với HTTP `400` và JSON-RPC `-32020` |
| Schema đầu ra bị bỏ qua | Mã hạ nguồn tiêu thụ cấu trúc hỏng | Kiểm tra trước khi mô hình hoặc ứng dụng sử dụng |
| Liên kết tài nguyên được tin ngay | Người gọi theo một URI không được phép | Cấp quyền lại cho mọi lần đọc tài nguyên |
| Hoàn thành chia sẻ gợi ý toàn cục | Tên người thuê bị ẩn nhưng bị lộ | Lọc theo người gọi, tham chiếu và quyền |
| Chú thích công cụ bị coi là chính sách | Thao tác phá hủy vượt qua xác nhận | Thực thi cấp quyền và phê duyệt bên ngoài chú thích |
| Một công cụ sai định dạng làm hỏng khám phá | Toàn bộ máy chủ trở nên không khả dụng | Từ chối mô tả hỏng và chấp nhận các công cụ hợp lệ độc lập |

## Kết nối với đồ án tổng kết

Đồ án tổng kết Phase 13 cần một gateway có thể hợp nhất các công cụ từ nhiều máy chủ. Bài học này cung cấp lõi chấp nhận của nó.

Dùng tạo phẩm để chấm điểm bốn phần bằng chứng của đồ án tổng kết:

- khám phá phân trang có tính xác định và đầy đủ;
- kiểm tra mô tả trước khi đưa cho mô hình;
- đầu ra có cấu trúc đã kiểm tra cùng các khối nội dung có giới hạn;
- metadata hoàn thành và định tuyến bảo toàn ranh giới cấp quyền.

Đừng tuyên bố tương thích gateway chỉ dựa vào một `tools/call` thành công. Hãy ghi lại mô tả, dấu vết trang, tập công cụ được chấp nhận, tập công cụ bị từ chối, và một kết quả đã được kiểm tra.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|-----------|---------|
| `inputSchema` | Đối tượng JSON Schema định nghĩa các đối số công cụ được chấp nhận |
| `outputSchema` | JSON Schema tùy chọn định nghĩa `structuredContent` |
| `structuredContent` | Bất kỳ giá trị JSON nào được một kết quả công cụ tạo ra |
| Khối nội dung | Văn bản, hình ảnh, âm thanh, liên kết tài nguyên hoặc tài nguyên nhúng có kiểu |
| `x-mcp-header` | Chú thích schema phản chiếu một đối số nguyên thủy vào metadata Streamable HTTP |
| Con trỏ không trong suốt | Token phân trang do máy chủ phát mà máy khách không diễn giải giá trị |
| Tham chiếu hoàn thành | Tên prompt hoặc URI/mẫu tài nguyên đang được hoàn thành đối số |
| Chấp nhận | Quyết định của máy khách đưa ra hoặc từ chối một mô tả đã khám phá |

## Đọc thêm

- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Completion](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/completion)
- [MCP Pagination](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination)
- [MCP Streamable HTTP Parameter Headers](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http#custom-headers-from-tool-parameters)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/skill-evals-packaging-and-portability) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-reliability-cancellation-and-flow-control)
