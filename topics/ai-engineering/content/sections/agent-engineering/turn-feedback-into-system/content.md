---
schema: 1
id: turn-feedback-into-system
legacyId: phase-14-agent-engineering/46-turn-feedback-into-system
title: Biến lần chỉnh hướng agent thành cải tiến hệ thống
order: 46
numLabel: "46"
durationMin: 65
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 37–41.
summary: Sửa trong chat giúp một lượt chạy. Đưa bài học vào test, ranh giới, ví
  dụ hoặc công cụ sẽ giúp các lượt sau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md
---

## Mục tiêu học tập

- Chuyển chỉnh hướng agent thành biện pháp kiểm soát bền vững.
- Đặt biện pháp vào lớp sớm nhất đủ khả năng ngăn tái diễn.
- Khử bài học trùng bằng dấu vân tay ổn định.
- Loại bỏ biện pháp khi rủi ro đã đổi hoặc được xử lý bằng cách tốt hơn.

## Lần chỉnh hướng là bằng chứng

Yêu cầu agent dừng sửa một tệp cho thấy ranh giới phạm vi chưa thực thi được. Nhận xét đầu ra sai cấu trúc gợi ý thiếu ví dụ hoặc test. Lỗi thiết lập lặp lại cho thấy kiến thức môi trường cần được tự động hóa.

Mỗi chỉnh hướng cho thông tin về cách hệ thống làm việc.

## Đưa biện pháp về lớp có thể ngăn lỗi sớm nhất

| Lỗi lặp lại | Nơi lưu biện pháp |
|---|---|
| Kết quả sai hoặc hồi quy | Test hoặc eval |
| Thao tác ngoài phạm vi hoặc thiếu an toàn | Phạm vi hoặc chính sách quyền |
| Lỗi thiết lập hoặc lệnh lặp lại | Tự động hóa hoặc công cụ |
| Sai định dạng đầu ra lặp lại | Ví dụ chuẩn kèm validator |
| Quy ước cục bộ mơ hồ | Hướng dẫn kèm phép kiểm theo kịch bản |
| Bất đồng về sản phẩm | Bản ghi quyết định của con người |

Kiểm soát sớm thường ít tốn công. Kiểu dữ liệu có thể ngăn trạng thái sai trước lúc review. Test tập trung có thể thực thi điều kiện mà agent dễ quên nếu chỉ ghi thành lời.

```mermaid
flowchart TD
    N0["Điều chỉnh quan sát được"]
    N1["Tìm nguyên nhân"]
    N2["Chọn lớp sở hữu"]
    N3["Ví dụ hoặc kiểu"]
    N4["Lần sau có thêm kiểm soát"]
    N5["Test hoặc eval"]
    N6["Phạm vi hoặc policy"]
    N7["Tự động hóa"]
    N8["Quyết định của người"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N2 --> N5
    N5 --> N4
    N2 --> N6
    N6 --> N4
    N2 --> N7
    N7 --> N4
    N2 --> N8
    N8 --> N4
```

[Hình PNG · Đưa điều chỉnh về lớp chịu trách nhiệm sớm nhất](/api/media/ai-engineering/sections/agent-engineering/assets/46-00.png)

## Bản ghi cải tiến từ phản hồi

Ghi triệu chứng, nguyên nhân gốc, hậu quả, số lần tái diễn, biện pháp đã chọn, phép kiểm biện pháp, người sở hữu và ngày đánh giá lại hoặc loại bỏ.

Ưu tiên những lần tái diễn hoặc hậu quả đủ lớn để đáng thêm độ phức tạp lâu dài.

## Tách nguyên nhân khỏi triệu chứng

“Agent sửa README” là triệu chứng. Các nguyên nhân có thể là tác vụ cho phép cả gốc repo, tài liệu được coi ngầm là an toàn, kế hoạch gộp triển khai với tài liệu hoặc hai worker có quyền sở hữu chồng lấn.

Mỗi nguyên nhân cần biện pháp khác. Quy tắc chỉ lặp câu mô tả triệu chứng dễ bỏ lọt biến thể kế tiếp.

## Biện pháp kiểm soát có thể lỗi thời

Kiểm soát cũ có thể mâu thuẫn, phình ngữ cảnh và mô tả hệ thống đã thay đổi. Đặt phép kiểm để xem có thể bỏ mỗi quy tắc khi kiến trúc đổi, có kiểm soát thực thi được mạnh hơn, lỗi không tái diễn trong cửa sổ đủ dài hoặc chi phí cản trở lớn hơn rủi ro ngăn được.

Mục tiêu là hệ thống nhỏ nhất còn giữ được bài học đã kiểm chứng.

## Thực hành xây dựng

Lab phân loại lần chỉnh hướng, chuyển chúng thành biện pháp, dùng dấu vân tay tìm trùng và ghi [`outputs/feedback-ratchet.json`](/api/resources/ai-engineering/agent-engineering/turn-feedback-into-system/outputs/feedback-ratchet.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Thêm hai chỉnh hướng diễn đạt khác nhau nhưng cùng nguyên nhân. Cải thiện chuẩn hóa để hợp nhất hai điều đó và giữ riêng các lỗi không liên quan.

## Bài tập

1. Lấy năm lần chỉnh hướng từ phiên lập trình gần đây và phân loại đúng lớp chịu trách nhiệm.
2. Thay một quy tắc văn xuôi bằng test thực thi được.
3. Thêm trọng số hậu quả để một lỗi nghiêm trọng có thể thành biện pháp ngay lần đầu.
4. Thêm người sở hữu và ngày đánh giá việc loại bỏ vào đầu ra lab.
5. Review một hướng dẫn hiện có và chỉ xóa sau khi chứng minh đã có biện pháp mạnh hơn.

## Đọc thêm

- Goal Question Metric của Basili, Caldiera và Rombach chuyển mục tiêu thành câu hỏi và phép đo vận hành.
- Reflexion của Shinn và cộng sự dùng dấu vết phản hồi để cải thiện quyết định mà giữ nguyên trọng số.
- Self-Refine của Madaan và cộng sự sử dụng phản hồi và sửa lặp trong một tác vụ.

- [Basili, Caldiera, and Rombach, The Goal Question Metric Approach](https://www.cs.toronto.edu/~sme/CSC444F/handouts/GQM-paper.pdf)
- [Shinn et al., Reflexion](https://arxiv.org/abs/2303.11366)
- [Madaan et al., Self-Refine](https://arxiv.org/abs/2303.17651)

## Artifact lưu lại

Giữ [`outputs/feedback-ratchet.json`](/api/resources/ai-engineering/agent-engineering/turn-feedback-into-system/outputs/feedback-ratchet.json) làm kết quả lâu dài của lộ trình kỹ thuật có agent hỗ trợ và đầu vào cho cải tiến workbench sau này.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/delegate-with-isolation) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/outcomes-before-output)
