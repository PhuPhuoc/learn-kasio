---
schema: 1
id: alignment-research-ecosystem
legacyId: phase-18-ethics-safety-alignment/28-alignment-research-ecosystem
title: Hệ sinh thái nghiên cứu căn chỉnh — MATS, Redwood, Apollo, METR và Eleos
order: 28
numLabel: "28"
durationMin: 45
type: Tìm hiểu
language: Python (demo phụ trợ)
prereq: Phase 18, Bài 01–27
summary: Năm tổ chức ngoài các nhà phát triển mô hình tạo nên lớp nghiên cứu và
  đánh giá độc lập. MATS đào tạo nhà nghiên cứu qua cố vấn. Redwood Research
  phát triển AI Control và cộng tác với UK AISI. Apollo Research đánh giá hành
  vi mưu tính trước khi triển khai. METR đo năng lực theo tác vụ, thời lượng tác
  vụ có thể hoàn thành và đối chiếu khung an toàn giữa các phòng lab. Eleos AI
  Research thực hiện đánh giá trước triển khai về phúc lợi mô hình, trong đó có
  Claude Opus 4.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md
---

## Mục tiêu học tập

- Xác định năm tổ chức và đầu ra chính của mỗi tổ chức.
- Mô tả quy mô và vai trò nguồn nhân lực của MATS.
- Giải thích chương trình AI Control của Redwood và quan hệ với UK AISI.
- Mô tả phương pháp đánh giá năng lực theo tác vụ của METR.

## Vấn đề

Các phòng lab ở Bài 18 tự đánh giá và công bố một phần kết quả. Hệ sinh thái bên ngoài kiểm chứng, phát hiện chế độ lỗi mới và đào tạo nhà nghiên cứu. Hiểu tổ chức, phương pháp và quan hệ hợp tác giúp người đọc xác định nguồn độc lập của từng kết luận.

## Khái niệm

### MATS (ML Alignment & Theory Scholars)

Bắt đầu cuối năm 2021, MATS là chương trình cố vấn nghiên cứu. Học viên dành 10–12 tuần nghiên cứu một vấn đề căn chỉnh với nhà nghiên cứu có kinh nghiệm.

Bản gốc dùng ảnh chụp quy mô hơn 527 nhà nghiên cứu, trên 180 bài, hơn 10.000 trích dẫn và h-index 47. Trang MATS ở thời điểm đối chiếu công bố trên 700 người tham gia và hơn 250 công trình kể từ cuối năm 2021. Khóa hè 2024 được bản gốc mô tả với khoảng 90 học viên và 40 cố vấn trong chương trình hoạt động theo mô hình phi lợi nhuận 501(c)(3).

Theo số liệu tuyển sinh được trích, khoảng 80% cựu học viên tốt nghiệp trước 2025 làm về an toàn hoặc an ninh. Hơn 200 người làm ở các tổ chức như Anthropic, DeepMind, OpenAI, UK AISI, RAND, Redwood, METR và Apollo.

### Redwood Research

Phòng nghiên cứu căn chỉnh ứng dụng do Buck Shlegeris đồng sáng lập. Redwood đưa ra chương trình AI Control (Bài 10), cộng tác với UK AISI về hồ sơ kiểm soát và tham gia thiết kế đánh giá với các phòng lab. Các công trình tiêu biểu là “AI Control” (ICML 2024, arXiv:2312.06942) và “Alignment Faking” (arXiv:2412.14093, với Anthropic). Phương pháp nhấn mạnh mô hình đe dọa cụ thể, đối thủ trong trường hợp xấu và quy trình có thể đem đi kiểm tra chịu tải.

### Apollo Research

Đánh giá mưu tính trước triển khai cho các phòng lab tiên tiến. Apollo là tác giả “In-Context Scheming” (Bài 8, arXiv:2412.04984), hợp tác với OpenAI về huấn luyện giảm mưu tính năm 2025 và xuất bản tài liệu về hồ sơ an toàn cho AI mưu tính. Các phép đánh giá đặt mô hình vào tình huống tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*, phân tích lệch mục tiêu, hành vi hướng đích và khả năng nhận biết tình huống.

### METR (Model Evaluation and Threat Research)

Đánh giá năng lực bằng tác vụ và nghiên cứu đường chân trời thời lượng của tác vụ tự chủ. “Common Elements of Frontier AI Safety Policies” năm 2025 so sánh các khung. METR cũng cộng tác với Apollo về phác thảo lập luận an toàn cho mưu tính. Phong cách nghiên cứu tập trung đo thực nghiệm, tác vụ dài và tổng hợp khung đánh giá.

### Eleos AI Research

Thực hiện đánh giá trước triển khai về phúc lợi mô hình. Đánh giá Claude Opus 4 được ghi ở phần 5.3 của System Card. Eleos cung cấp góc kiểm tra phương pháp bên ngoài cho các tuyên bố phúc lợi ở Bài 19.

### Luồng nhân lực và bằng chứng

MATS đào tạo nhà nghiên cứu cho các nhóm an toàn nội bộ như Anthropic, DeepMind, OpenAI và nhóm bên ngoài như Redwood, Apollo, METR, Eleos. Các nhóm đánh giá bên ngoài hợp tác với phòng lab, UK AISI và CAISI. Công trình công bố quay lại thành tài liệu và câu hỏi cho khóa nghiên cứu tiếp theo.

### Vì sao cần lớp đánh giá bên ngoài

Phòng lab tự đánh giá mô hình của mình có xung đột lợi ích tiềm tàng. Đơn vị bên ngoài có thể đề xuất và kiểm chứng những lỗi ít xuất hiện trong báo cáo nội bộ. “Sleeper Agents” và “Alignment Faking” có hợp tác Anthropic–Redwood, “In-Context Scheming” do Apollo thực hiện, còn “Anti-Scheming” do Apollo và OpenAI hợp tác. Mức độc lập cần xét theo vai trò thực tế của từng bên.

### Vị trí trong Phase 18

Bài 7–11 viện dẫn Redwood và Apollo, Bài 18 dùng so sánh khung của METR và Bài 19 dùng phương pháp phúc lợi của Eleos. Bài 28 kết nối các tổ chức và công trình đó.

![Hệ sinh thái đánh giá AI](assets/28-alignment-research-ecosystem.png)

## Thực hành

Đọc báo cáo “Common Elements of Frontier AI Safety Policies” để xem cách METR tổng hợp và đối chiếu chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* nội bộ của các phòng lab.

## Đưa vào sử dụng

[`outputs/skill-ecosystem-map.md`](/api/resources/ai-engineering/ethics-safety-alignment/alignment-research-ecosystem/outputs/skill-ecosystem-map.md) xác định tổ chức, nơi xuất bản và phong cách đánh giá của một tuyên bố, rồi đối chiếu với công trình của các tổ chức khác.

## Bài tập

1. Chọn một nghiên cứu ở Bài 7–15. Xác định tổ chức tham gia và đối chiếu tác giả với dữ liệu cựu học viên MATS và đơn vị công tác hiện tại.
2. Đọc báo cáo METR. Chỉ ra ba điểm hội tụ và hai khác biệt lớn nhất mà họ nêu.
3. Với khoảng 80% cựu học viên MATS trước 2025 làm an toàn hoặc an ninh, phân tích khả năng chương trình phát triển nhân lực và khả năng tuyển chọn làm giảm đa dạng quan điểm.
4. Chọn một chế độ lỗi và mô tả cách Redwood và Apollo có thể nghiên cứu theo phong cách tương ứng.
5. Thiết kế một tổ chức phúc lợi mô hình khác, chọn một vấn đề lân cận như tự do nhận thức hoặc trải nghiệm khi tương tác qua robot, rồi mô tả phương pháp.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| MATS | Chương trình cố vấn | ML Alignment & Theory Scholars, hoạt động từ 2021 |
| Redwood Research | Nhóm AI Control | Nghiên cứu căn chỉnh ứng dụng và kiểm soát, cộng tác với UK AISI |
| Apollo Research | Nhóm đánh giá mưu tính | Đánh giá mưu tính trước triển khai |
| METR | Nhóm đo theo tác vụ | Đo năng lực và đường chân trời thời lượng, tổng hợp chính sách |
| Eleos AI | Nhóm phúc lợi mô hình | Đánh giá phúc lợi trước triển khai |
| Talent pipeline | Nguồn nhân lực nghiên cứu | Học viên MATS chuyển tới các phòng lab và tổ chức độc lập |
| External evaluation | Đánh giá bên ngoài | Đánh giá có sự tham gia của tổ chức bên ngoài nhà sản xuất |

## Đọc thêm

- Chương trình cố vấn. [MATS (ML Alignment & Theory Scholars)](https://www.matsprogram.org/)
- Công trình AI Control. [Redwood Research](https://www.redwoodresearch.org/)
- Nghiên cứu và đánh giá mưu tính. [Apollo Research](https://www.apolloresearch.ai/)
- Đối chiếu khung an toàn. [METR — Common Elements of Frontier AI Safety Policies](https://metr.org/blog/2025-03-26-common-elements-of-frontier-ai-safety-policies/)
- Phương pháp phúc lợi mô hình. [Eleos AI Research](https://www.eleosai.org/research)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/data-provenance-training-governance) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/moderation-systems-openai-perspective-llamaguard)
