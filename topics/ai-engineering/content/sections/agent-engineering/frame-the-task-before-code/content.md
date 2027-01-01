---
schema: 1
id: frame-the-task-before-code
legacyId: phase-14-agent-engineering/43-frame-the-task-before-code
title: Định khung tác vụ trước khi agent viết mã
order: 43
numLabel: "43"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 31 và 36.
summary: Agent lập trình có thể triển khai nhanh cả tác vụ rõ ràng lẫn tác vụ mơ
  hồ. Tốc độ ban đầu giống nhau, còn chi phí làm lại phụ thuộc vào mức độ rõ của
  yêu cầu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/43-frame-the-task-before-code/docs/en.md
---

## Mục tiêu học tập

- Chuyển yêu cầu thành khung tác vụ có biên trước khi sửa.
- Phân biệt dữ kiện repo, giả định và câu hỏi mở.
- Xác định đường dẫn cho phép, đường dẫn cấm và bằng chứng nghiệm thu.
- Quyết định khi nào đã khảo sát đủ để bắt đầu.

## Sai lầm tốn kém

“Thêm kiểm tra email trùng” nghe cụ thể. Tuy nhiên, ràng buộc duy nhất thuộc API, dịch vụ nghiệp vụ hay cơ sở dữ liệu? So sánh có phân biệt hoa thường không? Dạng lỗi nào đã công khai? Có được phép migration không? Test nào chứng minh hành vi?

Agent giỏi có thể điền chỗ trống bằng lựa chọn hợp lý. Mã sạch và test đạt vẫn có thể không tương thích với hệ thống. Công việc đầu tiên là viết khung có bằng chứng lấy từ repo.

## Khung tác vụ

| Trường | Câu hỏi |
|---|---|
| Mục tiêu | Hành vi quan sát được nào phải đổi? |
| Dữ kiện repo | Điều gì đã xác minh trong code, test, cấu hình hoặc lịch sử? |
| Đường dẫn cho phép | Thay đổi có thể nằm ở đâu? |
| Đường dẫn cấm | Phần nào cần giữ nguyên? |
| Bằng chứng nghiệm thu | Lệnh hoặc quan sát nào chứng minh mục tiêu? |
| Điều chưa biết | Quyết định nào cần thêm bằng chứng hoặc phán đoán của con người? |

Mỗi dữ kiện cần căn cứ. Để xác nhận “API trả 409 khi trùng”, trỏ tới test hoặc handler hiện có. Đường dẫn và dòng là một căn cứ tối thiểu. Khi hành vi thực tế quan trọng, giữ kết quả chạy lệnh.

```mermaid
flowchart TD
    N0["Yêu cầu"]
    N1["Khảo sát repo"]
    N2["Dữ kiện kèm nguồn"]
    N3["Khung tác vụ có biên"]
    N4["Còn điều chưa rõ chặn thiết kế?"]
    N5["Có"]
    N6["Hỏi hoặc khảo sát"]
    N7["Không"]
    N8["Lập kế hoạch"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N4 --> N7
    N7 --> N8
```

[Hình PNG · Từ yêu cầu đến khung tác vụ có bằng chứng](/api/media/ai-engineering/sections/agent-engineering/assets/43-00.png)

## Khảo sát để tìm ràng buộc

Tìm các bề mặt giới hạn thay đổi, bắt đầu từ phần liên quan trực tiếp.

1. Hành vi hiện tại và caller.
2. Test hiện có gần nhất.
3. Hợp đồng công khai hoặc cấu trúc đã serialize.
4. Hướng dẫn dự án áp dụng cho đường dẫn.
5. Lệnh build và xác minh.
6. Thay đổi tương tự đã hoàn thành để thấy mẫu của repo.

Dừng khi từng quyết định có bằng chứng, có quyền được giao tường minh hoặc đã ghi thành điều chưa biết. Đọc thêm sau mốc này có thể chỉ trì hoãn triển khai.

## Phân loại điều chưa biết

Ghi lại khoảng trống để kiểm soát, tránh biến câu trả lời phỏng đoán thành giả định ngầm.

- **Có thể tìm ra.** Repo hoặc hệ thống đang chạy trả lời được.
- **Được quyền quyết định.** Hợp đồng giao quyền chọn cho agent.
- **Cần con người.** Lựa chọn thay đổi hành vi sản phẩm, chi phí, rủi ro hoặc tương thích công khai.
- **Hoãn lại.** Lựa chọn nằm ngoài lát cắt công việc và thuộc phần ngoài mục tiêu.

Agent tiếp tục xử lý hai nhóm đầu. Dừng ở nhóm cần con người trước khi chôn quyết định trong code.

## Xác định nghiệm thu trước khi triển khai

Viết phép chứng minh trước khi sửa.

- Lệnh unit test hoặc integration test tập trung.
- Hành trình trình duyệt có viewport và trạng thái mong đợi.
- Request thực trên giao thức và hợp đồng response chính xác.
- Số đo hiệu năng với ngưỡng.
- Kiểm tra phạm vi để xác nhận diff chỉ chứa tệp liên quan.

Chỉ rõ phép kiểm có thẩm quyền và tuyên bố nó hỗ trợ.

## Thực hành xây dựng

Lab tạo `TaskFrame`, kiểm tra ranh giới và bằng chứng, rồi ghi [`outputs/task-frame.md`](/api/resources/ai-engineering/agent-engineering/frame-the-task-before-code/outputs/task-frame.md). Chạy trong thư mục bài.

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Làm hỏng ví dụ theo bốn cách, gồm bỏ mục tiêu, bỏ căn cứ của một dữ kiện, cho đường dẫn cho phép chồng với đường dẫn cấm và bỏ lệnh nghiệm thu. Trình kiểm phải từ chối mỗi khung với lý do tương ứng.

## Áp dụng trong repo thực

1. Viết mục tiêu dưới dạng hành vi quan sát được.
2. Ghi hai hoặc ba dữ kiện có bằng chứng chính xác.
3. Nêu tập đường dẫn được sửa nhỏ nhất.
4. Chỉ rõ phần loại trừ.
5. Viết lệnh hoặc điều cần quan sát để đóng tác vụ.
6. Liệt kê quyết định còn thiếu căn cứ.

Khung nên vừa một màn hình. Nếu dài hơn, xem tác vụ có chứa nhiều thay đổi có thể xác minh độc lập hay không.

## Bài tập

1. Định khung một lỗi thực trong repo của bạn mà chưa đề xuất giải pháp.
2. Tìm một tuyên bố thực chất là giả định. Thay bằng bằng chứng.
3. Thêm câu hỏi cần con người mà câu trả lời sẽ đổi hợp đồng công khai.
4. Thu nhỏ một đường dẫn cho phép quá rộng thành tập an toàn nhỏ nhất.
5. Thêm bằng chứng phạm vi vào nghiệm thu.

## Đọc thêm

- Nuseibeh và Easterbrook trình bày cách neo triển khai vào mục tiêu thực tế và ràng buộc thay đổi.
- Yang và cộng sự đưa bằng chứng rằng giao diện quanh agent lập trình ảnh hưởng hiệu quả.

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf)
- [Yang et al., SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering](https://arxiv.org/abs/2405.15793)

## Artifact lưu lại

Giữ [`outputs/task-frame.md`](/api/resources/ai-engineering/agent-engineering/frame-the-task-before-code/outputs/task-frame.md) làm đầu vào cho bài sau để phát triển thành kế hoạch thực thi có bằng chứng.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/agent-workbench-capstone) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/plan-from-evidence)
