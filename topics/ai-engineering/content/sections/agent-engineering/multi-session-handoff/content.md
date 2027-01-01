---
schema: 1
id: multi-session-handoff
legacyId: phase-14-agent-engineering/40-multi-session-handoff
title: Bàn giao qua nhiều phiên
order: 40
numLabel: "40"
durationMin: 50
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 34 (Bộ nhớ trong repo), Phase 14 · 38 (Xác minh), Phase 14 ·
  39 (Reviewer).
summary: Phiên sẽ kết thúc trong khi công việc có thể còn tiếp tục. Gói bàn giao
  giúp phiên sau làm được việc ngay phút đầu bằng cách mang theo trạng thái,
  bằng chứng và bước tiếp theo.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/40-multi-session-handoff/docs/en.md
---

## Mục tiêu học tập

- Xác định bảy trường của gói bàn giao.
- Sinh bàn giao từ artifact workbench bằng mã.
- Rút log phản hồi dài thành bản tóm tắt vừa gói.
- Xác định tất định hành động đầu tiên của phiên sau.

## Vấn đề

Phiên kết thúc bằng câu “đã có tiến triển”. Phiên tiếp theo hỏi công việc đã đến đâu. Câu trả lời cũ đã mất khỏi ngữ cảnh. Agent mới tìm lại, chạy lại lệnh và hỏi lại người dùng, tốn 30 phút để khôi phục 30 giây cuối của phiên trước.

Tự sinh gói cuối phiên để chi phí này không lặp suốt vòng đời tác vụ. Ghi thay đổi, lý do, cách đã thử, lần thất bại, phần còn lại và hành động đầu tiên ở phiên sau.

## Khái niệm

```mermaid
flowchart TD
    N0["State"]
    N1["generate_handoff.py"]
    N2["Báo cáo xác minh"]
    N3["Báo cáo review"]
    N4["Feedback"]
    N5["Handoff Markdown và JSON"]
    N6["Phiên kế"]
    N0 --> N1
    N2 --> N1
    N3 --> N1
    N4 --> N1
    N1 --> N5
    N5 --> N6
```

[Hình PNG · Gói bàn giao cho phiên tiếp theo](/api/media/ai-engineering/sections/agent-engineering/assets/40-00.png)

### Bảy trường của gói bàn giao

| Trường | Câu hỏi nó trả lời |
|---|---|
| `summary` | Đã làm gì, tóm tắt trong một đoạn? |
| `changed_files` | Tệp nào xuất hiện trong diff? |
| `commands_run` | Lệnh nào thực sự chạy? |
| `failed_attempts` | Đã thử gì và vì sao thất bại? |
| `open_risks` | Rủi ro còn lại là gì, ở mức nào? |
| `next_action` | Bước cụ thể nào mở đầu phiên sau? |
| `verdict_pointer` | Báo cáo xác minh và review ở đâu? |

`next_action` đưa trạng thái hiện tại thành bước có thể tiếp tục. Nếu thiếu trường này, tài liệu chỉ mô tả tiến độ.

### Tự động sinh bàn giao

Bàn giao thủ công dễ bị bỏ qua khi bận. Trình sinh đọc các artifact đã có và xuất gói. Agent cần để workbench ở trạng thái trình sinh có thể tóm tắt.

### Hai định dạng cho người và máy

Con người đọc `handoff.md`. Agent phiên sau nạp `handoff.json`. Cả hai sinh từ cùng artifact. Nếu lệch nhau, lấy JSON làm chuẩn.

### Rút gọn log phản hồi

`feedback_record.jsonl` có thể dài hàng trăm dòng. Gói giữ K mục cuối cùng và mọi mục mã thoát khác 0. Phiên sau mở log đầy đủ khi cần.

### Để lại trạng thái sạch

Mô tả thay đổi là công dụng của bàn giao. Khả năng tiếp tục phụ thuộc trạng thái sạch. Nếu mở phiên thấy diff áp dở, tệp tạm, nhánh sót và test lỗi từ lúc khởi động, agent mới mất mười phút dọn dẹp. Chi phí tăng theo mỗi phiên.

Công việc cuối phiên gồm một bước dọn dẹp có phép kiểm riêng trước khi sinh bàn giao. Khi đó generator có dữ liệu nhất quán để tóm tắt và phiên sau có thể tin vào điểm xuất phát.

| Hạng mục | Điều kiện sạch | Vì sao phải xử lý |
|---|---|---|
| Cây làm việc | Mọi thay đổi đã commit hoặc stash có ghi chú rõ | Diff áp dở có thể bị hiểu là thay đổi có chủ đích |
| Artifact tạm | Dọn `*.tmp`, thư mục nháp, lệnh in debug và đoạn mã đã comment bỏ | Tệp sót gây nhiễu diff và ngữ cảnh |
| Test | Đạt hoặc ghi đúng lỗi trong `open_risks` | Test đỏ không được ghi sẽ làm phiên sau mất thời gian |
| Bảng tính năng | `feature_list.json` phản ánh thực tế (bài 36) | Bảng cũ có thể giao lại việc đã xong |
| Nhánh | Đúng nhánh, HEAD gắn với nhánh và xử lý các nhánh bỏ dở | Commit đầu của phiên mới có thể đi nhầm chỗ |

Pha dọn dẹp xuất danh sách lỗi chặn vào `clean_state.json`. Generator yêu cầu danh sách rỗng trước khi ghi gói. Báo cáo sạch chứng minh workbench sẵn sàng để rời phiên. Gói bàn giao xác định điểm bắt đầu của phiên sau.

```mermaid
flowchart TD
    N0["Bằng chứng trước đó"]
    N1["Handoff"]
    N2["Việc xong và chưa xong"]
    N3["Câu hỏi mở và bước kế"]
    N4["Trỏ artifact"]
    N5["Phiên mới"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N1 --> N4
    N2 --> N5
    N3 --> N5
    N4 --> N5
```

[Hình PNG · Bàn giao chỉ dẫn phiên mới tới nguồn gốc](/api/media/ai-engineering/sections/agent-engineering/assets/40-01.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/multi-session-handoff/code/main.py) có loader gom state, xác minh, review và phản hồi vào `WorkbenchSnapshot`. Hàm `generate_handoff(snapshot) -> (markdown, payload)` dùng bộ lọc giữ K mục cuối và mọi mã thoát khác 0. Demo ghi `handoff.md` và `handoff.json` cạnh script.

```
python3 code/main.py
```

Console in nội dung bàn giao và hai tệp được ghi ra đĩa.

## Mẫu triển khai thực tế

Codex CLI, Claude Code và OpenCode áp dụng cơ chế thu gọn ngữ cảnh khác nhau. Gói có cấu trúc đặt ở lớp trên cả ba.

**Schema bàn giao dùng chung.** Theo các mô tả bài gốc trích, `POST /v1/responses/compact` của Codex CLI tạo blob AES mờ phía máy chủ trên đường chạy nhanh với mô hình OpenAI. Phương án cục bộ nối tóm tắt vào thông điệp vai trò user kiểu `_summary`. Claude Code thu gọn dần qua năm giai đoạn ở 95% ngữ cảnh. OpenCode ẩn thông điệp theo thời gian và dùng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* tạo bản tóm tắt năm đầu mục. Định dạng bàn giao mang thông tin cần giữ qua các cơ chế đó.

**Chuyển sang phiên mới.** Thu gọn giúp tiếp tục cùng phiên. Bàn giao đóng phiên và mở phiên mới. Theo ví dụ Hermes Issue #20372 (tháng 4/2026), khi nén tại chỗ bắt đầu làm giảm chất lượng, nên ghi gói ngắn rồi tiếp tục trong ngữ cảnh mới. Chừa ngân sách để chuyển phiên trước lúc chất lượng sụt mạnh.

**Một gói hoạt động theo nhánh và chủ đề.** Bàn giao cũ có thể làm nhiều agent phối hợp sai. Ghi `branch`, `last_known_good_commit` và trạng thái `active | superseded | archived`. Lưu trữ gói cũ, dùng gói `active` làm điểm bắt đầu.

**Kết thúc ở 50–75% ngân sách ngữ cảnh.** Playbook `CLAUDE.md` cùng `HANDOVER.md` báo cáo kết quả tốt hơn khi kết thúc ở mức này so với 95%. Chạy generator lúc trạng thái nguồn còn rõ ràng giúp giảm công khôi phục ngữ cảnh.

## Áp dụng

- **Hook cuối phiên.** Runtime gọi generator khi người dùng đóng chat. Lưu gói vào `outputs/handoff/<session_id>/`.
- **Mẫu PR.** Markdown sinh ra có thể dùng làm nội dung PR để reviewer đọc tập trung.
- **Bàn giao giữa các sản phẩm.** Có thể bắt đầu với Claude Code và tiếp tục bằng Codex qua cùng một gói.

Gói nhỏ, có cấu trúc ổn định và rẻ để tạo. Mỗi phiên tiếp theo hưởng phần chi phí tiết kiệm.

## Đưa vào dự án

[`outputs/skill-handoff-generator.md`](/api/resources/ai-engineering/agent-engineering/multi-session-handoff/outputs/skill-handoff-generator.md) tạo generator phù hợp đường dẫn dự án, hook cuối phiên gọi nó và schema `handoff.json` cho agent nạp lúc bắt đầu.

## Bài tập

1. Thêm `assumptions_to_validate` để liệt kê giả định builder đã ghi nhưng reviewer chấm tối đa 1.
2. Rút log khác nhau cho lượt đạt và trượt. Giải thích vì sao cần hai cách.
3. Thêm danh sách câu hỏi cho con người. Đặt ngưỡng quyết định câu nào vào gói, câu nào gửi trong chat.
4. Bảo đảm generator lũy đẳng. Những gì phải giữ ổn định để chạy hai lần cho cùng gói?
5. Thêm mục điều kiện tiên quyết cho phiên kế tiếp, ghi chính xác artifact cần đọc trước khi hành động.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Handoff packet | Tóm tắt phiên | Artifact tự sinh có bảy trường, dạng Markdown và JSON |
| Next action | Việc làm trước tiên | Bước cụ thể mở đầu phiên mới |
| Feedback trim | Tóm tắt log | K bản ghi cuối và mọi mục mã thoát khác 0 |
| Status report | Công việc đã làm | Tài liệu trạng thái chưa có `next_action` |
| Verdict pointer | Dấu vết bằng chứng | Đường dẫn đến báo cáo xác minh và review |

## Đọc thêm

- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [OpenAI Agents SDK handoffs](https://openai.github.io/openai-agents-python/handoffs/)
- Endpoint POST `/v1/responses/compact` và phương án dự phòng cục bộ. [Codex Blog, Codex CLI Context Compaction: Architecture, Configuration, Managing Long Sessions](https://codex.danielvaughan.com/2026/03/31/codex-cli-context-compaction-architecture/)
- So cách thu gọn của ba nhà cung cấp. [Justin3go, Shedding Heavy Memories: Context Compaction in Codex, Claude Code, OpenCode](https://justin3go.com/en/posts/2026/04/09-context-compaction-in-codex-claude-code-and-opencode)
- `CLAUDE.md` và `HANDOVER.md` với 50–75% ngân sách ngữ cảnh. [JD Hodges, Claude Handoff Prompt: How to Keep Context Across Sessions (2026)](https://www.jdhodges.com/blog/ai-session-handoffs-keep-context-across-conversations/)
- Góc nhìn hệ phân tán. [Mervin Praison, Managing Handoffs in Multi-Agent Coding Sessions: Fresh Context Without Losing Continuity](https://mer.vin/2026/04/managing-handoffs-in-multi-agent-coding-sessions-fresh-context-without-losing-continuity/)
- [Hermes Issue #20372 — automatic fresh-session handoff when compression becomes risky](https://github.com/NousResearch/hermes-agent/issues/20372)
- Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hướng bàn giao trong Codex CLI. [Hermes Issue #499 — Context Compaction Quality Overhaul](https://github.com/NousResearch/hermes-agent/issues/499)
- [Microsoft Agent Framework, Compaction](https://learn.microsoft.com/en-us/agent-framework/agents/conversations/compaction)
- [OpenCode, Context Management and Compaction](https://deepwiki.com/sst/opencode/2.4-context-management-and-compaction)
- [LangChain, Context Engineering for Agents](https://www.langchain.com/blog/context-engineering-for-agents)
- Tệp trạng thái mà trình sinh đọc. [bài 34](/topics/ai-engineering/sections/agent-engineering/lessons/repo-memory-and-state)
- Kết luận xác minh được gói trỏ tới. [bài 38](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates)
- Báo cáo reviewer nằm trong gói. [bài 39](/topics/ai-engineering/sections/agent-engineering/lessons/reviewer-agent)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/reviewer-agent) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/workbench-for-real-repos)
