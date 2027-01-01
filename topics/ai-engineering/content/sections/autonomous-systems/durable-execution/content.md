---
schema: 1
id: durable-execution
legacyId: phase-15-autonomous-systems/12-durable-execution
title: Tác nhân chạy nền dài hạn — Thực thi bền vững
order: 12
numLabel: "12"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, minimal durable-execution state machine)
prereq: Phase 15 · 10 (Chế độ quyền), Phase 15 · 01 (Tác nhân chạy dài).
summary: Trong production, cuộc gọi LLM có thể là activity với checkpoint, thử
  lại và phát lại. Bài gốc ghi tích hợp Temporal với OpenAI Agents SDK đạt GA
  vào tháng 3/2026. Claude Code Routines chạy theo lịch mà không cần tiến trình
  cục bộ chạy thường trực. Phiên có thể dừng chờ con người, sống qua lần triển
  khai và tiếp tục từ checkpoint mới nhất theo `thread_id`. Mẫu điều phối
  workflow đã có từ lâu. Điểm mới là lời gọi LLM phi tất định, cần dùng kết quả
  đã ghi để phát lại workflow tất định khi phục hồi.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/12-durable-execution/docs/en.md
---

## Vấn đề

Tác nhân chạy bốn giờ, gọi ba công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, hỏi người dùng hai lần và gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* 40 lần. Máy chủ khởi động lại giữa chừng.

- Vòng `while True` giữ trạng thái trong RAM mất tiến độ và dễ chạy lại từ đầu, gồm công cụ có tác dụng phụ, câu hỏi đã trả lời và lời gọi LLM đã tính phí.
- Thực thi bền vững phục hồi từ checkpoint. Activity đã có kết quả được phát lại từ log, nhờ đó không lặp tác dụng, lần duyệt và chi phí đã ghi.

Temporal, Cadence và Uber Cherami đã dùng dạng điều phối này nhiều năm. Lời gọi LLM phù hợp dạng activity vì kết quả không tất định, tốn kém và có thể dẫn đến tác dụng phụ.

Bài gốc dẫn quan sát METR về suy giảm độ tin cậy sau khoảng 35 phút ở thiết lập được xét, với lỗi tăng nhanh theo độ dài. Lưu bền cho phép chạy lâu hơn. Thiết kế an toàn còn cần các điều kiện dừng và nghiệm thu.

## Khái niệm

### Activity, workflow và replay

- **Workflow.** Mã điều phối tất định định nghĩa thứ tự, nhánh và điểm chờ. Có thể phát lại từ log mà giữ quyết định tương ứng.
- **Activity.** Đơn vị có thể lỗi và phi tất định, như gọi LLM, dùng công cụ, ghi tệp hoặc gửi HTTP. Ghi đầu vào và đầu ra khi xong.
- **Event log.** Kho lưu bền ghi bắt đầu, hoàn tất, lỗi, thử lại và quyết định workflow.
- **Replay.** Chạy lại mã điều phối từ đầu. Activity đã hoàn thành trả kết quả đã ghi. Phần chưa hoàn thành mới chạy thật.

Bài ví cách này với React render theo virtual DOM hoặc Git dựng lại cây làm việc từ commit. Tính tất định của điều phối giúp phục hồi có chi phí thấp.

### Vì sao lời gọi LLM phù hợp

Kết quả có thể đổi khi temperature lớn hơn 0 và ngay cả ở 0 nếu phiên bản mô hình đổi. Lời gọi có chi phí và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, có thể lỗi giới hạn tần suất hay timeout và phát sinh tác dụng phụ qua công cụ.

Bọc thành activity hỗ trợ thử lại với backoff lũy thừa, checkpoint qua lần khởi động lại và trace có thể phát lại để debug. Với thao tác có tác dụng phụ, cần khóa lũy đẳng hoặc đối soát để xử lý ca đã tác động bên ngoài mà chưa ghi hoàn tất.

### Checkpoint theo `thread_id`

LangGraph, Microsoft Agent Framework, Cloudflare Durable Objects và Claude Code Routines có cách nhận diện phiên bằng `thread_id` hoặc khóa tương đương. Mỗi lần chuyển trạng thái ghi ra backend, và tiếp tục đọc checkpoint mới nhất.

- **PostgreSQL.** Lưu bền và truy vấn được qua lần triển khai. Lựa chọn production được bài gợi ý cho LangGraph.
- **SQLite.** Hợp phát triển cục bộ, cần lưu tệp bền nếu chuyển máy chủ.
- **Redis.** Nhanh. Cần cấu hình AOF hoặc snapshot để lưu bền.
- **Cloudflare Durable Objects.** Phân phối do nền tảng quản lý, theo một khóa duy nhất và lưu trạng thái qua hàng giờ tới nhiều tuần.

### Chờ người dùng là trạng thái chính thức

Mẫu đề xuất rồi thực thi ở bài 15 cần trạng thái chờ con người lưu bền. Workflow tạm dừng trong khi hàng đợi ngoài giữ yêu cầu. Khi có duyệt, phiên trở lại đúng điểm chờ, kể cả yêu cầu qua đêm.

### Suy giảm độ tin cậy sau khoảng 35 phút

Bài gốc mô tả số đo METR ở nhóm đã thử là độ tin cậy giảm sau khoảng 35 phút liên tục, và gấp đôi thời lượng làm tỷ lệ thất bại tăng xấp xỉ bốn lần trong mô tả đó. Đây là quan sát phụ thuộc thiết lập. Lưu bền giải quyết mất tiến độ. Dùng checkpoint có HITL mới lúc quay lại và công tắc theo ngân sách (bài 13) để chặn vượt tổng tính toán dù thời gian thực thay đổi.

### Khi chi phí lưu bền vượt lợi ích

- Lượt vài phút và không chờ đầu vào con người.
- Truy xuất thông tin chỉ đọc.
- Tác vụ cần làm đầu cuối trong một cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)*, như một số bài suy luận hoặc sinh một lượt.

```mermaid
flowchart TD
    N0["Lượt đầu"]
    N1["fetch_docs đã ghi kết quả"]
    N2["call_llm đã ghi kết quả"]
    N3["Worker gặp lỗi"]
    N4["Log sự kiện bền"]
    N5["Workflow chạy lại"]
    N6["fetch_docs và call_llm phát lại"]
    N7["write_report chạy thật"]
    N8["Hoàn tất"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N2 --> N4
    N3 --> N5
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N7 --> N8
```

[Hình PNG · Replay tái dùng kết quả đã ghi](/api/media/ai-engineering/sections/autonomous-systems/assets/12-durable-execution.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/durable-execution/code/main.py) triển khai engine nhỏ bằng thư viện chuẩn Python, gồm decorator `@activity` ghi đầu vào và đầu ra vào log JSON, hàm workflow sắp activity và `run_or_replay(workflow, event_log)` trả dữ liệu đã ghi khi có.

Driver mô phỏng ba activity, làm phiên gặp lỗi giữa chừng rồi so thử lại ngây thơ chạy lại mọi bước với replay chỉ chạy phần thiếu.

## Áp dụng vào dự án

[`outputs/skill-durable-execution-review.md`](/api/resources/ai-engineering/autonomous-systems/durable-execution/outputs/skill-durable-execution-review.md) review activity, tính tất định, backend checkpoint, trạng thái chờ con người và chính sách duyệt lúc tiếp tục.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/durable-execution/code/main.py) và so số activity chạy thật ở thử lại với replay. Đổi vị trí lỗi và quan sát số lượt.
2. Thêm `thread_id` vào engine. Mô phỏng hai phiên đồng thời dùng chung engine và xác nhận log không đụng nhau.
3. Đưa thời gian thực vào quyết định workflow trong demo. Chứng minh phân kỳ khi replay. Giải thích cách engine thật ghi tác dụng phụ hoặc dùng API như `Workflow.now()`.
4. Đọc bài “The Runtime Behind Production Deep Agents”. Liệt kê trạng thái runtime lưu và kiểu lỗi tương ứng.
5. Thiết kế checkpoint cho tác vụ lập trình tự chủ sáu giờ. Chọn điểm lưu *(chú thích: bản lưu trạng thái để chạy tiếp (checkpoint))*, quy trình tiếp tục sau sự cố và phần phải có HITL mới.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Workflow | Kịch bản tác nhân | Điều phối tất định, phát lại từ event log |
| Activity | Một bước | Đơn vị phi tất định như gọi LLM hoặc công cụ, có log trước và sau |
| Event log | Kho sự kiện | Bản ghi bền cho mỗi chuyển trạng thái |
| Replay | Phát lại để tiếp tục | Workflow chạy lại và lấy kết quả đã ghi của activity hoàn tất |
| Checkpoint | Điểm lưu | Trạng thái bền theo `thread_id`, đọc mục mới nhất khi tiếp tục |
| thread_id | Khóa phiên | Định danh giới hạn trạng thái bền theo phiên |
| 35-minute degradation | Suy giảm độ tin cậy | Mô tả lỗi tăng nhanh theo độ dài trong thiết lập bài dẫn |
| Non-determinism | Phi tất định | Đồng hồ, số ngẫu nhiên hoặc đầu ra LLM cần ghi để replay nhất quán |

## Đọc thêm

- Ngân sách, số lượt và cách tiếp tục. [Anthropic — Claude Code Agent SDK: agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)
- Cấu trúc RequestInfoEvent. [Microsoft — Agent Framework: human-in-the-loop and checkpointing](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop)
- Các yêu cầu runtime cụ thể. [LangChain — The Runtime Behind Production Deep Agents](https://www.langchain.com/conceptual-guides/runtime-behind-production-deep-agents)
- Mẫu activity cho lời gọi LLM theo bài. [OpenAI Agents SDK + Temporal integration (Trigger.dev announcement)](https://trigger.dev)
- Dẫn chiếu về suy giảm độ tin cậy. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/browser-agents) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/cost-governors)
