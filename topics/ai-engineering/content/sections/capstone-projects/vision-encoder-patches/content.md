---
schema: 1
id: vision-encoder-patches
legacyId: phase-19-capstone-projects/58-vision-encoder-patches
title: Các mảnh của bộ mã hóa thị giác
order: 56
numLabel: "58"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 30-37 (nền tảng Track B)
summary: Một mô hình thị giác đọc pixel cần một bộ tách token (tokenizer) cho
  pixel. Embedding mảnh (patch embedding) chính là bộ tách token đó. Cắt ảnh
  thành lưới các ô vuông, trải phẳng từng ô, chiếu nó qua một lớp tuyến tính,
  rồi cộng một tín hiệu vị trí 2D để transformer biết mỗi ô nằm ở đâu trong ảnh
  gốc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/58-vision-encoder-patches/docs/en.md
---

## Mục tiêu học tập

- Tách một ảnh thành chuỗi embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* mảnh có độ dài cố định.
- Triển khai phép chiếu mảnh dựa trên `Conv2d` khớp với toán học của trải phẳng rồi tuyến tính (unfold-then-linear).
- Dựng embedding vị trí hình sin 2D mang tính xác định để thứ tự token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* mã hóa vị trí không gian.
- Kiểm chứng số lượng mảnh, hình dạng embedding, và sự tương đương `Conv2d`/unfold trên một fixture tổng hợp.

## Vấn đề

Một transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* ăn một chuỗi vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. Một ảnh là lưới 3 kênh. Đọc từng pixel như một token làm độ dài chuỗi bùng nổ: một ảnh RGB 224x224 là 150.528 token, điều mà một transformer 12 lớp không gánh nổi trong phần chú ý. Đọc ảnh như một vector phẳng khổng lồ bỏ đi tính cục bộ, thứ mà lớp chú ý không thể khôi phục lại. Nhiệm vụ của phần tiền xử lý đầu vào của bộ mã hóa là nén lưới pixel thành vài trăm token, mỗi token tóm tắt một vùng vuông.

Embedding mảnh giải bài toán này bằng một phép chiếu tuyến tính. Một ảnh 224x224 cắt thành các mảnh 16x16 cho lưới 14x14 gồm 196 mảnh. Mỗi mảnh được trải phẳng từ `(3, 16, 16) = 768` giá trị pixel thành một vector, rồi một lớp tuyến tính ánh xạ nó tới chiều ẩn của mô hình. Transformer thấy 196 token có chiều `hidden` (thường là 768) cộng thêm một token CLS. Đó là một chuỗi mà phần còn lại của mạng có thể xử lý.

## Khái niệm

```mermaid
flowchart LR
  Image[224x224x3 image] --> Cut[cut into 16x16 patches]
  Cut --> Grid[14x14 grid of patches]
  Grid --> Flatten[flatten each patch]
  Flatten --> Proj[linear projection]
  Proj --> Tokens[196 tokens of dim hidden]
  Tokens --> Pos[add 2D sinusoidal position]
  Pos --> Out[final token sequence]
```

### Vì sao dùng mảnh, không dùng pixel

Cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* là bậc hai theo độ dài chuỗi. Một chuỗi 196 token tốn `196 * 196 = 38,416` điểm chú ý mỗi head mỗi lớp; một chuỗi 150.528 token tốn `150,528 * 150,528 = 22.6 billion`. Các mảnh mua được mức giảm tính toán chú ý gấp 590.000 lần, và một vùng 16x16 đơn lẻ mang đủ tín hiệu cho các tác vụ thị giác mức cao. Cái giá là mất chi tiết không gian mịn bên trong một mảnh, đó là lý do các ngăn xếp đa phương thức phía sau thường chạy thêm một nhánh độ phân giải cao khi việc định vị mịn quan trọng.

### Vì sao một phép chiếu tuyến tính là đủ

Mỗi mảnh được xem như một vector độc lập. Phép chiếu học một cơ sở: các bộ dò cạnh, bộ lọc màu, kết cấu đơn giản. Một lớp tuyến tính duy nhất thì nhỏ (`768 * 768 = 589,824` tham số cho ViT-Base) và huấn luyện nhanh. Vẫn tồn tại các stem tích chập sâu hơn (ViT "lai"), nhưng phép chiếu tuyến tính phẳng là chuẩn mực, và hầu hết bộ mã hóa trọng mở hiện đại đều phát hành với đúng hình dạng này.

### Mẹo `Conv2d`

Một `Conv2d(in_channels=3, out_channels=hidden, kernel_size=patch_size, stride=patch_size)` không có padding cho kết quả số học giống hệt trải phẳng rồi tuyến tính, bởi mỗi vị trí đầu ra tích vô hướng pixel của mảnh với một bộ lọc. Tích chập chính là phép chiếu mảnh, và hầu hết mã nguồn production phát hành nó theo cách này vì nhanh hơn trên GPU và bớt được một lần reshape.

### Embedding vị trí

Các token không mang thứ tự nào từ phép chiếu. Embedding hình sin 2D cấp cho mỗi token một tín hiệu cố định mã hóa vị trí `(row, col)` của nó. Một nửa chiều embedding mã hóa vị trí hàng bằng sin/cos ở nhiều tần số; nửa kia mã hóa vị trí cột. Cách mã hóa này mang tính xác định nên bạn có thể thay đổi độ phân giải mà không cần huấn luyện lại, và nó nội suy mượt sang các lưới mà mô hình chưa từng thấy khi huấn luyện.

| Thành phần | Hình dạng | Tham số |
|-----------|-------|------------|
| Phép chiếu mảnh (`Conv2d`) | `(hidden, 3, patch, patch)` | `3 * P * P * hidden + hidden` |
| Embedding vị trí (cố định) | `(num_patches, hidden)` | 0 (tính toán, không học) |
| Token CLS (học được) | `(1, hidden)` | `hidden` |

Với ViT-Base/16 ở độ phân giải 224: 590.592 tham số trong phép chiếu, 768 trong token CLS, và không có tham số nào cho vị trí hình sin. Bài tiếp theo (59) xếp một transformer 12 lớp lên trên phần tiền xử lý này.

### Tương đương như một phép kiểm tra hợp lý

Bước mảnh có hai cách viết: một phép chiếu `Conv2d` và một cách trải phẳng rồi tuyến tính tường minh. Chúng phải cho cùng đầu ra với cùng trọng số. Nếu không, toán học của unfold sai, và phần còn lại của bộ mã hóa được xây trên cát. Các test trong bài này kiểm tra sự tương đương đó.

![Sơ đồ minh họa](assets/ch-patch-tokenizer.png)

## Xây dựng

`code/main.py` triển khai:

- `PatchEmbed`, một `nn.Module` bọc `Conv2d` cho phép chiếu mảnh.
- `sinusoidal_2d(grid_h, grid_w, dim)`, một hàm không trạng thái dựng bảng vị trí 2D.
- `VisionFrontEnd`, thành phần ghép embedding mảnh, chèn CLS vào đầu, và cộng vị trí thành một lượt lan truyền xuôi.
- Một helper `synthesize_image(seed)` dựng fixture 224x224x3 mang tính xác định từ `numpy.random`.
- Một demo chạy một ảnh fixture qua phần tiền xử lý và in hình dạng đầu ra, chuẩn của token CLS, và một hàng của embedding vị trí.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: fixture 224x224 được tách token thành một chuỗi có hình dạng `(1, 197, 768)`. Token đầu tiên là CLS; 196 token tiếp theo là token mảnh. Các chuẩn của embedding vị trí đồng đều trong một hàng, đó là dấu ấn của hình sin.

## Sử dụng

Cùng phần tiền xử lý mảnh này xuất hiện ở mọi mô hình ngôn ngữ-thị giác hiện đại: CLIP ViT-L/14, SigLIP, DINOv2, họ Qwen-VL, và ngăn xếp InternVL đều bắt đầu từ một phép chiếu mảnh `Conv2d` cộng một tín hiệu vị trí. Khác biệt giữa các họ nằm ở phía sau (gộp CLS hay không CLS, token đăng ký, kích thước mảnh thay đổi 14 so với 16, độ phân giải động nhờ vị trí nội suy). Phần tiền xử lý trong bài này là nền tảng mà mỗi mô hình đó đứng trên.

## Test

`code/test_main.py` kiểm tra:

- số mảnh khớp `(image_size / patch_size) ** 2`
- hình dạng đầu ra khớp `(batch, num_patches + 1, hidden)`
- phép chiếu `Conv2d` bằng với trải phẳng rồi tuyến tính thủ công trên một fixture nhỏ
- bảng vị trí hình sin mang tính xác định qua các lần gọi
- token CLS quảng bá qua chiều batch *(chú thích: nhóm mẫu xử lý cùng lúc)* mà không rò rỉ

Chạy chúng:

```bash
python3 -m unittest code/test_main.py
```

## Bài tập

1. Thay vị trí hình sin bằng một `nn.Parameter` học được và so sánh loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* ở epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* đầu trên một tác vụ phân loại tổng hợp nhỏ. Vị trí học được thắng ở độ phân giải cố định; hình sin thắng khi bạn đổi độ phân giải sau huấn luyện.

2. Thay `Conv2d` bằng `nn.Unfold` tường minh cộng `nn.Linear` và khẳng định các đầu ra khớp trong sai số float. Cùng toán học, hai cách viết.

3. Thêm hỗ trợ kích thước mảnh không vuông (ví dụ 32x16 cho đầu vào khung rộng) và kiểm chứng bảng vị trí xử lý được lưới không vuông.

4. Đo hiệu năng (profile) bước mảnh ở kích thước batch 1, 8, 64. Phép chiếu mảnh hiếm khi là nút cổ chai; các lớp chú ý phía sau chiếm ưu thế.

5. Huấn luyện phần tiền xử lý như một bộ trích xuất đặc trưng đóng băng trên tập dữ liệu hình dạng tổng hợp 4 lớp (tròn, vuông, tam giác, sao). Đầu ra token CLS nên tách tuyến tính được.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------------|
| Mảnh (patch) | Một vùng con vuông của ảnh, thường 14x14 hoặc 16x16 |
| Embedding mảnh | Phép chiếu tuyến tính của một mảnh đã trải phẳng tới chiều ẩn |
| Độ dài chuỗi | Số token sau khi tách token mảnh, thường cộng CLS |
| Vị trí hình sin | Tín hiệu sin/cos cố định mã hóa tọa độ lưới 2D |
| Token CLS | Vector học được chèn vào đầu chuỗi làm đầu gộp (pooling) |

## Đọc thêm

- An Image is Worth 16x16 Words (ViT, 2021) cho cách đóng khung embedding mảnh ban đầu.
- Attention Is All You Need (2017) cho công thức vị trí hình sin được chuyển sang 2D ở đây.
- Bài báo DINOv2 cho các token đăng ký, một phần mở rộng bạn có thể thêm làm bài tập 6.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-research-demo) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/vit-transformer)
