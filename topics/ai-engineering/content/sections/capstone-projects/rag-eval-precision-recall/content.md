---
schema: 1
id: rag-eval-precision-recall
legacyId: phase-19-capstone-projects/68-rag-eval-precision-recall
title: "Đánh giá RAG: Precision, Recall, MRR, nDCG, Faithfulness, Answer Relevance"
order: 66
numLabel: "68"
durationMin: 90
type: Build
language: Python
prereq: Phase 11 bài 06 (RAG ), 10 (đánh giá); nền tảng Track B của Phase 19
  (bài 20-29); Phase 19 bài 64, 65, 66, 67
summary: Nếu bạn không thể chấm cả phần truy xuất lẫn câu trả lời cùng lúc, bạn
  không thể đưa hệ thống lên vận hành. Hai thứ đó không phải cùng một chỉ số, và
  cùng một prompt thất bại trên những trục khác nhau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/68-rag-eval-precision-recall/docs/en.md
---

## Mục tiêu học tập
- Tính bốn chỉ số truy xuất từ qrels vàng: precision@k, recall@k, MRR (mean reciprocal rank), và nDCG@k.
- Tính hai chỉ số chấm câu trả lời: faithfulness (mọi khẳng định đều có căn cứ trong ngữ cảnh truy xuất) và answer relevance (câu trả lời có giải quyết câu hỏi không).
- Xây một tệp qrels fixture (truy vấn, id tài liệu vàng, văn bản câu trả lời vàng) mà bài đánh giá đọc từ đầu đến cuối.
- Đọc các giá trị chỉ số để chẩn đoán pipeline đang hỏng ở đâu: truy xuất, xếp hạng, sinh câu trả lời, hay căn cứ.

## Vấn đề

Một hệ thống RAG có ít nhất bốn bộ phận chuyển động: bộ chia đoạn, bộ truy xuất *(chú thích: thành phần tìm tài liệu liên quan)*, bộ xếp hạng lại *(chú thích: xếp lại kết quả tìm kiếm theo độ liên quan)*, bộ sinh. Bất kỳ bộ phận nào cũng có thể là nguyên nhân của một câu trả lời sai. Không có chỉ số theo từng giai đoạn, bạn bay mù.

Một người dùng báo câu trả lời sai. Có phải vì bộ chia đoạn cắt mất đoạn chứa câu trả lời? Có phải vì bộ truy xuất không đưa đoạn đó vào top-k? Có phải vì bộ xếp hạng lại đẩy đoạn đúng xuống sau vị trí một? Có phải vì bộ sinh bỏ qua đoạn đó và bịa ra thứ gì khác? Bạn không thể biết chỉ từ câu trả lời. Bạn cần:

- Chỉ số truy xuất để chấm những gì bộ truy xuất trả ra.
- Chỉ số xếp hạng để chấm vị trí đoạn đúng nằm ở đâu trong thứ tự.
- Faithfulness để chấm bộ sinh có nằm trong ngữ cảnh truy xuất hay không.
- Answer relevance để chấm câu trả lời có giải quyết câu hỏi hay không.

Bài này xây cả sáu trên một tệp qrels fixture. Bài đánh giá chạy ngoại tuyến và tất định; trong production bạn thay mock LLM-as-judge bằng một model thật.

## Khái niệm

```mermaid
flowchart LR
  Qrels[Qrels: query + gold docs + gold answer] --> Retriever[Retriever]
  Retriever --> Top[Top-K Docs]
  Top --> Retrieval[Precision/Recall/MRR/nDCG]
  Qrels --> Gen[Answer Generator]
  Top --> Gen
  Gen --> Answer[Generated Answer]
  Answer --> Faithful[Faithfulness]
  Top --> Faithful
  Answer --> Relevant[Answer Relevance]
  Qrels --> Relevant
```

### Precision@k

Trong top-k tài liệu bộ truy xuất trả về, bao nhiêu phần nằm trong tập vàng? Nếu tập vàng có ba tài liệu và top-3 trả hai trong số đó cộng một tài liệu sai, precision@3 là 2 / 3. Dùng precision khi chi phí của một đoạn truy xuất không liên quan là cao (bộ sinh lãng phí token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho nó, hoặc đoạn đó đầu độc câu trả lời).

### Recall@k

Trong các tài liệu vàng, bao nhiêu phần nằm trong top-k? Nếu tập vàng có ba tài liệu và top-5 chứa cả ba, recall@5 là 1.0. Dùng recall khi chi phí của việc bỏ lỡ câu trả lời là cao (bạn thà thấy thêm một đoạn sai còn hơn bỏ lỡ hoàn toàn đoạn chứa câu trả lời).

Trong RAG production, chỉ số người ta thường trích dẫn là recall@k. Bộ sinh có thể dễ dàng bỏ các đoạn không liên quan; nó không thể bịa ra câu trả lời từ một đoạn nó chưa từng thấy.

### MRR (Mean Reciprocal Rank)

Với mỗi truy vấn, tìm vị trí của tài liệu liên quan đầu tiên trong danh sách đã xếp hạng. Reciprocal rank là 1 / vị trí. Lấy trung bình trên tập truy vấn. MRR là một bản tóm tắt một con số về việc bộ truy xuất đặt câu trả lời tốt nhất lên đầu tốt đến đâu.

MRR cho vị trí 1 trọng số rất lớn. Một truy vấn mà tài liệu vàng ở hạng 1 đóng góp 1.0. Hạng 2 đóng góp 0.5. Hạng 10 đóng góp 0.1. Chỉ số này bị chi phối bởi phần đầu danh sách.

### nDCG@k

Normalized Discounted Cumulative Gain. Công thức đầy đủ gán một gain cho mỗi tài liệu truy xuất (thường 1 nếu liên quan, 0 nếu không), chiết khấu theo log của vị trí, cộng lại, rồi chia cho DCG lý tưởng (DCG bạn sẽ có nếu xếp hạng hoàn hảo). Miền giá trị từ 0 đến 1.

nDCG chấp nhận độ liên quan có thang mức: tập vàng có thể nói "tài liệu A là 3, tài liệu B là 2, tài liệu C là 1". MRR và recall@k nén mọi thứ thành nhị phân. Dùng nDCG khi kho tài liệu có nhiều tài liệu liên quan một phần cho mỗi truy vấn.

### Faithfulness

Với mỗi khẳng định trong câu trả lời được sinh, kiểm tra xem khẳng định đó có được ngữ cảnh truy xuất ủng hộ không. Cài đặt chuẩn dùng một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* LLM-as-judge nhận (khẳng định, ngữ cảnh) và trả về có hoặc không. Chỉ số là phần khẳng định đạt.

Faithfulness bắt được dạng lỗi của bộ sinh khi model bịa nội dung. Ngay cả khi bộ truy xuất trả đúng các đoạn, một bộ sinh ảo giác là hỏng. Faithfulness còn được gọi là groundedness, support, attribution.

Bài này cài đặt faithfulness bằng một mock judge tất định kiểm tra xem token của mỗi khẳng định có trùng với ngữ cảnh truy xuất vượt một ngưỡng hay không. Trong production bạn thay bằng lời gọi model thật. Hình dạng của chỉ số vẫn vậy.

### Answer relevance

Câu trả lời có thực sự giải quyết câu hỏi không? Faithfulness hỏi "câu trả lời có căn cứ trong ngữ cảnh không?". Answer relevance hỏi "câu trả lời có căn cứ trong câu hỏi không?". Một câu trả lời trung thành nhưng lạc đề điểm cao ở faithfulness và thấp ở relevance. Một câu trả lời ngắn, đúng chủ đề nhưng bỏ qua ngữ cảnh điểm cao ở relevance và thấp ở faithfulness.

Cài đặt chuẩn cũng dùng LLM-as-judge: nhận (câu hỏi, câu trả lời) và hỏi câu trả lời có giải quyết câu hỏi không. Bài này cài đặt một bản thay thế dựa trên trùng lặp token cộng judge.

## Qrels fixture

```python
{
  "qid": "q1",
  "query": "what is the abort threshold for multipart uploads",
  "gold_doc_ids": ["d1", "d3"],
  "gold_answer_substring": "three failed parts",
  "graded_relevance": {"d1": 3, "d3": 2},
}
```

Mỗi truy vấn mang theo:
- chuỗi truy vấn,
- một tập id tài liệu vàng (cho precision / recall / MRR),
- một dict độ liên quan theo thang mức (cho nDCG),
- chuỗi con câu trả lời vàng (lưu làm metadata tham chiếu trên mỗi qrel; faithfulness trong bài này được tính bằng cách chấm các khẳng định trích xuất đối với ngữ cảnh truy xuất, không đối với chuỗi con này).

Trong production bạn tự gán nhãn những thứ này. Bài này cung cấp một fixture dựng tay để bài đánh giá chạy được ngay.

![Sơ đồ minh họa](assets/ci-rag-metric-ladder.png)

## Xây dựng

`code/main.py` cài đặt:

- `precision_at_k(retrieved, gold, k)` - định nghĩa nguyên văn.
- `recall_at_k(retrieved, gold, k)` - định nghĩa nguyên văn.
- `mean_reciprocal_rank(retrieved_list_of_lists, gold_list)` - trung bình trên các truy vấn.
- `ndcg_at_k(retrieved, graded_relevance, k)` - DCG / IDCG với gain nhị phân hoặc theo thang mức.
- `extract_claims(answer)` - chia câu trả lời thành các khẳng định dạng câu.
- `faithfulness(claims, context_texts, judge)` - phần khẳng định được judge cho là có căn cứ.
- `answer_relevance(question, answer, judge)` - judge xét câu trả lời có giải quyết câu hỏi không.
- `MockJudge` - judge tất định dựa trên trùng lặp token để bài đánh giá chạy ngoại tuyến.
- `evaluate_pipeline(pipeline_fn, qrels, ks)` - bộ điều phối chạy mọi chỉ số.
- Một demo chạy ba biến thể pipeline (baseline chunker, truy xuất hybrid, hybrid + rerank) trên qrels và in bảng chỉ số.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra hiển thị precision@k, recall@k, MRR, nDCG@k, faithfulness và answer relevance cho từng biến thể trong một bảng chỉ số. Dòng truy xuất hybrid thắng baseline chunker về recall; dòng rerank thắng hybrid về MRR.

## Đọc các chỉ số để chẩn đoán lỗi

| Triệu chứng | Nguyên nhân khả năng cao | Cần sửa gì |
|---------|-------------|-------------|
| Recall@k thấp, precision@k thấp | Bộ chia đoạn cắt mất câu trả lời hoặc bộ truy xuất không tìm thấy | Ranh giới bộ chia đoạn (bài 64) hoặc phương thức truy xuất (bài 65) |
| Recall@k ổn, MRR thấp | Đoạn đúng nằm trong top-k nhưng không ở vị trí 1 | Bộ xếp hạng lại (bài 66) |
| MRR cao, faithfulness thấp | Bộ sinh bịa nội dung dù ngữ cảnh đúng | Prompt sinh; buộc trích dẫn hoặc từ chối |
| Faithfulness cao, relevance thấp | Câu trả lời có căn cứ nhưng lạc đề | Bộ viết lại truy vấn (bài 67) hoặc prompt sinh |
| Cả bốn đều cao, người dùng vẫn phàn nàn | Tập đánh giá không đại diện | Mở rộng qrels bằng truy vấn người dùng thật |

## Những dạng lỗi demo sẽ che giấu

**Thiên lệch LLM-as-judge.** Một model chấm đầu ra của chính nó là trung thành hơn thực tế. Dùng một họ model khác cho judge so với bộ sinh, hoặc chấm tay một mẫu.

**Qrels mục theo thời gian.** Câu trả lời vàng trôi đi khi kho tài liệu thay đổi. Một tài liệu vàng cho q1 vào tháng 1/2024 không còn là câu trả lời đúng vào tháng 10/2024 vì nhóm đã đổi tên hàm. Lên lịch rà soát qrels mỗi quý.

**Kiểm tra vi mô về faithfulness bỏ sót khẳng định vĩ mô.** Faithfulness theo từng câu có thể đạt trong khi cấu trúc của cả câu trả lời gây hiểu lầm. Thêm một lượt đánh giá chất lượng định tính theo mẫu lên trên chỉ số tự động.

**Recall@k che giấu lỗi theo từng truy vấn.** Recall trung bình 90% có thể che một lớp truy vấn luôn bị bỏ lỡ. Chia qrels theo lớp truy vấn (nguyên văn, diễn đạt lại, nhiều chủ đề) và báo cáo theo từng lát cắt.

## Sử dụng

Các mẫu production:

- Chạy bài đánh giá mỗi khi bộ truy xuất hoặc bộ sinh thay đổi. Coi hồi quy recall@k như một test thất bại.
- Lưu vết chỉ số theo từng truy vấn. Khi người dùng phàn nàn, tra mục qrels tương ứng và xem bài đánh giá có bắt được không.
- Phân tầng qrels: một tập smoke gồm 20 truy vấn chạy trong CI; một tập hồi quy gồm 200 chạy hằng đêm; một tập sâu gồm 2000 chạy hằng tuần.

## Hoàn thiện

Bài 69 nối toàn bộ pipeline (bộ chia đoạn, bộ truy xuất, bộ xếp hạng lại, bộ sinh) và chạy bài đánh giá này trên hệ thống đầu cuối.

## Bài tập

1. Thêm chỉ số truy xuất thứ năm: hit-rate@k. So sánh với recall@k. Giải thích khi nào chúng khác nhau.
2. Cài đặt faithfulness theo thang mức: 0 (không được ủng hộ), 1 (được ủng hộ một phần), 2 (được ủng hộ hoàn toàn). Cập nhật chỉ số tương ứng.
3. Thay mock judge bằng lời gọi model thật. Đo mức bất đồng giữa mock và judge thật trên fixture.
4. Thêm lát cắt theo lớp truy vấn ("nguyên văn", "diễn đạt lại", "nhiều chủ đề"). Báo cáo chỉ số theo từng lát cắt.
5. Thêm chỉ số "độ dài câu trả lời" và tương quan nó với faithfulness. Vẽ đường cong.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Nó thực sự nghĩa là gì |
|------|-----------------|------------------------|
| Precision@k | "Tỷ lệ trúng trên phần truy xuất" | Phần của top-k là tài liệu vàng |
| Recall@k | "Tỷ lệ trúng trên phần vàng" | Phần tài liệu vàng nằm trong top-k |
| MRR | "Vị trí trúng đầu tiên" | Trung bình của 1 / hạng của tài liệu liên quan đầu tiên |
| nDCG@k | "Chất lượng xếp hạng có thang mức" | DCG trên top-k chia cho DCG lý tưởng |
| Faithfulness | "Groundedness" | Phần khẳng định trong câu trả lời được ngữ cảnh truy xuất ủng hộ |
| Answer relevance | "Nó có giải quyết câu hỏi không?" | Câu trả lời có khớp ý định của câu hỏi không |
| Qrels | "Nhãn vàng" | Tập có nhãn gồm các truy vấn và tài liệu, câu trả lời vàng của chúng |

## Đọc thêm

- Buckley, Voorhees, "Evaluating Evaluation Measure Stability", SIGIR 2000 - bài báo kinh điển về chỉ số xếp hạng
- Jarvelin, Kekalainen, "Cumulated Gain-based Evaluation of IR Techniques" - bài báo nDCG
- [Ragas: Automated Evaluation of RAG Pipelines](https://docs.ragas.io)
- [Anthropic, Introducing Contextual Retrieval](https://www.anthropic.com/engineering/contextual-retrieval) - chấm truy xuất bằng 1 trừ recall@20
- Phase 11 bài 10 - nền tảng khung đánh giá
- Phase 19 bài 64-67 - các bộ phận được đánh giá ở đây
- Phase 19 bài 69 - pipeline đầu cuối mà bài đánh giá này chấm

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/query-rewriting-hyde) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-rag-system)
