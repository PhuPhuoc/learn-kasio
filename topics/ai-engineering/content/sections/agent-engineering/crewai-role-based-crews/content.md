---
schema: 1
id: crewai-role-based-crews
legacyId: phase-14-agent-engineering/15-crewai-role-based-crews
title: "Đội tác nhân theo vai trò: Agent, Task, Crew và Process"
order: 15
numLabel: "15"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (with numpy)
prereq: Bài 12 và 14, Phase 14.
summary: CrewAI cung cấp bốn đối tượng Agent, Task, Crew và Process. Crew hỗ trợ
  cộng tác theo vai trò, còn Flow là luồng điều khiển theo sự kiện do code xác
  định. Theo tài liệu mà bài gốc dẫn, Flow là điểm xuất phát cho production.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md
---

## Mục tiêu học tập

- Nêu vai trò của Agent, Task, Crew và Process.
- Phân biệt Sequential, Hierarchical và Consensus được dự kiến. Chọn theo workload.
- Phân biệt Crew tự điều phối và Flow xác định theo sự kiện, giải thích khuyến nghị triển khai.
- Gắn tool bằng decorator `@tool` hay lớp `BaseTool`, xử lý đầu ra có cấu trúc và văn bản.
- Mô tả bốn loại bộ nhớ.
- Viết đội nghiên cứu, viết và biên tập bằng Python để tạo bản brief.
- Phát hiện prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* phình, chi phí manager, bàn giao mong manh và khó kiểm toán khi đưa Crew thẳng vào production.

## Vấn đề

Cộng tác tự chủ trông hữu ích trong demo. Khi khách báo lỗi, nhóm cần replay xác định. Bộ phận tài chính muốn biết chi phí mỗi lần. Trực vận hành cần thấy tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* nào kẹt lúc 3 giờ sáng.

Crew định tuyến tự do bằng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* khó trả lời chính xác các câu này, còn DAG cố định thu hẹp khám phá khi brainstorm. CrewAI cho dùng Crew cho nghiên cứu, quan sát và cộng tác, và Flow cho phần triển khai theo sự kiện, luồng do code kiểm soát và có audit.

## Khái niệm

### Bốn đối tượng

- **Agent:** `role + goal + backstory + tools + (optional) llm`. Backstory ảnh hưởng giọng, phán đoán và thời điểm dừng. Tool là hàm có thể gọi.
- **Task:** `description + expected_output + agent + context` và có thể có `output_pydantic`. `expected_output` là hợp đồng. `context` chỉ các tác vụ đi trước để truyền đầu ra. `output_pydantic` yêu cầu cấu trúc.
- **Crew:** Gom `agents`, `tasks`, `process` và cấu hình tùy chọn `memory`, `verbose`, `manager_llm`.
- **Process:** Chọn cách chạy Sequential, Hierarchical hoặc Consensus được dự kiến.

Task tham chiếu Agent. Crew tổ chức các Task và Process quyết định ai chọn bước tiếp. Bài gốc ghi đã đối chiếu CrewAI 0.86 vào tháng 5/2026. Kiểm API của phiên bản đang dùng ở [tài liệu Process](https://docs.crewai.com/concepts/processes).

### Sequential, Hierarchical và Consensus

- **Sequential:** Task chạy theo thứ tự khai báo. Đầu ra N đi vào `context` của N+1. Chi phí thấp, dễ dự đoán, phù hợp thứ tự cố định.
- **Hierarchical:** Agent manager gọi LLM riêng để định tuyến chuyên gia. Có thể dùng `manager_llm` hoặc mặc định. Manager chọn bước và có thể từ chối/chuyển tuyến. Có ích khi từ bốn chuyên gia và thứ tự thực sự phụ thuộc đầu ra.
- **Consensus:** Tên được dành cho cơ chế bỏ phiếu tương lai theo API ở mốc bài.

Hierarchical thêm một lượt LLM manager mỗi vòng ngoài lời gọi chuyên gia. Với năm bước, token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* có thể tăng gấp ba vì manager phải xem context rộng. Chỉ dùng nếu định tuyến đem lại lợi ích.

### Crew và Flow

- **Crew:** LLM quyết định một phần luồng khi chạy. Phù hợp tìm ý, nghiên cứu, bản nháp đầu, khi đường đi có giá trị. Mẫu nhanh, replay và kiểm thử khó.
- **Flow:** Graph sự kiện do code quản lý. `@start` đánh dấu điểm vào, `@listen(topic)` chạy bước nghe chủ đề. Mỗi bước là Python, có thể gọi Crew. Phù hợp production vì quan sát và kiểm thử rõ.

Bắt đầu bằng Flow. Gọi `Crew.kickoff()` trong bước cần tự chủ. Flow giữ ranh giới audit, Crew thực hiện khám phá.

### Tích hợp công cụ

Ba cách:

1. Decorator `@tool` biến hàm thuần thành tool. Signature tạo schema, docstring làm mô tả. Hợp với helper đơn giản.

   ```python
   from crewai.tools import tool

   @tool("Search the web")
   def search(query: str) -> str:
       """Return top results for the query."""
       return run_search(query)
   ```

2. Lớp con `BaseTool` có schema đối số tường minh, async và retry. Hợp khi cần client, cache hoặc đối số có cấu trúc.

   ```python
   from crewai.tools import BaseTool
   from pydantic import BaseModel

   class SearchArgs(BaseModel):
       query: str
       limit: int = 10

   class SearchTool(BaseTool):
       name = "web_search"
       description = "Search the web and return top results."
       args_schema = SearchArgs
       def _run(self, query: str, limit: int = 10) -> str:
           return self.client.search(query, limit=limit)
   ```

3. Toolkit có sẵn như `SerperDevTool`, `FileReadTool`, `DirectoryReadTool`, `CodeInterpreterTool`, `RagTool` và `WebsiteSearchTool`.

Đặt `output_pydantic=MyModel` trên Task để CrewAI kiểm phản hồi, chuyển kiểu hoặc thử lại. Ghép với `expected_output` rõ. Văn bản tự do dùng được cho bản nháp, Flow hạ nguồn dễ xử lý object có kiểu hơn.

### Hook bộ nhớ

Có thể phối hợp bốn kiểu bộ nhớ. Bài gốc ghi đối chiếu CrewAI 0.86 và lưu ý API mới có thể gom vào một điểm vào `Memory`. Xem [tài liệu bộ nhớ](https://docs.crewai.com/concepts/memory).

- **Ngắn hạn:** Bộ đệm hội thoại một lượt chạy, xóa khi kết thúc.
- **Dài hạn:** Qua nhiều lượt, lưu vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* DB như Chroma và truy theo tương tự tác vụ.
- **Thực thể:** Dữ kiện theo khách hàng, tài khoản hoặc issue, tra theo thực thể và lưu xuyên lượt.
- **Theo ngữ cảnh:** Nạp đúng bộ nhớ liên quan vào lúc lắp input cho Agent.

Bật `memory=True` hoặc cấu hình theo loại. Chọn embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* provider, mặc định trong bài là OpenAI và có thể dùng mô hình local. Với framework mỏng hơn, các kho này thường phải tự tích hợp.

### Khi đội theo vai trò phù hợp

Đội từ ba đến sáu tác nhân có vai trò rõ phù hợp viết, review, lập kế hoạch và brainstorm. Hierarchical phù hợp khi phán đoán về bước sau là phần giá trị. `role + goal + backstory` có thể dễ đọc hơn graph cho đội phụ trách nội dung.

### Khi cần cấu trúc khác

DAG xác định có thứ tự nghiêm ngặt phù hợp LangGraph (bài 13). Với độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* dưới một giây, vòng gọi manager và các prompt lặp backstory có thể quá tốn. Với tác nhân đơn, vòng lặp ở bài 01 và danh mục tool ngắn gọn hơn. Bài 28 đặt CrewAI ở phía cộng tác theo vai trò.

### Phụ thuộc

Bài gốc ghi CrewAI độc lập LangChain, dùng Python 3.10–3.13 và `uv`, có tích hợp AWS Bedrock ở tài liệu. Benchmark do nhà cung cấp thể hiện xu hướng tăng tốc QA so với LangGraph, nhưng bài không có công bố đầy đủ dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)*, phần cứng và cách đánh giá. Tham khảo [repo CrewAI](https://github.com/crewAIInc/crewAI) cho mốc hiện tại.

### Những điểm dễ hỏng

- **Backstory dài:** Năm Agent, mỗi cái 2.000 từ, ngốn nhiều ngữ cảnh trước tool call đầu. Bài gợi ý dưới 200 từ, không lặp quy tắc chung.
- **Chi phí manager:** Năm task có thể thành mười lượt gọi thay vì năm; ngữ cảnh manager mang task list và đầu ra cũ. Chọn Sequential nếu thứ tự cố định.
- **Bàn giao yếu:** “Một outline” không rõ ba hay bốn phần. Dùng `output_pydantic` để task sau nhận object đúng hợp đồng.
- **Crew tự do trong production:** Kết quả biến động, khó replay và diff. Dùng Flow làm biên kiểm toán.

```mermaid
flowchart TD
    N0["Sự kiện bắt đầu"]
    N1["Flow"]
    N2["Bước nghiên cứu"]
    N3["Bước soạn"]
    N4["Bước biên tập"]
    N5["Kết quả có trace"]
    N6["Bước cần khám phá"]
    N7["Crew theo vai trò"]
    N8["Bằng chứng bàn giao"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N1 --> N6
    N6 --> N7
    N7 --> N8
    N8 --> N4
```

[Hình PNG · Crew tự điều phối bên trong Flow cần kiểm toán](/api/media/ai-engineering/sections/agent-engineering/assets/15-02.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/crewai-role-based-crews/code/main.py) mô phỏng cả hai cách bằng Python, với numpy cho điểm tương đồng giả:

- Dataclass `Agent` và `Task`.
- `SequentialCrew.kickoff(inputs)` chạy theo khai báo và chuyển đầu ra qua `context`.
- `HierarchicalCrew.kickoff(topic)` thêm manager chọn chuyên gia tới `"done"`.
- `Flow` có `@start`, `@listen(topic)`, vòng sự kiện và trace.
- Decorator `tool(name)`, kho `Memory` với short_term, long_term, entity.
- Kết quả LLM hardcode theo vai và tiền tố input, chạy offline tất định.

Demo ba vai nghiên cứu, viết, biên tập tạo brief “agent engineering 2026”. Researcher lấy nguồn giả lập, writer soạn, editor sửa, rồi chạy cùng đội qua Flow.

```bash
python3 code/main.py
```

Trace theo dõi dữ liệu `context`, lượt chọn của manager, topic `researched`, `drafted`, `edited`, tool và bộ nhớ dài hạn qua hai kickoff. Crew có thể đổi thứ tự qua manager. Flow giữ thứ tự khai báo.

## Sử dụng

Flow tạo biên audit, kể cả khi bên trong chỉ có một bước gọi Crew. Sequential Crew phù hợp bản nháp và review theo thứ tự. Hierarchical phù hợp từ bốn chuyên gia khi routing thực sự tùy đầu ra. LangGraph hợp graph tường minh và resume, AutoGen hợp actor, OpenAI Agents SDK hợp handoff và guardrail, Claude Agent SDK hợp subagent và session store.

## Đóng gói để dùng lại

[`outputs/skill-crew-or-flow.md`](/api/resources/ai-engineering/agent-engineering/crewai-role-based-crews/outputs/skill-crew-or-flow.md) chọn mẫu và dựng triển khai tối thiểu. Mẫu báo lỗi khi Crew thiếu backstory, Flow thiếu topic rõ hoặc Hierarchical có dưới ba chuyên gia.

## Lỗi thực hành thường gặp

- Backstory ảnh hưởng phán đoán. Thử ba biến thể rồi cố định biến thể tốt.
- Thiếu `expected_output` làm tác vụ sau nhận nội dung tùy ý, khó audit.
- Ghi bộ nhớ dài hạn mọi lượt làm retrieval nhiễu. Chỉ ghi dữ kiện cần lưu bền.
- Khi manager chọn khác dự kiến, dùng verbose để đọc prompt đang dùng.
- Tác động như POST, DELETE hoặc thanh toán nên nằm trong bước Flow có quyền và số lượt xác định.

## Bài tập

1. Chuyển Sequential Crew thành Flow. Đếm chỗ giảm biến động và chỗ giảm dễ đọc.
2. Thêm entity memory cho dữ kiện khách hàng qua nhiều kickoff, kiểm lấy đúng thực thể.
3. Viết Hierarchical manager chỉ chuyển editor sau khi writer có ít nhất ba đoạn. Theo trace retry.
4. Gắn lớp `BaseTool` cho web search giả lập rồi so trace với `@tool`.
5. Đặt `output_pydantic=Brief` ở editor với `title`, `summary`, `sections`. Cho writer sinh JSON sai một lần và kiểm trace thử lại.
6. Đọc nhập môn CrewAI, chuyển mẫu sang API `crewai`. Bản thư viện chuẩn đã bỏ những bảo đảm nào?
7. Gắn AgentOps hoặc Langfuse (bài 24) vào một lần chạy thật. Bản mẫu thiếu phần trace nào?

## Thuật ngữ chính

| Thuật ngữ | Tên thường gọi | Ý nghĩa |
|---|---|---|
| Agent | Persona | Role, goal, backstory và tools |
| Task | Đơn vị việc | Mô tả, hợp đồng đầu ra, bên thực hiện và schema tùy chọn |
| Crew | Đội tác nhân | Agent, Task và Process |
| Process | Chiến lược | Sequential, Hierarchical, Consensus dự kiến |
| Flow | Luồng xác định | Điều phối theo sự kiện do code quản lý |
| Backstory | Prompt persona | Định hình giọng và đánh giá |
| `@tool` | Tool hàm | Decorator chuyển hàm thành công cụ |
| `BaseTool` | Tool lớp | Tool có schema, async và retry |
| Entity memory | Theo thực thể | Dữ kiện theo khách hàng, tài khoản hoặc issue |
| Long-term memory | Bộ nhớ xuyên lượt | Kho vector qua kickoff |
| Contextual memory | Truy xuất đúng lúc | Nạp dữ liệu khi Agent cần |
| Manager LLM | Router | Mô hình phụ chọn task ở Hierarchical |
| `expected_output` | Hợp đồng đầu ra | Chuỗi quy định kết quả để tác nhân và reviewer kiểm |

## Đọc thêm

- Khái niệm và hướng vận hành production được đề xuất. [CrewAI docs introduction](https://docs.crewai.com/en/introduction)
- Thiết kế theo sự kiện với `@start` và `@listen`. [CrewAI Flows guide](https://docs.crewai.com/en/concepts/flows)
- `@tool`, `BaseTool` và bộ công cụ dựng sẵn. [CrewAI tools reference](https://docs.crewai.com/en/concepts/tools)
- Bộ nhớ ngắn hạn, dài hạn, thực thể và theo ngữ cảnh. [CrewAI memory](https://docs.crewai.com/en/concepts/memory)
- Điều kiện để nhiều agent có ích. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Hướng dùng máy trạng thái. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/autogen-actor-model) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/openai-agents-sdk)
