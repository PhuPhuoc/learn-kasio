---
schema: 1
id: function-calling-deep-dive
legacyId: phase-13-tools-and-protocols/02-function-calling-deep-dive
title: Đi sâu vào Function Calling — OpenAI, Anthropic, Gemini
order: 2
numLabel: "02"
durationMin: 75
type: Build
language: Python (stdlib, trình dịch schema)
prereq: Phase 13 · 01 (giao diện công cụ )
summary: Ba nhà cung cấp hàng đầu cùng hội tụ về chung một vòng lặp gọi công cụ
  vào năm 2024, rồi sau đó phân kỳ ở mọi thứ còn lại. OpenAI dùng `tools` và
  `tool_calls`. Anthropic dùng các khối `tool_use` và `tool_result`. Gemini dùng
  `functionDeclarations` và liên kết theo id duy nhất. Bài học này so sánh song
  song cả ba để code chạy được trên một nhà cung cấp không bị vỡ khi bạn chuyển
  sang nhà cung cấp khác.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/02-function-calling-deep-dive/docs/en.md
---

## Mục tiêu học tập

- Trình bày được ba khác biệt về hình dạng (shape) giữa payload function-calling của OpenAI, Anthropic và Gemini (khai báo, lời gọi, kết quả).
- Dịch một khai báo công cụ sang cả ba định dạng của nhà cung cấp và dự đoán nơi các ràng buộc strict-mode sẽ khác nhau.
- Dùng `tool_choice` ở từng nhà cung cấp để buộc, cấm hoặc tự động chọn lời gọi công cụ.
- Nắm được các giới hạn cứng của từng nhà cung cấp (số lượng công cụ, độ sâu schema, độ dài tham số) và dấu hiệu lỗi mà mỗi bên phát ra khi vi phạm giới hạn.

## Vấn đề

Hình dạng của một request function-calling khác nhau tùy nhà cung cấp. Ba ví dụ cụ thể từ các stack production năm 2026:

**OpenAI Chat Completions / Responses API.** Bạn truyền `tools: [{type: "function", function: {name, description, parameters, strict}}]`. Phản hồi của model chứa `choices[0].message.tool_calls: [{id, type: "function", function: {name, arguments}}]`, trong đó `arguments` là một chuỗi JSON bạn phải tự parse. Strict mode (`strict: true`) bảo đảm tuân thủ schema thông qua giải mã có ràng buộc (constrained decoding).

**Anthropic Messages API.** Bạn truyền `tools: [{name, description, input_schema}]`. Phản hồi trả về dưới dạng `content: [{type: "text"}, {type: "tool_use", id, name, input}]`. `input` đã được parse sẵn (là một object, không phải chuỗi). Bạn trả lời bằng một message `user` mới chứa khối `{type: "tool_result", tool_use_id, content}`.

**Google Gemini API.** Bạn truyền `tools: [{functionDeclarations: [{name, description, parameters}]}]` (lồng dưới `functionDeclarations`). Phản hồi đến dưới dạng `candidates[0].content.parts: [{functionCall: {name, args, id}}]`, trong đó `id` là duy nhất ở Gemini 3 trở lên để liên kết các lời gọi song song. Bạn trả lời bằng `{functionResponse: {name, id, response}}`.

Cùng một vòng lặp. Khác tên field, khác cách lồng, khác quy ước chuỗi-vs-object, khác cơ chế liên kết. Một nhóm viết weather agent trên OpenAI phải tốn hai ngày để chuyển sang Anthropic và thêm một ngày nữa sang Gemini chỉ để lo phần "đường ống".

Bài học này xây một trình dịch (translator) hợp nhất ba định dạng thành một khai báo công cụ chuẩn tắc (canonical) và định tuyến ở phần rìa. Phase 13 · 17 khái quát hóa cùng mẫu này thành một cổng LLM (gateway).

## Khái niệm

### Cấu trúc chung

Nhà cung cấp nào cũng cần năm thứ:

1. **Danh sách công cụ.** Tên, mô tả và input schema cho từng công cụ.
2. **Lựa chọn công cụ.** Buộc một công cụ cụ thể, cấm dùng công cụ, hoặc để model tự quyết.
3. **Phát lời gọi.** Đầu ra có cấu trúc, nêu rõ tên công cụ và tham số.
4. **Id lời gọi.** Liên kết phản hồi với đúng lời gọi (quan trọng với chạy song song).
5. **Chèn kết quả.** Một message hoặc khối gắn kết quả trở lại lời gọi.

### Khác biệt hình dạng, từng field một

| Khía cạnh | OpenAI | Anthropic | Gemini |
|--------|--------|-----------|--------|
| Vỏ khai báo | `{type: "function", function: {...}}` | `{name, description, input_schema}` | `{functionDeclarations: [{...}]}` |
| Field schema | `parameters` | `input_schema` | `parameters` |
| Vùng chứa phản hồi | `tool_calls[]` trên message assistant | `content[]` kiểu `tool_use` | `parts[]` kiểu `functionCall` |
| Kiểu tham số | JSON dạng chuỗi | object đã parse | object đã parse |
| Định dạng id | `call_...` (OpenAI sinh ra) | `toolu_...` (Anthropic) | UUID (Gemini 3+) |
| Khối kết quả | role `tool`, `tool_call_id` | `user` với `tool_result`, `tool_use_id` | `functionResponse` với `id` khớp |
| Buộc một công cụ | `tool_choice: {type: "function", function: {name}}` | `tool_choice: {type: "tool", name}` | `tool_config: {function_calling_config: {mode: "ANY"}}` |
| Cấm công cụ | `tool_choice: "none"` | `tool_choice: {type: "none"}` | `mode: "NONE"` |
| Schema chặt | `strict: true` | `strict: true` cho từng công cụ (opt-in) | `responseSchema` ở mức request |

### Các giới hạn bạn thực sự sẽ gặp

- **OpenAI.** 128 công cụ mỗi request. Độ sâu schema 5. Chuỗi tham số <= 8192 byte. Strict mode yêu cầu không có `$ref`, không có `oneOf`/`anyOf`/`allOf` bị chồng lấn, mọi property đều phải nằm trong `required`.
- **Anthropic.** 64 công cụ mỗi request. Độ sâu schema trên lý thuyết không giới hạn nhưng thực tế là 10. Strict tool use là opt-in với `strict: true` trên định nghĩa công cụ. Không có nó thì schema chỉ là hợp đồng mà model thường tuân theo, không phải bảo đảm.
- **Gemini.** 64 hàm mỗi request. Kiểu schema là tập con của OpenAPI 3.0 (hơi khác với JSON Schema 2020-12). Các lời gọi song song có id duy nhất từ Gemini 3 trở đi.

### Hành vi của `tool_choice`

Ba chế độ mà tất cả nhà cung cấp đều hỗ trợ, gọi tên khác nhau.

- **Auto.** Model chọn công cụ hoặc văn bản. Mặc định.
- **Required / Any.** Model buộc phải gọi ít nhất một công cụ.
- **None.** Model không được gọi công cụ.

Cộng thêm một chế độ riêng cho từng nhà cung cấp:

- **OpenAI.** Buộc một công cụ cụ thể theo tên.
- **Anthropic.** Buộc một công cụ cụ thể theo tên; cờ `disable_parallel_tool_use` phân biệt đơn vs đa lời gọi.
- **Gemini.** `mode: "VALIDATED"` đưa mọi phản hồi qua một trình kiểm tra schema bất kể ý định của model.

### Lời gọi song song

`parallel_tool_calls: true` của OpenAI (mặc định) phát nhiều lời gọi trong một message assistant. Bạn chạy tất cả rồi trả lời bằng một message role tool gộp lại, chứa một mục cho mỗi `tool_call_id`. Anthropic trước đây chỉ làm đơn lời gọi; `disable_parallel_tool_use: false` (mặc định từ Claude 3.5) bật chế độ đa lời gọi. Gemini 2 cho phép gọi song song nhưng không cấp id ổn định; Gemini 3 thêm UUID để các phản hồi không theo thứ tự vẫn được liên kết rõ ràng.

### Streaming

Cả ba đều hỗ trợ lời gọi công cụ dạng stream. Định dạng truyền tải khác nhau:

- **OpenAI.** Các chunk delta của `tool_calls[i].function.arguments` đến tăng dần. Bạn gom lại cho đến khi gặp `finish_reason: "tool_calls"`.
- **Anthropic.** Sự kiện block-start / block-delta / block-stop. Các chunk `input_json_delta` mang tham số cục bộ.
- **Gemini.** `streamFunctionCallArguments` (mới ở Gemini 3) phát các chunk kèm `functionCallId` để nhiều lời gọi song song có thể xen kẽ nhau.

Phase 13 · 03 đi sâu vào việc lắp lại song song + streaming. Bài học này tập trung vào khai báo và hình dạng lời gọi đơn.

### Lỗi và sửa chữa

Lỗi tham số không hợp lệ trông cũng khác nhau.

- **OpenAI (không strict).** Model trả `arguments: "{bad json}"`, JSON.parse của bạn thất bại, bạn chèn một message lỗi rồi gọi lại.
- **OpenAI (strict).** Việc kiểm tra diễn ra trong lúc giải mã; JSON không hợp lệ là bất khả thi nhưng `refusal` vẫn có thể xuất hiện.
- **Anthropic (không strict).** `input` có thể chứa các field ngoài dự kiến; schema chỉ mang tính tư vấn. Hãy kiểm tra phía server. Với `strict: true`, việc lấy mẫu bị ràng buộc theo schema.
- **Gemini.** Điểm riêng của OpenAPI 3.0: `enum` trên các field object bị bỏ qua một cách âm thầm; hãy tự kiểm tra.

### Mẫu translator

Một khai báo công cụ chuẩn tắc trong code của bạn trông như thế này (bạn chọn hình dạng):

```python
Tool(
    name="get_weather",
    description="Use when ...",
    input_schema={"type": "object", "properties": {...}, "required": [...]},
    strict=True,
)
```

Ba hàm nhỏ bé dịch nó sang ba hình dạng của nhà cung cấp. Harness trong `code/main.py` làm đúng như vậy, rồi chạy vòng một lời gọi công cụ giả qua hình dạng phản hồi của từng nhà cung cấp. Không cần mạng — bài học này dạy hình dạng, không dạy HTTP.

Các nhóm production bọc translator này trong `AbstractToolset` (Pydantic AI), `UniversalToolNode` (LangGraph), hoặc `BaseTool` (LlamaIndex). Phase 13 · 17 cung cấp một gateway phơi ra API có hình dạng OpenAI ở phía trước bất kỳ nhà cung cấp nào trong ba nhà cung cấp trên.

![Sơ đồ minh họa](assets/function-call-args.png)

## Sử dụng nó

`code/main.py` định nghĩa một dataclass `Tool` chuẩn tắc và ba translator phát ra JSON khai báo của OpenAI, Anthropic và Gemini. Sau đó nó parse một phản hồi tự tạo thủ công của từng hình dạng thành cùng một object lời gọi chuẩn tắc, chứng minh rằng ngữ nghĩa bên dưới là giống hệt nhau. Hãy chạy nó và so sánh ba khai báo song song.

Những điểm cần xem:

- Ba khối khai báo chỉ khác nhau ở vỏ và tên field.
- Ba khối phản hồi khác nhau ở chỗ lời gọi nằm đâu (top-level `tool_calls`, khối `content[]`, mục `parts[]`).
- Một hàm `canonical_call()` trích `{id, name, args}` từ cả ba hình dạng phản hồi.

## Vận hành nó

Bài học này sinh ra `outputs/skill-provider-portability-audit.md`. Cho một tích hợp function-calling gắn với một nhà cung cấp, skill này tạo ra một bản kiểm toán tính khả chuyển: nó dựa vào những giới hạn nhà cung cấp nào, field nào cần đổi tên, và điều gì sẽ vỡ khi chuyển sang từng nhà cung cấp khác.

## Bài tập

1. Chạy `code/main.py` và xác nhận cả ba JSON khai báo nhà cung cấp đều tuần tự hóa cùng một object `Tool` bên dưới. Sửa công cụ chuẩn tắc để thêm một tham số enum và xác nhận chỉ translator Gemini cần xử lý đặc thù OpenAPI.

2. Thêm một parser `ListToolsResponse` cho từng nhà cung cấp để trích danh sách công cụ mà model trả về sau một lời gọi `list_tools` hoặc khám phá (discovery). OpenAI không có sẵn cái này; hãy ghi chú sự bất đối xứng đó.

3. Cài đặt chuyển đổi `tool_choice`: ánh xạ một `ToolChoice(mode="force", tool_name="x")` chuẩn tắc sang cả ba hình dạng nhà cung cấp. Sau đó ánh xạ `mode="any"` và `mode="none"`. Đối chiếu với bảng khác biệt trong bài.

4. Chọn một trong ba nhà cung cấp và đọc hướng dẫn function-calling của nó từ đầu đến cuối. Tìm một field trong đặc tả schema mà hai nhà cung cấp còn lại không hỗ trợ. Gợi ý: `strict` của OpenAI, `disable_parallel_tool_use` của Anthropic, `function_calling_config.allowed_function_names` của Gemini.

5. Viết một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* kiểm thử: một lời gọi công cụ có tham số vi phạm schema đã khai báo. Chạy nó qua trình kiểm tra của từng nhà cung cấp (bản stdlib trong Bài 01 dùng làm đại diện cũng được) và ghi lại lỗi nào được kích hoạt. Ghi lại nhà cung cấp nào bạn sẽ dùng trong production vì độ chặt chẽ.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Nó thực sự nghĩa là gì |
|------|----------------|------------------------|
| Function calling | "Tool use" | API cấp nhà cung cấp để phát lời gọi công cụ có cấu trúc |
| Khai báo công cụ | "Tool spec" | Tên + mô tả + payload đầu vào JSON Schema |
| `tool_choice` | "Buộc / cấm" | Các chế độ auto / required / none / tên cụ thể |
| Strict mode | "Bắt buộc schema" | Cờ của OpenAI ràng buộc việc giải mã phải khớp schema |
| Khối `tool_use` | "Hình dạng lời gọi của Anthropic" | Khối nội dung nội tuyến với id, name, input |
| Mục `functionCall` | "Hình dạng lời gọi của Gemini" | Một mục `parts[]` chứa name, args và id |
| Tham số dạng chuỗi | "JSON dạng chuỗi" | OpenAI trả args dưới dạng chuỗi JSON, không phải object |
| Lời gọi công cụ song song | "Fan-out trong một lượt" | Nhiều lời gọi công cụ trong một message assistant |
| Refusal | "Model từ chối" | Khối từ chối chỉ có ở strict mode, thay cho một lời gọi |
| Tập con OpenAPI 3.0 | "Điểm riêng schema Gemini" | Gemini dùng một phương ngữ giống JSON Schema với vài khác biệt nhỏ |

## Đọc thêm

- [OpenAI — Function calling guide](https://platform.openai.com/docs/guides/function-calling) — tài liệu tham chiếu chuẩn tắc bao gồm strict mode và lời gọi song song
- [Anthropic — Tool use overview](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview) — ngữ nghĩa của các khối `tool_use` và `tool_result`
- [Google — Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling) — lời gọi song song, id duy nhất và tập con OpenAPI
- [Vertex AI — Function calling reference](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/function-calling) — bề mặt doanh nghiệp của Gemini
- [OpenAI — Structured outputs](https://platform.openai.com/docs/guides/structured-outputs) — chi tiết về bắt buộc schema trong strict mode

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/the-tool-interface) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/parallel-and-streaming-tool-calls)
