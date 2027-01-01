---
schema: 1
id: multimodal-eval
legacyId: phase-19-capstone-projects/63-multimodal-eval
title: Đánh giá đa phương thức
order: 61
numLabel: "63"
durationMin: 90
type: Xây dựng
language: Python
prereq: "Phase 19 bài 58-62 (nền tảng Track E: bộ mã hóa, transformer , phép
  chiếu, hợp nhất cross-attention, tiền huấn luyện )"
summary: "Huấn luyện là nửa vòng lặp. Nửa còn lại là đo lường. Bài này xây dựng
  ba mặt đánh giá từ các nguyên thủy: truy xuất hình ảnh-caption báo cáo dưới
  dạng R@1, R@5, R@10; hỏi đáp thị giác báo cáo dưới dạng độ chính xác khớp
  chính xác; và viết caption hình ảnh báo cáo dưới dạng BLEU-4. Mỗi chỉ số là
  một hàm trên đầu ra của mô hình và một bộ đánh giá tổng hợp chạy trong vài
  giây."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/63-multimodal-eval/docs/en.md
---

## Mục tiêu học tập

- Tính Recall@K từ một ma trận *(chú thích: bảng số xếp theo hàng và cột)* tương đồng giữa embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* hình ảnh và caption.
- Tính độ chính xác VQA khớp chính xác từ một mô hình ánh xạ các cặp (hình ảnh, câu hỏi) sang một từ vựng câu trả lời cố định.
- Tính BLEU-4 từ các chuỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* sinh ra và tham chiếu mà không cần bất kỳ thư viện ngoài nào.
- Chạy cả ba phép đánh giá trên một bộ tổng hợp dựng trên mô hình đã huấn luyện từ bài 62.

## Vấn đề

Cám dỗ là tuyên bố một mô hình đa phương thức hoàn tất khi mất mát huấn luyện chững lại. Mất mát huấn luyện đo độ khớp trên phân phối huấn luyện; nó không đo việc mô hình có thể xếp hạng các cặp trong một lô giữ riêng, trả lời một câu hỏi, hay viết một caption mà con người chấp nhận hay không. Ba mặt đánh giá là chuẩn mực:

- **Truy xuất (R@1, R@5, R@10).** Dựng embedding chung cho một caption truy vấn; xếp hạng mọi hình ảnh trong nhóm đánh giá theo cosine; báo cáo xem hình ảnh khớp có nằm trong top 1, top 5, top 10 không. Dạng đối xứng (hình ảnh sang văn bản) chạy tương tự.
- **Hỏi đáp thị giác (khớp chính xác).** Cho (hình ảnh, câu hỏi), mô hình xuất ra một token câu trả lời. Khớp chính xác là một bit cho mỗi mẫu: câu trả lời dự đoán có bằng câu trả lời tham chiếu không? Lấy trung bình trên tập đánh giá.
- **Viết caption (BLEU-4).** Sinh một caption. Tính trung bình nhân của các độ chính xác 1-gram đến 4-gram đối với các caption tham chiếu, với một hình phạt ngắn gọn. Đa tham chiếu là dạng chuẩn (một hình ảnh, nhiều caption tham chiếu).

Mỗi chỉ số là một hàm mỏng. Bài này xây dựng tất cả trong mã để phép toán trở nên cụ thể và mặt đánh giá nằm trong tầm kiểm soát của bạn. Các bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* thực tế (MS-COCO, VQA v2, GQA, OK-VQA) cắm vào cùng hình dạng hàm.

## Khái niệm

```mermaid
flowchart TB
  Model[trained multimodal model] --> Embed[joint embeddings on eval set]
  Embed --> Sim[similarity matrix]
  Sim --> R1[R at 1]
  Sim --> R5[R at 5]
  Sim --> R10[R at 10]
  Model --> VQA[predict answer token per question]
  VQA --> EM[exact match accuracy]
  Model --> Caps[generated captions]
  Caps --> BLEU[BLEU-4 vs references]
```

### Recall@K từ ma trận tương đồng

Dựng ma trận tương đồng cosine `(N, N)` giữa embedding hình ảnh và caption. Với mỗi hàng, sắp xếp các cột theo tương đồng giảm dần. Recall@K là tỷ lệ hàng mà chỉ số cột đường chéo nằm trong top K vị trí. Recall@K đối xứng (caption sang hình ảnh) được tính trên ma trận chuyển vị. Cả hai con số đều được báo cáo. Với một tập đánh giá N=100, R@1 = 0.6 nghĩa là 60 trong 100 caption truy xuất đúng hình ảnh của chúng là kết quả khớp hàng đầu.

### Khớp chính xác VQA

Với mỗi (hình ảnh, câu hỏi, câu trả lời), mã hóa hình ảnh, nhúng câu hỏi, hợp nhất qua bộ giải mã, và đọc ra token kế tiếp. Id token dự đoán được so với id tham chiếu; đúng nếu bằng nhau. Lấy trung bình trên tập đánh giá. Các tập dữ liệu VQA thật đi kèm nhiều câu trả lời do con người chú thích cho mỗi câu hỏi và dùng công thức độ chính xác mềm (1.0 nếu ít nhất 3 trên 10 người chú thích đồng ý, giảm tỷ lệ xuống dưới); bài này dùng khớp chính xác một câu trả lời cho rõ ràng.

### BLEU-4

```math
\text{BLEU-4} = \text{BP} \cdot \exp\big(\text{mean}(\log p_1, \log p_2, \log p_3, \log p_4)\big)
```

Trong đó `p_n` là độ chính xác n-gram đã sửa (số đếm đã cắt của các n-gram sinh ra xuất hiện trong bất kỳ tham chiếu nào, chia cho tổng số n-gram sinh ra), và `BP` là hình phạt ngắn gọn:

```math
\text{BP} = \begin{cases} 1 & \text{if generated length} > \text{reference length} \\ \exp(1 - r/g) & \text{otherwise, where } r \text{ is reference length and } g \text{ is generated} \end{cases}
```

Cần làm trơn cho các mẫu nhỏ nơi một số `p_n` bằng 0. Bản cài đặt dùng "phương pháp 1" của Chen và Cherry (cộng 1 vào tử số và mẫu số cho mọi số đếm bằng 0), là mặc định an toàn nhất trong chế độ đếm thấp.

### Bộ đánh giá tổng hợp

Một bộ đánh giá 50 mẫu được dựng trong bộ nhớ từ cùng mẫu kho giả lập dùng ở bài 62, với một seed giữ riêng. Ba danh sách tạo nên bộ:

- `pairs`: 50 cặp (hình ảnh, caption_ids) cho truy xuất.
- `vqa`: 50 bộ ba (hình ảnh, question_ids, answer_id).
- `caps`: 50 mục (hình ảnh, [reference_caption_ids, ...]) với tối đa 3 tham chiếu mỗi hình ảnh.

Bộ này xác định từ seed và được giữ riêng khỏi kho huấn luyện, nên các chỉ số được tính trên dữ liệu mô hình chưa từng thấy. Lưu bộ vào JSON được để lại như bài tập (xem dưới).

| Chỉ số | Miền | Đường cơ sở ngẫu nhiên (N=50) |
|--------|-------|------------------------|
| R@1 | 0 đến 1 | 0.02 (1 / N) |
| R@5 | 0 đến 1 | 0.10 |
| R@10 | 0 đến 1 | 0.20 |
| VQA EM | 0 đến 1 | 1 / vocab |
| BLEU-4 | 0 đến 1 | nhỏ nhưng khác 0 |

Với một lượt huấn luyện 50 bước trên dữ liệu tổng hợp, các chỉ số không được kỳ vọng cao; chúng được kỳ vọng cao hơn đường cơ sở ngẫu nhiên, đó là điều bản demo kiểm tra.

![Sơ đồ minh họa](assets/ch-recall-window.png)

## Xây dựng

`code/main.py` cài đặt:

- `recall_at_k(sim_matrix, k)`, trả về một số thực trong `[0, 1]` cho cả hai chiều.
- `vqa_exact_match(predictions, references)`, trả về trung bình của phép so sánh bằng `int`.
- `bleu4(generated, references, smoothing=True)`, có hỗ trợ đa tham chiếu.
- `build_eval_suite(seed, n_samples, vocab_size, max_len)`, trả về ba danh sách đánh giá xác định.
- `evaluate(model, suite)`, chạy cả ba chỉ số và trả về một `dict` các số.
- Một bản demo nạp một mô hình đa phương thức mới khởi tạo từ bài 62, đánh giá nó, rồi huấn luyện nó 50 bước và đánh giá lại, in các chỉ số trước/sau.

Chạy nó:

```bash
python3 code/main.py
```

Kết quả: bảng chỉ số trước/sau cho thấy truy xuất cải thiện từ gần ngẫu nhiên về phía tín hiệu đã học của mô hình, VQA cải thiện trên mức ngẫu nhiên, và BLEU-4 cải thiện (cấu trúc tổng hợp là đủ cho một mức tăng độ chính xác 4-gram).

## Áp dụng

Mỗi chỉ số ánh xạ trực tiếp lên một bộ đánh giá chuẩn thực tế:

- **Truy xuất.** MS-COCO 5K val và Flickr30K là các bài toán R@K trên cùng ma trận tương đồng. Zero-shot ImageNet cũng dùng ma trận đó, với một embedding prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* cho mỗi lớp, nhưng báo cáo độ chính xác phân loại top-1, tức R@1 trên các prompt lớp. Thay bộ đánh giá tổng hợp bằng các tệp thật thì chữ ký hàm không đổi.
- **VQA.** VQA v2, GQA, OK-VQA dùng cùng hình dạng khớp chính xác (với soft-acc thay vì EM một câu trả lời cho VQA v2).
- **BLEU-4.** Viết caption MS-COCO, NoCaps, viết caption Flickr30K đều dùng BLEU-4 cộng CIDEr và METEOR. Thêm CIDEr là một hàm nữa.

Với các bộ đánh giá thực tế, thay `build_eval_suite` bằng một bộ tải thật và giữ nguyên thân hàm. Phép toán không phụ thuộc bộ đánh giá.

## Kiểm thử

`code/test_main.py` bao gồm:

- recall@k trả về 1.0 trên ma trận tương đồng đồng nhất hoàn hảo và 0.0 trên ma trận bị lật cho k < N
- recall@k tuân thủ giới hạn trên `k <= N`
- bleu4 trả về 1.0 khi chuỗi sinh ra bằng một trong các tham chiếu
- bleu4 trả về 0.0 trên từ vựng rời rạc
- khớp chính xác VQA bằng tỷ lệ các cặp bằng nhau
- build_eval_suite trả về đúng số cặp, mục vqa và mục caption mong đợi

Chạy chúng:

```bash
python3 -m unittest code/test_main.py
```

## Bài tập

1. Thêm CIDEr vào các chỉ số viết caption. CIDEr dùng trọng số TF-IDF trên n-gram, thưởng cho các token giàu thông tin.

2. Cài đặt độ chính xác mềm cho VQA: nhiều câu trả lời của con người cho mỗi câu hỏi, độ chính xác là `min(human_count / 3, 1)` nếu có bất kỳ câu trả lời nào khớp. Tái tạo VQA v2.

3. Thêm một biến thể an toàn với NaN của `bleu4` xử lý các chuỗi sinh ra rỗng mà không bị crash.

4. Tính thứ hạng đảo nghịch trung bình (MRR) cùng với R@K. MRR nhạy với vị trí mục đúng nằm ngoài top K; R@K nhạy với việc nó có nằm trong top K hay không.

5. Chạy đánh giá trên mô hình tại sáu điểm lưu *(chú thích: bản lưu trạng thái để chạy tiếp (checkpoint))* trong quá trình huấn luyện (bước 0, 10, 20, 30, 40, 50) và vẽ đường cong học. Xác nhận quỹ đạo chỉ số theo sát quỹ đạo mất mát.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------------|
| R@K | Tỷ lệ truy vấn mà kết quả đúng nằm trong top K kết quả |
| Khớp chính xác | Cách chấm VQA đơn giản nhất: câu trả lời dự đoán bằng tham chiếu |
| BLEU-4 | Trung bình nhân của độ chính xác 1-gram đến 4-gram, kèm hình phạt ngắn gọn |
| Đa tham chiếu | Một chỉ số viết caption chấp nhận nhiều caption tham chiếu cho mỗi hình ảnh |
| Giữ riêng | Tập đánh giá được lấy mẫu từ một seed rời rạc với kho huấn luyện |

## Đọc thêm

- Bài báo VQA v2 cho công thức độ chính xác mềm và thống kê tập dữ liệu.
- Bài báo CIDEr cho viết caption bằng n-gram có trọng số TF-IDF.
- BLEU gốc (Papineni và cộng sự, 2002) cho các biến thể làm trơn.
- Các script đánh giá viết caption MS-COCO cho bản cài đặt tham chiếu chuẩn mực.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/vision-language-pretraining) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/chunking-strategies-advanced)
