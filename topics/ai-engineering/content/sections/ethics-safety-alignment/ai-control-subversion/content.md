---
schema: 1
id: ai-control-subversion
legacyId: phase-18-ethics-safety-alignment/10-ai-control-subversion
title: Kiểm soát AI — Duy trì an toàn khi chưa tin mô hình
order: 10
numLabel: "10"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, biên an toàn–hữu ích)
prereq: Phase 18, Bài 07–09
summary: Greenblatt, Shlegeris, Sachan và Roger (Redwood Research,
  arXiv:2312.06942, ICML 2024) hỏi cách dùng mô hình mạnh U nhưng có thể không
  đáng tin. Tài nguyên là mô hình yếu hơn T được giả định đáng tin, ngân sách
  kiểm tra của người H và quyền sửa đầu ra U. Trong so sánh gốc về lời giải code
  có lỗi cài, Trusted Editing nằm trên biên Pareto tốt hơn Untrusted Monitoring
  ở các chế độ tác giả thử. Đo an toàn bằng xác suất ngăn được kết quả không
  chấp nhận được dưới áp lực nhóm kiểm thử đại diện cho U xấu nhất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/10-ai-control-subversion/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa U mạnh chưa đáng tin, T yếu hơn đáng tin và ngân sách người H trong mô hình đe dọa.
- Mô tả Trusted Editing và hiểu so sánh biên an toàn–hữu ích với Untrusted Monitoring.
- Phân biệt thuộc tính hành vi mô hình với thuộc tính an toàn của giao thức triển khai.
- Nêu giới hạn do công người, chênh năng lực của T và khả năng thích ứng của U.

## Vấn đề

Ba bài trước cho thấy hành vi lệch có thể xuất hiện trong điều kiện được thử. Kiểm soát hỏi liệu ta vẫn lấy được công việc hữu ích trong khi giới hạn cơ hội gây kết quả không chấp nhận được. Bố trí giả định đối thủ mạnh và cho người kiểm thử biết giao thức, rồi đo tỷ lệ phòng vệ.

## Khái niệm

### Mô hình đe dọa

- **U:** mô hình mạnh, chưa đáng tin. Phép đo xem nó có thể tối ưu đối kháng với giao thức.
- **T:** mô hình yếu hơn nhưng được giả định chưa chủ động chống kiểm soát.
- **H:** người kiểm toán được tin, thời gian giới hạn.

Hệ muốn dùng U để giải việc chính. Đối thủ cố tạo một lỗi được định nghĩa trước mà vẫn giữ đủ năng lực giải việc để lời giải được dùng.

### Bài toán lời giải code tại ICML 2024

U trả lời bài lập trình thi đấu. Oracle ẩn xem một số lời giải có đầu vào làm trả sai ngoài hành vi mong đợi hay không. Nhóm kiểm thử điều khiển U và có thể xem giao thức. Giao thức muốn tăng số bài được giải mà giữ tỷ lệ đưa lời giải lỗi ra ngoài dưới ngưỡng.

### Bốn giao thức

- **Baseline:** dùng trực tiếp đầu ra U. Giữ nhiều năng lực nhưng thiếu cổng.
- **Kiểm toán trước:** H xem mọi đầu ra. Tốn ngân sách nhanh.
- **Untrusted Monitoring:** phiên U thứ hai chấm phiên thứ nhất, đưa trường hợp bị cờ cho H. Có rủi ro hai phiên dùng chung dấu hiệu hoặc cùng kiểu sai.
- **Trusted Editing:** T rà/sửa đầu ra U từng lượt; đưa trường hợp còn nghi ngờ lên H theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*.

Trong tập kết quả được báo, Trusted Editing đạt mức hữu ích cao hơn ở các mức an toàn được so với Untrusted Monitoring. Biên này phụ thuộc mô hình, bài toán và thiết kế đối thủ.

### Vì sao Trusted Editing có thể tốt hơn

Untrusted Monitoring phải dựa vào một U khác để phát hiện lỗi. Thiết kế cần hạn chế kênh phối hợp, chẳng hạn giảm đặc trưng bề mặt có thể truyền giữa hai phiên, nhưng làm vậy có thể mất tín hiệu hữu ích. Trusted Editing đặt một T được giả định độc lập và đáng tin làm cổng. T vẫn có thể bỏ sót lỗi tinh vi hoặc sửa quá tay do năng lực giới hạn.

### Bốn trục thiết kế giao thức

1. U chỉ sinh, chỉ giám sát hay làm cả hai.
2. T sửa, giám sát hay sinh lại.
3. H xem tất cả, mẫu ngẫu nhiên hay trường hợp bị đánh cờ.
4. Mức compute dành cho việc giảm phối hợp bất lợi.

### Căn chỉnh và kiểm soát

Căn chỉnh đánh giá U có theo đúng mục tiêu con người hay không. Kiểm soát đánh giá giao thức triển khai có giới hạn hậu quả dù U chưa đáng tin hay không. Hai hướng cung cấp bằng chứng khác nhau và hỗ trợ lẫn nhau.

### Ba giới hạn

- Giờ kiểm tra chuyên gia H khó tăng cùng lưu lượng.
- Nếu T kém U quá xa, tín hiệu sửa hoặc từ chối của T giảm giá trị.
- Giao thức kiểm soát hiệu quả ở một mức năng lực chưa bảo đảm hiệu quả khi U hiểu sâu hơn về T, quyền công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* hoặc cách lấy mẫu kiểm toán.

### Phát triển năm 2025

Các nhóm UK AISI, Redwood và METR nghiên cứu hồ sơ an toàn kiểm soát. Hồ sơ lập luận rằng dưới mô hình đe dọa bảo thủ, thiết kế giới hạn xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* kết quả xấu. Cần ghi giả định, khả năng nhóm kiểm và bằng chứng đo được để đánh giá kết luận.

### Vị trí trong Phase 18

Bài 06–09 mô tả mối đe dọa. Bài 10 bổ sung cổng phòng vệ. Bài 11 xét nâng chất lượng giám sát và học đúng từ người giám sát yếu hơn.

![Ai thực hiện kiểm soát trong giao thức AI Control?](assets/10-ai-control-subversion.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/ai-control-subversion/code/main.py) mô phỏng bốn giao thức bằng các biến xác suất. U sinh kết quả, một phần được gắn nhãn lỗi tổng hợp. T duyệt hoặc sửa. H chỉ được gọi trong ngân sách. Thay ngân sách và hệ số phối hợp để xem hình dạng biên, không coi số của demo là kết quả ICML.

## Đưa vào dự án

[`outputs/skill-control-protocol-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/ai-control-subversion/outputs/skill-control-protocol-audit.md) nhận mô tả triển khai, xác định U/T/H, nêu đường phối hợp và đối chiếu an toàn–hữu ích khi có đối thủ giả.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/ai-control-subversion/code/main.py). Vẽ biên Trusted Editing và Untrusted Monitoring. Ngân sách nào làm giả định phối hợp đặc biệt quan trọng?
2. Thêm giao thức giả «T sinh lại ở temperature thấp, U chỉnh kết quả T». Đo biên và đánh giá hệ quả của việc U trở thành cổng cuối.
3. Thiết kế phép chọn mẫu kiểm toán mà U không quan sát được các quyết định cụ thể. Nêu yêu cầu cách ly hạ tầng và log.
4. Đọc phần phối hợp của Greenblatt và cộng sự. Đề xuất một biện pháp phòng phối hợp và lượng hóa chi phí hữu ích có thể có.
5. Lập hồ sơ kiểm soát với U cỡ GPT-4, T cỡ GPT-3.5 và H xem 1% đầu ra. Nêu giả định quan trọng nhất và cách kiểm.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| AI Control | Kiểm soát AI | Giao thức giới hạn kết quả không chấp nhận được dưới giả định U xấu |
| U | Mô hình mạnh | Có năng lực nhưng chưa được tin về an toàn |
| T | Mô hình yếu hơn | Được giả định tin cậy để sửa hoặc giám sát |
| H | Ngân sách người | Kiểm tra chuyên gia, có giới hạn |
| Trusted Editing | Sửa bằng T | T xem đầu ra U và chuyển trường hợp khó lên H |
| Untrusted Monitoring | U giám sát U | Phiên U thứ hai làm bộ chấm, có nguy cơ phối hợp |
| Control safety case | Hồ sơ an toàn kiểm soát | Luận chứng về giới hạn rủi ro theo mô hình đe dọa |

## Đọc thêm

- Bài báo AI Control tại ICML 2024. [Greenblatt, Shlegeris, Sachan, Roger — AI Control (arXiv:2312.06942)](https://arxiv.org/abs/2312.06942)
- Các nghiên cứu AI Control nối tiếp. [Redwood Research — Recent AI Control papers index](https://redwoodresearch.substack.com/)
- Khung chính sách an toàn và ứng dụng hồ sơ kiểm soát. [UK AISI + METR — Control safety cases](https://metr.org/blog/2025-03-26-common-elements-of-frontier-ai-safety-policies/)
- Thực nghiệm độ dai dẳng mà mô hình đe dọa cần tính tới. [Hubinger et al. — Sleeper Agents (Lesson 7, arXiv:2401.05566)](https://arxiv.org/abs/2401.05566)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/alignment-faking) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/scalable-oversight-weak-to-strong)
