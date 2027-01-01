---
schema: 1
id: scope-contracts
legacyId: phase-14-agent-engineering/36-scope-contracts
title: Hợp đồng phạm vi và ranh giới tác vụ
order: 36
numLabel: "36"
durationMin: 50
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 32 (Workbench tối thiểu), Phase 14 · 33 (Quy tắc dưới dạng
  ràng buộc).
summary: Mô hình cần ranh giới công việc rõ ràng. Hợp đồng phạm vi là tệp của
  từng tác vụ, ghi điểm bắt đầu, điểm kết thúc và cách hoàn tác nếu thay đổi
  vượt ra ngoài. Nhờ đó, phạm vi trở thành thứ có thể kiểm tra.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/36-scope-contracts/docs/en.md
---

## Mục tiêu học tập

- Viết hợp đồng để agent đọc khi bắt đầu và trình xác minh đọc khi kết thúc tác vụ.
- Chỉ định tệp được sửa, tệp bị cấm, tiêu chí nghiệm thu, kế hoạch hoàn tác và ranh giới phê duyệt.
- Viết trình so diff với hợp đồng để gắn cờ vi phạm.
- Tự động phát hiện và đưa việc vượt phạm vi vào review.

## Vấn đề

Yêu cầu là sửa lỗi đăng nhập. Diff cuối lại chạm vào route đăng nhập, trình trợ giúp email, driver cơ sở dữ liệu, README và script phát hành. Mỗi bước có lý do nghe hợp lý. Xét chung, thay đổi đã khác với nội dung được duyệt.

Vượt phạm vi ít được theo dõi vì từng bước đều được agent giải thích với thiện chí. Lưu cam kết thành tệp và so kết quả với cam kết để việc kiểm tra có chỗ dựa cụ thể.

## Khái niệm

```mermaid
flowchart TD
    N0["Tác vụ"]
    N1["scope_contract.json"]
    N2["Vòng tác nhân"]
    N3["Diff cuối"]
    N4["scope_checker.py"]
    N5["Hợp lệ"]
    N6["Cổng xác minh"]
    N7["Vi phạm"]
    N8["Dừng và xin quyết định"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N4 --> N7
    N7 --> N8
```

[Hình PNG · Đối chiếu diff với hợp đồng phạm vi](/api/media/ai-engineering/sections/agent-engineering/assets/36-00.png)

### Nội dung hợp đồng phạm vi

| Trường | Công dụng |
|---|---|
| `task_id` | Liên kết với tác vụ trên bảng |
| `goal` | Mục tiêu trong một câu để reviewer kiểm chứng |
| `allowed_files` | Glob chỉ các tệp agent được ghi |
| `forbidden_files` | Glob chỉ các tệp bị cấm sửa, kể cả vô ý |
| `acceptance_criteria` | Lệnh kiểm thử hoặc điều kiện khẳng định tác vụ đã xong |
| `rollback_plan` | Một đoạn hướng dẫn hoàn tác mà người vận hành có thể thực hiện |
| `approvals_required` | Hành động vượt phạm vi phải có phê duyệt rõ ràng của con người |

`forbidden_files` mô tả phần loại trừ, chiếm một nửa vai trò của hợp đồng.

### Phạm vi theo mẫu glob

Tệp có thể di chuyển giữa các phiên. Dùng glob như `app/**/*.py` và `tests/test_signup*.py` để hợp đồng vẫn dùng được sau refactor phù hợp.

### Kế hoạch hoàn tác là một phần phạm vi

Viết đường hoàn tác buộc tác giả xem xét sự cố trước khi duyệt. Chỉ phê duyệt hợp đồng có cách quay lui khả thi.

### Kiểm phạm vi bằng diff

Agent tạo diff. Trình kiểm đọc diff, các glob cho phép và cấm, cùng danh sách lệnh nghiệm thu đã chạy. Mỗi vi phạm được gắn loại để cổng xác minh có thể chặn.

### Hai cấp phạm vi của dự án và tác vụ

Hợp đồng tác vụ chỉ ràng buộc một việc. Agent có thể sửa lỗi đăng nhập đúng phạm vi rồi sang lượt sau tự quyết định dự án cần trang cài đặt, nút đổi giao diện tối và viết lại router. Hợp đồng tác vụ vốn chỉ xác định tệp được sửa trong tác vụ, còn phạm vi dự án cần được mô tả riêng.

`feature_list.json` là backlog dự án có thứ tự, ở dạng máy đọc được. Đầu phiên, agent chọn đúng một tính năng có `status` là `todo`, ghi `id` vào hợp đồng đang hoạt động và chỉ làm tính năng đó trong phiên. Cổng xác minh có thể đọc giới hạn từ đĩa và thực thi.

```json
{
  "project": "knowledge-base",
  "active": "import-pdf",
  "features": [
    { "id": "import-pdf",   "status": "in_progress", "goal": "import a PDF into the library",        "done_when": "pytest tests/test_import.py && a sample PDF appears in the library view" },
    { "id": "full-text-search", "status": "todo",     "goal": "search document text and rank hits",   "done_when": "query returns ranked results with snippets" },
    { "id": "cite-answers", "status": "todo",         "goal": "answers carry source citations",        "done_when": "every answer renders at least one clickable citation" }
  ]
}
```

| Trường | Công dụng |
|---|---|
| `active` | Tính năng duy nhất phiên hiện tại được xử lý. Nếu trống, chọn và ghi một tính năng |
| `features[].id` | Định danh ổn định được `task_id` tham chiếu |
| `features[].status` | `todo`, `in_progress`, `done`, `blocked`. Tối đa một mục `in_progress` |
| `features[].goal` | Mục tiêu một câu mà reviewer xác minh được |
| `features[].done_when` | Tiêu chí để chuyển `in_progress` thành `done` |

Dùng hai quy tắc để danh sách có hiệu lực. Thứ nhất, kiểm tra bất biến tối đa một mục `in_progress` ở đầu phiên như bài 33. Nếu có hai mục, dừng đến khi con người xử lý. Thứ hai, lưu danh sách thành tệp để tồn tại qua nhiều agent và nhiều phiên dù cuộc chat đã trượt khỏi ngữ cảnh.

Khi bàn giao theo bài 40, ghi trạng thái tính năng hoàn tất thành `done` để phiên sau thấy bảng chính xác. Kết hợp hợp đồng và danh sách theo đặc quyền tối thiểu. `allowed_files` của tác vụ phải nằm trong vùng tệp của tính năng đang hoạt động.

```mermaid
flowchart TD
    N0["Đường dẫn đã chuẩn hóa"]
    N1["Kiểm cấm trước"]
    N2["Cấm"]
    N3["Chặn"]
    N4["Không bị cấm"]
    N5["Kiểm allowlist"]
    N6["Trong phạm vi"]
    N7["Cho ghi"]
    N8["Ngoài phạm vi"]
    N9["Yêu cầu phê duyệt"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
```

[Hình PNG · Quy tắc từ chối có thứ tự](/api/media/ai-engineering/sections/agent-engineering/assets/36-02.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/scope-contracts/code/main.py) triển khai schema `scope_contract.json` dùng một phần JSON Schema và mảng glob, trình phân tích danh sách tệp và lệnh thành `RunSummary`, cũng như `scope_check` trả `(violations, in_scope, off_scope)`. Hai lượt demo minh họa thay đổi đúng phạm vi và vượt phạm vi. Trình kiểm ghi đúng tệp và lý do cho lượt vi phạm.

```
python3 code/main.py
```

Đầu ra gồm hợp đồng, hai lượt chạy, kết luận từng lượt và tệp `scope_report.json`.

## Mẫu triển khai thực tế

Một báo cáo thực hành về “specsmaxxing”, tức viết hợp đồng phạm vi bằng YAML trước khi gọi agent, cho biết tỷ lệ sa đà giảm từ 52% xuống 21% trong ba tuần khi giữ nguyên agent. Bài gốc đưa ra các cách duy trì lợi ích.

**Ngân sách vi phạm.** `agent-guardrails`, cổng merge mã nguồn mở dùng qua MCP từ Claude Code, Cursor, Windsurf và Codex, có `violationBudget` theo tác vụ và `violationSeverity` nhận `"error"` hoặc `"warning"`. Sai lệch nhẹ trong ngân sách được báo cảnh báo. Cổng từ chối merge khi vượt ngân sách.

**Mức độ theo nhóm đường dẫn.** Thay đổi ngoài phạm vi ở `docs/**` thường là `warn`. Với `scripts/**`, `migrations/**` và `config/prod/**`, quy tắc ví dụ đặt `block`. Chính hợp đồng lưu mức độ vì nó phụ thuộc dự án và tác vụ.

**Ngân sách thời gian và mạng.** `time_budget_minutes` giới hạn thời gian thực. Sau đó, runtime cần phê duyệt lại. `network_egress` chứa danh sách hostname được phép truy cập để chặn API ngoài phạm vi. Glob chỉ bao phủ khía cạnh tệp.

**Gộp nhiều hợp đồng theo đặc quyền tối thiểu.** Khi hợp đồng toàn dự án và hợp đồng tác vụ cùng áp dụng, lấy giao của `allowed_files`, hợp của `forbidden_files`, giá trị nhỏ nhất của `time_budget_minutes` và tích lũy `approvals_required`. `network_egress` dùng `None` khi không thực thi giới hạn, `[]` để chặn tất cả và danh sách cho phép khi có hostname. Khi gộp, `None` nhường cho bên còn lại, hai danh sách lấy giao, và danh sách rỗng luôn chặn tất cả. Ghi ngữ nghĩa này trong schema để gộp tự động và review được.

## Áp dụng

- **Lệnh slash của Claude Code.** `/scope` ghi hợp đồng và ghim vào ngữ cảnh phiên. Subagent đọc hợp đồng trước khi làm.
- **PR GitHub.** Đưa JSON vào nội dung PR hoặc commit như artifact để CI so với diff merge.
- **Interrupt LangGraph.** Vi phạm kích hoạt interrupt. Handler hỏi người vận hành có cần mở rộng hợp đồng hay agent cần quay lại phạm vi.

Hợp đồng theo tác vụ trong suốt vòng đời. Khi đóng, lưu vào `outputs/scope/closed/`.

## Đưa vào dự án

[`outputs/skill-scope-contract.md`](/api/resources/ai-engineering/agent-engineering/scope-contracts/outputs/skill-scope-contract.md) sinh hợp đồng từ mô tả tác vụ và trình kiểm glob để CI chạy trên mọi diff của agent.

## Bài tập

1. Thêm `network_egress` liệt kê host bên ngoài được phép. Từ chối lượt chạy truy cập host khác.
2. Mở rộng trình kiểm để cảnh báo ở `docs/**` và chặn ở `scripts/**`. Giải thích khác biệt.
3. Sinh `allowed_files` từ `goal` bằng tập quy tắc tĩnh, không gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Ca biên đầu tiên làm hỏng giả định nào?
4. Thêm `time_budget_minutes` và dừng khi vượt thời gian thực.
5. Áp hai hợp đồng vào cùng diff. Xác định ngữ nghĩa gộp khi cả hai cùng hiệu lực.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Scope contract | Mô tả tác vụ | JSON theo tác vụ có tệp cho phép, tệp cấm, nghiệm thu và hoàn tác |
| Scope creep | Sửa thêm tệp | Thay đổi tệp ngoài hợp đồng trong cùng tác vụ |
| Rollback plan | Cách quay lui | Một đoạn hướng dẫn vận hành khi phải dừng |
| Approval boundary | Cần phê duyệt | Hành động được liệt kê là phải có người phê duyệt rõ ràng |
| Diff check | Kiểm đường dẫn | So tệp thay đổi với glob của hợp đồng |

## Đọc thêm

- [LangGraph human-in-the-loop interrupts](https://langchain-ai.github.io/langgraph/concepts/human_in_the_loop/)
- [OpenAI Agents SDK tool approval policies](https://platform.openai.com/docs/guides/agents-sdk)
- Ngân sách vi phạm và các mức độ. [logi-cmd/agent-guardrails — merge gates and scope validation](https://github.com/logi-cmd/agent-guardrails)
- Chế độ `--strict` không cần phụ thuộc ngoài. [Dev|Journal, Preventing AI Agent Configuration Drift with Agent Contract Testing](https://earezki.com/ai-news/2026-05-05-i-built-a-tiny-ci-tool-to-keep-ai-agent-configs-from-drifting-in-my-repo/)
- Số liệu viết đặc tả trước khi gọi agent, từ 52% xuống 21%. [Agentic Coding Is Not a Trap (production logs)](https://dev.to/jtorchia/agentic-coding-is-not-a-trap-i-answered-the-viral-hn-post-with-my-own-production-logs-33d9)
- Phạm vi chi tiết theo quyền. [OpenCode permission globs](https://opencode.ai/docs/agents/)
- Phạm vi như một phần của đặc quyền tối thiểu. [Knostic, AI Coding Agent Security: Threat Models and Protection Strategies](https://www.knostic.ai/blog/ai-coding-agent-security)
- Ba biên bắt buộc, cần hỏi và cấm. [Augment Code, AI Spec Template](https://www.augmentcode.com/guides/ai-spec-template)
- Phòng vệ prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection đi cùng khóa phạm vi. [bài 27](/topics/ai-engineering/sections/agent-engineering/lessons/prompt-injection-defense)
- Bộ quy tắc được cụ thể hóa theo tác vụ. [bài 33](/topics/ai-engineering/sections/agent-engineering/lessons/instructions-as-executable-constraints)
- Cổng xác minh nhận báo cáo. [bài 38](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/initialization-scripts) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/runtime-feedback-loops)
