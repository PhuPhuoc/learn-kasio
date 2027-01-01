---
schema: 1
id: eval-pipeline
legacyId: phase-19-capstone-projects/41-eval-pipeline
title: Pipeline đánh giá đầy đủ
order: 39
numLabel: "41"
durationMin: 90
type: Xây dựng
language: Python (torch, numpy)
prereq: "Phase 19 bài 30-37 (track NLP LLM : tokenizer , bảng embedding , khối
  attention, phần thân transformer , vòng lặp tiền huấn luyện , điểm lưu , sinh
  văn bản, perplexity)"
summary: "Huấn luyện là phần bạn có thể theo dõi bằng các đường cong loss. Đánh
  giá là phần bạn phải thiết kế. Bài học này xây dựng một pipeline đánh giá
  thống nhất nhận bất kỳ mô hình ngôn ngữ đã huấn luyện nào, chạy bốn phép đánh
  giá không đồng nhất trên nó, tổng hợp kết quả thành một báo cáo theo từng
  nhiệm vụ, và cung cấp một mô hình LLM-as-judge giả lập cục bộ để vòng lặp chạy
  mà không cần mạng. Bốn phép đánh giá bao quát các chiều mà mọi mô hình đưa vào
  sản xuất đều cần: mô hình ngôn ngữ (perplexity), tính đúng ngắn gọn
  (exact-match), độ tương đồng dạng mở (token F1), và chấm điểm định tính
  (judge)."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/41-eval-pipeline/docs/en.md
---

## Mục tiêu học tập

- Tính perplexity trên tập giữ riêng với việc tính toán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* được che (masked-token accounting) trên một transformer nhỏ.
- Chạy phép đánh giá exact-match trên các prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* kiến thức thực tế ngắn gọn.
- Tính token-level F1 giữa chuỗi dự đoán và chuỗi tham chiếu có chuẩn hóa.
- Xây dựng một LLM-as-judge giả lập cục bộ chấm điểm đầu ra của mô hình theo thang 1-5.
- Tổng hợp bốn phép đánh giá thành một báo cáo có trọng số duy nhất với phân tích theo từng nhiệm vụ.

## Bài toán

Một chỉ số duy nhất không bao giờ mô tả hết một mô hình ngôn ngữ. Perplexity nói mô hình khớp với phân phối ngôn ngữ tốt đến đâu nhưng không nói gì về việc nó có trả lời câu hỏi hay không. Exact-match nói mô hình có tạo ra chuỗi vàng hay không nhưng trừng phạt các cách diễn đạt lại đúng. Token F1 tha thứ cho diễn đạt lại nhưng bị lừa bởi trùng lặp từ vựng với nội dung sai. LLM-as-judge nắm bắt các chiều định tính nhưng đắt đỏ và ngẫu nhiên.

Pipeline bạn thực sự muốn có cả bốn. Mỗi phép đánh giá bao quát một chiều mà các phép khác bỏ lỡ. Mỗi phép chạy trên một tập con khác nhau của dữ liệu giữ riêng, được định hình cho chỉ số đó. Báo cáo cuối cùng cho thấy các con số theo từng nhiệm vụ đặt cạnh nhau cộng với một số tổng hợp, để người đánh giá có thể thấy ngay mô hình đang đánh đổi điều gì.

Bài học này xây dựng pipeline đó, đầu-cuối, trong một tệp.

## Khái niệm

```mermaid
flowchart LR
  Model[trained model] --> PPL[perplexity eval<br/>held-out LM]
  Model --> EM[exact-match eval<br/>factual short-form]
  Model --> F1[token F1 eval<br/>open-ended]
  Model --> J[mock judge<br/>1-5 scoring]
  PPL --> R[Report]
  EM --> R
  F1 --> R
  J --> R
  R --> A[(aggregate score)]
```

Mỗi phép đánh giá là một hàm từ `(model, dataset) -> EvalResult`. Kết quả mang giá trị chỉ số, chi tiết từng ví dụ để xem xét, và một tên cho phần tổng hợp. Pipeline kết hợp chúng với một cấu hình nói phép đánh giá nào cần chạy và trọng số ra sao.

## Perplexity, được đếm đúng cách

Perplexity là `exp(mean negative log-likelihood per token)`. Phần cài đặt có hai cái bẫy:

- Giá trị trung bình phải trên các vị trí token thật, không phải trên batch * sequence. Các token đệm phải bị loại khỏi mẫu số, nếu không perplexity sẽ trông đẹp hơn thực tế.
- Mô hình dự đoán token tiếp theo, nên logits tại vị trí `i` dự đoán token tại vị trí `i+1`. Các lỗi lệch một vị trí ở đây thì âm thầm: loss vẫn huấn luyện được, nhưng chỉ số trở nên vô nghĩa.

Phép đánh giá tính tổng `-log p(token)` theo từng batch trên các vị trí không-đệm và một số đếm token theo từng batch, rồi chia ở cuối. Cách này an toàn về số học hơn việc lấy trung bình perplexity theo từng batch (vốn đánh trọng số thấp cho các chuỗi ngắn) và khớp với định nghĩa sách giáo khoa.

## Exact-match, với chuẩn hóa

Khung đánh giá (harness) chuẩn hóa cả dự đoán và tham chiếu trước khi so sánh:

- Chữ thường.
- Bỏ khoảng trắng bao quanh.
- Gộp các dãy khoảng trắng bên trong thành một khoảng trắng.
- Bỏ dấu câu kết thúc ở cuối (`.`, `!`, `?`) nếu hai bên chỉ khác nhau ở dấu câu.

Chuẩn hóa làm cho exact-match hữu ích trong thực tế. Một mô hình nói `"Paris"` là đúng; nói `"Paris."` cũng đúng; nói `"  paris  "` cũng đúng. Chỉ số vẫn yêu cầu đáp án phải là cùng một chuỗi sau chuẩn hóa.

## Token F1, đúng cách

Token F1 là trung bình điều hòa của precision và recall được tính trên túi token (bag-of-tokens). Các bước:

1. Chuẩn hóa dự đoán và tham chiếu (cùng quy tắc như exact-match).
2. Tách mỗi chuỗi thành một danh sách token (tách token theo khoảng trắng).
3. Đếm phần giao của đa tập (multiset intersection).
4. Precision = `intersection_count / len(pred_tokens)`. Recall = `intersection_count / len(ref_tokens)`. F1 = trung bình điều hòa.

Nếu cả dự đoán và tham chiếu đều rỗng, F1 là 1 (khớp rỗng). Nếu chỉ một bên rỗng, F1 là 0. Khuôn mẫu này khớp với tham chiếu đánh giá SQuAD và cho ra các con số ổn định xuyên các cách diễn đạt lại.

## LLM-as-Judge giả lập cục bộ

Một judge thật là một mô hình tiên tiến (frontier) sau một API. Với bài học này, judge phải chạy ngoại tuyến. Judge giả lập là một bộ chấm điểm xác định nhận một chỉ dẫn, dự đoán của mô hình, và tham chiếu, rồi trả về một điểm trong `{1, 2, 3, 4, 5}` cộng với một dòng lý do ngắn. Các quy tắc chấm điểm thì tường minh:

- 5 nếu dự đoán đã chuẩn hóa bằng tham chiếu đã chuẩn hóa.
- 4 nếu token F1 giữa dự đoán và tham chiếu ít nhất là 0.8.
- 3 nếu token F1 nằm trong `[0.5, 0.8)`.
- 2 nếu token F1 nằm trong `[0.2, 0.5)`.
- 1 trong các trường hợp còn lại.

Đây không phải là một judge thật, nhưng nó có giao diện đúng. Thay một mô hình thật vào sau này bằng cách đổi một hàm. Pipeline không quan tâm.

```mermaid
flowchart LR
  Inst[instruction] --> Judge[mock judge]
  Pred[prediction] --> Judge
  Ref[reference] --> Judge
  Judge --> Score[1-5 score]
  Judge --> Why[rationale]
```

## Tổng hợp (Aggregation)

Số tổng hợp là trung bình có trọng số của các điểm đánh giá đã chuẩn hóa. Mỗi phép đánh giá báo cáo con số của riêng nó trong `[0, 1]`:

- Perplexity: chuẩn hóa là `1 / (1 + log(perplexity))`. Perplexity bằng 1 ánh xạ tới 1, vô cùng ánh xạ tới 0.
- Exact-match: đã ở trong `[0, 1]`.
- Token F1: đã ở trong `[0, 1]`.
- Judge: chia cho 5.

Trọng số có thể cấu hình được. Tỉ lệ mặc định là 0.2 perplexity, 0.3 exact-match, 0.3 token F1, 0.2 judge. Việc chọn trọng số là một quyết định sản phẩm; bài học để lộ nút vặn này để bạn có thể thử nghiệm.

![Sơ đồ minh họa](assets/cg-eval-quadrant.png)

## Kiến trúc

```mermaid
flowchart TD
  Data[(held-out fixtures<br/>LM / EM / F1 / Judge)] --> Suite[EvalSuite]
  Model[trained model] --> Suite
  Suite --> PE[perplexity_eval]
  Suite --> EE[exact_match_eval]
  Suite --> FE[token_f1_eval]
  Suite --> JE[judge_eval]
  PE --> Agg[Aggregator]
  EE --> Agg
  FE --> Agg
  JE --> Agg
  Agg --> R[FinalReport<br/>per-task + aggregate]
  R --> JSON[(report.json)]
  R --> Pretty[stdout table]
```

`EvalSuite` là một bộ điều phối mỏng. Từng phép đánh giá riêng lẻ là một hàm tự do nhận `(model, tokenizer, dataset, config)` và trả về một `EvalResult`. `Aggregator` thu thập kết quả và tạo ra báo cáo cuối cùng. Bản demo in bảng và ghi một bản sao JSON để CI phía sau có thể đọc vào.

## Bạn sẽ xây dựng gì

Phần cài đặt là một `main.py` cộng với các bài kiểm thử.

1. `TinyGPT`: cùng kiến trúc decoder-only dùng trong các bài 38-40, được đưa vào để bài học đứng độc lập.
2. `InstructionTokenizer`: tokenizer cấp byte với các token đặc biệt INST / RESP / PAD.
3. Bốn fixture: một kho văn bản LM, một tập EM, một tập F1, và một tập judge. Mỗi tập hai mươi ví dụ, xác định.
4. `perplexity_eval`: trả về `EvalResult` với giá trị perplexity và biểu đồ loss theo từng token.
5. `exact_match_eval`: trả về EM trung bình và các bản ghi từng ví dụ.
6. `token_f1_eval`: trả về token F1 trung bình và các bản ghi từng ví dụ.
7. `mock_judge` và `judge_eval`: điểm và lý do từng ví dụ, điểm trung bình trên toàn tập.
8. `Aggregator.normalise`: quy tắc chuẩn hóa theo từng phép đánh giá.
9. `Aggregator.aggregate`: trung bình có trọng số và báo cáo được tập hợp.
10. `run_demo`: huấn luyện một mô hình nhỏ một chút, chạy cả bốn phép đánh giá, in bảng báo cáo và ghi JSON, thoát với mã 0 nếu thành công.

## Đọc báo cáo

Báo cáo có ba lớp. Trên cùng là số tổng hợp. Bên dưới là bốn con số của từng phép đánh giá. Bên dưới nữa là phân tích từng ví dụ để chẩn đoán. Một lần chạy CI thất bại thường chỉ muốn số tổng hợp, nhưng một người đánh giá đang truy lùng một hồi quy (regression) muốn phân tích từng ví dụ để xem mô hình làm sai những đầu vào nào.

Bản kết xuất JSON dùng các khóa ổn định để một bảng điều khiển CI có thể vẽ đường xu hướng qua các phiên bản. Bảng được in đẹp là cho con người ngồi nhìn terminal sau một lượt huấn luyện.

## Mục tiêu mở rộng

- Thêm một phép đánh giá hiệu chuẩn (calibration): xác suất softmax của mô hình có khớp với độ chính xác không? Phân nhóm dự đoán theo độ tin cậy và báo cáo độ chính xác thực nghiệm cho mỗi nhóm.
- Thêm một phép đánh giá độ bền vững (robustness): gắn cho mỗi ví dụ một nhiễu (lỗi gõ, diễn đạt lại, phần gây phân tâm) và báo cáo mức giảm chỉ số cho mỗi nhiễu.
- Thay judge giả lập bằng một mô hình thật sau một lời gọi HTTP. Chữ ký hàm không đổi.
- Thêm học trọng số theo nhiệm vụ: thay vì trọng số cố định, khớp trọng số theo một thứ tự ưu tiên mục tiêu trên các mô hình.

Phần cài đặt cho bạn bốn phép đánh giá, bộ tổng hợp, và báo cáo. Các pipeline đánh giá thật xếp thêm nhiều chiều lên trên; khuôn mẫu vẫn vậy: một hàm cho mỗi phép đánh giá, một bộ tổng hợp, một báo cáo.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/dpo-from-scratch) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/large-corpus-downloader)
