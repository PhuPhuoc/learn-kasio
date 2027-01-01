---
schema: 1
id: handoffs-and-routines
legacyId: phase-16-multi-agent-and-swarms/11-handoffs-and-routines
title: Routine và handoff — Điều phối phi trạng thái
order: 11
numLabel: "11"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 04 (Bốn thành phần).
summary: Swarm của OpenAI (tháng 10/2024) dùng routine là chỉ dẫn kèm công cụ,
  còn handoff là công cụ trả tác nhân khác. Tác nhân đang hoạt động gọi công cụ
  handoff để chọn người xử lý tiếp. OpenAI Agents SDK (tháng 3/2025) kế thừa mẫu
  cho production. Swarm dễ học vì cách biểu diễn nhỏ và bên gọi tự lo lưu trạng
  thái giữa lượt chạy.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/11-handoffs-and-routines/docs/en.md
---

## Vấn đề

LangGraph có node và cạnh, CrewAI có crew và task, AutoGen có nhóm chat và manager. Mỗi DSL giải một lớp điều phối.

Swarm tận dụng năng lực gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đã có ở mô hình. Handoff là lời gọi công cụ. Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* giữ hội thoại hiện tại chọn người tiếp. Quy tắc chuyển có thể nằm ở system prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.

## Khái niệm

### Hai thành phần

**Routine.** System prompt quy định vai trò và công cụ, ví dụ tác nhân phân loại cần chuyển yêu cầu hoàn tiền cho chuyên gia refund.

**Handoff.** Công cụ trả đối tượng Agent. Runtime Swarm nhận ra kiểu trả về và đổi tác nhân đang hoạt động cho lượt sau.

```
def transfer_to_refunds():
    return refund_agent  # Swarm sees Agent return → switch active agent

triage_agent = Agent(
    name="triage",
    instructions="Route the user to the right specialist.",
    functions=[transfer_to_refunds, transfer_to_sales, transfer_to_support],
)
```

Prompt của triage hướng mô hình gọi handoff đúng theo tin nhắn.

### Vì sao mẫu dễ áp dụng

Hai khái niệm nhỏ và dùng cơ chế gọi công cụ sẵn có. Luồng không cần mô tả bằng DSL riêng khi số đường bàn giao ít và có thể ghi rõ trong routine.

### Đánh đổi của thực thi phi trạng thái

Swarm giữ lịch sử trong một lần chạy và giao lưu bền giữa các lần cho bên gọi. Production SDK thêm phiên, guardrail và trace quanh cơ chế handoff vào tháng 3/2025.

### Khi Swarm và handoff phù hợp

- Triage chuyển người dùng đến đúng chuyên gia.
- Bàn giao theo kỹ năng, ví dụ gặp tác vụ code gọi coder, cần tra cứu gọi researcher.
- Hội thoại ngắn có biên rõ như hỗ trợ khách hàng, FAQ sang ticket hoặc workflow đơn.

### Khi Swarm gặp khó

- **Phiên dài cần bộ nhớ chung.** Tác nhân mới nhận prompt của mình cùng lịch sử được chuyển. Bên gọi chịu trách nhiệm lưu và giới hạn dữ liệu.
- **Chạy song song.** Một handoff chuyển tác nhân đang hoạt động. Muốn chạy đồng thời cần điều phối nhiều lượt ở bên gọi.
- **Audit và replay.** Khó phát lại chính xác vì định tuyến qua LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và trạng thái chạy không được tự lưu.

### OpenAI Agents SDK (tháng 3/2025)

- **Session.** Giữ thread qua lần chạy.
- **Guardrail.** Hook kiểm đầu vào và đầu ra.
- **Tracing.** Ghi tool call và handoff.
- **Handoff filter.** Chọn ngữ cảnh được chuyển.

Cơ chế bàn giao vẫn là nền, SDK thêm chức năng vận hành bên cạnh.

### So Swarm với GroupChat

GroupChat dùng bộ chọn ngoài tác nhân hiện tại để chọn lượt từ nhóm. Swarm để tác nhân đang hoạt động gọi công cụ chỉ định người kế. Quyết định nằm trong tool call ở Swarm và trong `GroupChatManager` ở ví dụ GroupChat.

![Chuyển giao từ tác nhân phân luồng](assets/11-handoffs-and-routines.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/handoffs-and-routines/code/main.py) dựng dataclass Agent, công cụ trả Agent và vòng nhận sự kiện đổi tác nhân. Demo triage chuyển tới chuyên gia refund, sales hoặc support. Mỗi bên có công cụ riêng và trace cho biết lần chuyển.

```
python3 code/main.py
```

## Áp dụng

[`outputs/skill-handoff-designer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/handoffs-and-routines/outputs/skill-handoff-designer.md) thiết kế danh sách tác nhân, các bàn giao được phép và phần ngữ cảnh đi cùng.

## Đưa vào dự án

- Ghi trace gồm tác nhân nguồn, đích và bản chụp ngữ cảnh phù hợp.
- Chọn toàn lịch sử, N tin gần nhất hoặc tóm tắt.
- Xác thực việc chuyển sang chuyên gia có quyền công cụ khác để chặn đường ngoài yêu cầu.
- Phát hiện hai tác nhân chuyển qua lại bằng cửa sổ K lượt.
- Có tác nhân dự phòng an toàn khi không tìm được đích.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/handoffs-and-routines/code/main.py) và định tuyến yêu cầu hoàn tiền. Kiểm lượt thứ hai thuộc refund.
2. Thêm luật thoát khi hai tác nhân chuyển cho nhau ba lần liên tiếp. Thiết kế đích dự phòng.
3. Đọc tài liệu OpenAI Agents SDK về handoff filter. Thêm bước tóm tắt lúc bàn giao, trong đó tác nhân bàn giao nén ngữ cảnh thành danh sách gạch đầu dòng trước khi tác nhân tiếp nhận nắm quyền.
4. So handoff Swarm với selector GroupChatManager. Chỉ ra cách mỗi bên có thể chịu ảnh hưởng của prompt injection và ranh giới nên kiểm.
5. Đọc [cookbook Swarm](https://developers.openai.com/cookbook/examples/orchestrating_agents). Nêu một lựa chọn thiết kế tường minh của Swarm được OpenAI Agents SDK giữ lại hoặc thay đổi.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Routine | Prompt tác nhân | System prompt và công cụ, xác định vai trò và đường chuyển |
| Handoff | Bàn giao | Công cụ chuyển lượt xử lý sang tác nhân khác |
| Stateless | Phi trạng thái | Swarm giao lưu bộ nhớ giữa các lần chạy cho bên gọi |
| Active agent | Tác nhân đang hoạt động | Bên giữ quyền xử lý hội thoại hiện tại |
| Context transfer | Chuyển ngữ cảnh | Chính sách chọn dữ liệu agent nhận khi bàn giao |
| Handoff loop | Vòng bàn giao | Hai bên chuyển qua lại quá mức |
| OpenAI Agents SDK | SDK dùng production | Thêm phiên, guardrail và trace quanh handoff |
| Handoff filter | Bộ lọc bàn giao | Kiểm và biến đổi ngữ cảnh trước khi chuyển |

## Đọc thêm

- Diễn giải mẫu routine và bàn giao. [OpenAI cookbook — Orchestrating Agents: Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents)
- Triển khai gốc để học khái niệm. [OpenAI Swarm repo](https://github.com/openai/swarm)
- Bản kế nhiệm dùng trong sản xuất với phiên và truy vết. [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/)
- Cách Claude Code giao việc cho tác nhân con qua Task. [Anthropic handoff-in-Claude notes](https://docs.anthropic.com/en/docs/claude-code)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/group-chat-speaker-selection) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/a2a-protocol)
