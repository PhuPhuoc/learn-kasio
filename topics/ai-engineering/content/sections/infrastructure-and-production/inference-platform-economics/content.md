---
schema: 1
id: inference-platform-economics
legacyId: phase-17-infrastructure-and-production/02-inference-platform-economics
title: Kinh tế nền tảng suy luận — Fireworks, Together, Baseten, Modal,
  Replicate và Anyscale
order: 2
numLabel: "02"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, so chi phí mỗi lượt gọi)
prereq: Phase 17 · 01 (Nền tảng LLM được quản lý), Phase 17 · 04 (Bên trong
  engine phục vụ).
summary: Thị trường suy luận năm 2026 chia thành chip chuyên dụng như Groq,
  Cerebras, SambaNova, nền tảng GPU như Baseten, Together, Fireworks, Modal và
  chợ ưu tiên API như Replicate, DeepInfra. Fireworks tăng giá 1 USD/GPU/giờ từ
  01/05/2026 theo bài gốc. Định giá 4 tỷ USD với hơn 10 nghìn tỷ token/ngày minh
  họa cách kinh doanh dựa vào lưu lượng lớn. Baseten huy động 300 triệu USD
  Series E với định giá 5 tỷ USD vào 01/2026.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/02-inference-platform-economics/docs/en.md
---

Fireworks tối ưu độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, Together mở rộng danh mục, Baseten chăm chút tính năng doanh nghiệp, Modal chú trọng trải nghiệm lập trình Python, Replicate mở rộng đa phương thức và Anyscale tập trung Python phân tán. Bài này xây bảng so sánh để trao đổi quyết định với người sáng lập.



## Mục tiêu học tập

- Nêu ba phân khúc (chip chuyên dụng, nền tảng GPU, ưu tiên API) và xếp các nhà cung cấp vào từng nhóm.
- Giải thích vì sao mức giá theo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* hội tụ về đường chi phí của engine phục vụ, trong đó hiệu quả sử dụng phần cứng quan trọng hơn chỉ riêng giá phần cứng.
- Tính chi phí thực mỗi yêu cầu ở ít nhất ba hãng và giải thích khi nào tính theo thời lượng (Baseten, Modal) rẻ hơn tính theo token.
- Chọn nền tảng mặc định cho tải đột biến serverless, thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* cao ổn định, model tinh chỉnh và đa phương thức.

## Vấn đề

Sau khi đánh giá dịch vụ LLM của các hãng đám mây lớn, bạn muốn hãng chuyên hơn. Ví dụ dùng Fireworks cho độ trễ, Together cho danh mục hoặc Baseten cho model tinh chỉnh. Sáu lựa chọn dùng đơn vị khác nhau. Fireworks tính USD/triệu token, Baseten USD/phút, Modal USD/giây, Replicate USD/lượt dự đoán. Cần mô hình hóa tải để so được.

Fireworks dùng engine FireAttention riêng trên GPU chia sẻ. Giá theo token phản ánh đường cong sử dụng tài nguyên. Baseten cho Truss và GPU chuyên dụng, giá theo phút phản ánh việc giữ riêng năng lực. Modal cung cấp serverless Python, tính theo giây với tải nhỏ có thể khởi động nguội dưới một giây. Cùng một phản hồi LLM nhưng có các hàm chi phí khác nhau.

Bài mô hình hóa sáu hãng để xem mỗi hãng phù hợp trong điều kiện nào.

## Khái niệm

### Ba phân khúc

**Chip chuyên dụng.** Groq (LPU), Cerebras (WSE), SambaNova (RDU). Decode thường nhanh gấp 5–10 lần cụm GPU trên cùng model theo bài. Giá token cao hơn, chẳng hạn Groq khoảng 0,99 USD/triệu token Llama 70B vào cuối 2025. Độ trễ thấp phù hợp tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thoại và dịch thời gian thực.

**Nền tảng GPU.** Baseten, Together, Fireworks, Modal và Anyscale. Dùng NVIDIA (H100, H200, B200 trong bối cảnh 2026) hoặc đôi khi AMD. Nhóm nằm giữa thuê GPU thô như RunPod, Lambda và dịch vụ quản lý của hãng lớn như Bedrock.

**Chợ ưu tiên API.** Replicate, DeepInfra, OpenRouter và Fal. Danh mục rộng, trả theo lượt hoặc giây, ưu tiên thời gian đến lời gọi đầu tiên.

### Fireworks — Nền tảng GPU tối ưu độ trễ

- FireAttention là engine riêng, được hãng quảng bá độ trễ thấp hơn vLLM khoảng bốn lần trên cấu hình tương đương.
- Tải phi tương tác dùng gói batch *(chú thích: nhóm mẫu xử lý cùng lúc)* có giá khoảng 50% của serverless.
- Phục vụ model tinh chỉnh cùng giá model cơ sở, khác các hãng tính thêm phí cho LoRA.
- Tăng giá thuê GPU theo nhu cầu 1 USD/giờ từ 01/05/2026 theo bài. Lưu lượng lớn có thể thương lượng.
- Tín hiệu kinh doanh là định giá 4 tỷ USD và xử lý hơn 10 nghìn tỷ token/ngày.

### Together — Tối ưu độ rộng danh mục

- Hơn 200 model, đưa bản phát hành mã nguồn mở lên sau vài ngày.
- Theo ví dụ, rẻ hơn Replicate 50–70% trên LLM tương đương. «AI Native Cloud» đặt trọng tâm vào lưu lượng và danh mục.
- Một API cho suy luận, tinh chỉnh và huấn luyện.

### Baseten — Tối ưu vận hành doanh nghiệp

- Truss đóng gói model, dependency, secret và cấu hình phục vụ trong một manifest.
- GPU từ T4 tới B200. Tính theo phút và có cơ chế giảm khởi động nguội.
- SOC 2 Type II và sẵn sàng cho tải HIPAA trong phạm vi phù hợp. Thường được cân nhắc ở fintech và y tế.
- Định giá 5 tỷ USD, Series E tháng 01/2026 huy động 300 triệu USD từ CapitalG, IVP và NVIDIA.

### Modal — Tối ưu quy trình Python

- Viết hạ tầng bằng Python. Gắn decorator `@modal.function(gpu="A100")` cho hàm và triển khai bằng một lệnh.
- Tính theo giây. Khởi động nguội khoảng 2–4 giây với cơ chế làm ấm trước, dưới một giây cho model nhỏ theo bài.
- Series B năm 2025 huy động 87 triệu USD, định giá 1,1 tỷ USD. Bài gốc dẫn mức đánh giá trải nghiệm lập trình rất cao trong khảo sát độc lập.

### Replicate — Độ rộng đa phương thức

- Tính theo lượt dự đoán, là lựa chọn thường dùng cho model ảnh, video và âm thanh.
- Hệ tích hợp có Zapier, Vercel và plugin CMS.
- Giá token LLM kém cạnh tranh hơn nhưng có nhiều lựa chọn đa phương thức.

### Anyscale — Tích hợp Ray

- Xây trên Ray. RayTurbo là engine suy luận riêng cạnh tranh với vLLM.
- Hợp tải Python phân tán mà bước suy luận là một nút trong đồ thị lớn hơn.
- Cung cấp cụm Ray được quản lý và tích hợp Ray AIR, Ray Serve.

### Tính theo token hay theo thời lượng

Tính theo token hợp tải đột biến có thể chấp nhận độ trễ, với phí phản ánh lượng thực dùng. Tính theo phút hợp khi mức sử dụng cao, dự đoán được và GPU chạy gần bão hòa.

Quy tắc ước lượng trong bài là trên khoảng 30% mức sử dụng duy trì của GPU chuyên dụng, Baseten hoặc Modal tính theo thời lượng bắt đầu rẻ hơn Fireworks hoặc Together tính theo token. Dưới ngưỡng đó, gói token tránh phí cho phần GPU rảnh.

### Lợi thế của engine tùy chỉnh

FireAttention, RayTurbo và stack Baseten được giới thiệu là engine tùy chỉnh ở lớp trên vLLM và SGLang. Đọc các tuyên bố này cùng phép đo. Bài ước lượng vLLM và SGLang chiếm khoảng 80% hạ tầng suy luận mã nguồn mở sản xuất, còn khác biệt giữa nền tảng thường nằm ở trải nghiệm lập trình, khả năng quy thuộc chi phí và SLA.

### Số liệu cần nhớ

- Fireworks tăng giá thuê GPU 1 USD/giờ từ 01/05/2026 theo bài.
- Fireworks tiếp thị độ trễ thấp hơn vLLM bốn lần với cấu hình tương đương.
- Together rẻ hơn Replicate 50–70% trên LLM trong so sánh của bài.
- Baseten định giá 5 tỷ USD, Series E 300 triệu USD tháng 01/2026.
- Modal định giá 1,1 tỷ USD ở Series B năm 2025.
- Ước lượng hòa vốn tính theo thời lượng quanh mức sử dụng duy trì 30%.

![Thị trường suy luận theo phần cứng và cách tính phí](assets/02-inference-platform-economics.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/inference-platform-economics/code/main.py) so sáu hãng trên tải tổng hợp, quy giá về USD/ngày và USD/triệu token hiệu dụng. Chạy để tìm điểm giao giữa tính theo token và theo phút.

## Đưa vào dự án

[`outputs/skill-inference-platform-picker.md`](/api/resources/ai-engineering/infrastructure-and-production/inference-platform-economics/outputs/skill-inference-platform-picker.md) nhận hồ sơ tải, SLA và ngân sách, rồi chọn nền tảng chính và phương án đứng thứ hai.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/inference-platform-economics/code/main.py). Với mô hình 70B trên một H100, ở mức sử dụng duy trì nào Baseten tính theo phút rẻ hơn Fireworks tính theo token? Tự suy ra điểm giao và so với quy tắc ước lượng.
2. Sản phẩm cần tạo ảnh, chat và chép lời. Chọn nền tảng cho từng phương thức và nêu mẫu gateway hợp nhất các nền tảng.
3. Fireworks tăng 1 USD/giờ cho model chính. Mô hình hóa tổng chi phí nếu chuyển 40% lưu lượng sang gói batch giảm 50%.
4. Khách hàng chịu quản lý yêu cầu SOC 2 Type II, HIPAA và GPU chuyên dụng. Nêu ba nền tảng khả thi và chọn nền tảng tốt nhất về FinOps.
5. So chi phí mỗi 1.000 lượt dự đoán Llama 3.1 70B trên Fireworks serverless, Together theo nhu cầu, Baseten chuyên dụng và API Replicate. Hãng nào rẻ nhất ở 10 lượt/ngày và 10.000 lượt/ngày?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Custom silicon | Chip ngoài GPU | Groq LPU, Cerebras WSE và SambaNova RDU tối ưu decode |
| FireAttention | Engine của Fireworks | Kernel attention tùy chỉnh được quảng bá có độ trễ thấp hơn vLLM |
| Truss | Định dạng Baseten | Manifest đóng gói dependency, secret và cấu hình phục vụ |
| Per-token | Giá API | Trả theo token, tránh trả cho GPU rảnh |
| Per-minute | Giá chuyên dụng | Trả theo thời gian GPU được cấp, có lợi khi dùng nhiều |
| Per-prediction | Giá Replicate | Trả theo lượt gọi, thường gặp cho ảnh và video |
| RayTurbo | Engine Anyscale | Suy luận riêng trên Ray, cạnh tranh với vLLM |
| Batch tier | Giảm 50% | Hàng đợi phi tương tác giá giảm, như ở Fireworks và OpenAI |
| Fine-tuned at base rate | LoRA trên Fireworks | Lượt phục vụ model tinh chỉnh LoRA tính theo giá model cơ sở |

## Đọc thêm

- Giá token, batch và thuê GPU. [Fireworks Pricing](https://fireworks.ai/pricing)
- Giá theo phút, năng lực cam kết và gói doanh nghiệp. [Baseten Pricing](https://www.baseten.co/pricing/)
- Giá GPU theo giây và gói miễn phí. [Modal Pricing](https://modal.com/pricing)
- Danh mục model và giá token. [Together AI Pricing](https://www.together.ai/pricing)
- Giá RayTurbo và cụm Ray được quản lý. [Anyscale Pricing](https://www.anyscale.com/pricing)
- Đánh giá đối chiếu các nền tảng. [Northflank — Fireworks AI Alternatives](https://northflank.com/blog/7-best-fireworks-ai-alternatives-for-inference)
- Bức tranh các nhà cung cấp. [Infrabase — AI Inference API Providers 2026](https://infrabase.ai/blog/ai-inference-api-providers-compared)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/managed-llm-platforms) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/gpu-autoscaling-kubernetes)
