---
schema: 1
id: production-scaling-queues-checkpoints
legacyId: phase-16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints
title: Mở rộng production — Hàng đợi, checkpoint và thực thi bền vững
order: 22
numLabel: "22"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn, `asyncio`, `sqlite3`)
prereq: Phase 16 · 09 (Swarm), Phase 16 · 13 (Bộ nhớ chung).
summary: Hàng đợi, checkpoint, lease, tác dụng phụ lũy đẳng và replay cho phép
  worker khác tiếp tục phiên sau sự cố. LangGraph minh họa checkpoint theo
  `thread_id` sau super-step. Tác nhân có thể ngủ trong lúc chờ người dùng.
  MegaAgent dùng hàng đợi producer–consumer theo tác nhân với ba trạng thái và
  hai lớp điều phối. Với I/O kiểu streaming, async cho phép nhường xử lý trong
  lúc chờ token. Ashpreet Bedi đề xuất bắt đầu với FastAPI và Postgres, thêm hạ
  tầng khi tải thực chứng minh cần. Bài dựng checkpoint, hàng đợi per-agent và
  so async với thread trên mô phỏng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/22-production-scaling-queues-checkpoints/docs/en.md
---

## Vấn đề

Prototype ba tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* trên laptop có thể làm việc trong RAM. Production có lượt dài nhiều giờ hoặc phải chờ người, worker lỗi, tải đỉnh gấp 10 lần trung bình và thu phí không được tính hai lần.

Các hướng trong bài gồm workflow engine có checkpoint như Temporal hoặc LangGraph, hàng đợi ghép kho trạng thái như Postgres với SQS/RabbitMQ, actor với hàng producer–consumer theo MegaAgent, và FastAPI cùng Postgres tự thiết kế.

## Khái niệm

### Mẫu thực thi bền vững

Engine lưu trạng thái sau bước hoặc super-step. Khi worker gặp sự cố:

1. Worker gặp lỗi giữa bước và lease hết hạn.
2. Worker khác nhận lại cùng `thread_id` và đọc checkpoint gần nhất.
3. Worker chạy lại phần đang dang dở. Khóa idempotency ngăn lặp hiệu ứng phụ.

Ba điều kiện:

- **Tuần tự hóa trạng thái.** Dữ liệu tác nhân phải lưu được. Không lưu closure chứa kết nối DB đang mở như trạng thái chạy.
- **Tiếp tục tất định.** Cùng đầu vào và trạng thái dẫn tới cùng quyết định điều phối. Lời gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* phi tất định dùng kết quả activity đã ghi khi replay.
- **Tác dụng phụ lũy đẳng.** Lời gọi API, thanh toán và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* có tác động phải áp khóa khử trùng hoặc hợp đồng lũy đẳng ở đích.

LangGraph checkpoint theo super-step, Temporal ghi lịch sử activity, Restate dùng journal sự kiện. Cả ba duy trì khả năng tiếp tục bằng trạng thái bền.

### Runtime có checkpoint theo bước

Trong ví dụ LangGraph, mỗi phiên có `thread_id`, trạng thái dạng dict có kiểu và checkpoint có thể lưu tới Postgres. Khi tiếp tục, runtime nạp checkpoint còn hiệu lực. `interrupt()` cho lưu phiên chờ người dùng và nhả worker. Worker khác có thể nhận khi đầu vào tới nếu lớp thực thi quản lý lease và tương thích phiên bản đúng cách.

### Hàng đợi theo tác nhân của MegaAgent

Công trình arXiv:2408.09955 mô tả thực nghiệm mở rộng tác nhân với cấu trúc sau.

| Thành phần | Nội dung |
| --- | --- |
| Trạng thái tác nhân | `Idle`, `Processing` hoặc `Response` |
| `in_queue` | Tin nhắn gửi đến tác nhân |
| `out_queue` | Phản hồi và hiệu ứng phụ |
| Điều phối trong nhóm | Hội thoại giữa các tác nhân cùng nhóm |
| Điều phối giữa nhóm | Kênh quản trị để định tuyến cấp cao |

Một lớp cho trao đổi trong nhóm, một lớp admin định tuyến giữa nhóm. Giữ trao đổi xuyên nhóm thưa giúp hạn chế số kết nối và chi phí phối hợp.

### Async và thread theo việc

Lời gọi LLM dành nhiều thời gian chờ I/O. Bài dùng số minh họa thread nhàn rỗi 99% và stack 1 MB, tương ứng 10 GB cho 10.000 thread nếu dùng đúng giả định đó. `asyncio` Python, goroutine Go và Tokio Rust cho công việc nhường xử lý trong lúc chờ. Tiết kiệm thực tế tùy bộ nhớ, runtime và workload.

Tách hậu xử lý tốn CPU, như tokenizer *(chú thích: công cụ chia văn bản thành token)* và embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, ra đường I/O. Chọn thread, tiến trình hoặc worker phù hợp tải thực.

### Quan điểm bắt đầu đơn giản của Bedi

“Scaling Agentic Software” đề xuất FastAPI và Postgres. Mỗi lượt là một hàng, cập nhật qua khóa lạc quan. Công việc nền có thể qua thông báo PostgreSQL `pg_notify` hoặc Celery. Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* thử lại có thể ở tầng ứng dụng.

Bài dùng mốc khoảng 100 lượt đồng thời cho tác vụ vừa quản lý được. Cần đo để biết khi nào chi phí của công cụ bền vững phức tạp được bù bằng nhu cầu chờ lâu, phục hồi và đồng bộ.

### Hiệu lực đúng một lần

Với phiên tính tiền, hệ phát tin ít nhất một lần và có consumer lũy đẳng để đạt hiệu lực đúng một lần.

- **Khóa khử trùng.** Gắn từng tác dụng phụ với khóa của phiên và hành động.
- **Outbox.** Ghi ý định vào bảng cùng thay đổi trạng thái khi phù hợp, rồi có worker đọc và thực thi. Cả đường ghi và xử lý cần an toàn khi thử lại.
- **Giao dịch bù.** Đối soát khi tác dụng đã xảy ra mà log thất bại. Nếu trạng thái cần hoàn tác, dùng một thao tác được xác minh để bù.

Đây là mẫu hệ phân tán cổ điển. Đặc điểm LLM là lời gọi ngoài có thể chậm, tốn tiền và không tất định.

### Rainbow deployment

Hệ Research của Anthropic chạy chồng phiên bản. Chuyển dần một phần phiên mới sang bản mới, vẫn giữ bản cũ cho phiên đang chạy rồi nghỉ khi chúng kết thúc. Kiểm tương thích checkpoint khi một phiên có thể được phục hồi bởi runtime khác.

### Checklist production

- Trạng thái bền qua checkpoint, snapshot hoặc outbox và log replay.
- Tác dụng phụ lũy đẳng.
- Async cho I/O.
- Phát ít nhất một lần cùng khử trùng.
- Canary hoặc rainbow cho phiên dài có trạng thái.
- Trace từng tác nhân, audit super-step và số lần thử lại.

![Checkpoint, khôi phục và thực thi idempotent](assets/22-production-scaling-queues-checkpoints.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/production-scaling-queues-checkpoints/code/main.py) dùng SQLite cho `CheckpointStore` theo thread ID, mô phỏng một worker lỗi giữa lượt và worker khác nạp lại checkpoint. `AgentQueue` minh họa Idle, Processing và Response. `demo_async_vs_threads()` so lời gọi LLM mô phỏng theo async và thread.

```
python3 code/main.py
```

Demo chứng minh phục hồi sau lỗi tiêm. So thời gian in ra theo máy của bạn. Ước tính bộ nhớ trong demo giả định stack và đơn vị tương tranh; không đo bộ nhớ đỉnh production.

## Áp dụng

[`outputs/skill-scaling-advisor.md`](/api/resources/ai-engineering/multi-agent-and-swarms/production-scaling-queues-checkpoints/outputs/skill-scaling-advisor.md) đánh giá quy mô tải, lưu giữ state và tần suất deploy trước khi chọn FastAPI/Postgres, LangGraph, Temporal hoặc bản riêng.

## Đưa vào dự án

- Bắt đầu đơn giản và đo độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, thời gian từng bước, số retry và nhóm lỗi.
- Dùng outbox cho tác dụng phụ có hậu quả, nhất là thanh toán và API ngoài.
- Giữ phiên còn chạy qua triển khai khi có thể.
- Chọn LangGraph, Temporal hay Restate khi có nhu cầu cụ thể như chờ người hàng giờ, nhiều vùng hoặc chính sách retry và bù phức tạp.
- Dùng async cho I/O và worker phù hợp cho hậu xử lý CPU.

## Bài tập

1. Chạy demo, kiểm checkpoint phục hồi và đo chênh async với thread.
2. Thêm bảng outbox. Mỗi lượt gọi công cụ ghi ý định vào outbox trước, rồi một goroutine hoặc task riêng thực thi. Gửi cùng lời gọi hai lần để kiểm tra tính idempotent.
3. Mô phỏng rainbow deployment với hai phiên bản runtime chạy đồng thời. Chia đều `thread_id` mới cho hai phiên bản và kiểm tra luồng đang chạy trên bản cũ có hoàn thành bình thường không.
4. Đọc tài liệu runtime LangGraph. Xác định phần nào lâu nhất nếu tự dựng FastAPI và Postgres. Nêu phần cần đưa vào ngay và phần có thể hoãn.
5. Đọc mục 3 MegaAgent (arXiv:2408.09955). Phác cách triển khai hai tầng điều phối thành hai họ hàng đợi, một cho hội thoại nội nhóm và một cho trao đổi quản trị liên nhóm.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Durable execution | Thực thi bền vững | Lưu trạng thái qua lỗi và tiếp tục theo log |
| Super-step | Nhịp thực thi đồ thị | Đơn vị giữa các checkpoint |
| thread_id | Khóa phiên | Khóa liên kết checkpoint và việc tiếp tục |
| Idempotency | Lũy đẳng | Thử lại không nhân đôi tác dụng |
| Outbox pattern | Ghi ý định trước khi thực hiện | Bảng chờ để executor xử lý và đánh dấu |
| At-least-once | Phát ít nhất một lần | Có khả năng trùng, cần consumer khử trùng |
| Rainbow deploy | Triển khai chồng phiên bản | Runtime cũ và mới chạy đồng thời cho phiên dài |
| Async fiber | Tương tranh nhường lượt | Nhường xử lý lúc chờ I/O với overhead nhỏ |
| Checkpoint | Ảnh trạng thái | Trạng thái tuần tự hóa tại mốc có thể tiếp tục |

## Đọc thêm

- Thiết kế runtime LangGraph. [LangChain — The runtime behind production deep agents](https://www.langchain.com/conceptual-guides/runtime-behind-production-deep-agents)
- Hàng đợi producer–consumer riêng và điều phối hai tầng cho hàng nghìn tác nhân đồng thời. [MegaAgent](https://arxiv.org/abs/2408.09955)
- Framework phân tán lấy hàng đợi làm nền phối hợp. [Matrix](https://arxiv.org/abs/2511.21686)
- Bộ máy workflow tham chiếu cho thực thi bền vững. [Temporal docs](https://docs.temporal.io/)
- Bài học sản xuất về triển khai song song nhiều phiên bản. [Anthropic — Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/agent-economies) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/failure-modes-mast-groupthink)
