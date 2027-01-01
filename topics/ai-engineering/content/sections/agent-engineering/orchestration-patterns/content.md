---
schema: 1
id: orchestration-patterns
legacyId: phase-14-agent-engineering/28-orchestration-patterns
title: "Mẫu điều phối: supervisor, swarm, hệ phân cấp và tranh luận"
order: 28
numLabel: "28"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 12 và 25, Phase 14.
summary: Bốn mẫu thường gặp là supervisor–worker, swarm ngang hàng, hệ phân cấp
  và tranh luận. Anthropic nhấn mạnh chọn hệ thống theo nhu cầu. Bắt đầu bằng
  một agent kết hợp workflow, rồi bổ sung cấu trúc khi có vấn đề rõ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/28-orchestration-patterns/docs/en.md
---

## Mục tiêu học tập

- Nêu bốn mẫu và điều kiện phù hợp.
- Giải thích cách giám sát bằng tool call trực tiếp mà bài gốc dẫn từ LangChain.
- Dùng nhu cầu tác vụ để quyết định độ phức tạp topology.
- Viết bốn phiên bản thư viện chuẩn dùng chung LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* mô phỏng.

## Vấn đề

Nhiều nhóm chọn đa tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* trước khi biết lý do. Khi hiểu bốn kiểu kết nối, có thể chọn đúng đồ thị hoặc giữ một tác nhân với workflow đủ đơn giản.

## Khái niệm

### Supervisor–worker

Router trung tâm chọn chuyển tác vụ cho chuyên gia, xử lý tiếp hoặc kết thúc. Các chuyên gia trao đổi qua supervisor. Ví dụ `create_supervisor` LangGraph, orchestrator–workers Anthropic và Hierarchical Process CrewAI. Bài gốc dẫn khuyến nghị LangChain dùng lời gọi tool trực tiếp để kiểm chính xác ngữ cảnh gửi cho chuyên gia.

### Swarm ngang hàng

Các Agent giao trực tiếp qua tool chung, giảm hop trung tâm nhưng khó phân tích luồng vì không có một điểm điều phối. LangGraph swarm và OpenAI Agents SDK với handoff ngang hàng thuộc nhóm này.

### Hệ phân cấp

Supervisor trên quản lý supervisor con, rồi tới worker. LangGraph triển khai bằng subgraph lồng, CrewAI dùng crew lồng. Có ích khi một supervisor không còn đủ context chứa mô tả của mọi chuyên gia, đổi lại khó vận hành hơn.

### Tranh luận

Nhiều bên đề xuất đồng thời, phản biện qua lượt (bài 25). Mục đích thiên về kiểm chứng đáp án, nhưng các framework vẫn biểu diễn như một topology.

### Crew tự chủ và Flow xác định

CrewAI dùng Flow cho tự động hóa theo sự kiện và khuyên làm điểm xuất phát production. Crew hợp cộng tác theo vai trò. Trục này độc lập với bốn mẫu trên: Flow có thể giám sát hoặc phân cấp, Crew thường dùng router LLM điều phối.

### Quy tắc chọn theo nhu cầu của Anthropic

1. Bắt đầu một agent và năm mẫu workflow ở bài 12.
2. Dùng supervisor–worker khi có 2–4 chuyên gia.
3. Cân nhắc swarm nếu giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* quan trọng hơn dễ giải thích luồng.
4. Dùng phân cấp khi context của supervisor đã thiếu.
5. Dùng tranh luận khi độ đúng đáng chi trả nhiều lượt.

### Những điểm dễ hỏng

- Chọn topology trước khi nói được vấn đề cần giải.
- Handoff lặp A→B→A→B. Thêm hop counter.
- Dựng ba tầng cho hai nhóm thực tế. Giảm tầng để khớp cấu trúc công việc.

```mermaid
flowchart TD
    N0["Bài toán"]
    N1["Chọn cấu trúc theo chi phí"]
    N2["Supervisor"]
    N3["Chuyên gia"]
    N4["Swarm"]
    N5["Bàn giao ngang hàng"]
    N6["Phân cấp"]
    N7["Nhóm con"]
    N8["Tranh luận"]
    N9["Phản biện chéo"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N1 --> N6
    N6 --> N7
    N1 --> N8
    N8 --> N9
```

[Hình PNG · Bốn cấu trúc điều phối](/api/media/ai-engineering/sections/agent-engineering/assets/28-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/orchestration-patterns/code/main.py) mô phỏng `Supervisor`, `Swarm`, `Hierarchical` và `Debate` trên ba ý định refund, bug, sales. Bốn mẫu có trace khác nhau.

```
python3 code/main.py
```

Đếm thao tác và xem trace. Trong demo, supervisor dễ đọc, swarm ngắn, phân cấp sâu và tranh luận tốn nhiều thao tác nhất.

## Sử dụng

LangGraph hỗ trợ supervisor và graph phân cấp. OpenAI Agents SDK dùng handoff qua tool. CrewAI Flow phù hợp production cần kiểm soát xác định. Tự làm khi cần tranh luận hoặc quy tắc điều phối chính xác.

## Đóng gói để dùng lại

[`outputs/skill-orchestration-picker.md`](/api/resources/ai-engineering/agent-engineering/orchestration-patterns/outputs/skill-orchestration-picker.md) chọn và dựng topology theo bài toán.

## Bài tập

1. Bỏ router để chuyển supervisor–worker thành swarm. Phần nào hỏng và điều gì cải thiện?
2. Đặt trần ba handoff trong swarm. Kiểm vòng A→B→A có bị chặn.
3. Dựng hai tầng cho miền 12 chuyên gia. Chỉ rõ context thiếu ở đâu nếu bỏ tầng.
4. Đo bốn mẫu trên tải giống production. So độ trễ, chi phí, độ chính xác và độ dễ gỡ lỗi.
5. Đọc Building Effective Agents, thử ánh xạ từng luồng production của bạn. Luồng nào không thuộc rõ một trong bốn mẫu?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Supervisor–worker | Router và chuyên gia | Router trung tâm chọn bên nhận |
| Swarm | Ngang hàng | Tác nhân chuyển trực tiếp |
| Hierarchical | Phân cấp | Graph lồng cho nhiều nhóm chuyên gia |
| Debate | Đề xuất và phản biện | Chấm qua phản biện chéo |
| Tool-call supervision | Giám sát qua tool | Router gọi chuyên gia qua giao diện trực tiếp |
| Crew | Đội tự chủ | Cộng tác theo vai trò |
| Flow | Luồng xác định | Điều phối sự kiện do code kiểm soát |

## Đọc thêm

- Năm mẫu và cách chọn agent hoặc workflow. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Supervisor, swarm và tổ chức phân cấp. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- So Crew với Flow. [CrewAI docs](https://docs.crewai.com/en/introduction)
- Mẫu tranh luận. [Du et al., Society of Minds (arXiv:2305.14325)](https://arxiv.org/abs/2305.14325)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/prompt-injection-defense) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/production-runtimes)
