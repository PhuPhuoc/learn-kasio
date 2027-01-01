---
schema: 1
id: iteration-scheduler
legacyId: phase-19-capstone-projects/56-iteration-scheduler
title: Bộ lập lịch vòng lặp
order: 54
numLabel: "56"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 50-53
summary: Một vòng lặp nghiên cứu mà không có bộ lập lịch chỉ là một hàng đợi với
  ảo tưởng. Bộ lập lịch là nơi vòng lặp quyết định dừng khám phá điều gì, và
  chính quyết định đó là toàn bộ cuộc chơi.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/56-iteration-scheduler/docs/en.md
---

## Mục tiêu học tập

- Mô hình hóa quy trình nghiên cứu thành hàng đợi giả thuyết cấp cho các khe thí nghiệm song song, nơi kết quả được gom trở lại.
- Chạy nhiều thí nghiệm đồng thời bằng asyncio để bộ lập lịch giữ mọi khe luôn bận rộn.
- Chấm điểm từng nhánh giả thuyết bằng UCB để bộ lập lịch cắt tỉa các nhánh hiệu suất thấp mà không từ bỏ việc khám phá.
- Phân phối kết quả đã xong cho giai đoạn viết bài báo và giai đoạn xếp hàng lại để một nhánh hiệu suất cao sinh ra các giả thuyết tiếp nối.
- Xuất ra vết từng vòng lặp với điểm từng nhánh, mức chiếm dụng khe, và các quyết định cắt tỉa.

![Sơ đồ minh họa](assets/ch-ucb-scheduler.png)

## Vì sao cần bộ lập lịch, không chỉ danh sách việc

Một danh sách việc phẳng chạy các công việc theo thứ tự nộp. Điều đó ổn khi mỗi công việc độc lập. Nghiên cứu thì không độc lập: một phát hiện từ thí nghiệm ba làm thay đổi độ ưu tiên của thí nghiệm bốn và năm. Một bộ lập lịch đọc kết quả gom về rồi sắp xếp lại hàng đợi sẽ làm được nhiều công việc hữu ích hơn trên mỗi đơn vị tính toán.

Lựa chọn thiết kế thú vị là luật chấm điểm. Bộ chấm điểm tham lam luôn chọn kẻ đang dẫn đầu và không bao giờ khám phá. Bộ chấm điểm đồng đều không bao giờ khai thác. UCB (cận tin cậy trên) là con đường ở giữa: khai thác nhánh dẫn đầu trong khi vẫn dành năng lực cho các nhánh đã thử ít hơn.

## Hình dạng hệ thống

```mermaid
flowchart LR
    Queue[Hypothesis queue] --> Sched[Scheduler]
    Sched --> Slot1[Slot 1]
    Sched --> Slot2[Slot 2]
    Sched --> Slot3[Slot 3]
    Slot1 --> Bus[Result bus]
    Slot2 --> Bus
    Slot3 --> Bus
    Bus --> Score[UCB scorer]
    Score --> Queue
    Bus --> Paper[Paper write fan-out]
```

Hàng đợi chứa các giả thuyết. Bộ lập lịch chọn giả thuyết có UCB cao nhất khi một khe trống. Mỗi khe chạy một thí nghiệm bất đồng bộ. Các thí nghiệm đã xong đưa kết quả lên bus. Bus cập nhật thống kê UCB cho nhánh gốc và phân phối tới giai đoạn viết bài báo khi hiệu suất của một nhánh vượt ngưỡng.

## Hình dạng Giả thuyết

```mermaid
flowchart TB
    Hyp[Hypothesis] --> Id[id]
    Hyp --> Branch[branch id]
    Hyp --> Payload[payload dict]
    Hyp --> Stats[runs and reward sum]
    Stats --> Runs[runs int]
    Stats --> Sum[reward sum float]
```

`branch` là khóa cho thống kê UCB. Nhiều giả thuyết có thể dùng chung một nhánh (nhánh là hướng nghiên cứu; giả thuyết là một lần thử trong hướng đó). `runs` là số thí nghiệm đã hoàn tất cho nhánh đó, `reward_sum` là phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* tích lũy. UCB đọc cả hai.

## Chấm điểm UCB

Công thức UCB dùng trong bài này là UCB1 kinh điển.

```math
\text{ucb}(\text{branch}) = \text{mean\_reward}(\text{branch}) + c \sqrt{ \frac{\ln(\text{total\_runs})}{\text{runs}(\text{branch})} }
```

`total_runs` là số thí nghiệm đã hoàn tất trên mọi nhánh. `c` là trọng số khám phá; bài học mặc định dùng `sqrt(2)`. Một nhánh chưa chạy lần nào nhận `+inf` nên các nhánh chưa thử luôn được lập lịch trước. Một nhánh có phần thưởng trung bình cao giữ điểm cao cho tới khi các nhánh khác đuổi kịp; một nhánh chạy nhiều lần mà phần thưởng không đáng kể sẽ bị các lựa chọn chạy ít hơn vượt mặt.

Cổng cắt tỉa tách biệt với bộ chọn. Cắt tỉa loại một nhánh khỏi lịch lập trong tương lai khi phần thưởng trung bình của nó rơi xuống dưới một mức sàn tuyệt đối (mặc định `0.2`) sau ít nhất `prune_after_runs` lần thử (mặc định `3`). Điều này giữ hàng đợi có giới hạn.

## Các khe song song với asyncio

Bộ lập lịch điều khiển thí nghiệm bằng `asyncio.create_task`. Mỗi task chạy bộ chạy thí nghiệm (một callable `async def`) trả về một `Result`. Vòng lặp chính chờ tập task đang chạy bằng `asyncio.wait(..., return_when=asyncio.FIRST_COMPLETED)` và kích hoạt cập nhật điểm mỗi khi có task hoàn tất.

```mermaid
sequenceDiagram
    autonumber
    participant S as Scheduler
    participant Q as Hypothesis queue
    participant R as Experiment runner
    participant T as In-flight tasks
    S->>Q: pop highest UCB
    S->>R: create_task(run(hypothesis))
    R-->>T: Result (task completes)
    S->>T: await wait(FIRST_COMPLETED)
    S->>S: update UCB stats
    S->>Q: re-queue follow-ups
```

Ba khe chạy đồng thời. Vòng lặp chính không bao giờ chặn trên một thí nghiệm duy nhất. Bộ lập lịch tiếp tục khởi động task mới ngay khi một khe trống, cho tới khi cả hàng đợi rỗng và không còn task nào đang chạy.

## Phân phối: kích hoạt viết bài báo

Khi phần thưởng trung bình của một nhánh vượt `paper_threshold` (mặc định `0.7`) và nhánh đó chưa tạo ra bài báo nào, bộ lập lịch phân phối một sự kiện `paper.trigger` vào danh sách đầu ra. Ở phía sau, bộ viết bài báo từ bài năm mươi tư sẽ đón nhận sự kiện này. Trong bài này, trigger được ghi lại thành một danh sách để test có thể kiểm chứng.

## Phân phối: các giả thuyết tiếp nối

Khi một kết quả hiệu suất cao đến nơi, bộ lập lịch có thể gọi `expander` do người dùng cung cấp để tạo ra một hay nhiều giả thuyết tiếp nối trên cùng nhánh. Expander là hàm thuần từ `Result` sang `list[Hypothesis]`. Bài học đi kèm một expander mang tính xác định, tạo hai giả thuyết tiếp nối cho bất kỳ kết quả nào có phần thưởng vượt ngưỡng viết bài báo.

## Ngân sách

Hai ngân sách bảo vệ bộ lập lịch khỏi các vòng lặp mất kiểm soát.

```text
max_experiments    : total count of experiments run across all branches
max_seconds        : wall-clock cap (asyncio time)
```

Khi một trong hai kích hoạt, bộ lập lịch ngừng lập lịch task mới, chờ các task đang chạy xong, rồi trả về vết cuối cùng. Vết bao gồm một `stop_reason`.

## Vết và báo cáo cuối cùng

Mỗi quyết định lập lịch (chọn, phát, kết quả, cắt tỉa, phân phối) phát ra một sự kiện. Báo cáo cuối cùng tóm tắt thống kê từng nhánh, tổng số lần chạy, tổng thời gian thực, và các trigger viết bài báo đã kích hoạt. Bài tiếp theo, demo đầu-cuối, đọc báo cáo này để điều khiển bộ viết bài báo.

## Cách đọc mã

`code/main.py` định nghĩa `Hypothesis`, `Result`, `BranchStats`, `IterationScheduler`, và một factory `make_deterministic_runner` trả về bộ chạy thí nghiệm asyncio với phần thưởng có thể dự đoán trước. Bộ chạy ngủ một khoảng `delay_ms` cố định (mặc định `5ms`) để tính đồng thời có thể quan sát được.

`code/tests/test_scheduler.py` kiểm tra: UCB chọn các nhánh chưa thử trước, mức chiếm dụng khe song song, trigger viết bài báo khi vượt ngưỡng, cắt tỉa nhánh sau các lần thử hiệu suất thấp, phân phối giả thuyết tiếp nối, và thoát theo ngân sách (cả số thí nghiệm lẫn thời gian thực).

## Đi xa hơn

Ba phần mở rộng mà một bản triển khai thật sẽ muốn có. Thứ nhất, lưu thống kê UCB qua các phiên: thống kê hiện tại nằm trong bộ nhớ; một bộ lập lịch thật sẽ lưu điểm lưu (checkpoint) chúng để lần khởi động lại vẫn giữ ngân sách khám phá đã tiêu. Thứ hai, chấm điểm đa mục tiêu: thay vì một phần thưởng vô hướng, mỗi kết quả phát ra một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* và UCB trở thành bộ chọn kiểu Pareto. Thứ ba, bandit theo ngữ cảnh: bộ chọn dựa trên đặc trưng của giả thuyết (độ dài, độ phức tạp) để các giả thuyết tương tự chia sẻ việc khám phá.

Bộ lập lịch là nơi nghiên cứu trở nên nhiều hơn một danh sách việc. Khi UCB đã được nối và các khe chạy song song, mọi cải tiến khác đều ghép thêm lên trên.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/critic-loop) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-research-demo)
