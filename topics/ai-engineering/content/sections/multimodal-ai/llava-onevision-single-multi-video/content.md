---
schema: 1
id: llava-onevision-single-multi-video
legacyId: phase-12-multimodal-ai/08-llava-onevision-single-multi-video
title: "LLaVA-OneVision: ảnh đơn, nhiều ảnh và video trong một model"
order: 8
numLabel: "08"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, bộ lập ngân sách và lịch huấn luyện
prereq: Bài 05, Bài 06
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/08-llava-onevision-single-multi-video/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/llava-onevision-single-multi-video/code/main.py)

> Trước OneVision (Li và cộng sự, 8/2024), LLaVA-1.5 mạnh ở ảnh đơn, Mantis/VILA theo nhiều ảnh, Video-LLaVA và Video-LLaMA theo video. OneVision học chung bằng ngân sách token cân bằng và chương trình huấn luyện đi từ nhận thức một ảnh tới ghép nhiều ảnh và thời gian.


## Mục tiêu học tập

- Chia ngân sách thị giác cân bằng giữa ảnh đơn, nhiều ảnh và video.
- Xếp chương trình huấn luyện để chuyển kỹ năng mà giữ khả năng ảnh đơn.
- Giải thích lợi ích huấn luyện chung với cùng số tham số trong thử nghiệm.
- Mô tả suy luận đa camera, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* đánh dấu và thao tác ảnh iPhone.

## Bài toán

Ảnh đơn cần chi tiết OCR và có thể dùng khoảng 2.880 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* AnyRes. Với nhiều ảnh, 4–8 ảnh ở 576 token/ảnh tốn 2.300–4.600, đủ giữ quan hệ giữa ảnh. Video cần nhiều khung để thấy diễn biến, ví dụ 8–32 khung, 196 token/khung sau pooling, khoảng 1.600–6.200 token. Khi một model gánh cả ba, phải tăng giảm theo kịch bản để cửa sổ không tràn. Các VLM trước đó thường bổ sung một kịch bản lên model hiện có, như Video-LLaVA mở rộng video và LLaVA-NeXT hỗ trợ nhiều ảnh, với giới hạn của từng nhánh.

## Khái niệm

### Ngân sách OneVision

OneVision cân trần theo mẫu trong vùng khoảng 6.000–9.000 token. Phân bổ trong ví dụ:

| Đầu vào | Cách cấp token | Tối đa minh họa |
|---|---|---:|
| Ảnh đơn | AnyRes-Max-9, tối đa 9 tile + 1 góc nhìn toàn cảnh, 384 px cho khoảng 729 token mỗi góc | $10×729=7.290$ |
| Nhiều ảnh | Không tile/pool, 384 px, tối đa 12 ảnh × 729 | 8.748 |
| Video | Tối đa 32 khung, pooling 2 × 2 trên lưới, khoảng 196 token/khung | 6.272 |

Các kịch bản khác hình học nhưng cùng bậc chi phí context và gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Demo dùng trần thu nhỏ 4.096 để minh họa nguyên tắc thay vì ép mọi mẫu bằng đúng số token.

```mermaid
flowchart TD
    N0["SI: ảnh đơn AnyRes"]
    N1["Thêm nhiều ảnh"]
    N2["Thêm khung video"]
    N3["OV: huấn luyện hỗn hợp"]
    N4["TT: tinh chỉnh theo tác vụ"]
    N0 --> N3
    N1 --> N3
    N2 --> N3
    N3 --> N4
```

### Chương trình ba giai đoạn

1. **SI, SFT ảnh đơn.** Dùng ảnh đơn và chữ, đầu vào AnyRes độ phân giải cao, dữ liệu LLaVA-NeXT và OneVision. Học nhận thức, OCR và chi tiết.
2. **OV, SFT OneVision.** Tiếp tục từ SI, trộn ảnh đơn, nhiều ảnh và video lấy mẫu khung đều. Học xử lý các hình dạng khác nhau trong cùng ngân sách.
3. **TT, chuyển tác vụ.** Có thể tinh chỉnh tiếp theo tỷ lệ mục tiêu sản phẩm, ví dụ nghiêng ảnh đa góc hoặc video.

Ablation của bài nêu bắt đầu bằng video hay nhiều ảnh có thể làm điểm ảnh đơn thấp hơn dù giữ tập dữ liệu.

### Vì sao thứ tự giúp?

Ảnh đơn rèn cách LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* đọc đặc trưng không gian trước. Nhiều ảnh và video thêm bài toán phân biệt ảnh, liên kết đối tượng và thứ tự thời gian. Trộn sớm có thể làm ít mẫu ảnh đơn trong mỗi batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và model bám cấu trúc nhiều ảnh trước khi học chi tiết. SI xây năng lực nhận thức, OV thêm khả năng hợp thành mà giữ kỹ năng đã có.

### Kỹ năng chuyển giữa các kịch bản

1. **Đa camera.** Hợp góc nhìn cảnh lái xe dù khi học các dạng nhiều ảnh và video được đưa vào riêng.
2. **Set-of-mark.** Người dùng đánh số đối tượng rồi hỏi quan hệ giữa dấu 3 và 7. Kết hợp grounding không gian và tham chiếu nhiều thực thể.
3. **Ảnh màn hình iPhone.** Đề xuất chỗ bấm tiếp từ screenshot, quy trình video và cặp trước/sau. Đây là chuyển năng lực, cần đánh giá trên workflow mục tiêu.

### Pooling token thị giác

Nội suy bilinear trên lưới patch giữ tính cục bộ. Lưới 24 × 24 có 576 patch. Giảm hai lần mỗi chiều còn 12 × 12 = 144. Giảm ba lần còn 8 × 8 = 64. Lưới 27 × 27 trong cấu hình video có thể giảm tới 14 × 14 = 196. Pooling mạnh hơn để chứa nhiều khung, pooling nhẹ hơn giữ nhiều chi tiết mỗi khung.

### LLaVA-OneVision-1.5

Bản 2025 (arXiv:2509.23661) công bố dữ liệu, trọng số và code theo hướng mở đầy đủ. Bài mô tả dùng cùng ý tưởng chương trình, tăng dữ liệu và cải thiện LLM nền.

### Đối chiếu với Qwen2.5-VL

Qwen2.5-VL dùng M-RoPE và FPS động, ngân sách đổi theo đầu vào. Video một phút có thể dùng nhiều token hơn clip năm giây. OneVision kiểm soát bằng số khung và độ pooling trong một trần, dễ ước lượng chi phí. Hai cách cân độ linh hoạt và dự báo.

![Ba kịch bản OneVision chung một bậc ngân sách](assets/08-l5-onevision-budget.png)

*Ba kịch bản OneVision chung một bậc ngân sách*

## Đưa vào sử dụng

`code/main.py` nhận trần mỗi mẫu và tỷ lệ như 40% ảnh đơn, 30% đa ảnh, 30% video. Nó cấp độ phân giải, hệ số gộp và số khung, kiểm mọi kịch bản nằm trong trần, ước lượng token/FLOP và tìm kịch bản thiếu token, rồi in lịch huấn luyện.

## Đóng gói sản phẩm

`outputs/skill-onevision-budget-planner.md` nhận phân bố tác vụ và ngân sách, trả số tile AnyRes, mức pooling, số khung và tỷ lệ các giai đoạn. Dùng khi làm fine-tune hoặc dự toán chi phí lượt suy luận.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/llava-onevision-single-multi-video/outputs/skill-onevision-budget-planner.md)

## Bài tập

1. Sản phẩm 80% ảnh đơn, 10% đa ảnh 2–4 ảnh, 10% video 8–16 khung. Lập ngân sách và quyết định dùng chỗ tiết kiệm từ đa ảnh vào đâu.
2. Đọc OneVision mục 4.3. Đề xuất kỹ năng phát sinh thứ tư từ chương trình.
3. Đổi thứ tự học đa ảnh trước, rồi ảnh đơn và video. Dự đoán benchmark nào giảm và vì sao.
4. Nếu huấn luyện video chỉ tám khung/mẫu, thử áp dụng cho clip 30 giây. Xác định giới hạn nào đến trước: cửa sổ hay suy luận thời gian.
5. Cài bilinear pooling lưới 24 × 24 → 12 × 12 bằng thư viện chuẩn. Với quy ước lấy mẫu ở tâm các ô phù hợp, so trung bình khối 2 × 2 với kết quả nội suy.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| OneVision scenario | Kịch bản đầu vào | Một ảnh, nhiều ảnh hoặc video |
| Token budget | Token mỗi mẫu | Số token thị giác, trần khoảng 6–9K trong bài |
| Curriculum | Thứ tự học | Từ ảnh đơn tới dạng hợp nhất rồi chuyển tác vụ |
| Bilinear pooling | Thu nhỏ lưới token | Nội suy 2D để giữ tính cục bộ |
| Emergent skill | Kỹ năng phát sinh | Xuất hiện do ghép năng lực học từ nhiều dạng |
| AnyRes-k | Bố cục k tile | k tile và một thumbnail, thường 4 hoặc 9 |
| Task transfer | Tổng quát qua kịch bản | Tái dùng kỹ năng qua backbone chung |

## Đọc thêm

- [Li et al. — LLaVA-OneVision (arXiv:2408.03326)](https://arxiv.org/abs/2408.03326)
- [LLaVA-OneVision-1.5: Fully Open Framework (arXiv:2509.23661)](https://arxiv.org/abs/2509.23661)
- [Lin et al. — Video-LLaVA (arXiv:2311.10122)](https://arxiv.org/abs/2311.10122)
- [Lin et al. — VILA (arXiv:2312.07533)](https://arxiv.org/abs/2312.07533)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/open-weight-vlm-recipes) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/qwen-vl-family-dynamic-fps)
