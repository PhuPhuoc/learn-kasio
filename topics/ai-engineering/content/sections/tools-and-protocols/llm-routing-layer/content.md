---
schema: 1
id: llm-routing-layer
legacyId: phase-13-tools-and-protocols/21-llm-routing-layer
title: Lớp định tuyến LLM với LiteLLM, OpenRouter và Portkey
order: 21
numLabel: "21"
durationMin: 45
type: Lý thuyết
language: Python, thư viện chuẩn
prereq: Bài 02 và 17, Phase 13
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/21-llm-routing-layer/docs/en.md
---

## Mục tiêu học tập

- Dùng giao diện proxy thống nhất với bí danh mô hình và fallback có ngân sách.
- So sánh mô hình tự vận hành và dịch vụ quản lý.
- Tích hợp cache, giới hạn chi phí, biện pháp bảo vệ và định tuyến theo tác vụ.

## Vấn đề

Định tuyến theo yêu cầu cho phép dùng mô hình rẻ cho phân loại sơ bộ, mạnh hơn cho tổng hợp, chuyển nhà cung cấp khi lỗi, chọn độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* phù hợp cho chat trực tiếp, giữ vùng dữ liệu theo quy định và phân nhóm A/B. Đặt chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ở gateway để cập nhật mà không triển khai lại máy khách.

## Khái niệm

### Proxy tương thích OpenAI

Gateway nhận schema theo `/v1/chat/completions` và dịch sang giao diện từng nhà cung cấp, ví dụ Anthropic, Gemini, Cohere hoặc Ollama.

### Bí danh mô hình

Code dùng bí danh như `our_smart_model`. Gateway quản lý ánh xạ tới model ID hoặc snapshot, vì vậy thay phiên bản ở phía máy chủ.

### Chuỗi fallback

```
primary: openai/gpt-4o
on 5xx: anthropic/claude-3-5-sonnet
on 5xx: google/gemini-1.5-pro
on 5xx: refuse
```

Khai thứ tự trong cấu hình, giới hạn số lần thử và chi phí để tránh vòng lặp fallback tốn phí.

### Lưu đệm theo ngữ nghĩa

Tìm prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* giống hoặc gần giống qua embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* và tái sử dụng kết quả trong đúng ngữ cảnh. Bài gốc đưa mức tiết kiệm minh họa 30–60% khi vòng tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* lặp. Dùng khóa hash chính xác cho bài tập đơn giản để đo lặp y hệt.

### Biện pháp bảo vệ

Gateway che PII trước khi gửi, chặn nội dung vi phạm chính sách và lọc đầu ra để tránh lộ dữ liệu. Theo bài gốc, Portkey và Kong cung cấp cơ chế tích hợp; LiteLLM cho bật theo nhu cầu.

### Hạn mức theo API key

Dùng khóa theo nhóm, gắn quota và ngân sách riêng để một nhóm không dùng hết hạn mức chung.

### Tự triển khai hay dùng dịch vụ quản lý

| Tiêu chí theo bài gốc | LiteLLM | OpenRouter | Portkey |
|---|---|---|---|
| Mô hình | Python mã nguồn mở, tự chạy | SaaS | Mã nguồn mở và dịch vụ quản lý |
| Thiết lập | Triển khai proxy | Đăng ký | Hai lựa chọn |
| Nhà cung cấp | 100+ | 300+ | 100+ |
| Thanh toán | Khóa của bạn | Tín dụng OpenRouter | Khóa của bạn |
| Quan sát | OpenTelemetry | Dashboard | OTel và che PII |
| Nhu cầu điển hình | Kiểm soát dữ liệu | Làm mẫu nhanh | Điều hành có chính sách |

Bảng phản ánh mốc repo. Chọn theo yêu cầu lưu giữ dữ liệu, năng lực SRE, cách tính phí và guardrail đã có.

### Theo dõi chi phí

Nhân `input_tokens`, `output_tokens` với đơn giá của `provider` và `model` để tổng hợp theo người dùng, nhóm hay dự án.

### Kết hợp MCP và định tuyến

Gateway có thể điều phối lời gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và chuyển ưu tiên mô hình trong Sampling tương thích sang backend phù hợp. Bài 17 xem phần MCP gateway và bài 11 xem lộ trình Sampling.

### Chiến lược định tuyến

- Ưu tiên tĩnh, thử đích kế khi lỗi.
- Cân bằng theo vòng hoặc trọng số.
- Chọn chi phí thấp nhất thỏa chất lượng và độ trễ.
- Chọn theo độ trễ quan sát trong N phút.
- Phân loại tác vụ, ví dụ code và tóm tắt tới các mô hình khác nhau.

```mermaid
flowchart TD
    N0["Yêu cầu"]
    N1["Bí danh"]
    N2["Nhà cung cấp 1"]
    N3["Kết quả"]
    N4["5xx + còn ngân sách"]
    N5["Nhà cung cấp 2"]
    N6["Hết ngân sách"]
    N7["Trả lỗi"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N2 --> N4
    N4 --> N5
    N5 --> N3
    N5 --> N6
    N6 --> N7
```

[Hình PNG · Fallback của gateway định tuyến LLM](/api/media/ai-engineering/sections/tools-and-protocols/assets/21-01.png)

## Sử dụng

`code/main.py` mô phỏng proxy khoảng 150 dòng với ba kịch bản: lời gọi bình thường, nhà cung cấp chính lỗi và dữ liệu nhạy cảm được che. Theo dõi `ROUTES` từ bí danh tới danh sách ưu tiên, fallback trên 5xx, nhân token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* với đơn giá và bộ che mẫu SSN.

## Đóng gói để dùng lại

`outputs/skill-routing-config-designer.md` chọn gateway và cấu hình từ yêu cầu độ trễ, chi phí và tuân thủ.

## Bài tập

1. Chạy `code/main.py`, kích hoạt gián đoạn, xác nhận chuyển sang nhà cung cấp thứ hai và hạch toán đúng chi phí.
2. Thêm cache với SHA256 prompt làm khóa chính xác. Trả ngay khi trúng đệm và đo tiết kiệm khi lặp lại cuộc gọi.
3. Thêm phân loại prompt: `code ...` ưu tiên khả năng suy luận, `summarize ...` ưu tiên tốc độ.
4. Thiết kế ngân sách tháng theo nhóm. Gateway từ chối khi đạt trần. Chọn kiểm theo yêu cầu hoặc cửa sổ thời gian.
5. Đọc ba tài liệu LiteLLM, OpenRouter, Portkey. Xác định một tính năng riêng của mỗi bên theo tài liệu bạn đọc.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| Gateway | Lớp nhận API thống nhất và chuyển tới backend |
| Bí danh | Tên ổn định ánh xạ tới model thật |
| Fallback | Chuyển đích khi điều kiện lỗi cho phép |
| Semantic cache | Lưu đáp án dựa trên độ tương tự đầu vào |
| Guardrail | Kiểm soát nội dung và hành động |
| Rate limit | Hạn mức gọi theo khóa và cửa sổ |
| Cost tracking | Hạch toán theo token và đơn giá |
| SLA | Mức phục vụ đặt trước, ví dụ độ trễ |
| Task-aware routing | Chọn mô hình theo loại tác vụ |

## Đọc thêm

- [LiteLLM — docs](https://docs.litellm.ai/)
- [OpenRouter — quickstart](https://openrouter.ai/docs/quickstart)
- [Portkey — docs](https://portkey.ai/docs)
- [TrueFoundry — LiteLLM vs OpenRouter](https://www.truefoundry.com/blog/litellm-vs-openrouter)
- [Relayplane — LLM gateway comparison 2026](https://relayplane.com/blog/llm-gateway-comparison-2026)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/opentelemetry-genai) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/skills-and-agent-sdks)
