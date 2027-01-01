---
schema: 1
id: agno-and-mastra-runtimes
legacyId: phase-14-agent-engineering/18-agno-and-mastra-runtimes
title: "Runtime tác nhân production: tạo instance nhanh và workflow có kiểu"
order: 18
numLabel: "18"
durationMin: 45
type: Tìm hiểu
language: Python, TypeScript
prereq: Bài 01 và 13, Phase 14.
summary: Runtime production tập trung vào chi phí tạo tác nhân, hợp đồng
  workflow có kiểu và backend sẵn sàng phục vụ. Agno hướng đến instance Python
  tạo ở mức micro giây và FastAPI phi trạng thái. Mastra đưa tác nhân, tool,
  workflow, model router và kho tổng hợp lên nền Vercel AI SDK.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/18-agno-and-mastra-runtimes/docs/en.md
---

## Mục tiêu học tập

- Nhận diện các mục tiêu hiệu năng Agno và điều kiện chúng đáng quan tâm.
- Nêu Agents, Tools, Workflows trong Mastra và các backend phục vụ.
- Giải thích FastAPI phi trạng thái với state theo phiên.
- Chọn Agno hoặc Mastra theo nền tảng Python hay TypeScript.

## Vấn đề

LangGraph, AutoGen và CrewAI cung cấp nhiều đối tượng do framework điều khiển. Agno và Mastra hướng tới nhóm muốn vòng tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* nhanh và tích hợp sát với runtime hiện có, với bề mặt khác về điều phối và vận hành.

## Khái niệm

### Agno

- Runtime Python trước đây gọi là Phi-data.
- Nhấn mạnh code Python trực tiếp.
- Theo số liệu mục tiêu được bài dẫn, khoảng 2 micro giây tạo tác nhân, 3,75 KiB mỗi tác nhân và khoảng 23 nhà cung cấp mô hình.
- Đường production dùng FastAPI phi trạng thái theo phiên. Mỗi request tạo instance mới, state phiên nằm trong DB.
- Có đa phương thức văn bản, ảnh, audio, video và file, cùng agentic RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*.

Tạo instance nhanh có giá trị khi hàng nghìn tác nhân ngắn mỗi giây ở chat fan-in hay pipeline đánh giá. Với một tác nhân chạy mười phút mỗi lượt, phần chi phí này nhỏ.

### Mastra

- TypeScript dựa trên Vercel AI SDK.
- Ba đối tượng Agents, Tools có kiểu Zod và Workflows.
- Unified Model Router được bài ghi hơn 3.300 mô hình qua 94 nhà cung cấp vào tháng 3/2026.
- Composite storage tách bộ nhớ, workflow và observability ra backend riêng. Bài nêu ClickHouse cho telemetry quy mô lớn.
- Phần chính theo Apache 2.0, thư mục `ee/` theo điều khoản enterprise cho xem mã.
- Adapter Express, Hono, Fastify, Koa, tích hợp Next.js và Astro.
- Mastra Studio chạy local ở `localhost:4111`.
- Theo mốc 1.0 tháng 1/2026 bài dẫn, hơn 22 nghìn sao và 300 nghìn lượt tải npm mỗi tuần.

### Định vị

Agno phù hợp nhóm Python quan tâm overhead. Mastra phù hợp nhóm TypeScript tận dụng hệ Vercel. Cả hai tích hợp công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* observability như Langfuse, Phoenix và Opik (bài 24), Mastra có Studio riêng.

### Chọn runtime theo tình huống

- **Agno:** Backend Python/FastAPI, nhiều instance sống ngắn, yêu cầu hiệu năng cao.
- **Mastra:** TypeScript, Next.js/Vercel, nhiều nhà cung cấp mô hình và tool có schema Zod.
- **LangGraph:** Cần state bền vững và graph kiểm được (bài 13).
- **OpenAI/Claude Agent SDK:** Muốn bề mặt tích hợp của nhà cung cấp (bài 16–17).

### Những điểm dễ hỏng

- Mốc 2 micro giây không phải nút thắt khi mỗi yêu cầu chỉ có một cuộc gọi mô hình chậm. Đo đúng workload.
- Tích hợp của Mastra tiện trong Vercel, có thể thêm chi phí khi triển khai ngoài hệ đó.
- Khi định fork, đọc giấy phép riêng của `ee/` và phân biệt với phần Apache 2.0.

```mermaid
flowchart TD
    N0["Yêu cầu"]
    N1["FastAPI kiểu Agno"]
    N2["Tạo tác nhân theo request"]
    N3["Stream"]
    N4["Adapter kiểu Mastra"]
    N5["Tool và workflow có kiểu"]
    N6["Kho phiên"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N0 --> N4
    N4 --> N5
    N5 --> N3
    N2 --> N6
    N5 --> N6
```

[Hình PNG · Hai runtime dùng cùng logic ứng dụng](/api/media/ai-engineering/sections/agent-engineering/assets/18-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/agno-and-mastra-runtimes/code/main.py) mô phỏng cùng luồng chạy agent, stream và lưu session theo hai hình dạng Agno và Mastra.

```
python3 code/main.py
```

Hai trace khác cấu trúc nhưng cho hành vi tương đương trong demo.

## Sử dụng

Dùng Agno cho backend Python cần mẫu FastAPI và overhead thấp, Mastra cho TypeScript cần nhiều provider và primitive workflow. Cả hai có hook quan sát và nối Langfuse.

## Đóng gói để dùng lại

[`outputs/skill-runtime-picker.md`](/api/resources/ai-engineering/agent-engineering/agno-and-mastra-runtimes/outputs/skill-runtime-picker.md) chọn Agno, Mastra, LangGraph hoặc SDK dựa trên stack, độ trễ và vận hành.

## Bài tập

1. Đọc tài liệu Agno, chuyển ReAct thư viện chuẩn bài 01 sang Agno. Chi tiết nào biến mất, chi tiết nào còn?
2. Chuyển cùng vòng sang Mastra. Typing công cụ đổi thế nào khi dùng Zod?
3. Đo thời gian tạo instance trên stack của bạn. Mốc 2 micro giây có ảnh hưởng workload không?
4. Lập kế hoạch chuyển CrewAI Python sang Agno, xác định phần có thể hỏng.
5. Đọc điều khoản `ee/` của Mastra và nêu ràng buộc có thể ảnh hưởng một fork mã nguồn mở.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Agno | Agent Python nhanh | Runtime phi trạng thái, state theo phiên |
| Mastra | Agent TypeScript | Agents, Tools, Workflows và Model Router |
| Unified Model Router | Định tuyến nhiều provider | Một client dùng nhiều mô hình |
| Composite storage | Kho tổng hợp | Bộ nhớ, workflow và telemetry lưu backend khác nhau |
| Mastra Studio | Trình quan sát local | UI ở cổng 4111 |
| Source-available | Cho xem mã | Quyền sử dụng và phân phối theo điều khoản riêng |

## Đọc thêm

- Mục tiêu hiệu năng và tích hợp FastAPI. [Agno Agent Framework docs](https://www.agno.com/agent-framework)
- Thành phần cơ bản, adapter máy chủ, Model Router. [Mastra docs](https://mastra.ai/docs)
- Hướng dùng đồ thị trạng thái. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- So sánh quan sát mà tích hợp Mastra dẫn. [Comet Opik](https://www.comet.com/site/products/opik/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/claude-agent-sdk) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/benchmarks-swebench-gaia)
