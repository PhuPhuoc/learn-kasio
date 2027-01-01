---
schema: 1
id: agent-harness-loop-contract
legacyId: phase-19-capstone-projects/20-agent-harness-loop-contract
title: Hợp đồng vòng lặp của khung điều khiển tác nhân
order: 18
numLabel: "20"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 13 bài 01-07, Phase 14 bài 01
summary: Khung điều khiển (harness) chính là tác nhân. Mô hình chỉ là bộ đồng xử
  lý. Bài học này chốt cứng hợp đồng vòng lặp để bạn có thể nối bất kỳ mô hình
  nào vào.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/20-agent-harness-loop-contract/docs/en.md
---

## Mục tiêu học tập
- Đặc tả vòng lặp của khung điều khiển tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* như một máy trạng thái tất định với các chuyển tiếp tường minh.
- Cài đặt mười chủ đề hook vòng đời để người vận hành nối chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*, telemetry và rào chắn (guardrail) vào.
- Định nghĩa hai điểm dừng (pull point) nơi vòng lặp trả quyền điều khiển về bên gọi và tiếp tục với một đầu vào mới.
- Thực thi ngân sách theo phiên (số lượt, số lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, thời gian thực) mà không rò rỉ trạng thái dở dang khi vượt hạn mức.
- Phát ra một luồng có kiểu gồm mười một loại sự kiện để các giao diện và bộ ghi vết phía sau có thể đăng ký theo dõi mà không cần soi trực tiếp vòng lặp.

![Sơ đồ minh họa](assets/cf-loop-contract.png)

## Khung hình

Một tác nhân lập trình chạy không có người trông nom suốt bốn mươi lượt không phải là một vòng lặp trò chuyện. Nó là một máy trạng thái mà người vận hành có thể chặn các nút và kiểm toán các cạnh. Một khi bạn viết hợp đồng xuống giấy, việc hoán đổi mô hình, công cụ hay chính sách không còn là một lần tái cấu trúc. Nó trở thành một lời gọi đăng ký.

Bài học này xây dựng hợp đồng đó. Chúng ta đặt tên cho sáu trạng thái, mười chủ đề hook, hai điểm dừng, mười một loại sự kiện và một phong bì ngân sách. Mọi thứ khác trong khung điều khiển (sổ đăng ký công cụ, vận chuyển JSON-RPC, bộ điều phối, bộ lập kế hoạch) đều cắm vào hình dạng này.

## Các trạng thái

Vòng lặp có sáu trạng thái. Năm trạng thái hoạt động. Một trạng thái kết thúc.

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> PLANNING: run(goal)
    PLANNING --> EXECUTING: plan committed
    EXECUTING --> AWAITING_TOOL: tool_call needed
    AWAITING_TOOL --> REFLECTING: result
    EXECUTING --> REFLECTING: no_tool step done
    REFLECTING --> EXECUTING: next step
    REFLECTING --> PLANNING: replan
    REFLECTING --> DONE: goal_met
    PLANNING --> DONE: no_plan
    DONE --> [*]
```

`IDLE` là điểm vào hợp lệ duy nhất. `DONE` là điểm thoát hợp lệ duy nhất. `AWAITING_TOOL` là trạng thái duy nhất tự nó tạo ra một điểm dừng. Điểm dừng thứ hai, `on_pause`, không phải là một trạng thái: nó phát ra từ bất kỳ trạng thái hoạt động nào khi ngân sách cạn hoặc một hook yêu cầu review. Mọi chuyển tiếp khác đều là nội bộ.

Máy trạng thái là tất định. Cho cùng một nhật ký sự kiện, khung điều khiển vào lại cùng một trạng thái. Đặc tính đó cho phép bạn phát lại các phiên để gỡ lỗi mà không cần gọi lại mô hình.

## Các chủ đề hook

Hook là đường nối của người vận hành vào vòng lặp. Khung điều khiển phát ra mười chủ đề. Mỗi chủ đề nhận bất kỳ số lượng người đăng ký nào. Người đăng ký chạy theo thứ tự đăng ký. Một người đăng ký có thể thay đổi payload, ném lỗi để hủy lượt, hoặc trả về một sentinel để bỏ qua bước tiếp theo.

```text
before_plan         after_plan
before_tool_call    after_tool_call
before_step         after_step
on_error
on_pause
on_budget_exceeded
on_complete
```

Hình dạng này phản chiếu thứ mà Claude Code, Cursor và OpenCode đều hội tụ về từ giữa năm 2025. Các tên mang tính chức năng, không mang thương hiệu. Một hook chặn `rm -rf` nằm ở `before_tool_call`. Một hook gửi một span OpenTelemetry nằm ở `after_step`. Một hook khôi phục một phiên đang tạm dừng nằm ở `on_pause`.

## Các điểm dừng

Vòng lặp trả quyền điều khiển hai lần. Lần đầu ở `AWAITING_TOOL` khi nó không thể tiến thêm nếu chưa có kết quả công cụ. Lần thứ hai ở `on_pause` khi ngân sách cạn hoặc một hook yêu cầu review của con người một cách tường minh.

Một điểm dừng không phải là ngoại lệ. Nó là một lệnh trả về. Bên gọi kiểm tra trạng thái khung điều khiển, lấy bất cứ thứ gì khung điều khiển yêu cầu, rồi gọi `resume(payload)`. Khung điều khiển tiếp tục từ nơi nó đã dừng. Đây là cùng hình dạng với một generator trong Python. Cách vận chuyển qua điểm dừng là do bạn chọn. Trong TUI đó là một lần nhấn phím. Qua MCP đó là `tools/call`. Qua hàng đợi đó là một lần hỏi job.

## Luồng sự kiện

Vòng lặp nối các sự kiện vào một luồng có kiểu tại những điểm cụ thể trong hợp đồng. Luồng chỉ cho phép nối thêm (append-only) và người đăng ký có thể phát lại từ bất kỳ vị trí (offset) nào. Mười một loại sự kiện được cài đặt là:

- `session.start` — phát một lần khi `run(goal)` được gọi
- `plan.draft` — phát khi bộ lập kế hoạch trả về một bản kế hoạch nháp
- `plan.commit` — phát sau khi bản nháp được chốt thành kế hoạch đang hoạt động
- `step.start` — phát ở đầu mỗi bước thực thi
- `step.end` — phát ở cuối mỗi bước thực thi
- `tool.call` — phát khi một bước cần công cụ trả quyền điều khiển về bên gọi
- `tool.result` — phát khi tiếp tục với một kết quả công cụ
- `tool.error` — phát khi tiếp tục với một lỗi hoặc khi một hook hủy lời gọi
- `budget.warn` — phát khi chạm một giới hạn ngân sách
- `session.pause` — phát khi vòng lặp dừng ở một điểm tạm dừng (ngân sách hoặc hook)
- `session.complete` — phát một lần khi vòng lặp đạt `DONE`

Các sự kiện không nhân bản payload của hook. Hook mang tính mệnh lệnh (thay đổi, hủy). Sự kiện mang tính quan sát (ghi lại, gửi đi). Hãy coi chúng là trực giao.

## Phong bì ngân sách

Một phiên mang ba giới hạn. Số lượt, số lời gọi công cụ, số giây thời gian thực. Mỗi lượt tăng số lượt lên một. Mỗi lời gọi công cụ tăng số lời gọi công cụ lên một. Thời gian thực được kiểm tra ở mọi chuyển tiếp trạng thái. Khi bất kỳ giới hạn nào bị chạm, vòng lặp phát `on_budget_exceeded`, phát `budget.warn`, rồi chuyển sang `IDLE` với lý do vượt ngân sách ở điểm dừng tiếp theo.

Ngân sách không phải công tắc ngắt. Nó là một lần nhả quyền. Bên gọi quyết định có gia hạn ngân sách và tiếp tục hay đóng phiên lại.

## Bài học này không làm gì

Nó không gọi mô hình. Nó không đăng ký công cụ thật. Nó không cài đặt phần vận chuyển. Đó là bốn bài học tiếp theo. Bài học này chốt cứng hợp đồng để bốn bài tiếp theo có thể cắm vào mà không phải viết lại.

Bộ lập kế hoạch tất định trong `main.py` chỉ là bản thay thế. Nó trả về một kế hoạch hardcode gồm ba bước, trong đó hai bước cần kết quả công cụ. Trọng tâm là vòng lặp, không phải kế hoạch.

## Cách đọc mã

`HarnessLoop` là lớp chính. Nó giữ trạng thái, phát hook, phát sự kiện. `Budget` theo dõi các giới hạn. `Event` là phong bì có kiểu trên luồng. `HookRegistry` là bảng điều phối (dispatch table). `_transition` là hàm duy nhất thay đổi trạng thái, nên các bất biến của máy trạng thái nằm ở một chỗ.

Hãy đọc `main.py` từ trên xuống dưới. Sau đó đọc `code/tests/test_loop.py`. Các test chốt cứng từng chuyển tiếp và từng thứ tự phát hook.

## Đi xa hơn

Phần khó nhất khi xây dựng một khung điều khiển trong môi trường sản xuất không phải là máy trạng thái. Đó là làm cho hợp đồng có thể thực thi được. Hợp đồng phải sống sót qua một lần tải lại nóng (hot reload) của bộ lập kế hoạch. Nó phải sống sót qua một công cụ trả về JSON hỏng. Nó phải sống sót qua một hook ném lỗi trong `before_tool_call` ở hai phần ba chặng đường của một phiên bốn mươi lượt. Các test trong bài học này luyện những chế độ thất bại đó. Hãy chạy chúng. Hãy phá chúng. Hãy thêm các trường hợp.

Bài học tiếp theo thêm sổ đăng ký công cụ. Sau đó là phần vận chuyển JSON-RPC. Sau đó là bộ điều phối. Đến bài học thứ hai mươi bốn, vòng lặp trong tệp này sẽ chạy một kế hoạch thật với các công cụ thật và ngân sách thật được thực thi.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/personal-ai-tutor) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/tool-registry-schema-validation)
