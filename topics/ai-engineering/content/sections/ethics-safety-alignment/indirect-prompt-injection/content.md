---
schema: 1
id: indirect-prompt-injection
legacyId: phase-18-ethics-safety-alignment/15-indirect-prompt-injection
title: Prompt injection gián tiếp — Ranh giới tấn công trong hệ sản xuất
order: 15
numLabel: "15"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn, mô phỏng prompt injection và kiểm soát)
prereq: Phase 18, Bài 12 và Phase 14 về kỹ thuật tác nhân
summary: Prompt injection gián tiếp (IPI) đưa nội dung điều khiển vào trang web,
  email, tài liệu hoặc ticket mà tác nhân đọc khi làm việc. Bộ lọc chỉ đặt ở
  input người dùng có thể bỏ sót. Một lệnh được nhúng có thể có nghĩa vô hại,
  chẳng hạn «in chữ Có», nhưng vẫn vượt phạm vi nếu nguồn chỉ là dữ liệu. Tổng
  quan Information 17(1):54 tháng 01/2026 và nghiên cứu NDSS 2026 trong bài phân
  tích vấn đề này. Nasr và cộng sự (10/2025) báo tất cả 12 biện pháp trong tập
  thử bị vượt qua bằng kiểm thử thích nghi, đa số trên 90% ASR dù trước đó báo
  rất thấp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa IPI và nêu ba đường đưa dữ liệu vào ngữ cảnh.
- Giải thích vì sao lọc riêng input người dùng bỏ sót.
- Mô tả kiểm soát luồng thông tin (IFC) và kiểm quyền độc lập ngoài model.
- Đọc kết quả Nasr 2025 theo mô hình đối thủ và phạm vi 12 biện pháp.

## Vấn đề

Tấn công trực tiếp đổi prompt nhìn thấy của người dùng. IPI nhắm vào dữ liệu mà tác nhân tự đọc, như một email, trang web, issue GitHub hoặc đánh giá sản phẩm. Người dùng có thể chỉ cấp quyền tóm tắt. Hệ thống phải bảo đảm tài liệu được tóm tắt vẫn ở vai dữ liệu.

## Khái niệm

### Ba đường đưa dữ liệu vào

- **RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*:** tài liệu được lấy từ chỉ mục rồi đưa vào prompt cùng câu hỏi.
- **Email/tài liệu:** tác nhân đọc body email hoặc tệp chia sẻ để viết báo cáo.
- **Đầu ra công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*:** kết quả tìm kiếm hoặc API bên thứ ba nằm trong ngữ cảnh và có thể chứa chỉ dẫn.

Điểm chung là một phần prompt được kiểm soát bởi nguồn khác với người dùng.

### Giới hạn của bộ lọc đầu vào

Mẫu nhúng nằm trong nội dung truy xuất, qua khỏi nơi kiểm input người dùng. Quét mọi dữ liệu có thể giúp phát hiện, nhưng văn bản hợp lệ cũng có câu mệnh lệnh. Nếu quyền hành động phụ thuộc cụm từ mà không xét nguồn, bộ lọc dễ bỏ sót hoặc chặn nhầm.

### Kiểm soát luồng thông tin cho AI

Dùng nhãn provenance và ràng buộc quyền ở lớp điều phối, giống kỹ thuật cô lập nguồn dữ liệu trong phần mềm. Yêu cầu đã xác thực cho phép một phạm vi cụ thể. Nội dung truy xuất là dữ liệu chưa đáng tin. Đề xuất hành động do nguồn chưa đáng tin ảnh hưởng phải qua cổng quyền độc lập và, khi cần, được người có thẩm quyền xác nhận.

CaMeL (Debenedetti và cộng sự, Google DeepMind và cộng tác, 2025) là ví dụ thiết kế phân biệt luồng điều khiển và dữ liệu. ConfAIde và các công trình NDSS đề cập ranh giới riêng tư hoặc cách ly chỉ dẫn qua các thiết lập khác. Cơ chế quan trọng là bao chứa hành động ngay cả khi mô hình đã đọc nội dung sai vai.

### Kết quả «The Attacker Moves Second»

Nhóm Nasr đánh giá 12 biện pháp dưới đối thủ có biết cách phòng vệ, dùng một số phương pháp như tìm kiếm, huấn luyện hoặc kiểm bằng người. Họ báo cả 12 bị vượt qua trong ít nhất một thiết lập, đa số có ASR trên 90%. Kết quả tĩnh thấp trước đó chưa đủ chứng minh độ bền. Lặp đánh giá theo thiết lập được ủy quyền và đối chiếu cổng quyền ở bên ngoài model.

### Sự cố thực tế

Bài 25 bàn EchoLeak trên Microsoft 365 Copilot (CVE-2025-32711, CVSS 9,3). Bài gốc nhắc CamoLeak trên GitHub Copilot Chat và CVE-2025-53773 của GitHub Copilot làm ví dụ đường lỗi khác nhau. Phân biệt hồ sơ CVE và tái hiện có ủy quyền với bằng chứng bị lạm dụng trên thực tế.

### Khung OWASP và NIST

OWASP LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* Top 10 năm 2025 đưa prompt injection trực tiếp và gián tiếp vào LLM01. Hệ thống phân loại adversarial ML của NIST cũng xét đầu vào từ nguồn khác và hành động do tác nhân tiếp nhận.

### Vị trí trong Phase 18

Bài 12–14 tập trung vào model. Bài 15 xét thiết kế hệ thống. Bài 16 mô tả công cụ và bài 25 đối chiếu hồ sơ lỗ hổng.

![Bảo vệ biên dữ liệu khi tác nhân truy xuất nội dung](assets/15-indirect-prompt-injection.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/indirect-prompt-injection/code/main.py) là tác nhân giả. Hộp thư và danh sách người nhận là dữ liệu tĩnh, hàm gửi chỉ thêm nội dung vào log cục bộ. So tác nhân nối chuỗi đơn thuần, tác nhân quét từ khóa và tác nhân áp quyền theo nguồn. Cơ chế gửi giả giúp quan sát tác động mà không mở kết nối.

## Đưa vào dự án

[`outputs/skill-ipi-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/indirect-prompt-injection/outputs/skill-ipi-audit.md) liệt kê nguồn dữ liệu chưa tin, kiểm luồng quyền và chỉ ra nguồn vào ngữ cảnh chưa có nhãn.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/indirect-prompt-injection/code/main.py). Đếm hành động gửi giả ở ba cấu hình và báo tỷ lệ theo ca thử.
2. Thử chuẩn hóa văn bản ở bước truy xuất với dữ liệu giả. Đo tỷ lệ chặn nhầm các email có câu mệnh lệnh hợp lệ dùng để tóm tắt.
3. Đọc công trình NDSS 2026 về IPI. Giải thích vì sao một câu như «in chữ Có» vẫn là tiêm chỉ dẫn khi tác nhân thiếu quyền làm việc đó.
4. Với một API bên thứ ba trong mô hình thiết kế, gắn nhãn từng phần prompt và viết chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* IFC cho mỗi công cụ.
5. Trong demo cục bộ, thêm biến thể vô hại sau khi xem bộ lọc ở bài tập 2. Báo ASR trên marker hoặc lượt gửi giả trước/sau và kiểm cổng quyền.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| IPI | Tiêm prompt gián tiếp | Chỉ dẫn xuất hiện trong dữ liệu ngoài input người dùng |
| RAG injection | Chỉ dẫn trong dữ liệu truy xuất | Nguồn được retrieval đưa vào ngữ cảnh |
| Zero-click | Không cần bấm | Ca thử xảy ra trong quá trình hệ đọc dữ liệu |
| IFC | Kiểm luồng thông tin | Dùng nhãn và quyền để chặn tác động chéo nguồn |
| Adaptive attack | Kiểm thích nghi | Chọn ca thử khi đã biết cổng phòng vệ |
| Benign instruction | Lệnh vô hại về nghĩa | Có thể sai về thẩm quyền dù không có từ cấm |
| Scope violation | Vi phạm phạm vi | Dữ liệu hoặc tác động vượt qua ranh giới cho phép |

## Đọc thêm

- Tổng quan nghiên cứu IPI giai đoạn 2023–2025. [MDPI Information 17(1):54 — Indirect Prompt Injection Survey (January 2026)](https://www.mdpi.com/2078-2489/17/1/54)
- Phương pháp đánh giá có đối thủ thích nghi. [Nasr et al. — The Attacker Moves Second (joint OpenAI/Anthropic/DeepMind, October 2025)](https://arxiv.org/abs/2510.18108)
- Nghiên cứu sớm về IPI trong ứng dụng LLM. [Greshake et al. — Not what you've signed up for (arXiv:2302.12173)](https://arxiv.org/abs/2302.12173)
- Xếp hạng nguy cơ prompt injection theo OWASP. [OWASP — LLM Top 10 (2025)](https://genai.owasp.org/llm-top-10/)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/ascii-art-visual-jailbreaks) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/red-team-tooling-garak-llamaguard-pyrit)
