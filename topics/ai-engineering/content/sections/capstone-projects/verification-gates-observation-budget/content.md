---
schema: 1
id: verification-gates-observation-budget
legacyId: phase-19-capstone-projects/25-verification-gates-observation-budget
title: "Bài capstone 25: Cổng xác minh và ngân sách quan sát"
order: 23
numLabel: "25"
durationMin: 90
type: Xây dựng
language: Python (stdlib)
prereq: "Phase 19 · 20-24 (Track A1: vòng lặp tác nhân , tool registry, kho
  thông điệp, bộ dựng prompt , model router), Phase 14 · 33 (hướng dẫn dưới dạng
  ràng buộc), Phase 14 · 36 (hợp đồng phạm vi), Phase 14 · 38 (cổng xác minh)"
summary: Một harness tác nhân không có tầng xác minh chỉ là một điều ước khoác
  áo măng tô. Bài này xây dựng chuỗi cổng xác định quyết định xem một lời gọi
  công cụ có được phép chạy hay không, tác nhân được phép thấy bao nhiêu đầu ra
  của nó, và khi nào vòng lặp phải dừng vì tác nhân đã đọc quá nhiều. Chuỗi là
  một tổ hợp gồm các cổng nhỏ có tên cộng với một sổ cái quan sát theo dõi từng
  token mà mô hình đã được xem.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/25-verification-gates-observation-budget/docs/en.md
---

## Mục tiêu bài học

- Xây dựng một protocol `VerificationGate` với phương thức `evaluate(call)` xác định.
- Kết hợp các cổng ngân sách, độ mới gần đây, danh sách trắng và regex thành một chuỗi với ngữ nghĩa dừng sớm.
- Theo dõi mọi quan sát thông qua một `ObservationLedger` được đánh khóa theo công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và lượt.
- Từ chối một lời gọi công cụ khi ngân sách quan sát tích lũy sẽ bị vượt.
- Hiển lộ một bản ghi `GateDecision` có cấu trúc mà khả năng quan sát hạ nguồn có thể thu nạp.

## Vấn đề

Khi một harness tác nhân cho phép mô hình gọi công cụ tự do, ba lớp lỗi xuất hiện trong giờ thực dùng đầu tiên.

Lớp đầu là quan sát không giới hạn. Một lệnh grep trên repo 200K dòng đổ nửa triệu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu ra vào lượt kế tiếp. Mô hình thấy một kết quả khớp mỗi kilobyte và phần còn lại của ngữ cảnh bị lãng phí. Hóa đơn token lớn và tác nhân giờ tệ hơn, chứ không phải tốt hơn, trong công việc.

Lớp thứ hai là độ mới gần đây bị cũ. Một tác vụ chạy lâu tích lũy năm mươi lời gọi công cụ. Mô hình đọc lại lần read_file đầu tiên từ lượt ba như thể đó là trạng thái sống. Các chỉnh sửa thực hiện ở lượt bốn mươi bảy không bao giờ xuất hiện vì bộ dựng prompt tuần tự hóa các quan sát sớm nhất trước.

Lớp thứ ba là leo thang quyền (privilege creep). Một tác vụ nghiên cứu bắt đầu bằng cách gọi `web_search`, rồi bằng cách nào đó kết thúc bằng việc chạy `shell` vì mô hình tự bịa ra một tên công cụ và harness mặc định cho phép. Đến lúc có người đọc trace, một tệp rác đang nằm trong /tmp và một lệnh curl đã chạy vào một API riêng tư.

Một cổng xác minh là thành phần harness nói không. Nó không phải một mô hình. Nó không phải một trọng tài. Nó là một hàm xác định của `(call, history, ledger)` trả về ALLOW hoặc DENY kèm lý do. Lý do được ghi log. Mô hình được cho biết. Vòng lặp tiếp tục hoặc dừng.

## Khái niệm

```mermaid
flowchart LR
  Call[tool_call] --> Chain[Gate chain]
  Chain -->|ALLOW| Dispatch[dispatch tool]
  Chain -->|DENY| Reason[reason]
  Reason --> Store[append to message store]
  Reason --> Refusal[increment refusal_count]
  Reason --> Loop[loop continues<br/>or aborts at threshold]
```

Một cổng là bất kỳ thứ gì có phương thức `evaluate(call, ctx) -> GateDecision`. Chuỗi là một danh sách có thứ tự. Việc đánh giá dừng sớm ở lần từ chối đầu tiên. Thứ tự quan trọng: các cổng cấu trúc rẻ chạy trước các cổng đếm token đắt.

Bài này cung cấp bốn cổng:

- `WhitelistGate`. Tên công cụ được phép là một tập hợp tường minh. Bất cứ thứ gì nằm ngoài đều bị từ chối. Đây là cổng rẻ nhất và chạy đầu tiên.
- `RegexGate`. Các đối số công cụ được so khớp với một regex. Hữu ích để từ chối các lời gọi shell có `rm -rf` trong đó, hoặc các lời gọi HTTP tới địa chỉ IP nội bộ. Thuần dựa trên payload của lời gọi.
- `RecencyGate`. Mô hình chỉ thấy các quan sát từ N lượt gần nhất. Các quan sát cũ hơn bị che. Cổng từ chối một lời gọi công cụ mà kết quả của nó sẽ mở rộng một cửa sổ quan sát đã quá cũ.
- `BudgetGate`. Tổng số token mà mô hình đã đọc qua phiên có một mức trần. Khi sổ cái cho biết mức trần đã đạt, mọi lời gọi công cụ tiếp theo đều bị từ chối.

Sổ cái quan sát là phần ghi chép. Mỗi lời gọi công cụ thành công ghi một hàng: tên công cụ, lượt, số token phát ra, tích lũy. Sổ cái trả lời hai câu hỏi: mô hình đã thấy tổng cộng bao nhiêu, và nó đã thấy bao nhiêu của công cụ X. Cổng ngân sách đọc câu hỏi thứ nhất. Một cổng ngân sách theo từng công cụ, mà bạn sẽ viết như bài tập, đọc câu hỏi thứ hai.

![Sơ đồ minh họa](assets/cg-gate-chain.png)

## Kiến trúc

```mermaid
flowchart TD
  Harness[AgentHarness<br/>lessons 20-24] --> Chain[GateChain<br/>WhitelistGate / RegexGate<br/>RecencyGate / BudgetGate]
  Chain -->|ALLOW| Dispatch[tool_dispatch]
  Dispatch --> Result[Tool result]
  Result -->|write| Ledger[ObservationLedger<br/>per-tool count<br/>cumulative]
  Ledger -->|record| Store[MessageStore]
```

Harness hỏi chuỗi. Chuỗi hoặc gật đầu hoặc từ chối. Nếu gật, công cụ chạy, sổ cái tăng, và kết quả được nối vào kho thông điệp. Nếu từ chối, mô hình được trao lời từ chối dưới dạng một thông điệp hệ thống và vòng lặp quyết định có thử lại hay dừng.

## Bạn sẽ xây gì

Phần hiện thực là một tệp `main.py` duy nhất cộng với các bài test.

1. Các dataclass `Observation` và `ToolCall` định nghĩa hình dạng trên đường truyền.
2. `ObservationLedger` ghi các hàng `(turn, tool, tokens)` và trả lời `cumulative()` và `per_tool(name)`.
3. `GateDecision` mang `(allow, reason, gate_name)`.
4. `VerificationGate` là protocol. Mỗi cổng hiện thực `evaluate(call, ctx)`.
5. `GateChain` bọc một danh sách có thứ tự. Nó gọi từng cổng, trả về lần từ chối đầu tiên, hoặc trả về cho phép nếu mọi cổng đều qua.
6. Demo chạy một vòng lặp tác nhân tổng hợp nhỏ. Ba lượt. Lượt thứ ba chạm cổng ngân sách và vòng lặp báo cáo một lời từ chối sạch sẽ với bộ đếm từ chối khác không.

Bộ đếm token cố tình là một heuristic ngốc nghếch `len(text) // 4`. Điểm của bài này là đường ống các cổng, không phải bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))*. Trong production hãy cắm vào một tokenizer *(chú thích: công cụ chia văn bản thành token)* thật.

## Vì sao thứ tự chuỗi quan trọng

Một lần từ chối rẻ hơn một lần cho phép. `WhitelistGate` chạy trong $O(1)$ tra cứu băm. `RegexGate` chạy trong $O(\text{pattern} \cdot \text{argv})$. `RecencyGate` đọc một lát nhỏ của kho thông điệp. `BudgetGate` đọc toàn bộ sổ cái. Bạn sắp chúng theo chi phí tăng dần để một lời gọi bị từ chối dừng sớm trước khi làm công việc đắt đỏ.

Bạn cũng sắp chúng theo bán kính ảnh hưởng. Danh sách trắng là tuyên bố mạnh nhất: công cụ này không nằm trong hợp đồng. Cổng regex tiếp theo: đối số này không nằm trong hợp đồng. Độ mới gần đây đến sau: harness vẫn quan tâm nhưng lời gọi hợp lệ về mặt cấu trúc. Ngân sách đứng cuối bởi theo định nghĩa nó chỉ kích hoạt khi mọi thứ khác đã qua.

## Điều này kết hợp thế nào với phần còn lại của Track A

Các bài trước đã cho bạn vòng lặp, tool registry, kho thông điệp, bộ dựng prompt, và model router. Bài này thêm tầng nằm giữa mô hình và các công cụ. Bài 26 cung cấp hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* mà bộ điều phối giao lời gọi công cụ cho nó sau khi chuỗi cổng nói ALLOW. Bài 27 cung cấp harness đánh giá ghi lại số lần từ chối như một tín hiệu chất lượng. Bài 28 nối các quyết định cổng vào các span OpenTelemetry. Bài 29 khâu tất cả lại thành một coding agent hoạt động được.

## Chạy nó

```bash
cd phases/19-capstone-projects/25-verification-gates-observation-budget
python3 code/main.py
python3 -m pytest code/tests/ -v
```

Demo in ra một dấu vết theo từng lượt bao gồm mọi quyết định cổng và thoát với mã không. Các bài test bao phủ sổ cái, từng cổng riêng lẻ, việc dừng sớm của chuỗi, và vòng lặp tổng hợp end-to-end.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/plan-execute-control-flow) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/sandbox-runner-denylist)
