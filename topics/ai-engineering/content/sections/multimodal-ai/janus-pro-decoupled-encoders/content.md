---
schema: 1
id: janus-pro-decoupled-encoders
legacyId: phase-12-multimodal-ai/15-janus-pro-decoupled-encoders
title: "Janus-Pro: tách encoder hiểu và encoder sinh"
order: 15
numLabel: "15"
durationMin: 120
type: Thực hành xây dựng
language: Python thuần, định tuyến hai encoder và thân dùng chung
prereq: Bài 13, Bài 14
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/15-janus-pro-decoupled-encoders/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/janus-pro-decoupled-encoders/code/main.py)

> Hiểu ảnh cần đặc trưng ngữ nghĩa như SigLIP hoặc DINOv2. Sinh ảnh cần mã dựng lại pixel. Janus (DeepSeek, 10/2024) và Janus-Pro (1/2025) tách hai đường, dùng chung thân transformer. Bài nêu checkpoint 7B cạnh tranh trên cả GenEval và MMMU theo các baseline tương ứng.


## Mục tiêu học tập

- Giải thích vì sao một biểu diễn ảnh chung tạo đánh đổi giữa hiểu và dựng lại.
- Theo dõi đường SigLIP cho hiểu và VQ cho sinh.
- Mô tả thay đổi dữ liệu giữa Janus và Janus-Pro.
- So kiểu tách encoder với Transfusion liên tục và Show-o rời rạc.

## Bài toán

Chameleon, Show-o và Transfusion dùng chung một kiểu biểu diễn ảnh cho nhiều tác vụ. Mã VQ tái tạo chi tiết nhưng không tối ưu để một nhãn như “mèo” nằm gần mọi ảnh mèo. Đặc trưng tương phản của SigLIP có ngữ nghĩa tốt nhưng không đủ để khôi phục từng pixel. Janus-Pro dùng encoder khác nhau theo điều đầu ra cần làm.

## Khái niệm

### Tách mã hóa ảnh

- **Hiểu.** Ảnh → SigLIP-SO400m → projector MLP → thân transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*.
- **Sinh.** Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* chữ, và mã VQ của ảnh điều kiện nếu pipeline hỗ trợ → thân transformer.
- **Dựng ảnh.** ID VQ được dự đoán → decoder VQ → pixel.

Demo dùng `<understand>` hoặc `<generate>` để diễn giải định tuyến. Trong triển khai, format prompt hoặc API xác định chế độ. Thân dùng chung, encoder/projector và head ở biên theo tác vụ.

```mermaid
flowchart TD
    N0["Ảnh cần hiểu"]
    N1["SigLIP và projector"]
    N2["Prompt sinh hoặc ảnh điều kiện"]
    N3["Tokenizer VQ khi cần"]
    N4["Transformer dùng chung"]
    N5["Đầu ra chữ"]
    N6["Đầu ra mã VQ"]
    N7["Ảnh được giải mã"]
    N0 --> N1
    N1 --> N4
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N4 --> N6
    N6 --> N7
```

### Vì sao tách hai đường?

Đường hiểu đọc đặc trưng đã được học căn chỉnh ngữ nghĩa, tốt cho VQA và nhận thức. Đường sinh dự đoán mã chuyên tái tạo ảnh. Thân học xử lý hai kiểu đầu vào trên cùng không gian tính toán nhờ dữ liệu và số tham số đủ. Như vậy không ép một tokenizer *(chú thích: công cụ chia văn bản thành token)* tối ưu đồng thời hai tiêu chí khác nhau.

### Mở rộng dữ liệu từ Janus lên Janus-Pro

Janus gốc (arXiv:2410.13848) cỡ 1,3B. Janus-Pro (arXiv:2501.17811) có bản nhỏ và 7B, tăng cả dữ liệu căn chỉnh, dữ liệu huấn luyện hợp nhất, thêm dữ liệu sinh ảnh chất lượng cao và chỉ dẫn sinh. Bản gốc minh họa 72M → 90M ở bước căn chỉnh, 26M → 72M ở bước hợp nhất và thêm 200K mẫu chỉ dẫn sinh. Tỷ lệ thực tùy báo cáo và nhóm dữ liệu. Bài dẫn MMMU 60,3 so khoảng 58 và GenEval 0,80 so 0,67. Đối chiếu các con số theo đúng checkpoint và phiên bản benchmark; chúng biểu thị điểm ở các tác vụ khác nhau.

### JanusFlow và rectified flow

JanusFlow (arXiv:2411.07975) giữ đường hiểu SigLIP và thay sinh VQ bằng biểu diễn liên tục với rectified flow. Thân vẫn dùng chung. Đầu sinh dự đoán trường vận tốc hoặc tín hiệu khử nhiễu theo lịch thay vì logits *(chú thích: vector điểm số thô trước khi qua softmax)* ID VQ.

### Công việc của thân transformer

Ở chế độ hiểu, đọc đặc trưng SigLIP và chữ, rồi sinh chữ tự hồi quy. Ở chế độ sinh, đọc chữ và các mã ảnh tiền tố rồi sinh mã VQ tự hồi quy. Thân là một transformer kiểu LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* với adapter và head ở hai biên, nên có thể khởi tạo từ LLM tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* DeepSeek. Điều này tận dụng năng lực suy luận chữ thay vì học lại hoàn toàn.

### So sánh với InternVL-U

Bài liên hệ InternVL-U (bài 10) với việc phối hợp tiền huấn luyện đa phương thức sớm, encoder/đầu sinh tách theo nhu cầu, và cả hiểu, sinh, chỉnh sửa. Kiến trúc cụ thể của các biến thể cần xem công bố đi kèm.

### Giới hạn

Hai đường tăng số module, tokenizer và kiểu lỗi cần bảo trì. Nếu chỉ hiểu ảnh, LLaVA hoặc VLM phân tích ảnh là lựa chọn gọn. Nếu chỉ sinh ảnh, SD3/Flux là chuyên gia. Khi cần cả hai, tách encoder cho phép chọn đặc trưng phù hợp từng việc.

[Janus-Pro chọn encoder theo hướng dùng ảnh (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/15-l5-janus-decouple.png)

## Đưa vào sử dụng

`code/main.py` tạo encoder ngữ nghĩa giả lập 256 chiều và encoder VQ giả lập ID nguyên. Router xem thẻ tác vụ, thân giả lập nhận cả hai dạng, rồi demo lịch trọng số mẫu từ căn chỉnh tới instruction tuning. Quan sát ba đường qua ảnh QA, T2I và chỉnh sửa trong mô phỏng.

## Đóng gói sản phẩm

`outputs/skill-decoupled-encoder-picker.md` nhận mức hiểu/sinh, chất lượng và tài nguyên. Trả lựa chọn Janus-Pro, JanusFlow hoặc InternVL-U cùng đề xuất quy mô dữ liệu.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/janus-pro-decoupled-encoders/outputs/skill-decoupled-encoder-picker.md)

## Bài tập

1. Giải thích vì sao checkpoint mở 7B có thể cạnh tranh với DALL-E 3 ở GenEval trong phép so nhưng không suy ra thắng ở hiểu ảnh tổng quát.
2. Viết router nhận prompt và phân loại `understand` hay `generate`. Xử lý yêu cầu ghép “mô tả rồi phác họa” bằng định tuyến nhiều bước hoặc đầu ra hỗn hợp.
3. Với JanusFlow, đầu ra thân và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* đổi thế nào khi bỏ VQ ở nhánh sinh?
4. Đề xuất thêm một tác vụ và encoder riêng, chẳng hạn phân đoạn kiểu DINO hoặc độ sâu kiểu MiDaS.
5. Đọc Janus-Pro mục 4.2. Xác định giai đoạn dữ liệu góp nhiều nhất cho tăng chất lượng T2I so với Janus.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Decoupled encoding | Tách encoder | Một đường ngữ nghĩa, một đường tái tạo |
| Shared body | Thân chung | Transformer xử lý cả hai dạng đầu vào |
| SigLIP for understanding | Đặc trưng ngữ nghĩa | Encoder đối sánh cho nhận thức |
| VQ for generation | Mã tái tạo | ID lượng tử có thể chuyển về pixel |
| JanusFlow | Biến thể rectified flow | Đường sinh liên tục thay mã VQ |
| Routing tag | Mốc tác vụ | Chọn đường hiểu hoặc sinh |

## Đọc thêm

- [Wu et al. — Janus (arXiv:2410.13848)](https://arxiv.org/abs/2410.13848)
- [Chen et al. — Janus-Pro (arXiv:2501.17811)](https://arxiv.org/abs/2501.17811)
- [Ma et al. — JanusFlow (arXiv:2411.07975)](https://arxiv.org/abs/2411.07975)
- [InternVL-U (arXiv:2603.09877)](https://arxiv.org/abs/2603.09877)
- [Dong et al. — DreamLLM (arXiv:2309.11499)](https://arxiv.org/abs/2309.11499)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/show-o-discrete-diffusion-unified) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/mio-any-to-any-streaming)
