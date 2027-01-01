---
schema: 1
id: the-agent-loop
legacyId: phase-14-agent-engineering/01-the-agent-loop
title: "Vòng lặp tác nhân: quan sát, suy luận và hành động"
order: 1
numLabel: "01"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 11 (LLM Engineering) và Phase 13 (Tools & Protocols).
summary: Các tác nhân năm 2026, trong đó có Claude Code, Cursor, Devin và
  Operator, đều có biến thể của vòng lặp ReAct ra đời năm 2022. Bước suy luận,
  lời gọi công cụ và quan sát xen kẽ cho đến khi đạt một điều kiện dừng. Hãy nắm
  vững vòng lặp này trước khi dùng framework.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/01-the-agent-loop/docs/en.md
---

## Mục tiêu học tập

- Gọi tên ba phần của ReAct: Thought (suy luận), Action (hành động) và Observation (quan sát). Giải thích vai trò thiết yếu của từng phần.
- Viết vòng lặp tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* dưới 200 dòng bằng thư viện chuẩn, với LLM giả lập, danh mục công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và điều kiện dừng.
- Nhận ra bước chuyển trong năm 2026 từ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* suy luận sinh theo prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* sang suy luận được tích hợp vào mô hình, gồm Responses API và truyền tiếp dữ liệu suy luận đã mã hóa.
- Giải thích vì sao Claude Agent SDK, OpenAI Agents SDK, LangGraph và AutoGen v0.4 vẫn dựa vào vòng lặp này.

## Vấn đề

Một LLM hoạt động riêng lẻ chủ yếu dự đoán văn bản. Bạn hỏi một câu, mô hình trả về một chuỗi. Mô hình không tự đọc tệp, chạy truy vấn, mở trình duyệt hay xác minh một khẳng định. Nếu thông tin sai hoặc lỗi thời, nó có thể đưa ra câu trả lời sai một cách tự tin rồi dừng.

Tác nhân giải quyết việc này bằng một vòng lặp cho phép mô hình tạm ngừng, gọi công cụ, đọc kết quả rồi tiếp tục xử lý. Bộ nhớ, lập kế hoạch, tác nhân con, tranh luận và đánh giá ở Phase 14 đều là cơ chế hỗ trợ quanh vòng lặp này.

## Khái niệm

### ReAct và dạng cơ bản

Yao và cộng sự (ICLR 2023, arXiv:2210.03629) đưa ra cách kết hợp suy luận và hành động. Mỗi lượt theo dạng:

```
Thought: I need to look up the capital of France.
Action: search("capital of France")
Observation: Paris is the capital of France.
Thought: The answer is Paris.
Action: finish("Paris")
```

Ba kết quả trong bài báo gốc, đối chiếu với baseline học bắt chước, học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)* hoặc tìm kiếm phù hợp:

- **ALFWorld:** Tỷ lệ thành công tăng 34 điểm phần trăm với chỉ 1–2 ví dụ trong ngữ cảnh.
- **WebShop:** Tăng 10 điểm so với baseline học bắt chước và tìm kiếm.
- **Hotpot QA:** ReAct có thể phục hồi khi sinh thông tin sai nhờ dựa mỗi bước vào dữ liệu truy xuất.

Việc lưu vết suy luận cho phép mô hình hình thành kế hoạch, theo dõi qua nhiều bước và xử lý ngoại lệ khi công cụ trả về một quan sát ngoài dự kiến. Đây là ba việc khó thực hiện nếu prompt chỉ yêu cầu hành động.

### Bước chuyển năm 2026 sang suy luận tích hợp sẵn

Năm 2022, một cách triển khai là yêu cầu mô hình in các dòng `Thought:` bằng prompt. Các phiên bản Responses API giai đoạn 2025–2026 hỗ trợ suy luận tích hợp sẵn. Nội dung suy luận đi qua một trường hoặc kênh riêng và có thể được truyền tiếp qua các lượt dưới dạng đã mã hóa trong hệ thống triển khai. Letta V1 (`letta_v1_agent`) ngừng khuyến nghị mô hình `send_message` kèm heartbeat và cách in token suy luận tường minh để chuyển sang cơ chế này.

Luồng điều khiển vẫn là quan sát, suy luận, hành động, nhận quan sát mới rồi dừng khi đủ điều kiện. Dữ liệu suy luận có thể xuất hiện trong bản ghi của mô phỏng hoặc nằm trong một trường riêng mà runtime truyền tiếp.

### Năm thành phần

1. **Bộ đệm thông điệp** tăng theo từng lượt, gồm thông điệp người dùng, mô hình, công cụ, các lượt trung gian và câu trả lời cuối.
2. **Danh mục công cụ** cho mô hình gọi theo tên, nhận đầu vào theo schema, thực thi và trả kết quả.
3. **Điều kiện dừng** như `finish`, lượt phản hồi không còn lời gọi công cụ, đạt trần lượt hoặc token, hay bị guardrail chặn.
4. **Ngân sách lượt** bảo vệ khỏi lặp vô hạn. Bài công bố về computer use của Anthropic mô tả tác vụ có thể cần hàng chục tới hàng trăm bước. Chọn trần theo nhóm tác vụ.
5. **Bộ định dạng quan sát** chuyển kết quả công cụ thành dữ liệu mô hình đọc được. Lỗi HTTP 400 cần trở thành quan sát có cấu trúc để xử lý thay vì làm vòng lặp sập.

### Vì sao vòng lặp này xuất hiện ở nhiều framework

Claude Agent SDK, OpenAI Agents SDK, LangGraph, AutoGen v0.4 AgentChat, CrewAI, Agno và Mastra đều chịu ảnh hưởng của mô hình ReAct. Các framework bổ sung cơ chế xung quanh vòng lặp, chẳng hạn checkpoint trạng thái ở LangGraph, truyền thông điệp theo actor ở AutoGen, mẫu vai trò ở CrewAI và span ở OpenAI Agents SDK.

### Các lỗi dễ gặp năm 2026

- **Lẫn ranh giới tin cậy.** Kết quả công cụ là đầu vào chưa tin cậy. PDF lấy từ web có thể chứa một chỉ dẫn chèn nhằm xóa repo. Theo hướng dẫn CUA mà bài gốc dẫn, chỉ chỉ thị trực tiếp của người dùng mới là căn cứ cấp quyền. Xem bài 27.
- **Lỗi lan truyền.** Một SKU tưởng tượng có thể gây bốn lời gọi API phía sau rồi làm lỗi nhiều hệ thống. Khi gặp HTTP 400, tác nhân có thể nhầm lỗi một bước với tác vụ bất khả thi hoặc tự kết luận đã thành công. Xem bài 26.
- **Vòng lặp kéo dài.** Bài gốc đưa mốc 40–400 bước cho tác nhân năm 2026. Để tìm quyết định sai ở bước 38, cần observability (bài 23) và đánh giá cả quỹ đạo (bài 30).

```mermaid
flowchart TD
    N0["Yêu cầu người dùng"]
    N1["Ngữ cảnh của tác nhân"]
    N2["Chọn bước tiếp theo"]
    N3["Gọi công cụ"]
    N4["Thực thi"]
    N5["Quan sát"]
    N6["Đạt điều kiện dừng"]
    N7["Trả lời cuối"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N1
    N2 --> N6
    N6 --> N7
```

[Hình PNG · Vòng lặp ReAct và điều kiện dừng](/api/media/ai-engineering/sections/agent-engineering/assets/01-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/the-agent-loop/code/main.py) triển khai đầu cuối bằng thư viện chuẩn:

- `ToolRegistry` ánh xạ tên đến hàm gọi được và xác thực đầu vào.
- `ToyLLM` là kịch bản xác định, phát `Thought`, `Action`, `Observation` và `Finish` để chạy kiểm thử offline.
- `AgentLoop` là vòng `while` với trần lượt, bản ghi và điều kiện dừng.
- Ba công cụ `calculator`, `kv_store.get` và `kv_store.set` đủ minh họa các nhánh.

Chạy demo:

```
python3 code/main.py
```

Đầu ra là một bản ghi ReAct gồm bước suy luận giả lập, lời gọi, quan sát, câu trả lời cuối và tổng kết. Thay `ToyLLM` bằng adapter nhà cung cấp thật để dùng cùng cấu trúc vòng lặp trong một hệ thống thực.

## Sử dụng

Khi đã làm chủ vòng lặp, chọn framework dựa vào thao tác phát triển và yêu cầu vận hành như trạng thái bền, actor, vai trò hoặc truyền tải giọng nói. Trong khóa học có các ví dụ:

- Claude Agent SDK (bài 17) có công cụ có sẵn, tác nhân con và hook vòng đời.
- OpenAI Agents SDK (bài 16) có handoff, guardrail, session và trace.
- LangGraph (bài 13) tổ chức graph có trạng thái và checkpoint.
- AutoGen v0.4 (bài 14) truyền thông điệp bất đồng bộ giữa actor.
- CrewAI (bài 15) có role, goal, backstory, Crews và Flows.

## Đóng gói để dùng lại

[`outputs/skill-agent-loop.md`](/api/resources/ai-engineering/agent-engineering/the-agent-loop/outputs/skill-agent-loop.md) là skill tái sử dụng giúp giải thích ReAct và sinh triển khai tham chiếu cho một ngôn ngữ hoặc runtime.

## Bài tập

1. Thêm trần `max_tool_calls_per_turn`. Điều gì hỏng nếu mô hình phát ba lời gọi nhưng runtime chỉ thực hiện hai lời đầu?
2. Thêm nhánh dừng `no_tool_calls → done`. So với `finish` là một công cụ chọn tường minh. Cách nào ít lỗi dừng sớm hơn?
3. Cho `ToyLLM` thỉnh thoảng trả `Action` có dict đối số sai dạng. Đưa lỗi trở lại dưới dạng quan sát để vòng lặp phục hồi. Đây là dạng sửa lỗi theo CRITIC trong bài 05.
4. Thay `ToyLLM` bằng một cuộc gọi Responses API. Chuyển dữ liệu suy luận từ chuỗi inline sang kênh suy luận. Bản ghi thay đổi thế nào?
5. Thêm ID đối chiếu `tool_use_id` theo schema Anthropic để phản hồi của các lời gọi song song được trả lệch thứ tự. Vì sao Anthropic, OpenAI và Bedrock đều yêu cầu đối chiếu?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa trong bài |
|---|---|---|
| Agent | AI tự chủ | Mô hình chọn công cụ, nhận kết quả và lặp tới khi dừng |
| ReAct | Reasoning and Acting | Cách xen bước suy luận, hành động và quan sát của Yao và cộng sự (2022) |
| Tool call | Function calling | Đầu ra có cấu trúc để runtime điều phối tới trình thực thi |
| Observation | Tool result | Kết quả công cụ ở dạng đưa vào lượt sau |
| Reasoning channel | Token suy luận | Kênh dữ liệu suy luận của mô hình được truyền tiếp giữa các lượt |
| Stop condition | Điều kiện thoát | `finish`, không có tool call, chạm trần hoặc guardrail chặn |
| Turn budget | Số bước tối đa | Trần cứng số lượt lặp |
| Trace | Bản ghi diễn tiến | Các bộ dữ liệu suy luận giả lập hoặc được cung cấp, lời gọi và quan sát của một lần chạy |

## Đọc thêm

- Bài báo nền tảng của ReAct. [Yao et al., ReAct: Synergizing Reasoning and Acting in Language Models (arXiv:2210.03629)](https://arxiv.org/abs/2210.03629)
- Tiêu chí chọn vòng agent hoặc workflow. [Anthropic, Building Effective Agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents)
- Thiết kế lại vòng MemGPT để dùng suy luận tích hợp. [Letta, Rearchitecting the Agent Loop](https://www.letta.com/blog/letta-v1-agent)
- Cấu trúc harness được bài mô tả cho năm 2026. [Claude Agent SDK overview](https://platform.claude.com/docs/en/agent-sdk/overview)
- Handoff, guardrail, session và tracing. [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/)

---

[Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/rewoo-plan-and-execute)
