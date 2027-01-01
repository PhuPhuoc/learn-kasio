---
schema: 1
id: multi-agent-debate
legacyId: phase-14-agent-engineering/25-multi-agent-debate
title: Tranh luận và cộng tác giữa nhiều tác nhân
order: 25
numLabel: "25"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 12 và 05, Phase 14.
summary: Trong Society of Minds (Du và cộng sự, ICML 2024), N mô hình tự đưa đáp
  án rồi nhận xét chéo qua R vòng để hội tụ. Thiết kế hướng tới dữ kiện, tuân
  thủ quy tắc và suy luận. Kết nối thưa có thể giảm token so với mọi tác nhân
  nói chuyện với nhau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/25-multi-agent-debate/docs/en.md
---

## Mục tiêu học tập

- Giải thích N bên đề xuất và R vòng phản biện trước khi tạo đáp án chung.
- Nêu giá trị của tranh luận đối với dữ kiện, quy tắc và suy luận.
- Giải thích topology thưa và phạm vi mỗi bên quan sát.
- Viết tranh luận bằng thư viện chuẩn cho full mesh và sparse, đo độ chính xác và chi phí.

## Vấn đề

Self-Refine cho một mô hình tự chấm nên dễ lặp định kiến. CRITIC dùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* ngoài nhưng công cụ xác minh không phải lúc nào cũng có. Tranh luận cho nhiều instance phản biện để khác biệt giữa các đáp án trở thành tín hiệu.

## Khái niệm

### Society of Minds

- N instance đề xuất độc lập cho cùng câu hỏi.
- Trong R vòng, mỗi mô hình đọc và phản biện đề xuất bên khác.
- Các mô hình cập nhật câu trả lời theo nhận xét.
- Sau R vòng, trả đáp án đã hội tụ.

Thử nghiệm gốc dùng N=3, R=2 để cân chi phí. Nhiều tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*/vòng hơn cải thiện bài khó như MMLU, GSM8K, kiểm nước đi cờ và sinh tiểu sử. Phối ChatGPT và Bard đạt kết quả tốt hơn từng mô hình trong phép thử bài báo.

### Topology thưa

Nghiên cứu arXiv:2406.11776 cho thấy sao, vòng hay hub-and-spoke có thể đạt chất lượng tương đương với chi phí thấp hơn full mesh. Mỗi bên chỉ đọc một phần các bên còn lại.

- Full mesh N=5, R=3 có 15 đề xuất, mỗi đề xuất đọc bốn bên, tổng 60 thao tác phản biện.
- Với sao có một hub và bốn nhánh, cách đếm trong bài có 15 đề xuất, nhánh chỉ đọc hub qua ba vòng, tổng 12 thao tác.

### Khi tranh luận có ích

Các đề xuất độc lập có thể phát hiện dữ kiện sai, bắt quy tắc một mô hình bỏ lỡ như nước cờ bất hợp lệ và đưa nhiều góc nhìn tới một đáp án ở bài mở.

### Khi tranh luận gây tốn kém

Trải nghiệm nhạy độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* khó chờ các vòng, chi phí prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tăng theo N và R, còn câu hỏi tra dữ kiện đơn giản thường chỉ cần một lượt tra.

### Cách áp dụng trong thực tế

Orchestrator–workers (bài 12) cho nhiều bên đề xuất rồi tổng hợp. Supervisor LangGraph (bài 13) có thể chạy tranh luận trong một nút. OpenAI Agents SDK (bài 16) dùng handoff cho phản biện. Eval đa tác nhân có thể ghép tranh luận với evaluator–optimizer.

### Những điểm dễ hỏng

- **Đồng thuận sai:** Tất cả tiếp nhận đáp án sai đầu tiên. Thử vòng bắt buộc nêu bất đồng.
- **Hub sai:** Một hub phát lỗi cho mọi nhánh. Đổi hub hoặc dùng nhiều hub.
- **Prompt giống nhau:** Tác nhân cho cùng ý kiến. Đa dạng prompt hoặc mô hình.

```mermaid
flowchart TD
    N0["Câu hỏi"]
    N1["Bên đề xuất A"]
    N2["Bên đề xuất B"]
    N3["Bên đề xuất C"]
    N4["Phản biện theo topology"]
    N5["Cập nhật đáp án"]
    N6["Phán quyết sau R vòng"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N1 --> N4
    N2 --> N4
    N3 --> N4
    N4 --> N5
    N5 --> N6
```

[Hình PNG · Đề xuất độc lập và nhận xét qua mạng thưa](/api/media/ai-engineering/sections/agent-engineering/assets/25-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/multi-agent-debate/code/main.py) định nghĩa `Debater` với ý kiến theo kịch bản, `FullMeshDebate` và `SparseDebate`. Ba câu hỏi đo dữ kiện, quy tắc và suy luận. Metric gồm đáp án chung, số vòng và thao tác phản biện.

```
python3 code/main.py
```

Demo báo độ chính xác và chi phí theo giao thức. Sparse khớp full mesh ở hai trong ba câu với chi phí thấp hơn.

## Sử dụng

Orchestrator–workers phù hợp hai hay ba bên. LangGraph hỗ trợ lưu trạng thái qua nhiều vòng. Tự triển khai nếu làm nghiên cứu hoặc cần bảo đảm riêng.

## Đóng gói để dùng lại

[`outputs/skill-debate.md`](/api/resources/ai-engineering/agent-engineering/multi-agent-debate/outputs/skill-debate.md) dựng tranh luận nhiều tác nhân với topology, N, R và quy tắc hội tụ cấu hình được.

## Bài tập

1. Bắt buộc mọi bên đề xuất khác nhau ở vòng đầu và đo tốc độ hội tụ.
2. Trả (đáp án, độ tin cậy), tổng hợp theo trọng số tự khai. Đo xem có cải thiện không.
3. Thay một bên bằng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* theo kịch bản có ý kiến khác. Độ đa dạng giúp chất lượng ra sao?
4. Đo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* full mesh và sparse trên ba câu rồi vẽ chi phí theo độ chính xác.
5. Đọc bài Society of Minds, chuyển mẫu sang N=5, R=3. Luồng nào hỏng và điều gì cải thiện?

## Thuật ngữ chính

| Thuật ngữ | Tên gọi | Ý nghĩa |
|---|---|---|
| Debate | Phản biện nhiều tác nhân | N bên đề xuất và R vòng phản biện |
| Full mesh | Kết nối toàn phần | Mỗi bên đọc mọi bên khác |
| Sparse topology | Kết nối thưa | Mỗi bên chỉ đọc tập con |
| Hub-and-spoke | Hình sao | Các nhánh chủ yếu đọc hub |
| Convergence | Hội tụ | Đưa ra đáp án chung qua các vòng |
| Society of Minds | Bài Du và cộng sự | Phương pháp tranh luận ICML 2024 |

## Đọc thêm

- Công trình nền tảng về tranh luận nhiều tác nhân. [Du et al., Improving Factuality and Reasoning in Language Models through Multiagent Debate (arXiv:2305.14325)](https://arxiv.org/abs/2305.14325)
- Kết quả với topology thưa. [Sparse Communication Topology (arXiv:2406.11776)](https://arxiv.org/abs/2406.11776)
- Điều phối viên và worker như một biến thể tranh luận. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Tự phê bình với một mô hình. [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/agent-observability-platforms) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/failure-modes-agentic)
