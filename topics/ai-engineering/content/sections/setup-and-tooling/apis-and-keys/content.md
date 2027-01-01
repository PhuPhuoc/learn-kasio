---
schema: 1
id: apis-and-keys
legacyId: phase-00-setup-and-tooling/04-apis-and-keys
title: API và khóa truy cập
order: 4
numLabel: "04"
durationMin: 30
type: Thực hành
language: Python, TypeScript
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/04-apis-and-keys/docs/en.md
---

API AI hoạt động theo mô hình gửi yêu cầu rồi nhận phản hồi. Mỗi nhà cung cấp có cách ghi các trường và thiết lập riêng.





## Mục tiêu học tập

- Cất khóa API bằng biến môi trường hoặc tệp `.env`.
- Gọi API LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* bằng SDK Python của Anthropic và bằng HTTP trực tiếp.
- So sánh định dạng yêu cầu, phản hồi ở hai cách để chẩn đoán lỗi.
- Nhận biết lỗi xác thực và lỗi vượt giới hạn lượt gọi.

## Vấn đề

Từ Phase 11 bạn sẽ gọi API mô hình ngôn ngữ lớn của Anthropic, OpenAI hoặc Google. Sang Phase 13–16, agent có thể gọi API nhiều lần trong một tác vụ. Bài này giúp bạn hiểu khóa dùng vào đâu, cất ở đâu và gửi yêu cầu đầu tiên thế nào.

## Khái niệm

![Ứng dụng gửi yêu cầu qua endpoint, máy chủ kiểm tra khóa rồi trả JSON hoặc trả lỗi](assets/04-luong-goi-api.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Ứng dụng Python hoặc TypeScript"]
    B["Endpoint API · Kiểm tra khóa"]
    C["Xử lý yêu cầu mô hình"]
    D["Phản hồi JSON · Nội dung và số token"]
    E["Phản hồi lỗi · Ví dụ 401"]
    A -->|"HTTP kèm khóa và dữ liệu"| B
    B -->|"Khóa hợp lệ"| C
    B -->|"Lỗi xác thực"| E
    C --> D
```

</details>

Với các API mô hình trong bài, một lượt gọi gồm các thành phần sau.

1. **Endpoint** là URL tiếp nhận yêu cầu.
2. **API key** là khóa xác thực, để máy chủ biết tài khoản nào được phép gọi.
3. **Request body** là dữ liệu yêu cầu. Ví dụ gồm mã mô hình và nội dung bạn gửi.
4. **Response body** là dữ liệu trả về. Ví dụ gồm câu trả lời, thông tin sử dụng và lý do dừng.

## Thực hành

### Bước 1. Cất khóa API

Đọc khóa từ biến môi trường khi chương trình chạy. Trong ví dụ, hãy thay chuỗi mẫu bằng khóa trên máy của bạn.

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
export OPENAI_API_KEY="sk-..."
```

Bạn cũng có thể dùng một tệp `.env`. Thêm tệp này vào `.gitignore` để Git bỏ qua. Để các đoạn chương trình bên dưới thấy biến, bạn cần nạp tệp vào môi trường hoặc dùng cơ chế đọc `.env` của ứng dụng.

```text
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
```

### Bước 2. Gọi API đầu tiên bằng Python

```python
import os

import anthropic

client = anthropic.Anthropic()

MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-5")

response = client.messages.create(
    model=MODEL,
    max_tokens=256,
    messages=[{"role": "user", "content": "What is a neural network in one sentence?"}]
)

print(response.content[0].text)
```

`LLM_MODEL` chọn mã mô hình Anthropic. Ví dụ đặt mặc định là alias Sonnet không kèm ngày. Các nhà cung cấp khác như OpenAI và Google cũng dùng khóa cùng mã mô hình, nhưng có SDK, endpoint và cấu trúc dữ liệu riêng.

### Bước 3. Gọi API đầu tiên bằng TypeScript

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const MODEL = process.env.LLM_MODEL ?? "claude-sonnet-5";

const response = await client.messages.create({
  model: MODEL,
  max_tokens: 256,
  messages: [{ role: "user", content: "What is a neural network in one sentence?" }],
});

console.log(response.content[0].text);
```

### Bước 4. Gọi HTTP trực tiếp

```python
import os
import urllib.request
import json

url = "https://api.anthropic.com/v1/messages"
headers = {
    "Content-Type": "application/json",
    "x-api-key": os.environ["ANTHROPIC_API_KEY"],
    "anthropic-version": "2023-06-01",
}
body = json.dumps({
    "model": os.environ.get("LLM_MODEL", "claude-sonnet-5"),
    "max_tokens": 256,
    "messages": [{"role": "user", "content": "What is a neural network in one sentence?"}],
}).encode()

req = urllib.request.Request(url, data=body, headers=headers, method="POST")
with urllib.request.urlopen(req) as resp:
    result = json.loads(resp.read())
    print(result["content"][0]["text"])
```

Đây là công việc SDK thực hiện bên trong. Nhìn yêu cầu HTTP thô giúp bạn kiểm tra URL, header xác thực và dữ liệu gửi đi khi lời gọi gặp lỗi.

## Áp dụng

Các API xuất hiện ở những phần sau của khóa.

| API | Phần sử dụng | Ghi chú về truy cập |
|---|---|---|
| Anthropic (Claude) | Phase 11–16, agent và công cụ | Kiểm tra tín dụng và điều kiện hiện tại của tài khoản. |
| OpenAI | Phase 11, so sánh nhà cung cấp | Kiểm tra tín dụng và điều kiện hiện tại của tài khoản. |
| Hugging Face | Phase 4–10, mô hình và dataset | Khóa chủ yếu dùng các tài nguyên công khai. |

Thiết lập từng tài khoản khi bài học cần đến nó.

## Đầu ra của bài

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hỗ trợ chẩn đoán lỗi API của bài.

- `outputs/prompt-api-troubleshooter.md` giải thích cách tìm nguyên nhân các lỗi thường gặp.

## Bài tập

1. Tạo khóa Anthropic và gọi API lần đầu.
2. Chạy bản HTTP trực tiếp rồi so phản hồi với bản SDK.
3. Cố ý dùng khóa giả rồi đọc thông báo lỗi.

### Gợi ý

**Bài 1.** Tạo khóa trong Anthropic Console, đặt biến `ANTHROPIC_API_KEY`, rồi chạy `code/first_api_call.py`. Thành công khi chương trình in phản hồi của mô hình.

**Bài 2.** Hai hàm trong `code/first_api_call.py` chỉ in văn bản và số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Thêm `print(response)` trong `call_with_sdk()` và `print(result)` trong `call_raw_http()` để xem phản hồi đầy đủ. Đối chiếu `content`, `usage` và `stop_reason` giữa trường JSON và thuộc tính đối tượng SDK.

**Bài 3.** Đặt `ANTHROPIC_API_KEY` thành giá trị giả trong riêng một phiên terminal rồi chạy lại. Tìm mã HTTP và loại lỗi. Lỗi xác thực ở ví dụ này trả về mã 401.

## Thuật ngữ

| Thuật ngữ | Cách gọi dễ hiểu | Ý nghĩa |
|---|---|---|
| API key | Khóa vào API | Chuỗi dùng để xác thực và cấp quyền cho yêu cầu của tài khoản. |
| Rate limit | Giới hạn tốc độ gọi | Hạn mức yêu cầu hoặc token trong một khoảng thời gian. |
| Token | Đơn vị xử lý văn bản | Đơn vị mô hình nhận và trả. Hệ thống thường đếm token đầu vào và đầu ra riêng. |
| Streaming | Nhận dữ liệu dần | Đọc từng phần phản hồi khi máy chủ gửi tới. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/gpu-setup-and-cloud) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/jupyter-notebooks)
