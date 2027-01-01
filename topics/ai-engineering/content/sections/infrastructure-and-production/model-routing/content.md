---
schema: 1
id: model-routing
legacyId: phase-17-infrastructure-and-production/16-model-routing
title: Định tuyến model để giảm chi phí
order: 16
numLabel: "16"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng router cascade), có demo TypeScript đi kèm
prereq: Phase 17 · 01 (Nền tảng LLM được quản lý), Phase 17 · 19 (AI gateway).
summary: Broker động xét loại tác vụ, độ dài token, tương tự embedding và độ tin
  cậy. Nó gửi câu đơn giản tới model rẻ và chuyển câu phức tạp lên model mạnh.
  Mẫu cascade này được các nghiên cứu tình huống trong bài báo giảm 20–60% chi
  phí ở cùng chất lượng, trên tải Hoa Kỳ, Anh và EU. Cải thiện 30% ở SaaS lưu
  lượng cao có thể tiết kiệm sáu chữ số USD mỗi năm.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/16-model-routing/docs/en.md
---

Bài dẫn ước lượng LLMflation của a16z là chi phí cho một mức năng lực giảm khoảng mười lần mỗi năm trong các phép so cụ thể. Mức chất lượng GPT-4 giảm từ 20 xuống khoảng 0,40 USD/triệu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* từ cuối 2022 đến 2026 theo bài. Bản gốc nhấn mạnh tiến bộ của stack phục vụ ở các bài 04–09. Định tuyến chuyển lợi ích giá thành biên lợi nhuận nếu giữ được chất lượng.

Rủi ro là tuyến rẻ nhận dần nhiều việc khó. Ví dụ chuyển 40% lưu lượng sang model yếu làm chất lượng reasoning giảm 3–5% mà cả quý không ai phát hiện. Kiểm chất lượng trên lưu lượng thật song song với eval offline.



## Mục tiêu học tập

- Giải thích cascade, dùng model rẻ trước rồi kiểm độ tin cậy để quyết định có chuyển lên model mạnh không.
- Nêu bốn tín hiệu là loại tác vụ, độ dài prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, tương tự embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* với nhóm khó đã biết và độ tin cậy của lượt đầu.
- Tính chi phí kỳ vọng khi chia tuyến theo một tỷ lệ với sai số chất lượng cho phép.
- Nêu cổng kiểm chất lượng online để phát hiện model rẻ bị giao quá phạm vi.

## Vấn đề

Dịch vụ dùng GPT-5 tốn 80.000 USD/tháng. 70% câu là việc đơn giản như hỏi giờ hoặc diễn đạt lại. Model cỡ Haiku giải quyết với khoảng 3% chi phí theo ví dụ. 30% còn lại gồm code, toán và kế hoạch nhiều bước cần model mạnh.

Gửi 70% vào tuyến giá thấp và 30% vào tuyến mạnh có thể giảm khoảng 65% hóa đơn trong ví dụ với chất lượng không đổi. Phần khó là dựng broker giữ chất lượng ở mỗi nhóm tác vụ.

## Khái niệm

### Bốn tín hiệu định tuyến

1. **Phân loại tác vụ:** đơn giản, phức tạp, sinh code, toán, chat. Dùng luật, model nhỏ cỡ Haiku (bài nêu 0,25 USD/triệu token) hoặc embedding với nhóm có nhãn. Đầu ra là tuyến rẻ, cân bằng hoặc mạnh nhất.
2. **Độ dài prompt:** prompt trên 4K token có thể cần model mạnh để giữ mạch, còn dưới 500 token thường có thể thử model nhỏ. Hiệu chuẩn theo tác vụ vì độ dài chỉ là tín hiệu.
3. **Tương tự embedding với mẫu khó:** nếu cosine gần nhóm khó, ví dụ trên 0,88, chuyển thẳng lên model mạnh.
4. **Độ tin cậy lượt đầu:** gọi model rẻ, xem log probability, từ chối hoặc ngôn từ thiếu chắc chắn. Chuyển lên model mạnh khi cần. Bài minh họa thêm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* cho khoảng 10% lưu lượng và tiết kiệm hơn 50% ở phần còn lại. Kiểm độ tin cậy theo chất lượng thực thay vì xem trực tiếp logprob là xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* đáp án đúng.

### Ba mẫu định tuyến

**Định tuyến trước:** phân loại ở đầu. Thêm khoảng 5–10 ms trong ví dụ và tránh chạy lại model.

**Cascade:** thử tuyến rẻ rồi chuyển lên nếu tín hiệu thấp. Độ trễ trung vị khoảng gấp 1,2, yêu cầu chuyển tuyến khoảng gấp hai. Phù hợp khi cần mức sàn chất lượng từ bước kiểm.

**Ensemble:** chạy song song model rẻ và mạnh trên mẫu rồi dùng model chấm thưởng để chọn. Chi phí cao, hữu ích cho thử nghiệm A/B quan trọng của bài.

### Triển khai

Gateway ở bài 19 có phần định tuyến. LiteLLM có cấu hình `router` với fallback và chọn theo phí. Portkey có guard và routing. Kong AI Gateway có plugin định tuyến. OpenRouter cung cấp chợ model và tính năng đề xuất model.

Dự án mở có RouteLLM (LMSYS) và Prompt Mule. Not Diamond là ví dụ sản phẩm thương mại.

### Đường giá năm 2026

| Nhóm model | Cuối 2022 | 2026 | Thay đổi trong ví dụ |
| --- | ---: | ---: | --- |
| Chất lượng cỡ GPT-4 | Khoảng 20 USD/triệu token | Khoảng 0,40 USD/triệu token | Rẻ hơn 50 lần |
| Model dẫn đầu như GPT-5, Claude 4 | — | Khoảng 3–10 USD/triệu token | Phân khúc mới |

Bài quy phần lớn cải thiện cho hiệu quả phục vụ, nối bài 04–09 với giá phía nhà cung cấp. Router giúp ứng dụng hưởng mức giá thấp ở những yêu cầu vẫn đạt chất lượng.

### Rủi ro trôi phân phối

Tuyến rẻ nhận 40%. Sau sáu tháng, người dùng hỏi dài hơn và phức tạp hơn nhưng bộ phân loại vẫn học từ dữ liệu quý I. Chất lượng giảm chậm, dễ bỏ sót cho tới khi thua một benchmark cạnh tranh.

Đặt cổng chất lượng online:

- Tỷ lệ đánh giá tốt/xấu theo tuyến.
- LLM judge tự động trên một mẫu giữ riêng, ví dụ 5% mỗi tuyến.
- Tỷ lệ chuyển tuyến lên. Nếu trên 30% trong ví dụ, model rẻ có thể đang nhận quá nhiều việc khó.
- Tỷ lệ từ chối theo tuyến.

### Số liệu cần nhớ

- Ca định tuyến ở cùng chất lượng trong bài tiết kiệm 20–60%.
- Ước lượng a16z khoảng mười lần mỗi năm với mức năng lực cố định, phụ thuộc phép đo. Nhóm cỡ GPT-4 giảm khoảng 50 lần từ 2022 đến 2026 theo bài.
- Giá cỡ GPT-4 trong ví dụ từ 20 xuống 0,40 USD/triệu token.
- Cascade có độ trễ trung vị khoảng gấp 1,2, lượt chuyển lên cỡ gấp hai, với khoảng 10% lưu lượng bị chuyển trong ca minh họa.

![Ba cách gửi yêu cầu tới model](assets/16-model-routing.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/model-routing/code/main.py) so định tuyến trước, cascade và ensemble trên tải trộn, báo chi phí gộp, suy giảm chất lượng và tỷ lệ chuyển lên. Repo có bản TypeScript [`code/main.ts`](/api/resources/ai-engineering/infrastructure-and-production/model-routing/code/main.ts).

## Đưa vào dự án

[`outputs/skill-router-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/model-routing/outputs/skill-router-plan.md) nhận tải và ngân sách suy giảm chất lượng, đề xuất mẫu định tuyến và tín hiệu.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/model-routing/code/main.py). Với mức sàn độ chính xác nào cascade tốt hơn định tuyến trước?
2. Nhóm doanh nghiệp có 30% câu hỏi phức tạp, nhóm miễn phí có 70% câu đơn giản. Thiết kế cách chia tuyến và chọn số đo online làm cổng.
3. Một tuyến giảm chất lượng 2% nhưng tiết kiệm 40%. Nêu điều kiện sản phẩm để phát hành hoặc giữ lại.
4. Triển khai kiểm độ tin cậy từ logprobs với API/model OpenAI hoặc Anthropic có trả trường phù hợp. Nếu model thiếu logprobs, nêu tín hiệu thay thế. Bạn bắt đầu hiệu chuẩn từ ngưỡng nào?
5. Sau sáu tháng, tỷ lệ chuyển lên tăng từ 8% lên 22%. Chẩn đoán ba nguyên nhân và cách xử lý từng nguyên nhân.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Model routing | Bộ điều phối theo chi phí | Chọn động model cho từng yêu cầu |
| Model cascade | Rẻ trước rồi chuyển lên | Gọi model mạnh nếu tín hiệu của lượt rẻ thấp |
| Pre-route | Phân loại trước | Chọn model bằng classifier trước lượt gọi |
| Ensemble route | Chạy song song và chọn | Chạy nhiều model mà bộ chấm chọn đầu ra |
| Escalation rate | Tỷ lệ chuyển lên | Phần yêu cầu cascade phải gọi model mạnh |
| RouteLLM | Router LMSYS | Thư viện định tuyến mở |
| Not Diamond | Router thương mại | Dịch vụ định tuyến model |
| Drift | Trôi phân phối | Tải đổi nhưng router chưa thích ứng |
| Online quality gate | Cổng kiểm trên tải thật | Lấy mẫu lưu lượng sống để kiểm chất lượng theo tuyến |

## Đọc thêm

- Thực hành định tuyến model năm 2026. [AbhyashSuchi — Model Routing LLM 2026 Best Practices](https://web.archive.org/web/20260413143335/https://abhyashsuchi.in/model-routing-llm-2026-best-practices/)
- Bối cảnh tối ưu suy luận. [Lukas Brunner — Rise of Inference Optimization 2026](https://dev.to/lukas_brunner/the-rise-of-inference-optimization-the-real-llm-infra-trend-shaping-2026-4e4o)
- Bài báo và mã nguồn định tuyến. [RouteLLM paper / code](https://github.com/lm-sys/RouteLLM)
- Tài liệu sản phẩm định tuyến. [Not Diamond — model routing](https://www.notdiamond.ai/)
- Gateway nhiều model với primitive định tuyến. [OpenRouter](https://openrouter.ai/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/batch-apis) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/disaggregated-prefill-decode)
