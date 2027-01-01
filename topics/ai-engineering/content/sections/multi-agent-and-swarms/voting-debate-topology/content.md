---
schema: 1
id: voting-debate-topology
legacyId: phase-16-multi-agent-and-swarms/15-voting-debate-topology
title: Bỏ phiếu, tự nhất quán và topology tranh luận
order: 15
numLabel: "15"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 07 (Tranh luận), Phase 16 · 14 (Đồng thuận và BFT).
summary: Cách tổng hợp rẻ là lấy N đáp án rồi chọn đa số. Self-consistency của
  Wang và cộng sự năm 2022 lấy N mẫu từ cùng mô hình. Hệ đa tác nhân có thể tăng
  đa dạng về mô hình, prompt, nhiệt độ hoặc ngữ cảnh để giảm lỗi chung.
  MultiAgentBench (arXiv:2503.01935, ACL 2025) so sao, chuỗi, cây và đồ thị.
  Theo bài, đồ thị làm tốt việc nghiên cứu nhưng phát sinh chi phí phối hợp khi
  vượt khoảng bốn tác nhân. AgentVerse (ICLR 2024) ghi nhận hành vi tự nguyện và
  tuân theo nhóm. Tuân theo có thể giúp thống nhất và cũng có thể tạo tư duy bầy
  đàn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/15-voting-debate-topology/docs/en.md
---

## Vấn đề

Tranh luận có thể tăng hoặc giảm độ chính xác. Bốn lựa chọn chi phối kết quả:

1. Ai trao đổi với ai, tức topology.
2. Bao nhiêu vòng. Du và cộng sự năm 2023 thấy số vòng và số tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đều đóng góp.
3. Các tác nhân có đa dạng mô hình nền hay không.
4. Có người phản biện hiểu và trình bày đúng lập luận đối phương trước khi chất vấn không.

Năm tác nhân bỏ phiếu có thể kém một tác nhân. Hình dạng trao đổi và độ đa dạng giúp giải thích khi nào kết quả đó xảy ra.

## Khái niệm

### Self-consistency làm baseline một mô hình

Wang và cộng sự (2022) lấy N mẫu ở temperature lớn hơn 0 rồi đếm đáp án cuối theo đa số. Trên GSM8K, N=40 tăng rõ so với greedy decode một lượt. Một mô hình có thể mắc cùng thiên lệch hệ thống qua mọi mẫu.

### Bỏ phiếu đa tác nhân đa dạng

Thay N mẫu bằng N tác nhân có mô hình, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hay quyền công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* khác nhau. Lỗi có thể ít tương quan hơn, đổi lại chi phí mỗi bên khác và tổng hợp tốn công.

Một số bài nghiên cứu gọi tranh luận đa dạng có phản biện là **A-HMAD** (Adversarial Heterogeneous Multi-Agent Debate), một cách tổ chức để giảm lỗi đồng nhất.

### Bốn topology

| Cấu trúc | Đường truyền | Dạng phối hợp |
| --- | --- | --- |
| Sao | Các nhánh nối về một nút trung tâm | Nút trung tâm tổng hợp |
| Chuỗi | A → B → C → D | Tinh chỉnh lần lượt |
| Cây | Quản lý cấp trên qua các nhánh con tới worker | Chia để trị |
| Đồ thị | Nhiều cạnh nối các tác nhân ngang hàng | Phản biện chéo |

- **Sao.** Mọi bên trao đổi với hub. Gần supervisor không có kênh trao đổi trực tiếp giữa worker.
- **Chuỗi.** Mỗi bên thấy đầu ra của bên trước, giống pipeline.
- **Cây.** Điều phối phân cấp theo bài 06.
- **Đồ thị.** Cạnh theo nhu cầu, có thể là kết nối đầy đủ hoặc DAG.

### Chi phí phối hợp trong MultiAgentBench

MultiAgentBench (MARBLE, ACL 2025) thử nhiệm vụ nghiên cứu, lập trình và lập kế hoạch.

- **Đồ thị** hợp nghiên cứu khi các bên có thể phản biện nhiều hướng.
- **Sao** hợp câu hỏi dữ kiện cần trả nhanh vì hub lọc và gộp.
- **Chuỗi** hợp tinh chỉnh từng giai đoạn.
- **Chi phí phối hợp** tăng trên khoảng bốn tác nhân ở thiết lập đồ thị mà bài dẫn. Thêm tác nhân vừa tăng số trao đổi, vừa đưa thêm đầu ra của các peer vào ngữ cảnh. Mốc này phụ thuộc mô hình và tác vụ.

### Các chiến lược MAD

Khảo sát “Should we be going MAD?” (arXiv:2311.17371) cho thấy biến thể lấy mẫu độc lập rồi gộp có thể kém self-consistency khi cùng ngân sách. Tranh luận cho lợi ích rõ hơn khi có mô hình thực sự đa dạng và vai trò cải thiện phản biện.

### Các hành vi nổi lên trong AgentVerse

- **Tự nguyện.** Tác nhân đề xuất nhận một việc. Nếu lựa chọn dựa trên năng lực, điều này hỗ trợ phân công.
- **Tuân theo.** Tác nhân đổi ý theo critic ngay cả khi critic sai. Đây là dạng xu nịnh của bài 14.

Để tránh tranh luận đến lúc tất cả chịu theo bên mạnh tiếng, giới hạn số vòng và dùng người chấm riêng.

### Đa dạng tác nhân là một biến cần đo

Đổi một tác nhân sang họ mô hình khác có thể hữu ích hơn thêm một bản sao cùng họ. Mỗi nguồn lỗi độc lập cho cơ hội phát hiện lỗi chung. Bài gốc dùng ví dụ ba mô hình khác nhau so năm bản sao cùng mô hình trên tác vụ có đáp án chuẩn. So trên tập việc của mình để kiểm hiệu ứng đó.

### Mẫu bồi thẩm đoàn

Sibyl dùng nhóm nhỏ có vai trò như người chất vấn, người bổ sung ngữ cảnh và người chấm hợp lý. Bỏ phiếu ở từng giai đoạn để tinh chỉnh phản hồi. Chi phí và rủi ro nằm giữa bỏ phiếu đơn và tranh luận đầy đủ.

### Khi nên kết hợp bỏ phiếu và tranh luận

- Có đáp án chuẩn về dữ kiện, toán hoặc hành vi code.
- Có thể dùng nguồn và công cụ khác nhau.
- Tranh luận có khoảng 2–3 vòng và verifier độc lập.
- Đủ ngân sách cho khoảng 3–5 tác nhân. Bài gốc gợi ý cẩn trọng khi vượt 5–7 trong đồ thị.

### Khi tranh luận dễ kém hiệu quả

- Câu hỏi định kiến cá nhân dễ hội tụ theo cách nói tự tin.
- Cùng mô hình có thể cùng sai.
- Vòng không giới hạn tạo áp lực đồng thuận.
- Với bài đơn giản, self-consistency N=5 có thể đạt mức tương đương ở chi phí thấp hơn.

![Chọn cấu trúc tranh luận theo nhiệm vụ](assets/15-voting-debate-topology.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/voting-debate-topology/code/main.py) có `run_star` để hub gộp, `run_chain` tinh chỉnh tuần tự, `run_tree` gộp cấp bậc và `run_graph` tranh luận toàn kết nối có giới hạn. `error_bias` mô phỏng lỗi hệ thống. Harness đo N=3, 5, 7 theo độ chính xác, token và bước thời gian mô phỏng.

```
python3 code/main.py
```

Đọc bảng để so chi phí và độ chính xác. Trong lượt demo nguồn đã chạy, graph đồng nhất từ N=5 lên N=7 tăng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* từ 4.000 lên 5.600 và độ chính xác từ 0,91 lên 0,92, với số bước mô phỏng vẫn là 4. Kết quả mô phỏng khác với benchmark đo thời gian thực.

## Áp dụng

[`outputs/skill-topology-picker.md`](/api/resources/ai-engineering/multi-agent-and-swarms/voting-debate-topology/outputs/skill-topology-picker.md) gợi ý topology, số tác nhân, mức đa dạng và giới hạn vòng từ mô tả việc.

## Đưa vào dự án

Lấy self-consistency N=5 làm baseline rẻ. Thử bỏ phiếu đa dạng N=3 rồi đo mức tăng. Khi tác vụ nhiều bước hoặc nghiên cứu và có thể đặt giới hạn, so thêm topology tranh luận. Ghi cụm thiểu số để nhận ra hướng khác thường xuyên đúng. Đo thời gian và token cùng độ chính xác để quyết định chi phí.

## Bài tập

1. Chạy demo. Vẽ độ chính xác và token của graph theo N. Xác định điểm lợi ích bắt đầu giảm.
2. Dùng ba tác nhân có bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* khác nhau để hiện thực A-HMAD. So với cùng bias trong ca monoculture bài 14.
3. Thêm vai trò giám khảo cho cấu trúc đồ thị. Giám khảo chỉ chấm kết quả đồng thuận cuối và không tham gia bỏ phiếu. Hành vi thuận theo tự phát thay đổi thế nào?
4. Đọc bài AgentVerse (ICLR 2024). Xác định hành vi tự phát nào nổi bật nhất trong triển khai của bạn. Thử sửa prompt để xem có thể khơi gợi hành vi đối lập hay không.
5. Đọc mục 4 về thực nghiệm topology của MultiAgentBench (arXiv:2503.01935). Dùng bộ chạy thử của bạn để tái lập lợi thế của đồ thị trên một tác vụ nghiên cứu trong bài.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Self-consistency | Lấy mẫu rồi bỏ phiếu | N mẫu temperature lớn hơn 0 từ cùng mô hình |
| Heterogeneity | Đa dạng tác nhân | Dùng mô hình hoặc họ prompt khác để giảm sai lệch chung |
| MAD | Tranh luận đa tác nhân | Trao đổi phản biện trong nhiều vòng |
| A-HMAD | MAD đa dạng có phản biện | Trộn mô hình và cơ chế chất vấn |
| Topology | Ai nói với ai | Sao, chuỗi, cây hoặc đồ thị |
| Coordination tax | Chi phí phối hợp | Chi phí tăng nhanh hơn lợi ích khi thêm bên hoặc vòng |
| Volunteer behavior | Tự đề xuất hỗ trợ | Tác nhân nhận việc dù chưa được giao |
| Conformity behavior | Tuân theo nhóm | Đổi quan điểm theo critic hoặc bên nổi bật |
| Jury | Bồi thẩm đoàn nhỏ | Nhóm có vai chất vấn, bổ sung bối cảnh và chấm |

## Đọc thêm

- Mốc so sánh một mô hình. [Wang et al. — Self-Consistency Improves Chain of Thought Reasoning](https://arxiv.org/abs/2203.11171)
- Số tác nhân và số vòng có tác động riêng. [Du et al. — Improving Factuality and Reasoning via Multiagent Debate](https://arxiv.org/abs/2305.14325)
- Đồ thị tốt cho nghiên cứu, chuỗi tốt cho pipeline. [MultiAgentBench / MARBLE](https://arxiv.org/abs/2503.01935)
- Khảo sát cho thấy tranh luận hay thua self-consistency ở cùng ngân sách. [Should we be going MAD?](https://arxiv.org/abs/2311.17371)
- Các hành vi tự nhận việc và thuận theo tự phát. [AgentVerse (ICLR 2024)](https://proceedings.iclr.cc/paper_files/paper/2024/file/578e65cdee35d00c708d4c64bce32971-Paper-Conference.pdf)
- Triển khai tham chiếu của benchmark. [MARBLE repo](https://github.com/ulab-uiuc/MARBLE)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/consensus-and-bft) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/negotiation-bargaining)
