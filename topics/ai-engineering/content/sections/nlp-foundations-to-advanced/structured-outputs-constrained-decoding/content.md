---
schema: 1
id: structured-outputs-constrained-decoding
legacyId: phase-05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding
title: Đầu ra có cấu trúc và giải mã ràng buộc
order: 20
numLabel: "20"
durationMin: 60
type: Thực hành
language: Python
prereq: Phase 05, bài 17 và 19
summary: Thay vì chỉ nhắc mô hình trả JSON, bộ giải mã có thể loại token làm vi
  phạm ngữ pháp ngay lúc sinh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/docs/en.md
---

## Vấn đề

Nếu cần một nhãn `positive`, `negative` hoặc `neutral` mà mô hình trả cả đoạn giải thích, parser có thể bỏ hết kết quả. Ba cách áp hợp đồng gồm yêu cầu bằng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, API đầu ra có cấu trúc của nhà cung cấp, và ràng buộc trước khi lấy mẫu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Prompt đơn giản nhưng có lỗi định dạng. API có thể đảm bảo schema hỗ trợ khi quá trình sinh hoàn tất. Decoder cục bộ áp ngữ pháp theo từng bước.

Một bộ phân loại có thể có F1 bằng 0 do parser không đọc được nhãn dù văn bản chứa dự đoán đúng. Bài đặt ba mức cạnh nhau: nguyên văn yêu cầu “chỉ trả JSON” là mức gợi ý, API như `response_format`, tool use hoặc JSON mode hỗ trợ schema theo nhà cung cấp, còn giải mã có ràng buộc điều khiển phân phối ở từng bước để duy trì ngữ pháp trên mô hình cục bộ. Mức phù hợp tùy quyền truy cập vào logits *(chú thích: vector điểm số thô trước khi qua softmax)* và độ phức tạp của schema.

## Khái niệm

```mermaid
flowchart TD
    G["Schema, regex hoặc CFG"] --> S["Trạng thái grammar của tiền tố"]
    M["Logits cho toàn vocab"] --> F["Che token không hợp lệ"]
    S --> F
    F --> P["Softmax và lấy mẫu token còn lại"]
    P --> S
```

Logit processor tính các token có thể nối vào trạng thái hiện tại, đặt logits còn lại thành $-\infty$. Softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* chỉ phân bổ xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* cho phần hợp lệ. API cần xử lý riêng trường hợp cắt vì độ dài, từ chối hoặc lỗi dịch vụ.

- **Outlines** biên dịch regex hay JSON Schema phù hợp thành trạng thái FSM. Cần kiểm tra khả năng xử lý đệ quy theo backend.
- **XGrammar/llguidance** dùng CFG cho cấu trúc lồng nhau và tối ưu mask theo token.
- **vLLM** tích hợp ràng buộc JSON, regex, choice và grammar. Tên tham số thay đổi giữa phiên bản, ví dụ bản cũ có `guided_json`.
- **Instructor** dùng Pydantic, parse và thử lại khi sai, không can thiệp trực tiếp vào logits.

Vocab của mô hình có thể cỡ 100.000 token. Bộ áp ràng buộc nằm giữa mô hình và sampler, đối chiếu tiền tố hiện tại với regex, schema hoặc grammar phi ngữ cảnh. FSM có thể tra token tiếp theo từ trạng thái đã biên dịch với chi phí hằng số cho mỗi phép tra. XGrammar và llguidance nhằm xử lý trường hợp lồng hoặc đệ quy với chi phí nhỏ. Một số phiên bản vLLM hỗ trợ các backend như Outlines, XGrammar và lm-format-enforcer. Instructor kiểm tra sau khi sinh nên cơ chế bảo đảm khác với mask ở từng bước.

### Khi ràng buộc có thể nhanh hơn

Grammar thu hẹp tập ứng viên. Nếu đoạn khung cố định như `{"name": "` đã được xác định, một số triển khai đưa thẳng chuỗi token bắt buộc vào quá trình sinh. Tốc độ thực tế còn phụ thuộc chi phí dựng mask.

### Thứ tự trường

Sinh trực tiếp `answer` trước có thể chốt quyết định trước khi mô hình tổng hợp bằng chứng. Đặt một trường chứa căn cứ có thể kiểm tra trước trường kết luận. Đúng schema chưa bảo đảm đúng nội dung.

```json
// BAD
{"answer": "yes", "reasoning": "because ..."}

// GOOD
{"reasoning": "... therefore ...", "answer": "yes"}
```

![Một token sai schema có thể có logit thô cao nhất. Mặt nạ đưa logit của token đó về −∞ trước lấy mẫu.](assets/constrained-decoder.png)

*Một token sai schema có thể có logit thô cao nhất. Mặt nạ đưa logit của token đó về −∞ trước lấy mẫu.*

## Thực hành

### Bước 1. Decoder ràng buộc regex

```python
def mask_logits(logits, valid_token_ids):
    mask = [float("-inf")] * len(logits)
    for tid in valid_token_ids:
        mask[tid] = logits[tid]
    return mask


def generate_constrained(model, tokenizer, prompt, fsm):
    ids = tokenizer.encode(prompt)
    state = fsm.initial_state
    while not fsm.is_accept(state):
        logits = model.next_token_logits(ids)
        valid = fsm.valid_tokens(state, tokenizer)
        logits = mask_logits(logits, valid)
        tok = sample(logits)
        ids.append(tok)
        state = fsm.transition(state, tok)
    return tokenizer.decode(ids)
```

`code/main.py` có FSM độc lập. Hàm `valid_tokens(state, tokenizer)` cần chỉ ra token nối tiếp còn dẫn được tới trạng thái chấp nhận.

### Bước 2. JSON Schema với Outlines

```python
from pydantic import BaseModel
from typing import Literal
import outlines


class Review(BaseModel):
    sentiment: Literal["positive", "negative", "neutral"]
    confidence: float
    evidence_span: str


model = outlines.models.transformers("meta-llama/Llama-3.2-3B-Instruct")
generator = outlines.generate.json(model, Review)

result = generator("Classify: 'The wait staff was attentive and the food arrived hot.'")
print(result)
# Review(sentiment='positive', confidence=0.93, evidence_span='attentive ... hot')
```

Grammar làm các hậu tố sai quy tắc không thể được chọn trong phạm vi schema đã biên dịch. Vẫn kiểm tra đầu ra hoàn tất và ý nghĩa từng trường.

### Bước 3. Instructor và Pydantic

```python
import instructor
from anthropic import Anthropic
from pydantic import BaseModel, Field


class Invoice(BaseModel):
    vendor: str
    total_usd: float = Field(ge=0)
    line_items: list[str]


client = instructor.from_anthropic(Anthropic())
invoice = client.messages.create(
    model="claude-opus-4-7",
    max_tokens=1024,
    response_model=Invoice,
    messages=[{"role": "user", "content": "Extract from: 'Acme Corp $420. Widget, Gizmo.'"}],
)
```

Instructor biểu diễn schema trong yêu cầu, parse và thử lại khi validation lỗi, ví dụ tối đa ba lượt theo bài. Hỗ trợ nhiều nhà cung cấp đổi lại chi phí và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.

### Bước 4. API gốc của nhà cung cấp

```python
from openai import OpenAI

client = OpenAI()
response = client.responses.create(
    model="gpt-5",
    input=[{"role": "user", "content": "Classify: 'The food was cold.'"}],
    text={"format": {"type": "json_schema", "name": "sentiment",
          "schema": {"type": "object", "required": ["sentiment"],
                     "properties": {"sentiment": {"type": "string",
                                                  "enum": ["positive", "negative", "neutral"]}}}}},
)
print(response.output_parsed)
```

Ràng buộc được thực hiện phía máy chủ trên các schema được hỗ trợ. Không cần vận hành mô hình cục bộ nhưng phụ thuộc giao diện nhà cung cấp.

## Các bẫy

- **Đệ quy:** AST và bình luận lồng sâu có thể cần CFG, không nên giả định FSM phẳng biểu diễn vô hạn.
- **Enum quá lớn:** 10.000 lựa chọn có thể chậm biên dịch. Truy hồi top-k trước, rồi ràng buộc vào ứng viên.
- **Grammar quá chặt:** nếu mọi ngày buộc `YYYY-MM-DD`, mô hình có thể bịa ngày thay vì thừa nhận thiếu. Dùng `null` hoặc sentinel.
- **Chốt sớm:** đặt trường bằng chứng trước kết luận nếu cần.
- **JSON mode thuần:** cú pháp JSON hợp lệ vẫn có thể thiếu trường hoặc sai enum; dùng schema đầy đủ.

## Áp dụng

| Trường hợp | Mốc thử |
| --- | --- |
| API với schema đơn giản | Structured output gốc |
| Pydantic, chấp nhận thử lại | Instructor |
| Mô hình local và grammar phẳng | Outlines/FSM |
| Schema đệ quy | XGrammar hoặc llguidance |
| Máy chủ tự phục vụ | Structured decoding của vLLM |

## Đầu ra của bài

Lưu tại `outputs/skill-structured-output-picker.md`.

```markdown
---
name: structured-output-picker
description: Chọn cơ chế sinh có cấu trúc, schema và kiểm thử.
version: 1.0.0
phase: 5
lesson: 20
tags: [nlp, llm, structured-output]
---

1. Chọn API gốc, Instructor, Outlines FSM hoặc XGrammar CFG và nêu lý do.
2. Đặt thứ tự trường bằng chứng trước kết luận, nullable cho giá trị chưa biết, enum hoặc regex và trường bắt buộc.
3. Đề xuất giới hạn thử lại, fallback, xử lý null và ca ngoài phân phối.
4. Đo hợp lệ theo schema, đúng nghĩa, đủ trường và độ trễ p50/p99.
Dùng schema đầy đủ, kiểm tra đệ quy và đánh giá câu trả lời bên cạnh cú pháp.
```

## Bài tập

1. **Dễ.** Yêu cầu mô hình nhỏ như Llama-3.2-3B sinh `Review(sentiment, confidence, evidence_span)` không ràng buộc. Trên 100 review, đo tỉ lệ parse được.
2. **Vừa.** Chạy cùng kho với Outlines JSON. So tuân thủ schema, độ trễ và độ đúng ngữ nghĩa.
3. **Khó.** Tự viết decoder regex `\d{3}-\d{3}-\d{4}` cho số điện thoại tổng hợp, kiểm tra 1.000 mẫu có 0 đầu ra sai định dạng.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Giải mã ràng buộc | Che logits của các token làm grammar sai |
| Logit processor | Ánh xạ logits và trạng thái sang logits đã che |
| FSM | Máy trạng thái hữu hạn để kiểm tra tiền tố hợp lệ |
| CFG | Ngữ pháp phi ngữ cảnh, xử lý cấu trúc đệ quy |
| Thứ tự trường | Thứ tự thông tin xuất hiện ảnh hưởng kết luận sinh tự hồi quy |
| Guided decoding | Cơ chế ràng buộc tích hợp trong máy chủ suy luận |
| JSON mode | Yêu cầu cú pháp JSON, riêng nó chưa kiểm schema |

## Đọc thêm

- [Willard, Louf (2023). Efficient Guided Generation for LLMs](https://arxiv.org/abs/2307.09702) · Phương pháp dẫn hướng dùng trong Outlines.  
- [XGrammar paper (2024)](https://arxiv.org/abs/2411.15100) · Kiểm tra grammar CFG nhanh.  
- [vLLM — Structured Outputs](https://docs.vllm.ai/en/latest/features/structured_outputs.html) · Structured Outputs trong vLLM.  
- [OpenAI — Structured Outputs guide](https://platform.openai.com/docs/guides/structured-outputs) · API và schema hỗ trợ.  
- [Instructor library](https://python.useinstructor.com/) · Pydantic với thử lại.  
- [JSONSchemaBench (2025)](https://arxiv.org/abs/2501.10868) · Benchmark các framework trên JSON Schema.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/subword-tokenization) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/nli-textual-entailment)
