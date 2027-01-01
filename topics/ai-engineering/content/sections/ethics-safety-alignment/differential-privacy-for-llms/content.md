---
schema: 1
id: differential-privacy-for-llms
legacyId: phase-18-ethics-safety-alignment/22-differential-privacy-for-llms
title: Quyền riêng tư vi sai cho LLM
order: 22
numLabel: "22"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn, mô phỏng nhiễu DP-SGD và ngân sách)
prereq: Phase 01, Bài 09 và Phase 10, Bài 01
summary: DP-SGD thêm nhiễu vào cập nhật gradient để có bảo đảm hình thức $(ε,
  δ)$. Chi phí về tính toán, bộ nhớ và chất lượng có thể lớn, nên cấu hình năm
  2025 thường dùng tinh chỉnh tiết kiệm tham số với LoRA và DP-SGD. Các nghiên
  cứu dùng mẫu canary (Duan và cộng sự, 2024) báo cáo suy luận thành viên đạt ít
  thành công trên mô hình ngôn ngữ. Các nghiên cứu trích xuất (Carlini và cộng
  sự, 2021, Nasr và cộng sự, 2025) lại thu được văn bản ghi nhớ nguyên văn.
  Nghiên cứu arXiv:2503.06808 giải thích chênh lệch qua thứ được đo và đề xuất
  canary mới cho kiểm toán DP. PMixED dùng hỗn hợp chuyên gia khi suy luận, còn
  một hướng khác dùng sinh dữ liệu tổng hợp có DP. Việc công khai điểm tin cậy
  cũng có thể tạo kênh rò rỉ tùy cơ chế xuất kết quả.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa quyền riêng tư vi sai $(ε, δ)$ và nêu quy trình DP-SGD.
- Giải thích vì sao suy luận thành viên trên canary và trích xuất dữ liệu cho kết quả khác nhau.
- Mô tả PMixED và quyền riêng tư khi suy luận.
- Mô tả rủi ro rò rỉ qua phản hồi điểm tin cậy của LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.

## Vấn đề

LLM có thể ghi nhớ nguyên văn. Carlini và cộng sự (2021) thu hồi được văn bản huấn luyện từ mô hình đưa vào sử dụng. DP là biện pháp bảo vệ hình thức bằng cách giới hạn thay đổi phân phối đầu ra khi thêm hoặc bỏ một mẫu huấn luyện. Giá trị $ε$ công bố cần được xem cùng mô hình đe dọa, cơ chế xuất kết quả và phạm vi bảo đảm.

## Khái niệm

### Quyền riêng tư vi sai $(ε, δ)$

Với thuật toán ngẫu nhiên $M $, mọi cặp tập dữ liệu kề nhau $ D,D'$ khác một mẫu và mọi tập kết quả $ S$, DP yêu cầu:

```math
P(M(D) \in S) \le e^{\varepsilon} \cdot P(M(D') \in S) + \delta.
```

$ε $ giới hạn hệ số chênh xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*, còn $ δ$ là số hạng sai số cộng cho bất đẳng thức. Nhờ đó, đầu ra chuyển tải ít thông tin hơn về sự có mặt của một mẫu cụ thể.

### DP-SGD

Theo Abadi và cộng sự (2016):

1. Lấy một mini-batch.
2. Tính gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* riêng cho từng mẫu.
3. Cắt chuẩn gradient mỗi mẫu theo ngưỡng $C$.
4. Cộng gradient đã cắt rồi thêm nhiễu Gaussian có độ lệch chuẩn $σC$.
5. Dùng tổng có nhiễu để cập nhật tham số.

Bộ hạch toán quyền riêng tư (như Moments Accountant hoặc Rényi DP accountant) theo dõi chi phí qua các bước. Một số nghiên cứu LLM báo cáo $ε $ khoảng 1–10 tùy cấu hình, đây là khoảng minh họa. Giá trị thích hợp phụ thuộc dữ liệu, mô hình đe dọa và mục tiêu chất lượng. $ ε$ nhỏ hơn thường đòi hỏi nhiều nhiễu hơn.

### LoRA kết hợp DP-SGD

Cập nhật riêng tư toàn bộ mô hình lớn rất tốn chi phí. LoRA của Hu và cộng sự (2022) giới hạn cập nhật vào adapter nhỏ, giảm bộ nhớ cần cho gradient theo mẫu. Với mô hình nền cố định, bảo đảm về dữ liệu tinh chỉnh áp dụng cho adapter được huấn luyện bằng DP. Nguồn và cách huấn luyện mô hình nền cần đánh giá riêng.

### Hai dòng bằng chứng 2024–2025

- **Suy luận thành viên trên canary (Duan và cộng sự, 2024):** Chèn mẫu duy nhất và đánh giá việc phân biệt mẫu có xuất hiện trong dữ liệu huấn luyện. Một số phép thử thành công hạn chế.
- **Trích xuất dữ liệu (Carlini, 2021, Nasr và cộng sự, 2025):** Đo lượng văn bản huấn luyện có thể được khôi phục nguyên văn từ mô hình. Báo cáo cho thấy ghi nhớ đáng kể.

Theo arXiv:2503.06808 (tháng 3/2025), hai phép đo đặt câu hỏi khác nhau. Một phép hỏi liệu một mẫu định trước có thuộc tập huấn luyện, còn phép kia hỏi mẫu nào trong tập có thể khôi phục được. Canary không đại diện cho các mẫu dễ trích xuất nhất có thể đánh giá thấp rủi ro ở phần đuôi phân phối. Nghiên cứu thiết kế canary mới cho kiểm thử dựa trên loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, không cần mô hình bóng, và thực hiện kiểm toán thực nghiệm cho một LLM học dữ liệu thực với cấu hình DP thực tế.

### Các phương án thay thế

- **PMixED (arXiv:2403.15638):** Dự đoán riêng tư khi suy luận bằng cách tổng hợp các phân phối token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kế tiếp từ chuyên gia học trên các phân mảnh. Cơ chế tổng hợp cung cấp bảo đảm DP.
- **Dữ liệu tổng hợp có DP (Google Research, 2024):** Tinh chỉnh LoRA bằng DP-SGD, sinh bộ dữ liệu tổng hợp và dùng dữ liệu đó để huấn luyện bộ phân loại hạ nguồn.

Hai cách này tránh chi phí của cập nhật toàn bộ tham số bằng DP-SGD. Mỗi cơ chế có phạm vi và mô hình đe dọa riêng.

### Rò rỉ qua phản hồi điểm tin cậy

Bản gốc gọi hướng nghiên cứu này là “Differential Privacy Reversal via LLM Feedback”. Điểm tin cậy có thể tiết lộ thông tin về thành viên hoặc đặc trưng, nhất là nếu đường phản hồi dùng thêm dữ liệu nằm ngoài cơ chế DP đã công bố. Có thể ẩn điểm hoặc lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* nếu không cần độ phân giải cao, sau đó kiểm thử bằng hồ sơ giả lập. Hậu xử lý thuần túy từ một mô hình đã có DP giữ nguyên bảo đảm hình thức đối với dữ liệu được bảo vệ. Một phép thử thành công trong phạm vi mức bảo đảm hiện tại hoặc trên dữ liệu ngoài phạm vi đó cần được diễn giải đúng bối cảnh.

### Vị trí trong Phase 18

Bài 20–21 bàn về thiên lệch và công bằng. Bài 22 về quyền riêng tư. Bài 23 về nguồn gốc đầu ra qua watermark. Bài 27 xét quản trị nguồn dữ liệu huấn luyện.

![Nhiễu và độ chính xác trong demo DP-SGD](assets/22-differential-privacy-for-llms.png)

Một lần chạy demo trong ZIP trên dữ liệu tổng hợp. Độ chính xác có thể dao động theo nhiễu và seed. Ngân sách của demo dùng công thức xấp xỉ để giảng dạy.

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/differential-privacy-for-llms/code/main.py) mô phỏng DP-SGD trên dữ liệu phân loại nhị phân toy. Bản demo quét hệ số nhiễu $σ $. Có thể sửa ngưỡng cắt $ C$ rồi theo dõi ngân sách ước lượng và độ chính xác. Bộ tính ngân sách trong demo nhằm minh họa. Phép thử canary ở bài tập là phần mở rộng: chèn mẫu giả riêng để đánh giá bằng log-loss trước và sau DP.

## Đưa vào sử dụng

[`outputs/skill-dp-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/differential-privacy-for-llms/outputs/skill-dp-audit.md) kiểm tra giá trị $(ε, δ)$, cách hạch toán, quy trình đánh giá suy luận thành viên và bề mặt rò rỉ điểm tin cậy.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/differential-privacy-for-llms/code/main.py). Quét $σ \in \lbrace 0.5, 1.0, 2.0 \rbrace $ và báo cáo đánh đổi giữa ngân sách $(ε, δ)$ với độ chính xác. Xác định mức nhiễu mà chất lượng giảm mạnh trong thí nghiệm.
2. Chèn một canary tổng hợp và triển khai phép kiểm dựa trên log-loss. Đo tỷ lệ phát hiện trước và sau DP-SGD ở $σ=1$.
3. Đọc Nasr và cộng sự (2025). Vì sao mức $ε$ trung bình vẫn có thể phù hợp với kết quả trích xuất quan sát được? Điều đó có hệ quả gì khi dùng suy luận thành viên làm phép đánh giá?
4. Thiết kế triển khai PMixED áp dụng bảo vệ lúc suy luận. Nêu mô hình đe dọa và phạm vi của bảo đảm, rồi đối chiếu với DP-SGD.
5. Vẽ luồng rò rỉ điểm tin cậy trên hồ sơ giả. Thiết kế biện pháp giảm rò rỉ và ước lượng chi phí triển khai.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| DP | Quyền riêng tư vi sai | Giới hạn thay đổi phân phối đầu ra giữa hai tập dữ liệu kề nhau |
| DP-SGD | SGD có nhiễu | Cắt gradient theo từng mẫu và thêm nhiễu Gaussian |
| LoRA + DP-SGD | Tinh chỉnh riêng tư tiết kiệm tham số | Huấn luyện adapter hạng thấp bằng DP-SGD |
| MIA | Suy luận thành viên | Xác định một mẫu có nằm trong tập huấn luyện hay không |
| Canary | Mẫu thăm dò chèn vào | Mẫu riêng dùng để đo rò rỉ |
| PMixED | Hỗn hợp dự đoán riêng tư | Áp dụng DP lúc suy luận trên các phân phối token kế tiếp |
| DP Reversal | Rò rỉ qua điểm tin cậy | Kịch bản nhận diện lại bằng thông tin từ điểm tin cậy |

## Đọc thêm

- Thuật toán DP-SGD nền tảng. [Abadi et al. — DP-SGD (arXiv:1607.00133)](https://arxiv.org/abs/1607.00133)
- Nghiên cứu nền tảng về ghi nhớ và trích xuất. [Carlini et al. — Extracting Training Data (arXiv:2012.07805)](https://arxiv.org/abs/2012.07805)
- Suy luận thành viên trên canary. [Duan et al. — Canary MIA on LLMs (arXiv:2402.07841, 2024)](https://arxiv.org/abs/2402.07841)
- Kiểm toán DP và lý giải chênh lệch giữa các phép đánh giá. [Kowalczyk et al. — Auditing DP for LLMs (arXiv:2503.06808, March 2025)](https://arxiv.org/abs/2503.06808)
- Dự đoán riêng tư khi suy luận. [PMixED (arXiv:2403.15638)](https://arxiv.org/abs/2403.15638)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/fairness-criteria-group-individual-counterfactual) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/watermarking-synthid-stable-signature-c2pa)
