---
schema: 1
id: repo-memory-and-state
legacyId: phase-14-agent-engineering/34-repo-memory-and-state
title: Bộ nhớ repo và trạng thái bền vững
order: 34
numLabel: "34"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn + `jsonschema` optional)
prereq: Bài 32, Phase 14.
summary: Lưu state của agent trong các tệp có phiên bản để phiên sau, tác nhân
  khác và reviewer đọc cùng một hồ sơ có thẩm quyền, kể cả khi lịch sử chat đã
  mất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md
---

## Mục tiêu học tập

- Chọn dữ liệu nào thuộc state repo và dữ liệu nào thuộc chat/telemetry.
- Viết JSON Schema cho `agent_state.json` và `task_board.json`.
- Viết state manager đọc, kiểm tra, sửa và ghi nguyên tử.
- Từ chối dữ liệu ghi sai schema trước khi làm hỏng workbench.

## Vấn đề

Khi phiên mới mở, mô hình không biết bắt đầu ở đâu. Nó có thể đọc ghi chú cũ rồi làm lại việc hoàn tất, hoặc ghi đè file đã được chốt. Workbench giữ state dưới JSON, kiểm schema, ghi nguyên tử và tạo diff dễ review. Chat cung cấp dữ liệu tạm thời, còn state trong repo là hồ sơ lưu bền.

## Khái niệm

```mermaid
flowchart TD
    N0["Vòng tác nhân"]
    N1["StateManager"]
    N2["Kiểm schema"]
    N3["Hợp lệ"]
    N4["Ghi agent_state.json"]
    N5["Sai cấu trúc"]
    N6["Từ chối ghi"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N1
    N2 --> N5
    N5 --> N6
```

[Hình PNG · StateManager ghi sau khi qua schema](/api/media/ai-engineering/sections/agent-engineering/assets/34-00.png)

### Thông tin đưa vào bộ nhớ repo

| Lưu vào state | Để ngoài state |
|---|---|
| ID task đang làm | Transcript chat thô |
| Tệp đã chạm trong phiên | Token suy luận nội bộ |
| Giả định tác nhân dùng | Nhận xét cảm tính như người dùng có vẻ bực |
| Blocker chưa giải | Các câu trả lời đã lấy mẫu |
| Bước kế tiếp | ID model riêng theo nhà cung cấp |

Nếu thông tin còn hữu ích khi chạy lại CI sau ba tháng, cân nhắc lưu state. Dữ liệu chỉ để quan sát lượt hiện tại thường thuộc telemetry.

### State bắt đầu từ schema

JSON Schema là hợp đồng. Schema nêu khóa bắt buộc, các `status` cho phép, giá trị loại như `null` cho array, mẫu ID `T-\d{3,}` và trường version. Checker từ chối trước khi ghi, giúp reviewer và CI không phải đoán dạng dữ liệu.

### Ghi nguyên tử

Ghi vào tệp tạm, `fsync` rồi rename đè đích. Nếu tiến trình chết giữa chừng, giữ được tệp trước đó hoặc tệp mới hoàn chỉnh. Kiểm trạng thái trước khi cập nhật vì ghi nguyên tử chỉ bảo vệ tính toàn vẹn tệp.

### Di chuyển phiên bản

Khi đổi schema, cung cấp script migration đi cùng thay đổi. `schema_version` quyết định cách đọc. State manager từ chối phiên bản chưa hỗ trợ di chuyển.

```mermaid
flowchart TD
    N0["Phiên trước"]
    N1["Tệp state có version"]
    N2["Đọc và xác thực"]
    N3["Phiên mới"]
    N4["Thay đổi dữ kiện có căn cứ"]
    N5["Ghi nguyên tử"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N1
```

[Hình PNG · Giữ state qua nhiều phiên](/api/media/ai-engineering/sections/agent-engineering/assets/34-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/repo-memory-and-state/code/main.py) tạo hai schema, bộ kiểm subset required/type/enum/pattern/items bằng thư viện chuẩn và `StateManager.load`, `update`, `commit`. Demo sửa, ghi, đọc lại để kiểm vòng lưu trữ.

```
python3 code/main.py
```

Script tạo `workdir/agent_state.json` và `workdir/task_board.json`, cập nhật qua hai lượt, in state đã kiểm từng bước.

## Mẫu triển khai thực tế

- **Dùng tệp tạm rồi rename nguyên tử.** Báo lỗi Hive tháng 3/2026 mà bài dẫn nêu `write_text()` và lỗi bị nuốt, làm phiên nạp state hỏng. Dùng `tempfile.mkstemp` cùng thư mục, ghi, `fsync` và `os.replace`.
- **Dùng khóa lũy đẳng khi gọi có tác động.** Nếu agent chết sau gửi mail, chèn DB hoặc tải file mà chưa checkpoint, resume có thể gửi lại. Ghi ID vào `pending_calls.jsonl` trước khi thực thi. Khi chạy lại, dùng kết quả đã lưu nếu có, hoặc đối chiếu trạng thái lần gọi còn pending. LangGraph cũng lưu pending writes để xử lý phục hồi.
- **Để artifact lớn ở chỗ riêng.** Lưu CSV, transcript dài và code sinh ở file/kho object. State chỉ giữ đường dẫn để checkpoint nhỏ.
- **Sổ sự kiện cho audit, snapshot cho resume.** Ghi mỗi mutation vào `state.events.jsonl` và định kỳ chụp `state.json`. Resume đọc snapshot rồi replay sự kiện mới hơn mốc đó. Ý tưởng gần log và checkpoint ở Postgres WAL, khác tầng trừu tượng.
- **Di chuyển schema hoặc từ chối nạp.** Khi bump, thêm `tools/migrate_state.py` chạy lũy đẳng lúc khởi động. Không hiểu version thì báo lỗi.

## Sử dụng

LangGraph checkpointer dùng cùng cách nghĩ ở SQLite, Postgres hay backend khác. Letta áp cho block bộ nhớ theo persona. OpenAI Agents SDK cung cấp store phiên thay được. Trong bài, file local là backend dễ kiểm tra bằng tay.

## Đóng gói để dùng lại

[`outputs/skill-state-schema.md`](/api/resources/ai-engineering/agent-engineering/repo-memory-and-state/outputs/skill-state-schema.md) dựng hai JSON Schema theo dự án, `StateManager` ghi nguyên tử và khung migration cho lần nâng sau.

## Bài tập

1. Thêm `last_human_touch`, từ chối ghi của tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* trong năm giây sau lần người chỉnh.
2. Hỗ trợ `oneOf` cho build task và review task có trường bắt buộc khác.
3. Thêm `schema_version` và migration v1→v2 đổi `blockers` thành `risks`.
4. Thay backend file bằng SQLite, giữ nguyên API `StateManager`.
5. Cho hai agent tranh ghi một file trong 50 ms. Điều gì sai và rename nguyên tử bảo vệ được phần nào?

## Thuật ngữ chính

| Thuật ngữ | Tên thường gọi | Ý nghĩa |
|---|---|---|
| Repo memory | Ghi chú repo | State trong tệp tracked, có schema |
| Schema-first | Xác thực đầu vào | Định nghĩa hợp đồng trước khi cho ghi |
| Atomic write | Ghi nguyên tử | Temp, fsync, rename để tránh file dở |
| Migration | Nâng schema | Chuyển state từ vN tới vN+1 |
| System of record | Nguồn chính | Artifact dùng làm căn cứ cho workbench |

## Đọc thêm

- [JSON Schema specification](https://json-schema.org/specification.html)
- [LangGraph checkpointers](https://langchain-ai.github.io/langgraph/concepts/persistence/)
- [Letta memory blocks](https://docs.letta.com/v1-sdk/memory/memory-blocks)
- Checkpoint dựa vào schema và tính lũy đẳng. [Fast.io, AI Agent State Checkpointing: A Practical Guide](https://fast.io/resources/ai-agent-state-checkpointing/)
- Kiểm soát đồng thời, TTL và event sourcing. [Fast.io, AI Agent Workflow State Persistence: Best Practices 2026](https://fast.io/resources/ai-agent-workflow-state-persistence/)
- Một dự án thực gặp lỗi bỏ qua lần ghi trạng thái không nguyên tử. [Hive Issue #6263 — non-atomic state.json writes silently ignored](https://github.com/aden-hive/hive/issues/6263)
- Khái niệm checkpoint và khôi phục từ hệ điều hành áp dụng vào agent. [eunomia, Checkpoint/Restore Systems: Evolution, Techniques, Applications](https://eunomia.dev/blog/2025/05/11/checkpointrestore-systems-evolution-techniques-and-applications-in-ai-agents/)
- [Indium, 7 State Persistence Strategies for Long-Running AI Agents in 2026](https://www.indium.tech/blog/7-state-persistence-strategies-ai-agents-2026/)
- Trình quản lý checkpoint của nhà cung cấp. [Microsoft Agent Framework, Compaction](https://learn.microsoft.com/en-us/agent-framework/agents/conversations/compaction)
- Khối bộ nhớ và tính toán nền. [bài 08](/topics/ai-engineering/sections/agent-engineering/lessons/memory-blocks-sleep-time-compute)
- Mô hình ba tệp tối thiểu. [bài 32](/topics/ai-engineering/sections/agent-engineering/lessons/minimal-agent-workbench)
- Gói bàn giao đọc cùng schema. [bài 40](/topics/ai-engineering/sections/agent-engineering/lessons/multi-session-handoff)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/instructions-as-executable-constraints) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/initialization-scripts)
