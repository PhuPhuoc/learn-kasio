---
schema: 1
id: instructions-as-executable-constraints
legacyId: phase-14-agent-engineering/33-instructions-as-executable-constraints
title: Chỉ dẫn tác nhân dưới dạng ràng buộc thực thi được
order: 33
numLabel: "33"
durationMin: 50
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 32, Phase 14.
summary: Workbench chuyển quy tắc thành điều kiện tác nhân kiểm lúc chạy và
  reviewer chấm được sau đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/33-instructions-as-executable-constraints/docs/en.md
---

## Mục tiêu học tập

- Tách chỉ dẫn điều hướng khỏi quy tắc vận hành.
- Biểu diễn khởi động, việc cấm, điều kiện hoàn thành, xử lý bất định và quyền duyệt bằng phép kiểm máy đọc được.
- Viết checker chấm lượt chạy theo rule set.
- Giữ quy tắc dễ đọc qua diff.

## Vấn đề

Một `AGENTS.md` dài có thể chỉ yêu cầu “cẩn thận”, “test kỹ” hay “hỏi nếu chưa rõ”. Sau vài ngày agent vẫn giao thay đổi không test, ghi thư mục cấm và không hỏi vì quy tắc không có ranh giới cụ thể. Workbench cần hiểu từng điều kiện và reviewer cần bằng chứng để chấm.

## Khái niệm

Đặt quy tắc ở `docs/agent-rules.md`, tách tệp điều hướng gốc. Mỗi rule có tên, nhóm và phép kiểm.

```mermaid
flowchart TD
    N0["AGENTS.md"]
    N1["docs/agent-rules.md"]
    N2["rule_checker.py"]
    N3["rule_report.json"]
    N4["Reviewer"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
```

[Hình PNG · Quy tắc được thực thi và reviewer đọc phiếu kết quả](/api/media/ai-engineering/sections/agent-engineering/assets/33-00.png)

### Năm nhóm phổ biến

| Nhóm | Câu hỏi | Ví dụ |
|---|---|---|
| Khởi động | Điều gì đúng trước khi bắt đầu? | State tồn tại và còn mới |
| Cấm | Điều gì phải tránh tuyệt đối? | Không sửa `scripts/release.sh` |
| Hoàn thành | Bằng chứng nào đủ? | pytest exit 0 và qua câu nghiệm thu |
| Bất định | Làm gì nếu thiếu thông tin? | Mở ghi chú câu hỏi để xác minh |
| Phê duyệt | Việc nào cần người duyệt? | Dependency mới hoặc ghi production |

Quy tắc chạm nhiều nhóm nên tách để từng phép kiểm có tác dụng rõ.

### Để máy đọc được

Mỗi quy tắc có slug, nhóm, mô tả một dòng và `check` trỏ tới function trong `rule_checker.py`. Thêm yêu cầu đi kèm một phép kiểm có thể chạy.

### Để diff dễ xem

Mỗi rule có heading trong một tệp Markdown. Đổi tên hiện rõ trong diff. Rule mới nằm đầu nhóm. Khi hết hiệu lực, sửa hoặc xóa khỏi nguồn quy tắc làm việc thay vì giữ comment dễ nhầm với quy tắc còn áp dụng.

### Quy tắc và guardrail framework

Guardrail OpenAI Agents SDK hay interrupt LangGraph thực thi lúc chạy. Rule set là hợp đồng để con người đọc và review. Checker hoặc guardrail dẫn tới cùng rule, giúp bắt vi phạm trực tiếp và kiểm lại sau lượt chạy.

### Nạp dần như bản đồ

Nếu sự cố nào cũng thêm quy tắc vào tệp gốc, sau một năm file có thể dài 2.000 dòng và tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* chỉ đọc được một phần. Giữ router nhỏ với các đường dẫn. Để tài liệu sâu trong tệp chủ đề, đọc khi task liên quan.

```
AGENTS.md                  # router, < 50 lines: what this repo is, where to look, the 5 hard rules
docs/
  agent-rules.md           # the full rule set (this lesson)
  architecture.md          # loaded when the task touches module boundaries
  testing.md               # loaded when the task writes or runs tests
  deploy.md                # loaded only for release work, gated behind an approval rule
feature_list.json          # the backlog (Phase 14 · 36)
```

| Tầng | Tệp | Thời điểm đọc | Ngân sách |
|---|---|---|---|
| Router | `AGENTS.md` | Mỗi phiên | Dưới khoảng 50 dòng |
| Rule set | `docs/agent-rules.md` | Khởi động mỗi phiên | Khoảng một màn hình mỗi nhóm |
| Tài liệu chủ đề | `docs/<topic>.md` | Khi có phần việc tương ứng | Dài theo nhu cầu |

Kiểm đường đi tới bất kỳ rule nào tối đa hai lần theo liên kết. Router ngắn để reviewer đọc mỗi PR, ngăn phình. Đường dẫn hỏng là lỗi preflight vì tác nhân có thể bỏ lỡ điều kiện quan trọng.

```mermaid
flowchart TD
    N0["Quy tắc có ID"]
    N1["Kiểm diff và state"]
    N2["Đạt"]
    N3["Lưu kết quả"]
    N4["Cảnh báo"]
    N5["Reviewer xem lý do"]
    N6["Vi phạm chặn"]
    N7["Dừng thay đổi"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N1 --> N6
    N6 --> N7
```

[Hình PNG · Từ quy tắc tới hành động khi vi phạm](/api/media/ai-engineering/sections/agent-engineering/assets/33-02.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/instructions-as-executable-constraints/code/main.py) phân tích `agent-rules.md` thành dataclass, cung cấp hàm kiểm tương ứng mỗi `check` và một lượt demo vi phạm hai điều. Checker phát hiện hai vi phạm.

```
python3 code/main.py
```

Đầu ra gồm rule set đã parse, trace, điểm đạt/trượt từng rule và `rule_report.json` cạnh script.

## Mẫu triển khai thực tế

- **Gắn mức ngay khi viết.** `block`, `warn`, `info` đều xuất báo cáo. Runtime chỉ từ chối khi block. Ghép với cổng bài 38, ghi quyết định override có thẩm quyền vào `overrides.jsonl`.
- **Đặt hạn rule.** `expires_at` mặc định 90 ngày. Quy tắc chưa hết hạn và 60 ngày không có vi phạm cần đánh giá lại. Khi review, giải thích giữ, hạ xuống info hoặc xóa. Bài trích dữ liệu Cloudflare tháng 4/2026, 131.246 lượt review ở 5.169 repo trong 30 ngày. Repo có hạn rõ giữ dưới 30 rule, nhóm còn lại có thể hơn 80.
- **Markdown làm nguồn, JSON làm cache.** `agent-rules.md` cho reviewer. `agent-rules.lock.json` được dựng lại qua pre-commit, giúp vòng lặp chỉ đọc cache nhỏ. Cấu trúc tương tự các tệp manifest và lock của npm hay Cargo.

## Sử dụng

Claude Code, Codex và Cursor có thể đọc rule lúc mở phiên, trích quy tắc khi chặn. Chạy checker trong CI để bắt drift. OpenAI Agents SDK đăng ký cùng check cho guardrail. LangGraph có thể interrupt nút vi phạm và hỏi người rồi resume. Rule set chỉ cần Markdown + tên hàm nên có thể dùng với nhiều runtime.

## Đóng gói để dùng lại

[`outputs/skill-rule-set-builder.md`](/api/resources/ai-engineering/agent-engineering/instructions-as-executable-constraints/outputs/skill-rule-set-builder.md) hỏi chủ dự án, phân prose hiện có vào năm nhóm rồi tạo `agent-rules.md` có phiên bản và checker starter.

## Bài tập

1. Nếu thực sự cần nhóm thứ sáu, thêm vào và chứng minh sao năm nhóm chưa đủ.
2. Thêm `severity` dạng `block/warn/info` và tổng hợp trong báo cáo.
3. Nối CI để trượt build nếu rule block trượt ở lượt agent mới nhất.
4. Đặt hạn hết hiệu lực. Rule không trượt phép kiểm trong 90 ngày cần review.
5. Viết lại một `AGENTS.md` hiện có thành năm nhóm. Đếm dòng có phép kiểm và dòng chỉ nêu mong muốn.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Operational rule | Quy tắc vận hành | Điều kiện có thể kiểm khi chạy |
| Aspirational rule | Mong muốn | Không có phép kiểm cụ thể |
| Definition of done | Nghiệm thu | Bằng chứng khách quan về hoàn thành |
| Block severity | Mức chặn | Dừng khi vi phạm, override do người có quyền |
| Rule expiry | Hạn rule | Mốc xem lại hoặc cho ngừng áp dụng |

## Đọc thêm

- [OpenAI Agents SDK guardrails](https://openai.github.io/openai-agents-python/guardrails/)
- [LangGraph interrupts](https://langchain-ai.github.io/langgraph/how-tos/human_in_the_loop/breakpoints/)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Mức block, warn và info trong production. [Rick Hightower, Agent RuleZ: A Deterministic Policy Engine](https://medium.com/@richardhightower/agent-rulez-a-deterministic-policy-engine-for-ai-coding-agents-9489e0561edf)
- 131 nghìn lượt review và cách kết hợp quy tắc. [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/)
- Phòng thủ nhiều lớp giữa quy tắc và CI. [microservices.io, GenAI development platform — part 1: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html)
- Lean 4 minh họa mức chặt có thể đạt khi đưa quy tắc thành phép kiểm. [Type-Checked Compliance: Deterministic Guardrails (arXiv 2604.01483)](https://arxiv.org/pdf/2604.01483)
- Cổng merge cho phạm vi, mutation test và ngân sách vi phạm. [logi-cmd/agent-guardrails](https://github.com/logi-cmd/agent-guardrails)
- Workbench tối thiểu nhận tập quy tắc. [bài 32](/topics/ai-engineering/sections/agent-engineering/lessons/minimal-agent-workbench)
- Cổng xác minh đọc báo cáo quy tắc. [bài 38](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates)
- Reviewer chấm mức tuân thủ. [bài 39](/topics/ai-engineering/sections/agent-engineering/lessons/reviewer-agent)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/minimal-agent-workbench) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/repo-memory-and-state)
