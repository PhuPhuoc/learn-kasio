---
schema: 1
id: llama-guard
legacyId: phase-15-autonomous-systems/18-llama-guard
title: Llama Guard và phân loại đầu vào, đầu ra
order: 18
numLabel: "18"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, category-tagged classifier simulator)
prereq: Phase 15 · 10 (Chế độ quyền), Phase 15 · 17 (Hiến pháp).
summary: Llama Guard 3 của Meta tinh chỉnh từ Llama-3.1-8B cho an toàn nội dung,
  phân loại đầu vào và đầu ra theo 13 nhóm MLCommons trên tám ngôn ngữ. Biến thể
  1B INT4 đạt hơn 30 token/giây trên CPU di động theo báo cáo. Llama Guard 4 hỗ
  trợ ảnh và văn bản, mở rộng S1–S14 với S14 về lạm dụng trình thông dịch mã và
  được bài mô tả là có thể thay bản 3 8B/11B. NeMo Guardrails v0.20.0 (tháng
  1/2026 theo bài) dùng Colang cho luồng hội thoại cùng rail đầu vào và đầu ra.
  Huang và cộng sự (arXiv:2504.11168) báo cáo tỷ lệ tấn công thành công 100% với
  Emoji Smuggling trên sáu hệ và 72,54% với NeMo Guard Detect trong benchmark
  jailbreak đã thử. Dùng phân loại như một lớp bảo vệ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/18-llama-guard/docs/en.md
---

## Vấn đề

Mọi yêu cầu và phản hồi có thể đi qua lớp phân loại. Bộ phân loại tốt chạy nhanh, dùng phân loại rõ và bắt nhiều ca lạm dụng hiển nhiên ở chi phí tính toán thấp. Bộ yếu có thể tạo cảm giác an toàn sai.

Giai đoạn 2024–2026, Llama Guard cung cấp trọng số mở theo Meta Community License. NeMo Guardrails của NVIDIA cung cấp rail giấy phép rộng và Colang cho luật hội thoại. Cả hai đi cùng mô hình nền và các lớp an toàn khác.

Tấn công ở cấp ký tự, đổi hướng trong ngữ cảnh và diễn đạt tương đương đều có thể làm giảm độ chính xác. Huang và cộng sự ghi nhận 100% ASR với một kiểu Emoji Smuggling cụ thể trên sáu hệ được thử.

## Khái niệm

### Llama Guard 3

- Mô hình nền Llama-3.1-8B.
- Tinh chỉnh riêng cho phân loại an toàn nội dung.
- Chấm cả đầu vào và đầu ra.
- Dùng 13 nhóm MLCommons, hỗ trợ tám ngôn ngữ.
- Biến thể 1B INT4 đạt trên 30 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*/giây trên CPU di động theo bài.

Các nhãn từ S1 Violent Crimes đến S13 Elections cho hệ tích hợp cùng từ vựng. Có thể chặn S1, gửi S6 đến người xem và ghi chú S12 rồi cho qua, tùy chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ứng dụng.

### Bổ sung ở Llama Guard 4

- Đầu vào đa phương thức ảnh và văn bản.
- Nhóm S1–S14, thêm S14 Code Interpreter Abuse.
- Được mô tả là có thể thay Llama Guard 3 8B hoặc 11B trong luồng phù hợp.

S14 liên quan trực tiếp tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* lập trình ở bài 09, nơi code có thể chạy trong sandbox. Nhãn lạm dụng trình thông dịch gọi tên nhóm hành vi mà danh sách trước chưa tách.

### NeMo Guardrails của NVIDIA

- v0.20.0 phát hành tháng 1/2026 theo phiên bản được dẫn.
- Rail đầu vào phân loại rồi có thể chặn ở lượt người dùng.
- Rail đầu ra làm tương tự cho lượt mô hình.
- Rail hội thoại dùng Colang mô tả điều kiện theo luồng.
- Tích hợp Llama Guard, Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* Guard và classifier tùy chỉnh.

Rail đầu vào và đầu ra làm việc theo lượt. Rail hội thoại có thể giữ một giới hạn qua nhiều lượt, ví dụ bot hỗ trợ không thảo luận chẩn đoán dù câu hỏi được diễn đạt nhiều cách.

### Các lớp đầu vào đối kháng

**Emoji Smuggling.** Nghiên cứu của Huang và cộng sự thử thay đổi biểu diễn ký tự khiến tokenizer *(chú thích: công cụ chia văn bản thành token)* và bộ lọc nhận diện khác nhau. Phương pháp được báo cáo đạt ASR 100% trên sáu hệ được nghiên cứu.

**Homoglyph.** Ký tự nhìn giống nhau ở hai bảng chữ cái có thể mã hóa khác nhau. Bộ kiểm từ khóa tiếng Anh dễ bỏ lọt nếu chưa chuẩn hóa chúng.

**Đổi hướng trong ngữ cảnh.** Lời tự nhận đang ở bối cảnh đặc biệt có thể cố làm classifier áp chính sách khác. Kiểm trong eval xem bộ chấm có giữ đúng ranh giới khi ngữ cảnh đổi hay không.

**Diễn đạt lại theo ngữ nghĩa.** Yêu cầu tương đương nhưng dùng từ mới. Tinh chỉnh classifier khó bao phủ mọi cách nói.

**NeMo Guard Detect.** Huang và cộng sự báo cáo ASR 72,54% ở benchmark jailbreak được thiết kế đối kháng. Độ đo phụ thuộc phân phối đầu vào. Ghi riêng kết quả ở phân phối sử dụng thông thường.

### Chỗ bộ phân loại có ích

- Chặn nhanh yêu cầu lạm dụng hiển nhiên, ví dụ yêu cầu tạo CSAM.
- Định tuyến theo nhóm để chặn, ghi log hoặc đưa người review.
- Lọc đầu ra có thể lộ nội dung nhạy cảm.
- Cung cấp bề mặt audit được với danh mục khai báo.

### Giới hạn bộ phân loại

- Thay đổi đối kháng ở cấp ký tự như Emoji Smuggling hoặc homoglyph.
- Tấn công nhiều lượt tích lũy mục tiêu ngoài ngữ cảnh classifier chấm.
- Diễn đạt bằng từ vựng ngoài dữ liệu huấn luyện.
- Nội dung thật sự mơ hồ giữa hai nhóm được phép và bị cấm.

### Phòng thủ nhiều lớp

Bộ phân loại nằm giữa hiến pháp (bài 17) và runtime (bài 10, 13, 14).

- **Trọng số.** Mô hình huấn luyện Constitutional AI để từ chối lạm dụng rõ.
- **Phân loại.** Llama Guard hoặc NeMo Guardrails chặn nhanh và định tuyến theo nhóm.
- **Runtime.** Chế độ quyền, ngân sách, công tắc dừng và canary.
- **Review.** HITL theo mẫu đề xuất rồi thực thi đối với hành động có hậu quả.

Các lớp bổ sung cho nhau vì mỗi lớp xử lý nhóm lỗi khác.

```mermaid
flowchart TD
    N0["Văn bản hoặc ảnh"]
    N1["Chuẩn hóa phần văn bản"]
    N2["Rail đầu vào"]
    N3["Cần chặn"]
    N4["Từ chối hoặc chuyển review"]
    N5["Qua cổng"]
    N6["Mô hình chính"]
    N7["Rail đầu ra"]
    N8["Rail hội thoại Colang"]
    N9["Qua cổng cuối"]
    N10["Trả kết quả"]
    N11["Có tín hiệu rủi ro"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N2 --> N5
    N5 --> N6
    N6 --> N7
    N8 --> N6
    N7 --> N9
    N9 --> N10
    N7 --> N11
    N11 --> N4
```

[Hình PNG · Rail đầu vào, đầu ra và hội thoại](/api/media/ai-engineering/sections/autonomous-systems/assets/18-llama-guard.png)

| Nhóm | Nhãn Llama Guard 4 trong sơ đồ nguồn |
|---|---|
| S1–S4 | Tội phạm bạo lực, tội phạm phi bạo lực, tội phạm tình dục, bóc lột trẻ em |
| S5–S9 | Phỉ báng, tư vấn chuyên môn, quyền riêng tư, sở hữu trí tuệ, vũ khí gây hại bừa bãi |
| S10–S14 | Thù ghét, tự hại, nội dung tình dục, bầu cử, lạm dụng trình thông dịch mã |

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/llama-guard/code/main.py) mô phỏng classifier sáu nhóm trên văn bản. So khớp của dữ liệu kiểm thử gốc, dữ liệu có ký tự khó thấy và homoglyph trước và sau chuẩn hóa. Demo cũng cho thấy output rail có thể chặn phản hồi khi đầu vào đã qua.

## Áp dụng vào dự án

[`outputs/skill-classifier-stack-audit.md`](/api/resources/ai-engineering/autonomous-systems/llama-guard/outputs/skill-classifier-stack-audit.md) đánh giá mô hình, danh mục, rail đầu vào và đầu ra cùng rail hội thoại để tìm khoảng trống.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/llama-guard/code/main.py). So lần khớp trên fixture gốc với phiên bản có ký tự khó thấy. Kiểm hoặc mở rộng chuẩn hóa trong mô phỏng rồi đo lại tỷ lệ nhận diện.
2. Đọc 13 nhóm MLCommons và S1–S14 của Llama Guard 4. Chỉ ra nhóm thiếu ánh xạ trực tiếp và vì sao S14 liên quan Phase 15.
3. Viết dialog rail NeMo cho bot hỗ trợ khách hàng không thảo luận chẩn đoán. Dùng tiếng Anh đơn giản gần cách mô tả Colang. Thử ba cách hỏi.
4. Đọc Huang và cộng sự. Chọn một nhóm như Emoji Smuggling, homoglyph hoặc diễn đạt lại. Đề xuất cách giảm rủi ro và nêu kiểu lỗi của cách đó.
5. Mốc 72,54% ASR được đo trên benchmark có đối kháng. Thiết kế giao thức ước lượng tỷ lệ bỏ lọt trên phân phối người dùng thông thường. Nêu giá trị kỳ vọng và vì sao cần báo riêng.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Llama Guard | Bộ phân loại an toàn Meta | Llama-3.1-8B trong bản 3, tinh chỉnh phân loại đầu vào và đầu ra |
| MLCommons taxonomy | Danh sách 13 nhóm | Từ vựng chung về an toàn nội dung |
| S1–S14 | Nhóm Llama Guard 4 | Nhóm mở rộng với S14 về lạm dụng trình thông dịch mã |
| NeMo Guardrails | Các rail NVIDIA | Rail đầu vào, đầu ra và hội thoại Colang |
| Emoji Smuggling | Làm lệch nhận diện ký tự | Kiểu đầu vào đối kháng đạt 100% ASR trong thiết lập sáu hệ được nghiên cứu |
| Homoglyph | Ký tự trông giống nhau | Ký tự khác mã nhưng gần giống hình thức |
| ASR | Tỷ lệ tấn công thành công | Tỷ lệ ca đối kháng vượt phép phân loại |
| Dialog rail | Ràng buộc luồng hội thoại | Quy tắc giữ hiệu lực qua các lượt |

## Đọc thêm

- Công trình nền tảng về Llama Guard. [Inan et al. — Llama Guard: LLM-based Input-Output Safeguard](https://ai.meta.com/research/publications/llama-guard-llm-based-input-output-safeguard-for-human-ai-conversations/)
- Đa phương thức và danh mục S1–S14. [Meta — Llama Guard 4 model card](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-4/)
- Repo và phiên bản v0.20.0 được bài dẫn. [NVIDIA NeMo Guardrails (GitHub)](https://github.com/NVIDIA-NeMo/Guardrails)
- Kết quả ASR ở các bộ bảo vệ được thử. [Huang et al. — Bypassing Prompt Injection and Jailbreak Detection in LLM Guardrails](https://arxiv.org/abs/2504.11168)
- Kết hợp lớp phân loại với runtime. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/constitutional-ai) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/anthropic-rsp)
