---
schema: 1
id: structured-outputs
legacyId: phase-11-llm-engineering/03-structured-outputs
title: "Đầu ra có cấu trúc: JSON, kiểm tra schema và giải mã có ràng buộc"
order: 3
numLabel: "03"
durationMin: 90
type: Thực hành xây dựng
language: Python
prereq: Phase 10 bài 01–05
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/03-structured-outputs/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/structured-outputs/code/main.py) · [main.ts](/api/resources/ai-engineering/llm-engineering/structured-outputs/code/main.ts)

> LLM trả chuỗi, còn ứng dụng cần dữ liệu có kiểu. Đầu ra có cấu trúc bắc cầu giữa hai phía và tránh phải phân tích văn bản tự do bằng regex lúc sự cố xảy ra.

**Liên quan:** Phase 05 bài 20 giải thích FSM/CFG, logit processor, Outlines và XGrammar ở tầng giải mã. Bài này dùng bề mặt SDK production của OpenAI, Anthropic và Instructor.

## Mục tiêu học tập

- Dùng tham số OpenAI và Anthropic để nhận JSON hoặc đầu ra theo schema.
- Xây lớp Pydantic từ chối đầu ra không hợp lệ và gửi lỗi để sửa ở lượt thử lại.
- Giải thích cơ chế loại token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* không hợp lệ ngay khi sinh JSON.
- Thiết kế prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* trích xuất đưa văn bản tự do về dữ liệu có kiểu.

## Bài toán

Bạn yêu cầu trích tên, giá và tồn kho. Mô hình trả lời bằng câu có nghĩa đúng: tai nghe Sony WH-1000XM5 giá 348 USD và đang có hàng.

```
The product is the Sony WH-1000XM5 headphones, which cost $348.00 and are currently in stock.
```

Hệ thống kho cần `{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true}`, tức đúng khóa, đúng kiểu và đúng ràng buộc. Thêm câu “Trả JSON” vào prompt có thể đúng khoảng 90%. Phần còn lại hay có hàng rào Markdown, lời dẫn hoặc dấu đóng sai. Khi parser gặp lỗi, thử lại có thể cho dữ liệu khác và tạo thêm lỗi nhất quán.

Model sinh token từ trái sang phải, mỗi bước chọn trong từ vựng hơn 100.000 mục. Sau `{"price":`, ngữ pháp JSON chỉ cho những mở đầu giá trị phù hợp như chữ số, dấu trừ, dấu nháy, `null`, `true`, `false` hoặc cấu trúc JSON, còn schema số thu tập hợp này hẹp hơn. Một từ tiếng Anh hợp nghĩa vẫn có thể sai cú pháp. Can thiệp ở bộ giải mã giúp loại lựa chọn đó trước khi sinh.

## Khái niệm

### Bốn mức kiểm soát

```mermaid
flowchart TD
    Q{"Ứng dụng cần gì?"} -->|Văn bản tự do| A["Chỉ dẫn trong prompt"]
    Q -->|JSON hợp cú pháp| B["JSON mode"]
    Q -->|Đúng khóa, kiểu và giới hạn| C["Chế độ schema"]
    C --> D["Loại token sai trong lúc sinh"]
    D --> E["Kiểm chứng giá trị từ dữ liệu nguồn"]
```

| Mức | Bảo đảm và giới hạn |
|---|---|
| Chỉ dùng prompt | Yêu cầu JSON bằng lời. Mô hình có thể thêm tiền tố, hàng rào Markdown, kết thúc sớm hoặc trả cấu trúc khác |
| JSON mode | API hướng định dạng JSON hợp cú pháp, ví dụ OpenAI `response_format: { type: "json_object" }`. Giá trị vẫn có thể thừa khóa, thiếu trường hoặc sai kiểu |
| Schema mode | API nhận JSON Schema. Ví dụ OpenAI `json_schema` hoặc schema công cụ, Anthropic `input_schema` của tool, Gemini `response_schema` với `response_mime_type: "application/json"`. Bảo đảm cụ thể phụ thuộc chế độ strict, tập schema hỗ trợ và trạng thái hoàn tất |
| Giải mã có ràng buộc | Ở mỗi bước, đặt xác suất token dẫn tới đầu ra sai về 0. Ví dụ nếu phải sinh số thì cấm chữ cái. Đây là ý tưởng của structured outputs và thư viện Outlines, Guidance |

### JSON Schema là hợp đồng

```json
{
  "type": "object",
  "properties": {
    "product": { "type": "string" },
    "price": { "type": "number", "minimum": 0 },
    "in_stock": { "type": "boolean" },
    "categories": {
      "type": "array",
      "items": { "type": "string" }
    }
  },
  "required": ["product", "price", "in_stock"]
}
```

Schema mô tả object có `product` kiểu chuỗi, `price` là số không âm, `in_stock` kiểu boolean và `categories` là mảng chuỗi tùy chọn. Lớp kiểm tra từ chối đối tượng sai. Schema cũng mô tả object lồng nhau, kiểu phần tử mảng, enum, regex cho chuỗi và các phép `oneOf`, `anyOf`, `allOf`.

### Mẫu dùng Pydantic

Định nghĩa lớp Python để Pydantic sinh schema thay vì viết tay. SDK OpenAI và Instructor có thể nhận lớp mô hình rồi trả instance đã kiểm tra. Instructor tự thử lại nếu lần đầu không hợp lệ.

```python
from pydantic import BaseModel

class Product(BaseModel):
    product: str
    price: float
    in_stock: bool
    categories: list[str] = []
```

### Gọi hàm và công cụ

Khai báo các hàm với tham số có kiểu. LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trả tên và đối số có cấu trúc. OpenAI gọi là function calling, Anthropic gọi là tool use. Nếu có mười schema trích xuất và mô hình cần chọn đúng loại theo đầu vào, tool use giúp vừa chọn schema vừa điền đối số.

```mermaid
flowchart TD
    Q["Văn bản mô tả sản phẩm"] --> M["Mô hình chọn extract_product"]
    M --> A["Đối số: tên, giá, còn hàng"]
    A --> V{"Đúng schema?"}
    V -->|Có| R["Đối tượng sản phẩm"]
    V -->|Sai| E["Lỗi có trường và kiểu"]
```

### Lỗi thường gặp

- **Bịa giá trị.** `{"price": 299.99}` hợp kiểu dù nguồn ghi 348. Đối chiếu dữ liệu gốc mới bắt được lỗi giá trị.
- **Sai enum.** `"available"` đồng nghĩa với `"in_stock"` nhưng nằm ngoài tập `["in_stock", "out_of_stock", "preorder"]`. Giải mã theo ràng buộc có thể loại trước.
- **Lồng sâu.** Bốn mức trở lên tạo thêm vị trí có thể sai.
- **Độ dài mảng.** Dùng `minItems`, `maxItems`. Hỗ trợ cưỡng chế ở lúc sinh tùy nhà cung cấp.
- **Bỏ trường tùy chọn.** Với trường quan trọng cho ứng dụng, khai báo bắt buộc nhưng cho phép `null` khi thiếu dữ liệu.

![Từ văn bản tự do đến đối tượng dùng được](assets/mx-schema-funnel.png)

*Từ văn bản tự do đến đối tượng dùng được*

## Tự xây dựng

### Bước 1. Bộ kiểm tra JSON Schema

Tự viết validator xác định object Python có đúng hợp đồng ở đầu ra hay không.

```python
import json

def validate_schema(data, schema):
    errors = []
    _validate(data, schema, "", errors)
    return errors

def _validate(data, schema, path, errors):
    schema_type = schema.get("type")

    if schema_type == "object":
        if not isinstance(data, dict):
            errors.append(f"{path}: expected object, got {type(data).__name__}")
            return
        for key in schema.get("required", []):
            if key not in data:
                errors.append(f"{path}.{key}: required field missing")
        properties = schema.get("properties", {})
        for key, value in data.items():
            if key in properties:
                _validate(value, properties[key], f"{path}.{key}", errors)

    elif schema_type == "array":
        if not isinstance(data, list):
            errors.append(f"{path}: expected array, got {type(data).__name__}")
            return
        min_items = schema.get("minItems", 0)
        max_items = schema.get("maxItems", float("inf"))
        if len(data) < min_items:
            errors.append(f"{path}: array has {len(data)} items, minimum is {min_items}")
        if len(data) > max_items:
            errors.append(f"{path}: array has {len(data)} items, maximum is {max_items}")
        items_schema = schema.get("items", {})
        for i, item in enumerate(data):
            _validate(item, items_schema, f"{path}[{i}]", errors)

    elif schema_type == "string":
        if not isinstance(data, str):
            errors.append(f"{path}: expected string, got {type(data).__name__}")
            return
        enum_values = schema.get("enum")
        if enum_values and data not in enum_values:
            errors.append(f"{path}: '{data}' not in allowed values {enum_values}")

    elif schema_type == "number":
        if not isinstance(data, (int, float)):
            errors.append(f"{path}: expected number, got {type(data).__name__}")
            return
        minimum = schema.get("minimum")
        maximum = schema.get("maximum")
        if minimum is not None and data < minimum:
            errors.append(f"{path}: {data} is less than minimum {minimum}")
        if maximum is not None and data > maximum:
            errors.append(f"{path}: {data} is greater than maximum {maximum}")

    elif schema_type == "boolean":
        if not isinstance(data, bool):
            errors.append(f"{path}: expected boolean, got {type(data).__name__}")

    elif schema_type == "integer":
        if not isinstance(data, int) or isinstance(data, bool):
            errors.append(f"{path}: expected integer, got {type(data).__name__}")
```

### Bước 2. Đổi mô hình kiểu Pydantic thành schema

Tạo bộ chuyển từ khai báo lớp sang JSON Schema.

```python
class SchemaField:
    def __init__(self, field_type, required=True, default=None, enum=None, minimum=None, maximum=None):
        self.field_type = field_type
        self.required = required
        self.default = default
        self.enum = enum
        self.minimum = minimum
        self.maximum = maximum

def python_type_to_schema(field):
    type_map = {
        str: "string",
        int: "integer",
        float: "number",
        bool: "boolean",
    }

    schema = {}

    if field.field_type in type_map:
        schema["type"] = type_map[field.field_type]
    elif field.field_type == list:
        schema["type"] = "array"
        schema["items"] = {"type": "string"}
    elif isinstance(field.field_type, dict):
        schema = field.field_type

    if field.enum:
        schema["enum"] = field.enum
    if field.minimum is not None:
        schema["minimum"] = field.minimum
    if field.maximum is not None:
        schema["maximum"] = field.maximum

    return schema

def model_to_schema(name, fields):
    properties = {}
    required = []

    for field_name, field in fields.items():
        properties[field_name] = python_type_to_schema(field)
        if field.required:
            required.append(field_name)

    return {
        "type": "object",
        "properties": properties,
        "required": required,
    }
```

### Bước 3. Bộ lọc token hợp lệ

Mô phỏng bước tiếp theo từ chuỗi JSON chưa hoàn chỉnh và schema.

```python
def next_valid_tokens(partial_json, schema):
    stripped = partial_json.strip()

    if not stripped:
        return ["{"]

    try:
        json.loads(stripped)
        return ["<EOS>"]
    except json.JSONDecodeError:
        pass

    last_char = stripped[-1] if stripped else ""

    if last_char == "{":
        return ['"', "}"]
    elif last_char == '"':
        if stripped.endswith('":'):
            return ['"', "0-9", "true", "false", "null", "[", "{"]
        return ["a-z", '"']
    elif last_char == ":":
        return [" ", '"', "0-9", "true", "false", "null", "[", "{"]
    elif last_char == ",":
        return [" ", '"', "{", "["]
    elif last_char in "0123456789":
        return ["0-9", ".", ",", "}", "]"]
    elif last_char == "}":
        return [",", "}", "]", "<EOS>"]
    elif last_char == "]":
        return [",", "}", "<EOS>"]
    elif last_char == "[":
        return ['"', "0-9", "true", "false", "null", "{", "[", "]"]
    else:
        return ["any"]

def demonstrate_constrained_decoding():
    partial_states = [
        '',
        '{',
        '{"product"',
        '{"product":',
        '{"product": "Sony"',
        '{"product": "Sony",',
        '{"product": "Sony", "price":',
        '{"product": "Sony", "price": 348',
        '{"product": "Sony", "price": 348}',
    ]

    print(f"{'Partial JSON':<45} {'Valid Next Tokens'}")
    print("-" * 80)
    for state in partial_states:
        valid = next_valid_tokens(state, {})
        display = state if state else "(empty)"
        print(f"{display:<45} {valid}")
```

### Bước 4. Pipeline trích xuất

Khai báo schema, mô phỏng LLM, kiểm tra đầu ra và xử lý thử lại.

```python
def simulate_llm_extraction(text, schema, attempt=0):
    if "headphones" in text.lower() or "sony" in text.lower():
        if attempt == 0:
            return '{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true, "categories": ["audio", "headphones"]}'
        return '{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true}'

    if "laptop" in text.lower():
        return '{"product": "MacBook Pro 16", "price": 2499.00, "in_stock": false, "categories": ["computers"]}'

    return '{"product": "Unknown", "price": 0, "in_stock": false}'

def extract_with_retry(text, schema, max_retries=3):
    for attempt in range(max_retries):
        raw = simulate_llm_extraction(text, schema, attempt)

        try:
            data = json.loads(raw)
        except json.JSONDecodeError as e:
            print(f"  Attempt {attempt + 1}: JSON parse error -- {e}")
            continue

        errors = validate_schema(data, schema)
        if not errors:
            return data

        print(f"  Attempt {attempt + 1}: Schema validation errors -- {errors}")

    return None

product_schema = {
    "type": "object",
    "properties": {
        "product": {"type": "string"},
        "price": {"type": "number", "minimum": 0},
        "in_stock": {"type": "boolean"},
        "categories": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["product", "price", "in_stock"],
}
```

### Bước 5. Chạy toàn pipeline

```python
def run_demo():
    print("=" * 60)
    print("  Structured Output Pipeline Demo")
    print("=" * 60)

    print("\n--- Schema Definition ---")
    product_fields = {
        "product": SchemaField(str),
        "price": SchemaField(float, minimum=0),
        "in_stock": SchemaField(bool),
        "categories": SchemaField(list, required=False),
    }
    generated_schema = model_to_schema("Product", product_fields)
    print(json.dumps(generated_schema, indent=2))

    print("\n--- Schema Validation ---")
    test_cases = [
        ({"product": "Test", "price": 10.0, "in_stock": True}, "Valid object"),
        ({"product": "Test", "price": -5.0, "in_stock": True}, "Negative price"),
        ({"product": "Test", "in_stock": True}, "Missing price"),
        ({"product": "Test", "price": "ten", "in_stock": True}, "String as price"),
        ("not an object", "String instead of object"),
    ]

    for data, label in test_cases:
        errors = validate_schema(data, product_schema)
        status = "PASS" if not errors else f"FAIL: {errors}"
        print(f"  {label}: {status}")

    print("\n--- Constrained Decoding Simulation ---")
    demonstrate_constrained_decoding()

    print("\n--- Extraction Pipeline ---")
    texts = [
        "The Sony WH-1000XM5 headphones are priced at $348 and currently available.",
        "The new MacBook Pro 16-inch laptop costs $2499 but is sold out.",
        "This is a random sentence with no product info.",
    ]

    for text in texts:
        print(f"\n  Input: {text[:60]}...")
        result = extract_with_retry(text, product_schema)
        if result:
            print(f"  Output: {json.dumps(result)}")
        else:
            print(f"  Output: FAILED after retries")
```

## Đưa vào sử dụng

### OpenAI Structured Outputs

```python
# from openai import OpenAI
# from pydantic import BaseModel
#
# client = OpenAI()
#
# class Product(BaseModel):
#     product: str
#     price: float
#     in_stock: bool
#
# response = client.beta.chat.completions.parse(
#     model="gpt-5-mini",
#     messages=[
#         {"role": "system", "content": "Extract product information."},
#         {"role": "user", "content": "Sony WH-1000XM5, $348, in stock"},
#     ],
#     response_format=Product,
# )
#
# product = response.choices[0].message.parsed
# print(product.product, product.price, product.in_stock)
```

Chế độ schema ràng buộc lúc sinh, nên phản hồi hoàn tất theo schema được hỗ trợ có thể được parse trực tiếp. Ứng dụng vẫn cần xử lý tình huống từ chối, đầu ra bị cắt và tính đúng của giá trị.

### Anthropic Tool Use

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-opus-4-7",
#     max_tokens=1024,
#     tools=[{
#         "name": "extract_product",
#         "description": "Extract product information from text",
#         "input_schema": {
#             "type": "object",
#             "properties": {
#                 "product": {"type": "string"},
#                 "price": {"type": "number"},
#                 "in_stock": {"type": "boolean"},
#             },
#             "required": ["product", "price", "in_stock"],
#         },
#     }],
#     messages=[{"role": "user", "content": "Extract: Sony WH-1000XM5, $348, in stock"}],
# )
```

Claude đưa dữ liệu vào đối số công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* theo `input_schema`. Mục tiêu là kết quả có kiểu như trên, qua một giao diện khác. Điều kiện bảo đảm phụ thuộc cấu hình gọi công cụ.

### Thư viện Instructor

```python
# pip install instructor
# import instructor
# from openai import OpenAI
# from pydantic import BaseModel
#
# client = instructor.from_openai(OpenAI())
#
# class Product(BaseModel):
#     product: str
#     price: float
#     in_stock: bool
#
# product = client.chat.completions.create(
#     model="gpt-5-mini",
#     response_model=Product,
#     messages=[{"role": "user", "content": "Sony WH-1000XM5, $348, in stock"}],
# )
```

Instructor bọc LLM client và dùng Pydantic kiểm tra đầu ra. Nó gửi lỗi kiểm tra vào ngữ cảnh lần kế để mô hình tự sửa, trong giới hạn số lần thử đã cấu hình và trên nhiều nhà cung cấp.

## Đóng gói sản phẩm

`outputs/prompt-structured-extractor.md` là mẫu nhận văn bản và JSON Schema để trích xuất JSON. `outputs/skill-structured-outputs.md` giúp chọn cách triển khai theo nhà cung cấp, độ tin cậy và độ phức tạp schema.

**Mẫu thực hành kèm theo**

- [prompt-structured-extractor.md](/api/resources/ai-engineering/llm-engineering/structured-outputs/outputs/prompt-structured-extractor.md) — Đưa schema và văn bản gốc. Phân tích trường bắt buộc, kiểu, enum và từng mức lồng. Nêu rõ cách xử lý thiếu dữ liệu và dùng điểm tin cậy riêng nếu schema cho phép. Parse và kiểm tra lại object trước khi ứng dụng dùng.
- [skill-structured-outputs.md](/api/resources/ai-engineering/llm-engineering/structured-outputs/outputs/skill-structured-outputs.md) — Chọn prompt thuần cho prototype, JSON mode nếu định dạng là đủ, và schema mode cho ràng buộc kiểu. Dùng tool use khi model cần chọn thao tác và Instructor khi cần validate/retry qua nhiều API. Rà enum, optional/null, độ sâu, kiểu số và lỗi bị cắt.

## Bài tập

1. Thêm `oneOf` vào validator. Dữ liệu phải khớp đúng một schema, chẳng hạn `Product` hoặc `Service` có hình dạng khác nhau.
2. Viết “schema diff” phân biệt thay đổi phá tương thích và thay đổi tương thích. Xét bỏ trường bắt buộc, đổi kiểu, thêm trường tùy chọn và nới ràng buộc trên phía consumer.
3. Tạo mô phỏng constrained decoding thực tế hơn. Cho schema và 100 token gồm chữ, số, dấu câu và từ khóa, sinh dần và mask token sai. Đo tỷ lệ từ vựng hợp lệ ở từng vị trí.
4. Viết 50 mô tả sản phẩm kèm JSON gán nhãn tay. Đo exact match, độ chính xác từng trường và tuân thủ kiểu. Tìm trường khó nhất.
5. Gắn điểm tin cậy từng trường từ xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* token hoặc sự nhất quán qua ba lượt trích. Đưa trường điểm thấp cho người duyệt.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| JSON mode | Trả JSON | Cờ API nhắm cú pháp JSON hợp lệ |
| Structured output | JSON có kiểu | Đúng khóa, kiểu và ràng buộc schema |
| Constrained decoding | Sinh có hướng dẫn | Loại token tạo ra đầu ra sai ở từng bước |
| JSON Schema | Mẫu JSON | Ngôn ngữ khai báo cấu trúc, kiểu và ràng buộc |
| Pydantic | Mô hình dữ liệu Python | Kiểm tra kiểu và sinh schema, được FastAPI và Instructor dùng |
| Function calling | Gọi công cụ | Đầu ra là tên hàm và đối số có cấu trúc |
| Instructor | Pydantic cho LLM | Client bọc, kiểm tra và thử lại để trả instance có kiểu |
| Token masking | Lọc từ vựng | Đặt xác suất token bị loại về 0 |
| Schema compliance | Đúng hình dạng | Có đủ trường, đúng kiểu, đúng giới hạn và không thừa trường bị cấm |
| Retry loop | Vòng thử lại | Gửi lỗi về để sửa trong giới hạn số lượt |

## Đọc thêm

- [OpenAI Structured Outputs Guide](https://platform.openai.com/docs/guides/structured-outputs) — giải mã theo schema qua API OpenAI.
- [Willard & Louf, 2023 -- "Efficient Guided Generation for Large Language Models"](https://arxiv.org/abs/2307.09702) — cách Outlines biên dịch schema thành máy trạng thái hữu hạn.
- [Instructor documentation](https://python.useinstructor.com/) — kiểm tra Pydantic và retry.
- [Anthropic Tool Use Guide](https://docs.anthropic.com/en/docs/tool-use) — gọi công cụ Claude với `input_schema`.
- [JSON Schema specification](https://json-schema.org/) — đặc tả ngôn ngữ schema.
- [Outlines library](https://github.com/outlines-dev/outlines) — giải mã có ràng buộc từ regex và schema.
- [Dong et al., "XGrammar: Flexible and Efficient Structured Generation Engine for Large Language Models" (MLSys 2025)](https://arxiv.org/abs/2411.15100) — máy tự động ngăn xếp, mốc mask khoảng 100 ns mỗi token trong bài báo.
- [Beurer-Kellner et al., "Prompting Is Programming: A Query Language for Large Language Models" (LMQL)](https://arxiv.org/abs/2212.06094) — sinh có kiểu và ràng buộc như một ngôn ngữ truy vấn.
- [Microsoft Guidance (framework docs)](https://github.com/guidance-ai/guidance) — sinh theo template dùng với nhiều nhà cung cấp.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/few-shot-cot) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/embeddings)
