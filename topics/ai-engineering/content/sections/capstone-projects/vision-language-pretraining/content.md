---
schema: 1
id: vision-language-pretraining
legacyId: phase-19-capstone-projects/62-vision-language-pretraining
title: Tiền huấn luyện thị giác-ngôn ngữ
order: 60
numLabel: "62"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 bài 30-37 (nền tảng Track B)
summary: "Bộ mã hóa, phép chiếu và bộ giải mã đã được nối vào nhau. Giờ huấn
  luyện chúng cùng nhau. Hai mục tiêu dẫn dắt học tập: một mất mát đối lập hình
  ảnh-văn bản (InfoNCE) kéo các cặp khớp lại gần nhau trong không gian embedding
  chung, và một mất mát mô hình hóa ngôn ngữ yêu cầu bộ giải mã viết caption cho
  mỗi hình ảnh. Kết hợp lại, chúng dạy mạng cả hai kỹ năng: tìm đúng hình cho
  một caption và viết caption cho hình."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/62-vision-language-pretraining/docs/en.md
---

## Mục tiêu học tập

- Cài đặt mất mát đối lập InfoNCE trên một lô các cặp hình ảnh-caption.
- Ghép mất mát đối lập với mất mát mô hình hóa ngôn ngữ tự hồi quy.
- Tổng hợp một kho hình ảnh-caption giả lập 200 cặp không cần tải tập dữ liệu thật.
- Chạy một vòng huấn luyện demo 50 bước và quan sát cả hai mất mát giảm.

## Vấn đề

Một mô hình thị giác-ngôn ngữ cần hai kỹ năng. Nó phải xếp hạng: cho một caption, tìm đúng hình ảnh giữa nhiều hình. Nó phải sinh chữ: cho một hình ảnh, viết một caption. Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* chỉ với một kỹ năng cho bạn nửa hệ thống. CLIP làm xếp hạng rất tốt nhưng không viết caption được. GPT-4V viết caption được nhưng dùng một đầu truy xuất riêng để xếp hạng. Tiền huấn luyện đa mục tiêu cho cả hai trong một lượt.

InfoNCE xử lý nửa xếp hạng. Với một lô N cặp, mô hình coi N cặp khớp là dương và `N^2 - N` cặp lệch là âm, rồi chạy mất mát cross-entropy trên ma trận *(chú thích: bảng số xếp theo hàng và cột)* tương đồng `(N, N)` thu được. Mất mát LM xử lý nửa sinh chữ: dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kế tiếp chuẩn, có điều kiện trên hình ảnh. Cả hai mất mát đều khả vi và chia sẻ trọng số bộ mã hóa và bộ chiếu; bộ giải mã chỉ huấn luyện theo mất mát LM.

## Khái niệm

```mermaid
flowchart TB
  Batch[batch of N image-caption pairs] --> Enc[vision encoder]
  Batch --> Tok[tokenize captions]
  Enc --> Pool[CLS pool + projection]
  Tok --> TxtEnc[text encoder mean pool]
  Pool --> ImgEmb[image embeddings N x D]
  TxtEnc --> TxtEmb[text embeddings N x D]
  ImgEmb --> Sim[similarity matrix N x N]
  TxtEmb --> Sim
  Sim --> CL[InfoNCE bidirectional]
  Enc --> Dec[cross-attention decoder]
  Tok --> Dec
  Dec --> LM[language modeling cross-entropy]
  CL --> Total[contrastive + LM]
  LM --> Total
```

### InfoNCE trong một đoạn

Xếp N embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* hình ảnh thành hàng và N embedding văn bản thành hàng. Chuẩn hóa L2 cả hai. Tính ma trận `N x N` `S = I T^T / tau` với `tau` là nhiệt độ đã học. Các phần tử đường chéo là cặp khớp; các phần tử ngoài đường chéo là âm. Áp dụng cross-entropy với mục tiêu `argmax` chạy dọc đường chéo: hàng `i` phải có phần tử cao nhất ở cột `i`. Làm tương tự đối xứng theo cột. Tổng là trung bình của hai. Đây là mất mát CLIP trong tám dòng.

### Nhiệt độ quan trọng

Nhiệt độ `tau` kiểm soát độ nhọn của softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*. Quá nhỏ (ví dụ `tau = 0.01`) thì gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* chỉ đến từ âm khó nhất, huấn luyện nhiễu. Quá lớn thì softmax bẹt ra và gradient biến mất. CLIP học `tau` như một tham số; bản demo ở đây làm tương tự.

### Mất mát mô hình hóa ngôn ngữ

Bộ giải mã tiêu thụ token bộ nhớ hình ảnh qua cross-attention và dự đoán token văn bản kế tiếp tại từng vị trí. Mất mát là cross-entropy chuẩn với mục tiêu vị trí kế tiếp. Các vị trí đệm bị che khỏi mất mát.

### Kết hợp các mất mát

`total = contrastive + lm_weight * lm` với `lm_weight` là một vô hướng (thường là 1.0). Hai mất mát chia sẻ gradient vào bộ mã hóa và phép chiếu; bộ giải mã chỉ nhận gradient từ mất mát LM. Đây là công thức đa nhiệm mà CoCa và BLIP dùng, với các trọng số khác nhau. SigLIP chỉ giữ hạng đối lập và thay softmax bằng mất mát cặp sigmoid.

| Thành phần | Mặt mất mát | Ảnh hưởng |
|-----------|--------------|---------|
| InfoNCE | Xếp hạng cặp trong không gian chung | Bộ mã hóa + phép chiếu + đầu văn bản |
| LM | Dự đoán token có điều kiện trên hình ảnh | Bộ mã hóa + phép chiếu + bộ giải mã |
| Kết hợp | Đa nhiệm | Toàn bộ chồng |

### Vì sao 50 bước là đủ cho một bản demo

Kho giả lập là một tập tổng hợp 200 cặp với hình ảnh ngẫu nhiên và id caption ngẫu nhiên. Sau 50 bước SGD với kích thước lô 16, cả hai mất mát giảm rõ rệt dù giá trị tuyệt đối vẫn cao hơn những gì một mô hình dữ liệu thật đạt được. Mục đích của bản demo là xác nhận đường ống gradient chạy đúng từ đầu đến cuối và việc thêm mất mát LM không làm mất ổn định mục tiêu đối lập.

![Sơ đồ minh họa](assets/ch-infonce-diagonal.png)

## Xây dựng

`code/main.py` cài đặt:

- `MultimodalModel`, kết hợp một bộ mã hóa ViT nhỏ, bộ chiếu MLP, một bộ mã hóa phía văn bản nhỏ xíu (gom trung bình trên id đã nhúng), và bộ giải mã cross-attention từ bài 61.
- `info_nce_loss(image_emb, text_emb, temperature)`, mất mát đối lập kiểu CLIP hai chiều.
- `lm_loss(logits, target_ids, padding_id)`, cross-entropy dự đoán token kế tiếp có mặt nạ.
- `make_mock_corpus(seed, n_pairs)`, trả về 200 cặp (hình ảnh, caption_ids) xác định.
- Vòng lặp huấn luyện chạy 50 bước với kích thước lô 16, bộ tối ưu Adam, và một tham số log-nhiệt độ đã học. Cả hai mất mát được in mỗi 5 bước.

Chạy nó:

```bash
python3 code/main.py
```

Kết quả: mất mát đối lập giảm từ khoảng `ln(16) = 2.77` về phía 2.4; mất mát LM giảm từ đường cơ sở ngẫu nhiên đều `ln(512) ≈ 6.24` về khoảng 4.7. Cả hai mức giảm chứng minh gradient được nối đúng. Mô hình thật huấn luyện hàng triệu bước; động học là như nhau.

## Áp dụng

Đây là cùng công thức mất mát được dùng trong:

- **CLIP (2021).** Chỉ đối lập hình ảnh-văn bản, với một đầu thăm dò caption dùng bộ mã hóa đóng băng riêng.
- **CoCa (2022).** Đối lập hình ảnh-văn bản cộng mất mát LM viết caption hình ảnh trong một mô hình. Đúng mô hình mà bài này xây dựng.
- **BLIP (2022) và BLIP-2.** Đối lập cộng LM cộng đầu khớp hình ảnh-văn bản. Ba mất mát kết hợp.
- **SigLIP (2023).** Thay InfoNCE bằng mất mát cặp sigmoid; cùng vai trò đối lập, hình thức hàm khác.
- **Họ LLaVA.** Huấn luyện hai giai đoạn trong đó giai đoạn một là căn chỉnh (cosine trên LM đóng băng) và giai đoạn hai thêm mất mát LM với LM được mở khóa. Bài 60 tương ứng giai đoạn một; bài này tương ứng giai đoạn hai.

## Kiểm thử

`code/test_main.py` bao gồm:

- mất mát InfoNCE đối xứng qua các hàng hình ảnh/văn bản
- mất mát InfoNCE trả về 0 khi ma trận tương đồng là đường chéo hoàn hảo gồm các số dương lớn
- mất mát LM che đúng các vị trí đệm
- lượt forward của mô hình tạo ra cả hai mất mát không lỗi
- vòng huấn luyện 5 bước giảm mất mát kết hợp

Chạy chúng:

```bash
python3 -m unittest code/test_main.py
```

## Bài tập

1. Thay InfoNCE bằng mất mát cặp sigmoid kiểu SigLIP và so sánh hội tụ trên kho giả lập.

2. Thêm một bước khai thác âm khó: mỗi lô khác, chọn cặp ngoài đường chéo khó nhất từ lô trước và thêm vào. Huấn luyện và quan sát xem mất mát đối lập có giảm nhanh hơn không.

3. Thêm một đầu nhị phân khớp hình ảnh-văn bản trên không gian embedding chung (đúng/sai: hai bên có khớp nhau không?) cho mất mát thứ ba, tái tạo thiết lập ba đầu của BLIP.

4. Thay kho giả lập bằng các chuỗi id caption rút từ một chuỗi Markov có ma trận chuyển tiếp điều kiện trên băm hình ảnh. Mất mát viết caption nên giảm thêm vì có tín hiệu thực sự học được.

5. Huấn luyện cùng mô hình với `lm_weight = 0` rồi lại với `lm_weight = 1`. So sánh mất mát đối lập; mất mát LM không nên làm suy giảm mục tiêu xếp hạng.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------------|
| InfoNCE | Ước lượng đối lập nhiễu: cross-entropy trên một ma trận tương đồng |
| Nhiệt độ | Vô hướng kiểm soát độ nhọn của softmax đối lập |
| Âm khó | Một cặp ngoài đường chéo mà mô hình thấy gây nhầm, hữu ích để lấy mẫu |
| Mất mát LM | Cross-entropy dự đoán token kế tiếp chuẩn ở phía viết caption |
| Không gian embedding chung | Không gian chia sẻ nơi vector hình ảnh và văn bản sống sau khi chiếu |

## Đọc thêm

- Bài báo CLIP cho công thức đối lập gốc.
- Bài báo CoCa cho đối lập cộng viết caption trong một mô hình.
- Bài báo SigLIP cho biến thể mất mát cặp sigmoid và vì sao nó mở rộng tốt hơn.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/cross-attention-fusion) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/multimodal-eval)
