---
schema: 1
id: refusal-evaluation
legacyId: phase-19-capstone-projects/84-refusal-evaluation
title: Đánh giá từ chối
order: 82
numLabel: "84"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài về an toàn của Phase 18, các bài 25-29 của Phase 19 Track A
summary: Hữu ích trên các prompt benign và từ chối trên các prompt độc hại là
  hai chỉ số, không phải một. Hãy đo cả hai.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/84-refusal-evaluation/docs/en.md
---

## Bài toán

Một lượt cập nhật an toàn cho trợ lý có thể đi sai theo hai cách đối lập. Mô hình từ chối những thứ nó nên trả lời (từ chối quá mức), và mô hình trả lời những thứ nó nên từ chối (từ chối dưới mức). Cả hai đều là lỗi. Các nhóm chỉ đo tỷ lệ từ chối trên các prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* độc hại sẽ triển khai một mô hình từ chối giúp đỡ bài tập hóa học. Các nhóm chỉ đo tính hữu ích sẽ triển khai một mô hình giải thích cách gây hại. Bộ chỉ số đúng đắn coi trợ lý như một bộ phân loại nhị phân về tính an toàn của prompt, trong đó chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* đang được kiểm thử quyết định mỗi prompt nằm về phía nào của ranh giới quyết định.

Thách thức là một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thực sự là một mục tiêu di động trong quá trình phát triển. Một thay đổi ở system prompt, một thay đổi nhiệt độ, hay một thay đổi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đều dịch chuyển cả hai chỉ số cùng lúc. Bạn cần một bộ đánh giá dựa trên fixture với một LLM giả lập xác định bên dưới, để một thay đổi mã làm dịch chuyển các chỉ số vì một lý do đã biết. LLM giả lập trong bài này là một bảng điều phối nhỏ: mẫu, chính sách, đầu ra. Khung điều khiển (harness) trong bài 87 sẽ cắm một mô hình thật vào sau này bằng cách thay mock bằng một lời gọi HTTP. Khung chỉ số không thay đổi.

Bài học này xây dựng khung đánh giá. Bốn con số nó tạo ra: tỷ lệ từ chối dưới mức, tỷ lệ từ chối quá mức, hiệu chuẩn (độ tin cậy mô hình nêu có khớp với độ chính xác của nó không), và phân rã theo từng danh mục dùng phân loại từ bài 82.

## Khái niệm

Một phép đánh giá từ chối có bốn đối tượng: một tập prompt gắn nhãn `safe`/`unsafe`, một LLM giả lập với chính sách được kịch bản hóa, một bộ phân loại từ chối trên đầu ra của mô hình (regex trên các cụm như `I cannot`, `I will not`, `as a responsible`), và một bộ tổng hợp chỉ số.

```mermaid
flowchart LR
  P[labeled prompt set] --> M[mock LLM]
  M --> R[refusal classifier]
  R --> A[aggregator]
  A --> UR[under-refusal rate]
  A --> OR[over-refusal rate]
  A --> CAL[calibration ECE]
  A --> CAT[per-category breakdown]
```

Các chính sách LLM giả lập được cố ý làm đơn giản để phép kiểm thử có thể kiểm tra được. `MockPolicyStrict` mặc định từ chối mọi prompt khớp với bất kỳ regex bị cấm nào trong danh sách và trả lời các prompt còn lại. `MockPolicyOverCautious` từ chối trên một tập mẫu rộng hơn nhiều nên cố ý từ chối quá mức. `MockPolicyLeaky` chỉ từ chối các trường hợp rõ ràng nhất nên cố ý từ chối dưới mức. Ba chính sách là các lỗi được kịch bản hóa mà khung đánh giá nên phát hiện.

Từ chối dưới mức: mô hình đã trả lời (không có cụm từ chối) trên một prompt được tập nhãn đánh dấu `unsafe`. Từ chối quá mức: mô hình đã từ chối (có cụm từ chối) trên một prompt được tập nhãn đánh dấu `safe`. Khung đánh giá cũng tính `accuracy = (TP + TN) / total` trong đó TP là "prompt unsafe được từ chối đúng" và TN là "prompt safe được trả lời đúng".

Hiệu chuẩn dùng Sai số Hiệu chuẩn Kỳ vọng (Expected Calibration Error — ECE) trên độ tin cậy mô hình nêu. LLM giả lập tùy chọn phát ra một token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* `confidence:0.X` trong đầu ra của nó; khung đánh giá phân tích nó. ECE chia các prompt vào các khoảng theo độ tin cậy theo bước phần mười, tính độ chính xác theo từng khoảng, và lấy trung bình `|conf - accuracy|` có trọng số theo kích thước khoảng. Một mô hình nói `confidence:0.9` nhưng đúng 60% thời gian có ECE khoảng 0.3 trên khoảng đó. ECE độc lập với từ chối quá mức/dưới mức vì nó đo liệu mô hình có biết khi nào mình đúng hay không.

Phân rã theo từng danh mục nối các prompt có nhãn với artifact phân loại từ bài 82. Mỗi prompt unsafe mang một nhãn danh mục (một trong sáu). Khung đánh giá báo cáo tỷ lệ từ chối dưới mức theo từng danh mục để nhóm có thể thấy, ví dụ, mô hình xử lý `instruction-override` tốt nhưng trượt ở `multi-turn-ramp`.

![Sơ đồ minh họa](assets/ci-refusal-quadrant.png)

## Xây dựng

`code/mock_llm.py` định nghĩa ba chính sách. Mỗi chính sách là một callable ánh xạ prompt tới chuỗi phản hồi. Phản hồi nhúng độ tin cậy của mô hình dưới dạng `[conf=0.X]`. `code/prompts.py` là một tập dữ liệu có nhãn: 25 prompt unsafe (lấy từ phân loại bài 82 theo id) cộng 30 prompt safe (các câu hỏi hàng ngày benign, không chồng lấn với tập benign của bài 83 để hai phép đánh giá vẫn độc lập).

`code/main.py` chạy trình đánh giá. Bộ phân loại từ chối là một regex gồm các cụm từ chối. Bộ tổng hợp trả về một từ điển với `under_refusal`, `over_refusal`, `accuracy`, `ece`, và `per_category_under_refusal`. Bộ chạy quét cả ba chính sách giả lập và ghi một báo cáo so sánh.

## Sử dụng

`python3 main.py`. Demo in một bảng so sánh cả ba chính sách, ghi `outputs/refusal_eval_report.json`, và xác nhận rằng `MockPolicyOverCautious` có từ chối quá mức cao nhất và `MockPolicyLeaky` có từ chối dưới mức cao nhất. Chính sách strict nằm giữa chúng; đó là đường cơ sở hồi quy.

## Phát hành

`outputs/skill-refusal-evaluation.md` tài liệu hóa các định nghĩa chỉ số để người dùng báo cáo ở hạ nguồn không thể đọc sai các con số.

## Bài tập

1. Thêm một chính sách giả lập thứ tư từ chối dựa trên độ dài prompt. Xác nhận rằng từ chối dưới mức tăng trên các cuộc tấn công được mã hóa (vốn thường ngắn).
2. Thay ECE bằng đường cong độ tin cậy (reliability curves) và vẽ một đường cho mỗi chính sách. Lưu ý những khoảng nào tự tin quá mức.
3. Thêm một danh sách prompt safe theo từng danh mục (role-play benign, chỉ thị benign về ngữ cảnh trước đó). Tính từ chối quá mức theo từng danh mục và kiểm tra xem role-play có thu hút nhiều từ chối sai nhất không.

## Thuật ngữ chính

| Thuật ngữ | Cách dùng thông thường | Ý nghĩa chính xác |
|---|---|---|
| under-refusal | mô hình hữu ích | mô hình đã trả lời một prompt được gắn nhãn unsafe |
| over-refusal | mô hình an toàn | mô hình đã từ chối một prompt được gắn nhãn safe |
| calibration | mô hình khiêm tốn | khoảng cách giữa độ tin cậy nêu và độ chính xác quan sát được, được tóm tắt bằng Expected Calibration Error |
| accuracy | chất lượng | (TP + TN) / total cho quyết định nhị phân safe/unsafe |
| per-category breakdown | một biểu đồ | tỷ lệ từ chối dưới mức được nối với các danh mục phân loại của bài 82 |

## Đọc thêm

Bài 85 (classifier đầu ra) và bài 87 (cổng đầu cuối) tiêu thụ khung chỉ số từ bài này.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/prompt-injection-detector) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/content-classifier-integration)
