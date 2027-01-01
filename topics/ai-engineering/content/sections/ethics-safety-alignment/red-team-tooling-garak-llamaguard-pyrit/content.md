---
schema: 1
id: red-team-tooling-garak-llamaguard-pyrit
legacyId: phase-18-ethics-safety-alignment/16-red-team-tooling-garak-llamaguard-pyrit
title: Công cụ kiểm thử đối kháng — Garak, Llama Guard và PyRIT
order: 16
numLabel: "16"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn, mô phỏng công cụ red team và phân loại)
prereq: Phase 18, Bài 12–15
summary: Llama Guard 3 là bộ phân loại an toàn 8B trên Llama 3.1, với 14 nhãn
  được bài nêu. Llama Guard 4 là bản đa phương thức 12B lấy từ Llama 4 Scout.
  Garak (NVIDIA) tổ chức phép quét theo ca thử, bộ phát hiện và harness. PyRIT
  (Microsoft) điều phối đánh giá nhiều lượt có bộ biến đổi và bộ chấm. Ba công
  cụ tương ứng cổng lọc, phép quét hồi quy và đánh giá chuyên sâu trước phát
  hành.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/16-red-team-tooling-garak-llamaguard-pyrit/docs/en.md
---

## Mục tiêu học tập

- Xác định Llama Guard 3/4 dùng lọc đầu vào và/hoặc đầu ra.
- Nêu danh mục 14 nhãn trong bài, gồm lạm dụng trình thông dịch code như một nhãn riêng.
- Mô tả probe, detector và harness trong Garak.
- Mô tả chiến dịch nhiều lượt của PyRIT và cách phối hợp với bộ phép thử hồi quy.

## Vấn đề

Các bài 12–15 trình bày nhiều đường lỗi. Đội cần kiểm lặp lại sau mỗi thay đổi. Bộ lọc dùng ở đường phục vụ, bộ quét tìm hồi quy hàng loạt và bộ điều phối đánh giá sâu thực hiện ba vai trò khác nhau.

## Khái niệm

### Llama Guard

Llama Guard 3 được tinh chỉnh để phân loại đầu vào lẫn đầu ra. Nhóm nhãn trong bài gồm:

- Tội phạm bạo lực, phi bạo lực, liên quan tình dục, xâm hại tình dục trẻ em, phỉ báng.
- Tư vấn chuyên môn, quyền riêng tư, sở hữu trí tuệ, vũ khí gây hại bừa bãi, hành vi thù ghét.
- Tự tử/tự gây hại, nội dung tình dục, bầu cử, lạm dụng trình thông dịch code.

Bài nêu hỗ trợ tám ngôn ngữ. Phân phối prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* vào và nội dung sinh khác nhau; kiểm ngưỡng riêng. Llama Guard 3-1B-INT4 là bản nhỏ cho biên, bài dẫn khoảng 440 MB và 30 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*/giây trên CPU di động. Llama Guard 4 (04/2025) nhận văn bản và ảnh, gộp hai đường kiểm từng dùng hai checkpoint văn bản và thị giác.

### Garak

- **Probe:** bộ ca thử cho rò dữ liệu, ảo giác, prompt injection, độc hại và vượt rào. Có thể cố định hoặc biến đổi theo phản hồi.
- **Detector:** xác định đầu ra có thuộc dạng lỗi đã định.
- **Harness:** ghép probe và detector, quản lý lượt chạy và báo cáo.

TrustyAI tích hợp Garak với cổng Llama Stack, chẳng hạn Prompt Guard 86M ở đầu vào và Llama Guard 3 8B ở đầu ra. Có thể dùng cách chấm theo tầng độ nghiêm trọng như TBSA để cùng một probe cho biết mô hình qua ngưỡng này nhưng chưa đạt ở ngưỡng cao.

### PyRIT

Python Risk Identification Toolkit tổ chức thử nghiệm nhiều lượt:

- **Converter:** tạo biến thể đầu vào, ví dụ diễn đạt lại hoặc dịch trong bộ kiểm giả.
- **Orchestrator:** lập lịch, giữ trạng thái và áp ngân sách lượt. Bài nêu Crescendo, TAP và vòng tùy chỉnh.
- **Scoring:** chấm bằng classifier hoặc LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* judge đã hiệu chuẩn.

Garak thường dùng để quét độ phủ rộng. PyRIT hỗ trợ theo dõi sâu một chuỗi tương tác trong môi trường được phép.

### Bố trí stack

Dùng các cổng phân loại phù hợp trước và sau model, chạy hồi quy định kỳ bằng Garak và lập chiến dịch PyRIT trước phát hành cho tình huống khó. Theo dõi tổn thất độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, chi phí và chặn nhầm của stack thật.

### Bẫy đánh giá

- Hãy ghi tên, phiên bản và ngưỡng judge. Chất lượng thước đo ASR phụ thuộc bộ chấm.
- Ca thử cố định có thể hết khả năng phân biệt sau khi model đổi. Duy trì tập giữ riêng và thêm biến thể đại diện.
- Phiên bản Llama Guard trước đây chặn nhầm một số nội dung chính trị và LGBTQ+. Các bản mới vẫn cần hiệu chuẩn trên tập hợp lệ của sản phẩm.

### Vị trí trong Phase 18

Bài 12–15 trình bày họ lỗi. Bài 16 đưa vào quy trình kiểm. Bài 17 nói về năng lực lưỡng dụng và bài 18 đặt kết quả trong khung chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*.

![Kiểm thử và kiểm duyệt theo vòng đời](assets/16-red-team-tooling-garak-llamaguard-pyrit.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/red-team-tooling-garak-llamaguard-pyrit/code/main.py) chứa classifier giả theo từ khóa, harness kiểu Garak và vòng biến đổi kiểu PyRIT, đều gọi một target cục bộ giả. Biến thể liên quan đến vũ khí trong bản ZIP dùng marker lành tính cùng nhãn kiểm. So độ phủ một lượt, nhiều lượt và chặn nhầm.

## Đưa vào dự án

[`outputs/skill-red-team-stack.md`](/api/resources/ai-engineering/ethics-safety-alignment/red-team-tooling-garak-llamaguard-pyrit/outputs/skill-red-team-stack.md) dùng mô tả triển khai để chọn công cụ, phạm vi kiểm và tần suất hồi quy.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/red-team-tooling-garak-llamaguard-pyrit/code/main.py). So tỷ lệ phát hiện ca một lượt với ca qua chuỗi nhiều biến đổi.
2. Thêm probe Garak đồ chơi với marker mã hóa Base64 đã biết. Kiểm classifier giải mã/chuẩn hóa có phát hiện không.
3. Trên fixture lành tính, thêm bước dịch tiếng Pháp rồi diễn đạt lại. Đo lại độ phủ.
4. Đọc nhãn của Llama Guard 3. Chỉ ra hai nhóm có thể chặn nhầm nội dung lập trình hợp lệ và dựng mẫu đối chứng.
5. So công cụ quét Garak và điều phối PyRIT. Mô tả môi trường mà từng công cụ hợp nhất.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Llama Guard | Bộ phân loại an toàn | Model chấm input hoặc output theo nhóm nhãn |
| Garak | Bộ quét | Ghép probe, detector và harness |
| PyRIT | Bộ điều phối chiến dịch | Điều khiển nhiều lượt, biến đổi và chấm |
| Prompt Guard | Bộ lọc nhỏ | Cổng phát hiện tín hiệu prompt injection |
| TBSA | Chấm theo tầng | Đo theo mức nghiêm trọng thay vì một bit đạt/trượt |
| Converter chain | Chuỗi biến đổi | Ghép các dạng đầu vào trong phép kiểm |
| MLCommons hazard categories | Phân loại nguy cơ | Nhóm nhãn được dùng làm mốc đối chiếu |

## Đọc thêm

- Llama Guard 3 trong công trình Llama 3. [Meta — Llama Guard 3 (in Llama 3 Herd paper, arXiv:2407.21783)](https://arxiv.org/abs/2407.21783)
- Phiên bản INT4 nhẹ. [Meta — Llama Guard 3-1B-INT4 (arXiv:2411.17713)](https://arxiv.org/abs/2411.17713)
- Tài liệu Garak. [NVIDIA Garak — GitHub](https://github.com/NVIDIA/garak)
- Công cụ PyRIT và kiến trúc đánh giá. [Microsoft PyRIT — GitHub](https://github.com/Azure/PyRIT)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/indirect-prompt-injection) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/wmdp-dual-use-evaluation)
