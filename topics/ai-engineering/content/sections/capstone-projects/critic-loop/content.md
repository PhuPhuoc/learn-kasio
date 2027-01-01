---
schema: 1
id: critic-loop
legacyId: phase-19-capstone-projects/55-critic-loop
title: Vòng lặp phê bình
order: 53
numLabel: "55"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 bài 50-53
summary: Một nhà phê bình trả lời "trông ổn" ngay lần đầu là hỏng. Một nhà phê
  bình luôn trả lời "cần sửa" cũng là hỏng. Nhà phê bình đáng giá là cái hội tụ,
  và bạn phải kỹ thuật hóa sự hội tụ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/55-critic-loop/docs/en.md
---

## Mục tiêu học tập

- Chấm điểm một bản thảo bài báo trên năm chiều cố định: clarity (rõ ràng), novelty (mới lạ), evidence (bằng chứng), methodology (phương pháp), related-work (công trình liên quan).
- Áp dụng phê bình của mỗi vòng như một diff sửa đổi có cấu trúc thay vì viết lại tự do.
- Phát hiện hội tụ bằng cách so sánh điểm giữa các vòng; dừng khi bình ổn, đạt mục tiêu, hoặc cạn ngân sách.
- Giới hạn số vòng bằng ngân sách số lần lặp tối đa để nhà phê bình không hội tụ không chạy mãi.
- Xuất ra một dấu vết theo từng vòng để bảng điều khiển hoặc giai đoạn tiếp theo có thể vẽ quỹ đạo điểm.

![Sơ đồ minh họa](assets/ch-critic-converge.png)

## Vì sao năm chiều cố định

Một nhà phê bình tự do là một mô hình trả về một đoạn gợi ý. Bản sửa của vòng tiếp theo xem đoạn đó là ngữ cảnh xung quanh. Việc bản viết lại có giải quyết lời phê bình hay không là không kiểm chứng được vì lời phê bình không bao giờ có cấu trúc.

Năm chiều cung cấp cho khung điều khiển (harness) một hợp đồng.

```mermaid
flowchart LR
    Draft[Paper draft] --> Critic[Critic]
    Critic --> Scores
    Scores --> Clar[clarity 0-10]
    Scores --> Nov[novelty 0-10]
    Scores --> Ev[evidence 0-10]
    Scores --> Meth[methodology 0-10]
    Scores --> Rel[related-work 0-10]
    Scores --> Revs[revision suggestions]
```

Điểm là một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. Khung điều khiển theo dõi từng chiều qua các vòng. Một bản sửa nâng clarity nhưng làm sụp evidence là một hồi quy trên evidence, và phép kiểm tra hội tụ nhìn thấy điều đó. Một nhà phê bình chỉ dùng mô hình không thể đưa ra bảo đảm đó.

## Hình dạng Critique

```mermaid
flowchart TB
    Critique[Critique] --> Scores[scores dict]
    Critique --> Sugg[suggestions list]
    Sugg --> S1[Suggestion: dimension, target, edit]
    Critique --> Round[round int]
    Critique --> Reason[overall reason str]
```

Mỗi gợi ý mang chiều mà nó cải thiện, mục mà nó nhắm tới, và một chỉ thị `edit` mà bộ sửa có thể áp dụng. Bộ sửa cũng là một callable. Bài học cung cấp một bộ sửa xác định diễn giải chỉ thị edit như một thao tác nối thêm vào mục. Một bộ sửa điều khiển bằng mô hình sẽ diễn giải cùng trường đó như một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Hợp đồng không thay đổi.

## Luật hội tụ, theo thứ tự

Vòng lặp phê bình kết thúc khi bất kỳ một trong ba điều kiện nào kích hoạt.

```mermaid
flowchart TB
    Start[Round n complete] --> A{All five dimensions ge target?}
    A -- yes --> Stop1[converged: target]
    A -- no --> B{Plateau detected?}
    B -- yes --> Stop2[converged: plateau]
    B -- no --> C{Round ge max?}
    C -- yes --> Stop3[stopped: budget]
    C -- no --> Next[Run round n plus 1]
```

Mục tiêu là trường hợp nghiêm ngặt nhất: mọi một trong năm chiều (clarity, novelty, evidence, methodology, related_work) phải đạt `>= target_score` (mặc định `8.0`) trước khi vòng lặp trả về thành công. Một điểm trung bình cao với một chiều yếu là chưa đủ. Phát hiện bình ổn so sánh trung bình vòng hiện tại với trung bình vòng trước. Nếu mức cải thiện dưới `plateau_epsilon` (mặc định `0.1`) trong hai vòng liên tiếp, vòng lặp thoát với `plateau`. Ngân sách là giới hạn cứng trên số vòng (mặc định `5`) và thoát với `budget`.

Thứ tự quan trọng. Mục tiêu thắng bình ổn thắng ngân sách. Nếu vòng ba đạt mục tiêu đúng vào lần lặp cũng sẽ kích hoạt bình ổn, kết quả là `target`, không phải `plateau`.

## Vì sao phát hiện bình ổn chạy trên hai vòng

Bình ổn một vòng là nhiễu. Một nhà phê bình thật trả về điểm hơi khác mỗi lần lặp ngay cả trên một bản thảo cố định, vì chấm điểm xác định vẫn phụ thuộc vào những gợi ý nào đã được áp dụng và theo thứ tự nào. Đòi hai vòng bình ổn liên tiếp lọc nhiễu đó ra. Nếu khung điều khiển báo bình ổn, bản thảo thực sự đã ngừng cải thiện.

## Nhà phê bình xác định trong bài này

Bài học không gọi mô hình. Nhà phê bình được cung cấp là một callable chấm điểm bản thảo dựa trên ba tín hiệu: độ dài thân mục trung bình (clarity), số lượng hình và số lượng trích dẫn (evidence), và trường `originality_tag` trên metadata bài báo (novelty). Bộ sửa biết cách đẩy từng điểm lên.

```text
clarity      grows when the average section body length increases
novelty      grows when originality_tag is set to "high"
evidence     grows when a section's figure_refs is non-empty
methodology  grows when a section titled "Method" exists with body
related-work grows when a section titled "Related Work" exists with body
```

Bộ sửa diễn giải mỗi gợi ý như một thao tác nối thêm có mục tiêu. Sau vòng một, khung điều khiển có thể quan sát điểm đi lên. Các bài kiểm thử dùng tính chất này để khẳng định vòng lặp thu hẹp khoảng cách.

## Hợp đồng vòng lặp đầy đủ

```mermaid
sequenceDiagram
    autonumber
    participant H as Harness
    participant C as Critic
    participant R as Reviser
    H->>C: critique(draft, round=1)
    C-->>H: Critique{scores, suggestions}
    H->>R: revise(draft, suggestions)
    R-->>H: revised draft
    H->>H: convergence check
    alt converged
        H-->>H: stop with reason
    else continue
        H->>C: critique(draft, round=2)
    end
```

Khung điều khiển sở hữu bộ đếm vòng, dấu vết và phép kiểm tra hội tụ. Nhà phê bình sở hữu điểm. Bộ sửa sở hữu diff. Không ai trong ba chạm vào trạng thái của người khác.

## Đầu ra Trace

Mỗi vòng xuất ra một sự kiện dấu vết với số vòng, vector điểm, số gợi ý và phán quyết hội tụ. Dấu vết đầy đủ được trả về cùng bản thảo cuối cùng. Một bảng điều khiển hạ nguồn có thể vẽ biểu đồ điểm theo vòng. Bài học tiếp theo, bộ lập lịch lặp, đọc dấu vết để quyết định nhánh có đáng giữ hay không.

## Ngân sách bảo vệ khỏi nhà phê bình tồi

Một nhà phê bình sinh ra các gợi ý không bao giờ cải thiện điểm sẽ khóa vòng lặp vào trần số lần lặp tối đa. Dấu vết làm điều đó hiện ra rõ: năm vòng, điểm phẳng, phán quyết `budget`. Người dùng đọc đó như một lỗi của nhà phê bình, không phải lỗi của bản thảo. Phương án thay thế, chỉ hiển thị bản thảo cuối cùng, che mất chẩn đoán. Thiết kế ưu tiên dấu vết làm nó hiện ra.

## Cách đọc mã nguồn

`code/main.py` định nghĩa `Critique`, `Suggestion`, giao thức `Critic`, giao thức `Reviser`, `CriticLoop`, và một factory `make_deterministic_critic_pair` trả về nhà phê bình xác định cùng một bộ sửa khớp. Một hình dạng `Paper` tối giản được bao gồm để bài học đứng độc lập.

`code/tests/test_critic_loop.py` bao phủ: cải thiện đơn điệu sau vòng một, hội tụ mục tiêu trên một bản thảo đã tinh chỉnh, phát hiện bình ổn sau hai vòng phẳng, cạn ngân sách khi không gợi ý nào cải thiện, áp dụng gợi ý bởi bộ sửa, và hình dạng dấu vết.

## Đi xa hơn

Hai phần mở rộng mà một hiện thực thật sẽ muốn có. Thứ nhất, trọng số theo chiều: một bài báo cho workshop đặt trọng số novelty cao hơn methodology; một tạp chí đặt trọng số ngược lại. Phép kiểm tra hội tụ trở thành một trung bình có trọng số. Thứ hai, nhà phê bình theo cặp: một nhà phê bình chấm điểm, một nhà phê bình thứ hai phân xử các gợi ý trước khi bộ sửa thấy chúng. Cả hai đều thêm giá trị, cả hai đều ghép lên cùng hình dạng `Critique`.

Cược chính là vector điểm. Một khi lời phê bình đã có cấu trúc, mọi cải thiện khác, luật hội tụ, bảng điều khiển, nhà phê bình theo cặp, đều lắp vào mà không thay đổi vòng lặp.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/paper-writer) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/iteration-scheduler)
