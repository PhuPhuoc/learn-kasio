---
schema: 1
id: function-call-dispatcher
legacyId: phase-19-capstone-projects/23-function-call-dispatcher
title: Bộ điều phối lời gọi hàm
order: 21
numLabel: "23"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 13 bài 01-07, Phase 14 bài 01
summary: Bộ điều phối là nơi harness trả giá cho mọi lời hứa mà schema đưa ra.
  Timeout, thử lại, khử trùng lặp, ánh xạ lỗi. Tất cả trên một đường nối.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/23-function-call-dispatcher/docs/en.md
---

## Mục tiêu bài học
- Bọc một tool handler trong timeout theo từng lời gọi, trả về lỗi có kiểu thay vì treo vòng lặp.
- Áp dụng thử lại với backoff theo cấp số nhân có jitter và số lần thử tối đa.
- Khử trùng lặp các lần thử lại trên một idempotency key để một lần thử lại chạy đua với lời gọi gốc chậm không chạy hai lần.
- Ánh xạ ngoại lệ của handler và lỗi transport lên một envelope lỗi duy nhất mà vòng lặp harness đã hiểu.
- Giới hạn điều phối song song bằng một giới hạn đồng thời để một fan-out bốn mươi lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* không làm cạn kiệt event loop.

![Sơ đồ minh họa](assets/cf-dispatch-retry.png)

## Bộ điều phối nằm ở đâu

Giữa vòng lặp harness (bài hai mươi) và tool registry (bài hai mươi mốt). Transport (bài hai mươi hai) cấp dữ liệu cho vòng lặp. Vòng lặp giao một lời gọi công cụ cho bộ điều phối. Bộ điều phối gọi registry, chạy handler, rồi trả về hoặc một kết quả hoặc một envelope lỗi có dạng JSON-RPC.

```mermaid
flowchart TD
    loop[harness loop]
    disp[dispatcher]
    reg[tool registry]
    handler[handler]
    loop --> disp
    disp -->|get name| reg
    disp -->|validate args| reg
    disp -->|asyncio.wait_for handler args timeout| handler
    handler -->|success| disp
    handler -->|TimeoutError -> retry or fail| disp
    handler -->|Exception -> map to error code| disp
    disp -->|Ok result or DispatchError| loop
```

Bộ điều phối là tầng duy nhất biết về bộ đếm thời gian, thử lại và tính idempotent. Vòng lặp không biết. Registry không biết. Handler không biết. Sự cô lập đó chính là mục đích.

## Timeout

Mỗi công cụ có một timeout mặc định. Bản ghi registry mang theo `timeout_ms`. Bộ điều phối ghi đè nó bằng một giá trị ghi đè theo từng lời gọi khi harness truyền vào một giá trị như vậy. Chúng ta dùng `asyncio.wait_for`. Khi hết thời gian, tác vụ handler bị hủy và bộ điều phối trả về `DispatchError(kind="timeout")`.

Mặc định timeout không phải là lỗi có thể thử lại đối với các công cụ không idempotent. Một `db.write` đã hết thời gian có thể đã ghi xong hoặc chưa. Thử lại sẽ nhân đôi thao tác ghi. Bộ điều phối tôn trọng cờ `idempotent` từ bản ghi registry. Công cụ idempotent thì thử lại. Công cụ không idempotent thì không.

## Thử lại với backoff theo cấp số nhân

Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* thử lại là tối đa ba lần. Backoff theo cấp số nhân có jitter.

```text
attempt 1  -> delay 0
attempt 2  -> delay 0.1s * (1 + random[0..0.5])
attempt 3  -> delay 0.4s * (1 + random[0..0.5])
```

Chỉ lỗi `timeout` và `transient` mới được thử lại. Lỗi `schema`, `not_found`, hay `internal` thì không. Lỗi schema mang tính xác định. Thử lại không thay đổi kết quả mà còn đốt ngân sách.

Vòng lặp thử lại tôn trọng ngân sách từ harness. Nếu ngân sách của bên gọi không còn lượt gọi công cụ nào, bộ điều phối dừng nhanh ngay ở lần thử đầu và trả về `kind="budget_exceeded"`.

## Khử trùng lặp bằng idempotency key

Một lần thử lại xảy ra trong khi lời gọi gốc vẫn đang chạy là một lỗi production có thật. Lời gọi đầu tiên treo ở giây 4,9 (ngay dưới ngưỡng timeout). Lần thử lại chạy ở giây 5. Giờ hai request đua nhau trên cùng một backend. Nếu công cụ là `payments.charge`, bạn đã tính tiền hai lần.

Bộ điều phối nhận một `idempotency_key` tùy chọn. Nếu cùng khóa đó đang chạy khi một lời gọi đến, bộ điều phối chờ trên future đang chạy và trả về kết quả của nó. Bộ nhớ đệm giữ các khóa trong sáu mươi giây sau khi hoàn tất để hấp thụ các lần thử lại muộn.

Khóa là trách nhiệm của bên gọi. Harness suy ra nó từ bộ lập kế hoạch: `f"{step_id}:{tool_name}:{hash(args)}"`. Bộ điều phối không tự phát minh khóa, vì việc suy ra khóa chỉ từ các đối số sẽ khiến hai lời gọi khác nghĩa trông giống nhau.

## Envelope lỗi

Một lần điều phối thất bại trả về một hình dạng duy nhất.

```text
DispatchError
  kind        : "timeout" | "transient" | "schema" | "not_found" | "internal" | "budget_exceeded"
  message     : str
  attempts    : int
  jsonrpc_code: int   (one of -32601, -32602, -32603)
```

Vòng lặp harness ánh xạ `kind` sang trạng thái tiếp theo. `schema` và `not_found` đi tới `on_error` và kích hoạt lập kế hoạch lại. `timeout` và `transient` đi tới `on_error` và có thể lập kế hoạch lại hoặc không tùy số lần thử. `budget_exceeded` kích hoạt `on_budget_exceeded`.

## Giới hạn đồng thời khi fan-out

`gather(*calls)` chạy tất cả các coroutine cùng lúc. Với bốn mươi lời gọi công cụ, đó là bốn mươi socket mở hoặc bốn mươi pipe tiến trình con. Hầu hết backend không thích bốn mươi kết nối song song từ một client.

Bộ điều phối bọc `gather` trong một semaphore. Giới hạn đồng thời mặc định là tám. Mỗi lời gọi lấy semaphore trước khi điều phối và nhả ra khi hoàn tất. Bên gọi thấy đầu ra có dạng `gather` nhưng lịch trình thực tế bị giới hạn.

## Luồng cho một lời gọi

```mermaid
flowchart TD
    start([caller: dispatch name, args, opts])
    validate[registry.validate name, args]
    schema_err[DispatchError kind=schema]
    idem_check{idempotency cache?}
    in_flight[await existing future]
    cached[return cached result]
    attempt[asyncio.wait_for handler args, timeout]
    success[cache + return result]
    timeout_branch{TimeoutError + idempotent?}
    retry[retry with backoff]
    fail[DispatchError]
    transient_branch{TransientError?}
    other[map Exception to kind, no retry]
    exhausted[DispatchError]

    start --> validate
    validate -->|errors| schema_err
    validate -->|ok| idem_check
    idem_check -->|hit in flight| in_flight
    idem_check -->|hit recent| cached
    idem_check -->|miss| attempt
    attempt --> success
    attempt --> timeout_branch
    timeout_branch -->|yes| retry
    timeout_branch -->|no| fail
    attempt --> transient_branch
    transient_branch -->|yes, attempts left| retry
    transient_branch -->|exhausted| exhausted
    attempt --> other
    retry --> attempt
```

## Cách đọc mã nguồn

`code/main.py` định nghĩa `Dispatcher`, `DispatchError`, và `TransientError`. Bộ điều phối nhận một registry khi khởi tạo. Phương thức async `dispatch(name, args, ...)` là điểm vào duy nhất. Timeout theo từng lần thử được áp dụng trực tiếp bên trong `_run_with_retries` bằng `asyncio.wait_for`. `gather_bounded(calls)` chạy nhiều lần điều phối với giới hạn đồng thời.

`code/tests/test_dispatcher.py` bao phủ việc timeout kích hoạt, thử lại khi lỗi transient, không thử lại khi lỗi schema, khử trùng lặp idempotency (hai lời gọi đồng thời với cùng khóa gộp thành một lần gọi handler), và giới hạn đồng thời (semaphore hoạt động).

Các bài test dùng `asyncio.sleep(0)` và các handler xác định dựa trên `Counter`, nên chúng chạy xong trong vài mili giây và không phụ thuộc vào thời gian thực.

## Đi xa hơn

Hai phần mở rộng mà bộ điều phối production thêm vào. Thứ nhất, ghi log có cấu trúc tại mọi bước chuyển (luồng sự kiện của vòng lặp vốn đã cho bạn điều này, nhưng bộ điều phối cũng nên phát các sự kiện `dispatch.attempt` và `dispatch.retry`). Thứ hai, circuit breaker: sau N lỗi trong một khoảng thời gian, một công cụ có thời gian làm nguội mà trong đó các lần điều phối trả về ngay lập tức với `kind="circuit_open"` thay vì thử gọi handler. Cả hai đều nằm gọn trên bộ điều phối này mà không thay đổi hợp đồng.

Bài hai mươi bốn nối bộ điều phối vào một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* plan-and-execute để bạn thấy cả bốn mảnh ghép vận hành cùng lúc.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/jsonrpc-stdio-transport) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/plan-execute-control-flow)
