---
schema: 1
id: self-refine-and-critic
legacyId: phase-14-agent-engineering/05-self-refine-and-critic
title: "Self-Refine và CRITIC: cải thiện đầu ra qua nhiều lượt"
order: 5
numLabel: "05"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 03, Phase 14.
summary: Self-Refine (Madaan và cộng sự, 2023) dùng một LLM để sinh, góp ý và
  sửa. CRITIC (Gou và cộng sự, 2024) tăng độ tin cậy của khâu phê bình bằng công
  cụ bên ngoài như tìm kiếm, thực thi code và máy tính.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/05-self-refine-and-critic/docs/en.md
---

## Mục tiêu học tập

- Giải thích chu trình sinh, góp ý và sửa, cùng lợi ích của lịch sử các lượt.
- Phân biệt tự chấm và kiểm chứng qua công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* bên ngoài.
- Viết vòng cải thiện bằng thư viện chuẩn có lịch sử và verifier tùy chọn.
- Ánh xạ mẫu sang workflow Evaluator–Optimizer của Anthropic và output guardrails của OpenAI Agents SDK.

## Vấn đề

Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thường trả câu trả lời gần đúng, chẳng hạn code sai cú pháp, tóm tắt quá dài hoặc kế hoạch thiếu một ca biên. Muốn khắc phục, tác nhân cần chỉ ra lỗi cụ thể rồi sửa.

Self-Refine chạy được bằng cùng một mô hình, không cần dữ liệu huấn luyện hay RL. Tự chấm lại thường yếu khi kiểm dữ kiện khó. CRITIC đưa bước kiểm sang công cụ như tìm kiếm, trình chạy code, máy tính hoặc test runner. Hai bài báo cùng mô tả quy trình sinh, xác minh, sửa và dừng khi đạt.

## Khái niệm

### Self-Refine của Madaan và cộng sự

Một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* đảm nhận ba vai:

```
generate(task)            -> output_0
feedback(task, output_0)  -> critique_0
refine(task, output_0, critique_0, history) -> output_1
feedback(task, output_1)  -> critique_1
refine(task, output_1, critique_1, history) -> output_2
...
stop when feedback says "no issues" or budget exhausted.
```

`refine` xem toàn bộ lịch sử, gồm đầu ra và phê bình trước, để tránh lặp sai. Thử bỏ lịch sử trong bài báo làm chất lượng giảm mạnh. Kết quả trung bình tăng 20 điểm tuyệt đối trên bảy tác vụ, gồm toán, code, mở rộng từ viết tắt và hội thoại, kể cả dùng GPT-4. Các lượt chỉ dùng cùng một mô hình.

### CRITIC của Gou và cộng sự

Khi LLM tự chấm dữ kiện, điều mô hình tưởng tượng ra vẫn có thể trông hợp lý với chính nó. CRITIC thay `feedback(task, output)` bằng `verify(task, output, tools)`, có thể dùng:

- Công cụ tìm kiếm để kiểm dữ kiện.
- Trình thực thi code để kiểm code.
- Máy tính để kiểm số học.
- Verifier theo miền, ví dụ unit test, type checker và linter.

Verifier trả phê bình có cấu trúc dựa trên kết quả thật rồi refiner dùng để chỉnh. CRITIC vượt Self-Refine ở tác vụ xác minh dữ kiện. Với yêu cầu không có verifier ngoài như sáng tác hay một số định dạng, vòng lặp trở về dạng Self-Refine.

### Điều kiện dừng

1. **Verifier đạt:** Test ngoài trả thành công. Ưu tiên khi có unit test, type checker hoặc điều kiện guardrail rõ.
2. **Hết góp ý:** Mô hình báo đầu ra ổn. Cách này rẻ hơn, nên kèm trần số lượt.

Quy tắc phối hợp trong bài: dừng khi verifier đạt, hoặc mô hình báo ổn sau ít nhất hai lượt, hoặc chạm `max_iterations`.

### Evaluator–Optimizer của Anthropic

Bài tháng 12/2024 của Anthropic mô tả đây là một trong năm mẫu workflow. Evaluator chấm và chỉ lỗi, Optimizer sửa theo lỗi. Lặp tới khi evaluator chấp nhận. Nên viết prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* của hai vai trò đủ khác nhau để giảm khả năng chấm qua loa.

### Output guardrails trong OpenAI Agents SDK

Guardrail chạy trên đầu ra cuối. Nếu ném `OutputGuardrailTripwireTriggered`, đầu ra bị từ chối và ứng dụng có thể cho tác nhân thử lại. Guardrail có thể gọi công cụ theo dạng CRITIC hoặc dùng hàm thuần để kiểm.

### Lỗi thường gặp

- **Mô hình tự đồng ý với mình.** Hai prompt gần giống có thể cho góp ý kiểu “đã tốt”. Tách cấu trúc các prompt hoặc dùng mô hình chấm khác, nhỏ hơn.
- **Sửa quá nhiều.** Mỗi lượt tăng thời gian và token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Bài gợi ý giữ 1–3 lượt rồi chuyển đánh giá của người.
- **Dùng CRITIC khi verifier chỉ là stub.** Nếu không có bằng chứng ngoài, verifier không giúp ích tương xứng với độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.

```mermaid
flowchart TD
    N0["Đề bài"]
    N1["Sinh đầu ra"]
    N2["Kiểm đầu ra"]
    N3["Kiểm bằng công cụ"]
    N4["Bằng chứng"]
    N5["Tự góp ý"]
    N6["Đạt"]
    N7["Bàn giao"]
    N8["Chưa đạt"]
    N9["Sửa có lịch sử"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N2 --> N5
    N5 --> N4
    N4 --> N6
    N6 --> N7
    N4 --> N8
    N8 --> N9
    N9 --> N2
```

[Hình PNG · Vòng sinh, kiểm và sửa](/api/media/ai-engineering/sections/agent-engineering/assets/05-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/self-refine-and-critic/code/main.py) thử cả hai cách trên tác vụ viết danh sách ngắn theo chủ đề. Verifier định dạng yêu cầu ba bullet, mỗi bullet dưới 60 ký tự. CRITIC thêm “fact verifier” phạt lỗi dữ kiện đã biết.

- `generate` sinh nội dung theo kịch bản.
- `feedback` tự phê bình kiểu LLM.
- `verify_external` kiểm chứng dựa vào nguồn ngoài.
- `refine` viết lại theo lịch sử.
- Dừng khi verifier đạt hoặc chạm bốn lượt.

```
python3 code/main.py
```

So hai lần chạy. CRITIC phát hiện một dữ kiện sai mà bản tự chấm bỏ qua do verifier ngoài có căn cứ kiểm.

## Sử dụng

Evaluator–Optimizer của Anthropic, output guardrails gọi công cụ của OpenAI Agents SDK và nút reflection của LangGraph lần lượt là các triển khai liên quan. Ví dụ Gemini 2.5 Computer Use trong bài thêm bộ kiểm an toàn theo từng bước để xem lại hành động trước khi commit.

## Đóng gói để dùng lại

[`outputs/skill-refine-loop.md`](/api/resources/ai-engineering/agent-engineering/self-refine-and-critic/outputs/skill-refine-loop.md) cấu hình vòng evaluator–optimizer dựa vào dạng tác vụ, verifier và trần lượt. Nó sinh prompt generator, evaluator/verifier, optimizer và chính sách dừng.

## Bài tập

1. Chạy mẫu với `max_iterations=1`. CRITIC còn cải thiện không?
2. Thay verifier ngoài bằng bộ chấm nhiễu có 30% dương tính giả. Vòng lặp phản ứng thế nào?
3. Dùng hai mô hình, mô hình lớn sinh và mô hình nhỏ phê bình. Đo xem có vượt cách dùng cùng mô hình không.
4. Đọc mục 3 CRITIC (arXiv:2305.11738 v4), nêu ba nhóm công cụ xác minh và ví dụ mỗi nhóm.
5. Ánh xạ `output_guardrails` của OpenAI Agents SDK vào vai verifier CRITIC. Nêu phần SDK làm tốt và phần còn thiếu.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Self-Refine | LLM tự sửa | Một mô hình sinh, góp ý và sửa dựa vào lịch sử |
| CRITIC | Kiểm chứng qua công cụ | Dùng tìm kiếm, chạy code, máy tính hay test để phê bình |
| Evaluator–Optimizer | Mẫu Anthropic | Bộ chấm và bộ sửa lặp tới khi đạt |
| Output guardrail | Kiểm sau khi sinh | Validator kiểm đầu ra cuối trong SDK |
| Verify step | Bước xác minh | Khâu kiểm quyết định dựa trên bằng chứng ngoài hoặc tự chấm |
| Refine history | Lịch sử đã thử | Các đầu ra và nhận xét trước trong prompt sửa |
| Rubber-stamp loop | Tự duyệt hình thức | Prompt gần nhau cho phê bình kiểu “đã tốt” |
| Stop condition | Kiểm hội tụ | Kết hợp kết quả verifier, tình trạng góp ý và trần lượt |

## Đọc thêm

- Bài báo nền tảng của Self-Refine. [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651)
- Xác minh dựa trên công cụ. [Gou et al., CRITIC (arXiv:2305.11738)](https://arxiv.org/abs/2305.11738)
- Workflow bộ đánh giá và bộ tối ưu. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Guardrail đầu ra theo kiểu CRITIC. [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/tree-of-thoughts-lats) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/tool-use-and-function-calling)
