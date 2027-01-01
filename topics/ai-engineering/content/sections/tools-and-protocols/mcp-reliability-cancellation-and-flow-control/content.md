---
schema: 1
id: mcp-reliability-cancellation-and-flow-control
legacyId: phase-13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control
title: Độ tin cậy, hủy và kiểm soát luồng của MCP
order: 29
numLabel: "29"
durationMin: 120
type: Xây dựng
language: Python
prereq: Phase 13, Bài 09 và Bài 13
summary: Một request ID giúp liên kết một thông điệp. Nó không làm cho tác dụng
  phụ trở nên an toàn, không dừng một worker, và không bảo vệ luồng dữ liệu khỏi
  một consumer chậm.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md
---

## Mục tiêu học tập

- Triển khai tín hiệu hủy đúng cho stdio và Streamable HTTP.
- Giải quyết các race giữa hoàn tất và hủy mà không gửi thông điệp sau khi đã hủy.
- Tách biệt hủy yêu cầu khỏi ngữ nghĩa bền vững của `tasks/cancel`.
- Xây dựng quyết định thử lại dựa trên tác dụng phụ và khóa idempotency tường minh.
- Giới hạn hàng đợi tiến độ trong khi vẫn giữ phản hồi cuối cùng.
- Phục hồi luồng thông qua kết nối lại, lấy lại dữ liệu và backoff có jitter.

## Vấn đề

Con đường suôn sẻ che khuất những lỗi hệ phân tán tốn kém nhất.

Một client gọi một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Server bắt đầu làm việc. Tiến độ đến. Một proxy đệm luồng. Client hết thời gian chờ và ngắt kết nối. Server hoàn tất chậm hơn một mili giây. Client thử lại với một JSON-RPC id mới. Thao tác thay đổi dữ liệu chạy hai lần.

Mọi thành phần đều hoạt động đúng cục bộ. Hệ thống thất bại trên toàn cục.

MCP định nghĩa hành vi của thông điệp và transport, nhưng ứng dụng của bạn vẫn phải chịu trách nhiệm về:

- ngân sách thời gian;
- idempotency nghiệp vụ;
- hàng đợi có giới hạn;
- phân loại thử lại;
- trạng thái task bền vững;
- chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* kết nối lại và lấy lại dữ liệu.

Bài học này đưa các quyết định đó vào một bộ mô phỏng tất định. Không có
sleep, socket hay lỗi ngẫu nhiên. Bạn kiểm soát trực tiếp thứ tự sự kiện hủy.
Một test luồng đồng bộ hóa buộc hai client của sổ cái phải tranh nhau cùng một
khóa idempotency.

## Hủy yêu cầu là đặc thù theo transport

Ý định là giống nhau trên mọi transport: client không còn cần kết quả đang xử lý nữa. Tín hiệu trên đường truyền thì khác.

### stdio

stdio dùng một kênh song hướng dùng chung. Client gửi một thông báo:

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/cancelled",
  "params": {
    "requestId": 41,
    "reason": "User closed the operation"
  }
}
```

Thông báo này kiểu fire-and-forget. Server không phát phản hồi JSON-RPC nào cho nó.

Server nên dừng công việc, giải phóng tài nguyên và tránh gửi phản hồi cho yêu cầu đã bị hủy. Nó có thể bỏ qua thông báo hủy khi yêu cầu không tồn tại, đã hoàn tất hoặc không thể dừng một cách an toàn.

Thông báo hủy sai định dạng, không xác định hoặc đã hoàn tất đều bị bỏ qua. Biến những race đó thành lỗi mới sẽ tạo thêm race.

### Streamable HTTP

Streamable HTTP hiện đại cấp cho mỗi yêu cầu một phản hồi HTTP hoặc luồng phản hồi SSE riêng. Client hủy bằng cách đóng luồng phản hồi của yêu cầu đó.

Không POST `notifications/cancelled` cho một yêu cầu HTTP thông thường. Đóng luồng chính là tín hiệu hủy.

Khi server quan sát thấy việc ngắt kết nối, nó nên dừng công việc và không được gửi thêm thông điệp nào cho yêu cầu đó.

### Hủy do server gửi chỉ có phạm vi hẹp

Server không dùng `notifications/cancelled` để hủy các lời gọi client tùy ý. Trên stdio, hủy do server gửi được dành riêng cho việc chấm dứt một yêu cầu `subscriptions/listen`. Hãy giữ đường đi đó tách biệt với việc hủy yêu cầu client thông thường.

## Hủy là một race

Hai thứ tự sự kiện đều hợp lệ.

### Hủy thắng

```text
request starts
client sends cancellation signal
server marks request cancelled
worker reaches completion
server suppresses the response
```

### Hoàn tất thắng

```text
request starts
worker commits the result
server sends the response
cancellation arrives late
server ignores the late notification
```

Client cũng phải bỏ qua một phản hồi đến muộn cho yêu cầu mà nó đã từ bỏ. Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* mạng khiến không bên nào chứng minh được bên kia đã quan sát sự kiện nào trước.

![Sơ đồ minh họa](assets/mcp-reliability-race.png)

`RequestCoordinator` của bài học lưu một trạng thái kết thúc duy nhất. `complete()` không trả phản hồi sau khi đã hủy. Một thông báo hủy đến muộn không thể thay đổi bản ghi đã hoàn tất.

## Timeout cần hai đồng hồ

Một bộ hẹn giờ không hoạt động duy nhất là không đủ.

Dùng hai giới hạn:

1. **Idle timeout.** Khoảng thời gian yêu cầu được phép không tạo ra hoạt động hữu ích.
2. **Maximum timeout.** Ngân sách thời gian thực tuyệt đối tính từ lúc bắt đầu yêu cầu.

Tiến độ có thể đặt lại đồng hồ idle. Nó không bao giờ được xóa thời hạn tối đa.

```text
start: 0 ms
progress: 400 ms
progress: 800 ms
progress: 1200 ms
idle timeout: 500 ms
maximum timeout: 2000 ms
```

Tại 1500 ms, yêu cầu vẫn đang hoạt động vì tiến độ mới nhất mới chỉ 300 ms tuổi. Tại 2000 ms, thời hạn tối đa hủy nó kể cả nếu một sự kiện tiến độ khác đến tại 1999 ms.

Tiến độ là tùy chọn. Một server có thể chấp nhận một progress token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và không phát cập nhật nào. Không bao giờ biến việc có token thành một timeout vô hạn.

Giá trị tiến độ của MCP phải tăng dần. Thông báo tiến độ dừng sau khi hoàn tất hoặc hủy. Giới hạn tốc độ tiến độ để một worker nhanh không làm ngập transport.

## Hủy yêu cầu không phải `tasks/cancel`

Các cơ chế này giải quyết những vòng đời khác nhau.

| Cơ chế | Mục tiêu | Tín hiệu | Thành công nghĩa là gì |
|-----------|--------|--------|--------------------|
| Hủy yêu cầu trên stdio | Một RPC đang xử lý | `notifications/cancelled` | Client đã từ bỏ yêu cầu; server nên dừng nếu thực tế cho phép |
| Hủy yêu cầu trên HTTP | Một luồng phản hồi đang xử lý | Đóng luồng | Client đã từ bỏ yêu cầu; server nên dừng nếu thực tế cho phép |
| `tasks/cancel` | Một Task bền vững | Yêu cầu MCP thông thường | Server đã xác nhận ý định hủy |

Một kết quả `tasks/cancel` thành công không chứng minh worker đã dừng. Task có thể vẫn ở trạng thái `working` cho đến khi một checkpoint của worker quan sát cờ đó. Công việc có thể hoàn tất trước checkpoint đó.

Không xóa trạng thái task bền vững khi kết nối HTTP đóng. Lý do tạo Task chính là vòng đời của nó sống lâu hơn một yêu cầu và một kết nối.

## Một JSON-RPC ID mới không phải idempotency

JSON-RPC id liên kết yêu cầu với phản hồi. Chúng không xác định một thao tác nghiệp vụ.

Giả sử một client gửi một khoản thu với id `41`, mất phản hồi, và thử lại với id `42`. Server thấy hai thông điệp khác nhau. Nếu không có khóa ứng dụng, nó không thể biết chúng đại diện cho cùng một lần thanh toán.

Khóa idempotency xác định ý định nghiệp vụ:

```json
{
  "name": "charge_account",
  "arguments": {
    "account": "acct-7",
    "cents": 1200,
    "idempotencyKey": "checkout-7"
  }
}
```

Server lưu:

- khóa đó;
- một dấu vân tay của các đối số thao tác;
- kết quả đã cam kết.

Cùng khóa và cùng đối số sẽ trả về kết quả đã lưu. Cùng khóa nhưng đối số khác sẽ bị từ chối. Điều này ngăn việc vô tình dùng lại khóa từ làm thay đổi một thao tác nghiệp vụ khác.

### Ranh giới sổ cái phải nguyên tử và bền vững

Trình tự sau đây không an toàn:

```text
check key
run mutation
store result
```

Hai worker có thể cùng thấy một khóa chưa có và cùng chạy thao tác thay đổi. Một sự cố sau khi có hiệu ứng nhưng trước khi lưu tạo ra cùng sự mơ hồ đó khi thử lại.

Bài học dùng một sổ cái SQLite lưu trên tệp. `BEGIN IMMEDIATE` tuần tự hóa việc kiểm tra khóa, hiệu ứng nghiệp vụ mô phỏng, bộ đếm thực thi và kết quả được lưu vào một giao dịch. Vì vậy hai kết nối sổ cái độc lập tranh nhau cùng khóa sẽ quan sát một kết quả đã cam kết và một lần thực thi. Đóng rồi mở lại sổ cái vẫn giữ bản ghi đó.

Mỗi giá trị trả về được dựng lại từ JSON đã lưu. Caller không bao giờ nhận được đối tượng có thể thay đổi mà sổ cái đang giữ, nên việc sửa một dictionary được trả về không thể làm hỏng kết quả phát lại về sau.

Hiệu ứng nghiệp vụ của bộ mô phỏng là biên lai và bộ đếm thực thi nằm trong cùng giao dịch SQLite đó. Một lệnh thanh toán, triển khai hoặc lời gọi API bên ngoài trong thực tế không trở nên nguyên tử chỉ vì ta ghi vào một bảng cục bộ. Môi trường production cần một giao dịch cơ sở dữ liệu dùng chung bền vững, một transactional outbox, hoặc một nhà cung cấp thượng nguồn thực thi cùng khóa idempotency. Chỉ một khóa tiến trình thì không bảo vệ được nhiều replica hay tồn tại qua khởi động lại.

### Ma trận thử lại

Phân loại việc thử lại trước khi triển khai nó.

| Lớp | Ví dụ | Quy tắc thử lại |
|------|---------|------------|
| An toàn | Đọc tất định không có tác dụng phụ | Thử lại với JSON-RPC id mới sau khi đã hiểu ranh giới thất bại |
| Có điều kiện | Thao tác thay đổi có khóa idempotency bền vững | Thử lại với cùng khóa và cùng đối số |
| Không an toàn | Thao tác thay đổi không có khử trùng nghiệp vụ | Không tự động thử lại; phải đối soát trước |

Các chú thích công cụ như `readOnlyHint` và `idempotentHint` vẫn chỉ là gợi ý không đáng tin. Hợp đồng ứng dụng và cách triển khai server mới quyết định mức an toàn của việc thử lại.

## Backpressure là một phần của tính đúng đắn

Một producer SSE có thể sinh tiến độ nhanh hơn khả năng tiêu thụ của client, proxy hoặc mạng. Một hàng đợi không giới hạn biến sự chậm chạp thành cạn kiệt bộ nhớ.

Dùng hàng đợi có giới hạn và định nghĩa rõ những gì có thể bị mất.

Tiến độ có thể thay thế. Một giá trị tiến độ mới hơn thay thế giá trị cũ hơn cho cùng token. Phản hồi JSON-RPC cuối cùng thì không thể thay thế.

Bộ đệm của bài học áp dụng chính sách này:

1. Gộp các tiến độ liền kề cho cùng token.
2. Bỏ tiến độ cũ nhất khi đầy dung lượng.
3. Đánh dấu luồng cần lấy lại dữ liệu có thẩm quyền.
4. Giữ lại phản hồi cuối cùng.
5. Từ chối trạng thái mà việc giữ phản hồi cuối cùng sẽ phải bỏ một phản hồi cuối khác.

Đây là mất mát có giới hạn kèm phục hồi tường minh. Mất im lặng không phải là một chiến lược.

### Đệm proxy

Một server có thể stream đúng trong khi một reverse proxy giữ các sự kiện trong bộ đệm.

Với phản hồi SSE, hãy gửi:

```http
Content-Type: text/event-stream
Cache-Control: no-cache
X-Accel-Buffering: no
```

Đặc tả Streamable HTTP năm 2026 khuyến nghị `X-Accel-Buffering: no` để các proxy tương thích chuyển sự kiện ngay lập tức.

Với những luồng sống lâu yên ắng, định kỳ phát một chú thích SSE:

```text
:
```

Client bỏ qua các dòng chú thích. Các trung gian thấy có lưu lượng và ít có khả năng đóng một kết nối nhàn rỗi hơn.

Keepalive không phải tiến độ. Không đặt lại idle timeout ngữ nghĩa của một thao tác chỉ vì có một chú thích transport đến.

## Kết nối lại nghĩa là lấy lại dữ liệu

Streamable HTTP hiện đại không hỗ trợ tiếp tục SSE thông qua `Last-Event-ID`.

Sau khi một luồng `subscriptions/listen` bị ngắt:

1. Mở một yêu cầu listen mới với JSON-RPC id mới.
2. Khôi phục bộ lọc đăng ký mong muốn.
3. Lấy lại các công cụ, tài nguyên, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hoặc Task bị ảnh hưởng từ các phương thức có thẩm quyền.
4. Khử trùng trạng thái ứng dụng theo các định danh ổn định.
5. Không phát lại một thao tác thay đổi không an toàn chỉ vì phản hồi của nó bị mất.

Kế hoạch phục hồi trong mẫu đặt tường minh `sendLastEventId` thành false và liệt kê các tài nguyên cần lấy lại.

### Ngăn bầy đàn kết nối lại

Nếu 10.000 client kết nối lại cùng lúc sau đúng một giây, server đang phục hồi sẽ lại sập.

Dùng backoff lũy thừa có jitter và có trần. Bài học tính jitter tất định từ client id và số lần thử để test vẫn tái lập được:

```text
attempt 0: up to 250 ms
attempt 1: up to 500 ms
attempt 2: up to 1000 ms
...
cap: 8000 ms
```

Production có thể dùng ngẫu nhiên an toàn về mật mã hoặc ngẫu nhiên lúc chạy. Bất biến là phân bố, không phải một công thức cụ thể.

## Xây dựng nó

`code/main.py` xây dựng năm thành phần độ tin cậy nhỏ.

### `RequestCoordinator`

- bắt đầu một yêu cầu đang xử lý với thời hạn idle và thời hạn tối đa;
- phát thông báo tiến độ đơn điệu;
- tạo tín hiệu hủy stdio hoặc HTTP đúng;
- bỏ qua thông báo hủy không hợp lệ;
- làm cho các race kết thúc giữa hủy và hoàn tất trở nên tường minh;
- dành riêng việc hủy do server gửi cho các subscription stdio.

### `MutationLedger`

- chứng minh rằng hai JSON-RPC id thực thi hai lần khi không có khóa nghiệp vụ;
- dùng một giao dịch SQLite lưu trên tệp cho việc kiểm tra khóa, hiệu ứng mô phỏng,
  bộ đếm thực thi và cam kết kết quả;
- khử trùng các đối số khớp nhau dưới một khóa idempotency xuyên qua các
  kết nối sổ cái độc lập;
- từ chối một khóa được dùng lại với đối số khác;
- trả về các bản sao phòng thủ và giữ nguyên các bản ghi đã cam kết qua lần mở lại.

### `DurableTaskService`

- xác nhận một yêu cầu hủy;
- giữ task ở trạng thái `working` cho đến một checkpoint của worker;
- minh họa tại sao xác nhận không phải là trạng thái cuối cùng.

### `BoundedSseBuffer`

- gộp hoặc bỏ tiến độ khi chịu áp lực;
- ghi lại rằng cần lấy lại dữ liệu có thẩm quyền;
- không bao giờ bỏ phản hồi cuối cùng.

### Các helper phục hồi

- trả về header SSE an toàn cho proxy và chú thích keepalive;
- tạo kế hoạch kết nối lại và lấy lại dữ liệu;
- rải các lần thử lại bằng backoff lũy thừa tất định kèm jitter.

## Sử dụng nó

Từ thư mục gốc của repository:

```bash
cd phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/code
python3 main.py
python3 -m unittest discover tests -v
```

Bản demo chạy cả hai phía của race trung tâm, thực thi một thao tác thay đổi
được khử trùng bằng giao dịch trong một sổ cái lưu trên tệp tạm, làm quá tải
một bộ đệm tiến độ có giới hạn, và cho thấy một Task bền vững chuyển từ hủy
đã được xác nhận sang hủy đã được worker quan sát.

## Phòng thí nghiệm tương tác

Chạy bốn thứ tự sự kiện mà không cần thêm sleep.

1. Bắt đầu yêu cầu `A`, hủy nó, rồi gọi `complete()`.
2. Bắt đầu yêu cầu `B`, hoàn tất nó, rồi gửi thông báo hủy.
3. Bắt đầu yêu cầu `C`, phát tiến độ trước mỗi thời hạn idle, rồi vượt quá thời hạn tối đa.
4. Bắt đầu yêu cầu `D` qua Streamable HTTP và đóng luồng phản hồi của nó.

Ghi lại cho mỗi kịch bản:

- trạng thái kết thúc của yêu cầu;
- liệu có phản hồi cuối cùng hay không;
- tín hiệu hủy được đặt trên đường truyền;
- sự kiện nào client nên bỏ qua.

Sau đó đổi `D` sang stdio. Thao tác vẫn giống hệt, nhưng tín hiệu hủy phải thay đổi.

## Phòng thí nghiệm thực hành

Thêm một thao tác thay đổi `reserve_inventory` vào `MutationLedger`.

Yêu cầu:

1. Khóa ràng buộc SKU, số lượng, tenant và tên thao tác.
2. Một lần thử lại với cùng khóa và cùng đối số trả về lần giữ hàng đầu tiên.
3. Một lần thử lại với số lượng đã thay đổi thất bại mà không tạo thêm lần giữ hàng nào.
4. Một lần thực thi đã cam kết nhưng mất phản hồi có thể được đối soát theo khóa.
5. Kết quả không ghi lại dữ liệu bí mật hay thanh toán nào.
6. Tự động thử lại bị tắt khi client không cung cấp khóa.
7. Thêm một lần ngắt subscription mô phỏng và lấy lại bản ghi kho trước khi quyết định làm gì tiếp theo.
8. Bắt đầu hai kết nối sổ cái tại một rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* và gửi cùng khóa một cách
   đồng thời. Khẳng định chỉ có một lần giữ hàng được cam kết.
9. Sửa đối tượng giữ hàng đầu tiên được trả về. Phát lại khóa và chứng minh
   kết quả đã lưu không thay đổi.
10. Đóng rồi mở lại tệp sổ cái, sau đó đối soát lần giữ hàng theo khóa.

Hãy giữ phòng thí nghiệm trung thực: nếu kho hàng nằm ở một dịch vụ khác, hãy giải thích liệu dịch vụ đó có chấp nhận cùng khóa idempotency hay không, hoặc liệu một transactional outbox có bắc cầu từ cam kết cục bộ sang hiệu ứng từ xa hay không.

## Sản phẩm bàn giao

`outputs/skill-mcp-reliability-reviewer.md` là một skill đánh giá độ tin cậy gọn. Hãy đưa cho nó một thao tác MCP, transport, chính sách timeout, hành vi thử lại, chính sách hàng đợi và kế hoạch phục hồi. Nó trả về một bảng race, phân loại thử lại, ranh giới idempotency, các kiểm tra kiểm soát luồng và các fixture thất bại.

## Xác minh nó

Bài học hoàn tất khi những phát biểu sau đây đúng:

- Hủy trên stdio gửi `notifications/cancelled` và không nhận phản hồi nào.
- Hủy trên Streamable HTTP đóng luồng yêu cầu và không gửi POST hủy nào.
- Hủy trước hoàn tất loại bỏ phản hồi cuối cùng.
- Hoàn tất trước hủy giữ lại phản hồi và bỏ qua thông báo hủy muộn.
- Tiến độ có thể đặt lại idle timeout nhưng không bao giờ đặt lại maximum timeout.
- Chỉ một JSON-RPC id mới sẽ thực thi lại thao tác thay đổi.
- Một khóa idempotency và các đối số giống hệt thực thi một lần dưới một race
  đồng thời hai kết nối.
- Một bản ghi đã cam kết tồn tại qua lần mở lại và phát lại trả về một bản sao phòng thủ.
- Việc sửa một kết quả được trả về không thể làm thay đổi kết quả đã lưu.
- Bộ đệm có giới hạn giữ trong dung lượng và bảo toàn phản hồi cuối cùng.
- Kết nối lại dùng yêu cầu mới, không gửi `Last-Event-ID`, và lấy lại trạng thái bị ảnh hưởng.
- Xác nhận `tasks/cancel` để task ở trạng thái chưa kết thúc cho đến khi worker quan sát nó.

## Các chế độ thất bại trong production

| Lỗi | Triệu chứng quan sát được | Phản ứng đúng |
|---------|--------------------|------------------|
| Client HTTP POST thông báo hủy | Server và client bất đồng về vòng đời yêu cầu | Đóng luồng phản hồi SSE của yêu cầu |
| Server phản hồi sau khi đã chấp nhận hủy | Client nhận kết quả muộn vô dụng | Dừng công việc và loại bỏ các thông điệp tiếp theo khi hủy thắng |
| Tiến độ đặt lại mọi thời hạn | Công việc treo sống mãi | Giữ một maximum timeout tuyệt đối riêng |
| RPC id mới được coi là khử trùng | Khoản thu, triển khai hoặc xóa chạy hai lần | Thêm khóa idempotency ứng dụng bền vững |
| Kiểm tra khóa và hiệu ứng tách rời | Các worker đồng thời đều thấy khóa chưa có | Cam kết yêu cầu khóa, bản ghi hiệu ứng và kết quả một cách nguyên tử |
| Sổ cái trong bộ nhớ dùng xuyên replica | Khởi động lại hoặc worker khác quên các cam kết trước | Dùng lưu trữ dùng chung bền vững hoặc idempotency thượng nguồn |
| Trả trực tiếp kết quả có thể thay đổi đã lưu | Caller sửa đổi làm hỏng các lần phát lại sau | Tuần tự hóa kết quả đã cam kết và trả về bản sao phòng thủ |
| Khóa dùng lại với đối số đã thay đổi | Một khóa bí danh cho hai ý định nghiệp vụ | Lưu và so sánh dấu vân tay đối số |
| Hàng đợi tiến độ không giới hạn | Bộ nhớ tăng theo consumer chậm | Gộp và bỏ tiến độ có thể thay thế trong một giới hạn |
| Phản hồi cuối cùng bị bỏ dưới áp lực | Client không thể biết kết quả yêu cầu | Dành dung lượng hoặc loại tiến độ, không bao giờ loại phản hồi cuối cùng |
| Proxy đệm SSE | Tiến độ đến thành từng đợt hoặc sau timeout | Tắt đệm và cấu hình timeout proxy tương thích |
| Giả định `Last-Event-ID` | Client tiếp tục từ trạng thái server không hỗ trợ | Kết nối lại với yêu cầu mới và lấy lại dữ liệu |
| Mọi client kết nối lại ngay lập tức | Việc phục hồi tạo ra một sự cố khác | Dùng backoff lũy thừa có trần kèm jitter |
| Coi xác nhận task là hủy cuối cùng | Worker vẫn chạy sau khi UI báo đã dừng | Poll Task cho đến khi có trạng thái kết thúc |

## Liên hệ với đồ án capstone

Đồ án capstone về hệ sinh thái công cụ nên coi độ tin cậy là bằng chứng thực thi được, chứ không phải một đoạn văn trong sơ đồ kiến trúc.

Yêu cầu những sản phẩm bàn giao sau:

- một bản ghi race hủy cho mỗi transport;
- một bảng thử lại cho mọi thao tác thay đổi được phơi ra;
- một bản ghi khóa idempotency và fixture không khớp;
- một bản ghi đồng thời cùng khóa, một kiểm tra mở lại và một kiểm tra bí danh thao tác thay đổi;
- một kết quả quá tải bộ đệm có giới hạn;
- header SSE cho reverse proxy và chính sách idle;
- một kế hoạch kết nối lại nêu tên các phương thức lấy lại dữ liệu có thẩm quyền;
- một dấu vết hủy Task bền vững khi capstone dùng Task.

Một yêu cầu màu xanh trong tiến trình cục bộ chỉ chứng minh con đường suôn sẻ. Capstone sẵn sàng cho production khi phản hồi bị mất, hủy muộn, consumer chậm và bầy đàn kết nối lại đều có kết quả tất định.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------|
| Hủy yêu cầu | Từ bỏ một yêu cầu MCP đang xử lý |
| Race hủy | Sự cạnh tranh giữa sự kiện hoàn tất kết thúc và sự kiện hủy |
| Idle timeout | Giới hạn tính từ hoạt động hữu ích gần nhất của yêu cầu |
| Maximum timeout | Giới hạn tuyệt đối tính từ lúc bắt đầu yêu cầu, không bị tiến độ ảnh hưởng |
| Khóa idempotency | Định danh ứng dụng khử trùng một ý định nghiệp vụ |
| Sổ cái nguyên tử | Ranh giới bền vững cam kết yêu cầu khóa, bản ghi hiệu ứng và kết quả như một đơn vị |
| Backpressure | Kiểm soát áp dụng khi producer nhanh hơn consumer |
| Gộp tiến độ | Thay tiến độ cũ hơn bằng một giá trị mới hơn có thẩm quyền |
| Lấy lại dữ liệu | Đọc lại trạng thái hiện tại sau một khoảng hụt luồng |
| Jitter | Biến thiên có chủ ý để rải các lần thử lại theo thời gian |

## Đọc thêm

- [MCP Cancellation](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation)
- [MCP Progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [MCP Tasks Extension](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-tool-contracts-and-content) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-registry-supply-chain-and-drift)
