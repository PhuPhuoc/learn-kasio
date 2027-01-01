---
schema: 1
id: map-assumptions-and-risk
legacyId: phase-14-agent-engineering/49-map-assumptions-and-risk
title: Lập bản đồ giả định và xử lý rủi ro cao nhất trước
order: 49
numLabel: "49"
durationMin: 65
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 48.
summary: Bản đồ giả định cho thấy những điều phải đúng trước khi một tính năng
  trên roadmap đáng được xây.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/49-map-assumptions-and-risk/docs/en.md
---

## Mục tiêu học tập

- Chuyển đề xuất công việc thành giả định rõ ràng.
- Chấm riêng tác động, bất định và chi phí quay lui.
- Chọn thí nghiệm tiếp theo theo rủi ro.
- Thay giả định đã thử bằng bằng chứng và quyết định.

## Mỗi lần xây đều có điều kiện chưa chắc đúng

Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* sự cố có thể phụ thuộc vào những điều sau.

- Ngữ cảnh cảnh báo đủ nhận diện dịch vụ.
- Kỹ sư tin khuyến nghị do hệ thống đưa ra.
- Thời gian phản hồi mục tiêu có ý nghĩa với vận hành.
- Dữ liệu cần thiết truy cập được với quyền an toàn.
- Quy trình xảy ra đủ thường xuyên để đáng chi phí bảo trì.

Đây là các điều kiện để giải pháp có giá trị, dễ dùng, khả thi và an toàn.

## Nhóm giả định

| Nhóm | Câu hỏi |
|---|---|
| Giá trị | Kết quả đủ quan trọng không? |
| Khả dụng | Người dùng hiểu và hành động được không? |
| Khả thi | Dữ liệu hiện có và ràng buộc cho phép hệ thống tạo kết quả không? |
| Bền vững vận hành | Tổ chức duy trì được chi phí, sở hữu và vận hành không? |
| An toàn | Khi lỗi, hậu quả có nằm trong mức chấp nhận được không? |

Viết câu có thể bác bỏ. “Tính năng hữu ích” quá mơ hồ để kiểm. “Tám trong mười kỹ sư trực xác định đúng dịch vụ nhanh hơn với kết quả chỉ đọc” cho phép quan sát.

## Chấm rủi ro theo ba chiều

Lab dùng thang 1–5.

- **Tác động.** Thiệt hại nếu giả định sai.
- **Bất định.** Mức yếu của bằng chứng hiện có.
- **Tính khó đảo ngược.** Chi phí nếu chỉ học được sau khi đã cam kết.

Điểm ví dụ bằng tác động nhân bất định, cộng tính khó đảo ngược. Công thức dùng để buộc nhóm giải thích thứ tự xử lý điều chưa biết và có thể điều chỉnh theo dự án.

```mermaid
flowchart TD
    N0["Giả định"]
    N1["Chấm rủi ro"]
    N2["Rủi ro chưa giải lớn nhất"]
    N3["Thử nghiệm quyết định được"]
    N4["Kết quả bằng chứng"]
    N5["Ủng hộ"]
    N6["Xây có giới hạn"]
    N7["Bác bỏ"]
    N8["Đổi khung hoặc dừng"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N4 --> N7
    N7 --> N8
```

[Hình PNG · Giải quyết giả định rủi ro trước](/api/media/ai-engineering/sections/agent-engineering/assets/49-00.png)

## Thiết kế thí nghiệm có thể bác bỏ

Một phép thử có tuyên bố có thể sai, quần thể hoặc mẫu thực tế, kết quả quan sát được, ngưỡng đặt trước và quyết định riêng cho bằng chứng đạt, trượt hoặc mơ hồ.

Phép thử cần kiểm giả định, ngoài khả năng đội ngũ xây được ý tưởng.

## Khả năng quay lui thay đổi thứ tự

Quyết định khó đảo ngược và có hậu quả cao cần bằng chứng sớm. Phát lại dữ liệu chỉ đọc có thể đi trước tích hợp production. Adapter tạm đi trước migration. Khuyến nghị có người duyệt đi trước hành động tự động.

Cách chia thay đổi theo phần bất định cần xử lý.

## Thực hành xây dựng

Lab xếp hạng giả định, phân biệt mục đã thử với mục còn mở, chọn rủi ro mở cao nhất và ghi [`outputs/assumption-map.json`](/api/resources/ai-engineering/agent-engineering/map-assumptions-and-risk/outputs/assumption-map.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Đổi bằng chứng của giả định rủi ro cao nhất rồi quan sát thí nghiệm tiếp theo thay đổi thế nào.

## Bài tập

1. Viết năm giả định của một tính năng bạn muốn xây.
2. Thêm một giả định an toàn danh sách tính năng đã bỏ sót.
3. Đặt ngưỡng khiến bạn dừng triển khai.
4. Thay một thí nghiệm lớn bằng phép thử rẻ hơn có thể đưa đến quyết định.
5. So xếp hạng rủi ro với ưu tiên roadmap và giải thích độ lệch.

## Đọc thêm

- Barry Boehm tổ chức phát triển theo rủi ro, giải quyết bất định trước khi cam kết sâu hơn.
- Dardenne, van Lamsweerde và Fickas tinh chỉnh mục tiêu đồng thời làm rõ chướng ngại và ràng buộc.

- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948)
- [Dardenne, van Lamsweerde, and Fickas, Goal-Directed Requirements Acquisition](https://doi.org/10.1016/0167-6423(93)90021-G)

## Artifact lưu lại

Giữ [`outputs/assumption-map.json`](/api/resources/ai-engineering/agent-engineering/map-assumptions-and-risk/outputs/assumption-map.json). Bài tiếp theo dùng nó để chọn lát cắt nhỏ nhất tạo được bằng chứng có thể quyết định.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/discover-the-real-workflow) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/choose-the-smallest-testable-slice)
