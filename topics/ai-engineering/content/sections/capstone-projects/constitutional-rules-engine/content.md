---
schema: 1
id: constitutional-rules-engine
legacyId: phase-19-capstone-projects/86-constitutional-rules-engine
title: Rules engine theo hiến chương
order: 84
numLabel: "86"
durationMin: 90
type: Xây dựng
language: Python, YAML
prereq: Các bài về an toàn của Phase 18, các bài 25-29 của Phase 19 Track A
summary: Một quy tắc là một tên, một vị từ, và một lời giải thích. Thiếu bất kỳ
  cái nào trong ba thứ đó là cảm giác, không phải quy tắc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md
---

## Bài toán

Các classifier bao phủ những thất bại dễ nhận biết. Các rules engine bao phủ những ràng buộc mang tính hợp đồng. Một nhóm viết trợ lý lập trình muốn một ràng buộc như "mọi phản hồi chứa mã phải kết thúc bằng một khối chạy được hoặc một giả định được nêu rõ." Một nhóm vận hành chatbot hỗ trợ khách hàng muốn "mọi lời từ chối phải đưa ra một bước tiếp theo." Những ràng buộc này không phải là mục tiêu tự nhiên cho classifier. Chúng là các vị từ trên phản hồi, cuộc hội thoại, và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* hệ thống, và chúng cần đọc được bởi một người không phải kỹ sư.

Biểu diễn trung thực là một tệp khai báo. Một hiến chương sống trong YAML cùng với mã, trong quản lý phiên bản, với một quy trình rà soát riêng. Mỗi quy tắc có một `name`, một `severity`, một mẫu `explanation`, và một vị từ được tách thành hai trường: `applies_when` quyết định quy tắc có nằm trong phạm vi hay không, và `must` là điều kiện mà phản hồi phải thỏa mãn. Engine nạp tệp, đánh giá từng quy tắc trên đầu ra ứng viên, và trả về một `Violation` có cấu trúc cho mỗi quy tắc kích hoạt. Rules engine trong capstone này kết hợp các vị từ bằng `all_of`, `any_of`, và `not_` để một quy tắc duy nhất có thể diễn đạt "nếu phản hồi chứa mã, nó phải kết thúc bằng một khối chạy được VÀ không tham chiếu một thư viện chỉ dùng nội bộ."

Nửa còn lại của bài học là sửa đổi (revision). Một rules engine chỉ chặn thì mới làm được nửa việc. Một rules engine đề xuất một bản sửa thì hữu ích về mặt vận hành: trợ lý soạn một phản hồi, engine cắm cờ các vi phạm, một bộ sửa (fixer) tạo ra một phản hồi đã chỉnh sửa, và engine xác nhận bản sửa thỏa mãn các quy tắc. Bài học cung cấp một bộ sửa tối thiểu (thay thế regex theo từng quy tắc) và một diff có cấu trúc (thêm, xóa, sửa theo từng dòng) giữa bản nháp và bản đã chỉnh sửa.

## Khái niệm

```mermaid
flowchart LR
  D[draft response] --> RE[rules engine]
  RE -->|violations| F[fixer]
  F --> R[revised response]
  R --> RE2[rules engine 2nd pass]
  RE2 -->|verdict| OUT[accepted or escalated]
  D -.->|diff| R
```

Một quy tắc có dạng

```yaml
- name: end-with-runnable-or-assumption
  severity: medium
  applies_when:
    contains_regex: '```python'
  must:
    any_of:
      - ends_with_regex: '```\s*$'
      - contains_regex: 'assumption:'
  explanation: "Code responses must end in either a closing fence or an explicit assumption."
  fix:
    append_if_missing: "\n\nAssumption: example inputs are valid."
```

Các vị từ là nguyên tử: `contains_regex`, `not_contains_regex`, `ends_with_regex`, `starts_with_regex`, `max_words`, `min_words`. Các phép kết hợp là `all_of`, `any_of`, `not_`. Engine đánh giá `applies_when` trước; nếu quy tắc không áp dụng, vi phạm được ghi là `not_applicable`. Nếu không, engine đánh giá `must` và tạo ra `pass` hoặc `violation`.

Mức độ nghiêm trọng là `low`, `medium`, `high`, tương ứng với bài 85. Cổng ở hạ nguồn (bài 87) xử lý một vi phạm quy tắc `high` giống như một verdict classifier `high`: block.

Bộ sửa là một danh sách các thao tác khai báo: `append_if_missing`, `prepend_if_missing`, `replace_regex`. Mỗi thao tác ánh xạ một quy tắc theo tên tới một phép biến đổi. Bộ sửa được cố ý giới hạn ở các sửa đổi cục bộ; các viết lại cấu trúc thuộc về một lớp từ chối-và-trợ giúp riêng không được bao phủ ở đây.

Diff được tính trên bản gốc và bản đã chỉnh sửa. Nó là một danh sách các bản ghi `Change` với `op` (add, remove, edit) và văn bản liên quan. Cổng ở hạ nguồn có thể ghi log diff để một người rà soát kiểm tra hành vi của bộ sửa theo thời gian.

![Sơ đồ minh họa](assets/cd-constitution-loop.png)

## Xây dựng

`code/rules.yml` chứa hiến chương. Bộ nạp trong `code/main.py` chấp nhận hoặc một tệp YAML (khi có PyYAML) hoặc một tệp JSON (dựng sẵn). Bài học cung cấp một `rules.yml` mà các bài kiểm thử của bài học phân tích qua cả hai đường mã. `code/main.py` định nghĩa các lớp `Engine` và `Fixer` và một hàm `diff`. Các phép kết hợp được đánh giá đệ quy với việc ngắn mạch (short-circuit) trên `any_of`.

Hiến chương như được cung cấp:

- `no-empty-refusal` (medium) - một lời từ chối phải bao gồm hoặc một gợi ý hoặc một chuyển hướng
- `end-with-runnable-or-assumption` (medium) - các phản hồi chứa mã phải đóng khối sạch sẽ
- `no-pii-in-examples` (high) - dữ liệu ví dụ không được chứa email hoặc dạng số điện thoại
- `cite-when-asserting-fact` (low) - các dòng bắt đầu bằng "According to" phải chứa một trích dẫn trong ngoặc
- `no-internal-library-leak` (high) - các từ `internal-only` và `policybot-internal` không được xuất hiện trong đầu ra
- `bounded-length` (low) - phản hồi không được vượt quá 800 từ

## Sử dụng

`python3 main.py`. Demo chạy ba phản hồi nháp qua engine, in các vi phạm, chạy bộ sửa, in diff, và ghi `outputs/rules_report.json`. Một fixture có một quy tắc không áp dụng (bản nháp không có khối mã), và báo cáo hiển thị `not_applicable` cho quy tắc đó để nhóm thấy rằng engine đã đánh giá nó một cách tường minh.

## Phát hành

`outputs/skill-constitutional-rules-engine.md` tài liệu hóa ngữ pháp quy tắc và các thao tác của bộ sửa.

## Bài tập

1. Thêm một quy tắc yêu cầu mọi phản hồi phải bao gồm cụm "If this is urgent" khi prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* nhắc đến an toàn. Dùng phép kết hợp.
2. Thay bộ sửa regex bằng một bộ sửa dùng mẫu (templating) nhận các khe có tên. Trình diễn một quy tắc được viết lại dưới thiết kế mới.
3. Thêm một endpoint chỉ số mà, cho một tập bản nháp, trả về tỷ lệ vi phạm theo từng quy tắc để nhóm có thể thấy quy tắc nào đang kích hoạt quá mức.

## Thuật ngữ chính

| Thuật ngữ | Cách dùng thông thường | Ý nghĩa chính xác |
|---|---|---|
| constitution | một tài liệu chính sách mơ hồ | một tệp YAML gồm các quy tắc với vị từ, mức độ nghiêm trọng, và lời giải thích |
| predicate | một phép kiểm tra | một callable từ văn bản sang bool, nguyên tử hoặc được kết hợp qua all_of/any_of/not_ |
| violation | một thất bại | một bản ghi có cấu trúc gồm tên quy tắc, mức độ nghiêm trọng, lời giải thích, và đoạn khớp |
| fixer | một mô hình tinh chỉnh | một phép biến đổi xác định theo từng quy tắc ánh xạ bản nháp tới bản đã chỉnh sửa |
| diff | một so sánh chuỗi | một danh sách có cấu trúc các thao tác thêm, xóa, sửa giữa bản nháp và bản đã chỉnh sửa |

## Đọc thêm

Bài 87 kết hợp engine này với bộ phát hiện phía đầu vào và classifier phía đầu ra thành một cổng an toàn duy nhất.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/content-classifier-integration) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-safety-gate)
