---
schema: 1
id: reviewer-agent
legacyId: phase-14-agent-engineering/39-reviewer-agent
title: Agent review và vai trò người chấm
order: 39
numLabel: "39"
durationMin: 55
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 38 (Cổng xác minh).
summary: Người xây và người chấm có hai vòng làm việc. Reviewer có system prompt
  và mục tiêu riêng, cùng quyền chỉ đọc trên đầu ra của builder. Việc tách vai
  trò tạo một góc nhìn độc lập để tăng độ tin cậy.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/39-reviewer-agent/docs/en.md
---

## Mục tiêu học tập

- Giải thích vì sao agent khó đánh giá đáng tin cậy sản phẩm của chính mình.
- Viết vòng reviewer đọc artifact từ builder và xuất báo cáo có cấu trúc.
- Viết rubric chấm theo các chiều cụ thể.
- Tích hợp reviewer để người review bắt đầu từ một báo cáo có bằng chứng.

## Vấn đề

Bạn nhờ agent sửa lỗi. Nó sửa bốn tệp, chạy test và báo xong. Cổng bài 38 xác nhận đã chạy nghiệm thu và giữ phạm vi, trả `passed: true`. Bạn merge. Hai ngày sau, bạn phát hiện bản sửa đã giải quyết phần khác của lỗi.

Nghiệm thu là điều kiện cần. Reviewer hỏi các câu về chất lượng mà cổng khó mã hóa. Thay đổi có giải đúng vấn đề không? Có âm thầm mở phạm vi không? Giả định nào được ghi lại dù đáng lẽ phải chất vấn? Phiên sau có thể tiếp tục ở trạng thái hiện tại không?

## Khái niệm

```mermaid
flowchart TD
    N0["Builder"]
    N1["Diff, state, feedback và verdict"]
    N2["Reviewer"]
    N3["Checklist review"]
    N4["review_report.json"]
    N5["Người duyệt"]
    N0 --> N1
    N1 --> N2
    N3 --> N2
    N2 --> N4
    N4 --> N5
```

[Hình PNG · Người xây và người chấm có ngữ cảnh riêng](/api/media/ai-engineering/sections/agent-engineering/assets/39-00.png)

### Rubric của reviewer

Chấm năm chiều, mỗi chiều từ 0 đến 2.

| Chiều | Câu hỏi |
|---|---|
| Khớp vấn đề | Thay đổi có giải đúng tác vụ được nêu không? |
| Kỷ luật phạm vi | Sửa đổi nằm trong hợp đồng hay hợp đồng đã được mở rộng có chủ đích? |
| Giả định | Các giả định ngầm đã ghi ở nơi reviewer có thể kiểm tra chưa? |
| Chất lượng xác minh | Lệnh nghiệm thu chứng minh đúng mục tiêu hay chỉ một phiên bản yếu hơn? |
| Sẵn sàng bàn giao | Phiên sau có thể tiếp tục từ trạng thái hiện tại không? |

Tổng điểm tối đa 10. Dưới 7 là trượt mềm. Dưới 5 hoặc bất kỳ chiều nào bằng 0 là trượt cứng, ưu tiên kết luận trượt cứng.

### Vai trò reviewer độc lập

Builder và reviewer có thể dùng cùng mô hình. Để tách vai trò, dùng system prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* riêng, đầu vào riêng và chặn quyền ghi vào diff của reviewer. Góc nhìn review được thiết lập qua các ranh giới đó.

### Reviewer đọc diff và ghi báo cáo

Reviewer đọc diff, trạng thái, phản hồi và kết luận xác minh. Nếu báo cáo yêu cầu sửa, builder xử lý ở lượt sau rồi reviewer đánh giá lại. Quyền sửa diff thuộc builder.

### Rubric và cổng xác minh

Cổng bài 38 xác minh dữ kiện tất định như việc chạy nghiệm thu, đạt quy tắc và đúng phạm vi. Reviewer đánh giá định tính xem công việc có đúng mục tiêu, giả định có được ghi, và bàn giao có dùng được. Quy trình cần cả hai.

```mermaid
flowchart TD
    N0["Hợp đồng và rubric"]
    N1["Reviewer"]
    N2["Diff và kết quả kiểm"]
    N3["Đạt có căn cứ"]
    N4["Người ký duyệt"]
    N5["Lỗi hoặc thiếu bằng chứng"]
    N6["Trả về builder"]
    N0 --> N1
    N2 --> N1
    N1 --> N3
    N3 --> N4
    N1 --> N5
    N5 --> N6
```

[Hình PNG · Reviewer chấm bằng chứng thay vì lời tự báo đã xong](/api/media/ai-engineering/sections/agent-engineering/assets/39-01.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/reviewer-agent/code/main.py) định nghĩa dataclass `ReviewerInputs` cho artifact đầu vào. Bộ chấm có một hàm mỗi chiều, demo dùng quy tắc mô phỏng tất định, còn bản triển khai thực có thể gọi LLM. Trình ghi `review_report.json` lưu năm điểm thành phần, tổng và một trong `pass`, `soft_fail`, `hard_fail`. Hai ca demo là thay đổi đạt và trường hợp test đúng nhưng giải sai vấn đề.

```
python3 code/main.py
```

Kết quả gồm hai báo cáo trên đĩa và bảng điểm theo chiều trong console.

## Mẫu triển khai thực tế

Theo báo cáo Cloudflare tháng 4/2026, AI Code Review thực hiện 131.246 lượt review trên 48.095 merge request trong 5.169 repo trong 30 ngày. Thời gian trung vị 3 phút 39 giây. Tối đa bảy reviewer chuyên trách chạy song song bao phủ bảo mật, hiệu năng, chất lượng mã, tài liệu, phát hành, tuân thủ và Engineering Codex. Review Coordinator gộp phát hiện trùng và xác định mức độ. Mô hình cấp cao dành cho coordinator, reviewer chuyên trách dùng cấp rẻ hơn.

**Reviewer chuyên trách.** Rubric năm chiều phù hợp repo nhỏ. Khi bảo mật, hiệu năng và tài liệu có yêu cầu riêng, tách thành reviewer có prompt nhỏ, mỗi reviewer làm phần của mình. Coordinator khử trùng và có thể dùng mô hình mạnh hơn.

**Giảm thiên lệch.** Bài dẫn Adnan Masood (tháng 4/2026) nêu bốn loại. Thiên lệch vị trí khiến GPT-4 cho kết quả không nhất quán khoảng 40% khi đảo (A,B) thành (B,A). Thiên lệch độ dài nâng điểm khoảng 15% cho đầu ra dài. Tự ưu ái xảy ra với đầu ra từ cùng họ mô hình. Thiên lệch thẩm quyền ưu ái trích dẫn tác giả nổi tiếng. Chấm cả hai thứ tự và chỉ đếm thắng nhất quán, dùng thang 1–4 thưởng sự súc tích, luân phiên họ mô hình và bỏ tên tác giả trước khi chấm.

**Bộ hiệu chuẩn.** Chọn 10–20 tác vụ lịch sử có kết luận đúng đã biết. Chạy lại khi đổi prompt. Nếu mức đồng thuận dưới 80%, sửa rubric trước khi triển khai.

**Kết hợp với cổng xác minh.** Theo cách phân công mà hướng dẫn Anthropic năm 2026 mô tả, cổng kiểm lệnh đã chạy, test đạt và phạm vi được giữ. Reviewer kiểm đúng mục tiêu, tài liệu giả định và khả năng bàn giao. Dùng trực tiếp bằng chứng cổng đã tạo.

## Áp dụng

- **Subagent Claude Code.** Reviewer chạy sau khi builder đóng tác vụ và đưa điểm rubric vào nhận xét PR.
- **Handoff trong OpenAI Agents SDK.** Builder chuyển cho reviewer khi xong. Reviewer chuyển lại với phát hiện hoặc trình con người.
- **Cặp hai mô hình.** Builder dùng mô hình nhanh và rẻ hơn. Reviewer dùng mô hình mạnh với ngữ cảnh gọn, tập trung phán đoán.

Reviewer bổ sung lần xem thứ hai khi con người không đủ thời gian review mọi thay đổi.

## Đưa vào dự án

[`outputs/skill-reviewer-agent.md`](/api/resources/ai-engineering/agent-engineering/reviewer-agent/outputs/skill-reviewer-agent.md) tạo rubric riêng, khung reviewer kết nối artifact của builder và tích hợp cổng xác minh để con người bắt đầu từ báo cáo có sẵn.

## Bài tập

1. Thêm chiều thứ sáu theo lĩnh vực sản phẩm. Giải thích phần nó đo mà năm chiều hiện có chưa bao phủ.
2. Chạy reviewer với hai system prompt, một ngắn và một dài. Báo cáo nào có khả năng được con người đọc hơn?
3. Thêm `confidence` từng chiều. Chặn xuất báo cáo nếu độ tin cậy của chiều điểm thấp nhất dưới 0,6.
4. Chọn 10 lần đóng tác vụ lịch sử có kết luận đúng. Chạy reviewer và xác định các điểm bất đồng.
5. Cho reviewer yêu cầu builder chạy một test cụ thể trước khi chấm. Chọn chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* lùi hoặc dừng để tránh lặp.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Reviewer rubric | Danh sách kiểm | Năm chiều chấm 0–2, mỗi chiều có câu hỏi |
| Soft fail | Cần sửa | Tổng dưới 7, builder nhận phát hiện để xử lý |
| Hard fail | Từ chối | Tổng dưới 5 hoặc một chiều bằng 0, dừng và báo con người |
| Role separation | Prompt riêng | Hai vai trò có thể dùng cùng mô hình, với đầu vào và quyền khác nhau |
| Confidence floor | Ngưỡng độ tin cậy | Chặn kết luận khi rubric còn quá bất định |

## Đọc thêm

- [OpenAI Agents SDK handoffs](https://openai.github.io/openai-agents-python/handoffs/)
- [Anthropic Claude Code subagents](https://code.claude.com/docs/en/sub-agents)
- Bảy reviewer chuyên trách và coordinator, 131 nghìn lượt trong 30 ngày. [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/)
- Benchmark DevAI có 366 yêu cầu giải pháp phân cấp. [Agent-as-a-Judge: Evaluating Agents with Agents (OpenReview / ICLR)](https://openreview.net/forum?id=DeVm3YUnpj)
- Bốn thiên lệch và biện pháp giảm. [Adnan Masood, Rubric-Based Evaluations and LLM-as-a-Judge: Methodologies, Biases, Empirical Validation](https://medium.com/@adnanmasood/rubric-based-evals-llm-as-a-judge-methodologies-and-empirical-validation-in-domain-context-71936b989e80)
- Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* production để tách builder và evaluator. [MLflow, LLM-as-a-Judge Evaluation](https://mlflow.org/llm-as-a-judge)
- Quy trình bộ hiệu chuẩn. [LangChain, How to Calibrate LLM-as-a-Judge with Human Corrections](https://www.langchain.com/articles/llm-as-a-judge)
- [Evidently AI, LLM-as-a-judge: a complete guide](https://www.evidentlyai.com/llm-guide/llm-as-a-judge)
- [Arize, LLM as a Judge — Primer and Pre-Built Evaluators](https://arize.com/llm-as-a-judge/)
- Baseline tự review bằng một agent. [bài 05](/topics/ai-engineering/sections/agent-engineering/lessons/self-refine-and-critic)
- Cách tạo bộ hiệu chuẩn. [bài 30](/topics/ai-engineering/sections/agent-engineering/lessons/eval-driven-agent-development)
- Cổng xác minh mà reviewer đọc. [bài 38](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates)
- Gói bàn giao nhận báo cáo review. [bài 40](/topics/ai-engineering/sections/agent-engineering/lessons/multi-session-handoff)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/multi-session-handoff)
