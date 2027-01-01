---
schema: 1
id: parallel-and-streaming-tool-calls
legacyId: phase-13-tools-and-protocols/03-parallel-and-streaming-tool-calls
title: Lời gọi công cụ song song và streaming khi dùng công cụ
order: 3
numLabel: "03"
durationMin: 75
type: Build
language: Python (stdlib, thread pool + harness streaming)
prereq: Phase 13 · 02 (đi sâu vào function calling)
summary: "Ba phép tra cứu thời tiết độc lập chạy tuần tự là ba vòng khứ hồi.
  Chạy chúng song song thì tổng thời gian co lại thành lời gọi chậm nhất. Mọi
  nhà cung cấp hàng đầu giờ đều phát nhiều lời gọi công cụ trong một lượt. Lợi
  ích là thực; phần đường ống thì tinh vi. Bài học này đi qua cả hai nửa:
  fan-out song song và việc lắp lại tham số dạng stream, nhấn mạnh vào cái bẫy
  liên kết id."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/03-parallel-and-streaming-tool-calls/docs/en.md
---

## Mục tiêu học tập

- Giải thích vì sao `parallel_tool_calls: true` tồn tại và khi nào nên tắt nó.
- Liên kết các chunk tham số dạng stream với đúng id lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trong lúc fan-out song song.
- Lắp lại các chuỗi `arguments` bán phần thành JSON hoàn chỉnh mà không parse sớm.
- Chạy một bộ đánh giá chuẩn (benchmark) thời tiết ba thành phố để minh họa độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* tuần tự vs song song.

## Vấn đề

Không có lời gọi song song, một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* trả lời "thời tiết ở Bengaluru, Tokyo và Zurich thế nào" sẽ làm thế này:

```
user -> LLM
LLM -> call get_weather(Bengaluru)
host -> run executor, reply with result
LLM -> call get_weather(Tokyo)
host -> run executor, reply with result
LLM -> call get_weather(Zurich)
host -> run executor, reply with result
LLM -> final text answer
```

Ba vòng khứ hồi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, mỗi vòng còn phải trả thêm độ trễ của executor. Thời gian đồng hồ tường (wall-clock) khoảng 4 lần so với lý tưởng.

Với lời gọi song song:

```
user -> LLM
LLM -> call get_weather(Bengaluru); call get_weather(Tokyo); call get_weather(Zurich)
host -> run all three executors concurrently, reply with three results
LLM -> final text answer
```

Một vòng khứ hồi LLM. Thời gian executor là giá trị lớn nhất trong ba, không phải tổng. Các bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* production trên OpenAI, Anthropic và Gemini cho thấy giảm 60 đến 70 phần trăm thời gian đồng hồ tường trên các tác vụ fan-out.

Cái giá phải trả là độ phức tạp của việc liên kết. Khi ba lời gọi hoàn thành không theo thứ tự, kết quả của bạn phải mang đúng `tool_call_id` để model xếp chúng cho khớp. Khi kết quả đến theo stream, bạn phải ghép các mảnh tham số bán phần thành JSON hoàn chỉnh trước khi thực thi. Gemini 3 thêm id duy nhất một phần để giải quyết vấn đề thực tế là hai lời gọi song song đến cùng một công cụ bị không phân biệt được.

## Khái niệm

### Bật chế độ song song

- **OpenAI.** `parallel_tool_calls: true` bật theo mặc định. Đặt `false` để buộc chạy tuần tự.
- **Anthropic.** Song song nhờ `disable_parallel_tool_use: false` (mặc định từ Claude 3.5 trở đi). Đặt `true` để chạy tuần tự.
- **Gemini.** Luôn có khả năng chạy song song; `tool_config.function_calling_config.mode = "AUTO"` để model tự quyết.

Tắt song song khi các công cụ có phụ thuộc thứ tự (`create_file` rồi `write_file`), khi đầu ra của một lời gọi là đầu vào cho lời gọi khác, hoặc khi bộ giới hạn tốc độ (rate limiter) không chịu nổi fan-out.

### Liên kết id

Mỗi lời gọi model phát ra đều có một `id`. Mỗi kết quả host trả về phải chứa đúng id đó. Không có nó, kết quả sẽ mơ hồ.

- **OpenAI.** `tool_call_id` trên mỗi message role tool.
- **Anthropic.** `tool_use_id` trên mỗi khối `tool_result`.
- **Gemini.** `id` trên mỗi `functionResponse` (Gemini 3 trở đi; Gemini 2 khớp theo tên, điều này vỡ với các lời gọi song song cùng tên).

### Chạy các lời gọi đồng thời

Host chạy executor của mỗi lời gọi trên thread, coroutine hoặc worker từ xa riêng của nó. Harness đơn giản nhất dùng thread pool; production dùng asyncio với `asyncio.gather` hoặc đồng thời có cấu trúc (structured concurrency). Thứ tự hoàn thành là không đoán trước được — id mới là thứ định danh.

Một lỗi phổ biến: trả kết quả theo thứ tự danh sách lời gọi thay vì thứ tự hoàn thành. Điều này thường vẫn chạy vì model chỉ quan tâm `tool_call_id`, nhưng nếu một kết quả bị rơi hoặc bị nhân đôi, một danh sách trả lời bị xếp lại khác với thứ tự kết quả đến sẽ khiến chỗ khuyết khó tìm hơn trong log. Hãy ưu tiên trả lời theo thứ tự hoàn thành với id rõ ràng.

### Lời gọi công cụ dạng stream

Khi model stream, `arguments` đến từng mảnh. Ba luồng chunk riêng cho ba lời gọi song song xen kẽ nhau trên đường truyền. Bạn cần một bộ tích lũy (accumulator) cho mỗi id.

Hình dạng theo từng nhà cung cấp:

- **OpenAI.** Mỗi chunk là `choices[0].delta.tool_calls[i].function.arguments` (chuỗi bán phần). Chunk mang `index` (vị trí trong danh sách lời gọi). Bạn tích lũy theo index, đọc `id` khi nó xuất hiện đầu tiên, và parse JSON khi `finish_reason = "tool_calls"`.
- **Anthropic.** Các sự kiện stream là `message_start`, rồi một `content_block_start` cho mỗi khối kiểu `tool_use` (chứa id, name, input rỗng). Các sự kiện `content_block_delta` mang các chunk `input_json_delta`. `content_block_stop` đóng mỗi khối.
- **Gemini.** `streamFunctionCallArguments` (Gemini 3 trở đi) phát các chunk kèm `functionCallId` để các lời gọi xen kẽ gọn gàng. Trước Gemini 3, streaming trả về từng lời gọi hoàn chỉnh một lần.

### JSON bán phần và cái bẫy parse sớm

Bạn không thể parse `arguments` cho đến khi nó hoàn chỉnh. JSON bán phần như `{"city": "Beng` không hợp lệ và sẽ ném lỗi. Cái chốt đúng là tín hiệu kết thúc lời gọi của nhà cung cấp: `finish_reason = "tool_calls"` của OpenAI, `content_block_stop` của Anthropic, hoặc sự kiện kết thúc stream của Gemini. Chỉ khi đó mới thử `json.loads`. Một cách bền bỉ hơn là dùng trình parse JSON tăng dần (incremental) phát ra sự kiện ngay khi cấu trúc hoàn tất; hướng dẫn streaming của OpenAI khuyến nghị cách này cho trải nghiệm người dùng hiển thị chỉ báo "đang suy nghĩ" trực tiếp. Đếm ngoặc nhọn là một phép thử hoàn chỉnh không đáng tin (ngoặc nằm trong chuỗi trích dẫn hoặc nội dung thoát ra gây dương tính giả) và chỉ nên dùng như thói quen gỡ lỗi không chính thức.

### Hoàn thành không theo thứ tự

```
call_A: fast API, returns first
call_B: slow API, returns second
call_C: median API, returns third
```

Phản hồi của host vẫn phải nêu đúng các id:

```
[{role: "tool", tool_call_id: "call_A", content: ...},
 {role: "tool", tool_call_id: "call_B", content: ...},
 {role: "tool", tool_call_id: "call_C", content: ...}]
```

Thứ tự trong phản hồi không quan trọng về tính đúng đắn trên OpenAI hay Anthropic. Gemini chấp nhận bất kỳ thứ tự nào miễn là id khớp.

### Bộ đánh giá chuẩn: tuần tự vs song song

Harness trong `code/main.py` mô phỏng ba executor với độ trễ 400, 600 và 800 ms. Chạy tuần tự mất tổng cộng 1800 ms. Chạy song song mất max(400, 600, 800) = 800 ms. Khác biệt là hằng số, không tỉ lệ, nên khoản tiết kiệm tăng theo số lượng công cụ.

Lưu ý thực tế: lời gọi song song gây áp lực lên các API thượng nguồn. Một fan-out 10 nhánh đến một dịch vụ giới hạn tốc độ sẽ thất bại. Phase 13 · 17 đề cập tới backpressure ở mức gateway; ngữ nghĩa thử lại được dự kiến cho một phase tương lai.

### Thời gian đồng hồ tường của fan-out dạng stream

Nếu bản thân model stream, bạn có thể bắt đầu thực thi ngay khi tham số của một lời gọi hoàn chỉnh, thay vì đợi tất cả lời gọi hoàn tất. Đây là một tối ưu mà OpenAI có tài liệu nhưng không phải SDK nào cũng phơi ra. Harness trong bài này làm được điều đó: ngay khi stream mô phỏng đưa ra một object tham số hoàn chỉnh, host khởi động lời gọi đó.

![Sơ đồ minh họa](assets/tp-parallel-fanout.png)

## Sử dụng nó

`code/main.py` có hai nửa. Nửa đầu chạy ba lời gọi thời tiết mô phỏng theo tuần tự và song song dùng `concurrent.futures.ThreadPoolExecutor` và in thời gian đồng hồ tường. Nửa thứ hai phát lại một phản hồi streaming giả — các chunk `arguments` cho ba lời gọi song song xen kẽ trên một luồng — và lắp lại chúng theo id bằng `StreamAccumulator`. Không có LLM, không có mạng, chỉ có logic lắp lại.

Những điểm cần xem:

- Bộ đếm thời gian tuần tự chạm 1.8 giây. Bộ đếm song song chạm 0.8 giây với cùng các độ trễ giả.
- Bộ tích lũy xử lý các chunk đến không theo thứ tự bằng cách đệm theo id và chỉ parse khi JSON của từng lời gọi hoàn chỉnh.
- Executor khởi động ngay khi tham số của một id hoàn tất, không phải sau khi mọi stream kết thúc.

## Vận hành nó

Bài học này sinh ra `outputs/skill-parallel-call-safety-check.md`. Cho một sổ đăng ký công cụ (tool registry), skill này kiểm toán những công cụ nào an toàn để chạy song song, những công cụ nào có phụ thuộc thứ tự, và những công cụ nào sẽ làm quá tải giới hạn tốc độ thượng nguồn — trả về một sổ đăng ký đã chỉnh sửa với cờ `parallel_safe` cho từng công cụ.

## Bài tập

1. Chạy `code/main.py` và thay đổi các độ trễ mô phỏng. Xác nhận rằng tỉ lệ song song-tuần tự xấp xỉ `max/sum` (các lần chạy thật lệch nhẹ so với lý tưởng do lập lịch thread, tuần tự hóa và chi phí harness). Ở phân bố độ trễ nào thì song song không còn quan trọng nữa?

2. Mở rộng bộ tích lũy để xử lý trường hợp "lời gọi bị hủy giữa stream" bằng cách bỏ đệm của nó và phát ra một sự kiện `cancelled`. Nhà cung cấp nào tài liệu hóa trường hợp này một cách rõ ràng? Hãy xem ngữ nghĩa `content_block_stop` của Anthropic và hành vi `finish_reason: "length"` của OpenAI.

3. Thay thread pool bằng `asyncio.gather`. Đo đánh giá chuẩn cả hai. Bạn sẽ thấy lợi ích nhỏ với async do chi phí chuyển ngữ cảnh thấp hơn, nhưng chỉ khi executor thực sự làm I/O.

4. Chọn hai công cụ KHÔNG nên chạy song song (ví dụ `create_file` rồi `write_file`). Thêm một đồ thị `ordering_dependency` vào sổ đăng ký và chặn fan-out song song dựa trên đồ thị đó. Đây là bộ máy tối thiểu cho việc lập lịch nhận biết phụ thuộc, mà một phase kỹ thuật tác nhân tương lai sẽ chính thức hóa.

5. Đọc phần parallel-function-calling của OpenAI và tài liệu `disable_parallel_tool_use` của Anthropic. Xác định một loại công cụ thực tế mà Anthropic khuyến nghị tắt song song. (Gợi ý: các thay đổi có hệ quả trên cùng một tài nguyên.)

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Nó thực sự nghĩa là gì |
|------|----------------|------------------------|
| Lời gọi công cụ song song | "Fan-out trong một lượt" | Model phát nhiều lời gọi công cụ trong một message assistant |
| `parallel_tool_calls` | "Cờ của OpenAI" | Bật hoặc tắt việc phát nhiều lời gọi |
| `disable_parallel_tool_use` | "Cờ nghịch đảo của Anthropic" | Cờ opt-out; mặc định là bật song song |
| Id lời gọi công cụ | "Tay nắm liên kết" | Định danh cho từng lời gọi mà message kết quả phải lặp lại |
| Bộ tích lũy | "Bộ đệm stream" | Bộ đệm chuỗi theo id cho các chunk `arguments` bán phần |
| Hoàn thành không theo thứ tự | "Nhanh nhất trước" | Lời gọi song song kết thúc theo thứ tự không đoán trước; id là keo nối |
| Đồ thị phụ thuộc | "Ràng buộc thứ tự" | Các công cụ có đầu ra chảy vào đầu vào công cụ khác; không thể chạy song song |
| Bẫy parse sớm | "JSON.parse nổ tung" | Thử parse một chuỗi `arguments` chưa hoàn chỉnh |
| `streamFunctionCallArguments` | "Tính năng Gemini 3" | Các chunk tham số dạng stream với id duy nhất cho mỗi lời gọi |
| Trả lời theo thứ tự hoàn thành | "Đừng đợi tất cả" | Trả kết quả ngay khi chúng đến, khóa theo id |

## Đọc thêm

- [OpenAI — Parallel function calling](https://platform.openai.com/docs/guides/function-calling#parallel-function-calling) — hành vi mặc định và cờ opt-out
- [Anthropic — Parallel tool use](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/parallel-tool-use) — `disable_parallel_tool_use` và việc gom kết quả
- [Google — Gemini function calling parallel section](https://ai.google.dev/gemini-api/docs/function-calling) — lời gọi song song liên kết theo id từ Gemini 3
- [OpenAI — Streaming responses with tools](https://platform.openai.com/docs/api-reference/responses-streaming) — lắp lại tham số dạng chunk cho stream của OpenAI
- [Anthropic — Streaming messages](https://docs.anthropic.com/en/api/messages-streaming) — `content_block_delta` với `input_json_delta`

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/function-calling-deep-dive) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/structured-output)
