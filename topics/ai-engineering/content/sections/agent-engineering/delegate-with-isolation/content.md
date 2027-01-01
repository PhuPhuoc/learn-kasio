---
schema: 1
id: delegate-with-isolation
legacyId: phase-14-agent-engineering/45-delegate-with-isolation
title: Ủy quyền công việc agent bằng cô lập và hợp đồng tích hợp
order: 45
numLabel: "45"
durationMin: 70
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 39 và 44.
summary: Agent song song tiết kiệm thời gian khi công việc độc lập. Phần phụ
  thuộc chung cần được xử lý trước để tránh chuyển công sức triển khai thành
  công sức điều phối.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md
---

## Mục tiêu học tập

- Quyết định có nên ủy quyền dựa trên mức độc lập thực tế.
- Giao mỗi worker quyền sở hữu tệp độc quyền và phép chứng minh rõ ràng.
- Tính đợt thực thi từ quan hệ phụ thuộc.
- Thiết kế hợp đồng tích hợp an toàn.

## Kiểm tra khả năng chạy song song

Ủy quyền khi có ít nhất một điều kiện.

- Hai khảo sát trả lời độc lập hai câu hỏi khác nhau.
- Hai phần triển khai sở hữu tập tệp và hợp đồng rời nhau.
- Reviewer có thể kiểm artifact hoàn thành với quyền chỉ đọc.
- Phép kiểm bên ngoài mất nhiều thời gian có thể chạy trong lúc công việc cục bộ tiếp tục.

Chạy tuần tự khi các agent cần cùng tệp, cùng quyết định chưa chốt hoặc cùng môi trường có trạng thái biến đổi.

## Đơn vị công việc dưới dạng hợp đồng

| Trường | Nghĩa |
|---|---|
| Mục tiêu | Một kết quả quan sát được |
| Chủ sở hữu | Một worker chịu trách nhiệm |
| Đường dẫn | Quyền ghi độc quyền |
| Phụ thuộc | Đơn vị phải xong trước khi bắt đầu |
| Phép chứng minh | Bằng chứng chính xác cần trả về cho người tích hợp |
| Bàn giao | Tệp đổi, quyết định đã đưa ra và rủi ro còn lại |

Thay yêu cầu rộng như “lo backend” bằng đơn vị cụ thể như “kiểm email trùng trong `app/accounts.py` và chứng minh bằng test tài khoản tập trung”.

## Ba lớp cô lập

1. **Hệ tệp.** Worktree hoặc sandbox riêng ngăn ghi nhầm lên tệp dùng chung.
2. **Quyền sở hữu.** Hợp đồng ngăn hai worker cố ý sửa cùng đường dẫn.
3. **Trạng thái.** Log và đầu ra riêng ngăn worker này ghi đè bằng chứng của worker khác.

Hai worktree riêng vẫn có thể tạo thiết kế xung đột. Hợp đồng tích hợp cần chốt giao diện chung trước khi bắt đầu.

```mermaid
flowchart TD
    N0["Kế hoạch đã duyệt"]
    N1["Đơn vị API"]
    N2["Bằng chứng và bàn giao API"]
    N3["Đơn vị tài liệu"]
    N4["Bằng chứng và bàn giao tài liệu"]
    N5["Review tích hợp chỉ đọc"]
    N6["Cổng xác minh toàn phần"]
    N0 --> N1
    N1 --> N2
    N0 --> N3
    N3 --> N4
    N2 --> N5
    N4 --> N5
    N5 --> N6
```

[Hình PNG · Điều phối công việc độc lập, rồi tích hợp có kiểm soát](/api/media/ai-engineering/sections/agent-engineering/assets/45-00.png)

## Nhiệm vụ của người tích hợp

1. Xác nhận từng bàn giao khớp phạm vi được giao.
2. Đọc đầu ra bằng chứng trực tiếp.
3. Gộp thay đổi theo thứ tự phụ thuộc.
4. Chạy cổng xác minh xuyên các đơn vị.
5. Từ chối mở rộng phạm vi ngầm.
6. Ghi xung đột thành quyết định mới để review.

Nếu phải viết lại phần lớn kết quả của worker khi tích hợp, xem lại cách phân rã ban đầu.

## Vai trò con người và agent

Con người chịu trách nhiệm cho quyết định đổi hành vi công khai, rủi ro, thẩm quyền hoặc chi phí bất khả nghịch. Agent có thể sở hữu khảo sát, triển khai, xác minh và review có biên.

Điều chỉnh mức tự chủ theo bằng chứng và khả năng quay lui. Đặt checkpoint khi hậu quả cao.

## Thực hành xây dựng

Lab kiểm đường dẫn chồng lấn, xác thực phụ thuộc, tính đợt thực thi an toàn và ghi [`outputs/delegation-plan.json`](/api/resources/ai-engineering/agent-engineering/delegate-with-isolation/outputs/delegation-plan.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Đổi đơn vị tài liệu để sở hữu `app/`. Kế hoạch phải chặn vì đường dẫn cha chồng với đơn vị API.

## Bài tập

1. Chia một thay đổi thực thành hai đơn vị độc lập và một người tích hợp.
2. Tìm cách chia song song tưởng độc lập. Nêu quyết định dùng chung.
3. Thêm worker khảo sát chỉ đọc, trả bảng dữ kiện.
4. Thêm cổng merge kiểm tập tệp đổi cuối theo hợp đồng của mọi đơn vị.
5. Xác định quy tắc hủy worker khi phụ thuộc mất hiệu lực.

## Đọc thêm

- Reid Smith phân tích chính thức cách phân bổ tác vụ phân tán và báo cáo kết quả.
- Eric Horvitz bàn về thời điểm tự động hóa nên hành động hoặc trả quyền điều khiển cho người dùng.

- [Reid Smith, The Contract Net Protocol](https://doi.org/10.1109/TC.1980.1675516)
- [Eric Horvitz, Principles of Mixed-Initiative User Interfaces](https://dl.acm.org/doi/10.1145/302979.303030)

## Artifact lưu lại

Giữ [`outputs/delegation-plan.json`](/api/resources/ai-engineering/agent-engineering/delegate-with-isolation/outputs/delegation-plan.json) để biết vì sao cách chia an toàn, ai sở hữu đường dẫn nào và người tích hợp cần nhận bằng chứng gì.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/plan-from-evidence) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/turn-feedback-into-system)
