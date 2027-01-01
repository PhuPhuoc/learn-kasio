---
schema: 1
id: tree-of-thoughts-lats
legacyId: phase-14-agent-engineering/04-tree-of-thoughts-lats
title: "Tree of Thoughts và LATS: tìm kiếm nhiều nhánh"
order: 4
numLabel: "04"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 03, Phase 14.
summary: Một quỹ đạo suy luận tuyến tính khó quay lui. ToT (Yao và cộng sự,
  2023) biểu diễn các bước bằng một cây và tự chấm từng nút. LATS (Zhou và cộng
  sự, 2024) kết hợp ToT, ReAct và Reflexion bằng tìm kiếm cây Monte Carlo. Theo
  các bài báo, Game of 24 tăng từ 4% với CoT lên 74% với ToT, LATS đạt 92,7%
  pass@1 trên HumanEval.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/04-tree-of-thoughts-lats/docs/en.md
---

## Mục tiêu học tập

- Mô hình hóa suy luận như tìm kiếm, với nút là bước suy luận, cạnh là phép mở rộng và giá trị là độ triển vọng.
- Viết tìm kiếm theo chiều rộng kiểu ToT bằng thư viện chuẩn, dùng điểm tự đánh giá.
- Mở rộng thành MCTS mô phỏng kiểu LATS với chọn, mở rộng, mô phỏng và truyền ngược.
- Xác định khi nào tìm kiếm đáng trả thêm token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, ví dụ Game of 24 hoặc sinh code, và khi nào một quỹ đạo đã đủ, như hỏi đáp đơn giản.

## Vấn đề

Với chain-of-thought tuyến tính, bước đầu sai dẫn các bước sau theo giả định sai. Game of 24 yêu cầu dùng bốn chữ số cùng phép cộng, trừ, nhân, chia để tạo 24. Trong bài báo, GPT-4 với CoT chỉ đạt 4%. Chọn biểu thức con sai sớm khiến mô hình không thoát được nhánh.

Tìm kiếm cho phép đề xuất nhiều ứng viên, chấm triển vọng, chọn nhánh tốt rồi quay lui khi gặp đường cụt. ToT và LATS là hai cách điển hình.

## Khái niệm

### Tree of Thoughts của Yao và cộng sự

Mỗi nút là một bước trung gian mạch lạc. Từ một nút có thể sinh K bước con. Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* chấm điểm yêu cầu LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* tự đánh giá từng nút. Sau đó dùng BFS, DFS hoặc beam search để duyệt.

```mermaid
flowchart TD
    N0["Bốn số 4, 6, 4, 1"]
    N1["6 trừ 4 bằng 2"]
    N2["Mở nhánh tiếp"]
    N3["4 cộng 1 bằng 5"]
    N4["4 nhân 6 bằng 24"]
    N5["Chấm cao và kiểm các số còn lại"]
    N0 --> N1
    N1 --> N2
    N0 --> N3
    N3 --> N2
    N0 --> N4
    N4 --> N5
```

[Hình PNG · Ba biểu thức ứng viên trong Game of 24](/api/media/ai-engineering/sections/agent-engineering/assets/04-00.png)

Tự đánh giá là phần quyết định. Bài báo thử ba dạng: phân lớp `sure/likely/impossible`, cho điểm `1..10`, hoặc bỏ phiếu giữa ứng viên. Cả ba vượt CoT đáng kể trên Game of 24, từ 4% lên 74% với GPT-4.

### LATS của Zhou và cộng sự

LATS ghép ToT, ReAct và Reflexion dưới MCTS. LLM đảm nhiệm:

- **Policy:** Đề xuất hành động tiếp theo theo dạng ReAct.
- **Hàm giá trị:** Chấm quỹ đạo một phần như ToT.
- **Self-Reflector:** Sau lỗi, viết phản tư và dùng để định hướng rollout tiếp như Reflexion.

Phản hồi môi trường đi vào hàm giá trị để kết quả công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* thực cũng ảnh hưởng tìm kiếm. Theo mốc bài báo, LATS đạt HumanEval pass@1 92,7% với GPT-4 và WebShop trung bình 75,9 với GPT-3.5, tiến gần phương pháp fine-tune bằng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.

### MCTS tối giản

1. **Select:** Đi từ gốc tới lá bằng UCT, tức upper confidence bound for trees.
2. **Expand:** Dùng policy sinh K nút con.
3. **Simulate:** Chạy rollout từ một nút con rồi chấm lá bằng hàm giá trị hoặc reward môi trường.
4. **Backpropagate:** Cập nhật số lượt ghé và giá trị dọc theo đường quay về gốc.

UCT là `Q(s,a) + c * sqrt(ln N(s) / N(s,a))`. Số hạng đầu khai thác giá trị đã biết, số hạng sau khuyến khích khám phá. Điều chỉnh `c` theo tác vụ.

### Chi phí tìm kiếm

ToT có thể tốn token gấp 100–1.000 lần CoT trên Game of 24. LATS có chi phí tương tự. Dùng khi một quỹ đạo đã chứng tỏ không đủ, khi tính đúng quan trọng hơn thời gian chờ, hoặc khi có hàm giá trị đáng tin và rẻ, chẳng hạn unit test cho code hay giá trị đích rõ cho bài toán. Nếu chỉ có một đáp án đúng nhưng bộ chấm nhiễu, tìm kiếm có thể tập trung vào ứng viên sai được điểm cao.

### Vị trí trong thực tế năm 2026

Nhiều tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* production dùng ReAct với kiểm chứng qua công cụ (CRITIC, bài 05). Tìm kiếm nhiều nhánh thường dùng cho tác nhân viết code chấm bằng test, tác nhân nghiên cứu sâu mở nhiều hướng truy vấn, hoặc workflow nặng lập kế hoạch trong subgraph LangGraph. AlphaEvolve (bài 11) mở rộng đến tìm kiếm tiến hóa trên code có fitness kiểm được bằng máy, với kết quả nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* 4×4 được bài gốc nêu.

```mermaid
flowchart TD
    N0["Trạng thái gốc"]
    N1["Mở rộng ứng viên"]
    N2["Dùng phép trừ"]
    N3["Chấm triển vọng"]
    N4["Dùng phép cộng"]
    N5["Dùng phép nhân"]
    N6["Chọn nhánh, quay lui nếu cần"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N3
    N1 --> N5
    N5 --> N3
    N3 --> N6
```

[Hình PNG · Mở và chấm nhiều nhánh suy luận](/api/media/ai-engineering/sections/agent-engineering/assets/04-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/tree-of-thoughts-lats/code/main.py) có ToT BFS nhỏ trên bài chọn phép toán, mô phỏng LATS MCTS cho cùng bài với UCT, và hàm giá trị kết hợp điểm ký hiệu với điểm tự đánh giá.

```
python3 code/main.py
```

Bản ghi cho thấy ToT dùng BFS mở ba ứng viên mỗi nút, còn LATS dùng MCTS tập trung vào rollout tốt nhất. Demo in lượng token của hai cách để so.

## Sử dụng

LangGraph có mẫu subgraph khám phá kiểu ToT, bài viết LATS tháng 5/2024 của LangChain là hướng dẫn tham chiếu. LlamaIndex có tác nhân `TreeOfThoughts`. Có thể đặt tìm kiếm sau quy tắc `if task_complexity > threshold: use_search()`. Xem Evaluator–Optimizer ở bài 05.

## Đóng gói để dùng lại

[`outputs/skill-search-policy.md`](/api/resources/ai-engineering/agent-engineering/tree-of-thoughts-lats/outputs/skill-search-policy.md) chọn giữa ReAct tuyến tính, ToT, LATS và tìm kiếm tiến hóa dựa vào dạng tác vụ, ngân sách và độ tin cậy của bộ chấm.

## Bài tập

1. Chạy LATS mẫu với UCT `c=0.1` và `c=2.0`. Bản ghi thay đổi gì?
2. Thêm nhiễu ngẫu nhiên vào hàm giá trị. MCTS còn tìm được lá tốt nhất chứ? Tỷ lệ tín hiệu trên nhiễu thấp nhất chịu được là bao nhiêu?
3. Viết ToT bằng beam search, giữ top-k mỗi tầng, rồi so với BFS khi token giới hạn chặt.
4. Đọc mục 5.1 của LATS. Tái hiện cách tính số quỹ đạo HumanEval cần để đạt pass@1 được báo cáo.
5. Đọc phần thảo luận về tình huống LATS ít hữu ích. Viết quy tắc một đoạn ánh xạ dạng tác vụ sang chiến lược tìm kiếm.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Tree of Thoughts | CoT phân nhánh | Cây bước suy luận với tự đánh giá |
| LATS | MCTS cho LLM | Kết hợp ToT, ReAct và Reflexion |
| UCT | Cận tin cậy trên | Hàm chọn cân bằng khai thác Q và khám phá |
| Value function | Điểm trạng thái | Điểm mô hình hoặc reward môi trường để truyền ngược |
| Policy | Bộ đề xuất hành động | Bộ sinh các bước hoặc hành động ứng viên |
| Rollout | Quỹ đạo mô phỏng | Đi từ nút đến lá rồi định giá |
| Backpropagate | Cập nhật các nút tổ tiên | Truyền điểm lá, cập nhật lượt ghé và Q |
| Search cost | Chi phí token | ToT dùng 100–1.000 lần CoT ở Game of 24 trong ví dụ |

## Đọc thêm

- Bài báo nền tảng của ToT. [Yao et al., Tree of Thoughts (arXiv:2305.10601)](https://arxiv.org/abs/2305.10601)
- MCTS kết hợp phản hồi Reflexion. [Zhou et al., LATS (arXiv:2310.04406)](https://arxiv.org/abs/2310.04406)
- Mẫu subgraph cho tìm kiếm. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- Tìm kiếm tiến hóa với bộ chấm bằng mã. [AlphaEvolve (arXiv:2506.13131)](https://arxiv.org/abs/2506.13131)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/reflexion-verbal-rl) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/self-refine-and-critic)
