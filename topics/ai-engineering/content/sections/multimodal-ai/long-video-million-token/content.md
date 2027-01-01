---
schema: 1
id: long-video-million-token
legacyId: phase-12-multimodal-ai/18-long-video-million-token
title: Hiểu video dài với ngữ cảnh hàng triệu token
order: 18
numLabel: "18"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, mô phỏng kim trong đống cỏ và truy xuất clip
prereq: Bài 17
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/18-long-video-million-token/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/long-video-million-token/code/main.py)

> Video 4K dài một giờ ở 24 FPS có thể tạo hàng chục triệu token sau mã hóa. Hai giờ podcast chép chữ có thể còn khoảng 30.000 token. Phim dài sau pooling mạnh vẫn có thể vượt hàng trăm nghìn. Gemini 1.5 thử ngữ cảnh rất dài, LWM dùng ring attention, còn LongVILA, Video-XL và VideoAgent giảm chi phí theo các hướng khác nhau.


## Mục tiêu học tập

- Tính tổng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* video theo FPS và pooling.
- Phân biệt nạp toàn bộ, ring attention, nén token và agent truy xuất.
- So recall và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* của nạp thẳng với truy xuất clip.
- Thiết kế test tìm một dấu ở phút nhất định trong video 30 phút.

## Bài toán

Nếu khung 384 px có lưới thô 729 và pooling giảm 3× mỗi chiều, còn 81 token. Clip 30 phút ở 1 FPS dùng $1.800\times81=145.800$ token, ở 2 FPS là 291.600. Phim hai giờ ở 1 FPS có 583.200. Các mốc này chưa tính chữ, delimiter hay chỗ trả đáp. Bốn hướng xử lý mở rộng khác nhau về tài nguyên, độ bao phủ và cơ chế tìm.

## Khái niệm

### Hướng 1. Nạp ngữ cảnh rất lớn

Đọc toàn bộ bằng một lượt prefill. Gemini 1.5 Pro dùng ngữ cảnh cỡ một triệu khi ra mắt và báo cáo nghiên cứu tới khoảng mười triệu token. Bài dẫn recall kim-trong-đống-cỏ 99,7% tới khoảng 9,5M theo điều kiện báo cáo. Cơ chế triển khai nội bộ không được mô tả đầy đủ. Mô hình có context dài vẫn cần kiểm phí, giới hạn phục vụ từng API và recall theo vị trí.

### Hướng 2. Ring attention

Chia chuỗi giữa thiết bị. Mỗi thiết bị giữ query cục bộ và luân phiên trao đổi khối K/V với nút bên cạnh, tích lũy attention từng phần. Bộ nhớ từng thiết bị theo kích thước khối. Tổng phép tính attention dày theo quan hệ toàn cục vẫn bậc hai. Có thể chồng trao đổi và compute. LWM trình bày ngữ cảnh cỡ một triệu token. LongVILA minh họa video 1.400 khung × 192 token ≈ 268K, song song tám thiết bị.

### Hướng 3. Nén token

Video-XL dùng token tóm lược theo đoạn để giữ tín hiệu của nhiều khung trước khi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* đọc. LongVA chuyển năng lực ngữ cảnh dài từ chữ sang video, bài dẫn mốc 200K tới 2M. Nén tốt cho toàn cảnh, có thể bỏ đúng một khung cần tra mốc. Đánh giá nén bằng hỏi đáp toàn video và recall chi tiết riêng.

### Hướng 4. Agent truy xuất

Coi video như kho đoạn. VideoAgent (arXiv:2403.10517) đọc câu hỏi, tìm đoạn liên quan, nhận timestamp, xem các clip bằng VLM, rồi tổng hợp hoặc tìm thêm. Ví dụ yêu cầu “tìm các đoạn có con mèo”. Encode ít clip làm giảm chi phí. Recall bộ tìm và số vòng quyết định độ chính xác và độ trễ.

```mermaid
flowchart TD
    N0["Video dài"]
    N1["Câu hỏi tổng quát"]
    N2["Câu hỏi về khoảnh khắc"]
    N3["Nén và tóm lược"]
    N4["Truy xuất clip hoặc khung"]
    N5["Câu trả lời có mốc"]
    N0 --> N1
    N0 --> N2
    N1 --> N3
    N2 --> N4
    N3 --> N5
    N4 --> N5
```

### Benchmark kim trong đống cỏ

Đặt một dấu hình hoặc chữ duy nhất ở mốc chọn ngẫu nhiên, rồi hỏi câu buộc tìm đúng dấu. Đo Recall@k theo chiều dài và vị trí. Bản gốc lấy mốc Gemini trên 99% trong một số thiết lập dài, model mở cỡ 72B khoảng 85–90% ở 30 phút rồi giảm ở đoạn dài hơn. Các phép thử khác giao thức nên cần dùng cùng câu hỏi, ngân sách, độ dài và vị trí. Truy xuất có thể vượt nạp thẳng ở video hai giờ nếu retriever lấy được đúng clip.

### Chọn hướng triển khai

- Khoảng 15 phút: thử VLM mở mạnh và context gốc nếu tổng token phù hợp.
- 30–60 phút: so LongVILA/Video-XL với dịch vụ context lớn như Gemini nếu được phép dùng.
- Hai giờ trở lên: thử VideoAgent hoặc tóm tắt phân cấp theo đoạn, đo recall chi tiết.
  
Độ dài chỉ là một biến. Hỏi tóm tắt tổng thể và hỏi một khoảnh khắc ưu tiên cách xử lý khác nhau.

### Kết hợp trong production

Lấy mẫu FPS động và pooling cả video để có biểu diễn toàn cục, ví dụ khoảng 100K token. VLM tạo bản tóm tắt tổng thể. Với câu hỏi chi tiết, dùng tóm tắt định tuyến quá trình tìm clip, rồi đọc bằng chứng cục bộ. Pipeline kết hợp chi phí dự báo được ở bước tổng quan và khả năng truy ngược clip.

![Video dài nhanh chóng vượt cửa sổ thông thường](assets/18-mm-video-token-budget.png)

*Video dài nhanh chóng vượt cửa sổ thông thường*

## Đưa vào sử dụng

`code/main.py` đếm token video một phút tới ba giờ theo FPS/pooling, đặt dấu ở timestamp ngẫu nhiên giả lập và chấm recall, rồi mô phỏng router chọn clip cho VLM.

## Đóng gói sản phẩm

`outputs/skill-long-video-strategy-planner.md` nhận độ dài và kiểu câu hỏi, chọn nạp toàn bộ, nén, truy xuất hay kết hợp, dự toán chi phí, độ trễ và recall.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/long-video-million-token/outputs/skill-long-video-strategy-planner.md)

## Bài tập

1. Bài giảng 45 phút, 1 FPS, 81 token/khung. Tính tổng và đối chiếu với giới hạn của các model cụ thể.
2. Chọn phút chèn dấu trong video test và câu hỏi chính xác dùng để tìm.
3. So Qwen2.5-VL-72B nạp thẳng khi cấu hình trần 80K với VideoAgent có Claude 3.5 và truy xuất trên video một giờ. So recall và độ trễ theo giả định chi phí encode, số clip và số vòng.
4. Vì sao bộ nhớ mỗi thiết bị chia theo số nút mà compute toàn attention vẫn bậc hai? Nếu bỏ pha quay vòng, query thiếu thông tin gì?
5. Đọc Gemini 1.5 mục 5. So recall ở mốc một triệu và mười triệu theo thiết lập trong bài báo.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Brute context | Nạp thẳng context dài | Prefill toàn bộ tới trần cửa sổ |
| Ring attention | Attention vòng | Thiết bị giữ một khối và luân chuyển K/V |
| Token compression | Token tóm lược | Giảm token mỗi clip trước LLM |
| Needle-in-a-haystack | Kim trong đống cỏ | Chèn dấu rồi kiểm tìm lại đúng |
| Agentic retrieval | LLM lập kế hoạch truy xuất | Tìm clip, đọc bằng VLM và tổng hợp |
| VideoAgent | Agent cho video | Truy vấn → lấy đoạn → phân tích → đáp |

## Đọc thêm

- [Gemini Team — Gemini 1.5 (arXiv:2403.05530)](https://arxiv.org/abs/2403.05530)
- [Liu et al. — LWM / RingAttention (arXiv:2402.08268)](https://arxiv.org/abs/2402.08268)
- [Xue et al. — LongVILA (arXiv:2408.10188)](https://arxiv.org/abs/2408.10188)
- [Shu et al. — Video-XL (arXiv:2409.14485)](https://arxiv.org/abs/2409.14485)
- [Wang et al. — VideoAgent (arXiv:2403.10517)](https://arxiv.org/abs/2403.10517)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/video-language-temporal-grounding) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/audio-language-whisper-to-af3)
