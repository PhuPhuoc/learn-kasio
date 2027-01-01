---
schema: 1
id: choose-the-smallest-testable-slice
legacyId: phase-14-agent-engineering/50-choose-the-smallest-testable-slice
title: Chọn lát cắt nhỏ nhất có thể thay đổi quyết định
order: 50
numLabel: "50"
durationMin: 65
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 49.
summary: Một lát cắt nhỏ có ích khi nó chứng minh điều quan trọng. Chọn phần
  triển khai đủ để kết quả ảnh hưởng quyết định tiếp theo.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/50-choose-the-smallest-testable-slice/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa lát cắt theo giả định nó có thể kiểm.
- Cân bằng giá trị, mức giảm bất định, công sức và hậu quả.
- Thu bằng chứng bằng cách dễ quay lui trước khi cam kết production.
- Loại lát cắt bỏ qua phần rủi ro nhất của workflow.

## Lát cắt dọc tạo bằng chứng xuyên suốt

Một lát cắt hữu ích đi qua lượng workflow thực tối thiểu để quan sát kết quả. Có thể giảm số người, dữ liệu, thời gian và năng lực, miễn vẫn giữ đúng điều bất định cần thử.

- Phát lại chỉ đọc mười sự cố thật để kiểm khả năng xác định dịch vụ và độ tin tưởng của người vận hành.
- Dashboard trau chuốt dùng dữ liệu tổng hợp có thể kiểm độ dễ hiểu, còn tính khả thi của dữ liệu thực cần phép thử khác.
- Tự động khắc phục trên production thử nhiều thứ cùng lúc với hậu quả không chấp nhận được.

## Xác định bộ bằng chứng bắt buộc trước

Chuyển các giả định mở rủi ro cao nhất thành bộ phép chứng minh bắt buộc. Chỉ chấm các ứng viên bao phủ toàn bộ bộ đó.

| Chiều | Hướng ưu tiên |
|---|---|
| Giá trị kết quả | Cao hơn |
| Mức giảm bất định | Cao hơn |
| Công sức | Thấp hơn |
| Hậu quả | Thấp hơn |
| Khả năng quay lui | Cao hơn |

Điểm trong lab cố ý đơn giản. Cổng bao phủ bằng chứng quan trọng hơn phép tính điểm.

```mermaid
flowchart TD
    N0["Bằng chứng bắt buộc"]
    N1["Lát cắt A"]
    N2["Lát cắt B"]
    N3["Lát cắt C"]
    N4["Đủ bằng chứng?"]
    N5["Thiếu"]
    N6["Loại"]
    N7["Đủ"]
    N8["So công sức và rủi ro"]
    N9["Chọn một lát cắt"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N1 --> N4
    N2 --> N4
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N4 --> N7
    N7 --> N8
    N8 --> N9
```

[Hình PNG · Lát cắt nhỏ vẫn phải đủ bằng chứng](/api/media/ai-engineering/sections/agent-engineering/assets/50-00.png)

## Những lát cắt có vẻ tối thiểu

- **Chỉ giao diện.** Bỏ qua bất định dữ liệu và vận hành.
- **Chỉ hạ tầng.** Chứng minh khả năng kỹ thuật và còn thiếu phép thử giá trị cho người dùng.
- **Chỉ đường thành công.** Bỏ ngoại lệ tạo nhiều rủi ro nhất.
- **Chỉ demo.** Có artifact dễ trình diễn nhưng chưa có phép đo lặp lại được.
- **Xây nền tảng trước.** Tạo cơ chế tái sử dụng khi chưa chốt bằng chứng cho một quy trình.

## Thêm quy tắc dừng

Trước khi triển khai, ghi rõ nếu lát cắt trượt thì dừng theo đuổi kết quả, đổi nhóm người dùng hoặc tình huống, thử cơ chế khác, thu bằng chứng tốt hơn hay thu hẹp quyền. Kết quả khác nhau cần có thể dẫn đến hành động khác nhau.

## Thực hành xây dựng

Lab lọc ứng viên theo bằng chứng bắt buộc, chấm lát cắt đạt điều kiện và ghi [`outputs/slice-decision.json`](/api/resources/ai-engineering/agent-engineering/choose-the-smallest-testable-slice/outputs/slice-decision.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Thêm ứng viên rẻ hơn chỉ chứng minh một giả định bắt buộc. Nó vẫn bị loại nếu thiếu các bằng chứng khác, kể cả khi điểm số cao.

## Bài tập

1. Thiết kế ba lát cắt cho cùng kết quả ở ba mức hậu quả khác nhau.
2. Nêu bộ bằng chứng bắt buộc trước khi chấm.
3. Bỏ một năng lực và vẫn giữ phép chứng minh có thể quyết định.
4. Thêm quy tắc dừng cho pilot thất bại.
5. Chỉ ra thành phần nền tảng tái sử dụng nào nên chờ sau lát cắt.

## Đọc thêm

- Barry Boehm gắn mỗi vòng phát triển với rủi ro cần giải quyết.
- Lenarduzzi và Taibi khảo sát sự mơ hồ trong cách định nghĩa “tối thiểu” và “khả dụng” của MVP.

- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948)
- [Lenarduzzi and Taibi, MVP Explained: A Systematic Mapping Study on the Definitions of Minimal Viable Product](https://arxiv.org/abs/1609.07592)

## Artifact lưu lại

Giữ [`outputs/slice-decision.json`](/api/resources/ai-engineering/agent-engineering/choose-the-smallest-testable-slice/outputs/slice-decision.json) để giải thích vì sao đây là lát cắt nhỏ nhất có thể thay đổi quyết định.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/map-assumptions-and-risk) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/write-specifications-that-preserve-judgment)
