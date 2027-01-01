---
schema: 1
id: qwen-vl-family-dynamic-fps
legacyId: phase-12-multimodal-ai/09-qwen-vl-family-dynamic-fps
title: Họ Qwen-VL và lấy mẫu video với FPS động
order: 9
numLabel: "09"
durationMin: 120
type: Tìm hiểu
language: Python thuần, mô phỏng M-RoPE và lấy mẫu FPS
prereq: Bài 06
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/09-qwen-vl-family-dynamic-fps/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/qwen-vl-family-dynamic-fps/code/main.py)

> Từ Qwen-VL (2023) tới Qwen3-VL (2025), các bước chính gồm grounding tọa độ, độ phân giải động, M-RoPE theo thời gian thực, window attention và đầu ra có cấu trúc cho agent. Bài theo thứ tự các đời để giải thích hình học lưới ảnh, trục thời gian và điều khiển ngân sách.


## Mục tiêu học tập

- Tính phép quay ba trục thời gian, hàng và cột của M-RoPE.
- Chọn FPS theo ngân sách và độ dài sự kiện cần phát hiện.
- Nêu bốn thế hệ Qwen-VL và nâng cấp chính.
- Đọc phản hồi JSON kiểu Qwen2.5-VL thành lời gọi có tọa độ.

## Bài toán

Hóa đơn tiếng Trung và bảng tính dày cần nhiều chi tiết hơn ảnh 336 × 336 trong ví dụ LLaVA-1.5. Video nhiều phút cần vị trí thời gian thay vì chỉ ghép vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* khung. Agent cần tên thao tác và tọa độ có cấu trúc thay cho một câu mô tả. Mỗi đời Qwen-VL mở rộng một trong các hướng đó. Các phép so trong bài là mốc của nguồn, phụ thuộc checkpoint và thiết lập benchmark.

## Khái niệm

### Qwen-VL (8/2023)

Encoder OpenCLIP ViT-bigG/14 cỡ 2,5B, cầu nối attention với 256 query trong cấu hình nguồn, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* Qwen-7B. Ảnh 448 × 448 tăng chi tiết. Huấn luyện cả tiếng Trung và Anh, dùng hộp như `<box>(112, 204), (280, 344)</box>` để model chỉ vùng ảnh. Bài ghi nhận chất lượng cạnh tranh ở tiếng Anh và mạnh ở dữ liệu Trung. Grounding tọa độ là đổi mới trọng tâm.

### Qwen2-VL (9/2024): độ phân giải động và M-RoPE

- ViT động với patch 14 và gộp không gian 2 × 2. Đầu vào đã xử lý chia hết cho 28. Với 1.120 × 672, lưới đã gộp 40 × 24 cho 960 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, dùng được mà không tiling hoặc thumbnail khi đúng hình học.
- M-RoPE gán vị trí $(t,h,w)$ rồi quay query/key theo từng trục. Ảnh tĩnh dùng thời gian chung, video dùng chỉ số khung trong mô tả của đời này.
- MLP hai tầng thay cầu nối query sau khi gộp patch.
- Có thể đưa số khung thay đổi, mốc mẫu mặc định khoảng 1–2 FPS trong bài.

Đối chiếu nguồn nêu Qwen2-VL-7B cạnh tranh trên một số bài và DocVQA 94,5 so với 88,4 ở cấu hình GPT-4o được dẫn.

### Qwen2.5-VL (2/2025): FPS động và thời gian tuyệt đối

- Gán ID thời gian gần theo timestamp thật, thay vì đếm khung. Mô hình nhận biết khung cách nhau bao nhiêu giây mà không cần thêm token chữ mô tả mốc.
- Chọn khoảng 1 FPS cho nội dung chậm, 4+ FPS cho chuyển động nhanh. Người dùng hoặc quy trình học chọn, M-RoPE dùng mốc tương ứng.
- ViT có attention cửa sổ để tăng thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)*, với lớp toàn cục ở một số tầng.
- Học phản hồi tool có tên và tọa độ. Đối chiếu đơn vị và schema theo API.
- Co giãn vị trí theo đầu vào để xử lý video dài.

Bài dùng mốc 72B đứng cao ở video/tài liệu, và ScreenSpot 84% so với 38% ở cấu hình GPT-4o được nêu.

### Qwen3-VL (2025)

Tiếp tục vị trí đa trục và encoder độ phân giải động, mở rộng họ Qwen3, dữ liệu, OCR, grounding và biến thể suy luận. Bài mô tả bước củng cố công thức thay vì quay lại cầu nối nén kiểu cũ. Tên và số tham số tùy biến thể checkpoint.

```mermaid
flowchart TD
    N0["Qwen-VL: hộp 2D"]
    N1["Qwen2-VL: lưới động"]
    N2["Qwen2.5-VL"]
    N3["Qwen3-VL"]
    N4["M-RoPE và MLP"]
    N5["FPS động và đầu ra JSON"]
    N6["Dữ liệu và suy luận"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N2 --> N5
    N3 --> N6
```

### Toán học M-RoPE

RoPE quay từng cặp tọa độ của query `q` theo vị trí `m`, với tần số phụ thuộc chỉ số cặp.

$$
\begin{aligned}
q_{\text{rot}}[2i] &= q[2i] \cos(m \theta_i) - q[2i+1] \sin(m \theta_i) \\
q_{\text{rot}}[2i+1] &= q[2i] \sin(m \theta_i) + q[2i+1] \cos(m \theta_i) \\
\theta_i &= 10000^{-2i/d}
\end{aligned}
$$

Với d=96, ví dụ chia ba đoạn 32 chiều. Patch $(5,10,20)$ áp $ R_t(5)$, $ R_h(10)$ và $ R_w(20)$ lên các đoạn tương ứng. Bản mô phỏng dùng `(text_index, 0, 0)` cho chữ, thời gian thật và hàng/cột cho video, thời gian chung cho ảnh. Trong checkpoint, kiểm quy ước ID và cách phân đoạn chính thức, thay vì giả định cả ba chia bằng nhau.

### Chọn FPS động

1. Với thời lượng $T $, ngân sách $ B $ và $ V$ token/khung, tính `fps_max = B / (T * tokens_per_frame)`.
2. Chọn tốc độ khả thi từ 1, 2, 4 và 8 FPS, hoặc giảm thêm nếu không có mức nào vừa.
3. Với chuyển động lớn, ưu tiên tốc độ cao hơn trong trần. Với nội dung chậm, giảm.
4. Lấy khung ở các mốc đã chọn và ghi timestamp từng khung vào ID thời gian.

Ví dụ 60 giây × 4 FPS × 81 token = 19.440 token, còn chỗ chữ trong cửa sổ 32K.

### Đầu ra có cấu trúc cho agent

```
{
  "tool": "mouse_click",
  "coords": [1024, 512],
  "button": "left",
  "modifier": null
}
```

JSON giúp parse xác định khi đầu ra hợp lệ. Runner vẫn kiểm schema, kích thước ảnh, phạm vi tọa độ và quyền thao tác trước khi thực thi. Bản gốc nêu Qwen2-VL khoảng 55% và Qwen2.5-VL khoảng 84% trên ScreenSpot, gắn với dữ liệu grounding và chỉ dẫn thao tác.

![M-RoPE giữ ba trục vị trí riêng](assets/09-mm-mrope-axes.png)

*M-RoPE giữ ba trục vị trí riêng*

## Đưa vào sử dụng

`code/main.py` tính vị trí cho chuỗi chữ/ảnh/video, chọn FPS và timestamp với thời lượng, trần token và mức chuyển động, rồi parse ví dụ click theo tọa độ. Thử clip năm phút với FPS cố định và động.

## Đóng gói sản phẩm

`outputs/skill-qwen-vl-pipeline-designer.md` nhận tác vụ theo dõi, nhận diện hành động, trợ năng hoặc agent. Trả ngân sách khung, FPS, cấu hình attention và đầu ra, kèm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* ước lượng.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/qwen-vl-family-dynamic-fps/outputs/skill-qwen-vl-pipeline-designer.md)

## Bài tập

1. Với patch $(3,5,7)$, hidden 48, mỗi đoạn 16 và cơ số 10.000, tính góc ba cặp đầu từng trục.
2. Video 10 phút, 1 FPS, khung 384 và pool 3×. Tính khung và token theo lưới sau pool. Có vừa trần minh họa 32K không?
3. Chọn FPS cho 30 giây tennis, 30 giây hướng dẫn nấu và 30 giây ghi thao tác UI, giải thích trade-off.
4. Vì sao Qwen2.5-VL có thể dùng projector MLP? So quy mô dữ liệu và năng lực encoder với hệ thống 2023.
5. Parse ba phản hồi tool JSON thành dict. Ghi lỗi dữ liệu sai cú pháp và cách khôi phục theo cookbook Qwen.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| M-RoPE | RoPE đa phương thức | Phép quay theo thời gian, hàng và cột |
| FPS động | Lấy mẫu linh hoạt | Số khung/giây theo chuyển động, thời lượng và trần token |
| Thời gian tuyệt đối | RoPE theo mốc giây | Biểu diễn khoảng thời gian mà không thêm token chữ |
| Window attention | Attention cục bộ | Chỉ đọc lân cận, có lớp toàn cục xen kẽ |
| Structured agent output | JSON có cấu trúc | Tên công cụ và tọa độ dễ kiểm tra |
| `min_pixels / max_pixels` | Giới hạn pixel | Kiểm soát kích thước ảnh và token |
| Grounding | Chỉ vùng ảnh | Nối đối tượng hoặc yêu cầu với toạ độ |

## Đọc thêm

- [Bai et al. — Qwen-VL (arXiv:2308.12966)](https://arxiv.org/abs/2308.12966)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)
- [Qwen Team — Qwen2.5-VL Technical Report (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)
- [Qwen Team — Qwen3-VL (arXiv:2511.21631)](https://arxiv.org/abs/2511.21631)
- [Zhu et al. — InternVL3 (arXiv:2504.10479)](https://arxiv.org/abs/2504.10479)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/llava-onevision-single-multi-video) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/internvl3-native-multimodal)
