---
schema: 1
id: runtime-feedback-loops
legacyId: phase-14-agent-engineering/37-runtime-feedback-loops
title: Vòng phản hồi từ runtime
order: 37
numLabel: "37"
durationMin: 50
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 32 (Workbench tối thiểu), Phase 14 · 35 (Script khởi tạo).
summary: Agent cần thấy kết quả thực của lệnh. Trình chạy thu stdout, stderr, mã
  thoát và thời gian vào một bản ghi có cấu trúc. Ở lượt kế tiếp, agent có dữ
  liệu thực để quyết định.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/37-runtime-feedback-loops/docs/en.md
---

## Mục tiêu học tập

- Phân biệt phản hồi runtime và telemetry quan sát.
- Viết trình chạy bọc lệnh shell và lưu bản ghi có cấu trúc.
- Cắt đầu ra lớn theo quy tắc tất định để giữ ngân sách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.
- Chặn vòng lặp khi thiếu phản hồi.

## Vấn đề

Agent nói sẽ chạy test rồi báo rằng mọi test đều qua. Lệnh có thể chưa chạy, agent có thể chưa đọc kết quả, hoặc dòng lỗi đã bị cắt. Một câu khẳng định trong chat không giải quyết được trạng thái nào đã xảy ra.

Đưa mọi lệnh qua trình chạy phản hồi. Mỗi bản ghi có lệnh, stdout và stderr, mã thoát, thời gian thực và ghi chú một dòng. Agent đọc ở lượt kế tiếp. Cổng xác minh đọc các bản ghi khi kết thúc tác vụ.

## Khái niệm

```mermaid
flowchart TD
    N0["Vòng tác nhân"]
    N1["run_with_feedback.py"]
    N2["Tiến trình con"]
    N3["Thu đầu ra, mã thoát và thời gian"]
    N4["feedback_record.jsonl"]
    N5["Cổng xác minh"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N0
    N4 --> N5
```

[Hình PNG · Lệnh thực thi sinh bằng chứng cho vòng lặp và cổng](/api/media/ai-engineering/sections/agent-engineering/assets/37-00.png)

### Nội dung bản ghi phản hồi

| Trường | Tác dụng |
|---|---|
| `command` | Argv chính xác, tránh bất ngờ do shell mở rộng |
| `stdout_tail` | N dòng cuối của stdout, cắt tất định |
| `stderr_tail` | N dòng cuối của stderr, lưu riêng |
| `exit_code` | Tín hiệu thành công rõ ràng |
| `duration_ms` | Chỉ ra phép kiểm chậm hoặc tiến trình chạy quá lâu |
| `started_at` | Dấu thời gian dùng để phát lại |
| `agent_note` | Một dòng kỳ vọng agent ghi trước khi đọc kết quả |

### Cắt đầu ra theo quy tắc tất định

Log 50 MB có thể làm vòng lặp quá tải. Giữ đầu và đuôi, đánh dấu `...truncated N lines...`. Một đầu ra tạo cùng một bản ghi mỗi lần. Giữ phần đuôi vì lỗi cuối và tóm tắt cuối thường nằm ở đó.

### Phản hồi và telemetry

Telemetry theo quy ước OTel GenAI (bài 23) để người vận hành xem nhiều lượt chạy theo thời gian. Phản hồi phục vụ lượt tiếp theo của phiên hiện tại. Dù có chung một số trường, hai loại được lưu riêng với thời hạn lưu khác nhau.

### Dừng khi thiếu phản hồi

Nếu trình chạy lỗi trước khi thu mã thoát, bản ghi chứa `exit_code: null` và `error: <reason>`. Vòng lặp dừng bước tiến và không được nhận là thành công với mã `null`.

```mermaid
flowchart TD
    N0["Lệnh và run ID"]
    N1["Kết quả thực thi"]
    N2["Che bí mật"]
    N3["Bản ghi"]
    N4["Có lỗi"]
    N5["Hành động sửa"]
    N6["Lệnh thử lại"]
    N7["Tham chiếu lần gốc"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N7 --> N3
```

[Hình PNG · Từ lần chạy lỗi đến lần thử lại có đối chiếu](/api/media/ai-engineering/sections/agent-engineering/assets/37-01.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/runtime-feedback-loops/code/main.py) cài `run_with_feedback(command, agent_note)` bọc `subprocess.run`, thu stdout, stderr, mã thoát và thời gian, cắt tất định rồi nối bản ghi vào `feedback_record.jsonl`. Loader đọc dần JSONL thành danh sách Python. Demo chạy ba lệnh tương ứng thành công, thất bại và chạy chậm, rồi in bản ghi cuối cho từng lệnh.

```
python3 code/main.py
```

File `feedback_record.jsonl` có thêm ba bản ghi. Xem cuối tệp giữa các lần chạy để thấy bản ghi tích lũy.

## Mẫu triển khai thực tế

**Che dữ liệu trước khi ghi.** Stdout và stderr có thể chứa bí mật. Bỏ các dòng khớp `^Bearer `, `password=`, `api[_-]?key=`, `AKIA[0-9A-Z]{16}` (AWS), `xox[baprs]-` (Slack) trước khi nối JSONL. Rà mẫu che hằng quý theo định dạng bí mật quan sát trong runtime thực tế.

**Xoay vòng tệp log.** Đặt giới hạn 1 MB mỗi tệp `feedback_record.jsonl`. Khi vượt, xoay sang `.1`, `.2` và xóa `.5`. Vòng agent chỉ đọc tệp hiện tại để chi phí có giới hạn. Kho artifact CI giữ bộ tệp đã xoay để review.

**Liên kết lần thử lại.** Mỗi bản ghi có `command_id`. Lần thử lại mang `parent_command_id` trỏ tới lần trước. Danh sách thất bại của reviewer (bài 40) và báo cáo audit của cổng theo chuỗi này. Nhờ đó, lần thành công cuối vẫn đi cùng lịch sử thất bại.

## Áp dụng

- **Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* Bash của Claude Code.** Công cụ đã thu stdout, stderr, mã thoát và thời gian. Trình chạy trong bài áp dụng ý tưởng đó độc lập với framework.
- **Node LangGraph.** Bọc mọi node chạy shell để bản ghi tồn tại ngoài trạng thái đồ thị.
- **Log CI.** Đưa JSONL vào kho artifact để reviewer xem lại từng lệnh mà không phải chạy lại phiên.

Trình chạy sở hữu cấu trúc bản ghi, nên có thể giữ qua các lần đổi framework.

## Đưa vào dự án

[`outputs/skill-feedback-runner.md`](/api/resources/ai-engineering/agent-engineering/runtime-feedback-loops/outputs/skill-feedback-runner.md) tạo `run_with_feedback.py` với ngân sách cắt của dự án, bộ ghi JSONL kết nối workbench và loader để agent đọc mỗi lượt.

## Bài tập

1. Thêm `cwd` để phân biệt cùng lệnh chạy tại các thư mục khác nhau.
2. Thêm bước `redaction` bỏ dòng khớp `^Bearer ` hoặc `password=`. Kiểm thử trên bản ghi fixture.
3. Giới hạn `feedback_record.jsonl` ở 1 MB bằng cách xoay sang `.1`, `.2`. Giải thích chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* xoay.
4. Thêm `parent_command_id` để hiện chuỗi thử lại và biết lệnh nào tạo đầu vào cho lệnh tiếp theo.
5. Đưa JSONL vào TUI nhỏ làm nổi bật mã thoát khác 0 gần nhất. Liệt kê tám đặc điểm giao diện cần có để review.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Feedback record | Log chạy lệnh | Mục JSONL có lệnh, đầu ra, mã thoát và thời gian |
| Tail truncation | Cắt log | Giữ đầu và đuôi theo quy tắc tất định để vừa ngân sách token |
| Refuse-on-null | Chặn khi thiếu dữ liệu | Vòng lặp dừng khi `exit_code` là `null` |
| Agent note | Ghi chú kỳ vọng | Dự đoán một dòng trước khi agent đọc kết quả |
| Telemetry split | Hai tệp log | Phản hồi cho lượt sau và telemetry cho người vận hành |

## Đọc thêm

- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Mẫu che dữ liệu dùng làm test hồi quy. [Guardrails AI x MLflow — deterministic safety, PII, quality validators](https://guardrailsai.com/blog/guardrails-mlflow)
- Thu dữ liệu trước và sau lệnh công cụ. [Aport.io, Best AI Agent Guardrails 2026: Pre-Action Authorization Compared](https://aport.io/blog/best-ai-agent-guardrails-2026-pre-action-authorization-compared/)
- Các bề mặt quan sát. [Andrii Furmanets, AI Agents in 2026: Practical Architecture for Tools, Memory, Evals, Guardrails](https://andriifurmanets.com/blogs/ai-agents-2026-practical-architecture-tools-memory-evals-guardrails)
- Quy ước OTel GenAI cho telemetry. [bài 23](/topics/ai-engineering/sections/agent-engineering/lessons/otel-genai-conventions)
- Nền tảng quan sát Langfuse, Phoenix và Opik. [bài 24](/topics/ai-engineering/sections/agent-engineering/lessons/agent-observability-platforms)
- Quy tắc yêu cầu bằng chứng trước khi báo hoàn tất. [bài 33](/topics/ai-engineering/sections/agent-engineering/lessons/instructions-as-executable-constraints)
- Cổng xác minh đọc JSONL. [bài 38](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/scope-contracts) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates)
