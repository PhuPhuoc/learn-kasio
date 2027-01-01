---
schema: 1
id: literature-retrieval
legacyId: phase-19-capstone-projects/51-literature-retrieval
title: Truy xuất tài liệu
order: 49
numLabel: "51"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 Track A bài 20-29
summary: Một giả thuyết thì rẻ. Biết ai đó đã chứng minh nó rồi hay chưa mới là
  phần đắt. Hãy xây lớp truy xuất trả lời câu hỏi đó trước khi bộ chạy khởi động
  một hộp cát.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/51-literature-retrieval/docs/en.md
---

## Mục tiêu học tập
- Mô hình hóa một bản ghi bài báo nhỏ với các trường mà vòng lặp sẽ đọc phía sau.
- Xây một chỉ mục BM25 trên phần tóm tắt chỉ bằng cấu trúc dữ liệu của stdlib.
- Duyệt một đồ thị trích dẫn để lộ ra các bài báo mà tìm kiếm từ vựng bỏ sót.
- Khử trùng lặp kết quả giữa lượt từ vựng và lượt đồ thị bằng id bài báo ổn định.
- Bọc hai API bên ngoài giả lập sau một client duy nhất để nơi gọi phía trên giữ nguyên khi các endpoint thật xuất hiện.

## Vì sao cần hai lượt truy xuất

Tìm kiếm từ khóa trên phần tóm tắt trả về các bài báo chia sẻ từ vựng với truy vấn. Điều đó bao quát phần lớn bề mặt. Nó bỏ sót hai trường hợp. Thứ nhất là khi bài báo nền tảng dùng từ vựng khác; ví dụ truy vấn "sparse attention" bỏ sót bài có tựa "block selection in transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* routing". Thứ hai là khi bài liên quan là một bài tiếp nối trích dẫn một mốc neo đã biết; tìm mốc neo rồi đi xuôi hiệu quả hơn là vét cạn kho tóm tắt.

Bài xây cả hai lượt. BM25 trên phần tóm tắt bắt các kết quả từ vựng. Duyệt đồ thị trích dẫn mở rộng một tập hạt giống theo hướng xuôi và ngược một hoặc hai bước nhảy. Hợp của chúng được khử trùng lặp theo id bài báo và xếp hạng bằng một điểm kết hợp nhỏ.

## Hình dáng bài báo

```text
Paper
  id          : str           (stable identifier, "p001" for the mock corpus)
  title       : str
  abstract    : str
  year        : int
  authors     : list[str]
  references  : list[str]     (paper ids this paper cites)
  citations   : list[str]     (paper ids that cite this paper)
  source      : str           (which mock api supplied it, "arxiv" or "s2")
```

Hai trường references và citations tạo nên đồ thị trích dẫn có hướng. Hai API giả lập trả về các trường chồng lấn nhưng không giống hệt, nên bộ nạp kho hợp chúng theo `id`.

![Sơ đồ minh họa](assets/cg-citation-hops.png)

## Kiến trúc

```mermaid
flowchart TD
    Q[query string] --> A[arxiv mock client]
    Q --> S[semantic scholar mock client]
    A --> L[load corpus]
    S --> L
    L --> B[bm25 index]
    L --> G[citation graph]
    Q --> B
    B --> R1[lexical hits]
    R1 --> H[expand hops 1 to 2]
    G --> H
    H --> R2[graph hits]
    R1 --> M[merge and dedup]
    R2 --> M
    M --> O[ranked paper list]
```

Client truy xuất sở hữu cả hai lượt và việc hợp nhất. Người gọi đưa vào một truy vấn và nhận lại một danh sách đã xếp hạng trong đó mỗi mục mang các trường điểm của bài báo (`bm25_score`, `graph_distance`, `recency_score`, `final_score`) giải thích thứ hạng.

## BM25 từ đầu

Cài đặt là Okapi BM25 chuẩn với tham số mặc định `k1=1.5`, `b=0.75`. Chỉ mục là hai dictionary: `term -> doc_frequency` và `term -> list of (doc_id, term_count)`. Độ dài tài liệu là số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* của phần tóm tắt. Độ dài tài liệu trung bình được tính một lần lúc dựng chỉ mục. Chấm điểm một truy vấn là tổng trên các từ của truy vấn của `idf * tf_norm`, trong đó `tf_norm` là tần suất từ đã chuẩn hóa theo độ dài kiểu BM25 chuẩn.

Bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* là `lower` rồi tách theo ký tự không chữ-số. Nó không tách gốc từ. Một hệ thống sản xuất sẽ thay bằng một bộ tách gốc từ nhỏ. Giao diện giữ nguyên.

```math
\begin{aligned}
\text{idf}(t) &= \log\!\left(\frac{N - \text{df} + 0.5}{\text{df} + 0.5} + 1.0\right) \\
\text{tf\_norm}(t) &= \frac{f \cdot (k_1 + 1)}{f + k_1 \cdot \left(1 - b + b \cdot \text{dl} / \text{avgdl}\right)} \\
\text{score}(d, q) &= \sum_{t \in q} \text{idf}(t) \cdot \text{tf\_norm}(t)
\end{aligned}
```

## Duyệt đồ thị trích dẫn

Đồ thị được dựng một lần từ kho. Cạnh xuôi đi từ một bài báo tới các tham chiếu của nó. Cạnh ngược đi từ một bài báo tới các trích dẫn của nó. Phép duyệt là tìm kiếm theo chiều rộng được gieo bằng các kết quả BM25 đứng đầu, giới hạn ở hai bước nhảy.

Hai bước nhảy là một giới hạn có chủ đích. Một bước nhảy là quá nông; tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thường muốn tổ tiên hoặc con cháu trực tiếp. Ba bước nhảy làm kích thước kết quả nổ tung trên một đồ thị liên thông và có xu hướng trôi khỏi chủ đề. Bài để lộ giới hạn bước nhảy như một núm cấu hình để một vòng lặp phía sau có thể siết chặt.

## Khử trùng lặp và xếp hạng

Hai lượt trả về các tập chồng lấn. Việc hợp nhất khóa theo id bài báo. Với mỗi bài báo, điểm cuối là một pha trộn có trọng số.

```text
final_score = w_bm25 * bm25_score_norm
            + w_graph * graph_score
            + w_recency * recency_score
```

`bm25_score_norm` là điểm BM25 chia cho điểm BM25 lớn nhất trong tập hợp nhất (nên trường này nằm trong khoảng không tới một). `graph_score` bằng một cho kết quả từ vựng trực tiếp, rồi `0.6` cho một bước nhảy, `0.3` cho hai bước nhảy, bằng không cho trường hợp khác. `recency_score` là một đường dốc tuyến tính từ không tại năm nhỏ nhất của kho tới một tại năm lớn nhất.

Trọng số mặc định là `0.5`, `0.3`, `0.2`. Trọng số là cấu hình; một chủ đề cũ có thể hạ recency xuống trong khi một chủ đề chuyển động nhanh nâng nó lên.

## Kho giả lập

Kho gồm một trăm bài báo, được sinh bởi `build_corpus()`. Mỗi bài báo có tựa và tóm tắt viết tay về một trong năm chủ đề: độ thưa của attention, tăng cường truy xuất, adapter hạng thấp, chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* tập dữ liệu, và khung đánh giá. references và citations được nối sao cho mỗi chủ đề tạo thành một đồ thị con liên thông với vài cạnh xuyên chủ đề.

Hai client API giả lập (`ArxivMockClient`, `SemanticScholarMockClient`) đọc từ cùng kho nhưng phơi ra các trường khác nhau. Arxiv trả về tựa, tóm tắt, năm, tác giả. Semantic Scholar thêm references và citations. Client truy xuất hợp nhất theo id; việc xử lý bất đồng trường giữa các client được để lại cho một bài sau.

## Bài 52 và 53 đọc gì

Bộ chạy trong bài năm mươi hai đọc `paper.id`, `paper.title`, và ba câu đầu của phần tóm tắt làm ngữ cảnh cho thí nghiệm. Bộ đánh giá trong bài năm mươi ba đọc `paper.year` và `paper.references` để quy một đường cơ sở cho một bài báo cụ thể.

Client truy xuất trả về một `RetrievalResult` với cả danh sách đã xếp hạng lẫn các chỉ số theo truy vấn: số kết quả, điểm trung bình, điểm cao nhất, tổng thời gian thực. Bộ chạy ghi lại các chỉ số này để một lượt quan sát phía sau có thể vẽ chất lượng theo thời gian.

## Cách đọc mã

`code/main.py` định nghĩa `Paper`, `ArxivMockClient`, `SemanticScholarMockClient`, `BM25Index`, `CitationGraph`, `RetrievalClient`, và một bản demo tất định. Các client giả lập và kho nằm trong cùng tệp để bài vẫn di động. Cài đặt BM25 là một lớp, sáu mươi dòng. Phép duyệt đồ thị là một phương thức.

`code/tests/test_retrieval.py` bao quát đường từ vựng, đường đồ thị, việc hợp nhất, việc khử trùng lặp, và truy vấn rỗng.

## Vị trí của bài này

Bài năm mươi tạo ra một giả thuyết. Bài năm mươi mốt tìm kiếm tài liệu để xem giả thuyết đó đã được giải quyết chưa. Bài năm mươi hai chạy thí nghiệm nếu chưa. Bài năm mươi ba đọc cả kết quả truy xuất lẫn các chỉ số thí nghiệm để viết phán quyết. Client truy xuất là giai đoạn rẻ nhất trong bốn giai đoạn và chạy đầu tiên trong bộ điều phối.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/hypothesis-generator) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/experiment-runner)
