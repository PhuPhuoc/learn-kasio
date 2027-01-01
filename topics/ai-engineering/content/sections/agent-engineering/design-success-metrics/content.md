---
schema: 1
id: design-success-metrics
legacyId: phase-14-agent-engineering/52-design-success-metrics
title: Thiết kế thước đo thành công trước khi có kết quả
order: 52
numLabel: "52"
durationMin: 70
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 47 và 51.
summary: Phép đo phục vụ quyết định. Bắt đầu từ mục tiêu, suy ra câu hỏi và chọn
  bộ thước đo nhỏ nhất trả lời được chúng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/52-design-success-metrics/docs/en.md
---

## Mục tiêu học tập

- Suy ra câu hỏi và thước đo từ mục tiêu kết quả.
- Đặt trước ngưỡng, cửa sổ, nguồn và chiều so sánh.
- Ghép thước đo kết quả với rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* và thước đo đối trọng.
- Chọn bằng chứng đánh giá khớp quyết định cần đưa ra.

## Mục tiêu, câu hỏi và thước đo

Bắt đầu bằng mục tiêu.

> Giảm thời gian xác định dịch vụ bị ảnh hưởng trong khi giữ các thao tác an toàn.

Suy ra các câu hỏi.

- Xác định đúng dịch vụ mất bao lâu?
- Tỷ lệ xác định đúng là bao nhiêu?
- Chẩn đoán có duy trì quyền chỉ đọc không?
- Quy trình có làm tăng cảnh báo bị bỏ qua hoặc khối lượng của người trực không?

Chọn thước đo có thể vận hành để trả lời từng câu.

```mermaid
flowchart TD
    N0["Mục tiêu"]
    N1["Câu hỏi về kết quả"]
    N2["Chỉ số kết quả"]
    N3["Câu hỏi về rủi ro"]
    N4["Chỉ số giới hạn"]
    N5["Quy tắc quyết định"]
    N0 --> N1
    N1 --> N2
    N0 --> N3
    N3 --> N4
    N2 --> N5
    N4 --> N5
```

[Hình PNG · Hai loại chỉ số cùng dẫn tới quyết định](/api/media/ai-engineering/sections/agent-engineering/assets/52-00.png)

## Hợp đồng của một thước đo

| Trường | Ví dụ |
|---|---|
| Tên | `median_identification_seconds` |
| Chiều | Tối đa |
| Ngưỡng | 120 |
| Cửa sổ | Mười lần phát lại sự cố |
| Nguồn | Event log phát lại |
| Quần thể | Kỹ sư trực trong pilot |
| Loại | Kết quả hoặc rào chắn |

Nguồn và cửa sổ cho phép tái lập số đo. Ngưỡng liên kết số đo với quyết định.

## Kết quả, rào chắn và thước đo đối trọng

- **Kết quả.** Trạng thái mong muốn có cải thiện không?
- **Rào chắn.** Ràng buộc cố định còn đúng không?
- **Đối trọng.** Cải thiện cục bộ có đẩy chi phí hoặc tác hại sang nơi khác không?

Trong quy trình sự cố, đo thêm độ đúng, thao tác ghi production, tải của người vận hành và cảnh báo bỏ sót. Các phép đo này phản ánh phần an toàn mà thời gian một mình chưa bao phủ.

## Bằng chứng offline và online

Phát lại offline thuận lợi cho tái lập và bao phủ ca biên. Pilot có biên quan sát hành vi, mức tin tưởng và tác động đến công việc thực. Dùng cách ít tốn công nhất đủ trả lời quyết định hiện tại. Tiếp xúc người dùng cần được biện minh bằng câu hỏi đang mở.

## Chốt quyết định trước khi đo

Viết hướng xử lý đạt, trượt và mơ hồ trước khi thấy kết quả để tránh dời ngưỡng theo số đo.

- **Đạt.** Tỷ lệ xác định đúng ít nhất 0,9 và thời gian trung vị tối đa 120 giây.
- **Trượt.** Có thao tác ghi production hoặc tỷ lệ đúng dưới 0,75.
- **Mơ hồ.** Cải thiện nhỏ và phương sai rộng, cần tập phát lại lớn hơn.

## Thực hành xây dựng

Lab xác thực kế hoạch đo, so cả giá trị tại ngưỡng, ghi dữ liệu thiếu và xuất [`outputs/measurement-report.json`](/api/resources/ai-engineering/agent-engineering/design-success-metrics/outputs/measurement-report.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Bỏ thước đo rào chắn và quan sát vì sao kế hoạch mất hiệu lực dù vẫn còn thước đo kết quả.

## Bài tập

1. Suy ra ba câu hỏi từ một mục tiêu kết quả.
2. Thêm thước đo đối trọng phát hiện chi phí chuyển sang vai trò khác.
3. Nêu nguồn, quần thể và cửa sổ cho từng thước đo.
4. Viết quyết định đạt, trượt và mơ hồ trước khi tạo giá trị.
5. Bỏ một thước đo dễ thu nhưng không có khả năng đổi quyết định.

## Đọc thêm

- Basili trình bày cách suy ra phép đo vận hành từ mục tiêu rõ ràng.
- Basili, Caldiera và Rombach áp dụng Goal Question Metric như hệ thống phản hồi và cải tiến.

- [Basili, Software Modeling and Measurement: The Goal/Question/Metric Paradigm](https://drum.lib.umd.edu/items/8119803a-362b-42ec-b6ce-2311713e7236)
- [Basili, Caldiera, and Rombach, The Goal Question Metric Approach](https://www.cs.toronto.edu/~sme/CSC444F/handouts/GQM-paper.pdf)

## Artifact lưu lại

Giữ [`outputs/measurement-report.json`](/api/resources/ai-engineering/agent-engineering/design-success-metrics/outputs/measurement-report.json). Nó xác định cổng bằng chứng cho prototype, pilot hoặc production.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/write-specifications-that-preserve-judgment) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/prototype-pilot-or-production)
