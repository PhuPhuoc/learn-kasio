---
schema: 1
id: statistics-for-ml
legacyId: phase-01-math-foundations/15-statistics-for-ml
title: Thống kê cho học máy
order: 15
numLabel: "15"
durationMin: 120
type: Thực hành
language: Python, TypeScript
prereq: Phase 01, bài 06–07
summary: Thống kê giúp phân biệt tiến bộ thật của mô hình với chênh lệch ngẫu nhiên.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/15-statistics-for-ml/docs/en.md
---

## Mục tiêu học tập

* Tính thống kê mô tả, tương quan Pearson và Spearman, và ma trận *(chú thích: bảng số xếp theo hàng và cột)* hiệp phương sai.
* Thực hiện t-test và kiểm định chi bình phương, diễn giải p-value và khoảng tin cậy.
* Dùng bootstrap để ước lượng khoảng tin cậy cho chỉ số mà không cần giả định một họ phân phối cụ thể.
* Phân biệt ý nghĩa thống kê và ý nghĩa thực tiễn bằng độ lớn hiệu ứng.

## Vấn đề

Mô hình A đạt 0.87, B đạt 0.89 trên test. Sau khi chọn B triển khai, số liệu thực tế lại xấu đi. Chênh lệch trên test có thể do đâu?

Chênh 0.02 có thể là nhiễu, do test ít mẫu, phương sai lớn hoặc cả hai. Đừng coi một số đo duy nhất là bằng chứng mô hình tốt hơn.
Hiện tượng này có thể xuất hiện ở bảng xếp hạng, kết quả nghiên cứu khó tái lập và thử A/B với ít mẫu.
Thống kê giúp ước lượng độ chắc chắn và xác định cần bao nhiêu dữ liệu cho một kết luận.

## Khái niệm

### Thống kê mô tả

Trước khi dựng mô hình, dùng vài số tóm tắt để xem phân bố dữ liệu có hình dạng thế nào.

Các đại lượng xu hướng trung tâm cho biết dữ liệu tập trung ở đâu.

```
Mean:   sum of all values / count
        mu = (1/n) * sum(x_i)

Median: middle value when sorted
        Robust to outliers. If you have [1, 2, 3, 4, 1000], the mean is 202
        but the median is 3.
Mode:   most frequent value
        Useful for categorical data. For continuous data, rarely informative.
```

Trung bình là điểm cân bằng; trung vị chia dữ liệu đã sắp xếp thành hai nửa. Thu nhập có thể lệch phải, khiến trung bình vượt trung vị. So sánh hai số để nhận biết bất đối xứng.

Các đại lượng độ phân tán cho biết dữ liệu trải rộng ra sao.
```
Variance:   average squared deviation from the mean
            sigma^2 = (1/n) * sum((x_i - mu)^2)

Standard deviation:  square root of variance
                     sigma = sqrt(sigma^2)
                     Same units as the data, so more interpretable.

Range:      max - min
            Sensitive to outliers. Almost never useful alone.
IQR:        Q3 - Q1 (interquartile range)
            The range of the middle 50% of the data.
            Robust to outliers. Used for box plots and outlier detection.
```

Phân vị là mốc tương ứng với một phần trăm dữ liệu. Q1 là phân vị 25, trung vị là phân vị 50, Q3 là phân vị 75.
```
For latency monitoring:
  P50 = median latency        (typical user experience)
  P95 = 95th percentile       (bad but not worst case)
  P99 = 99th percentile       (tail latency, often 10x the median)
```

Xem phân vị của độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, độ tự tin và sai số. Chỉ số trung bình tốt vẫn có thể che mất các trường hợp sai số ở đuôi phân phối.
Phương sai tổng thể chia cho $N $. Khi dùng trung bình mẫu để ước lượng phương sai tổng thể, chia tổng bình phương sai lệch cho $ n-1$. Đây là hiệu chỉnh Bessel làm ước lượng phương sai không chệch trong điều kiện lấy mẫu thích hợp.
$$
\begin{aligned}
\text{Phương sai tổng thể} \quad \sigma^2 &= \frac{1}{N} \sum (x_i - \mu)^2 \\
\text{Phương sai mẫu} \quad s^2 &= \frac{1}{n-1} \sum (x_i - \bar{x})^2
\end{aligned}
$$

Chênh lệch giữa $n $ và $ n-1$ nhỏ khi có nhiều mẫu, dễ nhận thấy hơn khi dữ liệu ít.

### Tương quan

Pearson đo độ mạnh và hướng của quan hệ tuyến tính.

Công thức hệ số tương quan Pearson.

```
r = sum((x_i - x_bar)(y_i - y_bar)) / (n * s_x * s_y)

r = +1:  perfect positive linear relationship
r = -1:  perfect negative linear relationship
r =  0:  no linear relationship (but there might be a nonlinear one!)

Range: [-1, 1]
```
Ngoại lệ có thể làm hệ số Pearson thay đổi mạnh. Các giả thiết về phân phối thường xuất hiện khi suy luận thống kê dựa trên hệ số, trong khi bản thân hệ số vẫn tính được trên dữ liệu có phương sai khác 0.

Spearman xếp hạng dữ liệu rồi đo quan hệ đơn điệu.

```
1. Replace each value with its rank (1, 2, 3, ...)
2. Compute Pearson correlation on the ranks

Spearman catches any monotonic relationship, not just linear.
If y = x^3, Pearson gives r < 1 but Spearman gives rho = 1.
```

So hai cách theo dạng quan hệ cần tìm.
```
Pearson:    Both variables are continuous and roughly normal.
            You care about the linear relationship specifically.
            No extreme outliers.

Spearman:   Ordinal data (rankings, ratings).
            Data is not normally distributed.
            You suspect a monotonic but not linear relationship.
            Outliers are present.
```
Tương quan chưa đủ để suy ra nhân quả. Nhiệt độ mùa hè có thể làm cả doanh số kem và tai nạn đuối nước tăng. Mô hình nhiều tham số cũng không tự động chính xác hơn.

### Ma trận hiệp phương sai

Hiệp phương sai đo hai biến thay đổi cùng nhau như thế nào.

```
Cov(X, Y) = (1/n) * sum((x_i - x_bar)(y_i - y_bar))

Cov(X, Y) > 0:  X and Y tend to increase together
Cov(X, Y) < 0:  when X increases, Y tends to decrease
Cov(X, Y) = 0:  no linear co-movement
```

Với $d $ đặc trưng, ma trận có kích thước $ d\times d $. Ô $(i,j)$ chứa hiệp phương sai, ô đường chéo chứa phương sai của một đặc trưng.
```
C = | Var(x1)      Cov(x1,x2)  Cov(x1,x3) |
    | Cov(x2,x1)  Var(x2)      Cov(x2,x3) |
    | Cov(x3,x1)  Cov(x3,x2)  Var(x3)     |

Properties:
  - Symmetric: C[i][j] = C[j][i]
  - Positive semi-definite: all eigenvalues >= 0
  - Diagonal = variances
  - Off-diagonal = covariances
```
PCA phân rã ma trận hiệp phương sai. Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* riêng cho hướng thành phần chính, trị riêng là phương sai theo hướng đó.
Ma trận tương quan là ma trận hiệp phương sai của các biến đã chuẩn hóa. Các giá trị nằm trong khoảng $[-1,1]$.

### Kiểm định giả thuyết

Nêu một giả thuyết rồi xem dữ liệu quan sát có phù hợp với mô hình của giả thuyết đó không.

Quy trình đặt giả thuyết và ngưỡng.

```
Null hypothesis (H0):        the default assumption, usually "no effect"
Alternative hypothesis (H1): what you are trying to show

Example:
  H0: Model A and Model B have the same accuracy
  H1: Model B has higher accuracy than Model A
```
p-value là xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* thu được thống kê ít nhất cực đoan như quan sát, với điều kiện $H_0 $ đúng. Nó không cho xác suất $ H_0$ đúng.

```
p-value = P(data this extreme | H0 is true)

If p-value < alpha (typically 0.05):
    Reject H0. The result is "statistically significant."
If p-value >= alpha:
    Fail to reject H0. You do not have enough evidence.
    This does NOT mean H0 is true.
```
Khoảng tin cậy cho biết phạm vi ước lượng. Nếu lặp cách lấy mẫu và dựng khoảng 95%, về lâu dài khoảng thu được chứa tham số thật khoảng 95% số lượt theo giả thiết.

```
95% confidence interval for the mean:
    x_bar +/- z * (s / sqrt(n))

where z = 1.96 for 95% confidence

Interpretation: if you repeated this experiment many times, 95% of the
computed intervals would contain the true mean. It does NOT mean there
is a 95% probability the true mean is in this specific interval.
```
Khoảng hẹp cho thấy ước lượng có độ chính xác theo nghĩa ít dao động. Dữ liệu bị lệch vẫn có thể cho khoảng hẹp quanh một giá trị sai.

### Kiểm định t

Kiểm định t so trung bình bằng cách chuẩn hóa chênh lệch theo sai số chuẩn.

Một mẫu: so trung bình tổng thể với giá trị giả thuyết.

$$
\begin{aligned}
t &= \frac{\bar{x} - \mu_0}{s / \sqrt{n}} \\[4pt]
\text{degrees of freedom} &= n - 1
\end{aligned}
$$

Hai mẫu độc lập: so trung bình của hai nhóm.

```
t = (x_bar_1 - x_bar_2) / sqrt(s1^2/n1 + s2^2/n2)
This is Welch's t-test, which does not assume equal variances.
Always use Welch's unless you have a specific reason for equal variances.
```

Theo cặp: phân tích các chênh lệch trên những đối tượng được ghép cặp.

```
Compute d_i = x_i - y_i for each pair
Then run a one-sample t-test on the d_i values against mu_0 = 0
```

Ví dụ ML: chạy hai mô hình trên cùng 10 fold rồi so chênh lệch theo cặp. Khi các fold phụ thuộc nhau, cần xét điều đó khi diễn giải độ chắc chắn.

### Kiểm định chi bình phương

So tần số quan sát với tần số kỳ vọng, thường dùng cho dữ liệu phân loại.

```
chi^2 = sum((observed - expected)^2 / expected)

Example: does a language model's output distribution match the
training distribution across categories?

Category    Observed   Expected
Positive       120        100
Negative        80        100
chi^2 = (120-100)^2/100 + (80-100)^2/100 = 4 + 4 = 8
With 1 degree of freedom, chi^2 = 8 gives p < 0.005.
The difference is significant.
```

### Thử nghiệm A/B cho mô hình ML

So hai mô hình có thể gặp các vấn đề về bộ đánh giá, biến thiên theo mẫu, và số phép so sánh.

```
1. Same test set:    Both models must be evaluated on identical data.
                     Different test sets make comparison meaningless.

2. Multiple metrics: Accuracy alone is not enough. You need precision,
                     recall, F1, latency, and fairness metrics.
3. Variance:         Use cross-validation or bootstrap to estimate
                     the variance of each metric, not just point estimates.

4. Data leakage:     If the test set was used during model selection,
                     your comparison is biased. Hold out a final test set.
```

Quy trình so sánh hai mô hình.
```
1. Define your metric and significance level (alpha = 0.05)
2. Run both models on the same k-fold cross-validation splits
3. Collect paired scores: [(a1, b1), (a2, b2), ..., (ak, bk)]
4. Compute differences: d_i = b_i - a_i
5. Run a paired t-test on the differences
6. Check: is the mean difference significantly different from 0?
7. Compute a confidence interval for the mean difference
8. Compute effect size (Cohen's d) to judge practical significance
```

### Ý nghĩa thống kê và ý nghĩa thực tế

Với đủ dữ liệu, một hiệu ứng rất nhỏ vẫn có thể cho p-value thấp. Cần xét độ lớn của thay đổi.

```
Example:
  Model A accuracy: 0.9234
  Model B accuracy: 0.9237
  n = 1,000,000 test samples
  p-value = 0.001

Statistically significant? Yes.
Practically significant? A 0.03% improvement is not worth the
engineering cost of deploying a new model.
```
Độ lớn hiệu ứng, chẳng hạn Cohen's d, lượng hóa độ chênh theo đơn vị có thể diễn giải hoặc so sánh.

$$
\begin{aligned}
\text{Cohen's } d &= \frac{\text{mean}_1 - \text{mean}_2}{\text{pooled\_std}} \\[4pt]
d &= 0.2: \quad \text{small effect} \\
d &= 0.5: \quad \text{medium effect} \\
d &= 0.8: \quad \text{large effect}
\end{aligned}
$$

Báo cả p-value và độ lớn hiệu ứng. Chỉ số đầu đo mức dữ liệu bất tương thích với $H_0$, chỉ số sau cho biết mức thay đổi.

### Vấn đề so sánh nhiều lần

Với 20 phép kiểm định ở mức 0.05 và giả thuyết không đều đúng, kỳ vọng có một dương tính giả.

```
P(at least one false positive) = 1 - (1 - alpha)^m

m = 20 tests, alpha = 0.05:
P(false positive) = 1 - 0.95^20 = 0.64

You have a 64% chance of at least one false positive.
```

Hiệu chỉnh Bonferroni chia $\alpha$ cho số phép kiểm định.

```
Adjusted alpha = alpha / m = 0.05 / 20 = 0.0025
Only reject H0 if p-value < 0.0025.
Conservative but simple. Works when tests are independent.
```

Vấn đề xuất hiện khi so nhiều metric, cấu hình hoặc dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)*.

### Bootstrap

Bootstrap lấy mẫu lại có hoàn lại từ dữ liệu quan sát để xấp xỉ phân phối lấy mẫu của thống kê. Cần cách lấy lại mẫu phù hợp với cấu trúc dữ liệu.

Các bước bootstrap.
```
1. You have n data points
2. Draw n samples WITH replacement (some points appear multiple times,
   some not at all)
3. Compute your statistic on this bootstrap sample
4. Repeat B times (typically B = 1000 to 10000)
5. The distribution of bootstrap statistics approximates the
   sampling distribution
```

Dùng các phân vị của phân phối bootstrap để dựng khoảng tin cậy.

```
Sort the B bootstrap statistics
95% CI = [2.5th percentile, 97.5th percentile]
```

Các tình huống dùng bootstrap trong ML.
```
- Test set accuracy is a point estimate. Bootstrap gives you
  confidence intervals.
- You cannot assume metric distributions are normal (especially
  for AUC, F1, precision at k).
- Bootstrap works for ANY statistic: median, ratio of two means,
  difference in AUC between two models.
- No closed-form formula needed.
```

Dùng bootstrap theo cặp khi so hai mô hình trên cùng tập đối tượng.
```
1. You have predictions from Model A and Model B on the same test set
2. For each bootstrap iteration:
   a. Resample test indices with replacement
   b. Compute metric_A and metric_B on the resampled set
   c. Store diff = metric_B - metric_A
3. 95% CI for the difference:
   [2.5th percentile of diffs, 97.5th percentile of diffs]
4. If the CI does not contain 0, the difference is significant
```

Phương pháp này tránh giả thiết chuẩn của kiểm định t và vẫn cần tôn trọng tính phụ thuộc giữa các quan sát.

### Kiểm định tham số và phi tham số

Kiểm định tham số dựa trên một họ phân phối hoặc giả thiết về tham số.

```
t-test:         assumes normally distributed data (or large n by CLT)
ANOVA:          assumes normality and equal variances
Pearson r:      assumes bivariate normality
```

Kiểm định phi tham số giảm các giả thiết về dạng phân phối, nhưng vẫn có điều kiện về dữ liệu và cách lấy mẫu.
```
Mann-Whitney U:     compares two groups (replaces independent t-test)
Wilcoxon signed-rank: compares paired data (replaces paired t-test)
Spearman rho:       correlation on ranks (replaces Pearson)
Kruskal-Wallis:     compares multiple groups (replaces ANOVA)
```

Xem các trường hợp thích hợp cho kiểm định phi tham số.

```
- Small sample size (n < 30) and data is clearly non-normal
- Ordinal data (ratings, rankings)
- Heavy outliers you cannot remove
- Skewed distributions
```

Xem các trường hợp thích hợp cho kiểm định tham số.
```
- Large sample size (CLT makes the test statistic approximately normal)
- Data is roughly symmetric without extreme outliers
- More statistical power (better at detecting real differences)
```

Thí nghiệm ML có thể chỉ có 5–10 cặp điểm. Wilcoxon signed-rank là lựa chọn nếu giả thiết của nó phù hợp hơn kiểm định t.

### Hệ quả của định lý giới hạn trung tâm

Với mẫu độc lập cùng phân phối và hữu hạn phương sai, trung bình mẫu chuẩn hóa tiến về phân phối chuẩn khi $n$ tăng.

```
If X_1, X_2, ..., X_n are iid with mean mu and variance sigma^2:

    X_bar ~ Normal(mu, sigma^2 / n)    as n -> infinity

Works for n >= 30 in most cases.
For highly skewed distributions, you might need n >= 100.
```

Các liên hệ với đánh giá mô hình.
```
1. Justifies confidence intervals and t-tests on aggregated metrics
2. Explains why averaging over cross-validation folds gives stable
   estimates even when individual folds vary wildly
3. Mini-batch gradient descent works because the average gradient
   over a batch approximates the true gradient (CLT in action)
4. Ensemble methods: averaging predictions from many models gives
   more stable output than any single model
```

Những kết luận không thể rút ra chỉ từ định lý giới hạn trung tâm.
```
- Does NOT make your data normal. It makes the MEAN of samples normal.
- Does NOT work for heavy-tailed distributions with infinite variance
  (Cauchy distribution).
- Does NOT apply to dependent data (time series without correction).
```

### Lỗi thống kê thường gặp trong nghiên cứu ML

1. Đánh giá trên train. Giữ một phần dữ liệu ngoài huấn luyện.

2. Chỉ báo một số đo mà bỏ độ bất định, chẳng hạn khoảng tin cậy.

3. Thử nhiều cấu hình rồi chỉ chọn báo kết quả cao nhất mà không xử lý việc so sánh nhiều lần.
4. Nhầm p-value nhỏ với cải thiện lớn trong thực tế.

5. Chỉ dùng accuracy với dữ liệu mất cân bằng. Khi 99% mẫu âm, luôn dự đoán âm cũng đạt 99%. Xét precision, recall, F1 hoặc AUC theo mục tiêu.

6. Chọn báo metric có lợi. Báo các metric liên quan đã xác định cho tác vụ.
7. Rò rỉ giữa train/test khi chuẩn hóa trước lúc chia hoặc dùng dữ liệu tương lai.

8. Kết luận từ test nhỏ với chênh lệch vài điểm phần trăm mà không ước lượng phương sai.

9. Giả định các ảnh của cùng bệnh nhân hay câu từ cùng tài liệu độc lập với nhau.
10. Thử đi thử lại nhiều điều kiện loại trừ và phép kiểm định đến khi $p<0.05$.

## Thực hành trong bài gốc

Tự triển khai các mục sau.
1. Trung bình, trung vị, mode, độ lệch chuẩn, phân vị, IQR.
2. Tương quan Pearson, Spearman và ma trận hiệp phương sai.
3. Kiểm định t một mẫu, hai mẫu và kiểm định chi bình phương.
4. Khoảng tin cậy bootstrap cho các thống kê phù hợp.
5. Mô phỏng A/B để quan sát lỗi loại I và II.
6. Mô phỏng hiệu ứng nhỏ có p-value thấp khi số mẫu lớn.
Bản tự viết của khóa dùng `math` và `random`. Xem `code/statistics.py` trong repo.

![Bootstrap lấy lại các quan sát có hoàn lại trước khi tính lại thống kê.](assets/f3-bootstrap-resample.png)

*Bootstrap lấy lại các quan sát có hoàn lại trước khi tính lại thống kê.*

## Thuật ngữ
| Thuật ngữ | Ý nghĩa |
|---|---|
| Trung bình | Tổng các giá trị chia số mẫu, nhạy với ngoại lệ. |
| Trung vị | Giá trị chính giữa sau khi sắp thứ tự, ít nhạy với ngoại lệ. |
| Độ lệch chuẩn | Căn phương sai, cùng đơn vị với dữ liệu. |
| Phân vị | Mốc theo một phần trăm tích lũy của phân phối. |
| IQR | $Q_3-Q_1$, độ trải của 50% giữa. |
| Pearson | Hệ số tuyến tính trong khoảng $[-1,1]$. |
| Spearman | Độ liên hệ đơn điệu tính từ thứ hạng. |
| Hiệp phương sai | Ma trận chứa độ biến thiên chung của các cặp đặc trưng. |
| Giả thuyết không | Giả thuyết dùng làm mốc, thường là chưa có khác biệt. |
| p-value | Xác suất quan sát thống kê ít nhất cực đoan như vậy nếu $H_0$ đúng. |
| Khoảng tin cậy | Khoảng do một quy trình có mức bao phủ định trước sinh ra. |
| Kiểm định t | So trung bình bằng phân phối t dưới các giả thiết phù hợp. |
| Kiểm định chi bình phương | So tần số quan sát với tần số kỳ vọng. |
| Độ lớn hiệu ứng | Kích thước chênh lệch, ví dụ Cohen's d. |
| Bonferroni | Chia ngưỡng ý nghĩa theo số phép kiểm định. |
| Bootstrap | Lấy mẫu có hoàn lại để xấp xỉ phân phối lấy mẫu. |
| Loại I | Bác bỏ $H_0 $ khi $ H_0$ đúng. |
| Loại II | Không bác bỏ $H_0$ khi nó sai. |
| Lực kiểm định | Xác suất bác bỏ $H_0$ sai, bằng 1 trừ xác suất lỗi loại II. |
| Giới hạn trung tâm | Trung bình đã chuẩn hóa tiến về chuẩn dưới các điều kiện của định lý. |
| Kiểm định tham số | Kiểm định dùng một mô hình tham số hoặc giả thiết phân phối cụ thể. |
| Kiểm định phi tham số | Thường dùng hạng hoặc dấu, giảm giả định về dạng phân phối. |

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/norms-and-distances) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/sampling-methods)
