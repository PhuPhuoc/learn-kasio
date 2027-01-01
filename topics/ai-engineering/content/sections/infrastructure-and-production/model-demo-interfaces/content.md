---
schema: 1
id: model-demo-interfaces
legacyId: phase-17-infrastructure-and-production/29-model-demo-interfaces
title: Giao diện demo model — Từ một hàm đến ứng dụng có thể chia sẻ
order: 29
numLabel: "29"
durationMin: 90
type: Thực hành
language: Python (thư viện chuẩn, có ví dụ Gradio và Streamlit tùy chọn)
prereq: Phase 11 · 13 (Xây ứng dụng LLM sản xuất), Phase 17 · 08 (Chỉ số suy
  luận), Phase 17 · 19 (AI gateway).
summary: Demo model có một hợp đồng gồm đầu vào, lời gọi model và đầu ra. Hãy
  đặt giới hạn cho từng phần trước khi chia sẻ liên kết.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/29-model-demo-interfaces/docs/en.md
---

## Mục tiêu học tập

- Viết hợp đồng cho đầu vào, lời gọi model và đầu ra của demo, với giới hạn cho từng phần.
- Dùng thư viện chuẩn để dựng ứng dụng HTTP có trang HTML, endpoint JSON và endpoint Server-Sent Events.
- Kiểm tra đầu vào theo chi phí tăng dần và trả lỗi JSON có hướng xử lý cho người dùng.
- Bảo vệ demo bằng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bucket theo client, hạn mức sử dụng theo ngày và access token tùy chọn.
- Ghi log yêu cầu mà không lưu nội dung đầu vào hoặc địa chỉ client trực tiếp.
- So bản dùng thư viện chuẩn với hai framework và nêu các dấu hiệu cần nâng demo thành sản phẩm.

## Vấn đề

Model chạy tốt trong notebook. Người review muốn thử mười đầu vào, một khách hàng muốn xem kết quả trên điện thoại. Cả hai cần một giao diện thay cho notebook.

Một ô notebook thường thiếu giới hạn đầu vào và phần hiển thị tiến trình. Lỗi là stack trace dành cho người viết code. Nó cũng chạy bằng thông tin xác thực và ngân sách của bạn. Nếu đặt ô đó sau URL công khai mà chưa thêm các kiểm soát, có thể gặp:

- Người dùng dán tài liệu 40.000 ký tự. Lời gọi model chạy một phút rồi dừng bằng stack trace.
- Script gửi 500 yêu cầu trong một phút. Mỗi yêu cầu tính phí một lượt gọi.
- Trang để trống tám giây khiến người dùng bấm lại bốn lần.
- Log server giữ toàn bộ dữ liệu đầu vào, gồm cả số tài khoản của khách hàng.

Bài dùng ít code để xử lý các vấn đề này với thư viện chuẩn Python. Sau đó dựng lại bằng hai framework phổ biến để so phần việc mỗi framework tự lo.

## Khái niệm

### Demo là một hợp đồng

Demo gồm đầu vào người dùng được phép gửi, lời gọi model biến đầu vào thành kết quả, và đầu ra người dùng nhìn thấy gồm cả lỗi.

| Phần | Câu hỏi cần trả lời | Câu trả lời trong bài |
| --- | --- | --- |
| Đầu vào | Kiểu gì, độ dài bao nhiêu, cho phép ký tự nào? | Chuỗi 1–500 ký tự, không có ký tự điều khiển |
| Lời gọi model | Một lượt mất bao lâu và tốn bao nhiêu? | Model demo đếm từ khóa, chạy dưới một mili giây và không phát sinh phí API |
| Đầu ra | Thấy gì khi thành công hoặc thất bại? | Nhãn, điểm và câu trả lời, hoặc lỗi JSON có gợi ý |

Trong demo, server áp giới hạn từng phần cho mọi client. Các bước chạy theo chi phí tăng dần. Yêu cầu sai dừng ở cổng đầu tiên không đạt. Lời gọi model đặt cuối vì có thể phát sinh phí.

```mermaid
flowchart TD
    P["Form HTML hoặc HTTP client"] --> S{"Kích thước body hợp lệ?"}
    S -->|Có| D["Đọc body theo giới hạn và timeout"] --> A{"Access token hợp lệ nếu được bật?"}
    A -->|Có| B{"Client còn token?"}
    B -->|Có| V{"JSON và đầu vào hợp lệ?"}
    V -->|Có| C{"Còn hạn mức ngày?"}
    C -->|Có| M["Gọi model"] --> R["Trả JSON hoặc SSE"]
    S -->|411, 400 hoặc 413| E["Trả lỗi JSON có hướng xử lý"]
    D -->|408| E
    A -->|401| E
    B -->|429| E
    V -->|400, 415 hoặc 422| E
    C -->|503| E
```

### Kiểm tra trước khi chạy model

Trang có thể kiểm đầu vào trước khi gửi. Thuộc tính `maxlength` và `required` của vùng nhập cho phản hồi tức thì. Client có thể gửi HTTP trực tiếp, nên server áp lại các điều kiện.

Xếp kiểm tra phía server từ rẻ đến đắt:

1. Đọc `Content-Length`. Từ chối body vượt giới hạn trước khi đọc hết.
2. Phân tích JSON và yêu cầu body là một object.
3. Kiểm từng trường. Từ chối chữ rỗng, quá dài hoặc có ký tự điều khiển.
4. Chỉ dùng ngân sách model cho yêu cầu đã qua hết.

| Kiểm tra không đạt | Trạng thái HTTP | Mã lỗi |
| --- | --- | --- |
| Thiếu `Content-Length` | 411 Length Required | `length_required` |
| `Content-Length` không phải số hợp lệ | 400 Bad Request | `bad_length` |
| Body vượt 4.096 byte | 413 Content Too Large | `body_too_large` |
| Body dừng trước khi đủ byte như công bố | 408 Request Timeout | `request_timeout` |
| Kiểu nội dung khác JSON | 415 Unsupported Media Type | `unsupported_media_type` |
| Body không phải JSON object | 400 Bad Request | `bad_json` |
| Thiếu văn bản, văn bản rỗng, quá dài hoặc có ký tự điều khiển | 422 Unprocessable Content | `missing_text`, `empty_text`, `text_too_long`, `control_characters` |

RFC 9110 định nghĩa những mã và tên trạng thái này.

Ví dụ là một phần thiết kế đầu vào. Nó giúp người dùng hiểu định dạng và cho reviewer một phép thử một cú bấm. Chọn một ví dụ mỗi nhóm đầu ra. Demo có tích cực, tiêu cực và trung tính.

### Cho người dùng thấy model đang xử lý

Lượt gọi có thể mất vài giây. Nếu trang không phản hồi, người dùng khó phân biệt xử lý chậm với ứng dụng hỏng, và có thể bấm lần nữa làm phát sinh yêu cầu trả phí.

Trang cho bốn tín hiệu:

- Vô hiệu hóa nút gửi khi yêu cầu đang chạy.
- Hiện thời gian đã qua, cập nhật mỗi 100 ms.
- Hiện thời gian đến token đầu khi token đầu xuất hiện.
- Hiện tổng thời gian khi xong.

[Bài 08 về chỉ số suy luận](/topics/ai-engineering/sections/infrastructure-and-production/lessons/inference-metrics-goodput) dùng TTFT như số đo của hệ phục vụ. Demo đo tương ứng ở trình duyệt để người dùng thấy thời gian chờ thực từ trang.

### Gửi đầu ra theo luồng

Model ngôn ngữ tạo câu trả lời dần qua các token. Gửi token sớm cho phép người dùng bắt đầu đọc trước khi model hoàn tất.

Server-Sent Events (SSE) dùng Content-Type `text/event-stream`. Mỗi sự kiện có các dòng `event:` và `data:` rồi một dòng trống. Xem chuẩn HTML của WHATWG.

```text
event: token
data: {"index":0,"text":"Label:"}

event: token
data: {"index":1,"text":" positive."}

event: done
data: {"label":"positive","score":1.0,"tokens":11}
```

Trình duyệt có `EventSource` cho SSE nhưng giao diện này dùng GET. Đưa nội dung đầu vào lên URL khiến server hoặc proxy có thể ghi nó vào access log. Demo dùng POST với JSON body, nhận response bằng `fetch()` và `response.body.getReader()`, rồi tự phân tích định dạng sự kiện.

Server gửi HTTP 200 trước token đầu. Khi model hỏng sau đó, trạng thái HTTP đã gửi không đổi được. Server gửi sự kiện `error` trong luồng để trang hiển thị sự cố.

Trong [bài ứng dụng LLM sản xuất của Phase 11](/topics/ai-engineering/sections/llm-engineering/lessons/production-app), framework đã thực hiện SSE. Bài này viết giao thức bằng tay để đọc từng dòng.

### Viết lỗi giúp người dùng xử lý

Thông báo lỗi nêu chuyện gì xảy ra và người dùng có thể làm gì tiếp. Stack trace chỉ hữu ích cho việc chẩn đoán nội bộ.

Mọi lỗi của demo dùng cùng dạng JSON:

```json
{
  "error": {
    "code": "text_too_long",
    "message": "The text has 812 characters. The limit is 500.",
    "hint": "Shorten the text to 500 characters or fewer.",
    "request_id": "a8f3c2b435e3"
  }
}
```

- `code` là mã ổn định để client và test đối chiếu.
- `message` diễn đạt tình trạng, kèm con số cần thiết.
- `hint` chỉ một hành động tiếp theo.
- `request_id` nối báo lỗi người dùng với bản ghi server.

RFC 9457 định nghĩa định dạng problem details cho lỗi HTTP API. Demo dùng dạng nhỏ hơn cho cùng mục tiêu. Với API được các đội khác gọi, xem chuẩn RFC 9457.

### Chia sẻ demo công khai an toàn

Người gửi yêu cầu có thể thay đổi khi link được chia sẻ. Đặt một biện pháp cho mỗi rủi ro:

| Rủi ro | Cách demo kiểm soát | Khi phục vụ phạm vi lớn hơn |
| --- | --- | --- |
| Một client gửi quá nhiều | Token bucket theo client, 429 và `Retry-After` | Giới hạn theo người dùng sau đăng nhập |
| Người lạ tìm thấy liên kết | Access token tùy chọn trong header `Authorization` | SSO qua nhà cung cấp danh tính |
| Tổng chi phí không có trần | Hạn mức ngày, 503 và `Retry-After` | Trần chi tiêu và cảnh báo ở nhà cung cấp |
| Đầu vào quá lớn hoặc bất thường | Giới hạn byte, ký tự và kiểm ký tự điều khiển | Kiểm duyệt nội dung đầu vào và đầu ra |
| Log giữ đầu vào riêng tư | Chỉ ghi độ dài và mã băm có khóa của client | Thời hạn lưu và quyền đọc log |

Token bucket có dung lượng tối đa cho burst và tốc độ nạp lại cho tải dài hạn. Mỗi yêu cầu dùng một token, xô nạp dần tới dung lượng tối đa:

```text
tokens = min(capacity, tokens + refill_rate * seconds_since_last_request)
accept the request if tokens >= 1, then subtract 1
```

Khi xô hết, server trả `429 Too Many Requests`. RFC 6585 cho phép thêm header `Retry-After`. Demo luôn thêm số giây tới token mới. Trang đọc header và khóa nút gửi trong thời gian đó.

Demo dùng IP client làm khóa xô. Sau reverse proxy, nếu chỉ nhìn IP kết nối, người dùng có thể dùng chung một xô mang địa chỉ proxy. Chỉ nhận địa chỉ chuyển tiếp từ proxy do bạn kiểm soát và xác minh, để client bên ngoài không tự khai một địa chỉ khác.

[Bài AI gateway](/topics/ai-engineering/sections/infrastructure-and-production/lessons/ai-gateways) dùng cùng nguyên tắc để giới hạn theo tenant. Rate limit kiểm từng client. Một trăm client dưới ngưỡng riêng vẫn có thể tiêu toàn bộ ngân sách. Hạn mức sử dụng cộng lượt gọi model của mọi client trong ngày rồi từ chối khi đủ.

`http.server` mặc định ghi địa chỉ client và dòng request ra stderr. Input trong URL có thể lọt vào log. Demo thay bản ghi mặc định bằng một dòng gồm tuyến, trạng thái, mã lỗi, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và độ dài input. Địa chỉ client được chuyển sang mã băm có khóa để thống kê theo client mà không lưu địa chỉ trực tiếp. Trang thông báo rõ server giữ độ dài thay cho nội dung.

### Khi demo thành sản phẩm

Một demo phục vụ người đã biết, phiên ngắn và một tiến trình. Các dấu hiệu cần nâng cấp:

- Người ngoài đội dùng hằng tuần.
- Có người yêu cầu cam kết uptime hoặc báo sự cố.
- Người dùng muốn đăng nhập, lưu hoặc xem lại kết quả.
- Phí model mỗi tuần có mục riêng trong ngân sách.
- Đầu vào có dữ liệu chịu hợp đồng hoặc quy định.

| Thuộc tính | Demo | Sản phẩm |
| --- | --- | --- |
| Người dùng | Đã biết, phiên ngắn | Người ngoài đội và dùng hằng ngày |
| Trạng thái | Không lưu trạng thái người dùng | Tài khoản, lịch sử, kết quả đã lưu |
| Tính sẵn sàng | Nỗ lực tối đa, một tiến trình | Mục tiêu bằng văn bản, replica và người trực |
| Kiểm soát chi phí | Một hạn mức ngày | Quota và phí theo người dùng |
| Observability | Một dòng log mỗi request | Trace, metric và cảnh báo |

Khi có các dấu hiệu đó, chuyển lên stack ứng dụng LLM sản xuất ở Phase 11. Stack thêm xác thực, fallback model, truy vết và thống kê phí theo người dùng.

![Token bucket theo client và hạn mức dùng model](assets/29-model-demo-interfaces.png)

## Thực hành xây dựng

Code trong [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/model-demo-interfaces/code/main.py) chạy bằng thư viện chuẩn. Chạy tự kiểm thử trước:

```bash
python3 code/main.py
```

Tự kiểm tra validator, token bucket, định dạng stream và HTTP thật. Chương trình mở server ở một cổng trống, gửi ba yêu cầu, dừng server rồi thoát. Khi cần mở trình duyệt, chạy:

```bash
python3 code/main.py --serve
```

Mở `http://127.0.0.1:8000`. Nhấn Ctrl+C để dừng server.

### Bước 1 · Lời gọi model

Model minh họa đếm từ khóa để gắn nhãn tích cực, tiêu cực hoặc trung tính. Model cũng nhả từng token của một câu trả lời ngắn.

```python
def classify(text):
    words = WORD_RE.findall(text.lower())
    positive = sum(1 for word in words if word in POSITIVE)
    negative = sum(1 for word in words if word in NEGATIVE)
    score = (positive - negative) / max(1, positive + negative)
    if score > 0:
        label = "positive"
    elif score < 0:
        label = "negative"
    else:
        label = "neutral"
    return {"label": label, "score": round(score, 3), "positive_cues": positive,
            "negative_cues": negative, "words": len(words)}


def generate(text):
    result = classify(text)
    reply = (
        f"Label: {result['label']}. Positive cues: {result['positive_cues']}. "
        f"Negative cues: {result['negative_cues']}. Words read: {result['words']}."
    )
    parts = reply.split(" ")
    yield parts[0]
    for part in parts[1:]:
        yield " " + part
```

Có thể đặt model cục bộ hoặc lời gọi API bên trong `generate`. Giữ hợp đồng nhận chuỗi và sinh token. Validator, hạn mức và giao diện tiếp tục dùng cùng hợp đồng.

### Bước 2 · Kiểm tra và phản hồi lỗi

Dùng một lớp ngoại lệ giữ mã HTTP, mã lỗi ổn định, thông điệp, gợi ý và header phản hồi tùy chọn.

```python
class DemoError(Exception):
    def __init__(self, status, code, message, hint, headers=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.hint = hint
        self.headers = dict(headers or {})


def validate_text(payload, max_chars=MAX_CHARS):
    if "text" not in payload:
        raise DemoError(422, "missing_text", 'The field "text" is missing.', 'Add a "text" field with your input.')
    text = payload["text"]
    if not isinstance(text, str):
        raise DemoError(422, "text_not_string", 'The field "text" is not a string.', "Send the input as a string.")
    text = text.strip()
    if not text:
        raise DemoError(422, "empty_text", "The text is empty.", "Type a sentence or pick an example.")
    if len(text) > max_chars:
        raise DemoError(422, "text_too_long", f"The text has {len(text)} characters. The limit is {max_chars}.",
                        f"Shorten the text to {max_chars} characters or fewer.")
    if CONTROL_RE.search(text):
        raise DemoError(422, "control_characters", "The text contains control characters.",
                        "Remove the hidden characters, then send the text again.")
    return text
```

Validator bỏ khoảng trắng đầu cuối, nên chuỗi chỉ gồm khoảng trắng bị từ chối vì rỗng và nhận gợi ý nhập câu. `check_body_size` và `parse_json_body` áp dụng cùng mẫu cho các trường hợp 411, 413, 415 và 400. `error_body` chuyển bất kỳ `DemoError` thành cấu trúc JSON của phần khái niệm.

### Bước 3 · Token bucket

```python
class TokenBucket:
    def __init__(self, capacity, refill_per_second, now):
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        if refill_per_second <= 0:
            raise ValueError("refill_per_second must be positive")
        self.capacity = float(capacity)
        self.refill_per_second = float(refill_per_second)
        self.tokens = float(capacity)
        self.updated = now

    def take(self, now, cost=1.0):
        elapsed = max(0.0, now - self.updated)
        self.tokens = min(self.capacity, self.tokens + elapsed * self.refill_per_second)
        self.updated = now
        if self.tokens >= cost:
            self.tokens -= cost
            return 0.0
        return (cost - self.tokens) / self.refill_per_second
```

`take` trả 0.0 khi nhận yêu cầu. Nếu từ chối, trả số giây cần đợi đủ token. Server làm tròn lên rồi đặt `Retry-After`.

`RateLimiter` giữ một xô mỗi client trong `OrderedDict`. Khóa đồng bộ bảo vệ cấu trúc vì `ThreadingHTTPServer` xử lý mỗi yêu cầu trên một thread. Khi vượt `max_clients`, bỏ client có lượt gọi cũ nhất. Client bị bỏ nhận xô mới đầy khi quay lại. Đặt `max_clients` trên số client hoạt động dự kiến.

Limiter nhận tham số `clock`. Test truyền `FakeClock` để mô phỏng thời gian tiến mười giây mà không ngủ. `UsageCap` dùng chung mẫu đồng hồ, đếm lượt trong cửa sổ cố định 86.400 giây và khi đầy trả thời gian tới cửa sổ tiếp theo.

### Bước 4 · Luồng sự kiện

```python
def sse_event(event, data):
    payload = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    return f"event: {event}\ndata: {payload}\n\n".encode("utf-8")


def stream_events(text, generate_fn=generate, delay=0.0, sleep=time.sleep):
    count = 0
    try:
        for token in generate_fn(text):
            yield sse_event("token", {"index": count, "text": token})
            count += 1
            if delay:
                sleep(delay)
    except Exception:
        yield sse_event("error", MODEL_ERROR)
        return
    result = classify(text)
    yield sse_event("done", {"label": result["label"], "score": result["score"], "tokens": count})
```

`json.dumps` biểu diễn xuống dòng trong chuỗi bằng hai ký tự `\n`. Nhờ đó mỗi sự kiện có một dòng dữ liệu chứa JSON, không có xuống dòng thô phá khung sự kiện.

Generator bắt lỗi model rồi gửi sự kiện `error` vì server đã gửi dòng trạng thái. Tham số `delay` và `sleep` làm demo chậm đủ để thấy token trong browser, đồng thời cho phép test chạy nhanh.

### Bước 5 · Trình xử lý yêu cầu

`DemoHandler` kế thừa `BaseHTTPRequestHandler`. Trình xử lý POST chạy các phép kiểm theo thứ tự ở phần khái niệm.

```python
def do_POST(self):
    app = self.server.app
    request_id = uuid.uuid4().hex[:12]
    client_id = self.client_address[0]
    started = time.perf_counter()
    route = self.path if self.path in self.routes else "other"
    status, code, chars = 200, None, 0
    try:
        declared = self.headers.get("Content-Length")
        try:
            if route == "other":
                raise DemoError(404, "not_found", "This endpoint does not exist.",
                                "Send requests to /api/predict or /api/stream.")
            size = check_body_size(declared, app.config.max_body_bytes)
        except DemoError:
            self.drain(int(declared) if declared and declared.isdigit() else 0)
            raise
        try:
            body = self.rfile.read(size)
        except TimeoutError:
            self.close_connection = True
            raise DemoError(408, "request_timeout", "The request body did not arrive in time.",
                            "Send the request again with the full body.") from None
        app.admit(client_id, self.headers.get("Authorization"))
        text = app.read_text(self.headers.get("Content-Type"), body)
        chars = len(text)
        app.charge()
        if route == "/api/predict":
            self.send_json(200, predict(text), request_id)
        else:
            code = self.send_stream(text, request_id)
    except DemoError as err:
        status, code = err.status, err.code
        self.send_error_json(err, request_id)
    except TimeoutError:
        status, code = 408, "request_timeout"
        self.close_connection = True
    except Exception:
        status, code = 500, "internal_error"
        self.send_error_json(DemoError(500, "internal_error", "The server failed on this request.",
                                       "Try again. Quote the request id if you report the problem."), request_id)
    finally:
        latency_ms = (time.perf_counter() - started) * 1000
        app.log.record(request_id, route, client_id, status, chars, latency_ms, code)
```

Handler kiểm độ dài rồi đọc body trong giới hạn và thời hạn đã đặt. Sau đó `admit` kiểm access token và token bucket trước khi phân tích JSON. `charge` kiểm hạn mức ngày sau khi đầu vào hợp lệ và trước khi gọi model. Mỗi yêu cầu ghi một dòng log trong `finally`, kể cả bị từ chối. Log giữ `route` đã biết thay cho path gốc vốn có thể kèm query chứa dữ liệu người dùng.

Bốn chi tiết dễ bỏ sót:

- `timeout = 10` áp thời hạn đọc nếu client ngừng gửi. Client báo trước 100 byte rồi gửi 10 sẽ không thể giữ một thread mãi. Handler trả 408 JSON cùng request ID rồi đóng kết nối. Nếu đã stream, timeout chỉ đóng kết nối vì trạng thái HTTP đã gửi.
- `log_message` trả về trực tiếp để bỏ dòng log mặc định có địa chỉ và dòng request.
- `drain` đọc bỏ tối đa 64 KiB của body bị từ chối. RFC 1122 mô tả TCP reset khi đóng kết nối còn dữ liệu chưa đọc trong một số trường hợp. Nếu xảy ra, client có thể bỏ lỡ lỗi 413.
- `send_stream` bắt `BrokenPipeError` và đóng generator khi tab đã đóng, làm model giả cục bộ dừng. Khi nối API thật, việc ngừng CPU, GPU hoặc tính phí còn tùy cơ chế hủy ở phía cung cấp.

`BaseHTTPRequestHandler` mặc định dùng HTTP/1.0, nên kết thúc body stream bằng cách đóng kết nối. Với HTTP/1.1, dùng truyền chunked hoặc cơ chế đóng khung phù hợp của máy chủ.

### Bước 6 · Trang web

`render_page` trả một tài liệu HTML chứa style và script nội tuyến, không tải font, script hay ảnh ngoài. Script đọc luồng như sau:

```javascript
const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = "";
while (true) {
  const chunk = await reader.read();
  if (chunk.done) { break; }
  buffer += decoder.decode(chunk.value, { stream: true });
  let cut = buffer.indexOf("\n\n");
  while (cut >= 0) {
    const frame = parseFrame(buffer.slice(0, cut));
    buffer = buffer.slice(cut + 2);
    cut = buffer.indexOf("\n\n");
    if (frame.event === "token") { output.textContent += frame.data.text; }
  }
}
```

Một chunk mạng có thể dừng giữa sự kiện. Reader giữ phần chưa đủ trong `buffer` tới khi gặp dòng trống.

Trang dùng `textContent` cho đầu ra model. Đầu ra là văn bản chưa đáng tin. Nếu chèn bằng `innerHTML`, phần tử có thuộc tính `onerror` có thể thực thi code trong trình duyệt.

Server gửi `Content-Security-Policy` với `default-src 'none'` và cho phép đúng script, style nội tuyến qua mã băm SHA-256. Trình duyệt loại script ngoài phạm vi chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*.

```python
def csp_hash(source):
    digest = hashlib.sha256(source.encode("utf-8")).digest()
    return "'sha256-" + base64.b64encode(digest).decode("ascii") + "'"
```

### Bước 7 · Chạy và thử điều kiện lỗi

Mở server rồi dùng `curl` từ terminal thứ hai. Gửi liên tiếp bảy yêu cầu vào server mới. Bucket chứa năm token và nạp một token mỗi hai giây.

```bash
for i in 1 2 3 4 5 6 7; do
  curl -s -o /dev/null -w '%{http_code} ' -X POST http://127.0.0.1:8000/api/predict \
    -H 'Content-Type: application/json' -d '{"text": "ok"}'
done
```

```text
200 200 200 200 200 429 429
```

Chờ mười giây, sau đó gửi trường văn bản rỗng:

```bash
curl -s -X POST http://127.0.0.1:8000/api/predict \
  -H 'Content-Type: application/json' -d '{"text": ""}'
```

```json
{"error": {"code": "empty_text", "message": "The text is empty.", "hint": "Type a sentence or pick an example.", "request_id": "e3e3599feaea"}}
```

Dùng `curl -N` để tắt đệm đầu ra và quan sát event stream:

```bash
curl -N -X POST http://127.0.0.1:8000/api/stream \
  -H 'Content-Type: application/json' -d '{"text": "The screen is bright."}'
```

Muốn yêu cầu access token, đặt `DEMO_ACCESS_TOKEN` trước khi mở app. Trang sẽ hiện trường nhập token.

```bash
export DEMO_ACCESS_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))')"
echo "$DEMO_ACCESS_TOKEN"
python3 code/main.py --serve
```

Chạy bộ kiểm thử gốc:

```bash
python3 -m unittest discover -s code/tests -v
```

Test HTTP dùng cổng 0 để hệ điều hành tự chọn một cổng trống. `tearDown` dừng server và kiểm thread đã kết thúc.

## Áp dụng

Gradio và Streamlit là hai framework Python dựng demo tương tự bằng ít code hơn. Cả hai ví dụ nhập hợp đồng từ `main.py`, dùng lại validator và model. Bản thư viện chuẩn và test chạy độc lập.

### Gradio · Bao thành phần giao diện quanh một hàm

Gradio đặt giao diện web quanh một hàm Python. Thành phần input/output mô tả hợp đồng, còn generator gửi kết quả từng phần.

```python
import os

import gradio as gr

from main import EXAMPLES, MAX_CHARS, DemoError, classify, generate, validate_text


def label_text(text):
    try:
        clean = validate_text({"text": text})
    except DemoError as err:
        raise gr.Error(f"{err.message} {err.hint}")
    label = classify(clean)["label"]
    reply = ""
    for token in generate(clean):
        reply += token
        yield reply, label


demo = gr.Interface(
    fn=label_text,
    inputs=gr.Textbox(label="Text to label", lines=5, max_length=MAX_CHARS),
    outputs=[gr.Textbox(label="Reply"), gr.Textbox(label="Label")],
    examples=list(EXAMPLES),
    flagging_mode="never",
)

if __name__ == "__main__":
    demo.queue(max_size=20).launch(auth=("demo", os.environ["DEMO_PASSWORD"]))
```

Mỗi `yield` thay toàn bộ giá trị hiển thị. Vì vậy hàm phát toàn bộ câu trả lời tích lũy tới thời điểm đó.

Chọn `flagging_mode` trước khi chia sẻ. Chế độ mặc định được bài mô tả cho nút đánh dấu. Khi người dùng bấm, Gradio ghi đầu vào và đầu ra vào CSV trên server. Giá trị `"never"` bỏ nút.

`queue(max_size=20)` giới hạn số yêu cầu đang chờ. Mặc định một lượt chạy đồng thời mỗi sự kiện trong cấu hình ví dụ. Model chậm sẽ lần lượt phục vụ từng người nếu chưa tăng giới hạn. Gradio cũng tạo endpoint API để script gọi thẳng. Áp rate limit cả ở các endpoint đó.

### Streamlit · Chạy lại script khi widget đổi

Streamlit chạy script từ đầu tới cuối khi người dùng thay đổi widget. Form thu các giá trị và gửi một lượt lúc bấm nút.

```python
import streamlit as st

from main import EXAMPLES, MAX_CHARS, DemoError, classify, generate, validate_text

st.title("Toy sentiment demo")
st.caption("Do not paste private data.")

example = st.selectbox("Start from an example", ["", *EXAMPLES])
with st.form("demo"):
    text = st.text_area("Text to label", value=example, max_chars=MAX_CHARS)
    submitted = st.form_submit_button("Run model")

if submitted:
    try:
        clean = validate_text({"text": text})
    except DemoError as err:
        st.error(f"{err.message} {err.hint}")
    else:
        st.write_stream(generate(clean))
        st.write(f"Label: {classify(clean)['label']}")
```

`st.write_stream` đọc trực tiếp generator và viết mỗi phần khi đến. Tải model thật bằng `@st.cache_resource` để app dùng chung bản model trong khi script chạy lại qua các lần gửi.

### Đối chiếu hành vi mặc định

| Nhu cầu | Thư viện chuẩn (bài này) | Gradio | Streamlit |
| --- | --- | --- | --- |
| Form, ví dụ, đầu ra | Tự viết HTML | `Interface` dùng component và `examples` | Widget như `st.text_area` và `st.selectbox` |
| Giới hạn đầu vào | `maxlength` trên trang, thêm kiểm server | `max_length` ở `Textbox` | `max_chars` ở `st.text_area` |
| Đầu ra từng phần | Tự viết SSE và trình đọc | Generator, mỗi `yield` thay toàn bộ kết quả | `st.write_stream` với generator |
| Tiến trình | Tự viết đồng hồ | Vùng đầu ra có `show_progress` | `st.write_stream` cập nhật khi nhận dữ liệu |
| Lỗi cho người dùng | JSON có `code`, `message`, `hint`, `request_id` | `raise gr.Error(...)` | `st.error(...)` |
| Đồng thời | Một thread mỗi request, thiếu giới hạn đồng thời riêng | Hàng đợi, mặc định mỗi sự kiện một lượt chạy | Mỗi tương tác chạy lại script của phiên |
| Liên kết công khai | Tự chạy server và tên miền | `launch(share=True)`, link hết hạn sau một tuần theo bản gốc | Triển khai app lên server |
| Đăng nhập | Kiểm bearer token | `launch(auth=...)` với tên người dùng và mật khẩu | `st.login()` với OIDC |
| Rate limit và trần phí | Token bucket và hạn mức ngày | Tự áp, lấy địa chỉ client từ request đáng tin | Tự áp |
| Dữ liệu đầu vào ghi đĩa | Chỉ độ dài trong log | Mẫu được flag vào CSV trừ khi `flagging_mode="never"` | Do code của bạn |

Framework tiết kiệm công xây form, ví dụ, tiến trình và hiển thị kết quả dần. Khi dùng liên kết công khai, bạn vẫn thiết kế rate limit, hạn mức chi và bảo vệ nội dung log. Bản thư viện chuẩn cho thấy từng thành phần để đối chiếu khi dùng framework. `http.server` trong bài dùng để học và thử cục bộ.

## Đưa vào dự án

[`outputs/skill-demo-interface-checklist.md`](/api/resources/ai-engineering/infrastructure-and-production/model-demo-interfaces/outputs/skill-demo-interface-checklist.md) nhận mô tả hoặc code của demo. Nó chấm đạt/chưa đạt cho hợp đồng, phản hồi tiến trình, lỗi và kiểm soát liên kết công khai, rồi đề xuất một cách sửa cho mỗi mục chưa đạt.

## Bài tập

1. Đặt `BUCKET_CAPACITY` bằng 2 và `REFILL_PER_SECOND` bằng 1. Dự đoán kết quả vòng lặp bảy yêu cầu. Chạy lại và so.
2. Thêm trường `language` trong body. Chỉ nhận `"en"`. Với giá trị khác, trả 422 kèm cách sửa. Thêm hai test.
3. Tìm câu bị bộ đếm từ khóa gán sai, ví dụ «The screen is not good.» Thêm thành ví dụ thứ tư cùng ghi chú về giới hạn.
4. Đặt demo sau reverse proxy trên máy. Thêm tùy chọn `trust_proxy` chỉ đọc `X-Forwarded-For` khi peer đúng địa chỉ proxy. Viết test chứng minh client không thể tự đổi khóa bucket bằng header giả.
5. Thay `generate` bằng lời gọi API model trả token dần. Giữ validator, giới hạn và định dạng sự kiện. So TTFT ở trang với độ trễ trong log server.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Demo contract | Giao diện demo | Giới hạn đầu vào, lời gọi model và dạng đầu ra cả khi lỗi |
| Token bucket | Bộ rate limit | Xô riêng mỗi client, nạp đều và mỗi lượt dùng một token |
| Retry-After | Thử lại sau | Header cho biết số giây hoặc thời điểm có thể thử lại |
| Server-Sent Events | Stream sự kiện | Phản hồi `text/event-stream` với dòng `event:`, `data:` và dòng trống kết thúc |
| Time to first token | Thời gian tới token đầu | Từ lúc gửi yêu cầu tới token xuất hiện trên màn hình |
| Usage cap | Hạn mức dùng | Giới hạn tổng lượt gọi model trong cửa sổ cho mọi client |
| Keyed hash | Định danh thay thế | HMAC của địa chỉ với khóa bí mật. Ai nắm khóa có thể kiểm một địa chỉ đã biết |
| Content Security Policy | CSP | Header giới hạn script, style và kết nối mà trang dùng được |

## Đọc thêm

- Lớp server, mặc định HTTP/1.0, dòng log mặc định và lưu ý triển khai. [Python `http.server` documentation](https://docs.python.org/3/library/http.server.html)
- Định dạng sự kiện và giao diện EventSource. [WHATWG HTML Standard, server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)
- Ví dụ sự kiện SSE và API trình duyệt. [MDN, Using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- Đọc dần body từ fetch. [MDN, Using readable streams](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Using_readable_streams)
- Gửi yêu cầu với body JSON và xử lý phản hồi. [MDN, Using the Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
- Trạng thái giới hạn tốc độ và header Retry-After. [MDN, 429 Too Many Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429) · [MDN, Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)
- Hash cho script nội tuyến và default-src. [MDN, Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- Mã HTTP bổ sung, gồm 429. [RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html)
- Ngữ nghĩa HTTP, gồm 413, 415 và 422. [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html)
- Chuẩn problem details cho HTTP API. [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)
- Yêu cầu TCP khi đóng kết nối còn dữ liệu chưa đọc, mục 4.2.2.13. [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122.html)
- Liên kết chia sẻ, xác thực, trang API và giới hạn. [Gradio, Sharing your app](https://gradio.app/guides/sharing-your-app)
- Dùng generator gửi đầu ra dần. [Gradio, Streaming outputs](https://gradio.app/guides/streaming-outputs)
- Tham số examples, flagging_mode và concurrency_limit. [Gradio, Interface](https://gradio.app/docs/gradio/interface)
- Nơi Gradio ghi mẫu được đánh dấu. [Gradio, Using flagging](https://gradio.app/guides/using-flagging)
- Luồng chạy lại của Streamlit. [Streamlit, Basic concepts](https://docs.streamlit.io/get-started/fundamentals/main-concepts)
- Đầu ra từng phần và cache model dùng chung. [Streamlit, st.write_stream](https://docs.streamlit.io/develop/api-reference/write-magic/st.write_stream) · [Streamlit, Caching](https://docs.streamlit.io/develop/concepts/architecture/caching)
- Đăng nhập qua nhà cung cấp OpenID Connect. [Streamlit, st.login](https://docs.streamlit.io/develop/api-reference/user/st.login)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/self-hosted-serving-selection) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production)
