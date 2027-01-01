---
schema: 1
id: any-resolution-patch-n-pack
legacyId: phase-12-multimodal-ai/06-any-resolution-patch-n-pack
title: "Thị giác ở nhiều độ phân giải: Patch-n’-Pack và NaFlex"
order: 6
numLabel: "06"
durationMin: 120
type: Thực hành xây dựng
language: Python thuần, bộ ghép patch và mask chéo khối
prereq: Bài 01, Bài 05
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/06-any-resolution-patch-n-pack/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/any-resolution-patch-n-pack/code/main.py)

> Hóa đơn có thể cao gấp ba chiều rộng, biểu đồ 16:9, ảnh y khoa 4.096 × 4.096, ảnh màn hình điện thoại 9:19,5. Ép về ảnh vuông dễ mất chữ và chi tiết. NaViT đóng gói các lưới khác nhau bằng mask theo khối. AnyRes chia tile, M-RoPE mã hóa vị trí theo nhiều trục và NaFlex cho một encoder phục vụ nhiều ngân sách ảnh.


## Mục tiêu học tập

- Ghép patch của batch *(chú thích: nhóm mẫu xử lý cùng lúc)* độ phân giải khác nhau và dựng mask attention chéo khối.
- Chọn AnyRes, NaFlex hoặc quy trình M-RoPE theo tác vụ.
- Tính ngân sách OCR, biểu đồ và ảnh tự nhiên.
- Nhận ra ba lỗi khi ép vuông: chữ méo, nội dung bị cắt hoặc token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đệm bị lãng phí.

## Bài toán

Ảnh 224 × 224 ở patch 16 cho 196 token lặp lại nên dễ làm batch. Dữ liệu thực có trang 8,5 × 11 inch, biểu đồ ngang, hóa đơn dài, ảnh y khoa 2.048 × 2.048+ và screenshot 1.170 × 2.532. Ba cách chuẩn hóa cũ đều đánh đổi:

1. **Co méo thành vuông.** Dáng chữ và mặt thay đổi. Co nhỏ mất nhãn trục.
2. **Cắt theo tỷ lệ.** Bỏ phần ảnh. Chọn vùng cắt cũng là bài toán thị giác.
3. **Đệm cạnh ngắn.** Giữ hình dạng nhưng có thể dành hơn nửa token cho nền của ảnh dọc.

Có thể giữ tỷ lệ gốc và ghép các chuỗi có độ dài khác nhau.

## Khái niệm

### NaViT và Patch-n’-Pack

NaViT (Dehghani và cộng sự, 2023) làm theo năm bước.

1. Tính lưới patch trên từng ảnh theo $P$.
2. Làm phẳng thành chuỗi riêng.
3. Nối chuỗi vào một đoạn chung.
4. Dùng mask chéo khối để patch ảnh A chỉ đọc patch ảnh A.
5. Gắn tọa độ 2D của mỗi patch, ví dụ vị trí phân số hoặc RoPE tùy kiến trúc.

Với P=14, 336 × 336 có 576 token, 224 × 224 có 256, 448 × 336 có 768. Nối được 1.600 token với mask 1.600 × 1.600 và không cần padding từng ảnh về cùng kích thước. Kernel hỗ trợ chuỗi biến độ dài mới có thể tránh cả việc tính các khối ngoài đường chéo. NaViT còn thử bỏ ngẫu nhiên một tỷ lệ patch trong huấn luyện, ví dụ 50%, để giảm compute và tạo regularization. SigLIP 2 tiếp nối hướng đóng gói linh hoạt.

```mermaid
flowchart TD
    N0["Lưới A: 576 patch"]
    N1["Lưới B: 256 patch"]
    N2["Lưới C: 768 patch"]
    N3["Chuỗi ghép: 1.600 token"]
    N4["Biên: 0, 576, 832, 1.600"]
    N5["Attention trong từng ảnh"]
    N0 --> N3
    N1 --> N3
    N2 --> N3
    N3 --> N4
    N4 --> N5
```

### AnyRes của LLaVA-NeXT

Với encoder cố định 336 px, chọn lưới hợp tỷ lệ ảnh trong tập 1 × 1, 1 × 2, 2 × 1, 1 × 3, 3 × 1, 2 × 2 và các cấu hình hỗ trợ khác. Cắt thành tile, tạo thêm thumbnail 336 px chứa toàn ảnh, encode riêng rồi ghép. Ảnh 672 × 672 dùng 4 tile và một thumbnail, $5\times576=2.880 $ token trước khi gộp hoặc bỏ padding. Ảnh 1.344 × 1.344 nếu dùng lưới 4 × 4 có $ 9.216+576=9.792$ token thô, vượt cửa sổ 8K ngay cả trước chữ. AnyRes có lợi khi encoder bó buộc một độ phân giải.

### M-RoPE của Qwen2-VL

Vị trí multimodal gồm thời gian, hàng, cột. Query/key quay theo các trục, nên không cần bảng tuyệt đối cố định theo lưới. Ở ảnh tĩnh thời gian không đổi, patch có hàng và cột riêng. Qwen2.5-VL và Qwen3-VL tiếp nối kiến trúc vị trí nhiều trục. InternVL3 dùng V2PE để phân bố vị trí linh hoạt theo modality.

Trước khi gộp patch, số token theo diện tích $O(HW/P^2)$. M-RoPE cung cấp tọa độ, còn quy tắc resize/patch và gộp mới quyết định số token đến LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Batch ảnh khác kích thước vẫn cần cơ chế packing hoặc padding riêng.

### NaFlex của SigLIP 2

Một checkpoint xử lý nhiều tỷ lệ và mức token như 256, 729 hoặc 1.024, tùy tiền xử lý. Bài mô tả vị trí hai chiều có thể thay đổi theo lưới và huấn luyện trên nhiều độ phân giải kiểu NaViT. Có thể dùng khoảng 256 token cho truy xuất/phân loại, và 1.024 cho OCR/biểu đồ mà không tinh chỉnh lại encoder.

### Mask đóng gói

Với độ dài từng ảnh `n_i` và tổng `N_total`, phần tử mask `M[i,j]` bật khi chỉ số query và key thuộc cùng ảnh. Dùng tổng tích lũy.

```
offsets = [0, n_0, n_0+n_1, ..., N_total]
M[i, j] = 1 iff there exists b where offsets[b] <= i < offsets[b+1] and offsets[b] <= j < offsets[b+1]
```

PyTorch có `torch.block_diag`. FlashAttention biến độ dài dùng `cu_seqlens` để hiểu các biên mà không cần materialize mask dày. Bài đưa mốc tăng tốc khoảng 10 lần tùy batch và kernel.

### Ngân sách token theo tác vụ

| Tác vụ | Mốc | Cách áp dụng |
|---|---|---|
| OCR/tài liệu | 1.024–4.096 | NaFlex ngân sách cao hoặc AnyRes nhiều tile |
| Biểu đồ/UI | 729–1.024 | Lưới khoảng 384–448 px, có trần pixel |
| Ảnh tự nhiên | 256–576 | Đủ ngữ nghĩa ở nhiều tác vụ |
| Video | 64–128 mỗi khung sau pooling, 2–8 FPS | Điều chỉnh theo thời gian và cửa sổ |

Đặt số pixel tối đa theo tác vụ, giữ tỷ lệ đến trần rồi pack để giảm đệm. `min_pixels` và `max_pixels` của pipeline Qwen2.5-VL là hai nút giới hạn.

![Mask đóng gói chỉ mở ba khối đường chéo](assets/06-mm-patch-n-pack.png)

*Mask đóng gói chỉ mở ba khối đường chéo*

## Đưa vào sử dụng

`code/main.py` nhận danh sách $(H,W)$, đếm patch 14, nối thành chuỗi độ dài tổng, dựng mask dày để quan sát, rồi so với ép ảnh vuông và AnyRes. Bảng minh họa gồm hóa đơn, chart, screenshot và ảnh thường.

## Đóng gói sản phẩm

`outputs/skill-resolution-budget-planner.md` nhận hỗn hợp ảnh và trần tổng token, chọn NaFlex, AnyRes, M-RoPE hoặc ảnh vuông, rồi trả cấu hình từng loại yêu cầu và mức token để kiểm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/any-resolution-patch-n-pack/outputs/skill-resolution-budget-planner.md)

## Bài tập

1. Hóa đơn 600 × 1.500, patch 14. Tính số token ở kích thước gốc với quy ước theo mép và khi ép về 336 × 336. So độ chính xác OCR.
2. Với độ dài 256, 576, 729 và 1.024, xác nhận mask 2.585 × 2.585 có đúng `256^2 + 576^2 + 729^2 + 1024^2` phần tử bật.
3. Ảnh 1.792 × 896, P=14. So ép về 336, AnyRes 2 × 1 + thumbnail và xử lý gốc với M-RoPE. Cách nào tốn ít nhất, giữ chi tiết nhất?
4. Bỏ ngẫu nhiên 50% token trong chuỗi ghép, cập nhật biên các khối và đo độ thưa mới.
5. Đọc Qwen2-VL mục 3.2 (arXiv:2409.12191). Tóm tắt hai câu vai trò của `min_pixels` và `max_pixels`, và vì sao cần cả hai.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Patch-n’-Pack | Ghép kiểu NaViT | Nối các chuỗi patch dài ngắn vào một dãy |
| Mask chéo khối | Mặt nạ khi pack | Giới hạn attention trong từng ảnh |
| AnyRes | Tiling LLaVA-NeXT | Encode tile cố định cùng thumbnail |
| NaFlex | SigLIP 2 linh hoạt | Một checkpoint với nhiều ngân sách patch |
| M-RoPE | RoPE đa phương thức | Tọa độ thời gian, hàng, cột |
| `cu_seqlens` | Biên chuỗi FlashAttention | Độ dài tích lũy thay cho mask dày |
| `min_pixels / max_pixels` | Giới hạn độ phân giải | Điều khiển tiền xử lý và ngân sách |
| Ngân sách token ảnh | Số vị trí token thị giác | Chiếm cửa sổ và tác động chi phí attention |

## Đọc thêm

- [Dehghani et al. — Patch n' Pack: NaViT (arXiv:2307.06304)](https://arxiv.org/abs/2307.06304)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)
- [Laurençon et al. — What matters when building vision-language models? (Idefics2, arXiv:2405.02246)](https://arxiv.org/abs/2405.02246)
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786)
- [Qwen Team — Qwen2.5-VL Technical Report (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/llava-visual-instruction-tuning) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/open-weight-vlm-recipes)
