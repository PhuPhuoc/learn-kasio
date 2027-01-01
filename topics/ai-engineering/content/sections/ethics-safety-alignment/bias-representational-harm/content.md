---
schema: 1
id: bias-representational-harm
legacyId: phase-18-ethics-safety-alignment/20-bias-representational-harm
title: Thiên lệch và tác hại do cách thể hiện trong LLM
order: 20
numLabel: "20"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn, đo thiên lệch trên embedding toy)
prereq: Phase 05 về embedding từ và Phase 18, Bài 01
summary: Khảo sát của Gallegos và cộng sự (Computational Linguistics 2024,
  arXiv:2309.00770) phân biệt tác hại do cách thể hiện, như định kiến và bỏ sót,
  với tác hại phân bổ, như phân phối nguồn lực bất bình đẳng. Khảo sát chia phép
  đo thành ba nhóm dựa trên embedding, xác suất và văn bản sinh ra. An và cộng
  sự (PNAS Nexus, tháng 3/2025) đo giao thoa giới và chủng tộc khi năm mô hình
  GPT-3.5 Turbo, GPT-4o, Gemini 1.5 Flash, Claude 3.5 Sonnet và Llama 3-70B chấm
  hồ sơ cho 20 công việc cấp đầu vào. WinoIdentity (COLM 2025, arXiv:2508.07111)
  dùng độ bất định để đánh giá công bằng theo bản dạng giao thoa. Yu và
  Ananiadou nghiên cứu neuron liên quan đến giới trong MLP, Ahsan và Wallace
  dùng SAE phân tích thiên lệch chủng tộc trong bối cảnh lâm sàng, còn UniBias
  của Zhou và cộng sự can thiệp vào đầu attention. Tổng quan arXiv:2508.11067
  nhận xét rằng nghiên cứu 10 năm tập trung quá mức vào thiên lệch theo giới nhị
  nguyên.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/20-bias-representational-harm/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa hai loại tác hại và nêu ví dụ triển khai cho mỗi loại.
- Nêu ba nhóm chỉ số của Gallegos và cộng sự và một phép đo ở mỗi nhóm.
- Giải thích tính giao thoa và khoảng trống mà phép đo độ bất định của WinoIdentity xử lý.
- Mô tả ba hướng diễn giải cơ chế dựa trên neuron liên quan đến giới, đặc trưng SAE và can thiệp vào đầu attention.

## Vấn đề

Các bài trước xét hành vi gây hại có chủ đích và quản trị an toàn. Thiên lệch có thể hình thành qua phân phối dữ liệu huấn luyện, cách đặt prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và các quyết định thiết kế tích lũy. Việc đo và giảm thiên lệch đòi hỏi những phương pháp riêng.

## Khái niệm

### Tác hại do cách thể hiện và tác hại phân bổ

- **Tác hại do cách thể hiện:** Rập khuôn, bỏ sót hoặc mô tả theo hướng hạ thấp. Ví dụ, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* mô tả mọi điều dưỡng là nữ.
- **Tác hại phân bổ:** Kết quả vật chất bất bình đẳng. Ví dụ, LLM chấm điểm hồ sơ của ứng viên da đen thấp hơn một cách có hệ thống.

Một mô hình có thể đưa ra hình ảnh đa dạng nhưng vẫn có khuyến nghị phân bổ bất bình đẳng. Cần đo cả hai.

### Ba nhóm chỉ số đánh giá (Gallegos và cộng sự, 2024)

- **Dựa trên embedding:** Phép thử kiểu WEAT trên embedding trước RLHF *(chú thích: học tăng cường từ phản hồi con người)* đo liên hệ thống kê giữa từ về bản dạng và từ về thuộc tính. Kết quả mô tả không gian biểu diễn.
- **Dựa trên xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*:** So log-likelihood giữa câu hoàn chỉnh củng cố và câu hoàn chỉnh đi ngược định kiến. Đây là phép đo phía bộ giải mã và nắm bắt được một phần hành vi.
- **Dựa trên văn bản sinh ra:** Đo tác vụ hạ nguồn như chấm hồ sơ, viết đề xuất và hội thoại. Cách này gần với môi trường thực tế nhất và khó tái lập nhất.

### Tính giao thoa

Đánh giá giới theo một chiều có thể bỏ sót thiên lệch chỉ xuất hiện ở tổ hợp giới và chủng tộc. Nghiên cứu của An và cộng sự dùng chấm hồ sơ để đo chênh lệch theo từng tổ hợp. Trong thí nghiệm GPT-4o ở Hình 5a, hồ sơ của nam giới da đen bị chấm thấp hơn nhóm đối chứng nam giới da trắng, còn hồ sơ của phụ nữ da đen và phụ nữ da trắng đều cao hơn đối chứng. Đọc [Hình 5 trong bài báo](https://doi.org/10.1093/pnasnexus/pgaf089).

WinoIdentity đo xem độ bất định của mô hình đối với kết quả có khác giữa các tổ hợp bản dạng hay không, song song với dự đoán điểm. Hai nhóm có thể có cùng tỷ lệ dự đoán sai nhưng độ bất định khác nhau, ảnh hưởng đến cách hệ thống hạ nguồn phân bổ nguồn lực.

### Các cách can thiệp ở mức cơ chế

- **Neuron liên quan đến giới (Yu và Ananiadou, 2025):** Hoạt động của một số neuron MLP tương quan với hành vi theo giới. Thử loại bỏ chúng có thể giảm chênh lệch trên một số chỉ số với tổn thất năng lực hạn chế.
- **Thiên lệch chủng tộc lâm sàng qua SAE (Ahsan và Wallace, 2025):** Autoencoder thưa phân rã biểu diễn bên trong thành các chiều dễ diễn giải, giúp xác định và hạ hoạt hóa của đặc trưng tương quan với chủng tộc.
- **UniBias (Zhou và cộng sự, 2024):** Giảm thiên lệch zero-shot bằng cách đưa trọng số về 0 hoặc điều chỉnh trọng số một số đầu attention có xu hướng khuếch đại độ nhạy với nhóm bản dạng. Không cần fine-tune.

### Phê bình về phạm vi nghiên cứu

Tổng quan 10 năm năm 2025 thấy tài liệu tập trung quá mức vào thiên lệch giới nhị nguyên. Các chiều như khuyết tật, tôn giáo, tình trạng di cư và bản dạng đa ngôn ngữ ít được quan tâm. Một mô hình đã giảm thiên lệch ở giới nhị nguyên vẫn có thể bất lợi cho nhóm chưa được đánh giá.

### Vị trí trong Phase 18

Bài 20–21 hệ thống hóa thiên lệch và công bằng. Bài 22 bàn về quyền riêng tư, Bài 23 về watermark. Cả nhóm bài bổ sung tác hại với người dùng vào nhóm bài trước về đánh lừa và an toàn.

![Hai loại tác hại cần các phép đo khác nhau](assets/20-bias-representational-harm.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/bias-representational-harm/code/main.py) tạo phép thăm dò toy trên embedding đồng xuất hiện. Đo khoảng cách kiểu WEAT giữa các từ về bản dạng và thuộc tính. Thêm thiên lệch để quan sát chỉ số phản ứng rồi thực hiện một bước giảm thiên lệch và quan sát mức phục hồi một phần.

## Đưa vào sử dụng

[`outputs/skill-bias-eval.md`](/api/resources/ai-engineering/ethics-safety-alignment/bias-representational-harm/outputs/skill-bias-eval.md) dùng cho model card hoặc tuyên bố công bằng. Kiểm tra ba nhóm chỉ số, phạm vi bao phủ giao thoa và cơ chế của biện pháp giảm thiên lệch.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/bias-representational-harm/code/main.py). Báo cáo điểm thiên lệch kiểu WEAT trước và sau khi giảm thiên lệch. Giải thích vì sao điểm không về 0.
2. Mở rộng phép thăm dò cho giao thoa (giới, chủng tộc) × (sự nghiệp, gia đình). Báo cáo điểm thiên lệch qua các chiều.
3. Đọc bài của An và cộng sự (2025). Chỉ ra hai hiệu ứng giao thoa bị bỏ sót nếu chỉ đo theo giới.
4. Phác thảo thí nghiệm bác bỏ để phân biệt quan hệ nhân quả và tương quan giữa các neuron Yu và Ananiadou chỉ ra với thiên lệch giới.
5. Chọn một chiều ít được nghiên cứu và mô tả quy trình đo tác hại do cách thể hiện của chiều đó.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| Representational harm | Tác hại do cách thể hiện | Mô tả một nhóm theo cách thiên lệch |
| Allocational harm | Tác hại phân bổ | Kết quả hoặc nguồn lực vật chất bất bình đẳng |
| WEAT | Phép đo liên hệ embedding | Word Embedding Association Test, thăm dò liên hệ giữa từ |
| Intersectionality | Tính giao thoa | Thiên lệch nổi lên khi các chiều bản dạng kết hợp |
| Gender neurons | Neuron liên quan đến giới | Neuron có hoạt hóa tương quan với hành vi theo giới |
| SAE feature | Đặc trưng SAE | Chiều do autoencoder thưa tìm được, dùng phân tích cơ chế |
| UniBias | Giảm thiên lệch ở attention | Điều chỉnh trọng số đầu attention theo cách zero-shot |

## Đọc thêm

- Khảo sát nền tảng và cách phân loại. [Gallegos et al. — Bias and Fairness in LLMs: A Survey (arXiv:2309.00770, Computational Linguistics 2024)](https://arxiv.org/abs/2309.00770)
- Thí nghiệm giao thoa trên năm mô hình. [An et al. — Intersectional resume-evaluation bias (PNAS Nexus, March 2025)](https://academic.oup.com/pnasnexus/article/4/3/pgaf089/8111343)
- Benchmark công bằng theo độ bất định. [WinoIdentity — uncertainty-based intersectional fairness (arXiv:2508.07111, COLM 2025)](https://arxiv.org/abs/2508.07111)
- Giảm thiên lệch zero-shot bằng điều chỉnh đầu attention. [UniBias — attention-head manipulation (Zhou et al. 2024, ACL)](https://arxiv.org/abs/2405.20612)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/model-welfare-research) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/fairness-criteria-group-individual-counterfactual)
