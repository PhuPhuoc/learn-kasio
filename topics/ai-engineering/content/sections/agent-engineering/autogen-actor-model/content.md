---
schema: 1
id: autogen-actor-model
legacyId: phase-14-agent-engineering/14-autogen-actor-model
title: "Mô hình actor cho tác nhân: thông điệp bất đồng bộ và runtime có kiểu"
order: 14
numLabel: "14"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 12, Phase 14.
summary: Actor trao đổi thông điệp bất đồng bộ, xử lý theo sự kiện, cô lập lỗi
  và hỗ trợ đồng thời từ cấu trúc. AutoGen v0.4 (Microsoft Research, tháng
  1/2025) thiết kế lại điều phối theo mẫu này. Bài gốc ghi AutoGen ở chế độ bảo
  trì và Microsoft Agent Framework là sản phẩm tiếp nối.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/14-autogen-actor-model/docs/en.md
---

## Mục tiêu học tập

- Mô tả actor, thông điệp là kênh tương tác và cách giữ lỗi trong phạm vi actor.
- Nêu Core, AgentChat và Extensions của AutoGen v0.4.
- Giải thích lợi ích của tách giao thông điệp và xử lý.
- Viết runtime actor Python bằng thư viện chuẩn và chuyển luồng duyệt code hai tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* sang đó.

## Vấn đề

Với gọi đồng bộ, một tác nhân sinh dữ liệu và bên kia xử lý trong cùng call stack. Lỗi có thể làm đổ cả chuỗi gọi, thêm đồng thời hay phân tán tốn công. AutoGen v0.4 dùng actor, trong đó mỗi tác nhân có inbox riêng và chỉ liên lạc qua thông điệp. Runtime giao và xử lý tách riêng, nên đồng thời và phân tán dùng cùng giao diện.

## Khái niệm

### Actor

Mỗi actor có state riêng không cho bên ngoài ghi trực tiếp, hàng đợi inbox và handler `receive(message) -> effects`. Effects có thể là trả lời, chuyển tiếp, tạo actor, cập nhật state hoặc tự dừng. Actor tương tác bằng thông điệp và giữ bộ nhớ riêng.

### Ba tầng API

1. **Core:** Khung actor tầng thấp có `AgentRuntime`, `Agent`, `Message`, `Topic`, truyền bất đồng bộ theo sự kiện.
2. **AgentChat:** API cao theo tác vụ, kế nhiệm ConversableAgent v0.2. Có `AssistantAgent`, `UserProxyAgent`, `RoundRobinGroupChat`, `SelectorGroupChat`.
3. **Extensions:** Tích hợp OpenAI, Anthropic, Azure, tool và bộ nhớ.

### Lợi ích khi tách giao nhận

Trong v0.2, `agent_a.chat(agent_b)` chặn A đến lúc B trả kết quả. Trong v0.4, `send(agent_b,msg)` đặt tin nhắn vào inbox rồi trả ngay. Runtime giao sau.

- Lỗi handler ở B được runtime giữ tại B, quyết định log, retry hay đưa vào dead-letter.
- Nhiều thông điệp có thể cùng chờ xử lý, mỗi actor làm việc trên inbox của mình.
- Kiểu inbox và transport dùng được khi actor cùng tiến trình hay ở máy khác.

### Cấu trúc đội tác nhân

- **RoundRobinGroupChat:** Tác nhân thay nhau theo thứ tự cố định.
- **SelectorGroupChat:** Bộ chọn dựa hội thoại để định tác nhân kế.
- **Magentic-One:** Đội tham chiếu trên AgentChat cho duyệt web, xử lý tệp và chạy code.

### Khả năng quan sát

OpenTelemetry được tích hợp. Tin nhắn phát span và tool call được gắn thuộc tính `gen_ai.*` theo quy ước ở bài 23.

### Trạng thái dự án theo bài gốc

Mốc đầu 2026 của bài coi v0.7.x ổn định cho nghiên cứu/thử nghiệm. Microsoft chuyển phát triển tích cực sang Microsoft Agent Framework, public preview ngày 01/10/2025 và đặt mục tiêu GA 1.0 cuối quý I/2026. Mẫu actor có thể chuyển sang API kế nhiệm.

```mermaid
flowchart TD
    N0["Actor A"]
    N1["Tin nhắn"]
    N2["Runtime"]
    N3["Inbox B"]
    N4["Handler B"]
    N5["Trả lời"]
    N6["Inbox A"]
    N7["Lỗi cục bộ"]
    N8["Ghi log hoặc DLQ"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N2
    N2 --> N6
    N6 --> N0
    N4 --> N7
    N7 --> N8
```

[Hình PNG · Actor giao tin qua mailbox riêng](/api/media/ai-engineering/sections/agent-engineering/assets/14-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/autogen-actor-model/code/main.py) có `Message` chứa sender, recipient, topic, body, `Actor` trừu tượng có `receive(message,runtime)`, và `Runtime` giao tin qua queue, cô lập lỗi. `ReviewerAgent` review code, `ChecklistAgent` chạy checklist. Hai bên trao đổi đến một phán quyết chung.

```
python3 code/main.py
```

Trace có giao tin, lỗi mô phỏng tại một actor, actor kia vẫn chạy và hai bên hội tụ kết quả.

## Sử dụng

AutoGen v0.4/v0.7 dùng được cho nghiên cứu. Microsoft Agent Framework tiếp nối cho production theo bài. LangGraph swarm có handoff qua tool chung. Tự dựng nếu cần transport riêng như NATS, RabbitMQ hay gRPC.

## Đóng gói để dùng lại

[`outputs/skill-actor-runtime.md`](/api/resources/ai-engineering/agent-engineering/autogen-actor-model/outputs/skill-actor-runtime.md) sinh runtime actor tối thiểu và mẫu đội RoundRobin hoặc Selector theo tác vụ.

## Bài tập

1. Thêm dead-letter queue để giữ thông điệp gây exception cho người xem. DLQ được dùng bao nhiêu lần trong mẫu?
2. Viết `SelectorGroupChat`, một selector actor chọn bên xử lý tiếp theo dựa vào state hội thoại.
3. Thay queue cục bộ bằng server JSON/HTTP để actor chạy ở nhiều tiến trình.
4. Gắn OTel span cho từng tin hoặc dùng stub. Phát `gen_ai.agent.name` và `gen_ai.operation.name` theo bài 23.
5. Đọc kiến trúc AutoGen v0.4 rồi chuyển sang `autogen_core`. Phần giản lược nào của demo có hệ quả khi triển khai?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Actor | Tác nhân | State riêng, inbox, handler |
| Message | Sự kiện | Payload có kiểu để actor tương tác |
| Inbox | Mailbox | Hàng đợi tin đang chờ |
| Runtime | Host | Điều phối tin và cô lập lỗi |
| Topic | Kênh | Tuyến pub-sub có tên |
| Fault isolation | Cô lập lỗi | Một actor hỏng không làm mọi bên dừng |
| RoundRobinGroupChat | Luân phiên cố định | Agent thay nhau theo thứ tự |
| SelectorGroupChat | Chọn qua ngữ cảnh | Selector chọn lượt tiếp |
| Magentic-One | Đội tham chiếu | Nhóm xử lý web, code và tệp |

## Đọc thêm

- Bài công bố thiết kế lại. [AutoGen v0.4, Microsoft Research](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/)
- Kiến trúc dạng đồ thị. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- Span AutoGen phát mặc định. [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/langgraph-stateful-graphs) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/crewai-role-based-crews)
