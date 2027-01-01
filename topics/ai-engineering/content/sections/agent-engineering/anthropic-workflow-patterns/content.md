---
schema: 1
id: anthropic-workflow-patterns
legacyId: phase-14-agent-engineering/12-anthropic-workflow-patterns
title: "Các mẫu workflow của Anthropic: ưu tiên cấu trúc đơn giản"
order: 12
numLabel: "12"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01, Phase 14.
summary: Schluntz và Zhang (Anthropic, tháng 12/2024) phân biệt workflow với
  đường đi định trước và tác nhân có thể chọn công cụ động. Năm mẫu workflow đủ
  cho nhiều tình huống. Bắt đầu bằng API trực tiếp, rồi thêm tác nhân nếu chưa
  thể dự đoán các bước.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/12-anthropic-workflow-patterns/docs/en.md
---

## Mục tiêu học tập

- Nêu prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* chaining, routing, parallelization, orchestrator–workers và evaluator–optimizer.
- Giải thích vai trò điều phối trong workflow và tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* cùng chi phí kỹ thuật.
- Chọn mẫu theo độ dự đoán được của tác vụ.
- Viết cả năm mẫu bằng thư viện chuẩn với LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* theo kịch bản.

## Vấn đề

Có nhóm dùng framework đa tác nhân cho vấn đề chỉ cần một cuộc gọi hàm. Các tầng framework có thể che prompt, làm khó thấy luồng điều khiển và tăng chi phí sửa lỗi. Bài của Schluntz và Zhang đề xuất bắt đầu đơn giản, thêm cấu trúc khi có lý do cụ thể.

## Khái niệm

### Workflow và tác nhân

- **Workflow:** LLM và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* thực thi theo đường đi đã định trong code. Kỹ sư quản lý graph.
- **Tác nhân:** LLM tự điều phối công cụ và xác định bước kế, nên mô hình định hình graph khi chạy.

Workflow thường rẻ, nhanh và dễ gỡ lỗi hơn. Tác nhân phù hợp bài mở, đổi lại khó dự đoán kiểu lỗi.

### LLM được tăng cường

Nền tảng chung của năm mẫu là LLM có khả năng tìm kiếm để truy xuất, gọi công cụ để thực hiện hành động và dùng bộ nhớ để giữ dữ liệu. Có thể nối các khả năng này qua API.

### Năm mẫu

1. **Prompt chaining:** Kết quả lượt đầu là đầu vào lượt hai. Dùng cho chuỗi tuyến tính, có thể đặt cổng kiểm bằng code giữa các bước.
2. **Routing:** Bộ phân loại LLM chọn mô hình hoặc công cụ phía sau, ví dụ hỗ trợ cấp một, hoàn tiền, lỗi sản phẩm và bán hàng.
3. **Parallelization:** Chạy N lời gọi đồng thời rồi tổng hợp. Có thể chia đầu vào theo phần hoặc cho nhiều lượt trả cùng prompt rồi bỏ phiếu/tổng hợp.
4. **Orchestrator–workers:** LLM điều phối linh hoạt tìm worker LLM phù hợp rồi ghép kết quả. Orchestrator có ranh giới công việc thay cho lặp vô hạn.
5. **Evaluator–optimizer:** Một LLM đề xuất, một LLM chấm. Lặp tới khi đạt. Đây là dạng tổng quát của Self-Refine, bài 05.

### Khi workflow phù hợp hơn

- Tác vụ dự đoán được có thể liệt kê sẵn bước.
- Tác vụ chịu trần chi phí cần số lượt có giới hạn.
- Tác vụ tuân thủ cần graph để kiểm toán, giúp kiểm thẳng quy trình.

### Khi tác nhân phù hợp hơn

- Nghiên cứu mở khi bước sau phụ thuộc kết quả bước trước.
- Tác vụ dài ngắn thay đổi, kéo từ vài phút đến vài giờ, chưa biết số bước.
- Miền mới chưa rõ workflow, cần khám phá trước rồi mới chuẩn hóa.

### Kỹ thuật ngữ cảnh đi cùng workflow

Bài Anthropic năm 2025 xem cửa sổ 200k là một ngân sách. Kỹ sư phải chọn nội dung cần đưa vào, khi nào nén và khi nào cho phép tăng. Nội dung này liên quan đến các bài bộ nhớ và nén ngữ cảnh trong Phase 14, với cách đánh số cũ được bài gốc nhắc tới.

```mermaid
flowchart TD
    N0["Đầu vào"]
    N1["Chọn mẫu theo tác vụ"]
    N2["Nối prompt"]
    N3["Định tuyến"]
    N4["Chạy song song"]
    N5["Điều phối worker"]
    N6["Đánh giá rồi sửa"]
    N7["Kết quả"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N1 --> N4
    N1 --> N5
    N1 --> N6
    N2 --> N7
    N3 --> N7
    N4 --> N7
    N5 --> N7
    N6 --> N7
```

[Hình PNG · Năm cách điều phối workflow](/api/media/ai-engineering/sections/agent-engineering/assets/12-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/anthropic-workflow-patterns/code/main.py) triển khai năm mẫu với `ScriptedLLM`:

- `prompt_chain(input,steps)` chạy tuần tự.
- `route(input,classifier,handlers)` phân loại và chuyển tiếp.
- `parallel_vote(prompt,n,aggregator)` chạy N lượt rồi tổng hợp.
- `orchestrator_workers(task,workers)` để điều phối chọn worker.
- `evaluator_optimizer(task,proposer,evaluator,max_iter)` lặp đến khi đạt.

```
python3 code/main.py
```

Mỗi mẫu in trace. Phần logic mẫu chỉ khoảng 10–15 dòng mỗi loại, ít hơn nhiều so với toàn bộ framework.

## Sử dụng

Dùng API trực tiếp cho tác vụ đơn giản. Chọn framework khi cần trạng thái bền như LangGraph, cạnh tranh theo actor như AutoGen v0.4 hoặc mẫu vai trò như CrewAI. Claude Agent SDK cung cấp cấu trúc harness tương tự Claude Code nếu cần các cơ chế có sẵn.

## Đóng gói để dùng lại

[`outputs/skill-workflow-picker.md`](/api/resources/ai-engineering/agent-engineering/anthropic-workflow-patterns/outputs/skill-workflow-picker.md) chọn mẫu luồng từ mô tả tác vụ, ghi căn cứ và đường chuyển sang tác nhân nếu workflow chưa đủ.

## Bài tập

1. Thêm ngưỡng tin cậy vào routing. Dưới ngưỡng chuyển sang người. Với hỗ trợ cấp một, chọn mốc nào?
2. Thêm timeout cho `parallel_vote`. Xử lý lời gọi treo và thiếu phiếu ra sao?
3. Sửa `evaluator_optimizer` theo dạng bandit, giữ hai đầu ra tốt nhất xuyên các lượt để kết quả muộn kém không ghi đè.
4. Ghép chaining với routing để mỗi truy vấn chọn một trong ba chuỗi. Đo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* so với một prompt lớn.
5. Vẽ graph của một tính năng production đang dùng và đếm bước. Tác nhân có cải thiện gì ở đây?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Workflow | Luồng định trước | Graph của lời gọi do kỹ sư quản lý |
| Agent | Tác nhân tự điều phối | Mô hình chọn công cụ và bước động |
| Augmented LLM | LLM có khả năng bổ sung | Tìm kiếm, công cụ và bộ nhớ |
| Prompt chaining | Gọi tuần tự | Đầu ra bước N thành đầu vào N+1 |
| Routing | Phân tuyến | Chọn chuỗi hoặc mô hình phụ trách |
| Parallelization | Chạy đồng thời | Tổng hợp các phần hoặc phiếu |
| Orchestrator–workers | Điều phối worker | LLM chọn các chuyên gia theo tác vụ |
| Evaluator–optimizer | Đề xuất và chấm | Lặp sửa tới khi qua tiêu chí |

## Đọc thêm

- Năm mẫu workflow. [Anthropic, Building Effective Agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents)
- Kỹ thuật ngữ cảnh đi kèm. [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Khi nào đồ thị trạng thái đáng chi phí. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- Ứng dụng mẫu điều phối viên và worker vào sản phẩm. [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/planning-htn-and-evolutionary) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/langgraph-stateful-graphs)
