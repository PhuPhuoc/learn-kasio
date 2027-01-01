---
schema: 1
id: internvl3-native-multimodal
legacyId: phase-12-multimodal-ai/10-internvl3-native-multimodal
title: "InternVL3: tiền huấn luyện đa phương thức ngay từ đầu"
order: 10
numLabel: "10"
durationMin: 120
type: Tìm hiểu
language: Python thuần, mô phỏng trộn kho huấn luyện
prereq: Bài 05, Bài 07
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/10-internvl3-native-multimodal/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/internvl3-native-multimodal/code/main.py)

> Một hướng phổ biến lấy LLM chữ đã huấn luyện, gắn bộ mã hóa ảnh rồi căn chỉnh. Khi thêm ảnh muộn, mô hình có thể phải học lại cách phối hợp nhận thức và suy luận mà vẫn giữ kỹ năng chữ. InternVL3 (Zhu và cộng sự, 4/2025) đưa văn bản và đa phương thức vào cùng một giai đoạn tiền huấn luyện.


## Mục tiêu học tập

- Mô tả ba dấu hiệu của chi phí căn chỉnh tích lũy: quên năng lực cũ, đáp án dao động và mâu thuẫn ảnh–chữ.
- Giải thích tỷ lệ chữ, xen kẽ, caption và video.
- So vị trí V2PE với M-RoPE.
- Mô tả hai tối ưu triển khai được bài gọi là ViR và DvD.

## Bài toán

Quy trình gắn ảnh sau của LLaVA, BLIP-2, Qwen-VL và Idefics thường có ba công đoạn: giữ LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*/encoder để học projector trên caption, mở hoặc tinh chỉnh LLM bằng dữ liệu chỉ dẫn, rồi có thể tiếp tục trên tác vụ riêng. Ba rủi ro:

- **Quên kỹ năng chữ.** Điểm GSM8K/HellaSwag có thể giảm; bài nêu một số mốc giảm 5–10 điểm.
- **Đáp án dao động.** Đổi cách hỏi nhẹ cho cùng ảnh có thể đổi câu trả lời.
- **Mâu thuẫn ảnh–chữ.** Mô tả ảnh đúng nhưng trả lời trái với chính mô tả đó.

Bản gốc liên hệ ablation MM1.5 và OneVision. Học đa phương thức sớm nhằm giảm các vấn đề này.

## Khái niệm

### Tiền huấn luyện đa phương thức từ đầu

Trong phối trộn minh họa của bài, 40% chỉ có văn bản (FineWeb, Proof-Pile-2), 35% ảnh/chữ xen kẽ kiểu OBELICS/MMC4, 20% cặp ảnh–caption và 5% video–chữ. Từ bước gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* đầu của giai đoạn đa phương thức, dữ liệu chữ và ảnh cùng góp vào loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*. Không tách giai đoạn chỉ học cầu nối rồi mới mở LLM như quy trình post-hoc. Có thể khởi tạo thành phần từ trọng số đã học tùy công thức. Sau tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* nền vẫn có tinh chỉnh chỉ dẫn.

```mermaid
flowchart TD
    N0["LLM chữ có sẵn"]
    N1["Học projector ảnh"]
    N2["Tinh chỉnh chỉ dẫn"]
    N3["Kho chữ"]
    N4["Kho đa phương thức"]
    N5["Tiền huấn luyện đa phương thức"]
    N6["Nền đã đọc cả ảnh và chữ"]
    N0 --> N1
    N1 --> N2
    N3 --> N5
    N4 --> N5
    N5 --> N6
    N6 --> N2
```

### V2PE: vị trí thị giác linh hoạt

Bản gốc đặt V2PE cạnh M-RoPE: M-RoPE mã hóa trục thời gian, hàng, cột; V2PE tách cách phân bổ chỉ số vị trí cho chữ và thị giác. V2PE của InternVL3 dùng bước vị trí nhỏ hơn và thay đổi được cho token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thị giác, hỗ trợ chuỗi dài với nhiều token ảnh. Bản nguồn minh họa trực giác bằng 1D chữ, 2D ảnh và 3D video. Dùng báo cáo kỹ thuật để kiểm cách cấp vị trí thật, vì mô tả này khác cách chia các dải M-RoPE. Bài ghi nhận chênh khoảng 1–2 điểm video trong ví dụ ablation.

### Bộ định tuyến độ phân giải ViR

Ảnh chỉ có một vật lớn có thể không cần encode tới 1.280 px. ViR là ví dụ bộ phân loại chọn mức tối thiểu đủ trả lời trước khi encode: thấp 256, vừa 576, cao 2.048+ token. Bản gốc dùng giả định khoảng 60% yêu cầu đủ ở mức thấp hoặc vừa và mốc cải thiện thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* 2–3× trong cấu hình ví dụ. Cần kiểm riêng truy vấn cần chi tiết nhỏ.

### Tách phục vụ vision–language (DvD)

Encoder ảnh chạy một lần, trong khi LLM tự hồi quy ở mỗi token. Nút thắt khác nhau: encoder dùng tầng patch và attention, LLM dùng KV cache và decode. Đặt hai phía trên GPU riêng rồi truyền đặc trưng có thể cải thiện lập lịch. Ví dụ 8B LLM + encoder 400M trong bài nêu gần gấp đôi thông lượng mỗi node. Cân dữ liệu truyền và mức sử dụng từng phía.

### Chất lượng một giai đoạn và nhiều giai đoạn

Bài gốc lấy InternVL3 78B gần Gemini 2.5 Pro ở MMMU-Pro, 38B cạnh tranh GPT-4o, 8B mạnh trong nhóm mở tương đương. Bài đề xuất đo mức giảm MMLU/GSM8K trên mỗi mức tăng thị giác và so với Qwen2.5-VL-7B để kiểm giả thuyết chi phí căn chỉnh. Các số này thuộc cấu hình đo và cần cùng giao thức khi đối chiếu.

### InternVL3.5 và InternVL-U

InternVL3.5 (8/2025) mở rộng công thức. InternVL-U được bài giới thiệu theo hướng hiểu và sinh trên backbone chung, thêm đường sinh ảnh kiểu MMDiT, liên hệ Transfusion ở bài 13.

### Đánh đổi khi học đa phương thức sớm

- **Compute.** Huấn luyện nền lớn có thể cần hàng triệu giờ GPU. Gắn ảnh sau tận dụng LLM có sẵn.
- **Dữ liệu.** Kho xen kẽ lớn hiếm. Bài lấy OBELICS 141M và MMC4 571M tài liệu, trong khi kho chữ có thể lên tới 15T token.
- **Đổi nền.** Model học chung khó thay LLM sau khi huấn luyện. Cầu nối post-hoc dễ thử nền khác bằng căn chỉnh lại.

InternVL3 ưu tiên giảm chi phí căn chỉnh và tăng tổng quát. Post-hoc vẫn hợp dự án không có ngân sách huấn luyện nền.

![Ví dụ phối trộn kho trong bài InternVL3](assets/10-l5-native-pretrain.png)

*Ví dụ phối trộn kho trong bài InternVL3*

## Đưa vào sử dụng

`code/main.py` nhận tỷ lệ bốn loại kho, tính số bước, mô phỏng ViR với lưu lượng 50% dễ, 30% vừa, 20% cần chi tiết, rồi báo token trung bình. Demo ước lượng DvD từ FLOP encoder/LLM và in đối chiếu post-hoc về tham số, compute, dữ liệu và rủi ro.

## Đóng gói sản phẩm

`outputs/skill-native-vs-posthoc-auditor.md` nhận kế hoạch, đánh giá rủi ro căn chỉnh, chọn học chung hay ghép sau và đề xuất tỷ lệ kho.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/internvl3-native-multimodal/outputs/skill-native-vs-posthoc-auditor.md)

## Bài tập

1. Ước lượng tỷ lệ giờ GPU của InternVL3-8B và LLaVA-OneVision-7B, giải thích phần compute nào tạo chênh.
2. Với mốc 40/35/20/5, đề xuất tỷ lệ mới cho tác vụ video. Giải thích vì sao vẫn cần đủ chữ và caption.
3. Đọc MM1.5 mục 4 về quên. Tìm benchmark có suy giảm mạnh nhất và ghi số điểm.
4. Nếu ViR chuyển 60% lưu lượng sang độ phân giải thấp theo tình huống đề, nêu ba truy vấn dễ bị chuyển nhầm khi cần chi tiết.
5. DvD đặt vision và LLM trên GPU riêng. Mô tả mẫu lưu lượng khiến phân tách làm giảm thông lượng.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Native multimodal pretraining | Học chung từ đầu | Chữ và nhiều modality cùng tham gia giai đoạn tiền huấn luyện |
| Alignment debt | Chi phí căn chỉnh tích lũy | Quên, dao động và mâu thuẫn khi thêm ảnh muộn |
| V2PE | Vị trí thị giác linh hoạt | Điều chỉnh bước vị trí của token thị giác |
| ViR | Router độ phân giải | Chọn mức đủ chi tiết trước khi encode |
| DvD | Phục vụ tách vision và chữ | Chuyển đặc trưng giữa các tài nguyên tính riêng |
| InternVL-U | Hiểu và sinh hợp nhất | Dòng nối backbone với đường sinh ảnh |
| Kho xen kẽ | OBELICS/MMC4 | Tài liệu có chữ và ảnh theo thứ tự tự nhiên |

## Đọc thêm

- [Chen et al. — InternVL 1 (arXiv:2312.14238)](https://arxiv.org/abs/2312.14238)
- [Zhu et al. — InternVL3 (arXiv:2504.10479)](https://arxiv.org/abs/2504.10479)
- [InternVL3.5 (arXiv:2508.18265)](https://arxiv.org/abs/2508.18265)
- [InternVL-U (arXiv:2603.09877)](https://arxiv.org/abs/2603.09877)
- [Zhang et al. — MM1.5 (arXiv:2409.20566)](https://arxiv.org/abs/2409.20566)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/qwen-vl-family-dynamic-fps) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/chameleon-early-fusion-tokens)
