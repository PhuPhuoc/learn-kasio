---
schema: 1
id: build-the-feedback-ratchet
legacyId: phase-14-agent-engineering/54-build-the-feedback-ratchet
title: Xây vòng cải tiến từ phản hồi có chủ sở hữu và điều kiện loại bỏ
order: 54
numLabel: "54"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 46 và 53.
summary: Phát hành đóng một vòng xây dựng và mở vòng học. Bằng chứng cần dẫn đến
  thay đổi mà ai đó chịu trách nhiệm.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md
---

## Mục tiêu học tập

- Chuyển sự cố, eval, hành vi người dùng và chỉnh hướng thành việc có chủ sở hữu.
- Định tuyến từng tín hiệu tới ngữ cảnh, eval, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*, runtime hoặc backlog.
- Ưu tiên lỗi tái diễn theo mức nghiêm trọng và tần suất.
- Đặt điều kiện loại bỏ cho từng biện pháp kiểm soát.
- Truyền đạt quyết định bàn giao với bằng chứng, đánh đổi và người chịu trách nhiệm.

## Phản hồi là hạ tầng

Nhóm có thể thu trace, eval, ticket hỗ trợ và log sự cố mà chưa cải thiện được gì. Cần đường chuyển từ quan sát đến thay đổi bền vững có chủ sở hữu và phép chứng minh.

1. Quan sát một tín hiệu cụ thể.
2. Nối nó với kết quả, ràng buộc hoặc giả định.
3. Tìm lớp hệ thống sớm nhất sở hữu nguyên nhân.
4. Tạo một thay đổi có biên.
5. Xác minh khả năng tái diễn đã giảm.
6. Kiểm lại xem biện pháp có cần giữ hay không.

## Định tuyến đến lớp chịu trách nhiệm

| Tín hiệu | Đích |
|---|---|
| Dương tính giả, hồi quy hoặc kết quả sai | Eval hoặc test |
| Thiếu ngữ cảnh, làm trùng hoặc dữ kiện cũ | Nguồn ngữ cảnh hoặc đường truy xuất |
| Hành động thiếu an toàn hoặc khoảng trống thẩm quyền | Chính sách hoặc biên quyền |
| Timeout, bão retry hoặc phụ thuộc không dùng được | Kiểm soát runtime |
| Nhu cầu sản phẩm mới hoặc đánh đổi chưa chốt | Hạng mục backlog đã định hình |

Xử lý ở lớp sớm nhất có tác dụng. Ưu tiên test hoặc quyền thực thi được khi chúng có thể ngăn lỗi.

```mermaid
flowchart TD
    N0["Tín hiệu"]
    N1["Kết quả hoặc ràng buộc"]
    N2["Nguyên nhân gốc"]
    N3["Lớp chịu trách nhiệm"]
    N4["Kiểm soát được lưu"]
    N5["Xác minh"]
    N6["Lần chạy sau"]
    N7["Đến điều kiện gỡ"]
    N8["Loại hoặc thay kiểm soát"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N0
    N5 --> N7
    N7 --> N8
```

[Hình PNG · Vòng phản hồi có người phụ trách và điều kiện gỡ](/api/media/ai-engineering/sections/agent-engineering/assets/54-00.png)

## Quyền sở hữu là một phần của biện pháp

Mỗi việc cần một chủ sở hữu, độ ưu tiên theo hậu quả và tái diễn, artifact cần đổi, phép chứng minh, cửa sổ xem lại hoặc hết hạn và điều kiện loại bỏ. Chỉ định chủ sở hữu để quan sát trở thành công việc xử lý được.

## Loại bỏ kiểm soát đã lỗi thời

Tích lũy chính sách có thể gây mâu thuẫn và tốn công. Xem lại khi kiến trúc hay workflow đổi, đã có bất biến tầng thấp thay thế lời nhắc tầng cao, lỗi đã vắng mặt qua cửa sổ chọn trước hoặc biện pháp cản công việc hợp lệ thường xuyên hơn số lần ngăn tác hại. Dùng bằng chứng để quyết định bỏ.

## Kết nối phản hồi sản phẩm với phản hồi về agent lập trình

Cùng một vòng cải tiến phục vụ hai lộ trình.

- Bằng chứng sản phẩm đổi khung kết quả, giả định, lát cắt hoặc kế hoạch đo.
- Chỉnh hướng agent đổi test, ngữ cảnh, phạm vi, tự động hóa hoặc bàn giao.
- Sự cố có thể đổi đồng thời biên sản phẩm và agent workbench.

Định hình công việc tiếp tục qua mỗi thay đổi được chấp nhận.

## Thực hành xây dựng

Lab phân loại tín hiệu, tạo việc cải tiến có người sở hữu, xếp ưu tiên và ghi [`outputs/feedback-backlog.json`](/api/resources/ai-engineering/agent-engineering/build-the-feedback-ratchet/outputs/feedback-backlog.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Thêm tín hiệu timeout runtime và xác nhận nó được đưa đến lớp runtime.

## Lab thực hành: Chịu trách nhiệm cho một quyết định sau thất bại

Chọn một workflow trong dự án hồ sơ nghề nghiệp, đi qua một quyết định, một thí nghiệm nhỏ và một lần review. Lưu bằng chứng trong [mẫu bằng chứng bàn giao nghề nghiệp](/api/resources/ai-engineering/agent-engineering/build-the-feedback-ratchet/outputs/career-delivery-evidence.md).

Lab Python tạo các mục backlog mẫu để chuẩn bị. Lấy quan sát người dùng, số đo can thiệp và bằng chứng kỹ năng từ phần bài tập thực hành tương ứng.

### 1. Xác định điều đã xảy ra

Ghi người dùng, tác vụ, quy trình hiện tại và kết quả muốn cải thiện. Trỏ đến quan sát có đồng thuận, hồ sơ hỗ trợ đã che dữ liệu hoặc trace tái lập được. Phân biệt quan sát trực tiếp, lời kể và suy luận.

Tìm một thất bại như giả định bị bác bỏ, đầu ra khó dùng, chi phí bất ngờ hoặc bàn giao chậm. Giải thích bằng chứng nào đổi cách hiểu và quyết định nào cần đưa ra.

Nếu chưa thể làm việc với người dùng, mô phỏng với đồng nghiệp hoặc một kịch bản được nêu rõ. Gắn nhãn mô phỏng và giữ riêng khỏi bằng chứng người thật. Chỉ ghi phỏng vấn, phê duyệt, mức sử dụng và tác động kinh doanh khi có quan sát tương ứng.

### 2. Tiến triển trong thẩm quyền hiện có

Liệt kê điều chưa biết và chọn thao tác rẻ, có thể đảo ngược để giải quyết điều có hậu quả lớn nhất. Nêu việc bạn được quyết, việc theo thỏa thuận có biên và việc cần cấp quyền trước khi chạy.

Ví dụ, chuẩn bị phát lại offline đã che dữ liệu trong lúc chờ quyền dùng dữ liệu khách hàng. Tiếp tục phần việc đã được phép và nêu rõ quyết định bị chặn. Quyền truy cập và phê duyệt vẫn theo ranh giới hiện có.

### 3. So các phương án và báo cáo người ra quyết định

Viết bản tóm tắt cho người cần đưa ra quyết định mà chưa cần chi tiết triển khai. Bao gồm:

- Vấn đề người dùng và bằng chứng làm kế hoạch đổi.
- Tối thiểu hai phương án, gồm cách thủ công rẻ hơn hoặc không xây nếu khả thi.
- Đánh đổi về chất lượng, tương tác, công sức, chi phí vận hành và rủi ro.
- Khuyến nghị, điều còn bất định và quyết định cần đưa ra.
- Người chịu trách nhiệm quyết định, các bên bị ảnh hưởng và hạn quyết định.

Nhờ đồng nghiệp đóng vai một bên bị ảnh hưởng và chất vấn một đánh đổi. Ghi phản đối và tác động lên khuyến nghị. Gắn nhãn phản hồi nhập vai là mô phỏng. Đồng thuận thực tế cần xác nhận từ chính bên liên quan.

### 4. Chạy thí nghiệm có biên

Chọn prototype, pilot hoặc production theo câu hỏi cần trả lời. Nêu trước đối tượng, dữ liệu, quyền, thời lượng, rollback và điều kiện tiếp tục, đổi hướng hay dừng.

Đi qua tương tác từ điểm bắt đầu của người dùng đến khi hoàn tất tác vụ. Có một ca sai đầu ra hoặc thiếu dữ liệu. Quan sát người dùng có tự nhận ra, sửa và phục hồi được hay phải dựa vào trợ giúp ngầm.

Tính thời gian review và sửa của con người vào quy trình. Một phản hồi mô hình nhanh hơn vẫn có thể khiến tổng tác vụ chậm hoặc khó tin hơn.

### 5. So kết quả và chi phí đơn vị

Ghi mốc ban đầu và lần đo sau với cùng định nghĩa thước đo, quần thể tác vụ, cách thu và cửa sổ quan sát có thể so. Lưu số mẫu, tiêu chí loại và liên kết bằng chứng cạnh số liệu. Nếu điều kiện đổi, giải thích giới hạn so sánh.

Đo ít nhất một kết quả người dùng, một rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* chất lượng hoặc an toàn và tổng công review của con người. Ghi cả kết quả trượt. Mẫu nhỏ hoặc mô phỏng cho phép rút bài học trong phạm vi thử nghiệm. Tác động kinh doanh cần bằng chứng khác phù hợp.

Ước tính chi phí mỗi tác vụ hoàn tất thành công từ lần gọi mô hình, retry, dịch vụ hỗ trợ và review. Nêu giả định đơn giá lao động và tách mức dùng đo được khỏi ước tính. So chi phí với cách làm thủ công hoặc giả định giá trị của dự án.

Xem [bài FinOps cho LLM](https://aiengineeringfromscratch.com/lesson?path=phases/17-infrastructure-and-production/27-finops-llms) để đi sâu vào quy chi phí và kinh tế đơn vị. Cân nhắc đổi mô hình, thu hẹp quy trình hoặc giữ một bước thủ công theo bằng chứng.

### 6. Khép vòng cải tiến

Dùng tiêu chí đã công bố để đề xuất tiếp tục, thay đổi hoặc dừng. Khi bằng chứng chưa đủ, nêu quan sát thiếu và phép thử có biên tiếp theo. Ghi phản hồi của người chịu trách nhiệm quyết định. Để trạng thái chờ nếu họ chưa quyết.

Chọn một cải tiến cho quy trình bàn giao, chẳng hạn khung tác vụ rõ hơn, walkthrough người dùng sớm hơn, checklist review chính xác hơn, handoff agent nhỏ hơn hoặc ca eval chặt hơn. Giao người phụ trách và ngày xem lại.

Tại buổi xem lại, quyết định giữ, sửa hoặc loại bỏ cải tiến và ghi bằng chứng. Cân chi phí của checklist mới với khả năng nó thực sự ngăn lỗi mục tiêu.

## Artifact bàn giao

Chép [career-delivery-evidence.md](/api/resources/ai-engineering/agent-engineering/build-the-feedback-ratchet/outputs/career-delivery-evidence.md) vào dự án và điền liên kết bằng chứng. Giữ mẫu đã commit để dùng lại. Hồ sơ nghề nghiệp chứa bản tóm tắt quyết định, walkthrough tương tác, so sánh số đo và việc tiếp theo có chủ sở hữu.

## Xác minh bằng rubric

Dùng rubric thủ công với đồng nghiệp. Mỗi hàng ghi **đạt**, **cần làm thêm** hoặc **chưa quan sát**, kèm liên kết bằng chứng hoặc quan sát còn thiếu. Đánh giá nội dung bằng chứng bên cạnh việc kiểm mẫu đã điền.

| Phép kiểm | Bằng chứng đạt |
|---|---|
| Workflow có căn cứ | Quan sát truy vết được hỗ trợ vấn đề. Lời kể, suy luận và mô phỏng có nhãn |
| Tôn trọng thẩm quyền | Bước thuận nghịch tiếp theo rõ ràng. Thao tác bị hạn chế chờ đúng người quyết định |
| Truyền đạt đánh đổi | Có giải pháp khả thi, phản đối của bên liên quan, khuyến nghị và yêu cầu quyết định rõ |
| Đã thử tương tác | Walkthrough có thành công, lỗi, phục hồi và công sức review |
| So sánh kết quả | Định nghĩa mốc và lần đo sau khớp, thấy được mẫu, rào chắn, chi phí và giới hạn |
| Xử lý thất bại | Bằng chứng đổi quyết định tiếp tục, đổi hướng hoặc dừng, và có người sở hữu bước tiếp |
| Cải thiện quy trình | Một cải tiến có chủ sở hữu, ngày review và quyết định giữ, sửa hoặc bỏ dựa trên bằng chứng |

Kết quả mô phỏng đạt vẫn để mở câu hỏi về hành vi người dùng thật. Giới hạn tuyên bố của hồ sơ theo bằng chứng đã quan sát và ghi lần quan sát cần có tiếp theo.

## Bài tập

1. Chuyển một sự cố và một phản ánh người dùng thành việc cải tiến.
2. Nêu lớp sớm nhất có thể ngăn mỗi lỗi lặp lại.
3. Thêm lệnh xác minh hoặc quan sát vào đầu ra lab.
4. Định nghĩa điều kiện loại bỏ một quy tắc chính sách.
5. Truy một lần chỉnh hướng được chấp nhận về khung tác vụ tiếp theo.

## Đọc thêm

- Basili, Caldiera và Rombach mô tả học hỏi của tổ chức qua phép đo hướng mục tiêu.
- Fagerholm và cộng sự nối bằng chứng với phát triển sản phẩm qua vòng kỹ thuật và tổ chức.
- Nuseibeh và Easterbrook xem yêu cầu là thứ tiến hóa suốt vòng đời hệ thống.

- [Basili, Caldiera, and Rombach, The Goal Question Metric Approach](https://www.cs.toronto.edu/~sme/CSC444F/handouts/GQM-paper.pdf)
- [Fagerholm et al., Building Blocks for Continuous Experimentation](https://doi.org/10.1145/2601248.2601276)
- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf)

## Artifact lưu lại

Giữ [`outputs/feedback-backlog.json`](/api/resources/ai-engineering/agent-engineering/build-the-feedback-ratchet/outputs/feedback-backlog.json) như ví dụ định tuyến và bằng chứng bàn giao đã điền như hồ sơ quyết định của bạn. Hai artifact kết thúc lộ trình Phán đoán sản phẩm và bàn giao, đồng thời làm đầu vào cho khung kết quả tiếp theo.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/prototype-pilot-or-production) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering)
