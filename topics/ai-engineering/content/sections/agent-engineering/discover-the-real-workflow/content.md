---
schema: 1
id: discover-the-real-workflow
legacyId: phase-14-agent-engineering/48-discover-the-real-workflow
title: Khám phá quy trình làm việc thực tế
order: 48
numLabel: "48"
durationMin: 70
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 47.
summary: Yêu cầu nằm phân tán trong thao tác, cách xử lý tạm, hồ sơ và bất đồng
  của những người tham gia. Cần tái dựng chúng từ bằng chứng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/48-discover-the-real-workflow/docs/en.md
---

## Mục tiêu học tập

- Mô hình hóa quy trình hiện tại thành các thao tác có thứ tự và bằng chứng.
- Phân biệt quan sát trực tiếp với lời kể hoặc suy luận.
- Tìm ma sát, bàn giao, thẩm quyền và trạng thái ẩn.
- Giữ tuyên bố chưa chắc chắn ở dạng có thể xem lại trước khi đưa vào yêu cầu.

## Bắt đầu từ hệ thống hiện tại

Tái dựng công việc đang diễn ra trước khi hỏi người dùng muốn thêm tính năng nào. Với mỗi bước, ghi các trường sau.

| Trường | Ví dụ |
|---|---|
| Người thực hiện | Kỹ sư trực |
| Sự kiện kích hoạt | Cảnh báo production đến |
| Hành động | Mở cảnh báo rồi tìm dashboard |
| Đầu vào | Payload cảnh báo và bản ghi triển khai |
| Đầu ra | Dịch vụ nghi vấn và người sở hữu |
| Ma sát | Chuyển ngữ cảnh qua ba công cụ |
| Thẩm quyền | Người chỉ huy sự cố duyệt thao tác ghi |
| Bằng chứng | Bản ghi màn hình, log sự cố hoặc runbook |

Quy trình vượt ra ngoài màn hình. Nó gồm thời gian chờ, sao chép, kênh phụ, phê duyệt, phục hồi lỗi và bước đã quá quen nên ít được nhắc tới.

## Mức độ chắc chắn của bằng chứng

1. **Hành vi trực tiếp.** Quan sát, trace, bản ghi hoặc sự kiện hệ thống.
2. **Artifact.** Ticket, runbook, log, biểu mẫu hoặc đầu ra hoàn thành.
3. **Hành vi được kể lại.** Một người mô tả mình làm gì.
4. **Suy luận.** Nhóm kết luận điều có khả năng xảy ra.

Cả bốn đều có ích. Hai mức đầu có thể chứng minh trực tiếp hành vi hiện tại. Gắn nhãn hai mức sau để độ tin cậy không tự tăng.

```mermaid
flowchart TD
    N0["Trigger"]
    N1["Hành động thứ nhất"]
    N2["Bàn giao"]
    N3["Hành động kế"]
    N4["Kết quả"]
    N5["Quan sát trực tiếp"]
    N6["Artifact"]
    N7["Hành vi được kể lại"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N5 --> N1
    N6 --> N2
    N7 --> N3
```

[Hình PNG · Tái dựng workflow từ hành vi thật](/api/media/ai-engineering/sections/agent-engineering/assets/48-00.png)

## Tìm bốn yếu tố

- **Ma sát.** Làm lại, trì hoãn, nhập lại hoặc phục hồi.
- **Trạng thái ẩn.** Dữ kiện giữ trong trí nhớ, chat hay ghi chú riêng.
- **Thẩm quyền.** Người hoặc hệ thống được phép thực hiện thay đổi có hậu quả.
- **Ngoại lệ.** Ca gặp tình huống lệch luồng chuẩn.

Tính năng AI thường hỏng tại bàn giao và ngoại lệ khi thiết kế chỉ xét đường thành công.

## Giữ các biến thể khi còn bất đồng

Hai người dùng có thể làm theo hai quy trình khác nhau vì vai trò, mức rủi ro, phiên bản quy trình, chuyên môn hoặc bất đồng thật về chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*. Giữ riêng biến thể đến khi hiểu nguyên nhân. Trộn chúng quá sớm có thể tạo quy trình chẳng ai thực hiện.

## Thực hành xây dựng

Lab lưu bằng chứng theo bước, xác thực thứ tự và độ tin cậy, tính tỷ lệ bằng chứng trực tiếp rồi ghi [`outputs/workflow-evidence.json`](/api/resources/ai-engineering/agent-engineering/discover-the-real-workflow/outputs/workflow-evidence.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Thêm nhánh ngoại lệ thiếu bản ghi triển khai. Giữ thứ tự luồng chính và ghi vị trí rẽ nhánh.

## Bài tập

1. Tái dựng một workflow từ log mà chưa phỏng vấn.
2. Phỏng vấn người dùng và đánh dấu từng tuyên bố còn thiếu bằng chứng trực tiếp.
3. Thêm ranh giới thẩm quyền và một bước phục hồi.
4. Biểu diễn hai biến thể quy trình riêng biệt.
5. Tìm một tính năng đề xuất bỏ bước nhìn thấy được nhưng vẫn để lại công việc ẩn.

## Đọc thêm

- Nuseibeh và Easterbrook xem khai thác yêu cầu là diễn giải, mô hình hóa và kiểm chứng.
- Gotel và Finkelstein nghiên cứu khó khăn khi lưu liên hệ giữa yêu cầu và nguồn.

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf)
- [Gotel and Finkelstein, An Analysis of the Requirements Traceability Problem](https://doi.org/10.1109/ICRE.1994.292398)

## Artifact lưu lại

Giữ [`outputs/workflow-evidence.json`](/api/resources/ai-engineering/agent-engineering/discover-the-real-workflow/outputs/workflow-evidence.json). Bài sau chuyển ma sát quan sát được và điều chưa chắc chắn thành bản đồ giả định.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/outcomes-before-output) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/map-assumptions-and-risk)
