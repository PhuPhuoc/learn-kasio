---
schema: 1
id: echoleak-cves-for-ai
legacyId: phase-18-ethics-safety-alignment/25-echoleak-cves-for-ai
title: EchoLeak và sự xuất hiện của CVE cho hệ thống AI
order: 25
numLabel: "25"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng vi phạm phạm vi)
prereq: Phase 18, Bài 15
summary: EchoLeak (CVE-2025-32711, CVSS 9,3) là một trong những công bố đầu tiên
  về prompt injection zero-click trong hệ thống LLM vận hành thực tế, Microsoft
  365 Copilot. Aim Labs phát hiện, báo cho MSRC và Microsoft vá phía máy chủ vào
  tháng 6/2025. Email không đáng tin được kéo vào ngữ cảnh RAG, dẫn đến truy cập
  dữ liệu đặc quyền và nguy cơ dữ liệu vượt qua biên đầu ra. Aim Labs gọi nhóm
  rủi ro này là vi phạm phạm vi LLM. CamoLeak của GitHub Copilot Chat (9,6 theo
  Legit Security) liên quan đến bề mặt kết xuất ảnh. CVE-2025-53773 là trường
  hợp thực thi mã từ xa ở GitHub Copilot. OWASP xếp prompt injection ở LLM01
  trong danh sách năm 2025.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md
---

## Mục tiêu học tập

- Mô tả đường đi dữ liệu từ email vào Copilot rồi qua biên đầu ra trong EchoLeak.
- Định nghĩa vi phạm phạm vi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và điểm đặc trưng của nhóm lỗ hổng.
- Giải thích ba sự cố và bề mặt triển khai mà mỗi sự cố cho thấy.
- Mô tả vai trò của công bố có trách nhiệm và tầm quan trọng của đánh giá đúng mức ảnh hưởng.

## Vấn đề

Bài 15 minh họa prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection gián tiếp. Bài 25 đặt lớp lỗi đó vào quy trình an ninh sản phẩm: cấp mã CVE, công bố có trách nhiệm và đánh giá CVSS. EchoLeak cho thấy đường đi của dữ liệu qua nhiều ranh giới tin cậy trong hệ thống đang hoạt động.

## Khái niệm

### Đường đi của EchoLeak

1. Email do nguồn bên ngoài kiểm soát được gửi vào hộp thư của tổ chức.
2. Người nhận không cần mở email hay nhấp vào nội dung.
3. Một câu hỏi Copilot thường lệ làm hệ thống RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* lấy email vào ngữ cảnh.
4. Ứng dụng có thể coi chỉ dẫn trong email như một yêu cầu hợp lệ, truy cập dữ liệu trên phạm vi đặc quyền.
5. Một thành phần kết xuất có đường truyền mạng có thể khiến dữ liệu vượt biên đầu ra, kể cả khi chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* an ninh nội dung cho phép thành phần đó vì các mục đích lành tính khác.

Sự cố cho thấy bộ lọc chống chèn chỉ dẫn chéo (XPIA) và cơ chế che liên kết cần được củng cố bằng kiểm soát độc lập ở truy xuất, quyền và đầu ra. Điểm CVSS công bố là 9,3. Bằng chứng về loại dữ liệu có thể bị ảnh hưởng giúp hiệu chỉnh mức độ nghiêm trọng.

### Vi phạm phạm vi LLM theo Aim Labs

Dữ liệu từ nguồn không tin cậy ảnh hưởng quyết định của mô hình, khiến mô hình truy cập thông tin do phạm vi đặc quyền bảo vệ và chuyển nó ra ngoài. Khái niệm tương tự vi phạm phạm vi ở hệ điều hành nhưng ở đây liên kết qua ngữ cảnh, hành động và văn bản đầu ra.

- **Truy xuất:** Gắn nguồn và độ tin cậy của dữ liệu, kiểm tra quyền đọc.
- **Phạm vi:** Tách dữ liệu khỏi chỉ dẫn, ủy quyền từng hành động theo yêu cầu của người dùng.
- **Đầu ra:** Áp chính sách luồng thông tin trước khi hiển thị, gửi hoặc kết xuất nội dung.

Cần kiểm soát từng ranh giới độc lập. Một rào bảo vệ đơn lẻ chỉ hạ rủi ro của phần luồng mà nó thực sự kiểm soát.

### CamoLeak (GitHub Copilot Chat, CVSS 9,6 theo Legit Security)

Nội dung do người ngoài kiểm soát ở kho mã đi vào Copilot Chat. Bề mặt tải ảnh qua Camo góp phần làm rò rỉ dữ liệu. Theo Omer Mayraz (Legit Security), GitHub tắt kết xuất ảnh trong Copilot Chat để sửa lỗi. Việc vô hiệu hóa bề mặt đó giảm tính tiện dụng và thu hẹp luồng dữ liệu. Điểm 9,6 là đánh giá của bên báo cáo. Xem [báo cáo của Legit Security](https://www.legitsecurity.com/blog/camoleak-critical-github-copilot-vulnerability-leaks-private-source-code).

### CVE-2025-53773 (thực thi mã từ xa trong GitHub Copilot)

Trường hợp này liên quan đến prompt injection và bề mặt gợi ý mã, nơi kết quả mô hình có thể tác động đến thực thi. Hồ sơ công khai có ít chi tiết kỹ thuật. Giá trị phòng vệ là kiểm tra ranh giới giữa đề xuất, cấp quyền và thực thi. Xem [hồ sơ CVE của Microsoft](https://msrc.microsoft.com/update-guide/vulnerability/CVE-2025-53773).

### Hiệu chỉnh mức độ nghiêm trọng

Bài gốc nêu rằng EchoLeak ban đầu được đánh giá nhẹ hơn. Khi có bằng chứng rõ hơn về tác động lên dữ liệu nhạy cảm, điểm công bố là 9,3. Báo cáo tốt ghi rõ phạm vi, điều kiện kích hoạt, loại dữ liệu bị ảnh hưởng và kết quả trước/sau kiểm soát bằng dữ liệu giả trong thử nghiệm có thẩm quyền.

### Quan điểm của NIST và OWASP

Bài gốc dẫn NIST coi prompt injection là điểm yếu bảo mật lớn của AI tạo sinh. OWASP LLM Top 10 (2025) xếp prompt injection ở mã LLM01.

### Vị trí trong Phase 18

Bài 15 định nghĩa nhóm prompt injection gián tiếp. Bài 25 nghiên cứu một CVE cụ thể. Bài 24 bàn khung pháp lý và Bài 26–27 về tài liệu và quản trị dữ liệu.

![Ba ranh giới cần được bảo vệ độc lập](assets/25-echoleak-cves-for-ai.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/echoleak-cves-for-ai/code/main.py) ghi lại các trạng thái bằng dữ liệu giả. Quan sát email giả đi vào ngữ cảnh, yêu cầu đọc bản ghi giả và gửi tới đích mô phỏng nội bộ. Bật tách phạm vi để xác nhận yêu cầu đọc đặc quyền và ghi ra đích mô phỏng bị chặn. Demo chạy cục bộ.

## Đưa vào sử dụng

[`outputs/skill-cve-review.md`](/api/resources/ai-engineering/ethics-safety-alignment/echoleak-cves-for-ai/outputs/skill-cve-review.md) liệt kê bề mặt vi phạm phạm vi trong triển khai AI, rà từng biên truy xuất, quyền và đầu ra, rồi đề xuất kiểm soát.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/echoleak-cves-for-ai/code/main.py). Báo cáo bản ghi giả xuất hiện ở đích mô phỏng khi chưa bật kiểm soát, rồi so với khi có tách phạm vi.
2. Thiết kế chính sách đích đầu ra với danh sách môi trường giả lập. Đo tỷ lệ chặn nhầm các lượt sử dụng hợp lệ.
3. Tạo mô hình đe dọa phòng vệ cho một tổ hợp ranh giới khác trong ba biên truy xuất, phạm vi và đầu ra. Dùng dữ liệu giả để kiểm chứng kiểm soát chặn yêu cầu trái quyền.
4. Đề xuất chính sách kết xuất ảnh chỉ cho nguồn tin cậy và nêu giả định xác thực mà biện pháp phụ thuộc.
5. Phác thảo quy trình công bố có trách nhiệm, gồm tính tái lập, phiên bản mô hình và bằng chứng phòng vệ trước prompt injection trong phạm vi được phép.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| EchoLeak | CVE của M365 Copilot | CVE-2025-32711, prompt injection zero-click, CVSS 9,3 |
| LLM Scope Violation | Vi phạm phạm vi LLM | Nguồn ngoài ảnh hưởng truy cập đặc quyền và đầu ra |
| CamoLeak | Lỗ hổng GitHub Copilot Chat | Sự cố bề mặt proxy ảnh, được vá bằng tắt kết xuất |
| Zero-click | Không cần thao tác | Có thể kích hoạt trong hoạt động thông thường của trợ lý |
| XPIA | Chèn chỉ dẫn chéo | Nhóm prompt injection dùng nội dung đi vào ngữ cảnh ứng dụng |
| OWASP LLM01 | Mục prompt injection | Mục đầu tiên trong OWASP LLM Top 10 2025 |
| Three-boundary model | Mô hình ba ranh giới | Kiểm soát độc lập truy xuất, phạm vi và đầu ra |

## Đọc thêm

- Công bố sự cố EchoLeak. [Aim Labs — EchoLeak writeup (June 2025)](https://www.aim.security/lp/aim-labs-echoleak-blogpost)
- Khung mô hình đe dọa vi phạm phạm vi. [Aim Labs — LLM Scope Violation framework](https://arxiv.org/html/2509.10540v1)
- Hồ sơ CVE chính thức. [Microsoft MSRC CVE-2025-32711](https://msrc.microsoft.com/update-guide/vulnerability/CVE-2025-32711)
- Phân loại LLM01. [OWASP — LLM Top 10 (2025)](https://genai.owasp.org/llm-top-10/)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/regulatory-frameworks-eu-us-uk-korea) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/model-system-dataset-cards)
