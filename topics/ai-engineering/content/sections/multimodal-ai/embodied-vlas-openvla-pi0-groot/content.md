---
schema: 1
id: embodied-vlas-openvla-pi0-groot
legacyId: phase-12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot
title: "VLA cho robot: RT-2, OpenVLA, π0 và GR00T"
order: 21
numLabel: "21"
durationMin: 180
type: Tìm hiểu
language: Python thuần, tokenizer hành động và mô phỏng suy luận
prereq: Bài 05; có liên hệ Phase 15
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/embodied-vlas-openvla-pi0-groot/code/main.py)

> VLA kết nối hình ảnh, chỉ dẫn và hành động. RT-2 (Google DeepMind, 7/2023) mã hóa mục tiêu robot thành token để học cùng dữ liệu web. OpenVLA công bố nền 7B. π0 thêm mô-đun flow matching cho chuỗi điều khiển, còn GR00T N1 tách lập kế hoạch chậm khỏi vòng điều khiển nhanh.


## Mục tiêu học tập

- So lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* theo ô, token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* FAST và flow matching liên tục.
- Giải thích trộn dữ liệu web với robot để giữ khả năng chuyển tác vụ.
- So OpenVLA 7B, π0 và GR00T trên một thao tác.
- Nêu vai trò kho Open X-Embodiment trong RT-X.

## Bài toán

Robot làm việc nhà theo ngôn ngữ tự nhiên cần suy từ ảnh và câu lệnh tới góc khớp, tư thế đầu công tác, lực hoặc lệnh rời rạc. Không gian điều khiển có nhiều chiều và liên tục, ví dụ 10 bậc tự do ở 30 Hz. Vòng 30 Hz chỉ có khoảng 33 ms mỗi bước. Kho robot khoảng một triệu quỹ đạo nhỏ hơn nhiều so với dữ liệu ảnh–chữ web. Robot thật còn có giới hạn cơ khí, an toàn người và môi trường.

## Khái niệm

### RT-2: token hóa hành động

Chuẩn hóa mỗi thành phần hành động vào [−1,1], chia 256 ô và ánh xạ mỗi ô sang ID. Ví dụ 10 chiều cho 10 token mỗi bước. Trộn VQA/caption web và dữ liệu robot với hành động đã mã hóa khi đồng tinh chỉnh nền PaLM-E/PaLI-X theo biến thể. Với “nhặt khối đỏ”, model nhận ảnh, câu lệnh và trả chuỗi mục tiêu. Tri thức web có thể chuyển sang mô tả mới như “vật di chuyển nhanh”. Mốc suy luận trong bài khoảng 3–5 Hz, bị giới hạn bởi decode tự hồi quy.

### OpenVLA: nền 7B mở

OpenVLA (Kim và cộng sự, 6/2024) dùng Llama 7B, DINOv2 + SigLIP và lượng tử 256 ô. Huấn luyện với khoảng 970 nghìn quỹ đạo Open X-Embodiment trong báo cáo và hỗ trợ LoRA để đổi robot. Bản gốc lấy khoảng 4–5 Hz trên A100 trong cấu hình lượng tử hóa, thích hợp thao tác tương đối chậm.

### FAST: nén chuỗi hành động

FAST viết tắt Frequency-domain Action Sequence Tokenizer. DCT biến một đoạn quỹ đạo sang hệ số tần số rồi lượng tử hóa. Ví dụ 30 bước × 10 chiều từ 300 ID thành khoảng 10 token trong cấu hình minh họa. Bài nêu tăng tốc 3–5× ở một số thiết lập. Giữ hệ số tần số thấp ưu tiên chuyển động trơn và có thể mất chuyển động nhanh.

### π0 và flow matching liên tục

π0 (Physical Intelligence, Black và cộng sự, 10/2024) dùng action expert nhỏ đọc trạng thái ẩn VLM, phát một nhóm hành động liên tục, ví dụ 50 bước, qua flow matching. Head học trường vận tốc của quỹ đạo nhiễu. Khi chạy có thể khử nhiễu cả chunk trong vài bước; tốc độ vòng robot hiệu dụng có thể khoảng 50 Hz trong thiết lập bài. Chunk liên tục giữ độ trơn. π0.5 mở rộng tác vụ. π0-FAST là hướng dùng token FAST tự hồi quy, cần phân biệt với head flow của π0.

### GR00T N1: hai nhịp cho humanoid

Bài mô tả một pipeline với **System 2** đọc cảnh và chỉ dẫn chậm hơn để cung cấp mục tiêu, và **System 1** phát lệnh khớp nhanh hơn theo điều kiện. Mốc minh họa khoảng 1 Hz ở nhánh lập kế hoạch và 50–100 Hz ở điều khiển tùy robot. Hai nhánh giúp thời gian lập kế hoạch ít chặn vòng ổn định. Họ GR00T dùng dữ liệu mô phỏng và sim-to-real trong các công thức phù hợp. Các con số nhịp chạy là để đối chiếu thiết kế, không thay tài liệu phần cứng.

```mermaid
flowchart TD
    N0["Ảnh và chỉ dẫn"]
    N1["VLA lập đề xuất"]
    N2["ID rời rạc hoặc chunk liên tục"]
    N3["Kiểm giới hạn và quyền"]
    N4["Mô phỏng áp dụng"]
    N5["Quan sát trạng thái mới"]
    N6["Dừng khi vượt giới hạn"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 -->|Đạt| N4
    N3 -->|Không đạt| N6
    N4 --> N5
    N5 --> N1
```

### Open X-Embodiment

RT-X (10/2023) hợp nhiều kho trên nhiều robot, khoảng triệu quỹ đạo theo bài. Các ví dụ được nêu gồm ALOHA, Bridge V2, DROID, RT-2 Kitchen và Language Table trong hệ dữ liệu robot liên quan. Một mẫu chứa trạng thái robot, camera, chỉ dẫn và chuỗi hành động. Chuẩn hóa biểu diễn và giới hạn khớp theo từng robot, đồng bộ góc nhìn, tách dữ liệu đánh giá. LoRA có thể thích nghi khi có 100–1.000 demo đặc thù theo mốc nguồn, không thay thử nghiệm an toàn.

### Đồng tinh chỉnh và chỉ học dữ liệu robot

Nhiều VQA quá có thể làm giảm khả năng hành động, nhiều dữ liệu robot quá có thể giảm hiểu lệnh lạ. Bài minh họa tỷ lệ web:robot 1:1 hoặc 0,5:1. Tỷ lệ là siêu tham số, không phải cấu hình chung của mọi checkpoint. Lệnh ngoài phân bố như “chọn vật lớn thứ ba từ trái” kiểm sự kết hợp giữa tri thức chữ, ảnh và điều khiển đã học.

### An toàn và giới hạn hành động

Đặt giới hạn khớp, tốc độ, lực và vùng làm việc ngoài VLA, kiểm hợp lệ trước khi gửi controller. Dùng phê duyệt người vận hành cho thao tác mới và triển khai trong điều kiện đã thẩm định. Đầu ra model là đề xuất cho lớp điều khiển kiểm tra.

[Từ quan sát đến hành động đã kiểm tra (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/21-mm-action-tokens.png)

## Đưa vào sử dụng

`code/main.py` mã hóa và giải mã 256 ô, mô phỏng FAST bằng DCT, so số token hành động với biểu diễn liên tục và in tuyến RT-2, OpenVLA, π0, GR00T. Ví dụ tính toán không yêu cầu robot.

## Đóng gói sản phẩm

`outputs/skill-vla-action-format-picker.md` nhận tác vụ thao tác, điều hướng hoặc điều khiển toàn thân. Chọn ô rời rạc, FAST, flow matching hoặc hai vòng, rồi giải thích tốc độ, dữ liệu và giới hạn.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/embodied-vlas-openvla-pi0-groot/outputs/skill-vla-action-format-picker.md)

## Bài tập

1. Tay 10 DOF ở 30 Hz, một ID/chiều. Tính token/giây và xét khả năng decode của VLA 7B.
2. Nén 30 bước còn khoảng 10 mã. Tra chuyển động tần số cao như gõ trống, giải thích dữ liệu gì có thể mất.
3. So head π0 khử nhiễu khoảng năm vòng với OpenVLA decode 4–5 Hz. Phân biệt số lần model trả chunk và số bước robot thực hiện mỗi giây.
4. Với mô phỏng đi hai chân, đề xuất cách tách thêm một vòng theo dõi trạng thái hoặc ổn định, nêu dữ liệu truyền giữa các vòng.
5. Đọc Open X-Embodiment mục 4. Nêu ba quy tắc curation cần thiết để tránh rò dữ liệu giữa miền và tập đánh giá.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| VLA | Thị giác–ngôn ngữ–hành động | Nhận ảnh, lệnh và đề xuất điều khiển |
| Action tokenization | Ô mức rời | Ánh xạ mục tiêu liên tục sang ID |
| FAST | Token miền tần số | DCT và lượng tử hóa chuỗi |
| Co-fine-tune | Học web và robot cùng nhau | Giữ hiểu ngôn ngữ, thích nghi hành động |
| Flow-matching action head | Đầu ra liên tục π0 | Khử nhiễu cả nhóm hành động |
| System 1 / System 2 | Điều khiển hai nhịp | Nhánh tác động nhanh có điều kiện từ khối suy luận |
| Open X-Embodiment | Kho RT-X | Dữ liệu quỹ đạo nhiều loại robot |

## Đọc thêm

- [Brohan et al. — RT-2 (arXiv:2307.15818)](https://arxiv.org/abs/2307.15818)
- [Kim et al. — OpenVLA (arXiv:2406.09246)](https://arxiv.org/abs/2406.09246)
- [Black et al. — π0 (arXiv:2410.24164)](https://arxiv.org/abs/2410.24164)
- [NVIDIA — GR00T N1 (arXiv:2503.14734)](https://arxiv.org/abs/2503.14734)
- [Open X-Embodiment Collab — RT-X (arXiv:2310.08864)](https://arxiv.org/abs/2310.08864)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/omni-models-thinker-talker) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/document-diagram-understanding)
