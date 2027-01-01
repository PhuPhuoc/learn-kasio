---
schema: 1
id: end-to-end-research-demo
legacyId: phase-19-capstone-projects/57-end-to-end-research-demo
title: Demo nghiên cứu đầu-cuối
order: 55
numLabel: "57"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 50-53
summary: Một demo là nơi mọi hợp đồng (contract) bạn viết trước đó đều phải ghép
  khít với nhau. Nếu bất kỳ một cái nào rò rỉ, demo là bài học bắt được nó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/57-end-to-end-research-demo/docs/en.md
---

## Mục tiêu học tập

- Nối vòng lặp tự động nghiên cứu từ đầu đến cuối: hạt giống giả thuyết, bộ chạy thí nghiệm, bộ lập lịch, vòng lặp phê bình, bộ viết bài báo.
- Ghép các nguyên thủy từ bốn bài Track D trước đó bằng import Python thuần, không dùng framework.
- Chạy vòng lặp đến khi tự kết thúc và xuất ra một báo cáo demo duy nhất liệt kê đầu ra của từng giai đoạn.
- Giữ demo mang tính xác định để bộ test có thể kiểm chứng hình dạng cuối cùng.
- Xuất ra chế độ lỗi rõ ràng khi hợp đồng của bất kỳ giai đoạn nào bị vỡ, để giai đoạn kế tiếp không chạy với đầu vào hỏng.

![Sơ đồ minh họa](assets/ch-research-pipeline.png)

## Những gì được ghép ở đây

```mermaid
flowchart LR
    Seed[Seed hypotheses] --> Sched[Iteration scheduler]
    Sched --> Exp[Experiment runner]
    Exp --> Bus[Result bus]
    Bus --> Sched
    Bus --> Trig[Paper trigger]
    Trig --> Pick[Best result picker]
    Pick --> Critic[Critic loop]
    Critic --> Writer[Paper writer]
    Writer --> Report[Demo report]
```

Sáu giai đoạn. Hạt giống là danh sách ba giả thuyết. Bộ lập lịch chạy sáu thí nghiệm trên chúng với ba khe song song. Bus báo một hay nhiều trigger viết bài báo. Bộ chọn chọn ra kết quả tốt nhất duy nhất. Vòng lặp phê bình lặp lại trên một bản nháp dựng từ kết quả đó. Bộ viết bài báo xuất ra LaTeX, BibTeX, và manifest cuối cùng.

## Vì sao import, không sao chép

Mỗi bài trước đi kèm một `main.py` với các dataclass và hàm công khai. Demo import chúng bằng cách điều chỉnh `sys.path` tới thư mục cha của từng bài. Đây không phải nối dây framework; đó chính là cách import mà các tệp test trong những bài trước đã dùng.

```mermaid
flowchart TB
    Demo[57: end-to-end demo] --> A[54: PaperWriter]
    Demo --> B[55: CriticLoop]
    Demo --> C[56: IterationScheduler]
    Demo --> Inline[Inline stub: seed and runner]
```

Stub nội tuyến đóng vai trò cho các bài năm mươi đến năm mươi ba: một bộ sinh nhỏ các giả thuyết hạt giống và một hàm phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* đồng bộ. Người dùng có thể thay stub nội tuyến bằng các nguyên thủy thật từ những bài đó chỉ bằng cách điều chỉnh hai import.

## Bảo đảm tính xác định

Demo mang tính xác định ngay từ thiết kế. Bộ chạy thí nghiệm dùng numpy có seed. Bộ chỉnh sửa của vòng lặp phê bình đi qua các chiều cố định theo thứ tự cố định. Bộ sinh văn xuôi của bộ viết bài báo là bản giả lập (mock) từ bài năm mươi tư. Bộ chọn UCB của bộ lập lịch phá vỡ thế hòa theo thứ tự vòng lặp, không theo lựa chọn ngẫu nhiên.

Với cùng một seed, demo xuất ra cùng một báo cáo. Test kiểm chứng tính chất này bằng cách chạy demo hai lần và so sánh manifest.

## Hình dạng báo cáo demo

```mermaid
flowchart TB
    Rep[DemoReport] --> Sch[scheduler_report]
    Rep --> Pick[best_branch and best_reward]
    Rep --> Cri[critic_result]
    Rep --> Pap[paper_manifest]
    Rep --> Term[stop_reason]
```

Mỗi trường đến nguyên văn từ giai đoạn thượng nguồn. Demo không biến đổi đầu ra nào; nó ghép chúng lại. Đó chính là bài kiểm tra mà demo là.

## Xử lý chế độ lỗi

Mỗi giai đoạn hoặc thành công hoặc ném ra một lỗi có kiểu.

```text
Scheduler ........ returns SchedulerReport with stop_reason
                   in {queue_empty, max_experiments, deadline}
Best-result pick . raises NoTriggerError if no paper trigger fired
Critic loop ...... returns LoopResult with status converged or stopped
Paper writer ..... raises PaperValidationError on contract break
```

Lỗi ở bất kỳ giai đoạn nào cũng cắt ngắn demo bằng một ngoại lệ có kiểu. Các test ghim hợp đồng này: `test_no_triggers_raises_typed_error` và `test_best_picker_raises_when_no_triggers` kiểm chứng bộ chọn ném `NoTriggerError` / `BestResultError` khi không nhánh nào kích hoạt trigger, và bộ viết không bao giờ được gọi.

## Bộ chọn kết quả tốt nhất

Bộ lập lịch phát trigger viết bài báo theo từng nhánh. Bộ chọn chọn nhánh có phần thưởng trung bình cao nhất trên tất cả các trigger. Thế hòa được phá theo thứ tự bảng chữ cái của id nhánh để demo mang tính xác định. Bộ chọn là một hàm thuần nhỏ; test ghim nó trên một báo cáo bộ lập lịch cố định.

## Nối vòng lặp phê bình

Vòng lặp phê bình ở bài năm mươi lăm làm việc trên một `MiniPaper`. Demo dựng một `MiniPaper` từ nhánh đã chọn bằng cách điền id nhánh vào phần tóm tắt, gieo hai mục (Introduction và Results), và đặt `originality_tag` từ phần thưởng trung bình của nhánh (cao nếu `>= 0.8`, trung bình nếu `>= 0.6`, thấp nếu còn lại).

Sau đó bộ chỉnh sửa lặp bản nháp tới khi hội tụ. Đầu ra đi vào bộ viết bài báo.

## Nối bộ viết bài báo

Bộ viết bài báo ở bài năm mươi tư làm việc trên hình dạng `Paper` đầy đủ với hình vẽ và tài liệu tham khảo. Demo nâng cấp `MiniPaper` đã hội tụ qua `mini_to_full_paper`, hàm này đính một hình cho nhánh đã chọn và một danh mục tài liệu tham khảo tổng hợp nhỏ dựng từ hợp của các cite key mà vòng lặp phê bình gợi ý. Mọi cite mà demo thêm cũng được thêm vào danh sách tài liệu tham khảo, nên việc kiểm tra hợp lệ đều đạt.

## Cách đọc mã

`code/main.py` định nghĩa `BestResultError`, `NoTriggerError`, `DemoReport`, `pick_best_branch`, `build_mini_paper`, `mini_to_full_paper`, và `run_demo`. Các import ở đầu điều chỉnh `sys.path` một lần và lấy `PaperWriter`, `CriticLoop`, và `IterationScheduler` từ các bài tương ứng.

`code/tests/test_e2e.py` kiểm tra: demo chạy đầu-cuối và xuất báo cáo với đủ năm trường được điền, tính xác định qua hai lần chạy, NoTriggerError khi không nhánh nào vượt ngưỡng, PaperValidationError khi hợp đồng của bộ viết bị vỡ, manifest bài báo chứa hình của nhánh đã chọn, và lý do dừng của bộ lập lịch nằm trong các giá trị kỳ vọng.

## Đi xa hơn

Ba phần mở rộng đáng nối một khi demo đã xanh. Thứ nhất, trạng thái bền: kết quả mỗi giai đoạn ghi vào một kho JSON nhỏ để lần khởi động lại có thể tiếp tục mà không chạy lại các giai đoạn rẻ. Thứ hai, bảng điều khiển: các sự kiện vết từ bộ lập lịch và vòng lặp phê bình hiển thị thành một dòng thời gian duy nhất. Thứ ba, gọi mô hình thật: thay bộ sinh văn xuôi giả lập và bộ phê bình xác định bằng các bản dựa trên mô hình; phần nối dây không đổi.

Nhiệm vụ của demo là chứng minh rằng ghép nối chính là kiến trúc. Năm bài học, bốn import, một báo cáo. Lần tới bạn thêm một giai đoạn, phần nối dây chỉ tăng đúng một dòng.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/iteration-scheduler) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/vision-encoder-patches)
