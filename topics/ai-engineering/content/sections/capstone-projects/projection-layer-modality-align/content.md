---
schema: 1
id: projection-layer-modality-align
legacyId: phase-19-capstone-projects/60-projection-layer-modality-align
title: Lớp chiếu (projection) cho căn chỉnh phương thức
order: 58
numLabel: "60"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 bài 30-37 (nền tảng Track B)
summary: Một bộ mã hóa thị giác tạo ra token hình ảnh. Một bộ giải mã văn bản
  tiêu thụ token văn bản. Hai bên sống ở hai không gian vector khác nhau. Một
  MLP hai lớp nhỏ chiếu token hình ảnh vào không gian embedding văn bản, và một
  hàm mất mát căn chỉnh cosine với caption đi kèm kéo hai không gian lại cho
  khớp nhau. Phép chiếu đó là mảnh nhỏ nhất của một mô hình thị giác-ngôn ngữ
  (vision-language model), và cũng là mảnh quan trọng nhất cho khả năng chuyển
  giao.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/60-projection-layer-modality-align/docs/en.md
---

## Mục tiêu học tập

- Xây dựng một phép chiếu MLP hai lớp ánh xạ đặc trưng hình ảnh vào không gian embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* văn bản.
- Dựng một bảng embedding văn bản giả lập (không có tokenizer *(chú thích: công cụ chia văn bản thành token)* đã tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*, không có kho ngữ liệu thật).
- Tính hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* căn chỉnh cosine giữa token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* hình ảnh đã chiếu và embedding của caption đi kèm.
- Huấn luyện riêng lớp chiếu với bộ mã hóa thị giác đóng băng và bảng văn bản đóng băng.

## Vấn đề

Bạn có một bộ mã hóa thị giác (bài 58-59) tạo ra các token có chiều `vision_hidden = 768`. Bạn có một bộ giải mã văn bản muốn gắn lên trên với chiều embedding `text_hidden = 512` (một số khác cũng hợp lý tương đương). Bộ giải mã mong đợi các token mang hình dạng văn bản. Token hình ảnh không mang hình dạng văn bản: chúng sống trong một cơ sở mà bộ mã hóa đã học trong quá trình tiền huấn luyện chỉ bằng thị giác, không có liên hệ gì với các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* từ của bộ giải mã.

Phép chiếu MLP hai lớp (tuyến tính, GELU, tuyến tính) bắc cầu qua khoảng cách đó. Nó đủ nhỏ (khoảng `768 * 1024 + 1024 * 512 = 1.3M` tham số) để huấn luyện trong vài phút trên một GPU, và là mảnh duy nhất phải học trong giai đoạn căn chỉnh. Bộ mã hóa thị giác giữ đóng băng. Bảng embedding văn bản giữ đóng băng. Chỉ phép chiếu chuyển động. Đây là công thức LLaVA phát hành năm 2023, mà BLIP-2 định dạng lại thành Q-Former, và mà mọi VLM trọng số mở kể từ đó đều áp dụng dưới một dạng nào đó.

## Khái niệm

```mermaid
flowchart LR
  Image[image fixture] --> Enc[frozen ViT encoder]
  Enc --> Tok[image tokens B x N x 768]
  Tok --> Pool[CLS pool]
  Pool --> Proj[2-layer MLP projection]
  Proj --> Img[image embedding B x 512]
  Caption[paired caption ids] --> Tab[frozen text table]
  Tab --> Txt[text embedding B x 512]
  Img --> Loss[cosine alignment loss]
  Txt --> Loss
```

### Gom trước khi chiếu

Bộ mã hóa thị giác phát ra 197 token. Phía văn bản có một embedding duy nhất ở cấp caption. Để căn chỉnh chúng, bạn cần một vector cấp hình ảnh cho mỗi mẫu. Gom CLS là cách đơn giản nhất: lấy token đầu tiên từ bộ mã hóa rồi chiếu nó. Gom trung bình trên cả 197 token là một lựa chọn khác và là cách SigLIP dùng. Cả hai đều gom 197 vector xuống còn một.

### Vì sao hai lớp chứ không phải một

Một phép chiếu tuyến tính đơn lẻ có thể xoay và đổi tỷ lệ nhưng không thể sửa cơ sở nếu hai không gian có lệch cong. GELU nằm giữa hai lớp tuyến tính cho phép chiếu một chỗ uốn phi tuyến, mà theo kinh nghiệm là đủ để căn chỉnh các đặc trưng kiểu CLIP với embedding của mô hình ngôn ngữ. Các phép chiếu sâu hơn (LLaVA-NeXT dùng GLU; Qwen-VL dùng một chồng lớp attention) chỉ là phần mở rộng; MLP hai lớp là đường cơ sở chuẩn mực và là thứ mà đầu chiếu Q-Former của BLIP-2 dùng bên dưới.

| Lớp | Hình dạng | Tham số |
|-------|-------|------------|
| fc1 | `(vision_hidden, projection_hidden)` | `768 * 1024 + 1024` |
| kích hoạt | GELU | 0 |
| fc2 | `(projection_hidden, text_hidden)` | `1024 * 512 + 512` |

Khoảng 1.3M tham số cho một đầu `768 -> 1024 -> 512`.

### Hàm mất mát căn chỉnh cosine

Căn chỉnh không có nghĩa là `image_emb == text_emb`. Căn chỉnh có nghĩa là `image_emb` chỉ cùng hướng với `text_emb` trong không gian chung. Hàm mất mát cosine là `1 - cos_sim(image, text)`, dao động từ 0 (căn chỉnh hoàn hảo) đến 2 (ngược hướng). Huấn luyện đẩy giá trị này về 0 cho từng cặp. Bài 62 tổng quát hóa thành theo lô đối lập (InfoNCE), nơi mỗi hình ảnh phải gần caption của chính nó hơn bất kỳ caption nào khác trong lô; bài này dùng phiên bản theo cặp để thấy rõ động học.

### Đóng băng bộ mã hóa là mẹo chính

Bộ mã hóa thị giác có 86M tham số. Bảng văn bản có thêm vài triệu nữa. Huấn luyện tất cả chúng từ một kho giả lập là chuyện không khả thi. Đóng băng cả hai nghĩa là 1.3M tham số của phép chiếu là thứ duy nhất thay đổi, và vài trăm bước trên các cặp tổng hợp là đủ để kéo mất mát xuống. Đây chính xác là hình dạng vận hành của mọi VLM dựa trên adapter: các phần nặng giữ đóng băng, cây cầu nhẹ thì học.

![Sơ đồ minh họa](assets/ch-projection-bridge.png)

## Xây dựng

`code/main.py` cài đặt:

- `MLPProjector(in_dim, hidden_dim, out_dim)`, MLP tuyến tính hai lớp với hàm kích hoạt GELU.
- `MockTextEmbedding(vocab_size, dim)`, một bảng embedding đóng băng với khởi tạo xác định từ seed.
- `make_pair(seed, vocab_size)`, tổng hợp một mẫu (hình ảnh, caption) theo cặp. Caption là các chuỗi id ngắn; embedding caption là trung bình gom trên các embedding token.
- `cosine_alignment_loss(image_emb, text_emb)`, mục tiêu `1 - cos_sim` theo cặp.
- Vòng lặp huấn luyện chạy phép chiếu 200 bước trên 32 cặp tổng hợp (lặp vòng), với bộ mã hóa thị giác và bảng văn bản đóng băng, và in mất mát mỗi 25 bước.

Chạy nó:

```bash
python3 code/main.py
```

Kết quả: báo cáo huấn luyện cho thấy mất mát giảm từ khoảng 1.07 ban đầu xuống còn khoảng 0.80 trong vòng 200 bước, chứng tỏ riêng phép chiếu có thể kéo token hình ảnh về phía không gian văn bản. Độ tương đồng cosine cuối cùng của từng cặp cũng được in ra.

## Áp dụng

Cùng mô hình đó xuất hiện trong mọi VLM trọng số mở:

- **LLaVA 1.5.** Phép chiếu MLP GELU hai lớp từ hidden của CLIP-ViT-L sang chiều embedding của LLaMA. Bộ mã hóa thị giác đóng băng, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* đóng băng, chỉ huấn luyện phép chiếu (rồi mở khóa LLM ở giai đoạn hai).
- **BLIP-2.** Q-Former đưa 32 token truy vấn đã học qua cross-attention đối với token hình ảnh, rồi chiếu sang chiều embedding của LLM. Đầu chiếu ở cuối Q-Former là tương tự của MLP trong bài này.
- **MiniGPT-4.** Phép chiếu tuyến tính đơn từ đầu ra Q-Former của BLIP-2 sang chiều embedding của Vicuna.
- **Qwen-VL.** Adapter cross-attention với vài lớp, nhưng mảnh cuối cùng lại là một phép chiếu sang chiều embedding của LM.

Hình dạng thay đổi nhưng vai trò y hệt: gom token hình ảnh, chiếu vào chiều embedding văn bản, huấn luyện riêng.

## Kiểm thử

`code/test_main.py` bao gồm:

- hình dạng đầu ra của bộ chiếu khớp với `out_dim` được cấu hình
- bảng embedding văn bản đóng băng có 0 tham số `requires_grad`
- mất mát cosine bằng 0 trên các vector giống nhau và bằng 2 trên các vector ngược hướng
- gradient của bộ chiếu chảy sau một lượt lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*
- vòng lặp huấn luyện giảm mất mát giữa bước 0 và bước 200

Chạy chúng:

```bash
python3 -m unittest code/test_main.py
```

## Bài tập

1. Thay gom CLS bằng gom trung bình trên 196 token patch và so sánh mất mát cuối cùng sau 200 bước. Gom trung bình thường huấn luyện nhanh hơn trên dữ liệu tổng hợp; CLS hiệu quả theo mẫu hơn trên ảnh tự nhiên.

2. Thêm một nhiệt độ vô hướng đã học vào mất mát cosine (`cos / tau`) và quan sát điều gì xảy ra khi `tau` quá nhỏ (nhiễu gradient) hoặc quá lớn (mất mát bình nguyên ở mức cao).

3. Thay MLP hai lớp bằng một lớp tuyến tính đơn và định lượng khoảng cách mất mát. Phi tuyến có ý nghĩa hơn trên đặc trưng ảnh tự nhiên và ít hơn trên dữ liệu tổng hợp.

4. Thêm một phạt L2 nhỏ trên trọng số bộ chiếu và xem nó tương tác thế nào với căn chỉnh cosine (cosine bất biến theo tỷ lệ, nên hình phạt chủ yếu thu nhỏ các hướng không dùng).

5. Lưu trọng số bộ chiếu, rồi tải lại cùng bộ mã hóa thị giác đóng băng và chạy suy luận không có lan truyền ngược. Kiểm chứng rằng bộ chiếu là tạo tác mới duy nhất bạn phát hành; bộ mã hóa vẫn chạy lượt forward tại thời điểm triển khai.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------------|
| Căn chỉnh phương thức | Hành động làm cho embedding hình ảnh và văn bản có thể so sánh trong một không gian chung |
| Đầu chiếu | Mô-đun nhỏ ánh xạ không gian này sang không gian khác, thường là MLP 2 lớp |
| Độ tương đồng cosine | Tích vô hướng chia cho tích các chuẩn L2 |
| Bộ mã hóa đóng băng | Mô hình thị giác (hoặc văn bản) có mọi tham số với `requires_grad=False` |
| Kho giả lập | Các cặp tổng hợp để huấn luyện không phụ thuộc vào việc tải tập dữ liệu |

## Đọc thêm

- Bài báo LLaVA cho huấn luyện hai giai đoạn (chiếu, rồi mở khóa LM).
- Bài báo BLIP-2 cho Q-Former như một lựa chọn thay thế cho phép chiếu có thể học.
- Báo cáo kỹ thuật Qwen-VL cho adapter cross-attention như các đầu chiếu sâu hơn.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/vit-transformer) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/cross-attention-fusion)
