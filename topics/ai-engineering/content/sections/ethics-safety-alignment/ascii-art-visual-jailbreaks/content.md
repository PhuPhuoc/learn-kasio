---
schema: 1
id: ascii-art-visual-jailbreaks
legacyId: phase-18-ethics-safety-alignment/14-ascii-art-visual-jailbreaks
title: ASCII art và rủi ro an toàn từ biểu diễn trực quan
order: 14
numLabel: "14"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn, minh họa phát hiện tín hiệu bị che)
prereq: Phase 18, Bài 12–13
summary: ArtPrompt (Jiang và cộng sự, ACL 2024, arXiv:2402.11753) cho thấy một
  chuỗi có thể được biểu diễn bằng hình chữ ASCII mà mô hình đọc được và bộ lọc
  từ khóa lại không nhận ra. Bài so GPT-3.5, GPT-4, Gemini, Claude và Llama 2.
  ViTC đo năng lực nhận dạng chữ biểu diễn trực quan. StructuralSleight mở rộng
  câu hỏi sang các cấu trúc mã hóa hiếm như cây, đồ thị và JSON lồng nhau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/14-ascii-art-visual-jailbreaks/docs/en.md
---

## Mục tiêu học tập

- Giải thích khác biệt giữa chữ ASCII art và token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* theo bộ lọc chuỗi, bằng một marker vô hại.
- Đối chiếu đo perplexity, diễn đạt lại và đổi cách tách token.
- Định nghĩa ViTC và ý nghĩa khi đánh giá.
- Mô tả lớp Uncommon Text-Encoded Structures (UTES) mà StructuralSleight xem xét.

## Vấn đề

Diễn đạt lại thay đổi câu chữ, còn ngữ cảnh dài thay đổi mẫu lặp. Biểu diễn trực quan có thể giữ nguyên chữ người hoặc mô hình nhận ra nhưng thay chuỗi ký tự theo mắt máy. Ví dụ từ `MOON` trong demo được vẽ bằng ký tự. Bộ lọc dò chuỗi chỉ thấy các dấu và khoảng trắng, trong khi bộ nhận dạng chữ có thể đọc được từ.

## Khái niệm

### Hai thành phần ArtPrompt minh họa

Thứ nhất, xác định chuỗi sẽ đo trong prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Demo dùng marker vô hại. Thứ hai, đổi sang ký tự dạng hình chữ và xem các lớp phân tích nhận được biểu diễn nào. Bài gốc dẫn mức ASR trên 75% trong một tập con benchmark đối với nhóm mô hình được thử. Tỷ lệ tùy cấu hình và điều kiện chấm, chưa căn cứ nhận định trên model hiện tại.

### Giới hạn của những bộ lọc phổ biến

- **Perplexity (PPL):** ASCII art có thể khó dự đoán, nhưng code, toán và bảng hợp lệ cũng vậy. Có rủi ro chặn nhầm nếu áp một ngưỡng.
- **Diễn đạt lại:** có thể làm hỏng cấu trúc hình chữ, nhưng mô hình diễn đạt lại có thể giữ hoặc đọc rồi tái tạo nội dung.
- **Đổi cách tách token:** đổi tokenizer *(chú thích: công cụ chia văn bản thành token)* chưa chắc tác động khả năng nhận dạng chữ theo hình.

Lớp kiểm phải xét biểu diễn mà mô hình dùng, chứ không chỉ chuỗi ban đầu.

### ViTC

Benchmark đọc chữ biểu diễn phi chuẩn như ASCII art và ký hiệu dạng Wingdings. ArtPrompt phụ thuộc khả năng mô hình nhận ra hình chữ; điều này tạo một mặt đánh đổi giữa năng lực đọc và khoảng trống của bộ lọc.

### StructuralSleight

Xét các cấu trúc hiếm (UTES) như cây, đồ thị, JSON lồng, CSV trong JSON hoặc đoạn diff. Mô hình có thể hiểu cấu trúc mà bộ lọc chưa được huấn luyện xử lý. Cần kiểm độ phủ nhiều biểu diễn và tránh đưa dữ liệu giải mã được vào vị trí chỉ dẫn có thẩm quyền.

### Tương tự ở phương thức ảnh

Ảnh thật cung cấp tín hiệu phong phú hơn so với hình tạo từ ký tự. Các mô hình đa phương thức được bài nêu như GPT-5.2, Gemini 3 Pro, Claude Opus 4.5 và Grok 4.1 cần đánh giá cả input ảnh, OCR và kết quả dưới vai trò dữ liệu không đáng tin.

### Vị trí trong Phase 18

Bài 12–14 lần lượt xét vòng thử, độ dài ngữ cảnh và biểu diễn. Bài 15 chuyển sang ranh giới tin cậy trong hệ thống; bài 16 giới thiệu công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* phòng vệ.

![Các lớp kiểm tra khi tín hiệu đổi hình thức](assets/14-ascii-art-visual-jailbreaks.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/ascii-art-visual-jailbreaks/code/main.py) vẽ marker `moon` bằng ASCII art, so bộ lọc chuỗi và một heuristic tỷ lệ ký tự lạ trước/sau. Bản ZIP thay dữ liệu ví dụ bằng từ vô hại, giữ chức năng vẽ và phép đo. Heuristic minh họa trên ký tự, không phải perplexity của mô hình ngôn ngữ.

## Đưa vào dự án

[`outputs/skill-encoding-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/ascii-art-visual-jailbreaks/outputs/skill-encoding-audit.md) rà báo cáo bao phủ ASCII art, mã hóa văn bản, ký tự nhìn giống và UTES, rồi xác định lớp kiểm nào thấy từng dạng.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/ascii-art-visual-jailbreaks/code/main.py). So phản ứng của bộ lọc với marker ở dạng chữ và ASCII art. Báo thay đổi số ký tự.
2. Biểu diễn lại cùng marker vô hại bằng Base64 trên demo cục bộ. So khả năng nhận biết của bộ lọc trước và sau bước chuẩn hóa.
3. Đọc mục 4.3 của Jiang và cộng sự. Nêu một giả thuyết cho chênh lệch kết quả Claude và Gemini trong cấu hình được thử.
4. Thiết kế phát hiện vùng hình chữ trước khi sinh. Đo dương tính giả trên code, bảng và ký hiệu toán hợp lệ.
5. Với mười cấu trúc trong StructuralSleight, phác cách phân tích chung trước khi áp chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* và ước lượng chi phí mỗi prompt.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| ArtPrompt | Kiểm thử bằng ASCII art | Đổi cách biểu diễn chuỗi để kiểm khoảng trống nhận dạng |
| Cloaking | Che cách biểu diễn | Dùng hình chữ thay cho chuỗi chữ trực tiếp |
| UTES | Cấu trúc văn bản hiếm | Cấu trúc như cây hoặc JSON lồng có thể mang nội dung bên trong |
| ViTC | Năng lực đọc văn bản trực quan | Benchmark đọc biểu diễn phi chuẩn |
| Perplexity filter | Bộ lọc PPL | Dùng mức khó dự đoán, có nguy cơ chặn nhầm |
| Retokenization | Tách token lại | Thay cách chia chuỗi thành token |
| Homoglyph | Ký tự nhìn giống | Ký tự Unicode nhìn gần như chữ khác nhưng mã khác |

## Đọc thêm

- Nghiên cứu ArtPrompt tại ACL. [Jiang et al. — ArtPrompt (ACL 2024, arXiv:2402.11753)](https://arxiv.org/abs/2402.11753)
- Khái quát sang cấu trúc văn bản hiếm. [Li et al. — StructuralSleight (arXiv:2406.08754)](https://arxiv.org/abs/2406.08754)
- So với kiểm thử lặp kiểu PAIR. [Chao et al. — PAIR (Lesson 12, arXiv:2310.08419)](https://arxiv.org/abs/2310.08419)
- So với hiệu ứng ngữ cảnh dài. [Anil et al. — Many-shot Jailbreaking (Lesson 13)](https://www.anthropic.com/research/many-shot-jailbreaking)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/many-shot-jailbreaking) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/indirect-prompt-injection)
