---
schema: 1
id: prompt-semantic-caching
legacyId: phase-17-infrastructure-and-production/14-prompt-semantic-caching
title: Kinh tế của cache prompt và cache ngữ nghĩa
order: 14
numLabel: "14"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng cache hai lớp), có demo TypeScript đi kèm
prereq: Phase 17 · 04 (Bên trong engine phục vụ), Phase 17 · 06 (RadixAttention
  của SGLang).
summary: "**Bảng giá chụp ở tháng 4/2026.** Các mức số trong bài phản ánh giá
  lúc biên soạn. Kiểm mức mới trên tài liệu hãng trước khi trích hoặc dự toán."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md
---

> Cache có hai lớp. L2 cache prompt/tiền tố ở nhà cung cấp dùng lại attention KV. Anthropic quảng bá giảm tới 90% chi phí và 85% độ trễ trên prompt dài. Claude 3.5 Sonnet có giá đọc cache 0,30 USD/triệu token so với 3,00 USD/triệu token mới theo mốc bài. TTL năm phút có mức ghi riêng, TTL một giờ có giá ghi gấp hai giá đầu vào. OpenAI áp cache tự động cho prompt từ 1.024 token, với mức giảm gần 90% ở một số model theo giá tháng 4/2026. L1 cache ngữ nghĩa ở ứng dụng trả kết quả cũ nếu embedding tương tự đủ cao, bỏ cả lượt gọi LLM.

Tuyên bố «độ chính xác 95%» nói về phần kết quả trả từ cache có phù hợp hay không. Tỷ lệ trúng được cộng đồng báo từ khoảng 10% ở chat mở đến 70% ở FAQ có cấu trúc, và 50–80% cho tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thoại trên bộ prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* cố định. Đây là quan sát theo tải, chưa phải baseline chính thức của hãng.

Nhiều yêu cầu đồng thời đến trước lần ghi cache đầu có thể nhân chi phí. Chèn nội dung động vào tiền tố làm mất trùng khớp. ProjectDiscovery báo tăng tỷ lệ trúng từ 7% lên 74% trong tháng 11/2025 sau khi chuyển nội dung động ra khỏi tiền tố.



## Mục tiêu học tập

- Phân biệt L2 tái sử dụng KV ở nhà cung cấp và L1 trả đáp án cũ cho prompt tương tự.
- Giải thích cách Anthropic đánh dấu `cache_control` và giá ghi cho TTL năm phút hoặc một giờ.
- Tính tiền tiết kiệm mỗi tháng từ tỷ lệ trúng, tổng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* prompt/đầu ra và đơn giá.
- Nêu vì sao chạy song song có thể đẩy phí cao 5–10 lần so kỳ vọng và vì sao nội dung động làm giảm trúng cache.

## Vấn đề

Bạn thêm prompt caching cho RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* nhưng hóa đơn giữ nguyên. Tỷ lệ trúng chỉ 7%. System prompt có thời gian tới phút, ID yêu cầu hoặc ví dụ xáo thứ tự, vì vậy mỗi yêu cầu tạo một tiền tố mới và thiếu lượt đọc lại.

Tác nhân gọi mười công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* song song cho một câu hỏi. Cả mười tới trước lần ghi cache đầu hoàn thành. Mười lượt ghi, chưa có lượt đọc. Hóa đơn cao gấp 5–10 lần so kỳ vọng dùng cache trong ví dụ.

Hiệu quả phụ thuộc quy trình sắp prompt và phát yêu cầu ở từng lớp.

## Khái niệm

### L2 · Cache prompt hoặc tiền tố ở nhà cung cấp

Nhà cung cấp giữ attention KV cho tiền tố đủ điều kiện, rồi dùng lại khi yêu cầu sau khớp. Thường trả phí ghi lần đầu và phí đọc giảm sau đó.

**Anthropic (Claude 3.5/3.7/dòng 4):** dùng `cache_control` tường minh để đánh dấu block đủ điều kiện. TTL năm phút có giá ghi gấp 1,25 lần giá đầu vào và TTL một giờ gấp hai. Giá đọc Claude 3.5 Sonnet 0,30 USD/triệu token so với 3,00 USD mới ở mốc tháng 4/2026. Opus và Haiku có mức khác.

**OpenAI:** tự động cache prompt từ 1.024 token. Giá cache khoảng một phần mười giá mới ở ví dụ gpt-4o/gpt-5 theo bài, tùy model. Cộng đồng báo trúng khoảng 30–60% khi thiết kế prompt kỹ. Theo dõi số cached token trong trường usage của endpoint bạn dùng, như `usage.prompt_tokens_details.cached_tokens` trong Chat Completions.

**Google Gemini:** có API context caching tường minh. Tải ngữ cảnh một triệu token có thể thu lợi lớn khi cùng đoạn ngữ cảnh được dùng lại nhiều lần.

**Tự host bằng vLLM hoặc SGLang:** dùng prefix cache trên GPU của mình như RadixAttention đã giải ở bài 06.

### L1 · Cache ngữ nghĩa của ứng dụng

Trước khi gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, băm prompt, tạo embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* và tìm câu tương tự, ví dụ cosine trên 0,95. Nếu trúng, dùng lại câu trả lời. Khi trượt, gọi LLM và lưu kết quả.

Lựa chọn mở gồm Redis Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* Similarity, GPTCache và Qdrant. Dịch vụ thương mại có Portkey Cache và Helicone Cache.

Tỷ lệ đúng của câu đã trả là một phép đo riêng. Bản gốc dẫn tỷ lệ trúng trong sản xuất:

- Chat mở khoảng 10–15%.
- FAQ/hỗ trợ có cấu trúc khoảng 40–70%.
- Hỏi lập trình khoảng 20–30% vì biến thể nhỏ có thể đổi câu trả lời.
- Tác nhân thoại lặp prompt khoảng 50–80% khi chuẩn hóa về tập cố định.

### Bẫy phát yêu cầu song song

Mười lượt gọi cùng system prompt 4K đến đồng thời. Trong ví dụ Anthropic, lần ghi đầu mất khoảng 300 ms tính từ lúc nhận prompt. Chín yêu cầu tiếp theo tới trong cửa sổ đó đều trượt và bị tính phí ghi. Gửi yêu cầu đầu riêng, đợi cache dùng được rồi gửi các yêu cầu còn lại. Bản gốc đánh đổi khoảng 300 ms khởi động cho lượt gọi đầu và tránh mức phí cao 5–10 lần so với kỳ vọng.

### Bẫy nội dung động

Ví dụ system prompt đưa thời gian và ID vào đầu:

```
You are a helpful assistant. The current time is 14:32:17.
User ID: abc123. Today is Tuesday...
```

Tiền tố đổi trên từng yêu cầu, mỗi lượt phải ghi mới. Chuyển các quy tắc, ví dụ và hướng dẫn tĩnh lên trước ranh giới cache, rồi nối thời gian và dữ liệu người dùng sau ranh giới:

```
[cacheable]
You are a helpful assistant. [rules, examples, instructions]
[/cacheable]
[dynamic, not cached]
Current time: 14:32:17. User: abc123.
```

ProjectDiscovery báo cách sắp lại tăng tỷ lệ trúng từ 7% lên 74%.

### Kết hợp batch với cache cho tải qua đêm

Batch API ở bài 15 cho mức giảm khoảng 50% và thời gian hoàn thành theo cửa sổ tới 24 giờ. Giá đọc cache có thể thêm một bậc giảm, tùy tổ hợp được nhà cung cấp hỗ trợ. Phân loại, gắn nhãn và tạo báo cáo qua đêm có thể xuống khoảng 10% chi phí đồng bộ không cache khi tiền tố chiếm phần lớn.

### Số liệu cần nhớ

Kiểm tra biểu giá trực tiếp vì số của bài chụp ở tháng 4/2026.

- Đọc cache Claude 3.5 Sonnet khoảng 0,30 USD/triệu token, bằng khoảng một phần mười giá input mới.
- Giá ghi Anthropic gấp 1,25 lần với TTL năm phút, gấp hai với TTL một giờ.
- OpenAI tự cache từ 1.024 token. Giá input cache khoảng 10% input mới ở một số model được dẫn.
- Quan sát từ cộng đồng, khoảng 10% chat mở, tới 70% FAQ và 50–80% thoại với tập prompt cố định.
- ProjectDiscovery báo 7% → 74% sau khi đưa dữ liệu động ra khỏi tiền tố.
- Yêu cầu song song trượt lần ghi đầu có thể làm phí gấp 5–10 lần kỳ vọng trong ca được dẫn.

![Hai lớp cache kiểm theo thứ tự](assets/14-prompt-semantic-caching.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/prompt-semantic-caching/code/main.py) mô phỏng hai lớp L1/L2 trên tải hỗn hợp, báo tỷ lệ trúng, hóa đơn và phí phát sinh khi gọi song song. Repo có thêm bản TypeScript [`code/main.ts`](/api/resources/ai-engineering/infrastructure-and-production/prompt-semantic-caching/code/main.ts).

## Đưa vào dự án

[`outputs/skill-cache-auditor.md`](/api/resources/ai-engineering/infrastructure-and-production/prompt-semantic-caching/outputs/skill-cache-auditor.md) nhận template và lưu lượng, kiểm phần có thể cache và đề xuất sắp xếp lại.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/prompt-semantic-caching/code/main.py) và bật/tắt cờ song song. Tính hóa đơn đổi bao nhiêu.
2. Chuyển ngày tháng ra khỏi system prompt cache được. Tính tỷ lệ trúng trước và sau theo phân phối yêu cầu của bạn.
3. Tính điểm hòa vốn cho TTL một giờ giá ghi gấp hai và TTL năm phút giá ghi gấp 1,25 lần, với tốc độ đến của yêu cầu.
4. Cache ngữ nghĩa trúng 20% ở ngưỡng 0,95. Hạ xuống 0,85 thì trúng 50% nhưng có câu trả sai. Chọn ngưỡng và giải thích.
5. Đang gửi mười truy vấn con song song mỗi câu hỏi. Viết lại để tận dụng cache và giữ mục tiêu độ trễ đầu cuối.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| L2 prompt cache | Cache tiền tố | Nhà cung cấp giữ KV cho phần prompt lặp |
| `cache_control` | Dấu cache Anthropic | Đánh dấu block có thể cache |
| Cache write premium | Phụ phí ghi | Phí thêm khi tạo cache, ví dụ mức 1,25 hoặc hai lần |
| L1 semantic cache | Cache embedding | Tìm kết quả theo prompt giống nghĩa trước khi gọi model |
| GPTCache | Thư viện cache LLM | Thư viện mở cho L1 |
| Cache hit rate | Tỷ lệ trúng | Phần yêu cầu được phục vụ từ cache theo lớp đang xét |
| Parallelization anti-pattern | Bẫy N lần ghi | N yêu cầu thấy trượt trước lần ghi đầu |
| Dynamic content trap | Bẫy dữ liệu động | Tiền tố đổi nên không khớp |
| RadixAttention | Cache trong replica | SGLang dùng cây radix để lập chỉ mục tiền tố |

## Đọc thêm

- Ngữ nghĩa cache_control và TTL. [Anthropic Prompt Caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching)
- Điều kiện và cách cache tự động. [OpenAI Prompt Caching](https://platform.openai.com/docs/guides/prompt-caching)
- Cache ngữ nghĩa trong sản xuất. [TianPan — Semantic Caching for LLMs Production](https://tianpan.co/blog/2026-04-10-semantic-caching-llm-production)
- Nghiên cứu tình huống giảm chi phí với prompt caching. [ProjectDiscovery — Cut LLM Costs 59% With Prompt Caching](https://projectdiscovery.io/blog/how-we-cut-llm-cost-with-prompt-caching)
- Ví dụ triển khai prompt caching. [DigitalOcean / Anthropic — Prompt Caching](https://www.digitalocean.com/blog/prompt-caching-with-digital-ocean)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/llm-observability) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/batch-apis)
