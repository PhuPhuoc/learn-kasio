---
schema: 1
id: langgraph-stateful-graphs
legacyId: phase-14-agent-engineering/13-langgraph-stateful-graphs
title: "Điều phối graph có trạng thái: thực thi bền vững và checkpoint"
order: 13
numLabel: "13"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 12, Phase 14.
summary: "Biểu diễn tác nhân như máy trạng thái: nút là hàm, cạnh là chuyển
  tiếp, trạng thái được ghi sau mỗi nút. Khi lỗi, tiếp tục từ checkpoint cuối
  cùng đã ghi được. LangGraph là ví dụ về cách điều phối có trạng thái ở tầng
  thấp."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/13-langgraph-stateful-graphs/docs/en.md
---

## Mục tiêu học tập

- Mô tả trạng thái có kiểu, nút hàm, cạnh có điều kiện và checkpoint của LangGraph.
- Nêu bốn khả năng: thực thi bền vững, streaming, người tham gia và bộ nhớ.
- Phân biệt supervisor, swarm ngang hàng và phân cấp qua subgraph.
- Dựng state graph bằng thư viện chuẩn với checkpoint và tiếp tục khi lỗi.

## Vấn đề

Một tác vụ 40 bước lỗi ở bước 38 cần tiếp tục từ phần đã lưu. Nếu thư viện chỉ thiết kế cho chạy mới và coi trạng thái là phụ, nhóm vận hành phải tự vá retry. LangGraph biểu diễn state như đối tượng có kiểu, mọi cập nhật tường minh, ghi checkpoint sau mỗi nút và khôi phục theo `session_id`.

## Khái niệm

### Graph

- **Kiểu trạng thái:** Typed dict hoặc Pydantic model cho các nút đọc và cập nhật.
- **Nút:** Hàm `(state) -> state_update`. Phần cập nhật được gộp vào state sau khi trả.
- **Cạnh:** Chuyển trực tiếp hoặc có điều kiện.
- **Vào/ra:** Nút đánh dấu `START`, `END`.

Ví dụ workflow phân tuyến với các nút `classify`, `refund`, `bug`, `sales` và `done`.

### Thực thi bền vững

Sau mỗi nút thành công, runtime tuần tự hóa state và ghi vào checkpointer như SQLite, Postgres, Redis hoặc backend tùy chỉnh. Khi lỗi, `resume(session_id)` lấy state chính xác ở checkpoint. Tiếp tục bước sau nút cuối đã ghi thành công. Tài liệu mà bài dẫn nêu Klarna, Uber và J.P. Morgan như ví dụ triển khai mà chi phí khôi phục quan trọng.

### Streaming

Nút có thể phát đầu ra một phần. Graph chuyển các sự kiện delta theo nút để giao diện cập nhật trong lúc chạy.

### Người tham gia trong vòng lặp

Tạm dừng trước nút quan trọng, hiển thị state để người kiểm tra hoặc sửa rồi tiếp tục. Checkpoint giúp state lúc tạm dừng đã có dạng lưu và nạp lại được.

### Bộ nhớ

Ngắn hạn là hội thoại trong state của một lượt chạy. Dài hạn có thể kết hợp checkpointer với kho riêng và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* nối Mem0 hoặc bộ nhớ tùy chỉnh.

### Ba cấu trúc điều phối

1. **Supervisor:** Router LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* tập trung chuyển việc tới chuyên gia. Bài gốc nêu `create_supervisor()` trong `langgraph-supervisor` và phương án dùng tool call trực tiếp để kiểm soát ngữ cảnh.
2. **Swarm:** Các tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* bàn giao ngang hàng qua bề mặt công cụ chung.
3. **Phân cấp:** Supervisor quản lý supervisor con, triển khai qua graph lồng.

### Những điểm dễ hỏng

- **Checkpoint thiếu dữ liệu:** Lưu hội thoại mà quên trạng thái công cụ và lần ghi bộ nhớ sẽ làm lần khôi phục thiếu dữ liệu. Tuần tự hóa toàn bộ state cần thiết.
- **Nút không xác định:** Ghi seed, đồng hồ hay dữ liệu API ngoài nếu dùng chúng để tạo update. Cần điều kiện tương đương khi replay.
- **Quá nhiều cạnh điều kiện:** Ưu tiên đường tuần tự có nhánh ở điểm cần quyết định để dễ phân tích.

```mermaid
flowchart TD
    N0["START"]
    N1["Phân loại"]
    N2["Refund"]
    N3["Bug"]
    N4["Sales"]
    N5["Kiểm tra của người"]
    N6["Gửi"]
    N7["END"]
    N8["Tạm dừng"]
    N9["Checkpoint"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N1 --> N4
    N2 --> N5
    N3 --> N5
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
    N9 --> N5
```

[Hình PNG · Graph có state, nhánh và checkpoint](/api/media/ai-engineering/sections/agent-engineering/assets/13-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/langgraph-stateful-graphs/code/main.py) có typed dict `State` với `messages`, `step`, `route`, `output` và `human_approval`, callable `Node`, `StateGraph` quản lý cạnh và chạy/tiếp tục, cùng `SQLiteCheckpointer` giả lập trong bộ nhớ. Demo đi từ classify đến refund/bug/sales, qua cổng người duyệt, rồi gửi.

```
python3 code/main.py
```

Trace cho thấy lần đầu dừng ở cổng người duyệt, lưu state rồi tiếp tục để ra kết quả cuối.

## Sử dụng

LangGraph dùng recipe `create_react_agent`, `create_supervisor` hoặc graph riêng. AutoGen v0.4 (bài 14) dùng actor cho độ đồng thời cao. Claude Agent SDK (bài 17) có session store tích hợp. Tự viết khi cần kiểm soát schema state hoặc kho checkpoint.

## Đóng gói để dùng lại

[`outputs/skill-state-graph.md`](/api/resources/ai-engineering/agent-engineering/langgraph-stateful-graphs/outputs/skill-state-graph.md) tạo graph kiểu LangGraph theo runtime đích, ghép sẵn checkpoint và resume.

## Bài tập

1. Thêm cạnh `classify` tới `end` nếu điểm tin cậy dưới ngưỡng. Resume sau khi người dùng đặt `route` bằng tay.
2. Thay checkpointer giả bằng SQLite thật. Đo chi phí tuần tự hóa mỗi bước.
3. Chạy hai nút cùng lúc rồi gộp bằng reducer tùy chỉnh. State bất biến có lợi gì?
4. Đọc tham chiếu `langgraph-supervisor` và chuyển mẫu sang `create_supervisor`. So dạng trace.
5. Thêm streaming, mỗi nút phát state một phần. In delta khi đến.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| State graph | Máy trạng thái tác nhân | State có kiểu, nút, cạnh và reducer |
| Checkpointer | Kho lưu bền | Lưu state sau nút để resume |
| Reducer | Hàm gộp state | Kết hợp state hiện tại với update |
| Conditional edge | Nhánh | Cạnh được chọn từ hàm theo state |
| Subgraph | Graph lồng | Một graph được dùng như nút |
| Durable execution | Tiếp tục sau lỗi | Chạy tiếp từ checkpoint đã ghi |
| Supervisor | Router LLM | Bộ điều phối chuyên gia trung tâm |
| Swarm | Tác nhân ngang hàng | Bàn giao qua bề mặt tool chung |

## Đọc thêm

- Tài liệu tham chiếu. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- API mẫu supervisor. [langgraph-supervisor reference](https://reference.langchain.com/python/langgraph/supervisor/)
- Hướng dùng mô hình actor. [AutoGen v0.4, Microsoft Research](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/)
- Kho phiên và tác nhân con. [Claude Agent SDK overview](https://platform.claude.com/docs/en/agent-sdk/overview)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/anthropic-workflow-patterns) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/autogen-actor-model)
