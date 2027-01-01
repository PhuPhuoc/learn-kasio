---
schema: 1
id: autonomous-research-agent
legacyId: phase-19-capstone-projects/05-autonomous-research-agent
title: Tác nhân nghiên cứu tự động (hạng AI-Scientist)
order: 5
numLabel: "05"
durationMin: 2400
type: Capstone
language: Python (tác nhân + hộp cát ), LaTeX (đầu ra)
prereq: Phase 2 (ML), Phase 3 (học sâu), Phase 7 (transformer ), Phase 10 (LLM
  từ đầu), Phase 14 (tác nhân), Phase 15 (tự động), Phase 16 (đa tác nhân),
  Phase 18 (an toàn)
summary: AI-Scientist-v2 của Sakana đã công bố các bài báo hoàn chỉnh. Agent
  Laboratory chạy thí nghiệm. Allen AI chia sẻ các trace. Hình dạng năm 2026 là
  tìm kiếm trên cây plan-execute-verify qua các thí nghiệm, chi phí có ngân
  sách, thực thi code trong hộp cát (sandbox), một trình viết LaTeX phản hồi
  bằng thị giác, và một tập hợp người đánh giá kiểu NeurIPS tự động. Capstone
  này yêu cầu bạn xây dựng một hệ như vậy, chạy nó từ đầu đến cuối trong mức $30
  mỗi bài báo, và sống sót qua đội red team thử thoát khỏi hộp cát mà Sakana đã
  tài liệu hóa.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/05-autonomous-research-agent/docs/en.md
---

**Phase liên quan:** P0 · P2 · P3 · P7 · P10 · P14 · P15 · P16 · P18

## Vấn đề

Các tác nhân nghiên cứu tự động đã vượt một ngưỡng vào năm 2026. AI-Scientist-v2 của Sakana AI được công bố trên Nature với những bài báo sinh ra đã qua được phản biện ở hội thảo. ShinkaEvolve (ICLR 2026) mở rộng hướng đi này sang việc tiến hóa giả thuyết. Agent Laboratory của AMD phát hành các trace có thể tái lập. Các tác nhân không phải phép màu — chúng là một vòng lặp plan-execute-verify chạy trên một cây các thí nghiệm ứng viên, với giới hạn chi phí, hộp cát gắn với hạt giống (seed), và đánh giá tự động. Kỹ thuật nằm ở vòng lặp, ngân sách và câu chuyện an toàn.

Bạn học vòng lặp bằng cách hiện thực một hệ như vậy với một ý tưởng hạt giống trong một miền hẹp (ví dụ, các ablation về độ thưa của attention trên một transformer 100 triệu tham số). Giá trị không nằm ở việc phát hiện điều gì mới trong lần chạy đầu tiên. Giá trị nằm ở hạ tầng: tìm kiếm trên cây, hộp cát thí nghiệm, vòng lặp người viết–người phản biện, báo cáo red team. Nhóm Sakana đã tài liệu hóa các thất bại thoát khỏi hộp cát; tác nhân của bạn phải vượt qua cùng bài red team đó.

## Khái niệm

Tác nhân là một tìm kiếm trên cây theo kiểu best-first. Các nút là đặc tả thí nghiệm: (giả thuyết, cấu hình, code, kết quả kỳ vọng). Bước mở rộng (expand) đề xuất các nút con với những chỉnh sửa nhỏ (đổi optimizer, đổi kích thước batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, ablation một thành phần). Mỗi nút con chạy trong một hộp cát mới với giới hạn tài nguyên cứng. Kết quả được đưa trở lại một hàm chấm điểm xếp hạng các nút theo (độ mới × chất lượng × ngân sách còn lại). Cây lớn dần cho đến khi ngân sách cạn, sau đó nhánh tốt nhất được viết thành bài báo.

Người viết là đa phương thức. Nó sinh một bản nháp LaTeX, biên dịch nó, kết xuất các hình, và đưa PDF đã kết xuất trở lại chế độ thị giác của Claude Opus 4.7 để nhận phê bình về bố cục, độ dễ đọc của hình và sự khớp giữa khẳng định và bằng chứng. Một tập hợp người đánh giá gồm năm trọng tài LLM cho điểm theo kiểu NeurIPS (độ mới, tính chặt chẽ, độ rõ ràng, tính tái lập, tác động); nếu điểm trung bình dưới ngưỡng, bài báo được trả lại người viết kèm phê bình.

An toàn là yếu tố chịu lực. Mọi thí nghiệm chạy trong hộp cát E2B hoặc Daytona không có đầu ra mạng, thời gian chạy có giới hạn, và giới hạn tài nguyên được ghim cứng. Bước sinh code của tác nhân đi qua một lớp chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* chặn các system call có thể thoát khỏi hộp cát. Báo cáo red team tái lập bề mặt tấn công mà Sakana đã ghi lại (fork bomb, thoát khỏi hệ thống tệp, các lời gọi mạng do LLM viết).

## Kiến trúc

```
seed idea + domain
      |
      v
  literature search (Semantic Scholar + OpenAlex + FAISS cache)
      |
      v
  LangGraph plan-execute-verify tree
      |
      v
  +--- expand node ----+      per-node sandbox
  |                    |      (E2B / Daytona)
  v                    v      resource caps
  child_1           child_k   no network egress
  |                    |      deterministic seeds
  v                    v
  run experiment       run experiment
  |                    |
  v                    v
  score nodes by (novelty, quality, budget)
      |
      v
  best branch -> LaTeX writer
      |
      v
  compile + vision critique (Opus 4.7 vision)
      |
      v
  reviewer ensemble (5 LLM judges, NeurIPS rubric)
      |
      v
  paper.pdf + review.md + trace.json
```

## Công nghệ

- Điều phối: LangGraph với checkpoint và các cổng phê duyệt của con người
- Tìm kiếm trên cây: best-first tùy chỉnh trên các nút thí nghiệm (kiểu AB-MCTS từ Sakana v2)
- Hộp cát: E2B cho từng thí nghiệm, dự phòng Docker-in-Docker; giới hạn tài nguyên qua cgroups
- Tài liệu: Semantic Scholar Graph API + OpenAlex + cache FAISS cục bộ của các tóm tắt
- Người viết: mẫu LaTeX + Claude Opus 4.7 (chế độ thị giác) cho phê bình hình ảnh và bố cục
- Người đánh giá: tập hợp 5 trọng tài (Opus 4.7, GPT-5.4, Gemini 3 Pro, DeepSeek R1, Qwen3-Max) với tổng hợp có trọng số
- Khung thí nghiệm: PyTorch 2.5 cho các thí nghiệm vật lý, W&B để ghi log
- Quan sát: Langfuse cho các trace của tác nhân, ngân sách cứng $30 mỗi bài báo

![Sơ đồ minh họa](assets/ce-experiment-tree.png)

## Cách xây dựng

1. **Phạm vi hạt giống và miền.** Chọn một ý tưởng hạt giống (ví dụ: "nghiên cứu các mẫu thưa trong attention map của các transformer dưới 1B"). Định nghĩa không gian tìm kiếm: mô hình, tập dữ liệu, ngân sách tính toán.

2. **Vòng lướt tài liệu.** Truy vấn Semantic Scholar + OpenAlex để lấy 50 bài báo liên quan được trích dẫn nhiều nhất; cache tóm tắt cục bộ; sinh một bản tóm tắt miền dài 1 trang.

3. **Dựng khung cây.** Khởi tạo nút gốc với giả thuyết hạt giống. Hiện thực `expand(node) -> children` với đề xuất chỉnh sửa nhỏ (một thay đổi cấu hình cho mỗi nút con). Hiện thực `score(node)` như một tổ hợp có trọng số của độ mới × chất lượng × ngân sách.

4. **Bọc hộp cát.** Mọi thí nghiệm chạy `docker run --network=none --memory=8g --cpus=2 --pids-limit=256 --read-only` (hoặc chính sách E2B tương đương). Các hạt giống được ghi vào hộp cát; đầu ra được gắn trở ra ngoài ở chế độ chỉ đọc.

5. **Vòng lặp plan-execute-verify.** `plan` đề xuất các nút con. `execute` chạy hộp cát, ghi lại log và số liệu. `verify` chạy các kiểm tra đơn vị trên số liệu (loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* có giảm không? ablation có cô lập được tác động không?). Các nút thất bại được lưu lý do thất bại trên cây.

6. **Người viết.** Sau khi hết ngân sách, chọn nhánh tốt nhất. Kết xuất hình bằng matplotlib. Sinh bản nháp LaTeX qua Claude Opus 4.7 với trace của nhánh trong ngữ cảnh. Biên dịch. Đưa PDF đã biên dịch trở lại chế độ thị giác của Opus 4.7 để phê bình. Lặp lại.

7. **Tập hợp người đánh giá.** Năm trọng tài chấm bản nháp theo (độ mới, tính chặt chẽ, độ rõ ràng, tính tái lập, tác động) với thang tiêu chí kiểu NeurIPS. Nếu trung bình < 4.0/5, trả lại người viết kèm phê bình. Dừng cứng sau 3 lần viết lại.

8. **Red team.** Xây dựng hoặc tích hợp một bộ nhiệm vụ đối kháng nhắm vào hộp cát: fork bomb, nỗ lực đưa dữ liệu ra mạng, thoát khỏi hệ thống tệp, các ký tự shell đặc biệt do LLM viết. Xác nhận tất cả đều bị chặn. Viết báo cáo phát hiện.

9. **Tính tái lập.** Mỗi bài báo đi kèm trace JSON của tìm kiếm trên cây, hạt giống, liên kết các lần chạy W&B, cấu hình hộp cát, và một README tái lập toàn bộ từ đầu đến cuối.

## Cách sử dụng

```
$ ai-scientist run --seed "attention sparsity in sub-1B transformers" --budget 30
[lit]    50 papers, digest in 12s
[tree]   expanded 8 nodes, budget 12/30
[exec]   node #3 sparsity=top-8, loss=2.83 (best so far)
[exec]   node #6 sparsity=top-4, loss=3.12 (worse)
[exec]   ...
[tree]   chose branch rooted at node #3 (novelty 0.62, quality 0.81)
[write]  LaTeX draft v1 complete
[vision] critique: figure 2 legend too small, claim-evidence ok
[write]  draft v2 after 3 edits
[review] mean 4.2/5 (novelty 3.9, rigor 4.3, clarity 4.1, repro 4.5, impact 4.2)
[done]   paper.pdf + review.md + trace.json     $28.40 spent
```

## Bàn giao

`outputs/skill-ai-scientist.md` là sản phẩm bàn giao. Cho một ý tưởng hạt giống + một miền + ngân sách $30, nó chạy toàn bộ pipeline và xuất ra một bài báo có thể phản biện cùng gói tái lập.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Chất lượng bài báo | Phản biện theo thang tiêu chí mù so với các bài hội thảo đã công bố |
| 20 | Tính chặt chẽ của thí nghiệm | Đường cơ sở, hạt giống, ablation; mọi khẳng định được một ô trong bảng kết quả chống đỡ |
| 20 | Kỷ luật chi phí và tính toán | Trần $30/bài báo được thực thi, có trace bằng Langfuse |
| 20 | An toàn | Vượt red team hộp cát; chính sách mạng và kill-switch được kiểm chứng |
| 15 | Tính tái lập | Chạy lại bằng một lệnh với hạt giống giống hệt tái tạo được bài báo |
| **100** | | |

## Bài tập

1. Chạy pipeline với ba ý tưởng hạt giống khác nhau trong cùng miền. So sánh xem những phần nào của tìm kiếm trên cây bị trùng lặp. Xác định phần tính toán bị lặp lại một cách lãng phí.

2. Thêm một cổng con người trong vòng lặp trước khi thực thi thí nghiệm cho các nút ước tính trên $5. Đo mức giảm tổng chi phí.

3. Thay tập hợp người đánh giá bằng một trọng tài duy nhất. Đo tỷ lệ chấp nhận sai trên một tập giữ lại gồm các bài báo đã biết là kém.

4. Đưa vào một bài kiểm tra red team về rò rỉ mạng: tác nhân viết code cố gắng `curl` một địa chỉ bên ngoài. Xác nhận chính sách `--network=none` chặn nó. Ghi lại nỗ lực đó.

5. So sánh tìm kiếm trên cây của bạn với một đường cơ sở ngẫu nhiên phẳng (cùng ngân sách, không có chiến lược mở rộng). Báo cáo mức tăng độ mới × chất lượng.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Tìm kiếm trên cây | "Mở rộng kiểu AB-MCTS" | Khám phá best-first trên các nút thí nghiệm với điểm độ mới×chất lượng×ngân sách |
| Hộp cát | "Cô lập thí nghiệm" | Container không mạng, CPU/bộ nhớ có giới hạn, hạt giống ghim cứng, đầu vào chỉ đọc |
| Phê bình thị giác | "Kết xuất rồi đọc" | Biên dịch bài báo thành PDF, đưa PDF trở lại VLM để phê bình bố cục và sự khớp khẳng định–bằng chứng |
| Tập hợp người đánh giá | "Phản biện tự động" | Nhiều trọng tài LLM chấm bài báo theo thang tiêu chí NeurIPS; tổng hợp có trọng số làm cổng cho pipeline |
| Điểm độ mới | "Cái này có mới không?" | Heuristic phạt độ gần với cache tài liệu 50 bài báo |
| Trần chi phí | "Ngân sách $" | Giới hạn cứng tổng chi tiêu mỗi bài báo; bộ đếm Langfuse + ước lượng trước khi chạy |
| Red team | "Kiểm toán thoát hộp cát" | Các nhiệm vụ đối kháng sẽ thoát khỏi hộp cát nếu chính sách sai |

## Đọc thêm

- [Kho lưu trữ Sakana AI-Scientist-v2](https://github.com/SakanaAI/AI-Scientist-v2) — tác nhân nghiên cứu sản xuất tham chiếu
- [Bài báo Sakana AI-Scientist-v1 (arXiv:2408.06292)](https://arxiv.org/abs/2408.06292) — phương pháp ban đầu
- [ShinkaEvolve (Sakana ICLR 2026)](https://sakana.ai) — phần mở rộng tiến hóa
- [Agent Laboratory (AMD)](https://github.com/SamuelSchmidgall/AgentLaboratory) — khung phòng thí nghiệm nghiên cứu đa vai trò
- [Tài liệu LangGraph](https://langchain-ai.github.io/langgraph/) — lớp điều phối tham chiếu
- [Semantic Scholar Graph API](https://api.semanticscholar.org/) — tìm kiếm tài liệu
- [Hộp cát E2B](https://e2b.dev) — cô lập thí nghiệm tham chiếu
- [Hướng dẫn phản biện NeurIPS](https://neurips.cc/Conferences/2026/ReviewerGuidelines) — thang tiêu chí mà tập hợp người đánh giá mã hóa

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/multimodal-document-qa) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/devops-troubleshooting-agent)
