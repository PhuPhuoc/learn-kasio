---
schema: 1
id: agent-framework-tradeoffs
legacyId: phase-11-llm-engineering/17-agent-framework-tradeoffs
title: "Đánh đổi khi chọn framework agent: đồ thị, vai trò và tác nhân"
order: 17
numLabel: "17"
durationMin: 45
type: Tìm hiểu
language: Python
prereq: Bài 09, Bài 16
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/17-agent-framework-tradeoffs/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/agent-framework-tradeoffs/code/main.py)

> Các framework thường trình diễn cùng một bài nghiên cứu rồi viết báo cáo. Vấn đề lộ ra khi schema trạng thái và cách điều phối không khớp. Chọn framework có cấu trúc khớp với bài toán để tránh viết thêm mã nối giữa hai mô hình tổ chức.


## Bài toán

Một tác vụ cần nhiều lần gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, chẳng hạn lập kế hoạch, tìm kiếm, tóm tắt và trích dẫn cho bài nghiên cứu. Ví dụ khác là đọc diff, nhận xét, vá và xác minh code. Trợ lý nhiều lượt có thể đặt vé, viết email và khai báo chi phí. Bạn chọn một framework.

Ba ngày sau các ràng buộc thiết kế hiện rõ. CrewAI hợp vai trò, song truyền kế hoạch có cấu trúc từ người nghiên cứu sang người viết đòi hỏi thêm thiết kế. AutoGen cung cấp chat giữa agent. Khi cần checkpoint cho trạng thái workflow riêng, chỉ lưu log hội thoại không đủ. LangGraph đưa ra đồ thị trạng thái và đòi khai báo chuyển tiếp trước. Agno cho agent đơn rất nhanh, còn chia công việc ra ba worker chạy song song cần quyết định điều phối riêng.

Bài này đối chiếu cấu trúc cốt lõi của từng framework với hình dạng công việc cần xây.

## Khái niệm

![Bốn cấu trúc điều phối trong cùng một khung](assets/framework-matrix.png)

*Bốn cấu trúc điều phối trong cùng một khung*

| Framework | Cấu trúc cốt lõi | Hợp nhất khi | Khó nhất khi |
|---|---|---|---|
| **LangGraph** | `StateGraph`, trạng thái có kiểu, nút, cạnh có điều kiện, checkpointer | Workflow có trạng thái tường minh, duyệt giữa chừng và phát lại lỗi production | Brainstorm theo vai trò với cấu trúc chưa biết |
| **CrewAI** | `Crew` gồm vai trò, mục tiêu, bối cảnh, tác vụ, quy trình tuần tự hoặc phân cấp | Quy trình ngắn theo chuyên môn hoặc persona | Rẽ nhánh phức tạp, trạng thái vượt ngoài lịch sử của crew |
| **AutoGen** | Hai hoặc nhiều `ConversableAgent` đối thoại đến điều kiện dừng | Dạy–học, đề xuất–phản biện, thực hiện–duyệt, nơi kết quả hình thành trong chat | DAG xác định trước hoặc trạng thái workflow bền qua khởi động lại |
| **Agno** | `Agent` gồm LLM, công cụ, bộ nhớ, có thể ghép thành team | Dựng agent đơn hoặc nhóm nhỏ nhanh, cần đa phương thức và lưu trữ tích hợp | Đồ thị rẽ sâu và reducer tự định nghĩa |

### Cấu trúc cốt lõi thể hiện ra sao?

- **LangGraph.** Vẽ đồ thị trên bảng. Nút là bước, cạnh là chuyển tiếp, trạng thái có kiểu ở mỗi điểm. Mô hình là máy trạng thái.
- **CrewAI.** Vẽ sơ đồ tổ chức. Mỗi chuyên gia có mô tả công việc và người quản lý chuyển giao tác vụ.
- **AutoGen.** Vẽ cửa sổ nhắn tin. Hai agent trao đổi, thêm agent thứ ba nếu cần điều phối. Mô hình là hội thoại.
- **Agno.** Vẽ một agent nối tới công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Đặt vài agent cạnh nhau để tạo nhóm. Bộ nhớ và quản lý phiên có sẵn.

### Ai lưu trạng thái?

- **LangGraph.** Dùng `TypedDict` hoặc Pydantic, reducer từng trường và checkpointer trực tiếp (SQLite/Postgres/Redis). Hỗ trợ tiếp tục, interrupt và phát lại. Xem [Bài 16](/topics/ai-engineering/sections/llm-engineering/lessons/langgraph-state-machines).
- **CrewAI.** Truyền chuỗi qua trường `context` hoặc object qua `output_pydantic`. Nếu cần cả crew tiếp tục sau restart, bài gốc yêu cầu bổ sung kho bền vững.
- **AutoGen.** Giữ lịch sử chat và `context` do người dùng định nghĩa. Bản ghi hội thoại có thể lưu. Trạng thái workflow tùy ý cần adapter.
- **Agno.** Gắn driver SQLite, Postgres, Mongo, Redis hoặc DynamoDB vào `Agent` qua `storage=`. Phiên hội thoại và bộ nhớ người dùng có thể lưu tự động. Phạm vi là phiên.

### Ai chọn nhánh?

- **LangGraph.** Nhà phát triển viết cạnh có điều kiện bằng hàm Python, đặt tên nhánh. Đồ thị compile biết các nhánh, checkpointer ghi lại nhánh đã đi.
- **CrewAI.** Chế độ phân cấp để manager chọn. Chế độ tuần tự quyết định lúc xây. Rẽ nhánh thường nằm trong danh sách tác vụ hoặc prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* của manager.
- **AutoGen.** Tương tác chat quyết định người nói tiếp theo. `GroupChatManager` chọn, mặc định dựa trên LLM. Có thể viết `speaker_selection_method` riêng.
- **Agno.** Agent chọn công cụ tiếp theo. Team hỗ trợ điều phối, định tuyến và cộng tác. Nhà phát triển chịu trách nhiệm cho rẽ nhánh riêng ngoài các chế độ đó.

### Khả năng quan sát

- **LangGraph.** OpenTelemetry qua LangSmith hoặc OTel exporter. Mỗi lần chuyển nút có thể là một span. Checkpoint dùng để phát lại. Langfuse và Phoenix cũng có adapter.
- **CrewAI.** Theo bài gốc, hỗ trợ OpenTelemetry trực tiếp từ cuối năm 2025, có các tích hợp Langfuse, Phoenix, Opik và AgentOps.
- **AutoGen.** Tích hợp qua `autogen-core`, AgentOps và Opik có connector. Mức chi tiết trace theo tin nhắn của agent.
- **Agno.** Cờ `monitoring=True` cùng exporter OpenTelemetry. Langfuse hỗ trợ trace theo phiên.

### Chi phí và độ trễ

Cả bốn thêm xử lý logic, kiểm tra và tuần tự hóa ở mỗi lời gọi. Thứ tự ước lượng trong bài là Agno ≈ LangGraph < CrewAI ≈ AutoGen. Phần lớn chênh lệch đến từ các lượt gọi LLM để định tuyến. Manager phân cấp của CrewAI và `GroupChatManager` của AutoGen có thể dùng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* để chọn lượt sau. LangGraph chỉ gọi nơi bạn đặt `llm.invoke`. Luồng agent đơn của Agno có ít bước điều phối. Khi chi phí mỗi lượt chạy quan trọng, dùng cạnh tường minh của LangGraph hoặc `speaker_selection_method` riêng trong AutoGen.

### Khả năng ghép nối

- **LangGraph.** Dùng công cụ, retriever và LLM của LangChain. Adapter MCP nhập công cụ từ server MCP.
- **CrewAI.** Công cụ dựa trên `BaseTool`. Có thể chuyển đổi công cụ từ LangChain, LlamaIndex và MCP. `allow_delegation=True` hỗ trợ giao việc.
- **AutoGen.** `FunctionTool` bao một callable Python. Có adapter MCP, cùng tích hợp AG2 cho mẫu giao tiếp agent–agent.
- **Agno.** Dùng decorator `@tool` hoặc lớp con của BaseTool, có adapter MCP và chia sẻ công cụ giữa agent và team.

## Kỹ năng

> Giải thích bằng một câu vì sao một framework phù hợp với bài toán agent cụ thể.

1. **Vẽ hình dạng bài toán.** Đồ thị trạng thái có kiểu và chuyển tiếp đặt tên, nhóm chuyên gia giao việc, hội thoại tự chạy tới điều kiện dừng, hay một agent có công cụ?
2. **Chọn người quyết định nhánh.** Nhà phát triển dùng LangGraph. Manager-agent dùng CrewAI phân cấp. Nhánh nảy sinh khi chat dùng AutoGen. Nhánh dựa vào chọn công cụ dùng Agno.
3. **Xác định yêu cầu trạng thái.** Nếu phải tiếp tục từ checkpoint, quay lại bước cũ hay tạm dừng chờ duyệt, LangGraph là lựa chọn mặc định của bài. Phiên Agno đủ cho trạng thái trong hội thoại.
4. **Xác định ngân sách.** Định tuyến bằng LLM tốn thêm token mỗi lượt. Với hàng nghìn lượt/ngày, ưu tiên định tuyến tường minh.
5. **Tính thêm chi phí phụ thuộc.** Hai lần gọi LLM và một công cụ có thể chỉ cần khoảng 30 dòng Python cùng SDK nhà cung cấp.

Phác thảo mô hình điều phối trước khi chọn framework. Kiểm tra cách quản lý trạng thái có đáp ứng đúng yêu cầu quan trọng nhất.

## Ma trận quyết định

| Hình dạng bài toán | Lựa chọn | Lý do |
|---|---|---|
| DAG dài, có trạng thái kiểu hóa và phê duyệt | LangGraph | Hỗ trợ trực tiếp trạng thái, checkpoint, interrupt, phát lại |
| Nghiên cứu và viết phân vai | CrewAI tuần tự hoặc đồ thị con LangGraph | CrewAI biểu đạt vai trò gọn, LangGraph hợp khi rẽ nhánh phức tạp |
| Đề xuất–phản biện hay giáo viên–học viên | AutoGen | Hội thoại giữa hai agent là cấu trúc chính |
| Agent đơn cần công cụ, phiên và bộ nhớ | Agno | Thiết lập gọn, có sẵn lưu trữ và bộ nhớ |
| Hàng nghìn nhánh song song có reducer | LangGraph + `Send` | API phân công song song có sẵn |
| Prototype nhanh, ít ràng buộc | Python thuần và SDK | Ít chi phí thiết lập ban đầu |

![Chọn cách điều phối theo yêu cầu thực](assets/l5-framework-fit.png)

*Chọn cách điều phối theo yêu cầu thực*

**Mẫu thực hành kèm theo**

- [skill-framework-picker.md](/api/resources/ai-engineering/llm-engineering/agent-framework-tradeoffs/outputs/skill-framework-picker.md) — Vẽ hình dạng điều phối, nêu ai chọn nhánh và cách tiếp tục sau lỗi, rồi chọn LangGraph, CrewAI, AutoGen, Agno hoặc Python thuần. Yêu cầu một câu lý do, một đánh đổi có thể đo và đối chiếu trên ca cơ sở.

## Bài tập

1. **Dễ.** Với cùng đề bài “tìm hiểu trụ sở Anthropic, viết tóm tắt 200 từ, dẫn nguồn”, làm bản LangGraph bốn nút lập kế hoạch, tìm, viết, trích dẫn và bản CrewAI ba vai trò nghiên cứu, viết, biên tập. Báo cáo token mỗi lần chạy và số dòng code.
2. **Vừa.** Làm lại trong AutoGen bằng chat nghiên cứu–viết có biên tập tham gia qua `GroupChat`, và trong Agno bằng một agent có `search_tools`, `write_tools` và kho phiên. Xếp bốn cách theo chi phí mỗi lượt, khả năng tiếp tục sau crash và khả năng chèn phê duyệt trước bước viết.
3. **Khó.** Viết `pick_framework.py` nhận JSON `{has_typed_state, has_roles, has_dialogue, has_parallel_fanout, needs_resume}`, trả đề xuất và một câu giải thích. Kiểm chứng với sáu ca tự thiết kế.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Orchestration | Cách agent phối hợp | Lớp chọn nút, vai trò hoặc agent tiếp theo |
| Durable state | Tiếp tục sau restart | Trạng thái còn tồn tại khi tiến trình chết, lưu trong checkpoint hoặc kho phiên |
| LLM-selected routing | Để mô hình quyết định | LLM lập kế hoạch chọn bước trong mỗi lượt, linh hoạt và tốn token |
| Explicit routing | Nhà phát triển quyết định | Hàm hoặc cạnh tĩnh chọn bước, dễ kiểm tra và ít chi phí |
| Crew | Đội CrewAI | Vai trò, tác vụ và quy trình tuần tự hoặc phân cấp trong một đơn vị chạy |
| GroupChat | Chat nhiều agent | Hội thoại quản lý giữa N agent có bộ chọn người nói |
| Team (Agno) | Nhóm nhiều agent | Chế độ định tuyến, điều phối hoặc cộng tác của một tập agent |
| StateGraph | Đồ thị LangGraph | Trạng thái có kiểu, nút, cạnh có điều kiện và checkpointer |

## Đọc thêm

- [LangGraph documentation](https://langchain-ai.github.io/langgraph/) — StateGraph, checkpointer, interrupt và phát lại.
- [CrewAI documentation](https://docs.crewai.com/) — Crews, Flows, Agents, Tasks và Processes.
- [AutoGen documentation](https://microsoft.github.io/autogen/) — ConversableAgent, GroupChat, team và công cụ.
- [Agno documentation](https://docs.agno.com/) — Agent, Team, Workflow, kho dữ liệu và bộ nhớ.
- [Anthropic — Building effective agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents) — thư viện mẫu nối prompt, định tuyến, song song, điều phối–worker, vòng đánh giá–tối ưu.
- [Yao et al., "ReAct: Synergizing Reasoning and Acting" (ICLR 2023)](https://arxiv.org/abs/2210.03629) — vòng suy luận và hành động chung.
- [Wu et al., "AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation" (2023)](https://arxiv.org/abs/2308.08155) — bài báo thiết kế AutoGen.
- [Park et al., "Generative Agents: Interactive Simulacra of Human Behavior" (UIST 2023)](https://arxiv.org/abs/2304.03442) — nền tảng nghiên cứu agent theo persona.
- Phase 11 · 16 (LangGraph) — framework được dùng làm mốc so sánh.
- Phase 11 · 19 (Reflexion) — mẫu Reflexion và cách ánh xạ sang từng mô hình điều phối.
- Phase 11 · 22 (Production observability) — gắn quan sát cho agent production.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/langgraph-state-machines) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering)
