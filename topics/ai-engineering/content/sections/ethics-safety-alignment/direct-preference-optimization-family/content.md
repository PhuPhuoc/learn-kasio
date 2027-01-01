---
schema: 1
id: direct-preference-optimization-family
legacyId: phase-18-ethics-safety-alignment/03-direct-preference-optimization-family
title: Họ phương pháp tối ưu sở thích trực tiếp
order: 3
numLabel: "03"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, so sánh sáu hàm mất mát )
prereq: Phase 18, Bài 01–02 và Phase 10, Bài 08
summary: Rafailov và cộng sự (2023) chỉ ra nghiệm tối ưu của RLHF với phạt KL có
  dạng đóng. Từ đó có thể tối ưu chính sách trực tiếp trên dữ liệu sở thích.
  IPO, KTO, SimPO, ORPO và BPO thay đổi các giả định hoặc mục tiêu khác nhau của
  DPO. Bài gốc mô tả các thuật toán trực tiếp phổ biến trong hậu huấn luyện tiên
  tiến năm 2026. Hiện tượng Goodhart của bài 02 vẫn hiện diện.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/docs/en.md
---

## Mục tiêu học tập

- Suy ra công thức DPO từ nghiệm tối ưu RLHF *(chú thích: học tăng cường từ phản hồi con người)* có KL.
- Nêu hạn chế mà IPO, KTO, SimPO, ORPO và BPO nhắm tới.
- Phân biệt mức chênh thưởng ngầm với cường độ sở thích và hiểu ánh xạ đồng nhất trong IPO.
- Giải thích vì sao không có RM tường minh mà thuật toán trực tiếp vẫn tối ưu quá mức.

## Vấn đề

Mục tiêu RLHF ở bài 01:

```math
\max_{\pi} \; \mathbb{E}_{x, y \sim \pi} \big[ r(x, y) \big] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

có nghiệm tối ưu dạng đóng:

```math
\pi^*(y \mid x) = \frac{1}{Z(x)} \, \pi_{\text{ref}}(y \mid x) \exp\!\left(\frac{r(x, y)}{\beta}\right)
```

Đảo công thức cho ta phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* ngầm theo tỷ số chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*:

```math
r(x, y) = \beta \log \frac{\pi^*(y \mid x)}{\pi_{\text{ref}}(y \mid x)} + \beta \log Z(x)
```

Thay vào likelihood Bradley–Terry, hạng chuẩn hóa `Z(x)` triệt tiêu vì hai phản hồi cùng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* còn lại phụ thuộc chính sách mà ta tối ưu. Đây là DPO. Lập luận dựa trên giả định có thể tới nghiệm, dữ liệu sở thích phù hợp phân phối và chính sách tham chiếu là mốc hữu ích. Các biến thể nhắm vào các trường hợp những giả định này chưa tốt.

## Khái niệm

### DPO (Rafailov và cộng sự, 2023)

```math
L_{\text{DPO}} = -\log \sigma\!\left(
  \beta \log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)}
  - \beta \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}
\right)
```

Ba vấn đề:

- Chênh lệch phần thưởng ngầm dựa trên log-ratio có miền giá trị không bị chặn, dù nhãn có thể chỉ phản ánh sở thích rất nhẹ.
- DPO ưu tiên chênh log-prob. Log-prob tuyệt đối của câu được chọn vẫn có thể giảm nếu câu bị loại giảm nhanh hơn. Đây là Degraded Chosen Response.
- Các cặp mà cả hai câu có xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* thấp dưới mô hình tham chiếu dễ cho tín hiệu thưởng ngầm kém ổn định.

### IPO (Azar và cộng sự, 2024)

Identity Preference Optimization dùng ánh xạ đồng nhất và sai số bình phương tới một biên hữu hạn ở bài toán cặp nhãn minh họa:

```math
L_{\text{IPO}} = \left( \log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)} - \frac{1}{2\beta} \right)^2
```

Điểm đích `1/(2 beta)` hữu hạn. Nó ngăn chính mất mát thưởng thêm cho việc đẩy biên lên vô hạn. Biên của từng dự đoán vẫn có thể lệch điểm đích.

### KTO (Ethayarajh và cộng sự, 2024)

Kahneman–Tversky Optimization dùng phản hồi nhị phân «mong muốn/không mong muốn» trên từng mẫu. Utility lấy cảm hứng từ lý thuyết triển vọng, so phần lợi/hại với một mốc:

```math
v(x, y) = \sigma\!\left(\beta \log \frac{\pi(y \mid x)}{\pi_{\text{ref}}(y \mid x)} - z_{\text{ref}}\right)
```

Dùng trọng số khác nhau cho lợi và hại. Nhãn đơn lẻ thường dễ thu hơn cặp so sánh. Công thức là phác thảo của giá trị; loss đầy đủ xử lý hai nhóm nhãn với các dấu và trọng số tương ứng.

### SimPO (Meng và cộng sự, 2024)

Simple Preference Optimization bỏ chính sách tham chiếu trong loss và chuẩn hóa log-likelihood theo độ dài:

```math
L_{\text{SimPO}} = -\log \sigma\!\left(
  \frac{\beta}{|y_w|} \log \pi(y_w \mid x)
  - \frac{\beta}{|y_l|} \log \pi(y_l \mid x)
  - \gamma
\right)
```

Biên gamma tách hai đầu ra. Chuẩn hóa độ dài ở cấp token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* giảm ảnh hưởng của so tổng log-prob trên các chuỗi dài ngắn khác nhau.

### ORPO (Hong và cộng sự, 2024)

Odds-Ratio Preference Optimization thêm hạng sở thích vào negative log-likelihood chuẩn của SFT:

```math
\begin{aligned}
L_{\text{ORPO}} &= L_{\text{NLL}}(y_w) + \lambda L_{\text{OR}} \\
L_{\text{OR}} &= -\log \sigma\!\left(\log \frac{\text{odds}(y_w)}{\text{odds}(y_l)}\right)
\end{aligned}
```

Hạng NLL giữ tín hiệu bắt chước đầu ra được chọn. Có thể tập trong một giai đoạn từ mô hình cơ sở, với một mục tiêu gộp, thay vì cần checkpoint SFT tham chiếu riêng.

### BPO (bản nộp ICLR 2026)

Bài OpenReview b97EwMUWu7 phân tích Degraded Chosen Response. BPO thêm điều chỉnh hạn chế giảm log-prob tuyệt đối của câu được chọn. Bản gốc dẫn mức cải thiện +10,1% trên suy luận toán với Llama 3.1 8B Instruct so với DPO trong thử nghiệm của công trình. Đọc đúng phép so, tập đo và định nghĩa điểm trước khi khái quát.

### Tối ưu quá mức trong các thuật toán trực tiếp

Công trình của Rafailov và cộng sự (NeurIPS 2024) thử DPO, IPO và SLiC trên nhiều tập và ngân sách KL. Các đường thưởng đối chứng theo KL vẫn tăng rồi giảm tương tự Gao. Thưởng ngầm được dùng trên cả mẫu ngoài phân phối và chính quy KL chưa loại được hiện tượng. Với DPO, áp lực đi qua tỷ số so với tham chiếu. Dữ liệu, kiểm định độc lập, tập hợp bộ chấm và dừng sớm vẫn có vai trò.

### Chọn phương pháp theo bài toán

- Có nhiều cặp sở thích, bắt đầu với DPO beta bảo thủ. Nếu thiên lệch độ dài rõ, thử SimPO.
- Có nhãn nhị phân không ghép cặp, thử KTO.
- Muốn huấn luyện một giai đoạn từ mô hình cơ sở, thử ORPO.
- Log-prob của câu được chọn giảm trong DPO, thử BPO.
- Mức sở thích đa dạng và DPO bão hòa, thử IPO.

So các lựa chọn trên cùng bộ eval. Phương án phù hợp với toán có thể khác phương án phù hợp với hành vi an toàn.

![Sáu hàm mất mát từ lựa chọn dữ liệu và mô hình thưởng](assets/03-direct-preference-optimization-family.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/direct-preference-optimization-family/code/main.py) so sáu loss trên dữ liệu sở thích đồ chơi với cường độ thay đổi theo cặp. Mỗi loss dùng cùng mẫu khoảng 500 cặp và chính sách softmax nhỏ. So tỷ lệ thắng, thay đổi log-prob câu được chọn và độ trải phần thưởng ngầm. Demo là phép xấp xỉ để đọc khuynh hướng, không thay cho triển khai thuật toán đầy đủ.

## Đưa vào dự án

[`outputs/skill-preference-loss-selector.md`](/api/resources/ai-engineering/ethics-safety-alignment/direct-preference-optimization-family/outputs/skill-preference-loss-selector.md) dùng thống kê dữ liệu ghép cặp hay nhãn đơn, cường độ, phân phối độ dài và mục tiêu một hoặc hai giai đoạn để đề xuất loss và giới hạn cần theo dõi.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/direct-preference-optimization-family/code/main.py). Báo mức đổi log-prob câu được chọn của DPO và BPO. Kiểm liệu BPO có giữ xác suất tuyệt đối cao hơn ở cấu hình của demo.
2. Cho tất cả cặp cùng độ mạnh sở thích. Loss nào ổn định nhất, loss nào suy giảm? Giải thích vai trò biên hữu hạn của IPO.
3. Cho câu bị loại dài gấp đôi câu được chọn rồi giữ nguyên giả định còn lại. Đo chênh lệch của DPO và SimPO.
4. Tái lập một phép đo nhỏ của kết quả tối ưu quá mức. Vẽ chỉ số KL/chênh điểm lựa chọn theo beta và xem điểm đối chứng biến động ra sao ở beta lớn.
5. Đọc tóm tắt BPO (OpenReview b97EwMUWu7). Ghi hạng hiệu chỉnh thêm vào DPO và đối chiếu với hiện thực mô phỏng trong [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/direct-preference-optimization-family/code/main.py).

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| DPO | Tối ưu sở thích trực tiếp | Loss trên chính sách, suy từ nghiệm RLHF |
| Implicit reward | Thưởng ngầm | Beta nhân log-ratio chính sách so với mốc |
| IPO | Tối ưu sở thích đồng nhất | Hồi quy biên về đích hữu hạn |
| KTO | Sở thích không ghép cặp | Utility theo nhãn đơn và cách đánh trọng số lợi/hại |
| SimPO | Sở thích đơn giản | Chuẩn hóa theo độ dài và biên, bỏ tham chiếu tường minh |
| ORPO | Sở thích theo odds ratio | Gộp NLL và hạng sở thích trong một giai đoạn |
| BPO | Bảo toàn hành vi | Hạn chế giảm xác suất của câu được chọn |
| Degraded Chosen | Câu được chọn giảm điểm | Log-prob tuyệt đối giảm dù chênh lệch tăng |
| DAA | Thuật toán căn chỉnh trực tiếp | Cách huấn luyện từ loss sở thích không cần RM tường minh |

## Đọc thêm

- DPO và suy dẫn từ nghiệm RLHF. [Rafailov et al. — Direct Preference Optimization (NeurIPS 2023, arXiv:2305.18290)](https://arxiv.org/abs/2305.18290)
- Khung lý thuyết và IPO. [Azar et al. — A General Theoretical Paradigm to Understand Learning from Human Preferences (AISTATS 2024, arXiv:2310.12036)](https://arxiv.org/abs/2310.12036)
- Utility theo lý thuyết triển vọng của KTO. [Ethayarajh et al. — KTO: Model Alignment as Prospect Theoretic Optimization (arXiv:2402.01306)](https://arxiv.org/abs/2402.01306)
- SimPO với chuẩn hóa độ dài. [Meng, Xia, Chen — SimPO (NeurIPS 2024, arXiv:2405.14734)](https://arxiv.org/abs/2405.14734)
- ORPO và huấn luyện một giai đoạn. [Hong, Lee, Thorne — ORPO (EMNLP 2024, arXiv:2403.07691)](https://arxiv.org/abs/2403.07691)
- BPO và suy giảm xác suất của câu được chọn. [BPO — Behavior Preservation Optimization (ICLR 2026 OpenReview b97EwMUWu7)](https://openreview.net/forum?id=b97EwMUWu7)
- Bằng chứng tối ưu quá mức ở DAA. [Rafailov et al. — Scaling Laws for RM Overoptimization in DAAs (NeurIPS 2024, arXiv:2406.02900)](https://arxiv.org/abs/2406.02900)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/reward-hacking-goodhart) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/sycophancy-rlhf-amplification)
