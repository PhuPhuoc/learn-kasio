---
schema: 1
id: structured-output
legacyId: phase-13-tools-and-protocols/04-structured-output
title: Đầu ra có cấu trúc — JSON Schema, Pydantic, Zod và giải mã có ràng buộc
order: 4
numLabel: "04"
durationMin: 75
type: Xây dựng
language: Python (stdlib, tập con JSON Schema 2020-12)
prereq: Phase 13 · 02 (đi sâu về function calling)
summary: '"Nhờ model trả về JSON cho tử tế" vẫn thất bại 5 đến 15 phần trăm thời
  gian, kể cả với các model hàng đầu. Đầu ra có cấu trúc (structured outputs)
  thu hẹp khoảng cách đó bằng giải mã có ràng buộc (constrained decoding): model
  bị ngăn không cho phát ra token vi phạm schema. Chế độ strict của OpenAI, tool
  use có kiểu schema của Anthropic, `responseSchema` của Gemini, `output_type`
  của Pydantic AI và `.parse` của Zod là năm cách thể hiện khác nhau của cùng
  một ý tưởng. Bài này xây dựng bộ kiểm tra schema và hợp đồng strict mode mà
  bạn sẽ dùng cho mọi pipeline trích xuất trong môi trường thực tế.'
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/04-structured-output/docs/en.md
---

## Mục tiêu học tập

- Viết JSON Schema 2020-12 cho một đối tượng trích xuất với đúng các ràng buộc (enum, min/max, required, pattern).
- Giải thích vì sao strict mode và giải mã có ràng buộc mang lại bảo đảm khác với "kiểm tra sau khi sinh".
- Phân biệt ba kiểu lỗi: lỗi phân tích cú pháp, vi phạm schema, model từ chối.
- Xây dựng pipeline trích xuất có xử lý sửa lỗi và xử lý từ chối có kiểu.

## Vấn đề

Một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đọc email đơn mua hàng cần biến văn bản tự do thành `{customer, line_items, total_usd}`. Có ba cách tiếp cận.

**Cách một: yêu cầu JSON trong prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.** "Hãy trả lời bằng JSON với các trường customer, line_items, total_usd." Cách này đúng 85 đến 95 phần trăm thời gian với các model hàng đầu. Nó thất bại theo sáu kiểu: thiếu dấu ngoặc nhọn, dấu phẩy thừa ở cuối, sai kiểu dữ liệu, bịa trường không có, bị cắt ngang do giới hạn token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, lọt văn xuôi như "Đây là JSON của bạn:".

**Cách hai: kiểm tra sau khi sinh.** Sinh tự do, phân tích cú pháp, kiểm tra theo schema, thử lại nếu thất bại. Đáng tin cậy nhưng tốn kém — bạn trả tiền cho mỗi lần thử lại, và lỗi bị cắt cụt tốn thêm một lượt cho mỗi lần xảy ra.

**Cách ba: giải mã có ràng buộc.** Nhà cung cấp áp đặt schema ngay lúc giải mã. Các token không hợp lệ bị gạt khỏi phân phối lấy mẫu. Đầu ra chắc chắn phân tích được và chắc chắn hợp lệ theo schema. Thất bại thu gọn về một kiểu duy nhất: từ chối (model quyết định đầu vào không phù hợp schema).

Mọi nhà cung cấp hàng đầu năm 2026 đều cung cấp một dạng của cách ba.

- **OpenAI.** `response_format: {type: "json_schema", strict: true}` cùng trường `refusal` trong phản hồi nếu model từ chối.
- **Anthropic.** Áp đặt schema trên đầu vào `tool_use`; `stop_reason: "refusal"` không phải thứ tồn tại, nhưng `end_turn` mà không có lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* là tín hiệu.
- **Gemini.** `responseSchema` ở cấp yêu cầu; năm 2026 Gemini cung cấp ràng buộc ngữ pháp ở mức token cho một số kiểu dữ liệu chọn lọc.
- **Pydantic AI.** `output_type=InvoiceModel` tạo ra `RunResult` có cấu trúc với kiểu `InvoiceModel`.
- **Zod (TypeScript).** Trình phân tích lúc chạy kiểm tra đầu ra của nhà cung cấp theo schema Zod; đi kèm `beta.chat.completions.parse` của OpenAI.

Điểm chung: khai báo schema một lần, áp đặt nó từ đầu đến cuối.

## Khái niệm

### JSON Schema 2020-12 — ngôn ngữ chung

Mọi nhà cung cấp đều chấp nhận JSON Schema 2020-12. Các cấu trúc bạn dùng nhiều nhất:

- `type`: một trong `object`, `array`, `string`, `number`, `integer`, `boolean`, `null`.
- `properties`: ánh xạ từ tên trường sang schema con.
- `required`: danh sách tên trường bắt buộc phải có.
- `enum`: tập hợp kín các giá trị được phép.
- `minimum` / `maximum` (số), `minLength` / `maxLength` / `pattern` (chuỗi).
- `items`: schema con áp dụng cho từng phần tử mảng.
- `additionalProperties`: `false` cấm các trường thừa (mặc định khác nhau tùy chế độ).

Strict mode của OpenAI thêm ba yêu cầu: mọi thuộc tính phải nằm trong `required`, `additionalProperties: false` ở mọi nơi, và không có `$ref` chưa được giải quyết. Nếu bạn vi phạm, API trả về 400 ngay lúc nhận yêu cầu.

### Pydantic, bản ràng buộc Python

Pydantic v2 sinh JSON Schema từ các model dạng dataclass thông qua `model_json_schema()`. Pydantic AI bọc phần này để bạn viết:

```python
class Invoice(BaseModel):
    customer: str
    line_items: list[LineItem]
    total_usd: Decimal
```

và framework tác nhân chuyển schema thành strict mode của OpenAI, `input_schema` của Anthropic, hoặc `responseSchema` của Gemini ở ranh giới. Đầu ra của model quay về dưới dạng instance `Invoice` có kiểu. Lỗi kiểm tra phát sinh `ValidationError` với đường dẫn lỗi có kiểu.

### Zod, bản ràng buộc TypeScript

Zod (`z.object({customer: z.string(), ...})`) là bản tương đương cho TS. SDK Node của OpenAI cung cấp `zodResponseFormat(Invoice)`, chuyển thành payload JSON Schema của API.

### Từ chối

Strict mode không thể ép model phải trả lời. Nếu đầu vào không khớp schema ("email là một bài thơ, không phải hóa đơn"), model phát ra trường `refusal` chứa lý do. Code của bạn phải xử lý đây là một kết quả hạng nhất, không phải thất bại. Từ chối còn hữu ích như tín hiệu an toàn: một model được yêu cầu trích xuất số thẻ tín dụng từ email nội dung được bảo vệ sẽ trả về từ chối kèm lý do an toàn.

### Giải mã có ràng buộc với mã nguồn mở

Các bản triển khai trọng số mở dùng ba kỹ thuật.

1. **Giải mã dựa trên ngữ pháp** (`outlines`, `guidance`, `lm-format-enforcer`): xây dựng một automaton hữu hạn xác định từ schema; ở mỗi bước, che logit của các token vi phạm FSM.
2. **Che logit với trình phân tích JSON**: chạy một trình phân tích JSON dạng luồng đồng bộ với model; ở mỗi bước, tính tập token hợp lệ kế tiếp.
3. **Giải mã suy đoán kèm bộ kiểm tra**: model nháp rẻ tiền đề xuất token, bộ kiểm tra áp đặt schema.

Các nhà cung cấp thương mại chọn một trong các kỹ thuật này ở phía sau. Tình trạng tiên tiến năm 2026 nhanh hơn sinh thường với đầu ra có cấu trúc ngắn và tốc độ tương đương với đầu ra dài.

### Ba kiểu lỗi

1. **Lỗi phân tích cú pháp.** Đầu ra không phải JSON hợp lệ. Không thể xảy ra dưới strict mode. Vẫn có thể xảy ra với nhà cung cấp không bật strict.
2. **Vi phạm schema.** Đầu ra phân tích được nhưng vi phạm schema. Không thể xảy ra dưới strict mode. Phổ biến ngoài strict mode.
3. **Từ chối.** Model không chịu trả lời. Phải được xử lý như một kết quả có kiểu.

### Chiến lược thử lại

Khi bạn ở ngoài strict mode (tool use của Anthropic, OpenAI không strict, Gemini đời cũ), mẫu phục hồi là:

```
generate -> parse -> validate -> if fail, inject error and retry, max 3x
```

Một lần thử lại thường đã đủ. Ba lần thử lại bắt được các lỗi lẻ của model yếu. Quá ba lần là dấu hiệu schema tệ: model không thể thỏa mãn nó với một số đầu vào, và cần sửa prompt hoặc schema.

### Hỗ trợ model nhỏ

Giải mã có ràng buộc hoạt động với model nhỏ. Một model trọng số mở 3B tham số có áp đặt ngữ pháp vượt trội model 70B tham số chỉ dùng prompt thô trên các tác vụ có cấu trúc. Đây là lý do chính khiến đầu ra có cấu trúc quan trọng trong môi trường thực tế: nó tách độ tin cậy khỏi kích thước model.

![Sơ đồ minh họa](assets/constrained-decoding.png)

## Sử dụng

`code/main.py` cung cấp một bộ kiểm tra JSON Schema 2020-12 tối giản bằng thư viện chuẩn (types, required, enum, min/max, pattern, items, additionalProperties). Nó bọc một schema `Invoice` và chạy một đầu ra LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* giả qua bộ kiểm tra, minh họa các đường lỗi phân tích cú pháp, vi phạm schema và từ chối. Trong môi trường thực tế, hãy thay đầu ra giả bằng phản hồi thật của bất kỳ nhà cung cấp nào.

Những điểm cần xem:

- Bộ kiểm tra trả về danh sách `[ValidationError]` có kiểu gồm đường dẫn và thông báo. Đó là dạng bạn muốn đưa vào prompt thử lại.
- Nhánh từ chối KHÔNG thử lại. Nó ghi log và trả về từ chối có kiểu. Phase 14 · 09 dùng từ chối như tín hiệu an toàn.
- Kiểm tra `additionalProperties: false` kích hoạt trên đầu vào thử nghiệm đối kháng, cho thấy vì sao strict mode đóng cửa với các trường bịa.

## Bàn giao

Bài này tạo ra `outputs/skill-structured-output-designer.md`. Với một đối tượng trích xuất văn bản tự do (hóa đơn, phiếu hỗ trợ, CV, v.v.), skill tạo ra một JSON Schema 2020-12 tương thích strict mode và một model Pydantic phản chiếu nó, với xử lý từ chối và thử lại có kiểu được dựng sẵn khung.

## Bài tập

1. Chạy `code/main.py`. Thêm trường hợp thử nghiệm thứ tư có `total_usd` là số âm. Xác nhận bộ kiểm tra từ chối nó với đường dẫn ràng buộc `minimum`.

2. Mở rộng bộ kiểm tra để hỗ trợ `oneOf` có trường phân biệt. Trường hợp phổ biến: `line_item` là sản phẩm hoặc dịch vụ, gắn thẻ bởi `kind`. Strict mode có các quy tắc tinh tế ở đây; hãy xem hướng dẫn structured outputs của OpenAI.

3. Viết cùng schema Invoice bằng Pydantic BaseModel và so sánh đầu ra `model_json_schema()` với schema bạn tự viết tay. Xác định trường duy nhất mà Pydantic đặt mặc định mà bản viết tay bỏ qua.

4. Đo tỷ lệ từ chối. Tạo mười đầu vào không nên trích xuất được (lời bài hát, chứng minh toán học, email trống) và chạy chúng qua một nhà cung cấp thật có strict mode. Đếm số lần từ chối so với đầu ra bịa. Đây là căn cứ chuẩn của bạn cho chiến lược thử lại nhận biết từ chối.

5. Đọc hướng dẫn structured outputs của OpenAI từ đầu đến cuối. Xác định cấu trúc duy nhất mà nó cấm rõ ràng trong strict mode nhưng JSON Schema thông thường cho phép. Sau đó thiết kế một schema dùng cấu trúc bị cấm đó một cách không thiết yếu và tái cấu trúc nó để tương thích strict.

## Thuật ngữ chính

| Thuật ngữ | Mọi người nói | Thực chất nghĩa là |
|------|----------------|------------------------|
| JSON Schema 2020-12 | "Đặc tả schema" | Phương ngữ schema dự thảo IETF mà mọi nhà cung cấp hiện đại đều nói |
| Strict mode | "Schema được bảo đảm" | Cờ của OpenAI áp đặt schema qua giải mã có ràng buộc |
| Constrained decoding | "Che logit" | Áp đặt lúc giải mã, che các token kế tiếp không hợp lệ |
| Refusal | "Model từ chối" | Kết quả có kiểu khi đầu vào không khớp schema |
| Parse error | "JSON không hợp lệ" | Đầu ra không phân tích được thành JSON; bất khả thi dưới strict |
| Schema violation | "Sai hình dạng" | Phân tích được nhưng vi phạm kiểu / required / enum / khoảng |
| `additionalProperties: false` | "Không cho phép thêm" | Cấm trường không biết; bắt buộc ở OpenAI strict |
| Pydantic BaseModel | "Đầu ra có kiểu" | Lớp Python sinh và kiểm tra JSON Schema |
| Zod schema | "Kiểu đầu ra TypeScript" | Schema lúc chạy của TS để kiểm tra đầu ra nhà cung cấp |
| Grammar enforcement | "Giải mã có ràng buộc trọng số mở" | Che logit dựa trên FSM, như trong outlines / guidance |

## Đọc thêm

- [OpenAI — Structured outputs](https://platform.openai.com/docs/guides/structured-outputs) — strict mode, từ chối và các yêu cầu schema
- [OpenAI — Introducing structured outputs](https://openai.com/index/introducing-structured-outputs-in-the-api/) — bài công bố tháng 8/2024 giải thích bảo đảm giải mã
- [Pydantic AI — Output](https://ai.pydantic.dev/output/) — ràng buộc output_type có kiểu, tuần tự hóa cho từng nhà cung cấp
- [JSON Schema — 2020-12 release notes](https://json-schema.org/draft/2020-12/release-notes) — đặc tả chuẩn
- [Microsoft — Structured outputs in Azure OpenAI](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/structured-outputs) — ghi chú triển khai doanh nghiệp và các lưu ý strict mode

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/parallel-and-streaming-tool-calls) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/tool-schema-design)
