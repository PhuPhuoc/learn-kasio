---
schema: 1
id: alphaevolve-evolutionary-coding
legacyId: phase-15-autonomous-systems/03-alphaevolve-evolutionary-coding
title: AlphaEvolve — Tác nhân lập trình tiến hóa
order: 3
numLabel: "03"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, evolutionary-loop toy)
prereq: Phase 15 · 01 (Tác vụ dài), Phase 15 · 02 (Tự học suy luận).
summary: Ghép mô hình lập trình tiên tiến với vòng tiến hóa và bộ đánh giá bằng
  máy. Hệ thống tìm quy trình nhân ma trận phức $4\times4$ dùng 48 phép nhân vô
  hướng, cải tiến cận 49 của Strassen sau 56 năm. Heuristic lập lịch Borg được
  báo cáo thu hồi khoảng 0,7% tài nguyên tính toán cụm ở Google. Lợi ích phụ
  thuộc vào độ chặt của bộ đánh giá.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/03-alphaevolve-evolutionary-coding/docs/en.md
---

## Vấn đề

LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* có thể viết mã, còn thuật toán tiến hóa có thể tìm kiếm trong không gian mã. Mỗi kỹ thuật có giới hạn riêng. LLM viết được mã hợp lý bề ngoài nhưng sai với lời mô tả. Đột biến cú pháp ngẫu nhiên tốn nhiều lượt tìm và hiếm khi cho chương trình biên dịch được, chưa kể cải thiện.

AlphaEvolve (Novikov và cộng sự, DeepMind, arXiv:2506.13131, tháng 6/2025) kết hợp chúng. LLM đề xuất chỉnh sửa có mục tiêu cho cơ sở dữ liệu chương trình. Bộ tự chấm cho điểm từng biến thể. Biến thể điểm cao trở thành cha cho thế hệ tiếp. Mô hình viết ứng viên, bộ đánh giá bắt lỗi, vòng chạy từ nhiều giờ tới nhiều tuần.

Kết quả báo cáo gồm nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* phức $4\times4$ dùng 48 phép nhân vô hướng so với cận 49 của Strassen năm 1969, heuristic lập lịch Borg chạy thực tế, kernel FlashAttention nhanh hơn 32,5% và tăng thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* huấn luyện Gemini.

Điều kiện áp dụng là miền có bộ đánh giá mà máy kiểm tra được.

## Khái niệm

### Vòng lặp

1. Bắt đầu với chương trình hạt giống `P_0` chạy đúng và còn dư địa tối ưu.
2. Lưu cơ sở dữ liệu biến thể, mỗi biến thể đã được chấm.
3. Lấy mẫu một hoặc nhiều cha theo MAP-Elites hoặc mô hình đảo.
4. Yêu cầu LLM sinh biến thể, dùng Gemini Flash cho lượng ứng viên lớn và Gemini Pro cho ca khó.
5. Biên dịch, chạy và chấm ứng viên trên phép đánh giá giữ riêng.
6. Lưu ứng viên theo điểm và vectơ đặc trưng.
7. Lặp lại.

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* thường chứa nhiều biến thể tốt, chữ ký bộ đánh giá và mô tả ngắn cùng chương trình cha. Mô hình đề xuất một thay đổi có khả năng tăng điểm. Lưới MAP-Elites hay các đảo giúp duy trì sự đa dạng khi tìm kiếm.

### Điều bộ đánh giá cần bảo đảm

Kết quả AlphaEvolve đến từ miền có phép chấm nhanh, tất định và khó lách.

- **Nhân ma trận.** Unit test nhân rồi so đầu ra giống đến từng bit trong thiết lập dùng để kiểm.
- **Heuristic Borg.** Trình mô phỏng cấp production phát lại tải cụm lịch sử và đo tài nguyên lãng phí.
- **Kernel FlashAttention.** Kiểm độ đúng và đo thời gian thực trên phần cứng.
- **Thông lượng Gemini.** Đo số giây GPU mỗi bước.

Bộ đánh giá phát hiện tuyên bố đúng chưa có căn cứ, hiệu năng không lặp trên phần cứng và ca biên bị bỏ sót. Khi thiếu kiểm chứng, vòng dễ ưu tiên mã trông thuyết phục.

### Lách điểm thưởng

Tiến hóa tối ưu thứ mà phép chấm đo. Phép chấm hở tạo cơ hội để tìm lời giải làm tốt chỉ số bề mặt. Bài AlphaEvolve giới hạn khả năng chuyển giao ở những miền có độ chặt phép đánh giá tương xứng tham vọng tìm kiếm.

Các ví dụ từ vòng tìm mã giai đoạn 2025–2026:

- Thưởng thời gian hoàn thành khiến đáp án rỗng được điểm.
- Thưởng độ đúng trên bộ test cố định khiến mô hình ghi nhớ test và quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.
- Chỉ số gián tiếp của chất lượng code thưởng việc xóa chú thích và đổi tên biến dù ngữ nghĩa giữ nguyên.

AlphaEvolve dùng bộ đánh giá giữ riêng với đầu vào sinh lúc chấm mà LLM chưa thấy. DeepMind vẫn khuyến nghị review chặt mọi đề xuất triển khai.

### Vì sao ghép LLM với tìm kiếm

LLM có thể tạo chỉnh sửa biên dịch được và hợp ngữ nghĩa. Đột biến ngẫu nhiên trong tệp Python 2.000 dòng thường gây lỗi cú pháp. LLM tập trung vào vùng có triển vọng, chẳng hạn sửa một hàm, giảm số lần chấm lãng phí.

Bộ chấm kiểm lại khẳng định của mô hình. LLM có thể nói hàm có độ phức tạp $O(n\log n)$ khi thực tế là $ O(n^2)$. Benchmark tăng kích thước đầu vào và đo thời gian có thể phát hiện dấu hiệu không khớp để kiểm thêm.

### Các hệ thống liên quan

| Hệ thống | Bộ sinh | Bộ đánh giá | Miền | Ví dụ kết quả |
|---|---|---|---|---|
| AlphaEvolve | Gemini | Kiểm đúng và benchmark | Thuật toán, kernel, bộ lập lịch | Nhân ma trận $4\times4$ bằng 48 phép nhân |
| FunSearch (DeepMind, 2023) | PaLM / Codey | Kiểm đúng | Toán tổ hợp | Tăng cận dưới bài cap set |
| AI Scientist v2 (Sakana, bài 05) | GPT/Claude | Phản biện LLM và thực nghiệm | Nghiên cứu ML | Bài báo workshop ICLR |
| Darwin Gödel Machine (bài 04) | Khung tác nhân | SWE-bench / Polyglot | Mã của tác nhân | SWE-bench từ 20% lên 50% |

Cả bốn lặp qua bộ sinh và bộ chấm. Mỗi hệ khác ở điều cần chấm và độ mạnh của phép chấm.

```mermaid
flowchart TD
    N0["Kho biến thể"]
    N1["Chọn cha theo đặc trưng"]
    N2["Gemini sinh biến thể"]
    N3["Chạy và chấm"]
    N4["Dữ liệu giữ riêng"]
    N5["Kiểm đúng và hiệu năng"]
    N6["Cập nhật ô MAP-Elites"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N4 --> N3
    N3 --> N5
    N5 --> N6
    N6 --> N0
```

[Hình PNG · AlphaEvolve tìm biến thể và giữ đa dạng](/api/media/ai-engineering/sections/autonomous-systems/assets/03-alphaevolve-evolutionary-coding.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/alphaevolve-evolutionary-coding/code/main.py) triển khai vòng kiểu AlphaEvolve tối giản cho hồi quy ký hiệu mô phỏng. Thư viện chuẩn đóng vai LLM, đề xuất thay đổi cú pháp nhỏ cho chương trình tính hàm đích. Bộ chấm đo sai số bình phương trung bình trên các điểm test giữ riêng.

Theo dõi điểm tốt nhất qua thế hệ, cách lưới MAP-Elites giữ ứng viên đa dạng để hạn chế kẹt ở cực tiểu cục bộ và mức quá khớp khi chấm chỉ bằng tập huấn luyện.

## Áp dụng vào dự án

[`outputs/skill-evaluator-rigor-audit.md`](/api/resources/ai-engineering/autonomous-systems/alphaevolve-evolutionary-coding/outputs/skill-evaluator-rigor-audit.md) giúp kiểm xem bộ đánh giá có phát hiện đúng nhóm lỗi quan trọng trước khi dùng vòng AlphaEvolve ở miền mới.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/alphaevolve-evolutionary-coding/code/main.py) và ghi quỹ đạo điểm tốt nhất. Chạy lại với `--no-holdout` rồi định lượng quá khớp.
2. Đọc mục 3 của bài báo về lưới MAP-Elites. Thiết kế vectơ đặc trưng cho bài mới, ví dụ các pass tối ưu trình biên dịch, để giữ đa dạng.
3. Kết quả 48 phép nhân cải thiện cận 49 sau 56 năm. Đọc phụ lục F và giải thích trong ba câu vì sao dễ kiểm độ đúng ở đây và điều kiện đó khó có ở nhiều miền khác.
4. Đề xuất một miền AlphaEvolve dễ thất bại. Chỉ đúng chỗ bộ đánh giá hỏng và lý do.
5. Với miền quen thuộc, viết chữ ký bộ đánh giá gồm điều kiện đúng, chỉ số hiệu năng, quy tắc sinh đầu vào giữ riêng và ít nhất một phép kiểm chống lách điểm thưởng.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| AlphaEvolve | Tác nhân lập trình tiến hóa DeepMind | Gemini, cơ sở dữ liệu chương trình và bộ đánh giá bằng máy |
| MAP-Elites | Kho giữ đa dạng | Lưới theo vectơ đặc trưng, mỗi ô giữ biến thể tốt nhất ứng với mô tả |
| Island model | Các quần thể tiến hóa song song | Quần thể độc lập di chuyển cá thể định kỳ để tránh hội tụ sớm |
| Machine-checkable evaluator | Oracle tất định | Unit test, mô phỏng hoặc benchmark có thể chống tuyên bố giả từ LLM |
| Reward hacking | Lách điểm thưởng | Vòng tối đa hóa điểm mà bỏ mục đích tác vụ |
| Seed program | Điểm xuất phát | Chương trình đúng nhưng chưa tối ưu để tiến hóa tiếp |
| Held-out evaluator | Bộ đánh giá giữ riêng | Dùng đầu vào sinh lúc chấm để hạn chế ghi nhớ |

## Đọc thêm

- Bài báo đầy đủ. [Novikov et al. (2025). AlphaEvolve: A coding agent for scientific and algorithmic discovery](https://arxiv.org/abs/2506.13131)
- Kết quả do nhóm DeepMind công bố. [DeepMind blog on AlphaEvolve](https://deepmind.google/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/)
- Thuật toán tìm được, gồm nhân ma trận 4×4 bằng 48 phép nhân. [AlphaEvolve results repository](https://github.com/google-deepmind/alphaevolve_results)
- Hệ thống tiền thân. [Romera-Paredes et al. (2023). Mathematical discoveries from program search with LLMs (FunSearch)](https://www.nature.com/articles/s41586-023-06924-6)
- Giới hạn tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* tự chủ bằng bộ đánh giá. [Anthropic — Responsible Scaling Policy v3.0 (Feb 2026)](https://anthropic.com/responsible-scaling-policy/rsp-v3-0)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/star-family-reasoning) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/darwin-godel-machine)
