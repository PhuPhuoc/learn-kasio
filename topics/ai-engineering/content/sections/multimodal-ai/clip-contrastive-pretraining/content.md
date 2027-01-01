---
schema: 1
id: clip-contrastive-pretraining
legacyId: phase-12-multimodal-ai/02-clip-contrastive-pretraining
title: CLIP và tiền huấn luyện ảnh–ngôn ngữ bằng đối sánh
order: 2
numLabel: "02"
durationMin: 180
type: Thực hành xây dựng
language: Python, thư viện chuẩn
prereq: Bài 01 và Phase 07
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/02-clip-contrastive-pretraining/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/clip-contrastive-pretraining/code/main.py)

> CLIP (OpenAI, 2021) dùng khoảng 400 triệu cặp ảnh–caption nhiễu và loss đối sánh để đưa encoder ảnh và chữ vào một không gian vector chung. Tín hiệu này hỗ trợ phân loại zero-shot, truy xuất chéo và nhiều VLM. SigLIP thay softmax toàn batch bằng sigmoid từng cặp. SigLIP 2 mở rộng hướng này.

Bài đi từ InfoNCE đến loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* sigmoid và mô phỏng một bước huấn luyện bằng Python thuần.


## Mục tiêu học tập

- Liên hệ InfoNCE với thông tin tương hỗ và cài loss ổn định số.
- Giải thích vì sao SigLIP có thể dùng batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 32.768+ mà không cần all-gather tập trung theo cách softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*.
- Tạo template `a photo of a {class}` và phân loại zero-shot bằng argmax cosine.
- Điều chỉnh kích thước batch, temperature, template và chất lượng dữ liệu.

## Bài toán

Học có giám sát *(chú thích: học từ dữ liệu có nhãn đáp án)* truyền thống như ImageNet dùng 1,2 triệu ảnh, 1.000 lớp rồi huấn luyện CNN. Nhãn đắt, phụ thuộc điều người gán nhãn đồng tình và khó chuyển sang tác vụ khác. Web có hơn một tỷ cặp liên kết lỏng lẻo. Ảnh chó golden retriever với alt text “chó Max của tôi trong công viên” đã có tín hiệu mô tả.

CLIP lập bài ghép: trong $N $ cặp, mỗi ảnh phải gần caption đúng hơn $ N-1$ caption còn lại. Không cần tên lớp gán thủ công. Ở lúc dự đoán, vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* “một ảnh con mèo” gần ảnh mèo dù không dùng nhãn mèo trực tiếp lúc huấn luyện. Cùng không gian vector cũng dùng được cho tìm ảnh bằng chữ và tìm caption bằng ảnh.

## Khái niệm

### Hai encoder

Encoder ảnh `f` (ViT hoặc ResNet) và encoder chữ `g` (transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* nhỏ) cùng trả vector $D $ chiều chuẩn hóa norm 1. Cosine khi đó bằng tích vô hướng. Với $ N $ cặp ảnh/caption, ma trận *(chú thích: bảng số xếp theo hàng và cột)* logit $ S $ có kích thước $ N\times N$.

$$
S[i, j] = \cos(f(x_i), g(y_j)) / \tau
$$

$\tau$ là temperature. CLIP khởi tạo khoảng 0,07 và học trong không gian log.

### Loss InfoNCE

Lấy cross-entropy theo hàng và theo cột, nhãn đúng nằm trên đường chéo.

```
loss_i2t = CE(S, labels=identity)     # each image's positive is its own caption
loss_t2i = CE(S^T, labels=identity)   # each caption's positive is its own image
loss = (loss_i2t + loss_t2i) / 2
```

Softmax buộc ảnh chọn caption đúng giữa các distractor. Các phần tử còn lại trong batch là mẫu âm. Batch lớn hơn có nhiều mẫu âm, CLIP huấn luyện ở khoảng 32 nghìn cặp/batch.

### Temperature

$\tau $ nhỏ làm phân bố nhọn, tăng ảnh hưởng mẫu âm khó. $\tau $ lớn làm điểm phân tán hơn. CLIP học $\log(1/\tau)$ và chặn scale quá lớn. SigLIP còn có bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* học được để dịch logit. Cấu hình scale và bias tùy checkpoint.

### Vì sao sigmoid dễ mở rộng?

Softmax cần mẫu số qua các caption hoặc ảnh trong batch toàn cục. Huấn luyện phân tán phải trao đổi embedding và tính chuẩn hóa toàn hàng/cột. SigLIP đổi thành phân loại nhị phân từng cặp, với đường chéo là dương, còn lại âm.

$$
L = -\frac{1}{N} \sum_{(i, j)} \Big[ y_{ij} \log \mathop{\mathrm{sigmoid}}(S[i,j]) + (1-y_{ij}) \log \mathop{\mathrm{sigmoid}}(-S[i,j]) \Big]
$$

$y_{ij}=1 $ nếu $ i=j$, ngược lại bằng 0. Bài toán từng cặp cho tính theo khối rồi cộng. Khi cần mẫu âm trên thiết bị khác vẫn phải trao đổi dữ liệu, nhưng không nhất thiết tập hợp toàn bộ embedding ở mỗi replica. Bản nguồn nêu batch 32K–512K cho SigLIP/SigLIP 2 dễ mở rộng hơn.

```mermaid
flowchart TD
    N0["Ảnh trong batch"]
    N1["Encoder ảnh"]
    N2["Caption trong batch"]
    N3["Encoder chữ"]
    N4["Ma trận cosine N × N"]
    N5["Cross-entropy hai chiều"]
    N6["Sigmoid từng cặp"]
    N0 --> N1
    N2 --> N3
    N1 --> N4
    N3 --> N4
    N4 --> N5
    N4 --> N6
```

### Phân loại zero-shot

Tạo một câu cho mỗi lớp bằng template.

```
"a photo of a {class}"
```

Embed các câu và ảnh rồi chọn lớp có cosine lớn nhất. Không cập nhật tham số trên các lớp đích. CLIP gốc thử khoảng 80 mẫu mỗi lớp, như ảnh thật, tranh và phong cách khác, rồi gộp vector, tăng khoảng ba điểm ImageNet. Trong thực tế có thể bắt đầu một hoặc hai mẫu.

### Linear probe và tinh chỉnh

Zero-shot làm đường cơ sở. Linear probe huấn luyện lớp tuyến tính trên đặc trưng đóng băng và có thể tăng chất lượng trong miền. Tinh chỉnh toàn phần có thể tốt hơn trong miền nhưng làm giảm khả năng chuyển zero-shot.

### SigLIP 2: NaFlex và đặc trưng dày

SigLIP 2 (2025) bổ sung NaFlex cho nhiều tỷ lệ và độ phân giải, cải thiện đặc trưng theo vùng cho phân đoạn/độ sâu, dữ liệu đa ngữ hơn 100 ngôn ngữ và biến thể khoảng 1B tham số. SO400m/14 là một backbone phổ biến trong VLM mở theo bài. CLIP/OpenCLIP vẫn hữu ích cho truy xuất thuần, nhất là khi phân bố dữ liệu khớp các cặp LAION.

### ALIGN, BASIC, OpenCLIP và EVA-CLIP

ALIGN (Google, 2021) mở rộng tới 1,8 tỷ cặp với nhiều nhiễu. OpenCLIP tái hiện họ CLIP bằng LAION-400M/2B và nhiều kích thước. EVA-CLIP khởi tạo từ học ảnh bị che để làm encoder VLM. BASIC kết hợp ý tưởng CLIP và ALIGN của Google. Các hệ thống cùng họ nhưng khác dữ liệu và tinh chỉnh.

### Trần zero-shot trong ví dụ

Bản gốc lấy khoảng 76% ImageNet zero-shot cho một số checkpoint CLIP-G/OpenCLIP-G và hơn 80% cho checkpoint SigLIP 2. Dữ liệu, encoder và đầu phân loại có thể thay đổi kết quả. Giá trị chính cho các bài sau là không gian biểu diễn dùng chung.

![Ma trận đối sánh CLIP trên ba cặp ví dụ](assets/02-multimodal-fusion.png)

*Ma trận đối sánh CLIP trên ba cặp ví dụ*

## Đưa vào sử dụng

1. `code/main.py` tạo hai encoder mô phỏng bằng đặc trưng ảnh từ băm và đặc trưng ký tự.
2. Tính InfoNCE với log-sum-exp để ổn định số.
3. Tính sigmoid theo cặp để so sánh.
4. Phân loại zero-shot bằng cosine và argmax giữa các template.

Quan sát cách loss thay đổi với chất lượng cặp. Giá trị tuyệt đối là dữ liệu mô phỏng.

## Đóng gói sản phẩm

`outputs/skill-clip-zero-shot.md` nhận đường dẫn ảnh và nhãn đích, dựng template và embed hai phía bằng checkpoint công bố, như `openai/clip-vit-large-patch14`. Trả top-1/top-5 và điểm tương tự, giới hạn nhận định trong tập lớp đã cho.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/clip-contrastive-pretraining/outputs/skill-clip-zero-shot.md)

## Bài tập

1. Tự tính InfoNCE cho bốn cặp: lập ma trận 4 × 4, softmax theo trục, lấy đường chéo và cross-entropy. Kiểm tra với Python.
2. SigLIP dùng `S'[i,j] = S[i,j]/tau + b`. Giải thích vai trò bias khi mẫu âm áp đảo mẫu dương. Đọc mục 3 của arXiv:2303.15343.
3. Làm bộ phân loại mèo/chó với `a photo of a {class}` và `a picture of a {class}`. So hai mẫu riêng và ensemble trên 100 ảnh thử.
4. Tính chi phí trao đổi của InfoNCE và sigmoid ở 512 GPU, batch 32K. Nêu đại lượng $N$ và phân biệt chi phí mỗi thiết bị, tổng trao đổi và số phép tính. Đối chiếu mục 4 của SigLIP.
5. Đọc OpenCLIP scaling laws (Cherti và cộng sự, arXiv:2212.07143). Diễn giải từ hình quan hệ log-tuyến tính giữa kích thước dữ liệu và độ chính xác ImageNet khi cố định model.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| InfoNCE | Loss đối sánh | Cross-entropy của ma trận độ tương tự với cặp đúng trên đường chéo |
| Sigmoid loss | Loss SigLIP | Cross-entropy nhị phân từng cặp, cộng theo khối |
| Temperature | Tau | Co giãn logit và điều chỉnh độ nhọn |
| Zero-shot | Phân loại không tinh chỉnh | Tạo vector nhãn từ prompt rồi chọn theo cosine |
| Prompt template | Mẫu câu chứa lớp | Cách diễn đạt tác động điểm, trong bài khoảng 1–5 điểm |
| Dual encoder | Hai tháp | Encoder riêng cho ảnh và chữ, cùng chiều vector |
| Hard negative | Mẫu âm khó | Cặp sai nhưng gần nhau về ngữ nghĩa |
| Linear probe | Encoder đóng băng + lớp tuyến tính | Đo chất lượng đặc trưng |
| NaFlex | Độ phân giải linh hoạt | Nhận ảnh với nhiều tỷ lệ và kích cỡ trong giới hạn token |
| Temperature scaling | Tau dạng log | Tham số hóa `log(1/tau)` và chặn giới hạn |

## Đọc thêm

- [Radford et al. — Learning Transferable Visual Models From Natural Language Supervision (arXiv:2103.00020)](https://arxiv.org/abs/2103.00020) — công bố CLIP.
- [Zhai et al. — Sigmoid Loss for Language Image Pre-Training (arXiv:2303.15343)](https://arxiv.org/abs/2303.15343) — loss sigmoid cho tiền huấn luyện ảnh–chữ.
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786) — đa ngữ và NaFlex.
- [Jia et al. — ALIGN (arXiv:2102.05918)](https://arxiv.org/abs/2102.05918) — mở rộng từ cặp web nhiễu.
- [Cherti et al. — Reproducible scaling laws for contrastive language-image learning (arXiv:2212.07143)](https://arxiv.org/abs/2212.07143) — quy luật mở rộng OpenCLIP.

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/vision-transformer-patch-tokens) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/blip2-qformer-bridge)
