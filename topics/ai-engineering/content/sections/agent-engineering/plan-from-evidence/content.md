---
schema: 1
id: plan-from-evidence
legacyId: phase-14-agent-engineering/44-plan-from-evidence
title: Lập kế hoạch thực thi có bằng chứng
order: 44
numLabel: "44"
durationMin: 65
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 43.
summary: Kế hoạch là đồ thị phụ thuộc. Mỗi thay đổi có lý do và mỗi nút kết thúc
  có phép chứng minh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/44-plan-from-evidence/docs/en.md
---

## Mục tiêu học tập

- Chuyển khung tác vụ thành hạng mục có căn cứ và phép kiểm chứng.
- Biểu diễn thứ tự bằng quan hệ phụ thuộc.
- Phát hiện thiếu dữ kiện, phụ thuộc không xác định và chu trình trước khi sửa.
- Xác định bước có thể chạy cùng nhau và bước phải chờ.

## Vì sao kế hoạch của agent thất bại

Kế hoạch yếu chỉ viết lại yêu cầu ở thì tương lai.

1. Cập nhật API.
2. Thêm test.
3. Cập nhật tài liệu.

Danh sách chưa chỉ ra đã tìm được gì, vì sao chọn các tệp đó, hợp đồng nào cần chốt trước và phần nào chạy đồng thời. Agent làm đủ từng dòng vẫn có thể tạo việc làm lại.

Mỗi hạng mục tốt có năm cam kết.

| Cam kết | Mục đích |
|---|---|
| Định danh | Mốc tham chiếu ổn định cho phụ thuộc và bàn giao |
| Thay đổi | Thay đổi hành vi hoặc hợp đồng nhỏ nhất |
| Căn cứ | Dữ kiện repo giải thích thay đổi |
| Phụ thuộc | Điều kiện công việc phải hoàn tất trước |
| Phép chứng minh | Phép kiểm cụ thể để đóng hạng mục |

## Chốt hợp đồng trước khi triển khai

Khi nhiều bề mặt dùng chung một hành vi, xác định hành vi trước. Test, code, tài liệu và tích hợp dùng chung hợp đồng đó để tránh mỗi nơi diễn giải một kiểu.

```mermaid
flowchart TD
    N0["Chốt hợp đồng"]
    N1["Triển khai"]
    N2["Tài liệu"]
    N3["Cổng tích hợp"]
    N0 --> N1
    N0 --> N2
    N1 --> N3
    N2 --> N3
```

[Hình PNG · DAG thể hiện bước nào có thể chạy song song](/api/media/ai-engineering/sections/agent-engineering/assets/44-00.png)

Đồ thị cho thấy chỗ chạy song song an toàn. Triển khai và tài liệu có thể chạy cùng lúc sau khi chốt hợp đồng. Tích hợp chờ cả hai.

## Để bằng chứng thay đổi kế hoạch

Dữ kiện repo phải có thể tác động đến công việc.

- Helper đã có loại bỏ nhu cầu thêm abstraction.
- Test tương thích buộc có migration.
- Ràng buộc triển khai chuyển đổi schema sang tác vụ khác.
- Kiểu response công khai đổi thứ tự giữa triển khai và tài liệu.

Nếu một dữ kiện không thể tác động đến quyết định, xem lại mức liên quan của nó.

## Thiết kế để chịu gián đoạn

Phiên lập trình có thể dừng bất ngờ. Hạng mục đủ nhỏ giúp phiên sau biết việc nào đã xong, phép chứng minh nào đã chạy, artifact nào đổi, phụ thuộc nào được gỡ và bước tiếp theo an toàn là gì.

Lưu kế hoạch cạnh công việc để trạng thái tồn tại ngoài ô đánh dấu trong chat.

## Xác thực kế hoạch

Từ chối chạy kế hoạch nếu gặp một trong các trường hợp sau.

- Định danh trùng.
- Hạng mục thiếu căn cứ.
- Hạng mục thiếu phép chứng minh.
- Phụ thuộc trỏ vào mục không tồn tại.
- Đồ thị có chu trình.
- Hành động bất khả nghịch đầu tiên xảy ra trước khi giải quyết điều bất định liên quan.

Năm phép đầu có thể kiểm bằng mã. Phép cuối cần phán đoán và phải được ghi rõ.

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/plan-from-evidence/code/main.py) mô hình hóa hạng mục, kiểm căn cứ, dùng sắp xếp topo để tính các đợt thực thi và ghi [`outputs/evidence-plan.json`](/api/resources/ai-engineering/agent-engineering/plan-from-evidence/outputs/evidence-plan.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Ví dụ có ba đợt. Chốt hợp đồng trước. Triển khai và tài liệu chạy cùng nhau. Cổng tích hợp chạy cuối.

## Áp dụng với agent lập trình

Yêu cầu agent tạo kế hoạch trước khi sửa tệp. Kiểm ba điều.

1. Tuyên bố về đường dẫn và hành vi có bằng chứng trong repo.
2. Mỗi hạng mục có một phép chứng minh hoàn tất rõ ràng.
3. Đồ thị hoãn thao tác đắt hoặc bất khả nghịch đến khi giải quyết điều bất định chi phối.

Phê duyệt các cam kết cụ thể trong kế hoạch.

## Bài tập

1. Thêm hạng mục migration cần con người phê duyệt rõ ràng.
2. Tạo chu trình và giải thích bất đồng sản phẩm ẩn sau nó.
3. Tách hạng mục có hai lệnh chứng minh.
4. Thêm hạng mục chạy được ở đợt hai mà không chạm hai nhánh sẵn có.
5. Hiển thị kế hoạch dạng Markdown và giữ JSON làm nguồn chuẩn.

## Đọc thêm

- Nuseibeh và Easterbrook mô tả mối quan hệ lặp giữa mục tiêu, đặc tả, đồng thuận và thay đổi.
- Mô hình xoắn ốc của Barry Boehm sắp công việc theo việc giải quyết rủi ro.

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf)
- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948)

## Artifact lưu lại

Giữ [`outputs/evidence-plan.json`](/api/resources/ai-engineering/agent-engineering/plan-from-evidence/outputs/evidence-plan.json). Bài sau dùng tệp này làm hợp đồng ủy quyền.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/frame-the-task-before-code) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/delegate-with-isolation)
