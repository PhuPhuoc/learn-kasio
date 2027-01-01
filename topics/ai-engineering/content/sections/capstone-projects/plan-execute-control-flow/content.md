---
schema: 1
id: plan-execute-control-flow
legacyId: phase-19-capstone-projects/24-plan-execute-control-flow
title: Luồng điều khiển Plan-Execute
order: 22
numLabel: "24"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 13 bài 01-07, Phase 14 bài 01
summary: Một kế hoạch không chịu nổi thất bại là một script. Một script biết lập
  kế hoạch lại là một tác nhân. Hãy xây bộ lập kế hoạch lại trước.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/24-plan-execute-control-flow/docs/en.md
---

## Mục tiêu bài học
- Biểu diễn một kế hoạch dưới dạng danh sách có thứ tự gồm các bước có kiểu để bộ thực thi có thể suy luận về tiến độ và kết quả.
- Thực thi các bước tuần tự với việc chuyển giao thất bại có kiểm soát trở lại bộ lập kế hoạch.
- Lập kế hoạch lại từ con trỏ hiện tại với lỗi trước đó trong ngữ cảnh để kế hoạch tiếp theo có đủ thông tin.
- Phát ra một diff kế hoạch ở mỗi lần sửa đổi để một tracer hay giao diện phía sau có thể cho thấy vì sao kế hoạch đã thay đổi.
- Thực thi hai ngân sách: một trần cứng cho số bước và một trần cứng cho số lần lập kế hoạch lại.

![Sơ đồ minh họa](assets/cg-plan-replan.png)

## Lập kế hoạch và thực thi, không phải chain-of-thought

Một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* chain-of-thought phát token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và để vòng lặp đoán xem lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* kết thúc ở đâu. Một tác nhân plan-and-execute phát trước một kế hoạch có cấu trúc, rồi thực thi từng bước một cách xác định. Kế hoạch là dữ liệu mà harness có thể soi xét. Việc thực thi là harness chạy dữ liệu đó qua một bộ điều phối.

Hai mảnh. Một bộ lập kế hoạch tạo ra kế hoạch. Một bộ thực thi chạy kế hoạch. Phần thú vị là điều xảy ra khi bộ thực thi gặp thất bại. Ba lựa chọn:

```text
1. Abort         (return failed, surface the error)
2. Skip          (mark step failed, continue with the rest)
3. Replan        (hand the error to the planner, get a new plan from the cursor)
```

Lập kế hoạch lại là lựa chọn biến một script thành một tác nhân.

## Hình dạng Step

```text
Step
  id              : int           (monotonic within a plan revision)
  tool_name       : str
  args            : dict
  expected_outcome: str           (planner's stated success condition)
  result          : Any | None
  error           : str | None
```

`expected_outcome` là một câu ngắn mà bộ lập kế hoạch phát ra cùng với bước. Nó không được bộ thực thi cưỡng chế. Nó dùng cho hai việc: bộ lập kế hoạch lại đọc nó khi sửa kế hoạch; luồng sự kiện phát nó ra để một tracer có thể hiển thị "bước này lẽ ra phải làm X."

## Hình dạng planner

```python
def planner(goal: str, history: list[Step], last_error: str | None) -> list[Step]:
    ...
```

Một hàm thuần. `goal` là mục tiêu của người dùng. `history` là các bước đã thực thi (đã điền kết quả và lỗi). `last_error` là None ở lần gọi đầu tiên và là thông báo lỗi gần nhất ở mọi lần gọi tiếp theo. Planner trả về kế hoạch tiếp theo bắt đầu từ con trỏ.

Planner không biết về bộ thực thi. Nó không biết về các lần thử lại. Nó không biết về timeout. Nó tạo ra một kế hoạch. Chỉ vậy thôi.

## Bộ thực thi

Bộ thực thi là một máy trạng thái nhỏ. Mỗi bước chạy qua bộ điều phối. Kết quả là một trong ba thứ: thành công, thất bại-có-thể-lập-lại, thất-bại-nghiêm-trọng. Thất bại có thể lập lại được giao trả cho planner. Thất bại nghiêm trọng (vượt ngân sách, chạm trần lập kế hoạch lại) trả về một kết quả phiên `FAILED`.

```mermaid
stateDiagram-v2
    [*] --> EXEC
    EXEC --> NEXT: success
    NEXT --> EXEC: n+1 < len(plan)
    NEXT --> DONE: n+1 == len(plan)
    EXEC --> REPLAN: failure
    REPLAN --> EXEC: new plan, replans_used < max_replans
    REPLAN --> FAILED: replans_used >= max_replans
    FAILED --> [*]
    DONE --> [*]
```

## Diff kế hoạch khi sửa đổi

Khi planner trả về một kế hoạch mới sau một thất bại, bộ thực thi phát một sự kiện `plan.diff` với ba trường.

```text
removed: list of step ids that were in the old plan and are not in the new
added  : list of step ids in the new plan that were not in the old
revised: list of step ids whose tool_name or args changed
```

Một tracer hay giao diện có thể hiển thị điều này dưới dạng gạch ngang trên các bước bị xóa và tô sáng các bước được thêm. Điểm mấu chốt không phải là định dạng diff. Điểm mấu chốt là việc sửa đổi là một sự kiện nhìn thấy được, không phải một lần viết lại âm thầm.

## Hai ngân sách, đều cứng

`max_steps` giới hạn tổng số lần thực thi bước trên toàn phiên, kể cả các lần lập kế hoạch lại. Mặc định là mười hai. Các lần thử thất bại cũng được tính. Một kế hoạch năm bước thất bại ở bước cuối đã tiêu năm lần thực thi. Nếu mỗi lần lập kế hoạch lại thử lại bước đó và thêm ba bước mới, và bước cuối của lần sửa đổi đầu tiên lại thất bại, số lần đếm là chín, và lần sửa đổi thứ hai cần thêm bốn: mười ba. Bộ thực thi chạy lần thứ mười hai, từ chối lần thứ mười ba, và trả về FAILED với lý do `step_budget`.

`max_replans` giới hạn số lần planner được gọi sau kế hoạch đầu tiên. Mặc định là năm. Đây là giới hạn quan trọng hơn. Một planner trả về cùng một kế hoạch hỏng năm lần liên tiếp nếu không có giới hạn này sẽ lặp cho đến khi ngân sách bước bắt được nó. Giới hạn số lần lập kế hoạch lại giúp thất bại đến nhanh hơn và lý do rõ ràng hơn.

## Planner xác định trong bài này

Chúng ta không gọi mô hình nào trong bài này. Bài học cung cấp một planner xác định chọn kế hoạch dựa trên `last_error`.

```text
last_error is None    -> emit a four-step plan
last_error matches X  -> emit a three-step plan that routes around X
last_error matches Y  -> emit a two-step plan that gives up gracefully
otherwise             -> return [] (signals nothing to replan)
```

Điều này đủ để kiểm tra hành vi của bộ thực thi trên mọi đường chuyển trạng thái: thành công, lập kế hoạch lại một lần, lập kế hoạch lại hai lần, cạn lượt lập kế hoạch lại, và cạn ngân sách bước.

## Hình dạng kết quả

```text
SessionResult
  status      : "completed" | "failed"
  reason      : str     ("goal_met" | "step_budget" | "replan_budget" | "no_plan")
  history     : list[Step]
  revisions   : list[PlanDiff]
  events      : list[Event]
```

Vòng lặp harness từ bài hai mươi có thể đọc trực tiếp kết quả này. Bộ điều phối từ bài hai mươi ba là thứ thực thi từng bước. Registry từ bài hai mươi mốt kiểm tra đối số của từng bước. Transport từ bài hai mươi hai sẽ hiển lộ toàn bộ luồng này qua JSON-RPC cho một model client.

## Cách đọc mã nguồn

`code/main.py` định nghĩa `PlanExecuteAgent`, `Step`, `PlanDiff`, `SessionResult`, và planner xác định. Bộ thực thi là một phương thức `run(goal)` duy nhất trả về một `SessionResult`. Diff kế hoạch được tính bằng cách so sánh các id bước và các cặp `(tool_name, args)`.

`code/tests/test_agent.py` bao phủ một chuỗi thành công tuyến tính, một thất bại giữa kế hoạch được lập lại một lần, việc cạn lượt lập kế hoạch lại trả về `failed:replan_budget`, cạn ngân sách bước, và định dạng sự kiện plan-diff.

## Đi xa hơn

Hai phần mở rộng bạn sẽ muốn khi nối điều này vào một mô hình thật. Thứ nhất, lưu đệm kế hoạch từng phần: khi một kế hoạch thành công ở ba trong sáu bước đầu rồi thất bại, bạn không muốn chạy lại ba bước đầu. Bộ thực thi vốn đã giữ lịch sử; planner chỉ cần đọc nó. Thứ hai, các nhánh song song: bộ thực thi hiện tại hoàn toàn tuần tự. Một planner phát ra một nhánh độc lập (`gather_step` thay vì `next_step`) có thể chạy hai lời gọi công cụ song song qua bộ điều phối.

Cả hai đều thêm độ phức tạp thật sự. Cả hai đều dễ thêm hơn khi bộ thực thi tuyến tính đã được cố định. Đó chính là điều bài này làm.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/function-call-dispatcher) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/verification-gates-observation-budget)
