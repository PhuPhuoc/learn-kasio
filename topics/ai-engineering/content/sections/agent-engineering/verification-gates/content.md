---
schema: 1
id: verification-gates
legacyId: phase-14-agent-engineering/38-verification-gates
title: Cổng xác minh
order: 38
numLabel: "38"
durationMin: 55
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 33 (Quy tắc), Phase 14 · 36 (Phạm vi), Phase 14 · 37 (Phản hồi).
summary: Cổng xác minh đọc hợp đồng phạm vi, log phản hồi, báo cáo quy tắc và
  diff để quyết định tác vụ đã hoàn thành chưa. Kết luận của cổng quyết định
  trạng thái hoàn tất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/38-verification-gates/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa cổng xác minh là một hàm tất định trên artifact của workbench.
- Kết hợp báo cáo quy tắc, phạm vi, bản ghi phản hồi và diff thành một kết luận.
- Xuất `verification_report.json` để reviewer agent và CI cùng đọc.
- Chặn tiến độ khi có lỗi mức `block`.

## Vấn đề

Agent có thể tuyên bố thành công quá sớm theo ba kiểu.

- “Trông ổn.” Mô hình đọc diff của mình và tự đánh giá là đúng.
- “Test đã qua.” Câu khẳng định thiếu bản ghi cho thấy test chạy thật.
- “Đạt nghiệm thu.” Agent diễn giải tiêu chí đến mức hầu hết kết quả trông giống hoàn tất đều đạt.

Một cổng xác minh đọc các artifact đã có để quyết định. Cổng chạy tất định, được quản lý phiên bản và tích hợp vào CI. Agent không thể tự sửa kết luận theo nội dung chat.

## Khái niệm

```mermaid
flowchart TD
    N0["Diff"]
    N1["verify_agent.py"]
    N2["Báo cáo phạm vi"]
    N3["Báo cáo quy tắc"]
    N4["Dòng feedback"]
    N5["verification_report.json"]
    N6["Đạt"]
    N7["Reviewer"]
    N8["Bị chặn"]
    N9["Báo người phụ trách"]
    N0 --> N1
    N2 --> N1
    N3 --> N1
    N4 --> N1
    N1 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
```

[Hình PNG · Cổng xác minh tổng hợp bốn nguồn](/api/media/ai-engineering/sections/agent-engineering/assets/38-00.png)

### Cổng kiểm gì

| Phép kiểm | Artifact nguồn | Mức |
|---|---|---|
| Tất cả lệnh nghiệm thu đã chạy | `feedback_record.jsonl` | `block` |
| Tất cả lệnh nghiệm thu trả mã 0 | `feedback_record.jsonl` | `block` |
| Không có lần ghi vào tệp cấm | `scope_report.json` | `block` |
| Không có lần ghi ngoài phạm vi | `scope_report.json` | `block` hoặc `warn` |
| Mọi quy tắc mức chặn đều đạt | `rule_report.json` | `block` |
| Phản hồi có mã thoát cho mọi lệnh | `feedback_record.jsonl` | `block` |
| Tệp đổi khớp `scope.allowed_files` | Báo cáo phạm vi và diff | `warn` |

`warn` bổ sung ghi chú vào kết luận. `block` ngăn `passed: true`.

### Kết luận tất định

Cùng bộ artifact luôn cho cùng kết luận. Thẩm định định tính bằng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thuộc bước reviewer (bài 39), còn trạng thái nghiệm thu phụ thuộc phép kiểm tất định.

### Một đường dẫn báo cáo

Mỗi lần đóng tác vụ, ghi một `verification_report.json` vào `outputs/verification/<task_id>.json`. CI và con người đọc cùng đường dẫn để có chung nguồn kết luận.

### Ghi đè có xác nhận của con người

Agent gặp lỗi `block` phải dừng. Người có quyền có thể phê duyệt ghi đè bằng thay đổi có ký, ghi `override_reason` và mã người dùng `overridden_by`.

```mermaid
flowchart TD
    N0["Bằng chứng chạy test"]
    N1["Kiểm cổng"]
    N2["Bằng chứng phạm vi và quy tắc"]
    N3["Có finding block"]
    N4["Không đạt"]
    N5["Chỉ warn hoặc đạt"]
    N6["Ghi chú và chuyển review"]
    N0 --> N1
    N2 --> N1
    N1 --> N3
    N3 --> N4
    N1 --> N5
    N5 --> N6
```

[Hình PNG · Cảnh báo và lỗi chặn có hệ quả khác nhau](/api/media/ai-engineering/sections/agent-engineering/assets/38-01.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/verification-gates/code/main.py) gồm bộ tải các artifact mô phỏng cục bộ, hàm thuần `verify(task_id, artifacts) -> VerdictReport` và trình in kết quả từng phép kiểm cùng kết luận cuối. Demo có ba tình huống gồm đạt sạch, vượt phạm vi và thiếu lệnh nghiệm thu.

```
python3 code/main.py
```

Demo ghi ba báo cáo kết luận cạnh script.

## Mẫu triển khai thực tế

**Phòng thủ nhiều lớp.** Hook trước commit, trạng thái CI, hook cấp quyền trước khi dùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và cổng trước merge tạo nhiều lớp tất định. Lỗi lọt qua lớp này có thể bị phát hiện ở lớp khác. Playbook tháng 3/2026 của microservices.io nhấn mạnh việc thực thi hook trước commit độc lập với việc mô hình làm theo skill. Cổng của bài nằm ở lớp CI hoặc trước merge.

**Kết hợp xác minh tất định với review định tính.** Cách ghép Hybrid Norm của Anthropic năm 2026 dùng unit test, kiểm schema và mã thoát để trả lời mã có giải quyết bài toán hay chưa. Rubric LLM xem tính dễ đọc, bảo mật và phù hợp phong cách. Cổng chạy nhóm đầu, reviewer bài 39 chạy nhóm sau.

**Log ghi đè có chữ ký.** Mỗi lần ghi đè thêm một dòng vào `outputs/verification/overrides.jsonl` gồm thời gian, mã phát hiện, lý do, người ký và commit HEAD hiện tại. Runtime từ chối bản ghi thiếu chữ ký. Git lưu dấu vết để audit.

**Ngưỡng độ phủ là phép kiểm riêng.** `coverage_report.json` cung cấp số đo cho `coverage_floor` (mặc định 80%). Cổng chặn nếu độ phủ thấp hơn ngưỡng hoặc giảm quá một điểm phần trăm so với mốc merge trước. Thao tác xóa test lỗi vì thế có thể hiện trong báo cáo.

**Chế độ `--strict`.** Với nhánh phát hành, PR có khả năng chặn phát hành hoặc xử lý sau sự cố, chuyển mọi `warn` thành `block`. Bật theo nhánh có nhu cầu để luồng thường ngày giữ chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* thích hợp.

## Áp dụng

- **Bước CI.** Job `verify_agent` đọc artifact cuối. Merge protection yêu cầu `passed: true`.
- **Hook trước bàn giao.** Runtime chạy cổng trước khi sinh tài liệu bàn giao. Chỉ tạo bản bàn giao hoàn tất khi đạt.
- **Điều tra thủ công.** Người vận hành đọc báo cáo khi cần xác minh tuyên bố thành công.

Các bề mặt còn lại cung cấp dữ liệu cho cổng quyết định.

## Đưa vào dự án

[`outputs/skill-verification-gate.md`](/api/resources/ai-engineering/agent-engineering/verification-gates/outputs/skill-verification-gate.md) tích hợp cổng vào dự án, chỉ rõ lệnh nghiệm thu đầu vào, quy tắc mức chặn, loại ghi ngoài phạm vi được chấp nhận và vị trí log audit ghi đè.

## Bài tập

1. Thêm `coverage_floor`. Lệnh test phải tạo báo cáo độ phủ ít nhất 80%. Chọn artifact lưu ngưỡng.
2. Hỗ trợ `--strict` để nâng mọi `warn` thành `block`. Ghi các tình huống phù hợp để bật mặc định.
3. Xuất tóm tắt Markdown cùng JSON. Giải thích các trường nên có trong phần tóm tắt.
4. Thêm `time_since_last_human_touch` để miễn cờ ngoài phạm vi cho tệp sửa trong vòng 60 giây sau thao tác bàn phím của người dùng.
5. Chạy cổng trên diff agent thực từ sản phẩm của bạn. Đếm phát hiện đúng và nhiễu, rồi xác định cần mở rộng cổng ở đâu.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Verification gate | Phép kiểm chặn | Hàm tất định trên artifact workbench, trả kết luận đạt hoặc trượt |
| Block severity | Lỗi cứng | Phát hiện ngăn `passed: true` và cần bản ghi có ký để ghi đè |
| Override log | Lý do cho qua | Dòng có chữ ký, lý do và mã người dùng để review |
| Acceptance command | Bằng chứng | Lệnh shell trả mã 0 giúp xác định `done` |
| One report path | Nguồn kết luận chung | `outputs/verification/<task_id>.json` cho CI và con người |

## Đọc thêm

- [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [OpenAI Agents SDK guardrails](https://openai.github.io/openai-agents-python/guardrails/)
- Phòng thủ nhiều lớp ở pre-commit và CI. [microservices.io, GenAI dev platform: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html)
- Các mức nháp, duyệt và tự động dưới ngưỡng. [ICMD, The 2026 Playbook for Agentic AI Ops](https://icmd.app/article/the-2026-playbook-for-agentic-ai-ops-guardrails-costs-and-reliability-at-scale-1776661990431)
- Lean 4 minh họa mức chặt tối đa của kiểm tất định. [Type-Checked Compliance: Deterministic Guardrails (arXiv 2604.01483)](https://arxiv.org/pdf/2604.01483)
- Cổng cho phạm vi và mutation test. [logi-cmd/agent-guardrails — merge gate spec](https://github.com/logi-cmd/agent-guardrails)
- Validator tất định dùng chấm trong CI. [Guardrails AI x MLflow](https://guardrailsai.com/blog/guardrails-mlflow)
- Phòng vệ prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection kết hợp với cổng. [bài 27](/topics/ai-engineering/sections/agent-engineering/lessons/prompt-injection-defense)
- Hợp đồng phạm vi mà cổng thực thi. [bài 36](/topics/ai-engineering/sections/agent-engineering/lessons/scope-contracts)
- Log phản hồi mà cổng chấm. [bài 37](/topics/ai-engineering/sections/agent-engineering/lessons/runtime-feedback-loops)
- Reviewer nhận kết quả. [bài 39](/topics/ai-engineering/sections/agent-engineering/lessons/reviewer-agent)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/runtime-feedback-loops) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/reviewer-agent)
