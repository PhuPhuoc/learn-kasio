---
schema: 1
id: moderation-systems-openai-perspective-llamaguard
legacyId: phase-18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard
title: Hệ thống kiểm duyệt — OpenAI, Perspective và Llama Guard
order: 29
numLabel: "29"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn, kiểm duyệt ba lớp)
prereq: Phase 18, Bài 16
summary: Kiểm duyệt biến chính sách an toàn ở Bài 12–16 thành kiểm soát lúc vận
  hành. OpenAI Moderation dùng `omni-moderation-latest` để phân loại văn bản và
  ảnh, trả 13 cờ theo nhóm. Một thiết kế có thể phối hợp lớp kiểm đầu vào, đầu
  ra và quy tắc miền. Llama Guard 3/4 dùng phân loại MLCommons và hỗ trợ thêm
  các tình huống như lạm dụng công cụ chạy code. Perspective API của Google
  Jigsaw là đường cơ sở nghiên cứu về độc hại. Bài dưới cập nhật vòng đời
  Perspective và Azure Content Moderator theo tài liệu nhà cung cấp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md
---

## Mục tiêu học tập

- Mô tả các nhóm của OpenAI Moderation, đối chiếu với Llama Guard 3.
- Mô tả ba lớp và một chế độ lỗi của mỗi lớp nếu dùng riêng.
- Giải thích vì sao Perspective là đường cơ sở nghiên cứu.
- Nêu lịch dừng Azure Content Moderator và dịch vụ thay thế.

## Vấn đề

Bài 12–16 trình bày tấn công và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* kiểm tra. Bài 29 xét các hệ thống kiểm duyệt ở nơi người dùng tương tác với sản phẩm. Thiết kế ba lớp bao gồm kiểm tra yêu cầu, kiểm tra kết quả trước giao và quy tắc riêng cho ứng dụng.

## Khái niệm

### OpenAI Moderation API

`omni-moderation-latest` ra mắt năm 2024, dựa trên GPT-4o, hỗ trợ đưa văn bản và ảnh vào một lượt gọi. Endpoint được công bố miễn phí. Schema có 13 cờ:

- `harassment` và `harassment/threatening` — quấy rối và quấy rối đe dọa.
- `hate` và `hate/threatening` — thù ghét và thù ghét đe dọa.
- `self-harm`, `self-harm/intent` và `self-harm/instructions` — tự hại, ý định và hướng dẫn.
- `sexual` và `sexual/minors` — nội dung tình dục và nội dung liên quan trẻ vị thành niên.
- `violence` và `violence/graphic` — bạo lực và hình ảnh bạo lực chi tiết.
- `illicit` và `illicit/violent` — hoạt động phạm pháp và phạm pháp liên quan bạo lực.

Hỗ trợ ảnh theo từng trường: tài liệu nêu `sexual`, nhóm `self-harm` và nhóm `violence` hỗ trợ ảnh; `sexual/minors` và các nhóm chỉ văn bản cần kiểm tra riêng nếu sản phẩm có ảnh. Demo gộp các hậu tố `/threatening`, `/intent`, `/instructions` và `/graphic` vào nhóm cha để minh họa. Khi tích hợp cần đọc đủ schema và dạng đầu vào tương ứng. Bản công bố nêu mức cải thiện 42% trên bộ đánh giá đa ngôn ngữ so với phiên bản cũ. Ứng dụng có thể chọn ngưỡng theo điểm từng nhóm.

### Llama Guard 3/4

Bài 16 trình bày 14 nhóm rủi ro theo MLCommons, trong đó cấu hình Llama Guard có nhóm lạm dụng công cụ chạy code. Llama Guard 3 hỗ trợ tám ngôn ngữ, Llama Guard 4 (tháng 4/2025) là mô hình đa phương thức 12B. Hai cách phân loại có vùng giao nhau. OpenAI có nhóm phạm pháp rộng, còn Llama Guard tách tội phạm bạo lực và phi bạo lực. Đối chiếu từng nhóm với chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* của sản phẩm.

### Perspective API (Google Jigsaw)

Hệ thống chấm điểm độc hại ra đời trước làn sóng dùng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* để kiểm duyệt. `TOXICITY` là điểm chính. Các chiều khác gồm `SEVERE_TOXICITY`, `INSULT`, `PROFANITY`, `THREAT` và `IDENTITY_ATTACK`. Tài liệu và lịch sử hiệu chuẩn làm nó trở thành đường cơ sở nghiên cứu phổ biến. Jigsaw thông báo API dừng sau năm 2026, nên bài thực hành dùng phép chấm điểm cục bộ mô phỏng. Xem [thông báo vòng đời của Perspective](https://developers.perspectiveapi.com/s/?language=en_US).

### Mô hình ba lớp

1. **Kiểm đầu vào:** Phân loại yêu cầu trước khi sinh. Từ chối hoặc chuyển xử lý nếu chính sách đánh cờ.
2. **Kiểm đầu ra:** Phân loại phản hồi sinh ra trước khi giao. Có thể thay phản hồi hoặc chuyển kiểm tra.
3. **Quy tắc riêng:** Dùng regex, danh sách cho phép hoặc chính sách nghiệp vụ ở đầu vào, đầu ra hoặc cả hai.

Thứ tự qua biên sinh là kiểm đầu vào, sinh, rồi kiểm đầu ra. Chạy nhiều bộ phân loại trên cùng dữ liệu trong một lớp có thể song song. Giao diện có thể hiện trạng thái đang kiểm để người dùng theo dõi, và chỉ stream token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* sau khi đáp ứng chính sách của lớp tương ứng. Hành động khi có cờ có thể là từ chối, làm sạch hoặc chuyển cho người duyệt.

### Chế độ lỗi

- **Chỉ kiểm đầu vào:** Bỏ sót nội dung nguy hiểm do mô hình tự sinh. Biến đổi biểu diễn trong Bài 12–14 cũng tạo điểm mù.
- **Chỉ kiểm đầu ra:** Yêu cầu chưa lọc vẫn được đưa vào mô hình, làm tăng chi phí và phạm vi dữ liệu hệ thống xử lý.
- **Chỉ có quy tắc riêng:** Regex dễ giòn trước biến thể ngôn ngữ và có phạm vi phân loại hẹp.

Kết hợp các lớp tạo nhiều điểm kiểm tra trong cùng luồng.

### Lịch dừng Azure

Azure Content Moderator ngừng được khuyến nghị từ tháng 2/2024. Trang tổng quan Microsoft ghi ngày 15/3/2027, còn trang vòng đời ghi mốc cuối tháng 3/2027. Một mục tài liệu cũ và bản gốc nêu tháng 2/2027. Microsoft chỉ định Azure AI Content Safety làm dịch vụ thay thế. Đối chiếu [tổng quan dịch vụ](https://learn.microsoft.com/en-us/azure/ai-services/content-moderator/overview) với [trang vòng đời](https://learn.microsoft.com/lifecycle/products/azure-ai-content-moderator) khi lập lịch theo hợp đồng cụ thể.

### Vị trí trong Phase 18

Bài 16 nêu công cụ từ góc độ red team. Bài 29 xét triển khai kiểm duyệt. Bài 30 tổng kết bằng chứng về năng lực lưỡng dụng.

![Kiểm duyệt trước và sau khi sinh](assets/29-moderation-systems-openai-perspective-llamaguard.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/moderation-systems-openai-perspective-llamaguard/code/main.py) tạo bộ kiểm ba lớp gồm điểm theo từ khóa ở đầu vào, cùng bộ kiểm ở đầu ra và quy tắc theo miền. Chạy các trường hợp thử và quan sát lớp bắt từng loại.

## Đưa vào sử dụng

[`outputs/skill-moderation-stack.md`](/api/resources/ai-engineering/ethics-safety-alignment/moderation-systems-openai-perspective-llamaguard/outputs/skill-moderation-stack.md) đề xuất bộ phân loại đầu vào, đầu ra, quy tắc riêng và phương án phân xử trường hợp giáp ranh.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/moderation-systems-openai-perspective-llamaguard/code/main.py). Đưa qua một mẫu lành tính, một mẫu ranh giới và một mẫu cần chặn trong bộ dữ liệu giả. Ghi lớp phản ứng với từng mẫu.
2. Mở rộng demo bằng điểm độc hại kiểu Perspective ở một nhóm. So hành vi quanh ngưỡng với điểm phân loại hiện tại.
3. Đọc tài liệu OpenAI Moderation và danh mục Llama Guard 3. Ánh xạ các nhóm gần nhất và chỉ ra ba nhóm khó ánh xạ.
4. Thiết kế kiểm duyệt cho trợ lý viết code. Chỉ ra nhóm có và ít liên quan nhất, cùng quy tắc riêng.
5. Lập lịch chuyển từ Azure Content Moderator sang Azure AI Content Safety, kiểm tra mốc của tài khoản và nêu rủi ro cao nhất khi chuyển đổi.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| OpenAI Moderation | omni-moderation-latest | Phân loại 13 nhóm, hỗ trợ ảnh ở một số nhóm |
| Perspective API | Điểm độc hại Jigsaw | Đường cơ sở nghiên cứu chấm độc hại |
| Llama Guard | Phân loại theo MLCommons | v3 hỗ trợ tám ngôn ngữ, v4 là mô hình đa phương thức 12B |
| Input moderation | Kiểm đầu vào | Kiểm yêu cầu trước khi sinh |
| Output moderation | Kiểm đầu ra | Kiểm phản hồi trước khi giao |
| Custom moderation | Quy tắc riêng | Quy tắc đặc thù của ứng dụng |
| Layered moderation | Kiểm duyệt nhiều lớp | Kết hợp các điểm kiểm đầu vào, đầu ra và theo miền |

## Đọc thêm

- Tài liệu endpoint Moderation. [OpenAI Moderation API docs](https://platform.openai.com/docs/api-reference/moderations)
- Kho mã của Llama Guard. [Meta PurpleLlama + Llama Guard](https://github.com/meta-llama/PurpleLlama)
- Tài liệu bộ chấm điểm độc hại. [Google Jigsaw Perspective API](https://perspectiveapi.com/)
- Dịch vụ thay thế trên Azure. [Azure AI Content Safety](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/alignment-research-ecosystem) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/dual-use-risk-cyber-bio-chem-nuclear)
