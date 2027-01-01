---
schema: 1
id: show-o-discrete-diffusion-unified
legacyId: phase-12-multimodal-ai/14-show-o-discrete-diffusion-unified
title: Show-o và diffusion rời rạc trong mô hình hợp nhất
order: 14
numLabel: "14"
durationMin: 120
type: Tìm hiểu
language: Python thuần, bộ lấy mẫu mã ảnh bị che
prereq: Bài 13
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/show-o-discrete-diffusion-unified/code/main.py)

> Show-o (Xie và cộng sự, 8/2024) dự đoán chữ theo nhân quả và phục hồi mã ảnh bị che theo kiểu MaskGIT. Cùng transformer và mask lai hỗ trợ sinh chữ, hỏi đáp ảnh, sinh ảnh từ chữ và điền vùng ảnh.


## Mục tiêu học tập

- Mô tả lịch che mã ảnh và quá trình phục hồi.
- So giải mã song song với tự hồi quy theo tốc độ và chất lượng.
- Nêu bốn tác vụ Show-o hỗ trợ.
- Chọn lịch cosine, tuyến tính hoặc cắt ngắn và nhận ra ảnh hưởng.

## Bài toán

Transfusion học cross-entropy chữ cùng loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* liên tục cho ảnh, đòi cân các thang số. Show-o giữ cả chữ và ảnh dưới dạng ID rồi dùng dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bị che để phát ảnh song song. Cả NTP và dự đoán mã bị che đều dùng cross-entropy, dù quy tắc mask và vị trí tính loss khác nhau.

## Khái niệm

### Diffusion rời rạc che token kiểu MaskGIT

MaskGIT (Chang và cộng sự, 2022) bắt đầu với toàn bộ mã ảnh là `<MASK>`. Mỗi vòng dự đoán song song các vị trí còn thiếu, giữ nhóm top-K tin cậy, che lại phần cần cải thiện. Sau khoảng 8–16 vòng có ảnh hoàn chỉnh. Lúc học, lấy tỷ lệ mask trong đoạn [0,1], che mã VQ rồi yêu cầu khôi phục. Tương tự ý tưởng masked prediction của BERT nhưng dùng cho ảnh.

### Một transformer với mask lai

- Chữ giữ self-attention nhân quả.
- Trong một khối ảnh, mã ảnh đọc hai chiều để các vùng phục hồi có thể phối hợp.
- Chữ có thể đọc ảnh trước. Ảnh có thể đọc điều kiện chữ trước.

Huấn luyện xen câu chữ với NTP, cặp T2I mà mã ảnh bị che ngẫu nhiên và VQA dùng ảnh làm điều kiện trả chữ. Loss là cross-entropy ở vị trí đích. Với chữ, dự đoán token sau trên prefix. Với ảnh, dự đoán tập token bị che.

```mermaid
flowchart TD
    N0["Prompt và ảnh bắt đầu bị che"]
    N1["Dự đoán toàn bộ vị trí thiếu"]
    N2["Giữ mã có tin cậy cao"]
    N3["Còn vị trí bị che?"]
    N4["Che lại phần chưa chắc"]
    N5["Giải mã lưới ảnh"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 -->|Còn| N4
    N4 --> N1
    N3 -->|Hết| N5
```

### Lấy mẫu song song

| Mô hình | Cách sinh ảnh | Số forward minh họa |
|---|---|---:|
| Chameleon/Emu3 | Mỗi lượt một ID | 1.024–4.096 |
| Transfusion | Khử nhiễu patch liên tục theo vòng | Khoảng 20 |
| Show-o | Điền mã theo nhóm, giữ dự đoán tin cậy | Khoảng 16 |

Số vòng thấp thường tăng tốc so với tự hồi quy chuỗi dài. Chi phí mỗi vòng còn phụ thuộc backbone, độ dài và head. Xem cả chất lượng ảnh trước khi đổi scheduler.

### Bốn tác vụ trong một checkpoint

Sinh chữ tự hồi quy, VQA ảnh → chữ, T2I chữ → ảnh và inpainting trên lưới còn vùng khuyết. Vì đã học khôi phục mask, inpainting có thể giữ mã vùng hiện hữu rồi điền phần bị che theo mô tả.

### Lịch mask

$$
\text{mask\_ratio}(t) = \cos\left(\frac{\pi t}{2T}\right) \qquad t = 0, \ldots, T
$$

Ở $t=0 $ còn 100% mask, ở $ t=T$ hết mask. Cosine giữ nhiều vị trí mở cho các bước đầu và dồn nhiều quyết định về sau hơn lịch tuyến tính trong ví dụ. Số nguyên giữ lại tùy quy tắc làm tròn và giới hạn theo vòng.

### Show-o2

Bản kế tiếp (2025, arXiv:2506.15564) mở rộng chất lượng và khả năng đa phương thức. Bài đặt nó cùng hướng hợp nhất, với thay đổi backbone và cách biểu diễn/sinh tùy phiên bản.

### Vị trí của Show-o

- **Rời rạc tự hồi quy.** Chameleon, Emu3 và LlamaGen phát từng ID.
- **Rời rạc dự đoán mask.** Show-o, MaskGIT và Muse phát song song qua nhiều vòng, vẫn phụ thuộc chất lượng tokenizer *(chú thích: công cụ chia văn bản thành token)*.
- **Liên tục diffusion.** Transfusion, MMDiT và DiT khử nhiễu latent.
- **Flow trong VLM.** JanusFlow và các hướng hợp nhất liên tục.

Show-o hợp khi cần VQA, T2I và inpainting trong một model mở. Kiểu Transfusion có thể phù hợp nếu ưu tiên chi tiết liên tục và có ngân sách huấn luyện nhiều loss.

![Cosine và tuyến tính bỏ mask theo nhịp khác nhau](assets/14-masked-diffusion-unmask.png)

*Cosine và tuyến tính bỏ mask theo nhịp khác nhau*

## Đưa vào sử dụng

`code/main.py` mô phỏng lưới 16 token VQ, logit từ prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và các mã đã biết, sau đó lấy mẫu song song qua tám vòng cosine. Quan sát mẫu mask trung gian và lưới cuối.

## Đóng gói sản phẩm

`outputs/skill-unified-gen-model-picker.md` nhận yêu cầu hiểu/sinh, inpainting, license trọng số và chi phí. Trả đánh đổi giữa Show-o, Transfusion/MMDiT và Emu3/Chameleon.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/show-o-discrete-diffusion-unified/outputs/skill-unified-gen-model-picker.md)

## Bài tập

1. Tại sao thường dùng khoảng 16 vòng thay vì một? Mô tả lỗi khi để mọi vị trí chốt cùng lúc từ đầu.
2. Đề xuất sản phẩm inpainting mà model hợp nhất có thể hơn model riêng nhờ kết hợp hiểu ảnh và ngữ cảnh chữ.
3. Với $T=8$, lập số token còn mask qua mỗi bước cho cosine và tuyến tính. Định nghĩa “cân bằng” theo số lượng chốt mỗi vòng.
4. Ảnh 512 × 512 có 1.024 mã từ K=16.384, tức 14.336 bit, khoảng 1,75 KiB. So với RGB thô 6.291.456 bit hay 768 KiB, tính tỷ lệ nén. Có thể suy ra gì và cần đo gì để biết chất lượng?
5. Đọc LlamaGen (arXiv:2406.06525). So sinh ảnh tự hồi quy theo lớp với cách masked của Show-o.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Masked discrete diffusion | Kiểu MaskGIT | Học khôi phục mã thiếu, suy luận chốt dần |
| Cosine schedule | Lịch bỏ mask | Tỷ lệ che giảm theo cosin |
| Giải mã song song | Dự đoán cả nhóm | Mỗi forward tạo logit cho nhiều vị trí chưa chốt |
| Hybrid attention | Mask lai | Nhân quả ở chữ và hai chiều trong ảnh |
| Inpainting | Điền vùng khuyết | Giữ vùng đã biết và dự đoán ID bị che |
| Commitment rate | Top-K mỗi bước | Tốc độ chốt điều chỉnh chất lượng và số vòng |

## Đọc thêm

- [Xie et al. — Show-o (arXiv:2408.12528)](https://arxiv.org/abs/2408.12528)
- [Show-o2 (arXiv:2506.15564)](https://arxiv.org/abs/2506.15564)
- [Chang et al. — MaskGIT (arXiv:2202.04200)](https://arxiv.org/abs/2202.04200)
- [Sun et al. — LlamaGen (arXiv:2406.06525)](https://arxiv.org/abs/2406.06525)
- [Chang et al. — Muse (arXiv:2301.00704)](https://arxiv.org/abs/2301.00704)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/transfusion-autoregressive-diffusion) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/janus-pro-decoupled-encoders)
