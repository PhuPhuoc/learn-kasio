---
schema: 1
id: outcomes-before-output
legacyId: phase-14-agent-engineering/47-outcomes-before-output
title: Xác định kết quả trước khi chọn đầu ra
order: 47
numLabel: "47"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Không có yêu cầu tiên quyết.
summary: Tốc độ triển khai cao làm lựa chọn sai bài toán đắt hơn. Định hình kết
  quả cần đạt trước để dùng tốc độ đúng chỗ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/47-outcomes-before-output/docs/en.md
---

## Mục tiêu học tập

- Viết khung kết quả mà chưa chọn giải pháp.
- Xác định người dùng, tình huống, hành vi hiện tại và thay đổi mong muốn.
- Nêu rõ ràng buộc và phần ngoài mục tiêu.
- Phát hiện việc đưa giải pháp vào quá sớm trước khi nó thành phạm vi.

## Phân biệt đầu ra và kết quả

“Xây trợ lý sự cố” gọi tên một đầu ra. Câu này còn thiếu ai cần, điều gì cải thiện và điều kiện an toàn phải giữ.

Ví dụ khung kết quả:

> Khi có cảnh báo production, kỹ sư trực xác định dịch vụ gặp lỗi và hành động tiếp theo an toàn trong hai phút. Chẩn đoán chỉ đọc và có thể audit.

Phần mềm, runbook, sửa dữ liệu hoặc thay đổi giao diện nhỏ đều có thể đáp ứng yêu cầu này. Nó giữ đội ngũ tập trung vào hành vi cần đạt trước khi cam kết với một artifact.

## Khung sáu phần

| Phần | Câu hỏi |
|---|---|
| Người dùng | Ai trực tiếp gặp vấn đề? |
| Tình huống | Xảy ra khi nào và ở đâu? |
| Hành vi hiện tại | Hôm nay công việc diễn ra thế nào, kể cả cách xử lý tạm? |
| Kết quả mong muốn | Trạng thái quan sát được nào cần cải thiện? |
| Ràng buộc | Giới hạn an toàn, chính sách, chi phí hoặc tương thích nào đã cố định? |
| Ngoài mục tiêu | Công việc liền kề hấp dẫn nào nằm ngoài lát cắt? |

```mermaid
flowchart TD
    N0["Người dùng và tình huống"]
    N1["Hành vi hiện tại"]
    N2["Kết quả mong muốn"]
    N3["Câu hỏi bằng chứng"]
    N4["Ràng buộc"]
    N5["Phần ngoài mục tiêu"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N4 --> N3
    N5 --> N3
```

[Hình PNG · Từ hành vi hiện tại đến câu hỏi bằng chứng](/api/media/ai-engineering/sections/agent-engineering/assets/47-00.png)

## Nhận diện giải pháp bị đưa vào quá sớm

Một câu mô tả bị đóng khung theo giải pháp khi nó đã chọn dạng sản phẩm, giao diện, mô hình, framework hay kiến trúc mà chưa có bằng chứng.

- “Người dùng nhận bản tóm tắt AI hằng tuần” đã chọn bản tóm tắt và nhịp gửi.
- “Người dùng hiểu các thay đổi tài khoản trước khi phê duyệt” mô tả kết quả.
- “Triển khai cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)*” đã chọn hạ tầng.
- “Bằng chứng chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* liên quan có sẵn lúc review” mô tả năng lực cần có.

Ràng buộc có thể gọi tên công nghệ nếu tương thích bắt buộc phải dùng. Ghi lý do lựa chọn đã bị cố định.

## Ràng buộc bảo vệ kết quả

Ràng buộc thuộc mục tiêu thực tế.

- Chẩn đoán không ghi vào production.
- Phản hồi trong ngân sách thời gian xử lý sự cố.
- Sự kiện audit hiện có vẫn là nguồn có thẩm quyền.
- Giữ nguyên tập phụ thuộc runtime.
- Duy trì hành vi hỗ trợ tiếp cận.

Kết quả chỉ được xem là đạt khi các ràng buộc cũng được giữ.

## Phần ngoài mục tiêu đặt ranh giới

Phần ngoài mục tiêu giúp lát cắt đầu tránh phình thành nền tảng. Viết cụ thể để có cơ sở từ chối việc phát sinh.

- Không tự động khắc phục.
- Không xây hệ thống định tuyến cảnh báo mới.
- Không thay vai trò chỉ huy sự cố.
- Hoãn phân tích lịch sử sang lát cắt khác.

## Thực hành xây dựng

Lab kiểm `OutcomeFrame` và ghi [`outputs/outcome-frame.json`](/api/resources/ai-engineering/agent-engineering/outcomes-before-output/outputs/outcome-frame.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Đổi kết quả mong muốn thành “sử dụng trợ lý sự cố”. Validator cần chỉ ra câu đã đưa đầu ra đề xuất vào vị trí kết quả.

## Bài tập

1. Viết lại một yêu cầu tính năng trong backlog thành khung kết quả.
2. Thêm ràng buộc làm thay đổi tập giải pháp còn khả thi.
3. Thêm hai phần ngoài mục tiêu để giữ lát cắt đầu nhỏ.
4. Tìm quan sát sớm nhất có thể bác bỏ kết quả mong muốn.
5. Viết ba đầu ra khác nhau có thể đạt cùng kết quả.

## Đọc thêm

- Nuseibeh và Easterbrook dùng mục tiêu trong thực tế làm điểm neo cho phát triển phần mềm.
- Dardenne, van Lamsweerde và Fickas tinh chỉnh mục tiêu cấp cao thành ràng buộc và yêu cầu vận hành.

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf)
- [Dardenne, van Lamsweerde, and Fickas, Goal-Directed Requirements Acquisition](https://doi.org/10.1016/0167-6423(93)90021-G)

## Artifact lưu lại

Giữ [`outputs/outcome-frame.json`](/api/resources/ai-engineering/agent-engineering/outcomes-before-output/outputs/outcome-frame.json). Bài tiếp theo đối chiếu khung với workflow con người thực sự làm.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/turn-feedback-into-system) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/discover-the-real-workflow)
