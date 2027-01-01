---
schema: 1
id: tool-use-and-function-calling
legacyId: phase-14-agent-engineering/06-tool-use-and-function-calling
title: Sử dụng công cụ và gọi hàm
order: 6
numLabel: "06"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Vòng lặp tác nhân ở bài 01 Phase 14 và phần gọi công cụ ở Phase 13.
summary: Toolformer (Schick và cộng sự, 2023) giới thiệu gắn lời gọi công cụ
  bằng tự giám sát. Berkeley Function Calling Leaderboard V4 (Patil và cộng sự,
  2025) dùng tỷ trọng 40% agentic, 30% nhiều lượt, 10% live, 10% non-live và 10%
  phát hiện gọi sai. Gọi một lượt đã gần giải được. Bộ nhớ, quyết định động và
  các chuỗi dài vẫn khó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/06-tool-use-and-function-calling/docs/en.md
---

## Mục tiêu học tập

- Giải thích tín hiệu tự giám sát Toolformer: chỉ giữ mẫu có kết quả làm giảm loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* ở token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* tiếp theo.
- Nêu năm nhóm BFCL V4 và phép đo tương ứng.
- Viết danh mục công cụ bằng thư viện chuẩn với schema, chuyển kiểu và giới hạn thực thi.
- Chẩn đoán lỗi ở chuỗi dài, quyết định động và bộ nhớ.

## Vấn đề

Tool use ban đầu hỏi liệu mô hình có dự đoán đúng một lời gọi hàm. Hệ thống mới cần xâu chuỗi công cụ qua khoảng 40 bước, giữ bộ nhớ trong môi trường chỉ quan sát được một phần, xử lý lỗi và tránh gọi công cụ không tồn tại.

Toolformer thiết lập baseline về khả năng học thời điểm gọi từ tự giám sát. BFCL V4 xác định các tình huống đánh giá phức tạp hơn mà hệ thống triển khai cần xử lý.

## Khái niệm

### Toolformer của Schick và cộng sự

Mô hình tự gắn lời gọi API ứng viên vào corpus tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*. Runtime thực hiện từng lời gọi, chỉ giữ chú thích khi đưa kết quả vào làm giảm loss dự đoán token sau, rồi fine-tune trên corpus đã lọc.

Công cụ trong bài gồm máy tính, QA, tìm kiếm, dịch và lịch. Tín hiệu dựa vào việc công cụ giúp dự đoán văn bản mà không cần nhãn người. Bài báo ghi nhận mô hình nhỏ có thể kém đi, mô hình lớn được lợi. Nhiều mô hình 7B cần fine-tune tool use tường minh để đạt độ tin cậy.

### Berkeley Function Calling Leaderboard V4

- **Agentic (40%):** Quỹ đạo đầy đủ, bộ nhớ, nhiều lượt và quyết định động.
- **Multi-Turn (30%):** Hội thoại có chuỗi công cụ.
- **Live (10%):** Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* thật do người dùng gửi, phân phối khó hơn.
- **Non-Live (10%):** Test tổng hợp.
- **Hallucination (10%):** Biết lúc không nên gọi công cụ.

V3 thêm đánh giá theo trạng thái thực của API sau chuỗi gọi, như tệp đã tạo chưa, thay cho việc chỉ khớp AST của lời gọi. V4 bổ sung tìm kiếm web, bộ nhớ và độ nhạy định dạng. Lỗi còn tập trung ở duy trì ngữ cảnh, quyết định dựa kết quả trước, trôi mục tiêu sau hơn 20 bước và nhận ra lúc không có công cụ phù hợp.

### Schema công cụ

Các nhà cung cấp dùng chi tiết khác nhau nhưng có dạng chung:

```
name: string
description: string (what it does, when to use it)
input_schema: JSON Schema (properties, required, types, enums)
```

Anthropic dùng `input_schema`, OpenAI dùng `function.parameters`. Cả hai nhận JSON Schema. Mô tả là cơ sở để mô hình chọn tool. Mô tả kém là một nguyên nhân chính gây chọn nhầm.

### Xác thực đối số

1. **Chuyển kiểu:** Nếu schema cần int nhưng dữ liệu là chuỗi `"5"`, chỉ chuyển khi không mơ hồ.
2. **Enum:** Nếu `status` chỉ nhận `"open"` hoặc `"closed"` thì `"in_progress"` cần bị từ chối với lỗi rõ.
3. **Trường bắt buộc:** Thiếu trường thì trả quy cách lỗi cho mô hình, giữ vòng lặp tiếp tục.
4. **Định dạng:** Ngày, email và URL cần parser cụ thể. Một regex đơn lẻ có thể bỏ sót ngữ nghĩa.

Trả lỗi có cấu trúc dưới dạng quan sát để mô hình thử lại thích hợp.

### Gọi song song

1. Mô hình phát ba lời gọi cùng lượt với các `tool_use_id` khác nhau.
2. Runtime chạy song song nếu chúng độc lập.
3. Mỗi `tool_result` mang ID của lời gọi tương ứng.

Đổi nhầm ID sẽ gán kết quả cho công cụ sai.

### Cách ly thực thi

Biên thực thi công cụ là nơi áp sandbox. Xem Phase 13 bài 26. Mỗi công cụ cần xác định phạm vi đọc/ghi, quyền mạng, timeout và giới hạn bộ nhớ. API hẹp như `git_status()` có bề mặt giới hạn hơn một hàm shell tổng quát.

```mermaid
flowchart TD
    N0["Mô hình"]
    N1["Các lời gọi có ID"]
    N2["Schema và quyền"]
    N3["Công cụ A"]
    N4["Công cụ B"]
    N5["Quan sát lỗi"]
    N6["Ghép theo ID"]
    N7["Lượt kế"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N2 --> N4
    N2 --> N5
    N3 --> N6
    N4 --> N6
    N5 --> N6
    N6 --> N7
```

[Hình PNG · Xác thực và ghép kết quả tool theo ID](/api/media/ai-engineering/sections/agent-engineering/assets/06-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/tool-use-and-function-calling/code/main.py) dựng danh mục có bộ kiểm tập con JSON Schema, tên/mô tả/schema/timeout/executor, chuyển kiểu và enum, điều phối song song theo ID và chuỗi quan sát lỗi có cấu trúc.

```
python3 code/main.py
```

Demo gọi ba tool trong một lượt. Một lời gọi bị làm sai dạng có chủ đích và được trả lỗi rõ để mô hình có thể sửa.

## Sử dụng

Anthropic, OpenAI, Gemini và Bedrock có schema riêng. Dùng lớp chuyển đổi trong OpenAI Agents SDK, Vercel AI SDK hoặc adapter LangChain khi hỗ trợ nhiều nhà cung cấp. BFCL là phép đánh giá tham chiếu nếu gọi công cụ là chức năng chính.

## Đóng gói để dùng lại

[`outputs/skill-tool-registry.md`](/api/resources/ai-engineering/agent-engineering/tool-use-and-function-calling/outputs/skill-tool-registry.md) tạo danh mục, schema và registry cho miền chỉ định, gồm kiểm chất lượng mô tả theo việc có nói rõ lúc dùng tool hay không.

## Bài tập

1. Thêm tool no-op để mô hình từ chối mọi tool khác một cách tường minh. Đo bằng test phát hiện gọi sai kiểu BFCL.
2. Thêm chuyển chuỗi sang int và float. Khi nào chuyển kiểu bắt đầu che lỗi thật?
3. Thêm timeout riêng mỗi tool và circuit breaker tạm ngừng 60 giây sau ba lỗi liên tiếp. Cơ chế sửa lỗi của mô hình đổi thế nào?
4. Đọc BFCL V4, chọn một nhóm như multi-turn, chạy mười prompt và báo tỷ lệ đạt.
5. Chuyển validator sang Pydantic hoặc Zod. Bộ kiểm mới phát hiện gì mà bản mẫu bỏ sót?

## Thuật ngữ chính

| Thuật ngữ | Tên thường gặp | Ý nghĩa |
|---|---|---|
| Function calling | Tool use | Gọi công cụ qua đầu ra có cấu trúc và schema đã kiểm |
| Toolformer | Tự giám sát | Giữ lời gọi có kết quả giảm loss dự đoán token |
| BFCL | Berkeley Function Calling Leaderboard | Benchmark năm nhóm, tỷ trọng 40/30/10/10/10 |
| Tool schema | Chữ ký cho mô hình | Tên, mô tả và JSON Schema đối số |
| `tool_use_id` | ID đối chiếu | Gắn lời gọi với kết quả trong điều phối song song |
| Hallucination detection | Biết khi không gọi | Tránh gọi nếu không có tool phù hợp |
| Argument coercion | Sửa chuỗi thành số | Chuyển kiểu có giới hạn, từ chối trường hợp mơ hồ |
| Sandboxing | Biên thực thi | Phạm vi đọc/ghi, mạng, thời gian và bộ nhớ theo tool |

## Đọc thêm

- Gán nhãn công cụ bằng tự giám sát. [Schick et al., Toolformer (arXiv:2302.04761)](https://arxiv.org/abs/2302.04761)
- Benchmark đánh giá gọi hàm được dùng trong bài. [Berkeley Function Calling Leaderboard (V4)](https://gorilla.cs.berkeley.edu/leaderboard.html)
- Schema công cụ production trong Claude Agent SDK. [Anthropic, Tool use documentation](https://platform.claude.com/docs/en/agent-sdk/overview)
- Kiểu công cụ hàm và guardrail. [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/self-refine-and-critic) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/memory-virtual-context-memgpt)
