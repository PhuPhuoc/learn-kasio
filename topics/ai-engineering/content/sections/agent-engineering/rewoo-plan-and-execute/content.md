---
schema: 1
id: rewoo-plan-and-execute
legacyId: phase-14-agent-engineering/02-rewoo-plan-and-execute
title: "ReWOO và Plan-and-Execute: tách lập kế hoạch khỏi thực thi"
order: 2
numLabel: "02"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01, Phase 14.
summary: ReAct xen suy luận với hành động trong một luồng. ReWOO lập toàn bộ kế
  hoạch trước rồi mới thực thi. Bài báo đo mức dùng token giảm khoảng năm lần và
  độ chính xác tăng 4 điểm phần trăm trên HotpotQA. Có thể chưng cất planner
  xuống mô hình 7B. Plan-and-Execute tổng quát hóa mẫu này và Plan-and-Act mở
  rộng sang điều hướng web.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md
---

## Mục tiêu học tập

- Giải thích vì sao tách Planner, Worker và Solver giúp tiết kiệm token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và xử lý lỗi rõ hơn vòng ReAct xen kẽ.
- Viết DAG kế hoạch, trình thực thi theo phụ thuộc và solver ghép đầu ra worker bằng thư viện chuẩn.
- Dựa vào năm mẫu workflow của Anthropic để chọn lập kế hoạch trước hay dùng ReAct xen kẽ.
- Nhận biết khi tác vụ web hoặc di động dài cần dữ liệu kế hoạch tổng hợp theo Plan-and-Act.

## Vấn đề

Vòng suy luận, hành động và quan sát của ReAct đơn giản và linh hoạt. Mỗi lần gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* lại cần toàn bộ ngữ cảnh trước đó, gồm các bước suy luận trước. Tổng lượng token theo số bước có thể tăng bậc hai. Nếu công cụ hỏng giữa vòng, mô hình phải suy ra lại kế hoạch từ quan sát lỗi.

ReWOO (Xu và cộng sự, arXiv:2305.18323, tháng 5/2023) chọn lập trọn kế hoạch trước, thu bằng chứng song song rồi tổng hợp. Mô hình được gọi một lần để lập kế hoạch, công cụ được gọi N lần, có thể song song, rồi mô hình được gọi một lần để giải. Kế hoạch tĩnh giảm khả năng thích ứng nhưng tăng hiệu quả token và giúp nhìn rõ nguồn lỗi.

## Khái niệm

### Ba vai trò

```
Planner:  user_question -> [plan_dag]
Workers:  [plan_dag]     -> [evidence]        (tool calls, possibly parallel)
Solver:   user_question, plan_dag, evidence -> final_answer
```

Planner lập DAG. Mỗi nút nêu tên công cụ, đối số và nút trước mà nó phụ thuộc, qua tham chiếu như `#E1` hoặc `#E2`. Các Worker thực thi theo thứ tự topo. Solver ghép kết quả.

### Vì sao tiết kiệm khoảng năm lần token

Độ dài prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* ReAct tăng tuyến tính theo số bước. Ở bước 10, prompt đã chứa suy luận, hành động và quan sát của các lượt trước, đồng thời lặp lại nội dung đầu vào gốc ở từng bước trung gian.

ReWOO dùng một prompt lập kế hoạch lớn, N đầu vào worker nhỏ chỉ mang lời gọi công cụ, và một prompt cho solver. Trên HotpotQA, bài báo đo khoảng một phần năm số token, đồng thời tăng 4 điểm phần trăm độ chính xác.

### Vì sao dễ cô lập lỗi

Nếu bước công cụ thứ ba lỗi trong ReAct, mô hình phải xử lý ngay trong luồng. Trong ReWOO, worker thứ ba trả chuỗi lỗi. Solver thấy lỗi cạnh kế hoạch gốc và các kết quả còn lại, nhờ đó có thể trả kết quả từng phần. Bạn xác định được nút lỗi thay vì phải dò toàn bộ lượt.

### Chưng cất planner

Vì planner chưa xem quan sát, có thể fine-tune mô hình 7B bằng kế hoạch do mô hình giáo viên 175B sinh. Planner nhỏ xử lý phần lập kế hoạch mà không phải gọi giáo viên ở inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)*. Nhiều hệ thống tách planner và executor với kích cỡ mô hình khác nhau.

### Plan-and-Execute năm 2023

Bài của LangChain tháng 8/2023 tổng quát hóa ReWOO thành mẫu Plan-and-Execute. Planner phát bản danh sách bước, executor chạy và replanner tùy chọn điều chỉnh sau khi nhận kết quả. Việc đưa quan sát vào lúc lập lại kế hoạch làm mẫu này gần ReAct hơn, đồng thời giữ một phần tiết kiệm token.

### Plan-and-Act của Erdogan và cộng sự

Plan-and-Act (arXiv:2503.09572, ICML 2025) mở rộng sang tác vụ web và di động kéo dài. Đóng góp chính là dữ liệu kế hoạch tổng hợp. Một generator tạo quỹ đạo đã gắn nhãn có kế hoạch tường minh để fine-tune planner tiếp tục làm việc qua 30–50 bước trên tác vụ kiểu WebArena, nơi một quỹ đạo ReAct đơn dễ mất tính nhất quán.

### Chọn mẫu theo tác vụ

| Mẫu | Khi dùng |
|---|---|
| ReAct | Tác vụ ngắn, môi trường lạ, thường phải phản ứng với ngoại lệ |
| ReWOO | Tác vụ có cấu trúc, biết công cụ, cần giảm token, bằng chứng thu được song song |
| Plan-and-Execute | Cần dựa kế hoạch ban đầu nhưng điều chỉnh sau một phần kết quả |
| Plan-and-Act | Web, mobile hoặc computer use dài hơn khoảng 30 bước |
| Tree of Thoughts | Chi phí tìm kiếm nhiều nhánh xứng đáng với lợi ích (bài 04) |

Anthropic (tháng 12/2024) khuyên bắt đầu từ cấu trúc đơn giản nhất. Một lời gọi rồi tóm tắt chưa cần ReWOO. Nghiên cứu 40 bước có thể cần tách phần kế hoạch và thực thi.

```mermaid
flowchart TD
    N0["Yêu cầu"]
    N1["Planner"]
    N2["DAG"]
    N3["E1 tìm thủ đô"]
    N4["E2 tra dân số"]
    N5["Solver"]
    N6["Câu trả lời"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N3 --> N5
    N4 --> N5
    N5 --> N6
```

[Hình PNG · ReWOO: lập kế hoạch trước, thu bằng chứng sau](/api/media/ai-engineering/sections/agent-engineering/assets/02-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/rewoo-plan-and-execute/code/main.py) minh họa ReWOO:

- `Planner` là chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* theo kịch bản, chuyển prompt thành DAG.
- `Worker` chuyển lời gọi từng nút qua danh mục công cụ.
- `Solver` đọc các bằng chứng để ghép câu trả lời.
- Bước giải phụ thuộc thay `#E1` và các tham chiếu khác bằng đầu ra worker trước đó.

Demo trả lời “Dân số của thủ đô nước Pháp là bao nhiêu, làm tròn theo triệu?” Trước tiên tìm thủ đô, kế tiếp tra dân số, rồi tổng hợp.

```
python3 code/main.py
```

Bản ghi cho thấy kế hoạch đầy đủ trước, sau đó là các kết quả worker và bước ghép của solver. So chi phí token dựa trên số ký tự ước lượng được in trong demo với cách chạy xen kẽ theo ReAct. ReWOO có lợi cho tác vụ có cấu trúc như ví dụ này.

## Sử dụng

LangGraph trình bày Plan-and-Execute dưới dạng recipe, dùng `create_react_agent` cho ReAct và graph tùy chỉnh cho kế hoạch–thực thi. CrewAI Flows cho định nghĩa tác vụ trước và chạy theo DAG. Phần sinh dữ liệu huấn luyện của Plan-and-Act chủ yếu thuộc nghiên cứu. DAG kế hoạch tường minh đã được dùng trong runtime như LangGraph và CrewAI Flows.

## Đóng gói để dùng lại

[`outputs/skill-rewoo-planner.md`](/api/resources/ai-engineering/agent-engineering/rewoo-plan-and-execute/outputs/skill-rewoo-planner.md) sinh DAG từ yêu cầu và danh mục công cụ. Nó xác thực không có chu trình, mọi tham chiếu phân giải được và công cụ đều tồn tại, rồi mới chuyển cho executor.

## Bài tập

1. Cho các nút kế hoạch độc lập chạy song song. DAG sáu nút có hai nhóm song song sẽ được lợi gì?
2. Thêm nút replanner chạy nếu bất kỳ worker nào trả lỗi. Thay đổi nhỏ nhất để ReWOO thành Plan-and-Execute là gì?
3. Dùng mô hình nhỏ cỡ 7B làm `Planner` và giữ `Solver` ở mô hình mạnh. So chất lượng đầu cuối. Cách chia này thất bại ở đâu?
4. Đọc mục 4 của bài ReWOO về chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* planner. Mô tả cách tái hiện kết quả 175B sang 7B. Cần dữ liệu huấn luyện gì và chấm chất lượng kế hoạch thế nào?
5. Chuyển demo sang quỹ đạo Plan-and-Act dùng kế hoạch dạng chuỗi. Cân nhắc gì thay đổi khi chuyển từ DAG?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa trong bài |
|---|---|---|
| ReWOO | Reasoning without observations | Lập kế hoạch trước khi biết quan sát, thu bằng chứng rồi giải |
| Plan-and-Execute | Mẫu lập kế hoạch và thực thi của LangChain | Kiểu ReWOO có thể lập lại kế hoạch sau bước chạy |
| Plan-and-Act | Plan-and-execute mở rộng | Planner và executor tách riêng, huấn luyện bằng dữ liệu kế hoạch tổng hợp cho tác vụ dài |
| Evidence reference | `#E1`, `#E2`, … | Chỗ giữ cho đầu ra worker trước, thay khi chạy nút |
| Planner distillation | Planner nhỏ | Fine-tune mô hình nhỏ từ kế hoạch của giáo viên lớn |
| Token efficiency | Ít chi phí token hơn | Bài báo đo khoảng một phần năm số token ReAct trên HotpotQA |
| DAG executor | Điều phối topo | Chạy nút theo thứ tự phụ thuộc, có thể song song cùng tầng |

## Đọc thêm

- Bài báo nền tảng của ReWOO. [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- Planner và executor ở quy mô lớn, dùng kế hoạch tổng hợp. [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- Hướng dẫn triển khai bằng framework. [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- Chọn mẫu đơn giản nhất đáp ứng tác vụ. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/the-agent-loop) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/reflexion-verbal-rl)
