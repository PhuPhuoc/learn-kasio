---
schema: 1
id: prompt-caching
legacyId: phase-11-llm-engineering/15-prompt-caching
title: Cache prompt và cache ngữ cảnh
order: 15
numLabel: "15"
durationMin: 60
type: Thực hành xây dựng
language: Python
prereq: Bài 01, Bài 05, Bài 11
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/15-prompt-caching/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/prompt-caching/code/main.py)

> System prompt 4.000 token và ngữ cảnh RAG 20.000 token đi cùng mọi yêu cầu. Bạn trả tiền cho cả hai mỗi lượt. Prompt caching cho phép nhà cung cấp giữ sẵn prefix và có thể tính phí lượt đọc còn 10% giá thông thường. Bản gốc nêu mức giảm 50–90% chi phí suy luận và 40–85% độ trễ trước token đầu khi bố trí đúng.


## Bài toán

Agent lập trình gửi lại system prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* 15.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho Claude trong mỗi lượt. Hai mươi lượt ở giá 3 USD/triệu token đầu vào tốn 0,90 USD, chưa tính nội dung người dùng. Với 10.000 hội thoại mỗi ngày, phần văn bản cố định tiêu tốn 9.000 USD/ngày.

Rút ngắn prompt có thể làm giảm chất lượng, và mô hình vẫn cần nhận nội dung đó mỗi lượt. Hãy tái sử dụng phần prefix mà nhà cung cấp đã xử lý. Anthropic đưa tính năng này ra mắt tháng 8/2024 và bổ sung TTL một giờ năm 2025. OpenAI tự động hóa cache cuối năm 2024. Google giới thiệu cache ngữ cảnh tường minh cùng Gemini 1.5. Cả ba tích hợp tính năng ở nhóm mô hình tiên tiến.

## Khái niệm

![Prefix ổn định đi trước, phần thay đổi đi sau](assets/prompt-caching.png)

*Prefix ổn định đi trước, phần thay đổi đi sau*

Khi prefix khớp một yêu cầu gần đây, nhà cung cấp dùng lại KV cache thay vì mã hóa lại token. Lượt ghi đầu có thể chịu phụ phí. Những lượt đọc sau được giảm giá.

| Nhà cung cấp | Kiểu API | Chi phí khi trúng cache | Chi phí ghi | TTL mặc định | Khối tối thiểu |
|---|---|---|---|---|---|
| Anthropic | Đánh dấu `cache_control` trên khối nội dung | Giảm 90% giá đầu vào | Phụ phí 25% | 5 phút, có thể chọn 1 giờ | 1.024 token với Sonnet/Opus, 2.048 với Haiku |
| OpenAI | Tự phát hiện prefix | Giảm 50% giá đầu vào | Không phụ phí | Tối đa khoảng 1 giờ, tùy hệ thống | 1.024 token |
| Google (Gemini) | API `CachedContent` tường minh | Phí lưu trữ, đọc khoảng 25% giá chuẩn | Theo token·giờ lưu | Người dùng đặt, mặc định 1 giờ | 4.096 với Flash, 32.768 với Pro |

Đây là bảng thông số minh họa của bài gốc. Các mô hình và dịch vụ có thể áp dụng điều kiện khác nhau. Cả ba cơ chế đều so khớp từ đầu. Khi một token khác, toàn bộ phần sau điểm khác đầu tiên trượt cache. Đưa phần ổn định lên trước và phần thay đổi xuống cuối.

### Bố cục thân thiện với cache

| Thứ tự | Nội dung | Cách cache |
|---:|---|---|
| 1 | System prompt | Cache |
| 2 | Định nghĩa công cụ | Cache |
| 3 | Ví dụ few-shot | Cache |
| 4 | Tài liệu truy xuất | Cache nếu phần này lặp |
| 5 | Lịch sử hội thoại | Có thể cache đến lượt trước |
| 6 | Tin nhắn hiện tại | Để ở cuối vì thay đổi mỗi lượt |

Đặt câu hỏi người dùng lên trước system prompt hay chèn kết quả truy xuất thay đổi giữa các ví dụ few-shot làm cache mất điểm tựa.

### Tính điểm hòa vốn

Theo ví dụ Anthropic TTL 5 phút, một lần ghi giá 1,25× và một lần đọc giá 0,1× cho trung bình 0,675×, tiết kiệm khoảng 32%. Một lần ghi và mười lần đọc cho trung bình khoảng 0,205×, tiết kiệm khoảng 80%. Với TTL một giờ và phí ghi 2× giá cơ sở, cần ít nhất hai lượt đọc mới có lợi. Dùng lại prefix ít nhất ba lần trong TTL là quy tắc thực hành của bài.

![Đọc lại prefix làm giảm chi phí mỗi lượt](assets/prompt-cache-hit.png)

*Đọc lại prefix làm giảm chi phí mỗi lượt*

## Tự xây dựng

### Bước 1. Đánh dấu cache tường minh với Anthropic

```python
import anthropic

client = anthropic.Anthropic()

SYSTEM = [
    {
        "type": "text",
        "text": "You are a senior Python reviewer. Follow the rubric exactly.\n\n" + RUBRIC_15K_TOKENS,
        "cache_control": {"type": "ephemeral"},
    }
]

def review(code: str):
    return client.messages.create(
        model="claude-opus-4-7",
        max_tokens=1024,
        system=SYSTEM,
        messages=[{"role": "user", "content": code}],
    )
```

`cache_control` yêu cầu giữ khối trong 5 phút. Lượt dùng lại trong thời hạn có thể trúng. Hết hạn thì phải ghi lại.

**Các trường usage của phản hồi**

```python
response = review(code_a)
response.usage
# InputTokensUsage(
#     input_tokens=120,
#     cache_creation_input_tokens=15023,   # paid at 1.25x
#     cache_read_input_tokens=0,
#     output_tokens=340,
# )

response_b = review(code_b)
response_b.usage
# cache_creation_input_tokens=0
# cache_read_input_tokens=15023           # paid at 0.1x
```

Kiểm tra cả hai trường trong CI. Nếu `cache_read_input_tokens` liên tục bằng 0, khóa hoặc prefix có thể đang thay đổi.

### Bước 2. Mở rộng TTL lên một giờ

Với batch *(chú thích: nhóm mẫu xử lý cùng lúc)* chạy lâu, TTL 5 phút có thể hết giữa các tác vụ. Đặt `ttl` như sau.

```python
{"type": "text", "text": RUBRIC, "cache_control": {"type": "ephemeral", "ttl": "1h"}}
```

Bản gốc khuyên cân nhắc tùy chọn này nếu một batch dùng lại prefix hơn năm lần. Ghi chú đối chiếu: phần tính điểm hòa vốn dùng giá ghi 2× tổng giá cơ sở. Mục này trong bản gốc diễn giải thành phụ phí 50%, mâu thuẫn với phép tính trước đó. Hãy dùng biểu giá của mô hình đang triển khai để tính.

### Bước 3. Dùng cache tự động của OpenAI

Ví dụ trong bài dùng ngưỡng prefix 1.024 token và mức giảm 50% khi khớp với yêu cầu gần đây.

```python
from openai import OpenAI
client = OpenAI()

resp = client.chat.completions.create(
    model="gpt-5",
    messages=[
        {"role": "system", "content": SYSTEM_PROMPT},   # long and stable
        {"role": "user", "content": user_msg},
    ],
)
resp.usage.prompt_tokens_details.cached_tokens  # the discounted portion
```

Cùng một quy tắc bố cục được áp dụng. Bản gốc nhấn mạnh hai yếu tố có thể làm trượt cache của OpenAI là thay đổi trường `user` tham gia xác định khóa hoặc đổi thứ tự định nghĩa công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*.

### Bước 4. Tạo cache ngữ cảnh tường minh với Gemini

Gemini cho bạn tạo và đặt tên đối tượng cache.

```python
from google import genai
from google.genai import types

client = genai.Client()

cache = client.caches.create(
    model="gemini-3.8-flash",
    config=types.CreateCachedContentConfig(
        display_name="rubric-v3",
        system_instruction=RUBRIC,
        contents=[FEW_SHOT_EXAMPLES],
        ttl="3600s",
    ),
)

resp = client.models.generate_content(
    model="gemini-3.8-flash",
    contents=["Review this code:\n" + code],
    config=types.GenerateContentConfig(cached_content=cache.name),
)
```

Ví dụ tính phí lưu trữ theo token·giờ trong suốt vòng đời cache và phí đọc khoảng một phần tư giá bình thường. Cách này phù hợp khi dùng lại một kho nội dung lớn cho nhiều phiên trong nhiều ngày.

### Bước 5. Đo tỷ lệ trúng trong production

`code/main.py` mô phỏng thống kê ghi, đọc, trượt và chi phí trung bình mỗi 1.000 yêu cầu cho ba nhà cung cấp. Đặt ngưỡng tỷ lệ trúng trước khi triển khai. Bài gốc lấy mức trên 80% lượt đọc sau warmup làm mốc cho nhiều cấu hình Anthropic.

## Các lỗi thường gặp trong năm 2026

- **Timestamp ở đầu.** Chuỗi `"Current time: 2026-04-22 15:30:02"` đầu system prompt sẽ đổi mỗi lượt. Chuyển timestamp xuống sau mốc cache.
- **Thứ tự công cụ thay đổi.** Tuần tự hóa ổn định để việc sắp xếp lại dict không làm hỏng lượt trúng.
- **Văn bản gần giống.** “You are helpful.” và “You are a helpful assistant.” lệch nhau trước mốc, đủ để làm trượt phần sau.
- **Khối quá nhỏ.** Bài lấy ngưỡng Anthropic 1.024 token, 2.048 cho Haiku. Tính năng có thể không kích hoạt mà không báo lỗi.
- **Dashboard gom số liệu.** Tách token dùng và không dùng cache. Giảm lưu lượng có thể bị nhầm với tiết kiệm nhờ cache.

## Đưa vào sử dụng

| Tình huống | Lựa chọn trong bài |
|---|---|
| Agent có system prompt ổn định trên 10.000 token, nhiều lượt | `cache_control` với TTL 5 phút của Anthropic |
| Batch dùng lại prefix hơn 30 phút | Anthropic với `ttl: "1h"` |
| Endpoint GPT-5 serverless, không có hạ tầng riêng | OpenAI tự động, giữ prefix dài và ổn định |
| Dùng lại kho tài liệu hoặc code lớn trong nhiều ngày | `CachedContent` tường minh của Gemini |
| Fallback giữa nhà cung cấp | Giữ bố cục cacheable tương đương để tận dụng lượt trúng tại từng nhà cung cấp |

Kết hợp cache ngữ nghĩa ở [Bài 11](/topics/ai-engineering/sections/llm-engineering/lessons/caching-cost) cho tầng thông điệp người dùng. Cache prompt tái sử dụng prefix trùng token. Cache ngữ nghĩa tái sử dụng kết quả cho câu hỏi cùng ý.

## Đóng gói sản phẩm

Lưu mẫu `outputs/skill-prompt-caching-planner.md`.

```markdown
---
name: prompt-caching-planner
description: Thiết kế bố cục prompt thân thiện với cache và chọn cơ chế cache của nhà cung cấp.
version: 1.0.0
phase: 11
lesson: 15
tags: [llm-engineering, caching, cost]
---

Nhận một prompt (system, công cụ, few-shot, truy xuất, lịch sử, user) và hồ sơ sử dụng (yêu cầu mỗi giờ, TTL cần thiết, nhà cung cấp). Trả về:
1. Bố cục. Sắp các phần và đánh dấu một breakpoint. Giải thích phần nào ổn định và phần nào thay đổi.
2. Chế độ. Chọn Anthropic cache_control, OpenAI tự động hoặc Gemini CachedContent, dựa trên TTL và mức tái sử dụng.
3. Hòa vốn. Tính số lượt đọc dự kiến cho mỗi lượt ghi trong TTL và chi phí ròng so với bỏ cache.
4. Kiểm chứng. Ở CI, xác nhận cache_read_input_tokens > 0 vào lần yêu cầu giống hệt thứ hai. Trên dashboard, tách token cache và token thường.
5. Lỗi dễ xảy ra. Nêu ba nguyên nhân trượt cache có khả năng nhất như timestamp động, thứ tự tool đổi và văn bản gần giống, cùng cách phòng từng lỗi.

Chỉ phát hành bố cục khi phần thay đổi nằm sau breakpoint. Chỉ chọn TTL một giờ nếu số lần đọc dự kiến bù giá ghi 2×.
```

**Mẫu thực hành kèm theo**

- [skill-prompt-caching-planner.md](/api/resources/ai-engineering/llm-engineering/prompt-caching/outputs/skill-prompt-caching-planner.md) — Đánh dấu phần ổn định, chốt breakpoint, chọn chế độ Anthropic/OpenAI/Gemini và tính đọc/ghi hòa vốn. Kiểm lượt thứ hai có token cache, tách số liệu theo hit/miss. Bản tiếng Việt dùng ngay có trong mục đóng gói của bài.

## Bài tập

1. **Dễ.** Chạy hội thoại mười lượt với system prompt 5.000 token trên Claude, một lần bỏ `cache_control` và một lần dùng. Báo cáo chi phí token đầu vào từng lần.
2. **Vừa.** Viết bộ kiểm thử nhận mẫu prompt và log yêu cầu, tính tỷ lệ trúng cùng số tiền tiết kiệm dự kiến cho Anthropic 5 phút, Anthropic một giờ, OpenAI tự động và Gemini tường minh.
3. **Khó.** Xây bộ tối ưu bố cục nhận prompt và các trường có `stable=True/False`. Sắp xếp thành một breakpoint duy nhất ở vị trí cho prefix ổn định dài nhất, giữ đủ thông tin. Kiểm chứng trên endpoint Anthropic thật.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Prompt caching | Giảm giá prompt dài | Dùng lại KV cache phía nhà cung cấp cho prefix khớp, ví dụ giảm 50–90% giá token đầu vào lặp |
| `cache_control` | Dấu mốc Anthropic | Thuộc tính khối tuyên bố phần tới mốc có thể cache, ví dụ `{"type": "ephemeral"}` |
| Cache write | Lượt ghi | Yêu cầu đầu tạo cache, ví dụ 1,25× ở Anthropic và không phụ phí ở OpenAI |
| Cache read | Lượt đọc | Lượt sau có prefix khớp, ví dụ 10%, 50% hay khoảng 25% theo nhà cung cấp |
| TTL | Thời hạn cache | Thời gian giữ cache. Ví dụ Anthropic 5 phút hoặc 1 giờ, OpenAI tối đa khoảng 1 giờ, Gemini do người dùng đặt |
| Extended TTL | Cache một giờ | `{"type": "ephemeral", "ttl": "1h"}`, lượt ghi giá cao hơn để đổi lấy cửa sổ sử dụng dài |
| Prefix match | Trùng phần đầu | Token từ đầu đến breakpoint phải khớp. Sai khác sớm làm mất phần cache phía sau |
| Context caching | Cache tường minh của Gemini | Đối tượng cache có tên, tính phí lưu trữ, hợp cho kho lớn dùng nhiều ngày |

## Đọc thêm

- [Anthropic — Prompt caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — cách đánh dấu, TTL một giờ và bảng hòa vốn.
- [OpenAI — Prompt caching](https://platform.openai.com/docs/guides/prompt-caching) — đối chiếu prefix tự động.
- [Google — Context caching](https://ai.google.dev/gemini-api/docs/caching) — đối tượng `CachedContent` và giá lưu trữ.
- [Anthropic engineering — Prompt caching for long-context workloads](https://www.anthropic.com/news/prompt-caching) — công bố ban đầu có số liệu độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.
- Phase 11 · 05 (Context Engineering) — bố trí prompt để cache đúng phần.
- Phase 11 · 11 (Caching and Cost) — phối hợp với cache ngữ nghĩa.
- [Pope et al., "Efficiently Scaling Transformer Inference" (2022)](https://arxiv.org/abs/2211.05102) — mô hình bộ nhớ KV giải thích lợi ích khi đọc lại thay cho tính lại.
- [Agrawal et al., "SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills" (2023)](https://arxiv.org/abs/2308.16369) — cache bỏ qua prefill, giảm TTFT trong khi TPOT ít đổi.
- [Leviathan et al., "Fast Inference from Transformers via Speculative Decoding" (2023)](https://arxiv.org/abs/2211.17192) — đặt cache cạnh speculative decoding, Flash Attention và MQA/GQA khi tối ưu suy luận.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/model-context-protocol) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/langgraph-state-machines)
