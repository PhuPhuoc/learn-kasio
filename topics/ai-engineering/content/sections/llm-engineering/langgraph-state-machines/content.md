---
schema: 1
id: langgraph-state-machines
legacyId: phase-11-llm-engineering/16-langgraph-state-machines
title: "Máy trạng thái agent: đồ thị, nút và checkpoint"
order: 16
numLabel: "16"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Bài 09, Bài 14
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/16-langgraph-state-machines/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/langgraph-state-machines/code/main.py)

> Cùng một vòng lặp ReAct có thể viết bằng `while True` hoặc biểu diễn thành đồ thị tường minh. Đồ thị cho phép lưu checkpoint, tạm dừng, rẽ nhánh và chạy lại từ trạng thái cũ. Hành vi của agent vẫn do cùng logic model và công cụ quyết định. Phần thay đổi là bộ điều phối.


## Bài toán

Agent gọi hàm chạy tốt ba lượt, cho tới khi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trả lỗi 500, người dùng đổi ý giữa chừng hoặc agent muốn hoàn tiền trước khi có người duyệt. Vòng `while True:` viết thẳng thiếu điểm can thiệp để dừng, quay lui hoặc thử xem sẽ ra sao nếu mô hình gọi công cụ khác. Vượt khỏi phạm vi demo, rất khó biết nó đã hỏng ở đâu.

Agent vốn đã có trạng thái gồm system prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, lịch sử tin nhắn, các lời gọi công cụ đang chờ và hành động tiếp theo. Biểu diễn rõ máy trạng thái bằng các nút như “gọi mô hình”, “chạy công cụ”, “người duyệt xác nhận” và các cạnh chuyển có điều kiện.

Khi đồ thị tường minh, bộ điều phối hỗ trợ bốn khả năng: lưu trạng thái giữa các bước, dừng chờ người duyệt, phát token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và sự kiện trung gian, quay lại trạng thái trước để thử nhánh khác.

LangGraph là ví dụ cho mô hình này. Nó là runtime đồ thị có hỗ trợ trực tiếp cho trạng thái, lưu bền và điểm dừng. Bạn khai báo cấu trúc vòng lặp agent bằng đồ thị.

## Khái niệm

![Vòng agent và nhánh gọi công cụ](assets/langgraph-stategraph.png)

*Vòng agent và nhánh gọi công cụ*

Một `StateGraph` có ba thành phần.

1. **Trạng thái.** Một dict có kiểu (`TypedDict` hoặc Pydantic) đi qua đồ thị. Mỗi nút nhận toàn bộ trạng thái và trả cập nhật từng phần. LangGraph ghép theo reducer của trường, ví dụ `operator.add` cho danh sách cần nối. Mặc định là ghi đè.
2. **Nút.** Hàm Python `state -> partial_state` cho một bước rời rạc như gọi mô hình, chạy công cụ hoặc tóm tắt.
3. **Cạnh.** Chuyển tiếp giữa các nút. Cạnh tĩnh có đích cố định. Cạnh có điều kiện nhận hàm `state -> next_node_name` để chọn nhánh từ đầu ra mô hình.

Compile cố định cấu trúc, gắn checkpointer tùy chọn và trả đối tượng chạy được. Nên có checkpointer trong production. Khởi chạy với trạng thái đầu và `thread_id`. Khi bật lưu bền, từng bước ghi checkpoint theo cặp `(thread_id, checkpoint_id)`.

### Bốn khả năng chính

**Checkpointing.** Mỗi lần chuyển nút ghi trạng thái mới vào kho. Có thể dùng bộ nhớ cho kiểm thử hoặc Postgres, Redis, SQLite cho ứng dụng. Gọi lại với cùng `thread_id` để tiếp tục từ điểm dừng.

**Interrupt.** Ví dụ đánh dấu `interrupt_before=["human_review"]` để dừng trước nút. Trạng thái được giữ và API báo đang chờ duyệt. Tiếp tục đúng thread theo kiểu interrupt đang dùng. Bản gốc minh họa `Command(resume=...)`. Khi áp dụng với SDK, đối chiếu điểm dừng tĩnh với `interrupt()` động và API tiếp tục tương ứng.

**Streaming.** `graph.stream(state, mode="updates")` phát phần thay đổi của trạng thái. `mode="messages"` phát token trong nút mô hình. `mode="values"` phát toàn bộ snapshot. Chọn phần phù hợp để đưa lên UI. Ví dụ thực hành bên dưới dùng tham số `stream_mode`.

**Quay lại trạng thái trước.** Lấy nhật ký bằng `graph.get_state_history(thread_id)`. Truyền `checkpoint_id` cũ trong cấu hình gọi để chạy từ điểm đó. Có thể dùng để thử công cụ B thay công cụ A hoặc phát lại trace production cho kiểm thử hồi quy.

### Reducer quyết định cách ghép dữ liệu

Giá trị mới thường ghi đè giá trị cũ. Danh sách tin nhắn cần nối hoặc hợp nhất, ví dụ `operator.add` hay `add_messages`. Các cạnh chạy song song cũng đưa cập nhật qua reducer. Khi hai nút cùng cập nhật `messages`, thiếu `Annotated[list, add_messages]` có thể khiến dữ liệu bị ghi đè hoặc xung đột cập nhật song song, tùy cách chạy. Kiểm tra reducer sớm để không mất một phần lượt.

### Đồ thị ReAct cơ bản

1. Nút `agent` gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* với lịch sử hiện tại và trả tin nhắn assistant, có thể chứa `tool_calls`.
2. Nút `tools` thực thi `tool_calls` của tin nhắn cuối rồi nối kết quả dưới dạng tin nhắn công cụ.
3. Cạnh có điều kiện từ `agent` đi đến `tools` khi có lời gọi, hoặc đến `END` khi đã có câu trả lời cuối.
4. Cạnh tĩnh từ `tools` quay lại `agent`.

Hai nút xử lý cùng các cạnh điều phối biểu diễn vòng lặp suy nghĩ → hành động → quan sát. Ví dụ khoảng 40 dòng có thể gắn checkpoint, interrupt và streaming.

### StateGraph và phân công song song bằng Send

`Send(node_name, state)` cho phép nút khởi động nhiều bản thực thi song song của nút đích. Ví dụ một agent hỏi ba retriever cùng lúc. Reducer hợp nhất kết quả, nên có thể dựng mô hình điều phối–worker mà không phải quản lý luồng thủ công.

### Đồ thị con

Một đồ thị đã compile có thể là một nút trong đồ thị ngoài. Đồ thị ngoài thấy một nút, còn đồ thị trong có trạng thái và checkpoint theo phạm vi của nó. Với kiến trúc supervisor–worker, supervisor định tuyến ý định sang đồ thị worker theo chuyên môn.

![Khôi phục từ checkpoint đã chọn](assets/l5-state-graph-ledger.png)

*Khôi phục từ checkpoint đã chọn*

## Tự xây dựng

### Bước 1. Trạng thái và các nút

```python
from typing import Annotated, TypedDict
from langchain_core.messages import AnyMessage, HumanMessage, AIMessage
from langgraph.graph import StateGraph, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver

class State(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]

def agent_node(state: State) -> dict:
    response = llm.invoke(state["messages"])
    return {"messages": [response]}

def should_continue(state: State) -> str:
    last = state["messages"][-1]
    return "tools" if getattr(last, "tool_calls", None) else END

tool_node = ToolNode(tools=[search_web, read_file])

graph = StateGraph(State)
graph.add_node("agent", agent_node)
graph.add_node("tools", tool_node)
graph.set_entry_point("agent")
graph.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
graph.add_edge("tools", "agent")

app = graph.compile(checkpointer=MemorySaver())
```

`add_messages` ghép danh sách tin nhắn qua các bước thay vì ghi đè. Bỏ reducer này là lỗi phổ biến.

### Bước 2. Chạy theo thread

```python
config = {"configurable": {"thread_id": "user-42"}}
for event in app.stream(
    {"messages": [HumanMessage("find the Anthropic headquarters address")]},
    config,
    stream_mode="updates",
):
    print(event)
```

Mỗi bản cập nhật có dạng `{node_name: state_delta}`. Frontend có thể phát tiến độ “agent đang xử lý → gọi search_web → nhận kết quả → trả lời”.

### Bước 3. Thêm điểm dừng chờ người duyệt

Đánh dấu nút để runtime dừng trước khi chạy.

```python
app = graph.compile(
    checkpointer=MemorySaver(),
    interrupt_before=["tools"],  # pause before every tool call
)

state = app.invoke({"messages": [HumanMessage("delete the production database")]}, config)
# state["__interrupt__"] is set. Inspect proposed tool calls.
# If approved:
from langgraph.types import Command
app.invoke(Command(resume=True), config)
# If denied: write a rejection message and resume
app.update_state(config, {"messages": [AIMessage("Blocked by human reviewer.")]})
```

Thread và checkpoint giữ trạng thái qua lần dừng. Muốn sống qua lần khởi động lại tiến trình thì cần kho lưu bền.

### Bước 4. Quay lại checkpoint để gỡ lỗi

```python
history = list(app.get_state_history(config))
for snapshot in history:
    print(snapshot.values["messages"][-1].content[:80], snapshot.config)

# Fork from a prior checkpoint
target = history[3].config  # three steps back
for event in app.stream(None, target, stream_mode="values"):
    pass  # replay from that point forward
```

Truyền `None` làm đầu vào để phát lại từ checkpoint đã chọn. Truyền giá trị cập nhật để thêm thông tin vào trạng thái ở điểm đó trước khi tiếp tục. Cách này tái hiện lỗi mà không chạy lại cả hội thoại.

### Bước 5. Đổi checkpointer khi lên production

```python
from langgraph.checkpoint.postgres import PostgresSaver

with PostgresSaver.from_conn_string("postgresql://...") as checkpointer:
    checkpointer.setup()
    app = graph.compile(checkpointer=checkpointer)
```

Có các triển khai cho SQLite, Redis và Postgres. Dùng `MemorySaver` cho kiểm thử. Dùng kho bền vững nếu cần tiếp tục sau khi khởi động lại.

## Kỹ năng

> Dựng agent dưới dạng đồ thị có trạng thái để thấy được từng chuyển tiếp và điểm dừng.

Trước khi dùng LangGraph, dành một phút phác thảo.

1. **Đặt tên nút.** Mỗi quyết định hoặc hành động có tác dụng phụ là một bước riêng: gọi agent, chạy công cụ, duyệt, phát phản hồi. Nếu chưa kể được các bước, cần xác định rõ tác vụ hơn.
2. **Khai báo trạng thái.** Chọn TypedDict nhỏ nhất đủ dùng và reducer cho mỗi danh sách. Đưa `plan`, `budget`, `retrieved_docs` thành trường riêng thay vì nhét vào `messages`.
3. **Vẽ cạnh.** Dùng cạnh tĩnh nếu đích đã biết. Nếu phụ thuộc đầu ra mô hình thì dùng hàm định tuyến với các nhánh được đặt tên.
4. **Chọn checkpointer trước.** Dùng `MemorySaver` khi kiểm thử, Postgres/Redis/SQLite khi cần bền vững. Các khả năng tiếp tục, tạm dừng và phát lại phụ thuộc checkpoint.
5. **Đặt điểm duyệt trước tác dụng phụ.** Duyệt ở cạnh đi vào nút hành động để còn hủy. Kiểm tra ở cạnh đi ra từ mô hình để loại lời gọi sai với chi phí thấp.
6. **Phát sự kiện theo mặc định.** Dùng chế độ `updates` cho UI, `messages` để phát token, `values` để chụp toàn bộ trạng thái khi đánh giá.

Điều kiện phát hành gồm checkpointer, điểm duyệt trước tác dụng phụ và `add_messages` cho trường `messages`.

**Mẫu thực hành kèm theo**

- [skill-stategraph-designer.md](/api/resources/ai-engineering/llm-engineering/langgraph-state-machines/outputs/skill-stategraph-designer.md) — Từ mô tả agent, liệt kê nút và tác dụng phụ, khai báo TypedDict/reducer, vẽ cạnh có điều kiện và kho checkpoint. Đặt phê duyệt trước hành động, chỉ định chế độ streaming rồi thử tiếp tục và phát lại.

## Bài tập

1. **Dễ.** Cài đồ thị ReAct trên với công cụ máy tính và tìm kiếm web. Xác nhận `list(app.get_state_history(config))` có ít nhất bốn checkpoint cho hội thoại hai lượt.
2. **Vừa.** Thêm nút `planner` trước `agent`, ghi `plan: list[str]` vào trạng thái. Cho `agent` đánh dấu bước xong. Kiểm thử phải thất bại nếu `plan` mất sau khi tiếp tục từ checkpoint.
3. **Khó.** Xây supervisor định tuyến ba đồ thị con `researcher`, `writer`, `reviewer` bằng `Send`. Cho mỗi đồ thị con có trạng thái và checkpointer riêng. Thêm `interrupt_before=["writer"]` trên đồ thị ngoài để một người duyệt bản nghiên cứu. Kiểm tra quay lại checkpoint chỉ chạy nhánh tách ra.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| StateGraph | Đồ thị LangGraph | Đối tượng khai báo nút và cạnh trước khi compile |
| Reducer | Cách hợp nhất trường | Hàm `(old, new) -> merged`. Mặc định ghi đè. `add_messages` ghép tin nhắn |
| Thread | ID hội thoại | `thread_id` khoanh vùng các checkpoint của một lượt làm việc dài |
| Checkpoint | Trạng thái đã lưu | Snapshot bền vững sau chuyển nút, khóa `(thread_id, checkpoint_id)` |
| Interrupt | Điểm dừng chờ duyệt | Có thể đặt ở biên nút. Cách tiếp tục phụ thuộc cơ chế interrupt |
| Time-travel | Chạy từ bước cũ | `graph.invoke(None, config_with_old_checkpoint_id)` phát lại từ điểm đã chọn |
| Send | Phân công song song | Một nút trả đối tượng này để mở N lần thực thi ở đích |
| Subgraph | Đồ thị con | StateGraph compile dùng làm nút, có phạm vi trạng thái riêng |

## Đọc thêm

- [LangGraph documentation](https://langchain-ai.github.io/langgraph/) — hướng dẫn về đồ thị, reducer, kho checkpoint và điểm dừng.
- [LangGraph concepts: state, reducers, checkpointers](https://langchain-ai.github.io/langgraph/concepts/low_level/) — mô hình khái niệm.
- [LangGraph Persistence and Checkpoints](https://langchain-ai.github.io/langgraph/concepts/persistence/) — Postgres, SQLite, Redis, namespace và ID thread.
- [LangGraph Human-in-the-loop](https://langchain-ai.github.io/langgraph/concepts/human_in_the_loop/) — dừng trước, dừng sau, tiếp tục và sửa trạng thái.
- [Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (ICLR 2023)](https://arxiv.org/abs/2210.03629) — cơ sở của vòng lặp suy luận và hành động.
- [Anthropic — Building effective agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents) — chọn chuỗi, router, điều phối–worker hay vòng đánh giá–tối ưu.
- Phase 11 · 09 (Function Calling) — thao tác gọi công cụ dùng trong nút agent.
- Phase 11 · 14 (Model Context Protocol) — khám phá công cụ ngoài qua adapter MCP.
- Phase 11 · 17 (Agent framework tradeoffs) — chọn giữa LangGraph, CrewAI, AutoGen và Agno.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/prompt-caching) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/agent-framework-tradeoffs)
