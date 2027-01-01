---
schema: 1
id: perplexity-calibration
legacyId: phase-19-capstone-projects/73-perplexity-calibration
title: Perplexity và hiệu chuẩn
order: 71
numLabel: "73"
durationMin: 90
type: Xây dựng
language: Python
prereq: Nền tảng Phase 19 Track B, các bài 70 và 71
summary: Nếu mô hình của bạn nói 90 phần trăm tự tin trên một nghìn câu trả lời
  và đúng sáu trăm câu, thì nó chưa được hiệu chuẩn tốt. Hiệu chuẩn là một nửa
  của một quá trình đánh giá đáng tin cậy. Nửa còn lại là perplexity, cho bạn
  biết mô hình có cho rằng văn bản giữ lại là hợp lý hay không.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/73-perplexity-calibration/docs/en.md
---

## Mục tiêu học tập

- Tính perplexity mức token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* trên một kho ngữ liệu giữ lại từ log-xác suất âm của token do bộ thích ứng mô hình (model adapter) cung cấp.
- Tính sai số hiệu chuẩn kỳ vọng (ECE) của một bộ phân loại hoặc bài đánh giá trắc nghiệm từ các xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* dự đoán đã chia nhóm.
- Tính điểm Brier (sai số bình phương trung bình so với chỉ báo tính đúng) và giải thích khi nào nó làm được điều ECE không làm.
- Dựng dữ liệu biểu đồ độ tin cậy cần để vẽ đường cong độ tin cậy so với độ chính xác.
- Nối cả ba vào khung điều khiển đánh giá để runner có thể gắn các con số `perplexity`, `ece` và `brier` vào báo cáo mô hình.

![Sơ đồ minh họa](assets/cd-reliability-diagram.png)

## Perplexity cho bạn biết điều gì

Perplexity là lũy thừa của log-hợp lý âm trung bình trên mỗi token. Càng thấp càng tốt. Perplexity bằng một nghĩa là mô hình gán xác suất một cho mọi token thực tế. Perplexity bằng kích thước từ vựng nghĩa là mô hình phân bố đều và chẳng học được gì. Các con số thực tế nằm ở giữa: một mô hình nền tảng mạnh năm 2026 trên WikiText-103 nằm quanh tám đến mười hai. Một mô hình tồi trên cùng văn bản đó nằm ở năm mươi trở lên.

Khung điều khiển không tự tính log-xác suất. Chúng đến từ bộ thích ứng mô hình. Khung điều khiển tổng hợp: nó nhận một danh sách log-xác suất theo token, một danh sách số token trên mỗi chuỗi, và trả về perplexity của kho ngữ liệu.

```python
def perplexity(neg_log_probs, token_counts):
    total_nll = sum(neg_log_probs)
    total_tokens = sum(token_counts)
    return math.exp(total_nll / total_tokens)
```

Cài đặt xử lý các trường hợp biên không token và khẳng định rằng các log-xác suất âm là không âm. Một lỗi thường gặp là quên dấu phủ định: một bộ thích ứng trả về `log p` thay vì `-log p` tạo ra perplexity dưới một, điều không thể xảy ra. Hàm bắt lỗi đó như một vi phạm hợp đồng.

## ECE đo điều gì

Sai số hiệu chuẩn kỳ vọng (expected calibration error) chia các dự đoán theo độ tin cậy thành một số nhóm cố định, rồi đo khoảng cách trung bình giữa độ tin cậy và độ chính xác qua các nhóm, có trọng số theo kích thước nhóm.

```mermaid
flowchart TD
    A[N predictions with confidence p and correctness y] --> B[bin by p into M bins]
    B --> C[for each bin compute avg confidence and avg accuracy]
    C --> D[gap = abs avg conf - avg acc]
    D --> E[weighted by bin size / N]
    E --> F[ECE = sum of weighted gaps]
```

Công thức chuẩn dùng mười nhóm có độ rộng bằng nhau trên `[0, 1]`. Cài đặt hỗ trợ bất kỳ số nguyên dương nào. Ta để lộ tham số `bins` để runner có thể chọn giữa quy ước công bố (10) và quy ước so sánh (15).

ECE bị chệch bởi số nhóm và kích thước mẫu. Với mười nhóm và một trăm dự đoán, bạn không thể phân biệt ECE 0.02 với nhiễu ngẫu nhiên. Cài đặt trả về số nhóm có dữ liệu cùng với ECE để runner có thể từ chối báo cáo một con số duy nhất trên quá ít mẫu.

## Điểm Brier làm gì mà ECE không làm

ECE chỉ quan tâm đến khoảng cách trung bình. Một mô hình quá tự tin trên nửa số nhóm và thiếu tự tin trên nửa còn lại có thể có ECE thấp trong khi hiệu chuẩn cục bộ lại kém. Điểm Brier đo sai số bình phương so với kết quả thực trên mỗi dự đoán, nên nó phạt sự phân tán một cách trực tiếp.

Với kết quả nhị phân, Brier là `mean((p_i - y_i)^2)`. Nó phân rã thành độ tin cậy, độ phân giải và độ không chắc chắn. Ta tính điểm và phân rã. Runner báo cáo số vô hướng nhưng ghi log phân rã cho bảng điều khiển.

```python
def brier(p, y):
    return float(np.mean((p - y) ** 2))
```

## Dữ liệu biểu đồ độ tin cậy

Biểu đồ độ tin cậy vẽ độ tin cậy dự đoán so với độ chính xác thực nghiệm trong mỗi nhóm. Đường chéo là hiệu chuẩn hoàn hảo. Hàm trả về ba mảng: độ tin cậy trung bình mỗi nhóm, độ chính xác trung bình mỗi nhóm và số đếm mỗi nhóm. Mã vẽ nằm ở tầng sau; bài học này dừng ở hình dạng dữ liệu.

```mermaid
flowchart LR
    A[predictions, confidences] --> B[bin edges 0 to 1]
    B --> C[per-bin mean confidence]
    B --> D[per-bin mean accuracy]
    B --> E[per-bin count]
    C --> R[reliability data triple]
    D --> R
    E --> R
```

Bộ ba trả về là thứ một lớp gọi cần để vẽ biểu đồ hoặc tính một biến thể ECE tùy chỉnh (ECE thích ứng, ECE quét, v.v.). Ta trả về mảng numpy để mã tầng sau không phải chuyển đổi.

## Nguồn độ tin cậy

Khung điều khiển không giả định độ tin cậy đến từ softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*. Nó chấp nhận bất kỳ số nào trong `[0, 1]` cho mỗi dự đoán. Với các tác vụ trắc nghiệm, độ tin cậy tự nhiên là `softmax over option log-likelihoods`. Với văn bản tự do, độ tin cậy tự nhiên là xác suất mô hình tự báo cáo hoặc lũy thừa của log-hợp lý trung bình. Quá trình đánh giá chỉ tiêu thụ con số đó. Nó đến từ đâu là việc của bộ thích ứng.

## Các trường hợp biên

- Mọi dự đoán đều sai: ECE là độ tin cậy trung bình, Brier cao, perplexity tùy vào mô hình nghĩ gì về văn bản.
- Mọi dự đoán đều đúng với độ tin cậy cao: ECE gần không, Brier gần không.
- Bộ dự đoán bất định hoàn hảo ở p=0.5: mọi dự đoán rơi vào một nhóm, nên ECE là `|0.5 - accuracy|`. Brier đúng bằng 0.25, vì `(0.5 - y)^2 = 0.25` bất kể `y` là 0 hay 1.
- Đầu vào rỗng: ECE, Brier và reliability trả về `0.0` (hoặc mảng toàn số không). Perplexity trả về `NaN` cho trường hợp không token. Không đường nào trong số này phát cảnh báo; runner kiểm tra các giá trị và quyết định báo cáo hay bỏ qua.

Những trường hợp này được đưa vào test. Một mô hình thật trên một bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* thật sẽ không gặp chúng, nhưng một bộ thích ứng lỗi hoặc một mẫu quá nhỏ sẽ gặp, và runner không nên sập.

## Điều phối

Hiệu chuẩn không phải một chỉ số theo từng tác vụ như F1. Nó là một báo cáo theo từng mô hình. Runner tích lũy các cặp `(confidence, correct)` trên toàn bộ quá trình đánh giá và tính ECE, Brier và dữ liệu độ tin cậy một lần. Perplexity được tính trên một kho văn bản giữ lại, tách biệt với việc chấm điểm từng tác vụ.

Giao diện là:

```python
report = CalibrationReport.from_predictions(confidences, correct)
report.ece          # float
report.brier        # float
report.reliability  # tuple of three numpy arrays
report.populated_bins  # int
```

`PerplexityResult.from_token_nll(neg_log_probs, token_counts)` trả về perplexity và log-hợp lý âm trung bình trên mỗi token.

## Những gì bài học này không làm

Nó không gọi mô hình. Nó không cài đặt softmax. Nó không ước lượng độ tin cậy từ token đầu ra; đó là việc của bộ thích ứng. Nó không làm co giãn nhiệt độ hay co giãn Platt; đó là các sửa chữa hậu nghiệm nằm ở bài khác. Điểm của bài học này là làm cho ba con số (perplexity, ECE, Brier) đáng tin cậy và tái lập được.

## Cách đọc mã nguồn

`main.py` định nghĩa `perplexity`, `expected_calibration_error`, `brier_score`, `reliability_diagram` và các dataclass `CalibrationReport` / `PerplexityResult`. Bản demo chạy trên các dự đoán tổng hợp với kết quả thực đã biết: một mô hình hiệu chuẩn tốt, một mô hình quá tự tin và một mô hình thiếu tự tin. Các bài test trong `code/tests/test_calibration.py` cố định mọi trường hợp biên cùng các giá trị tham chiếu cho các bộ dự đoán tổng hợp.

Hãy đọc `main.py` từ trên xuống dưới. Thứ tự hàm đi từ số vô hướng đến vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đến báo cáo. Mỗi hàm có một docstring ngắn với công thức và hợp đồng.

## Đi xa hơn

Hiệu chuẩn là trục bị bỏ qua nhiều nhất trong đánh giá được công bố. Hầu hết bảng xếp hạng chỉ báo cáo một con số accuracy duy nhất và xem như xong. Một mô hình thắng về accuracy và thua về Brier là một triển khai sản xuất tệ hơn một mô hình thấp hơn vài điểm accuracy nhưng báo cáo độ không chắc chắn của nó một cách đáng tin cậy. Khi bạn đã có hạ tầng hiệu chuẩn, hãy thêm co giãn nhiệt độ trên một lát cắt xác thực giữ lại, tính lại ECE, và xem khoảng cách thu hẹp. Đó là một bài học riêng, nhưng mức sàn nằm ở đây.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/code-exec-metric) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/leaderboard-aggregation)
