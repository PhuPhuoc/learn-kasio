---
schema: 1
id: write-specifications-that-preserve-judgment
legacyId: phase-14-agent-engineering/51-write-specifications-that-preserve-judgment
title: Viết đặc tả giữ được quyền phán đoán
order: 51
numLabel: "51"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 50.
summary: Đặc tả hữu ích cố định bất biến và bằng chứng, đồng thời để mở các lựa
  chọn triển khai có thể quay lui. Nó đặt ranh giới quyết định.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/51-write-specifications-that-preserve-judgment/docs/en.md
---

## Mục tiêu học tập

- Tách kết quả, bất biến, ví dụ, phần ngoài mục tiêu và phép chứng minh.
- Đánh dấu quyết định đã khóa, có giới hạn hoặc được giao.
- Giữ quyền phán đoán của agent ở lựa chọn ít tốn công và dễ quay lui.
- Đặt checkpoint con người khi đổi hậu quả hoặc hành vi công khai.

## Hai cực đoan của đặc tả

Thiếu đặc tả khiến agent đoán hệ thống. Đặc tả quá chi tiết có thể buộc agent chép lại một thiết kế đã sai. Phần ở giữa là hợp đồng có thể thực thi.

| Bề mặt | Mục đích |
|---|---|
| Kết quả | Hành vi quan sát được |
| Bất biến | Điều kiện phải đúng trong mọi trường hợp |
| Ví dụ | Ca cụ thể cho thấy ý định |
| Ngoài mục tiêu | Hành vi liền kề được loại có chủ đích |
| Chính sách quyết định | Lựa chọn nào đã khóa, có giới hạn hoặc được giao |
| Phép chứng minh | Bằng chứng bắt buộc trước khi hoàn tất |

## Ba chế độ quyết định

- **Đã khóa.** Agent không được chọn. Áp dụng cho tương thích công khai, thẩm quyền, an toàn, chi phí bất khả nghịch hoặc cam kết sản phẩm.
- **Có giới hạn.** Agent chọn trong biên rõ ràng, chẳng hạn ngân sách tìm kiếm, số lần thử, phụ thuộc cho phép hoặc họ giao diện đã biết.
- **Được giao.** Agent sở hữu quyết định và giải thích. Phù hợp cấu trúc cục bộ, tên, refactor dễ quay lui và chi tiết triển khai.

```mermaid
flowchart TD
    N0["Quyết định"]
    N1["Đánh giá hậu quả và khả năng hoàn tác"]
    N2["Hậu quả lớn"]
    N3["Khóa và xin người duyệt"]
    N4["Có biên an toàn"]
    N5["Agent đề xuất trong giới hạn"]
    N6["Dễ hoàn tác"]
    N7["Agent làm và chứng minh"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N1 --> N6
    N6 --> N7
```

[Hình PNG · Giao quyết định dựa vào hậu quả và khả năng hoàn tác](/api/media/ai-engineering/sections/agent-engineering/assets/51-00.png)

## Đặc tả hành vi qua ví dụ

Tính từ như “hữu ích”, “vững” hay “sẵn sàng production” khó chuyển thành phép kiểm. Tập nhỏ gồm ca thường, biên, lỗi và bị cấm cung cấp đầu vào cụ thể cho người xây và người xác minh.

Duy trì bất biến song song với ví dụ. Một ca đạt chỉ kiểm trường hợp của nó.

## Phép chứng minh phải khớp tuyên bố

- Unit test kiểm hợp đồng hàm cục bộ.
- Wire test kiểm serialize và truyền tải.
- Hành trình trình duyệt kiểm một đường đi trên giao diện.
- Tập phát lại kiểm hành vi trên ca đại diện.
- Audit log cho thấy ranh giới thẩm quyền được giữ.

Ghép lớp quan sát của phép kiểm với lớp tuyên bố.

## Để mở điều chưa biết có chủ đích

Đặc tả có thể cho phép dùng bất kỳ nguồn chỉ đọc nào trả kết quả trong ngân sách thời gian. Đây là quyết định được giao với giới hạn và phép chứng minh cụ thể.

Cập nhật đặc tả khi bằng chứng đổi. Ghi lý do đằng sau lựa chọn đã khóa và có giới hạn để nhóm sau sửa được mà không cần đào lại lịch sử.

## Thực hành xây dựng

Lab xác thực mọi bề mặt của hợp đồng, kiểm chế độ quyết định và ghi [`outputs/executable-specification.json`](/api/resources/ai-engineering/agent-engineering/write-specifications-that-preserve-judgment/outputs/executable-specification.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Đổi quyết định ghi production từ đã khóa sang được giao. Giải thích vì sao schema chấp nhận giá trị trong khi đánh giá rủi ro sản phẩm vẫn chặn thay đổi.

## Bài tập

1. Chuyển một ticket backlog thành sáu bề mặt đặc tả.
2. Thay ba chỉ dẫn triển khai bằng một bất biến và hai ví dụ.
3. Đánh dấu mọi quyết định và giải thích lựa chọn đã khóa hoặc có biên.
4. Gắn một bằng chứng cho mỗi bất biến.
5. Bỏ ràng buộc thiếu căn cứ hoặc lý do rủi ro.

## Đọc thêm

- Nuseibeh và Easterbrook nối mục tiêu, đặc tả chính xác, xác thực, đồng thuận và tiến hóa.
- Zave và Jackson phân biệt giả định môi trường, yêu cầu và đặc tả.
- Gotel và Finkelstein nghiên cứu cách giữ nguồn và lý do của yêu cầu.

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf)
- [Zave and Jackson, Four Dark Corners of Requirements Engineering](https://doi.org/10.1145/237432.237434)
- [Gotel and Finkelstein, An Analysis of the Requirements Traceability Problem](https://doi.org/10.1109/ICRE.1994.292398)

## Artifact lưu lại

Giữ [`outputs/executable-specification.json`](/api/resources/ai-engineering/agent-engineering/write-specifications-that-preserve-judgment/outputs/executable-specification.json) làm hợp đồng chung của agent lập trình và reviewer con người.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/choose-the-smallest-testable-slice) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/design-success-metrics)
