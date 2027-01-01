---
schema: 1
id: fairness-criteria-group-individual-counterfactual
legacyId: phase-18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual
title: Tiêu chí công bằng theo nhóm, cá nhân và phản thực
order: 21
numLabel: "21"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, đối chiếu ba tiêu chí)
prereq: Phase 18, Bài 20 và Phase 02 về ML cổ điển
summary: Công bằng nhóm xem các tỷ lệ như tỷ lệ được chọn, tỷ lệ dương tính
  thật/giả và giá trị dự báo giữa các nhóm. Công bằng cá nhân theo Dwork và cộng
  sự (2012) đòi hỏi người tương tự nhận quyết định tương tự, thể hiện bằng điều
  kiện Lipschitz. Công bằng phản thực theo Kusner và cộng sự (2017) hỏi quyết
  định với một người có giữ nguyên nếu thuộc tính nhạy cảm của họ thay đổi trong
  mô hình nhân quả hay không. Nghiên cứu NeurIPS 2024 nêu đánh đổi giữa công
  bằng phản thực và độ chính xác, và đưa ra phương pháp chuyển mô hình dự đoán
  tối ưu nhưng thiếu công bằng thành mô hình công bằng phản thực với tổn thất có
  chặn. Phản thực truy ngược (arXiv:2401.13935) tránh phải can thiệp trực tiếp
  lên thuộc tính được bảo vệ. Một bài ICLR Blogposts 2024 thảo luận các điều
  kiện trên đồ thị nhân quả mà một số tiêu chí nhóm kéo theo công bằng phản
  thực.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md
---

## Mục tiêu học tập

- Nêu ba tiêu chí công bằng nhóm và một kết quả bất khả đồng thời.
- Mô tả điều kiện Lipschitz cho công bằng cá nhân theo Dwork và cộng sự.
- Giải thích công bằng phản thực và sự phụ thuộc vào đồ thị nhân quả.
- Giải thích cách phản thực truy ngược tránh can thiệp giả định trực tiếp lên thuộc tính được bảo vệ.

## Vấn đề

Bài 20 nói về đo thiên lệch. Bài 21 xác định phép đo phục vụ tiêu chuẩn nào. Một mô hình có thể đạt công bằng nhóm nhưng bỏ qua công bằng cá nhân, hoặc đạt công bằng phản thực nhưng lệch theo nhóm. Chọn tiêu chuẩn là quyết định về chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* của ứng dụng.

## Khái niệm

### Công bằng nhóm

Gọi $Y $ là dự đoán, $ Y^*$ là nhãn thật và $ A$ là thuộc tính nhóm.

- **Ngang bằng nhân khẩu học (demographic parity):** `P(Y=1 | A=a) = P(Y=1 | A=a')`. Tỷ lệ được chọn bằng nhau.
- **Ngang bằng tỷ lệ lỗi (equalized odds):** `P(Y=1 | Y*=y, A=a) = P(Y=1 | Y*=y, A=a')`. Tỷ lệ dương tính thật và giả bằng nhau.
- **Ngang bằng độ chính xác có điều kiện theo dự đoán:** `P(Y*=y | Y=y, A=a) = P(Y*=y | Y=y, A=a')`. Giá trị dự báo dương và âm bằng nhau.

Các kết quả của Chouldechova và Kleinberg–Mullainathan–Raghavan (2017) chỉ ra các đánh đổi khi tỷ lệ nền khác nhau. Cụ thể, với bộ phân loại không hoàn hảo và không suy biến, cân bằng tỷ lệ lỗi nói chung xung đột với cân bằng giá trị dự báo. Khi tỷ lệ nền khác nhau, việc đồng thời cân bằng tỷ lệ được chọn và tỷ lệ lỗi cũng áp đặt những ràng buộc chặt lên bộ phân loại.

### Công bằng cá nhân

Theo Dwork và cộng sự, ánh xạ quyết định $f $ công bằng cá nhân theo độ tương tự $ d $ của tác vụ nếu tồn tại hằng số Lipschitz $ L$ sao cho `|f(x) - f(x')| ≤ L × d(x, x')`. Người tương tự nhận quyết định tương tự. Định nghĩa $d$ đòi hỏi lựa chọn chính sách cho tác vụ.

### Công bằng phản thực

Theo Kusner và cộng sự, dự đoán công bằng phản thực với cá nhân $i $ nếu dự đoán không thay đổi khi thuộc tính nhạy cảm của $ i$ thay đổi trong phản thực của mô hình nhân quả. Cần đồ thị có hướng không chu trình (DAG). Cơ sở của kết luận phụ thuộc vào giả định nhân quả của DAG.

### Đánh đổi giữa công bằng phản thực và độ chính xác

Kết quả NeurIPS 2024 nêu một đánh đổi nội tại. Phương pháp không phụ thuộc loại mô hình có thể chuyển bộ dự đoán tối ưu nhưng thiếu công bằng thành bộ dự đoán công bằng phản thực với mức mất chính xác có chặn. Tổn thất phụ thuộc vào mức ảnh hưởng của hệ số gắn với thuộc tính nhạy cảm trong bộ dự đoán tối ưu ban đầu.

### Phản thực truy ngược

Phản thực dạng can thiệp có thể hỏi quyết định sẽ thay đổi thế nào nếu một thuộc tính như giới thay đổi trong mô hình nhân quả. Cách hỏi này có thể khó diễn giải hoặc khó chấp nhận trong một bối cảnh có thuộc tính được bảo vệ. Phản thực truy ngược (arXiv:2401.13935, tháng 1/2024) dùng giả định về những thay đổi của các biến nền, rồi truy ngược để tìm các tổ hợp dẫn đến kết quả phản thực. Hiệu lực pháp lý của một phép đánh giá phụ thuộc vào bối cảnh và quy định áp dụng.

### Liên hệ giữa các tiêu chí

ICLR Blogposts 2024 thảo luận trường hợp một số ràng buộc công bằng nhóm có thể kéo theo công bằng phản thực khi cho trước một DAG nhân quả. Các nhóm tiêu chí phản ánh những khía cạnh khác nhau của cấu trúc nhân quả. Các kết quả bất khả đồng thời dưới giả định tỷ lệ nền chênh lệch vẫn áp dụng.

### Vị trí trong Phase 18

Bài 20 đo thiên lệch. Bài 21 định nghĩa công bằng, Bài 22 bàn về quyền riêng tư vi sai và Bài 23 về watermark. Nhóm chủ đề này bổ sung khía cạnh phân bổ cho các Bài 7–11 về đánh lừa.

![Mỗi họ công bằng đặt một câu hỏi](assets/21-fairness-criteria-group-individual-counterfactual.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/fairness-criteria-group-individual-counterfactual/code/main.py) tạo dữ liệu phân loại nhị phân toy có một thuộc tính nhạy cảm và tỷ lệ nền không bằng nhau. Tính ba nhóm chỉ số trên bộ phân loại đơn giản. Sau đó đổi trọng số hướng tới ngang bằng nhân khẩu học và quan sát ảnh hưởng lên hai tiêu chí còn lại.

## Đưa vào sử dụng

[`outputs/skill-fairness-criterion.md`](/api/resources/ai-engineering/ethics-safety-alignment/fairness-criteria-group-individual-counterfactual/outputs/skill-fairness-criterion.md) xác định tiêu chí trong tuyên bố hoặc chính sách, xem các tiêu chí còn lại có đạt được dưới giả định tỷ lệ nền đã nêu hay không và ghi lại DAG nhân quả mà tuyên bố dựa vào.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/fairness-criteria-group-individual-counterfactual/code/main.py). Báo cáo ba nhóm chỉ số theo dữ liệu mặc định. Đổi trọng số hướng tới ngang bằng nhân khẩu học rồi tính lại.
2. Cài phép đo của Dwork và cộng sự bằng L2 trên các đặc trưng không nhạy cảm. Đếm số cặp vi phạm Lipschitz với $L=1$.
3. Đọc Kusner và cộng sự (2017). Vẽ DAG nhân quả có hai đặc trưng cho bài toán chấm hồ sơ, rồi xác định điều kiện công bằng phản thực.
4. Nêu một tình huống tuân thủ trong đó việc tránh dùng can thiệp trực tiếp lên thuộc tính được bảo vệ có ý nghĩa.
5. Chọn hai trong ba tiêu chí của [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/fairness-criteria-group-individual-counterfactual/code/main.py) và nêu một giả định nhân quả để chúng tương đương.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi ngắn | Ý nghĩa |
|---|---|---|
| Demographic parity | Tỷ lệ được chọn ngang bằng | Xác suất dự đoán dương bằng nhau giữa các nhóm |
| Equalized odds | TPR và FPR ngang bằng | Cân bằng tỷ lệ dương tính thật và giả |
| Conditional use accuracy | PPV và NPV ngang bằng | Cân bằng giá trị dự báo theo nhãn dự đoán |
| Individual fairness | Điều kiện Lipschitz | Người tương tự nhận quyết định tương tự |
| Counterfactual fairness | Công bằng phản thực | Dự đoán bất biến dưới thay đổi thuộc tính trong mô hình nhân quả |
| Backtracking counterfactual | Phản thực truy ngược | Suy ngược từ kết quả sang điều kiện nền của phản thực |
| Impossibility theorem | Kết quả bất khả đồng thời | Một số tiêu chí nhóm xung đột khi tỷ lệ nền khác nhau |

## Đọc thêm

- Công bằng cá nhân. [Dwork et al. — Fairness through Awareness (arXiv:1104.3913)](https://arxiv.org/abs/1104.3913)
- Công bằng phản thực. [Kusner, Loftus, Russell, Silva — Counterfactual Fairness (arXiv:1703.06856)](https://arxiv.org/abs/1703.06856)
- Kết quả bất khả đồng thời. [Chouldechova — Fair prediction with disparate impact (arXiv:1703.00056)](https://arxiv.org/abs/1703.00056)
- Phản thực truy ngược. [Backtracking Counterfactuals (arXiv:2401.13935)](https://arxiv.org/abs/2401.13935)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/bias-representational-harm) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/differential-privacy-for-llms)
