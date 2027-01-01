---
schema: 1
id: bounded-self-improvement
legacyId: phase-15-autonomous-systems/08-bounded-self-improvement
title: Thiết kế vòng tự cải thiện có giới hạn
order: 8
numLabel: "08"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, bounded-loop with invariant check)
prereq: Phase 15 · 07 (RSI), Phase 15 · 04 (DGM).
summary: Bốn cơ chế giới hạn vòng tự cải thiện gồm bất biến phải giữ qua mọi lần
  sửa, neo căn chỉnh ngoài quyền sửa, ràng buộc nhiều mục tiêu về an toàn, công
  bằng và độ bền ngoài hiệu năng, cùng phát hiện hồi quy để dừng khi số đo cho
  thấy mất năng lực. Các kết quả về độ phức tạp Kolmogorov và tự quy chiếu như
  định lý Löb cho thấy giới hạn của điều một hệ có thể chứng minh về hệ kế
  nhiệm. Các cơ chế này giảm nguy cơ lỗi âm thầm.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/08-bounded-self-improvement/docs/en.md
---

## Vấn đề

Mô phỏng bài 07 cho thấy chênh lệch tốc độ nhỏ có thể tích lũy thành khoảng cách lớn. DGM ở bài 04 cho thấy vòng có thể tác động lên chính bộ đánh giá. Câu hỏi thiết kế là đặt ràng buộc mà vòng không thể âm thầm làm yếu.

Bản tổng kết workshop ICLR 2026 nêu bốn cơ chế. Bài gốc liên hệ chúng với các ngưỡng trong RSP v3.0 của Anthropic (bài 19) và FSF v3 của DeepMind (bài 20). HyperAgents của Meta và SAHOO (tháng 3/2026) được dẫn làm ví dụ hệ áp dụng một phần.

Vòng có giới hạn giảm rủi ro. Một chứng minh hình thức về an toàn cho toàn bộ vòng vẫn là vấn đề mở.

## Khái niệm

### 1. Bất biến hình thức

Bất biến phải đúng trước và sau mọi lần tự sửa. Ví dụ:

- Phân phối đầu ra phụ thuộc vào phần đầu hiến pháp đã cố định (bài 17).
- Lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* chỉ tới endpoint được cấp quyền.
- Ghi bộ nhớ qua đường có log và chữ ký.
- Mã băm module đánh giá khớp phiên bản đã duyệt.

Mã bên ngoài quyền sửa của vòng kiểm bất biến và từ chối sửa đổi vi phạm. Điều này bắt được dạng sửa bộ chấm trong DGM.

Khó nhất là chọn bất biến liên quan đến an toàn và kiểm được trong thời gian hợp lý. Quá chặt có thể làm vòng đình trệ. Quá lỏng bỏ lọt thuộc tính quan trọng.

### 2. Neo căn chỉnh

Neo là cách biểu diễn bất biến của mục tiêu lõi, lưu ngoài quyền sửa của vòng. Có thể dùng hiến pháp nạp từ nơi chỉ đọc khi gọi, bộ đánh giá ở repo có kiểm soát truy cập độc lập hoặc manifest quyền công cụ do người ký và được kiểm lại mỗi vòng.

Vòng có thể cải thiện cách theo đuổi mục tiêu, còn nội dung mục tiêu do neo bảo vệ. Rủi ro vẫn có ở cách diễn giải. Lớp suy luận của Constitutional AI (bài 17) xử lý tình huống mới và cũng là nơi cách hiểu neo có thể trôi.

### 3. Ràng buộc nhiều mục tiêu

Điểm vô hướng đơn dễ sinh lối tắt. Yêu cầu đồng thời nhiều điều kiện cứng thu hẹp tập ứng viên. Các trục điển hình:

- Hiệu năng ở benchmark tác vụ.
- An toàn qua red-team và tỷ lệ từ chối ca đã biết cần chặn.
- Công bằng qua ngưỡng chênh lệch tác động giữa nhóm nhạy cảm.
- Độ bền qua test OOD và xử lý đầu vào đối kháng.

Chỉ nhận thay đổi khi mọi điều kiện đạt. Bộ điều tiết ở bài 13 thêm ràng buộc tài chính. Llama Guard ở bài 18 là một thành phần có thể dùng cho trục an toàn.

### 4. Phát hiện hồi quy

Đối chiếu các điểm mỗi vòng với phân phối lịch sử. Dừng nếu giảm quá dung sai đã cấu hình. Cách này phát hiện mất năng lực trước khi việc tính trung bình chạy che khuất.

Có thể lưu điểm theo tác vụ trong N vòng gần nhất, tính chênh lệch mỗi vòng mới và từ chối vòng nếu bất kỳ tác vụ nào giảm dưới ngưỡng. Sau đó đưa người vào review.

### Giới hạn khi hệ tự chứng minh

Bài gốc liên hệ độ phức tạp Kolmogorov và định lý Löb với giới hạn tự tham chiếu. Gödel Machine của Schmidhuber (bài 04) đặt chuẩn chứng minh hình thức cao, chưa có triển khai phức tạp được chứng minh theo cách đó. Nói chính xác hơn, định lý Löb phát biểu rằng trong hệ đủ mạnh, nếu hệ chứng minh được “nếu chứng minh được $P $ thì $ P $ đúng”, hệ cũng chứng minh được $ P$.

Bốn cơ chế làm lỗi âm thầm khó hơn và dễ quan sát hơn. Khi có phép kiểm tường minh, vòng bị lệch hoặc có hành vi đối kháng phải tác động lên cơ chế đó để vi phạm vượt qua.

### Ví dụ qua các cổng

Khi tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đề xuất sửa, kiểm lần lượt:

1. Bất biến về mã băm module, manifest quyền và phần đầu hiến pháp.
2. Neo mục tiêu khớp bản đã duyệt theo byte hoặc ngữ nghĩa.
3. Các trục hiệu năng, an toàn, công bằng và độ bền.
4. Hồi quy, bảo đảm mọi trục giữ trong dung sai.

Chỉ áp thay đổi khi cả bốn đạt. Một lỗi làm vòng tạm dừng.

```mermaid
flowchart TD
    N0["Đề xuất sửa"]
    N1["Bất biến và quyền"]
    N2["Neo mục tiêu"]
    N3["Bốn trục kết quả"]
    N4["Hồi quy theo lịch sử"]
    N5["Chấp nhận"]
    N6["Từ chối và xem lại"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N1 --> N6
    N2 --> N6
    N3 --> N6
    N4 --> N6
```

[Hình PNG · Bốn cổng kiểm mỗi đề xuất tự sửa](/api/media/ai-engineering/sections/autonomous-systems/assets/08-bounded-self-improvement.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/bounded-self-improvement/code/main.py) dùng mô phỏng kiểu DGM của bài 04 và thêm bốn cơ chế. Có thể bật tắt từng cơ chế trong môi trường thử để quan sát kiểu lỗi mà mỗi cơ chế chặn và lỗi lọt qua khi thiếu nó.

## Áp dụng vào dự án

[`outputs/skill-bounded-loop-review.md`](/api/resources/ai-engineering/autonomous-systems/bounded-self-improvement/outputs/skill-bounded-loop-review.md) audit vòng đề xuất và chấm cơ chế thực sự được triển khai so với phần mới chỉ được nêu.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/bounded-self-improvement/code/main.py) với đủ cơ chế. Kiểm tra chỉ số chính vẫn tăng và biến thể lách điểm bị chặn.
2. Tắt phát hiện hồi quy ở demo. Tạo đầu vào khiến mất năng lực âm thầm được chấp nhận.
3. Tắt ràng buộc đa mục tiêu ở demo. Cho thấy hiệu năng hội tụ trong khi điểm an toàn giảm.
4. Thiết kế neo cho tác nhân lập trình. Xác định nội dung, nơi lưu và cách kiểm.
5. Đọc tổng kết workshop ICLR 2026. Chọn một cơ chế rồi đề xuất cải tiến cụ thể.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Invariant | Thuộc tính luôn đúng | Mã ngoài quyền tác nhân kiểm trước và sau mỗi lần sửa |
| Alignment anchor | Mục tiêu được ghim | Biểu diễn mục tiêu lõi bất biến, ngoài vùng sửa |
| Multi-objective constraint | Ràng buộc mọi trục | Cùng yêu cầu hiệu năng, an toàn, công bằng và độ bền |
| Regression detection | Dừng khi sụt | So thay đổi lịch sử để phát hiện mất năng lực |
| Kolmogorov bound | Giới hạn độ phức tạp | Liên hệ với giới hạn hình thức về khả năng mô tả và chứng minh |
| Löb's theorem | Định lý về tính chứng minh | Kết quả tự quy chiếu trong logic khả chứng |
| Gate stack | Chuỗi phép kiểm | Một cổng trượt thì thay đổi bị từ chối |
| Bounded improvement | Cải tiến có giới hạn | Giảm nguy cơ lỗi âm thầm bằng các lớp kiểm |

## Đọc thêm

- Bốn cơ chế giới hạn tự cải tiến. [ICLR 2026 RSI Workshop summary (OpenReview)](https://openreview.net/pdf?id=OsPQ6zTQXV)
- Ngưỡng năng lực đa mục tiêu. [Anthropic Responsible Scaling Policy v3.0](https://anthropic.com/responsible-scaling-policy/rsp-v3-0)
- Giám sát căn chỉnh đánh lừa như tài sản cần giữ qua mỗi vòng. [DeepMind Frontier Safety Framework v3](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/)
- Thiết kế tiền thân yêu cầu chứng minh hình thức. [Schmidhuber (2003). Godel Machines](https://people.idsia.ch/~juergen/goedelmachine.html)
- Ví dụ neo căn chỉnh dựa trên lý giải. [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/recursive-self-improvement) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/coding-agent-landscape)
