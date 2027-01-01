---
schema: 1
id: primitive-model
legacyId: phase-16-multi-agent-and-swarms/04-primitive-model
title: Bốn thành phần cơ bản của hệ đa tác nhân
order: 4
numLabel: "04"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Phase 14 (Agent Engineering), Phase 16 · 01 (Khi nào nên dùng nhiều tác nhân ).
summary: Tác nhân, bàn giao, trạng thái chung và bộ điều phối tạo thành bốn trục
  để phân tích hệ đa tác nhân. AutoGen, LangGraph, CrewAI, OpenAI Agents SDK và
  Microsoft Agent Framework chọn cách hiện thực khác nhau trên các trục này. Bài
  xây cả bốn từ đầu rồi ánh xạ các framework để dễ đọc tài liệu của phiên bản
  mới.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/04-primitive-model/docs/en.md
---

## Vấn đề

Từ AutoGen năm 2023, CrewAI, LangGraph và OpenAI Swarm năm 2024, Google ADK tháng 4/2025 đến Microsoft Agent Framework RC tháng 2/2026, các framework liên tục giới thiệu cách tổ chức riêng. Khái niệm agent trong tài liệu có thể khác. Tình trạng chung được gọi là blackboard, message pool hoặc StateGraph.

Thay vì học lại toàn bộ mỗi lần, xác định bốn cơ chế ổn định bên dưới tên API.

## Khái niệm

### Bốn thành phần

1. **Tác nhân.** System prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* cộng danh sách công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Trong mô hình của bài, mỗi lần chạy là hàm của cấu hình và lịch sử đưa vào.
2. **Bàn giao.** Chuyển quyền điều khiển có cấu trúc. Có thể là công cụ trả tác nhân mới hoặc cạnh đồ thị chọn theo điều kiện.
3. **Trạng thái chung.** Dữ liệu nhiều tác nhân có thể đọc, đôi khi ghi, như kho tin nhắn, blackboard, kho khóa–giá trị hay bộ nhớ vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*.
4. **Bộ điều phối.** Thành phần quyết định lượt tiếp. Có thể là đồ thị tất định, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chọn người nói, bàn giao do làn trước quyết định hoặc bộ lập lịch theo hàng đợi.

Framework chọn mặc định cho mỗi trục và cung cấp API tương ứng.

### Ánh xạ các framework trong bối cảnh bài

| Framework | Tác nhân | Bàn giao | Trạng thái chung | Điều phối |
|---|---|---|---|---|
| OpenAI Swarm / Agents SDK | `Agent(instructions, tools)` | Tool trả Agent | Bên gọi quản lý | Lời gọi handoff kế của mô hình |
| AutoGen v0.4 / AG2 | Agent trong nhóm trao đổi, `ConversableAgent` là tên gắn với dòng cũ và AG2 | GroupChat chọn người nói | Kho tin nhắn | Hàm chọn LLM hoặc xoay vòng |
| CrewAI | `Agent(role, goal, backstory)` | Tiến trình Sequential hoặc Hierarchical | Nối các đầu ra Task | Manager LLM hoặc thứ tự tĩnh |
| LangGraph | Hàm node | Cạnh và điều kiện | StateGraph và reducer | Đồ thị |
| Microsoft Agent Framework | Tác nhân và mẫu điều phối | Tùy mẫu | Thread hoặc context | Tùy mẫu |
| Google ADK | Tác nhân và A2A Card | A2A Task ở tích hợp tương ứng | Artifact | Host quyết định |

So các phiên bản theo cách chúng hiện thực bốn thành phần.

### Vì sao việc ánh xạ hữu ích

- Điều phối tin LLM chọn đường như Swarm hay ghi tuyến trong code như LangGraph?
- Trạng thái chung chứa cả lịch sử của GroupChat hay chỉ phần chiếu theo reducer?
- Tác nhân có thể tác động cách tác nhân khác nhận chỉ dẫn như manager CrewAI, hay chủ yếu chuyển quyền như Swarm?

Ba câu hỏi giúp thu hẹp lựa chọn cho đúng yêu cầu hệ thống.

### Tách phần phi trạng thái

Trong mô hình tối giản, tác nhân chạy theo prompt và tools, handoff là lời gọi hàm, bộ điều phối là scheduler. Phần được lưu qua các lượt nằm ở trạng thái chung. Đó cũng là nơi gặp đầu độc bộ nhớ, đảo thứ tự tin, lệch phiên bản và tranh chấp ghi.

Swarm có thể giao phần trạng thái cho bên gọi. Checkpoint LangGraph và kho AutoGen giúp inspect rõ, đồng thời làm thiết kế trạng thái chung trở thành phần quyết định chi phí điều phối.

### Cấu trúc từng thành phần

#### Tác nhân

```
Agent = (system_prompt, tools, model, optional_name)
```

Hai tác nhân có cùng cấu hình và đầu vào có thể thay nhau trong mô hình này. Dữ liệu riêng giữa các lượt được truyền qua trạng thái chung hoặc hợp đồng bàn giao.

#### Bàn giao

```
Handoff = (from_agent, to_agent, reason, payload)
```

- **Hàm trả tác nhân.** Mẫu Swarm để tool trả đối tượng chạy kế, mang tuyến vào schema công cụ.
- **Cạnh đồ thị.** LangGraph dùng cạnh khai báo và điều kiện trên giá trị do mô hình sinh.
- **Chọn người nói.** GroupChat dùng hàm chọn, đôi khi gọi LLM, đọc kho rồi quyết định lượt sau.

#### Trạng thái chung

```
SharedState = { messages: [], artifacts: {}, context: {} }
```

Tối thiểu có danh sách thông điệp. Có thể thêm artifact như đầu ra Task CrewAI, context có kiểu từ reducer LangGraph hoặc bộ nhớ ngoài qua MCP và cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)*.

**Kho toàn lịch sử** cho mọi tác nhân xem mọi tin và dễ phình ngữ cảnh. **Trạng thái chiếu** giới hạn dữ liệu theo vai trò và cần thiết kế schema trước.

#### Bộ điều phối

```
Orchestrator = ({state, last_speaker}) -> next_agent
```

- **Tĩnh.** Lộ trình cố định lúc xây, như đồ thị tất định hoặc CrewAI Sequential.
- **LLM chọn.** Mô hình đọc kho rồi chọn lượt tiếp, như AutoGen hoặc CrewAI Hierarchical.
- **Theo bàn giao.** Tác nhân hiện tại gọi công cụ handoff, như Swarm.
- **Theo hàng đợi.** Worker lấy việc từ hàng chung, không có lượt nói trung tâm, như kiến trúc bầy hoặc Matrix trong ví dụ.

### Các lựa chọn thiết kế còn lại

- Bộ nhớ tạm hoặc checkpoint bền như LangGraph.
- Ranh giới an toàn, chẳng hạn ai được duyệt bàn giao.
- Ngân sách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* theo tác nhân.
- Trace việc chuyển giao và lưu trạng thái để phát lại.

Các lựa chọn này xây trên bốn thành phần.

![Bốn thành phần nền tảng](assets/04-primitive-model.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/primitive-model/code/main.py) triển khai khoảng 150 dòng Python chuẩn. Các policy theo kịch bản đóng vai LLM, giúp tách riêng phần điều phối.

- `Agent` là dataclass gồm tên, prompt, công cụ và hàm policy.
- `Handoff` chuyển tác nhân.
- `SharedState` là kho tin nhắn an toàn khi dùng nhiều luồng.
- `StaticOrchestrator`, `HandoffOrchestrator` và `LLMSelectorOrchestrator` mô phỏng ba cách quyết định lượt.

Demo dùng cùng pipeline nghiên cứu, viết và review trên cả ba kiểu, rồi in kho. So tác nhân nào được chạy khi người chọn lượt thay đổi.

```
python3 code/main.py
```

Lượt theo handoff có thể dừng sớm nếu researcher quyết định đã xong. Đó là đánh đổi nhỏ của giao tuyến cho tác nhân.

## Áp dụng

[`outputs/skill-primitive-mapper.md`](/api/resources/ai-engineering/multi-agent-and-swarms/primitive-model/outputs/skill-primitive-mapper.md) đọc codebase hoặc tài liệu và trả ánh xạ bốn thành phần trong một đoạn để định hướng đọc sâu.

## Đưa vào dự án

Viết ánh xạ trước khi chọn framework. Nếu ánh xạ thiếu, xem tài liệu có bỏ qua một cơ chế tương tác hay một kiểu trạng thái chung. Ghim ánh xạ trong tài liệu kiến trúc, gửi cho người mới trước API docs và so ánh xạ giữa các phiên bản.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/primitive-model/code/main.py) với ba policy khác nhau. Quan sát cách điều phối đổi tập tác nhân thực sự chạy.
2. Thêm điều phối qua hàng đợi để tác nhân thăm dò việc. Xác định ca deadlock và tín hiệu phát hiện.
3. Đọc [LangGraph quickstart](https://docs.langchain.com/oss/python/langgraph/workflows-agents) và viết lại theo bốn thành phần nền tảng. Thành phần trừu tượng nào ánh xạ một-một và thành phần nào chỉ là wrapper làm API dễ dùng?
4. Đọc [cookbook OpenAI Swarm](https://developers.openai.com/cookbook/examples/orchestrating_agents). Trong bốn thành phần, Swarm giúp dùng thành phần nào thuận tiện nhất và giao thành phần nào cho bên gọi quản lý?
5. Chọn framework giấu trạng thái chung. Giải thích lỗi khi tác nhân cần nối việc qua handoff mà không đọc lại toàn lịch sử.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Agent | LLM có công cụ | Bộ cấu hình gồm prompt, công cụ và mô hình |
| Handoff | Chuyển quyền | Chỉ định tác nhân kế và payload tùy chọn qua hàm, cạnh hoặc người chọn lượt |
| Shared state | Bộ nhớ hoặc ngữ cảnh | Dữ liệu chung lưu qua lượt, như kho tin hoặc blackboard |
| Orchestrator | Bộ điều phối | Chọn ai chạy tiếp qua đồ thị, LLM, handoff hay hàng đợi |
| Primitive | Thành phần cơ bản | Một trục kiến trúc dùng để đối chiếu framework |
| Message pool | Lịch sử chung | Kho toàn tin nhắn, dễ hiểu và khó mở rộng |
| Projected state | Phần nhìn theo vai trò | Phần chiếu từ trạng thái chung, cần thiết kế schema |
| Speaker selection | Chọn người nói kế | Hàm chọn tác nhân từ nhóm |

## Đọc thêm

- Điều phối qua bàn giao. [OpenAI cookbook: Orchestrating Agents — Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents)
- GroupChat và cơ chế LLM chọn người nói. [AutoGen stable docs](https://microsoft.github.io/autogen/stable/)
- Điều phối qua cạnh đồ thị và trạng thái dùng reducer. [LangGraph workflows and agents](https://docs.langchain.com/oss/python/langgraph/workflows-agents)
- Tác nhân với vai trò, mục tiêu, tiểu sử và quy trình Sequential hoặc Hierarchical. [CrewAI introduction](https://docs.crewai.com/en/introduction)
- Nhánh cộng đồng tiếp nối AutoGen v0.2. [AG2 (community AutoGen continuation)](https://github.com/ag2ai/ag2)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/communication-protocols) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/supervisor-orchestrator-pattern)
