---
schema: 1
id: shadow-canary-progressive
legacyId: phase-17-infrastructure-and-production/20-shadow-canary-progressive
title: Lưu lượng shadow, canary và triển khai tăng dần cho LLM
order: 20
numLabel: "20"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng các nấc canary), có demo TypeScript đi kèm
prereq: Phase 17 · 13 (Observability), Phase 17 · 21 (A/B testing).
summary: Rollout LLM phải xử lý lỗi nhiều dạng, tín hiệu đến muộn và chất lượng
  khó bao quát bằng unit test. Trình tự của bài là shadow, canary và tùy trường
  hợp A/B. Shadow sao chép yêu cầu sản xuất tới ứng viên để so log. Canary
  chuyển dần 10% → 25% → 50% → 75% → 100% với cổng ở mỗi bước. Theo dõi phân vị
  độ trễ, chi phí/yêu cầu, lỗi và từ chối, phân phối độ dài và phản hồi người
  dùng. A/B dùng khi cần so hai lựa chọn đã đạt mức ổn định.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md
---

Kết quả có thể dao động trên cùng input. Bài dẫn biến thiên độ chính xác tới 15% do phép cộng dấu phẩy động trên GPU, thay đổi batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và sampling. Model tốt hơn 20% có thể tốn gấp ba mỗi lượt. Giữ chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* trong cấu hình có cờ, ghim model theo digest để khôi phục bằng đổi cờ, ngưỡng và phiên bản trong vài giây.



## Mục tiêu học tập

- Phân biệt so ngầm với shadow, chuyển lưu lượng thật bằng canary và thử nghiệm A/B sau khi xác nhận ổn định.
- Nêu năm chỉ số canary riêng cho LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.
- Giải thích biến thiên LLM làm thay đổi cách định nghĩa «ổn định» trong rollout.
- Thiết kế rollback qua chính sách chạy trong vài giây.

## Vấn đề

Model mới tăng ba điểm độ chính xác offline nên được bật toàn bộ. Sau 24 giờ, phí tăng 40%, phản hồi tiêu cực tăng 8%, có ba ticket về câu trả lời lạ. Tái triển khai để quay lại tốn ba giờ.

Shadow có thể thấy phí tăng trước khi trả kết quả người dùng. Canary có thể dừng ở 10% khi phản hồi xấu tăng. Đổi cờ chính sách giúp khôi phục trong khoảng 30 giây ở kiến trúc đã chuẩn bị. Các bước bổ sung khoảng trống giữa eval offline và trải nghiệm thực tế.

## Khái niệm

### Chế độ shadow

Ứng viên nhận bản sao yêu cầu sản xuất. Hệ ghi đầu ra và vẫn trả kết quả model hiện hành cho người dùng. Với tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* có công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* ghi, cô lập hoặc mô phỏng công cụ trong nhánh shadow để tránh hiệu ứng phụ. Thu:

- Nội dung đầu ra để so với model hiện hành, có áp chính sách dữ liệu.
- Số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và chênh phí.
- Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.
- Lỗi và từ chối.

Shadow thấy phí tăng, độ dài bất thường, lỗi rõ và thay đổi từ chối. Nó chưa đo được người dùng phản ứng với chất lượng của model mà họ chưa thấy.

### Rollout canary

Ví dụ các nấc 1% → 10% → 25% → 50% → 75% → 100%. Mỗi bước kiểm năm chỉ số:

1. **Phân vị độ trễ:** P50, P95, P99. Ngưỡng ví dụ P99 canary vượt 1,5 lần baseline.
2. **Phí mỗi yêu cầu:** chi phí tổng hợp của nhóm. Vi phạm nếu tăng trên 20%.
3. **Lỗi hoặc từ chối:** đo 5xx và từ chối tường minh, ví dụ vi phạm ở gấp hai baseline.
4. **Độ dài đầu ra:** trung bình và P99, phát hiện dịch chuyển phân phối.
5. **Phản hồi người dùng:** thumbs-down và ticket, ví dụ vi phạm ở gấp 1,5 baseline.

### Biến thiên do tính phi tất định

Đầu vào giống nhau có thể sinh đầu ra khác:

- Phép cộng dấu phẩy động trên GPU không kết hợp tuyệt đối. Thứ tự reduction có thể thay theo batch.
- Cùng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* ở batch 128 và batch 16 đi qua đường kernel khác.
- Sampling khi temperature trên 0 thêm ngẫu nhiên.

Bài dẫn biến thiên độ chính xác tới 15% qua lượt trên cùng eval. Ổn định nghĩa là các chỉ số trong dải dao động dự kiến. Chọn ngưỡng vượt mức nhiễu quan sát.

### Chi phí thay đổi theo model

Model tăng chất lượng 20% có thể làm phí mỗi lượt gấp ba. Phí/yêu cầu là cổng canary vì unit economics có thể vượt ngân sách dù eval tăng.

### Rollback nhanh

- **Cờ chính sách:** đổi phần trăm lưu lượng trong cấu hình, hiệu lực trong vài giây.
- **Ghim model:** dùng digest registry để phiên bản đang chạy ổn định qua cập nhật.
- **Quay lại:** đổi cờ, khôi phục ngưỡng liên quan và ghim digest cũ. Kiểm tra đường khôi phục trước khi rollout nếu hiện tại cần triển khai lại để quay về.

### Công cụ

**Argo Rollouts hoặc Flagger** quản lý triển khai tăng dần trên Kubernetes, tích hợp Istio hoặc Linkerd.

**Istio weighted routing** phân phối theo trọng số ở service mesh.

**KServe và Seldon Core** có primitive canary cho model serving.

**Feature flag** như LaunchDarkly, Flagsmith, Unleash đổi chính sách mà không tái triển khai.

### Nhịp đọc số liệu

Kiểm cổng mỗi 5–15 phút tùy lưu lượng. Ở 1.000 yêu cầu/phút, chia 1% được 10 yêu cầu/phút hay 50–150 mẫu mỗi cửa sổ. Dải đó hữu ích cho tín hiệu độ trễ sơ bộ nhưng nhiễu cho phản hồi người dùng hoặc P99. Chia 10% có khoảng mười lần mẫu. Mỗi bước cần dừng đủ lâu để tích lũy mẫu theo chỉ số.

### Bước A/B tùy trường hợp

Nếu model khác đáng kể về hành vi, phí hoặc giọng điệu, sau khi qua canary có thể A/B ở mức 50%. Nếu chỉ là phiên bản cải thiện theo cổng đã thống nhất, chuyển 100% khi vượt mọi điều kiện.

### Số liệu cần nhớ

- Nấc ví dụ 1%, 10%, 25%, 50%, 75%, 100%.
- Bài dẫn độ dao động tới 15% trên tập giống nhau.
- Năm nhóm chỉ số là trễ, phí, lỗi/từ chối, độ dài và phản hồi.
- Ngưỡng ví dụ phí tăng trên 20% so baseline.
- Đường rollback bằng cờ và digest có thể trong vài giây.

![Cổng phát hành từ shadow tới toàn bộ lưu lượng](assets/20-shadow-canary-progressive.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/shadow-canary-progressive/code/main.py) mô phỏng rollout và chèn suy giảm chất lượng/chi phí, rồi báo nấc dừng cùng cổng đã kích hoạt. Repo có bản TypeScript [`code/main.ts`](/api/resources/ai-engineering/infrastructure-and-production/shadow-canary-progressive/code/main.ts).

## Đưa vào dự án

[`outputs/skill-rollout-runbook.md`](/api/resources/ai-engineering/infrastructure-and-production/shadow-canary-progressive/outputs/skill-rollout-runbook.md) nhận ứng viên, baseline và mức rủi ro chấp nhận được, tạo kế hoạch từ shadow, qua canary đến 100%.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/shadow-canary-progressive/code/main.py), tiêm mức phí tăng 25%. Canary dừng ở nấc nào?
2. Model mới tăng độ chính xác offline 3% và phí/yêu cầu tăng 18%. Viết điều kiện để phát hành và điều kiện để giữ lại.
3. Thiết kế rollback đầu cuối dưới 60 giây. Liệt kê hạ tầng phải có.
4. Eval có dao động ±7%. Thiết kế cổng canary để tránh báo giả. Chọn hệ số cụ thể và giải thích.
5. Shadow phát hiện phí tăng 40% trước canary. Viết luật cảnh báo cho chế độ shadow.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Shadow mode | Gửi bản sao tới ứng viên | So kết quả và số đo trước khi trả đầu ra ứng viên |
| Canary | Chuyển lưu lượng dần | Cho một phần người dùng dùng ứng viên và kiểm cổng |
| Gates | Cổng rollout | Ngưỡng số liệu chặn tăng lưu lượng |
| Non-determinism | Dao động LLM | Kết quả giữa các lần có thể khác trên cùng input |
| Policy flag | Cờ chính sách | Khôi phục hoặc đổi tỷ lệ qua cấu hình |
| Model pin | Digest model | Tham chiếu bất biến tới phiên bản |
| Argo Rollouts | Progressive delivery K8s | Controller cho canary và rollback |
| KServe | Suy luận trên K8s | Phục vụ model có primitive canary |
| Istio weighted | Chia theo trọng số | Chọn tỷ lệ lưu lượng ở service mesh |

## Đọc thêm

- Cách phát hành LLM bằng shadow, canary và A/B. [TianPan — Releasing AI Features Without Breaking Production](https://tianpan.co/blog/2026-04-09-llm-gradual-rollout-shadow-canary-ab-testing)
- Bốn chiến lược triển khai model có kiểm soát. [MarkTechPost — Safely Deploying ML Models](https://www.marktechpost.com/2026/03/21/safely-deploying-ml-models-to-production-four-controlled-strategies-a-b-canary-interleaved-shadow-testing/)
- Các mẫu triển khai LLM nâng cao. [APXML — Advanced LLM Deployment Patterns](https://apxml.com/courses/mlops-for-large-models-llmops/chapter-4-llm-deployment-serving-optimization/advanced-llm-deployment-patterns)
- Tài liệu Argo Rollouts. [Argo Rollouts docs](https://argo-rollouts.readthedocs.io/)
- Tài liệu Flagger. [Flagger docs](https://docs.flagger.app/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/ai-gateways) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/ab-testing-llm-features)
