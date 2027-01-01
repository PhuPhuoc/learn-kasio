---
schema: 1
id: classifier-finetuning
legacyId: phase-19-capstone-projects/38-classifier-finetuning
title: Tinh chỉnh bộ phân loại bằng cách thay đầu
order: 36
numLabel: "38"
durationMin: 90
type: Xây dựng
language: Python (torch, numpy)
prereq: "Phase 19 bài 30-37 (track NLP LLM : tokenizer , bảng embedding , khối
  attention, phần thân transformer , vòng lặp tiền huấn luyện , điểm lưu , sinh
  văn bản, perplexity)"
summary: "Capstone đầu tiên của Track B. Một mô hình ngôn ngữ được huấn luyện
  trước là một chồng các khối tự chú ý (self-attention), kết thúc bằng một đầu
  dự đoán token. Khi bạn muốn phân loại spam hay ham, đầu dự đoán thì sai nhưng
  phần thân thì gần như đúng. Bài học này tháo bỏ đầu dự đoán, gắn một lớp tuyến
  tính hai lớp vào biểu diễn đã gộp (pooled representation), và huấn luyện bộ
  phân loại theo hai cách khác nhau: chỉ lớp cuối, và tinh chỉnh toàn phần. Phép
  đánh giá là precision, recall và F1 trên một tập chia tách riêng (held-out
  split). Bạn sẽ học được mỗi chiến lược mang lại gì và tốn kém gì."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/38-classifier-finetuning/docs/en.md
---

## Mục tiêu học tập

- Thay đầu mô hình ngôn ngữ bằng đầu phân loại mà không khởi tạo lại phần thân.
- Cài đặt hai chế độ huấn luyện: thân bị đóng băng (chỉ huấn luyện đầu) và tinh chỉnh toàn phần, dùng chung một vòng lặp huấn luyện.
- Xây dựng một pipeline dữ liệu phù hợp với bộ tách token (tokenizer), biết đệm (pad), che (mask) các vị trí đệm, và gộp (pool) đầu ra của attention.
- Tính precision, recall, F1 và ma trận *(chú thích: bảng số xếp theo hàng và cột)* nhầm lẫn (confusion matrix) từ logits *(chú thích: vector điểm số thô trước khi qua softmax)* thô.
- Suy nghĩ về sự đánh đổi giữa số lượng tham số, thời gian huấn luyện và head-room.

## Bài toán

Bạn đã tiền huấn luyện một transformer nhỏ trên một kho văn bản tổng hợp. Đầu ra chiếu trạng thái ẩn cuối cùng sang một từ vựng 1000 token. Giờ bạn có 800 tin nhắn SMS dán nhãn spam hoặc ham và bạn muốn một bộ phân loại nhị phân. Có ba lựa chọn.

Lựa chọn sai là huấn luyện một bộ phân loại mới từ đầu trên 800 ví dụ. Phần thân của mô hình huấn luyện trước đã mã hóa những cấu trúc hữu ích: danh tính từ, vị trí, đồng xuất hiện đơn giản. Vứt bỏ nó là lãng phí năng lực tính toán đã tạo ra nó.

Hai lựa chọn đúng là thay đầu với thân bị đóng băng, và thay đầu với thân được huấn luyện. Huấn luyện chỉ đầu thì nhanh, gần như miễn phí về bộ nhớ, và hiếm khi quá khớp với lượng dữ liệu ít ỏi này. Tinh chỉnh toàn phần thì chậm hơn, có thể quá khớp trên dữ liệu nhỏ, nhưng đạt độ chính xác cao hơn khi miền đầu-cuối lệch khỏi kho văn bản tiền huấn luyện.

Bài học này xây dựng cả hai, để bạn so sánh chúng trên cùng một fixture.

## Khái niệm

```mermaid
flowchart LR
  T[Tokens] --> E[Token + position<br/>embeddings]
  E --> B[Transformer body<br/>N blocks]
  B --> H1[Old: LM head<br/>vocab projection]
  B --> H2[New: classifier head<br/>linear to 2 logits]
  H2 --> L[Cross-entropy loss<br/>vs label]
```

Mô hình là một hàm `f_theta(tokens) -> hidden_states`. Đầu ra là một hàm `g_phi(hidden) -> logits`. Thay đầu nghĩa là giữ `theta` và thay `g_phi`. Tham số của phần thân là phần đắt đỏ. Đầu ra chỉ là một lớp tuyến tính.

Có hai nhóm tham số có thể huấn luyện quan trọng:

- `theta` (phần thân): hàng chục nghìn trọng số cho mỗi khối attention.
- `phi` (đầu ra): `hidden_dim * num_classes` trọng số cộng thêm một bias.

Trong huấn luyện chỉ đầu, bạn tính gradient đối với `phi` và đặt gradient bằng không đối với `theta`. PyTorch cho phép bạn làm điều này bằng cách đặt `requires_grad=False` trên các tham số của thân. Khi đó bộ tối ưu chỉ thấy phần đầu và phần thân vẫn bị đóng băng.

Trong tinh chỉnh toàn phần, bạn để gradient chảy ngược qua toàn bộ chồng khối. Trọng số phần thân dịch chuyển để phù hợp với mục tiêu phân loại. Rủi ro là quên thảm khốc (catastrophic forgetting) trên dữ liệu nhỏ: tiền huấn luyện của phần thân bị xóa nhòa bởi nhiễu quá khớp.

## Câu hỏi về gộp (Pooling)

Một bộ phân loại cần một vector cho mỗi chuỗi, không phải một vector cho mỗi token. Có ba lựa chọn phổ biến:

- **Mean pool**: lấy trung bình trạng thái ẩn trên toàn chuỗi, có trọng số theo attention mask.
- **CLS pool**: thêm một token đặc biệt ở đầu và chỉ dùng đầu ra của nó. Đây là cách BERT làm.
- **Last-token pool**: dùng token không-đệm cuối cùng. Đây là cách các bộ phân loại kiểu GPT làm.

Bài học này dùng mean pooling với trọng số attention-mask tường minh. Đây là cách đơn giản nhất, cho tín hiệu ổn định theo độ dài chuỗi, và không cần tiền huấn luyện một token CLS.

```mermaid
flowchart LR
  H[Hidden states<br/>B x T x D] --> M[Mask out pads]
  M --> S[Sum across T]
  S --> N[Divide by<br/>non-pad count]
  N --> P[Pooled<br/>B x D]
  P --> C[Classifier head<br/>D x 2]
```

## Dữ liệu

Tám trăm tin nhắn SMS, cân bằng 400 spam và 400 ham, được sinh một cách xác định (deterministic) trong `code/main.py`. Bộ sinh dùng một seed cố định, chọn các mẫu (template) và thay thế các chỗ trống, và tạo ra các tin nhắn dài từ 5 đến 25 token. Dữ liệu thật có nhiễu mà fixture này không có. Mục đích của fixture là tính tái lập.

Dữ liệu chia 80/20: 640 huấn luyện, 160 kiểm tra. Các tập được phân tầng (stratified) nên tập kiểm tra vẫn giữ tỉ lệ cân bằng 50/50. Một tập giữ riêng với tỉ lệ cân bằng đã biết cho phép đọc precision và recall như những con số trung thực.

## Các chỉ số

Phân loại nhị phân với lớp 1 là lớp dương (spam). Các số đếm là:

- `TP`: dự đoán spam, thực tế là spam.
- `FP`: dự đoán spam, thực tế là ham.
- `FN`: dự đoán ham, thực tế là spam.
- `TN`: dự đoán ham, thực tế là ham.

Ba chỉ số chính:

- `precision = TP / (TP + FP)`. Trong số tin nhắn bị gắn cờ spam, bao nhiêu phần thực sự là spam?
- `recall = TP / (TP + FN)`. Trong số spam thật, bao nhiêu phần mô hình đã gắn cờ?
- `F1 = 2 * P * R / (P + R)`. Trung bình điều hòa của hai chỉ số.

Ma trận nhầm lẫn in bốn số đếm dưới dạng lưới 2x2. Bản demo ghi nó ra stdout cho cả hai chế độ huấn luyện.

![Sơ đồ minh họa](assets/cap-classifier-head-swap.png)

## Kiến trúc

```mermaid
flowchart TD
  Toks[(SMS fixture<br/>800 labelled)] --> Tok[ByteTokenizer<br/>vocab 260]
  Tok --> DS[ClassificationDataset<br/>pad + mask]
  DS --> DL[DataLoader<br/>batched]
  DL --> M[Classifier<br/>body + mean-pool + head]
  M --> L[Cross-entropy loss]
  L --> O[Adam optimiser]
  O -->|head-only| M
  O -->|full FT| M
  M --> E[Evaluator<br/>P / R / F1]
```

Phần thân là một transformer cố tình rất nhỏ: từ vựng 260, ẩn 64, 4 đầu, 2 khối, độ dài chuỗi tối đa 32. Nó đủ nhỏ để huấn luyện cả hai chế độ đến hội tụ trong vòng chín mươi giây trên CPU. Nó không được tiền huấn luyện trong bài học; thay vào đó, hàm hỗ trợ `pretrain_quick` làm năm epoch huấn luyện LM trên cùng văn bản của fixture để cho phần thân một điểm khởi đầu không tầm thường. Điều này giúp bài học khép kín.

## Bạn sẽ xây dựng gì

Phần cài đặt là một `main.py` cộng thêm một mô-đun kiểm thử (`code/tests/test_main.py`).

1. `ByteTokenizer`: ánh xạ byte sang id, dành riêng một id đệm.
2. `Block`: một khối transformer với multi-head attention và một lớp feed-forward. Pre-norm.
3. `LMBody`: embedding token + vị trí cộng với một chồng khối. Trả về trạng thái ẩn.
4. `MeanPool`: trung bình có trọng số mask trên trục chuỗi.
5. `Classifier`: thân, pool, đầu tuyến tính. Phần thân là cùng một thực thể (instance) xuyên suốt các chế độ.
6. `freeze_body` và `unfreeze_body`: bật/tắt `requires_grad` trên các tham số của thân.
7. `train_classifier`: một vòng lặp dùng chung. Nhận mô hình và một bộ tối ưu được cấu hình cho nhóm tham số nào có thể huấn luyện.
8. `evaluate`: chạy tập kiểm tra và trả về `Metrics(precision, recall, f1, confusion)`.
9. `run_demo`: tiền huấn luyện thân một chút, rồi huấn luyện và đánh giá chỉ-đầu, sau đó toàn phần, in cả hai báo cáo, và thoát với mã 0.

## Vì sao phép so sánh quan trọng

Chế độ chỉ-đầu thường huấn luyện nhanh hơn và thiếu khớp (underfit) một cách duyên dáng hơn. Trên fixture này, bạn thường thấy precision gần 0.9 và recall gần 0.85 sau hai mươi epoch huấn luyện chỉ-đầu. Tinh chỉnh toàn phần tốn khoảng ba lần thời gian hơn và cho kết quả lệch trong vòng vài điểm theo cả hai hướng, tùy vào seed ngẫu nhiên.

Bài học không chọn một người thắng. Nó dạy bạn đọc các con số và chi phí. Với 800 ví dụ và một thân nhỏ, chỉ-đầu là lựa chọn đúng. Với 80.000 ví dụ và một thân lớn hơn, tinh chỉnh toàn phần bắt đầu tỏ ra đáng giá. Hợp đồng (contract) bạn mang đi từ bài học này là API: cùng một hàm `train_classifier` xử lý cả hai, và nút chuyển chỉ là một lời gọi.

## Mục tiêu mở rộng

- Thêm chế độ thứ ba chỉ mở băng khối cuối cùng. Đôi khi gọi là tinh chỉnh một phần (partial fine-tuning). Nó tốn ít hơn tinh chỉnh toàn phần và học được nhiều hơn chỉ-đầu.
- Thêm bộ lập lịch learning rate. Một lịch cosine trên đầu cộng với một tốc độ học hằng nhỏ hơn trên thân là một thiết lập sản xuất phổ biến.
- Thay mean pooling bằng một attention pool học được: một lớp attention nhỏ với một query học được. Cách này thường vượt trội hơn mean pool trên các chuỗi dài hơn.

Phần cài đặt cho bạn các điểm nối (hook). Các bài kiểm thử ghim chặt hợp đồng. Còn các con số là việc của bạn để đẩy lên.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/loading-pretrained-weights) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/instruction-tuning-sft)
