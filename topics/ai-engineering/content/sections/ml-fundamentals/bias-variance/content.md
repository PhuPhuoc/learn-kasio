---
schema: 1
id: bias-variance
legacyId: phase-02-ml-fundamentals/10-bias-variance
title: Đánh đổi giữa độ lệch và phương sai
order: 10
numLabel: "10"
durationMin: 75
type: Kiến thức
language: Python
prereq: Phase 02, bài 01–09 về cơ sở ML, hồi quy, phân loại và đánh giá.
summary: Dưới mất mát bình phương, lỗi kỳ vọng gồm độ lệch bình phương, phương
  sai và nhiễu. Ta điều chỉnh được hai phần đầu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/10-bias-variance/docs/en.md
---

## Mục tiêu học tập

- Suy ra phân rã độ lệch–phương sai và giải thích nhiễu bất khả quy.
- Chẩn đoán độ lệch cao hoặc phương sai cao từ lỗi trên các tập.
- Giải thích cách L1, L2, dropout và dừng sớm tác động sự đánh đổi.
- Làm thí nghiệm trực quan với mô hình có độ phức tạp tăng dần.

## Vấn đề

Mô hình đã học vẫn sai trên tập kiểm thử. Sai số đó đến từ đâu?

Một đường thẳng khớp dữ liệu hình cong sẽ sai theo một kiểu có hệ thống. Đó là độ lệch. Đa thức bậc 20 trên 15 điểm có thể khớp hoàn hảo nhưng đổi rất nhiều khi thay tập huấn luyện. Đó là phương sai.
Tăng độ linh hoạt thường giảm độ lệch và tăng phương sai trong vùng cổ điển. Chẩn đoán hai phần giúp quyết định đổi mô hình, thêm dữ liệu, tạo đặc trưng hay đổi mức chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)*.

## Khái niệm

### Độ lệch là sai lệch có hệ thống

Tưởng tượng huấn luyện cùng mô hình nhiều lần trên các bộ dữ liệu lấy từ cùng phân phối. Lấy trung bình dự đoán tại một điểm. Độ lệch là chênh giữa trung bình đó và giá trị thật.

Độ lệch cao cho thấy mô hình quá cứng. Đường thẳng sẽ bỏ sót độ cong của parabol dù ta cho thêm nhiều điểm. Đây là thiếu khớp *(chú thích: mô hình quá đơn giản, chưa học được quy luật)*.

```
High bias (underfitting):
  Model always predicts roughly the same wrong thing.
  Training error: HIGH
  Test error: HIGH
  Gap between them: SMALL
```

### Phương sai đo mức nhạy với tập huấn luyện

Khi thay tập dữ liệu, nếu dự đoán đổi mạnh thì phương sai cao.

Mô hình linh hoạt quá mức có thể bám nhiễu. Đa thức bậc 20 đi qua các mẫu rồi dao động mạnh giữa các mẫu là một ví dụ quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.

```
High variance (overfitting):
  Model fits training data perfectly but fails on new data.
  Training error: LOW
  Test error: HIGH
  Gap between them: LARGE
```

### Phân rã sai số

Tại điểm $x$, lỗi dự đoán kỳ vọng dưới mất mát bình phương được phân rã như sau.

$$
\begin{aligned}
& \text{Expected Error} = \text{Bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*}^2 + \text{Variance} + \text{Irreducible Noise} \\[6pt]
& \text{where:} \\
& \quad \text{Bias}^2 = (\mathbb{E}[\hat{f}(x)] - f(x))^2 \\
& \quad \text{Variance} = \mathbb{E}[(\hat{f}(x) - \mathbb{E}[\hat{f}(x)])^2] \\
& \quad \text{Noise} = \mathbb{E}[(y - f(x))^2] \quad (\sigma^2)
\end{aligned}
$$

- $f(x)$ là hàm thật.
- $\hat f(x)$ là dự đoán của mô hình suy ra từ dữ liệu.
- $\mathbb E[\ldots]$ lấy kỳ vọng theo các tập huấn luyện trong phần mô hình và theo nhiễu quan sát khi xét lỗi dự đoán.
- $y $ là nhãn quan sát, gồm tín hiệu $ f(x)$ và nhiễu.

Nhiễu độc lập có phương sai $\sigma^2$ tạo ngưỡng lỗi bất khả quy. Phần có thể tối ưu gồm độ lệch bình phương và phương sai.

### Độ phức tạp và tổng lỗi

```mermaid
flowchart TD
    A["Mô hình đơn giản"] -->|"Tăng độ phức tạp"| B["Điểm cân bằng"]
    B -->|"Tăng độ phức tạp"| C["Mô hình phức tạp"]

```

Đường lỗi kiểu cổ điển có dạng chữ U.

| Độ phức tạp | Độ lệch | Phương sai | Tổng lỗi |
|-----------|------|----------|-------------|
| Quá thấp | Cao | Thấp | Cao do thiếu khớp |
| Vừa phải | Vừa | Vừa | Thấp nhất |
| Quá cao | Thấp | Cao | Cao do quá khớp |

### Chính quy hóa để điều chỉnh sự đánh đổi

Ràng buộc mô hình làm nó khó chạy theo nhiễu. Độ lệch có thể tăng, đổi lại phương sai giảm.
- **L2 (Ridge).** Co trọng số về gần 0, giảm ảnh hưởng của đặc trưng.
- **L1 (Lasso).** Một số trọng số về đúng 0, qua đó chọn đặc trưng.
- **Dropout.** Tạm tắt nơ-ron ngẫu nhiên khi học, giảm phụ thuộc vào từng nơ-ron.
- **Dừng sớm.** Dừng trước khi mô hình học sát toàn bộ tập huấn luyện.
Thay $\lambda$, tỷ lệ dropout hoặc số epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* giúp kiểm soát mức ràng buộc và vị trí trên đường đánh đổi.

### Giảm kép trong các mô hình hiện đại

Theo hình chữ U cổ điển, tăng độ phức tạp sau mức tốt nhất làm lỗi tăng. Một số nghiên cứu từ năm 2019 thấy lỗi kiểm thử có thể giảm lần hai sau khi qua xa ngưỡng nội suy, tức điểm mô hình vừa đủ khớp hoàn hảo dữ liệu học.

```mermaid
flowchart TD
    A["Vùng thiếu khớp"] --> B["Điểm tốt kiểu cổ điển"]
    B --> C["Ngưỡng nội suy"]
    C --> D["Giảm kép · Lỗi có thể giảm lần hai"]
```

Hiện tượng giảm kép giúp giải thích các trường hợp mạng có nhiều tham số hơn mẫu mà vẫn khái quát hóa. Đường chữ U cổ điển mô tả một vùng hoạt động.
Một số quan sát về giảm kép gồm
- Có thể thấy ở mô hình tuyến tính, cây và mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)*.
- Gần ngưỡng nội suy, đổi số mẫu cũng có thể tạo đường giảm kép.
- Kéo dài số epoch có thể cho hiện tượng tương tự.
- Chính quy hóa có thể làm đỉnh thấp hơn, tùy thiết lập.
Ở ngưỡng nội suy, mô hình vừa đủ linh hoạt để đi qua các điểm nên nhiễu nhỏ làm lời giải đổi mạnh. Vượt ngưỡng, có nhiều lời giải khớp dữ liệu. Thiên hướng ngầm của cách huấn luyện, chẳng hạn gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent, có thể chọn lời giải đơn giản hơn.
Khi thiên hướng này phù hợp, mô hình dư tham số vẫn có thể dự đoán tốt trên dữ liệu mới.

| Vùng | Tham số và mẫu | Hành vi |
|--------|----------------------|----------|
| Ít tham số | $p\ll n$ | Đánh đổi cổ điển |
| Gần ngưỡng nội suy | $p\sim n$ | Phương sai có thể đạt đỉnh |
| Dư nhiều tham số | $p\gg n$ | Chính quy hóa ngầm có thể giúp giảm lỗi |

Khi thử mạng hoặc tổ hợp cây lớn, đo lỗi thực tế nếu đi qua vùng nội suy. Có thể chọn mô hình dưới ngưỡng kèm chính quy hóa hoặc vượt qua vùng có đỉnh lỗi nếu kết quả xác thực tốt hơn.

### Chẩn đoán mô hình

```mermaid
flowchart TD
    A["So lỗi huấn luyện và xác thực"] --> B{"Khoảng cách lớn?"}
    B -->|"Có"| C["Phương sai cao · Quá khớp"]
    B -->|"Không"| D{"Cả hai lỗi cao?"}
    D -->|"Có"| E["Độ lệch cao · Thiếu khớp"]
    D -->|"Không"| F["Khớp tốt"]

    C --> G["Thêm dữ liệu hoặc chính quy hóa"]
    E --> H["Tăng linh hoạt hoặc giảm chính quy hóa"]
    F --> I["Kiểm thử cuối"]
```

| Triệu chứng | Chẩn đoán thường gặp | Cách xử lý |
|---------|-----------|-----|
| Lỗi học và xác thực đều cao | Độ lệch | Thêm đặc trưng, tăng linh hoạt hoặc giảm chính quy hóa |
| Lỗi học thấp, xác thực cao | Phương sai | Thêm dữ liệu, chính quy hóa, giảm độ phức tạp hoặc dropout |
| Cả hai lỗi thấp | Khớp tốt | Xác nhận trên tập giữ riêng |
| Lỗi học giảm trong khi xác thực tăng | Đang quá khớp | Dừng sớm |

### Các hướng thực hành

**Khi độ lệch cao**
- Thêm đặc trưng đa thức hoặc tương tác.
- Dùng mô hình linh hoạt hơn, ví dụ tổ hợp cây thay hồi quy tuyến tính.
- Giảm chính quy hóa.
- Huấn luyện lâu hơn nếu chưa hội tụ.

**Khi phương sai cao**
- Thu thêm dữ liệu huấn luyện.
- Dùng bagging như rừng ngẫu nhiên.
- Tăng mức phạt hoặc dropout.
- Bỏ đặc trưng nhiễu.
- Dùng kiểm định chéo để phát hiện sớm.

### Tổ hợp mô hình và giảm phương sai

Tổ hợp là một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* thực dụng để giảm phương sai.

**Bagging.** Huấn luyện nhiều mô hình trên các mẫu bootstrap rồi trung bình dự đoán. Rừng ngẫu nhiên áp dụng ý tưởng này cho cây quyết định.
Với $N $ dự đoán độc lập có phương sai $\sigma^2 $, phương sai trung bình là $\sigma^2/N$. Các mô hình dùng dữ liệu gần nhau nên không thực sự độc lập. Mức giảm thực tế thường nhỏ hơn mức lý tưởng.
**Boosting** thêm mô hình tuần tự để sửa sai số của tổ hợp hiện tại. AdaBoost và gradient boosting thường làm giảm độ lệch. Dừng sớm hoặc chính quy hóa giúp tránh quá khớp khi thêm nhiều mô hình.

| Cách | Tác dụng chính | Độ lệch | Phương sai |
|--------|---------------|-------------|-----------------|
| Bagging | Giảm phương sai | Thường ít đổi | Giảm |
| Boosting | Giảm độ lệch | Giảm | Có thể tăng |
| Stacking | Có thể cải thiện cả hai | Tùy mô hình tầng trên | Tùy mô hình gốc |
| Dropout | Hiệu ứng giống lấy trung bình mô hình | Có thể tăng nhẹ | Thường giảm |

Quy tắc thực hành là thử bagging cho mô hình gốc dao động mạnh như cây sâu, và thử boosting cho mô hình gốc có độ lệch cao như cây một tầng.

### Đường cong học

Vẽ lỗi huấn luyện và xác thực theo kích thước tập huấn luyện. Quỹ đạo cho thấy việc thêm dữ liệu có thể hữu ích tới đâu.

```mermaid
flowchart TD
    subgraph HB["Độ lệch cao"]
        direction LR
        HB1["Ít mẫu: cả hai lỗi cao"]
        HB2["Nhiều mẫu: hội tụ về lỗi cao"]
        HB1 --> HB2
    end

    subgraph HV["Phương sai cao"]
        direction LR
        HV1["Ít mẫu: học thấp, xác thực cao"]
        HV2["Nhiều mẫu: khoảng cách thu dần"]
        HV1 --> HV2
    end
    subgraph GF["Khớp tốt"]
        direction LR
        GF1["Ít mẫu: còn chênh lệch"]
        GF2["Nhiều mẫu: cả hai lỗi thấp"]
        GF1 --> GF2
    end
```

Các hình dạng thường gặp được tóm tắt dưới đây.

| Tình huống | Lỗi học | Lỗi xác thực | Khoảng cách | Ý nghĩa | Hành động |
|----------|---------------|-----------------|-----|---------------|------------|
| Độ lệch cao | Cao | Cao | Nhỏ | Thiếu linh hoạt | Tạo thêm đặc trưng hoặc tăng độ phức tạp |
| Phương sai cao | Thấp | Cao | Lớn | Ghi nhớ tập học | Thêm mẫu, tăng chính quy hóa hoặc giảm độ phức tạp |
| Khớp tốt | Vừa | Vừa | Nhỏ | Khái quát hóa tốt | Xác nhận bằng tập giữ riêng |
| Phương sai cao đang cải thiện | Thấp | Giảm khi thêm mẫu | Thu hẹp | Dữ liệu có ích | Thu thêm dữ liệu |
| Độ lệch cao và chững | Cao | Cao và phẳng | Nhỏ và phẳng | Thêm mẫu ít tác dụng | Đổi kiến trúc hoặc đặc trưng |

Khi hai đường gần nhau nhưng đều chững ở mức lỗi cao, hãy xem giới hạn mô hình. Khi khoảng cách lớn và đang thu hẹp, dữ liệu mới có thể hữu ích.

### Tạo đường cong học và đường cong xác thực

Có hai thiết kế thí nghiệm bổ sung nhau.

**Đổi số mẫu, giữ mô hình.** Huấn luyện cùng siêu tham số trên các tập con lớn dần rồi đo lỗi học và xác thực.
**Đổi độ phức tạp, giữ dữ liệu.** Quét bậc đa thức, độ sâu cây hoặc số lớp. Đường xác thực cho thấy sự đánh đổi qua các mức độ phức tạp.

Cách đầu cho biết thêm dữ liệu có giúp không, cách sau cho biết đổi mô hình có giúp không. Nên xem cả hai trước khi quyết định.

```mermaid
flowchart TD
    A["Mô hình chưa đạt"] --> B["Vẽ đường cong học"]
    B --> C{"Lỗi học và xác thực cách bao xa?"}
    C -->|"Xa và lỗi xác thực còn giảm"| D["Xem xét thu thêm mẫu"]
    C -->|"Gần và cùng cao"| E["Thêm mẫu ít giúp"]
    C -->|"Xa và xác thực chững"| F["Tăng chính quy hóa hoặc đơn giản mô hình"]
    E --> G["Vẽ đường xác thực"]
    G --> H["Thử mô hình linh hoạt hơn"]
```

![Trong vùng cổ điển, độ lệch giảm và phương sai tăng. Tổng lỗi có thể nhỏ nhất ở một mức trung gian.](assets/bias-variance.png)

*Trong vùng cổ điển, độ lệch giảm và phương sai tăng. Tổng lỗi có thể nhỏ nhất ở một mức trung gian.*

## Thực hành

`code/bias_variance.py` chạy trọn thí nghiệm phân rã.

### Bước 1. Sinh dữ liệu từ hàm đã biết

Dùng `f(x) = sin(1.5x) + 0.5x` cộng nhiễu Gaussian. Hàm thật đã biết cho phép đo trực tiếp độ lệch và phương sai.

```python
def true_function(x):
    return np.sin(1.5 * x) + 0.5 * x

def generate_data(n_samples=30, noise_std=0.5, x_range=(-3, 3), seed=None):
    rng = np.random.RandomState(seed)
    x = rng.uniform(x_range[0], x_range[1], n_samples)
    y = true_function(x) + rng.normal(0, noise_std, n_samples)
    return x, y
```

### Bước 2. Lấy mẫu bootstrap và khớp đa thức

Theo từng bậc, tạo nhiều tập huấn luyện bootstrap, khớp mô hình và lưu dự đoán trên cùng lưới kiểm thử.

```python
def fit_polynomial(x_train, y_train, degree, lam=0.0):
    X = np.column_stack([x_train ** d for d in range(degree + 1)])
    if lam > 0:
        penalty = lam * np.eye(X.shape[1])
        penalty[0, 0] = 0
        w = np.linalg.solve(X.T @ X + penalty, X.T @ y_train)
    else:
        w = np.linalg.lstsq(X, y_train, rcond=None)[0]
    return w
```

Mỗi bậc được khớp trên 200 mẫu bootstrap từ cùng cơ chế, với các điểm khác nhau.

### Bước 3. Tính độ lệch bình phương và phương sai

Có 200 dự đoán mỗi điểm nên có thể ước lượng từng thành phần từ định nghĩa.

```python
mean_pred = predictions.mean(axis=0)
bias_sq = np.mean((mean_pred - y_true) ** 2)
variance = np.mean(predictions.var(axis=0))
total_error = np.mean(np.mean((predictions - y_true) ** 2, axis=1))
```

- `mean_pred` ước lượng $\mathbb E[\hat f(x)]$.
- `bias_sq` là bình phương chênh giữa dự đoán trung bình và hàm thật.
- `variance` đo độ phân tán của các dự đoán bootstrap.
- `total_error` xấp xỉ độ lệch bình phương cộng phương sai và nhiễu.

### Bước 4. Dựng đường cong học

Thay đổi cỡ tập và giữ độ phức tạp mô hình để phân biệt giới hạn dữ liệu với giới hạn mô hình.

```python
def demo_learning_curves():
    sizes = [10, 15, 20, 30, 50, 75, 100, 150, 200, 300]
    degree = 5

    for n in sizes:
        train_errors = []
        test_errors = []
        for seed in range(50):
            x_train, y_train = generate_data(n_samples=n, seed=seed * 100)
            w = fit_polynomial(x_train, y_train, degree)
            train_pred = predict_polynomial(x_train, w)
            train_mse = np.mean((train_pred - y_train) ** 2)
            test_pred = predict_polynomial(x_test, w)
            test_mse = np.mean((test_pred - y_test) ** 2)
            train_errors.append(train_mse)
            test_errors.append(test_mse)
        # Average over runs gives the learning curve point
```

Với mô hình phương sai cao như đa thức bậc 5 trên tập nhỏ, có thể thấy
- Lỗi học ban đầu thấp rồi tăng vì khó ghi nhớ hết khi mẫu tăng.
- Lỗi trên dữ liệu giữ riêng giảm khi có nhiều tín hiệu hơn.
- Khoảng cách giữa hai lỗi hẹp dần.

Với mô hình độ lệch cao như bậc 1, hai lỗi nhanh chóng hội tụ ở mức cao. Thêm dữ liệu ít giúp ích.

### Bước 5. Quét mức chính quy hóa

`demo_regularization_sweep()` cố định đa thức bậc 15 và quét mức phạt Ridge từ 0.001 tới 100. Ta đổi mức ràng buộc thay cho đổi bậc.

```python
def demo_regularization_sweep():
    alphas = [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0, 5.0, 10.0, 50.0, 100.0]
    for alpha in alphas:
        results = bias_variance_decomposition([15], lam=alpha)
        r = results[15]
        print(f"alpha={alpha:.3f}  bias={r['bias_sq']:.4f}  var={r['variance']:.4f}")
```

Alpha nhỏ để mô hình dễ chạy theo nhiễu, phương sai lớn. Alpha lớn có thể làm mô hình gần hằng, độ lệch lớn. Mức hợp lý thường ở giữa.
Đường chữ U xuất hiện khi quét mức phạt liên tục. Ta điều chỉnh được mức linh hoạt mà vẫn giữ bộ đặc trưng.

## Áp dụng

sklearn có `learning_curve` và `validation_curve` để thực hiện các phép đo thường gặp.

### Đường xác thực theo độ phức tạp

```python
from sklearn.model_selection import validation_curve
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures
from sklearn.linear_model import Ridge

degrees = list(range(1, 16))
train_scores_all = []
val_scores_all = []

for d in degrees:
    pipe = make_pipeline(PolynomialFeatures(d), Ridge(alpha=0.01))
    train_scores, val_scores = validation_curve(
        pipe, X, y, param_name="polynomialfeatures__degree",
        param_range=[d], cv=5, scoring="neg_mean_squared_error"
    )
    train_scores_all.append(-train_scores.mean())
    val_scores_all.append(-val_scores.mean())
```

Điểm xác thực rất thấp so với điểm học báo hiệu phương sai cao. Khi cả hai thấp, xem khả năng thiếu khớp.

### Đường học theo kích thước tập

```python
from sklearn.model_selection import learning_curve

pipe = make_pipeline(PolynomialFeatures(5), Ridge(alpha=0.01))
train_sizes, train_scores, val_scores = learning_curve(
    pipe, X, y, train_sizes=np.linspace(0.1, 1.0, 10),
    cv=5, scoring="neg_mean_squared_error"
)
train_mse = -train_scores.mean(axis=1)
val_mse = -val_scores.mean(axis=1)
```

Vẽ `train_mse` và `val_mse` theo `train_sizes`.

### Kiểm định chéo khi quét mức phạt

```python
from sklearn.model_selection import cross_val_score

alphas = [0.001, 0.01, 0.1, 1.0, 10.0, 100.0]
for alpha in alphas:
    pipe = make_pipeline(PolynomialFeatures(10), Ridge(alpha=alpha))
    scores = cross_val_score(pipe, X, y, cv=5, scoring="neg_mean_squared_error")
    print(f"alpha={alpha:>7.3f}  MSE={-scores.mean():.4f} +/- {scores.std():.4f}")
```

Giữ độ phức tạp cố định. Alpha thấp có thể tăng phương sai, alpha cao có thể tăng độ lệch.

### Quy trình chẩn đoán đầy đủ

Trong thực tế, thực hiện theo thứ tự sau và dùng xác thực cho các quyết định tinh chỉnh.
1. Huấn luyện và đo lỗi trên tập học và tập xác thực.
2. Nếu cả hai cao, kiểm tra độ lệch rồi chuyển bước 4.
3. Nếu lỗi học thấp và xác thực cao, dựng đường cong học. Nếu thêm dữ liệu không khả thi hoặc ít giúp, tăng chính quy hóa.
4. Quét siêu tham số độ phức tạp chính để tìm vùng có điểm xác thực tốt nhất.
5. Tại vùng tốt nhất, dựng lại đường học. Khi khoảng cách còn lớn, cân nhắc thêm dữ liệu hoặc chính quy hóa.
6. So nhiều giá trị alpha của Ridge/Lasso với `cross_val_score`. Chọn alpha cho lỗi kiểm định chéo thấp nhất.
Với nhiều tập bảng, thí nghiệm này chỉ mất khoảng 10–15 phút tính toán và giảm đáng kể việc đoán mò.

## Đầu ra của bài

Bài tạo `outputs/prompt-model-diagnostics.md`.

## Bài tập

1. Chạy với `noise_std=0`. Thành phần lỗi bất khả quy thay đổi thế nào? Độ phức tạp tối ưu có đổi không?

2. Tăng cỡ tập học từ 30 lên 300. Phương sai và bậc đa thức tối ưu thay đổi ra sao?

3. Cố định đa thức bậc 15 và thêm Ridge. Quét lambda từ 0 tới 100 rồi vẽ độ lệch bình phương và phương sai.
4. Đổi hàm thật sang `sin(x)`. So các thành phần lỗi và xem còn bậc tối ưu rõ rệt không.

5. Tự viết bagging cho 10 mô hình học trên bootstrap. Lấy trung bình dự đoán rồi kiểm tra nó giảm phương sai mà độ lệch chỉ thay đổi ít.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Độ lệch | Sai lệch có hệ thống | Chênh giữa dự đoán trung bình và hàm thật. |
| Phương sai | Nhạy với dữ liệu | Mức đổi dự đoán khi thay tập huấn luyện. |
| Lỗi bất khả quy | Nhiễu | Tính ngẫu nhiên của quá trình sinh dữ liệu mà mô hình không thể loại bỏ. |
| Thiếu khớp | Học chưa đủ | Mô hình bỏ sót mẫu thật ngay trong tập học. |
| Quá khớp | Học cả nhiễu | Mẫu học được không lặp lại trên dữ liệu mới. |
| Chính quy hóa | Ràng buộc mô hình | Đổi một phần độ lệch lấy phương sai thấp hơn. |
| Giảm kép | Lỗi giảm lần hai | Có thể xảy ra khi độ phức tạp vượt xa ngưỡng nội suy. |
| Độ phức tạp | Độ linh hoạt | Khả năng khớp mẫu do kiến trúc, đặc trưng và chính quy hóa điều khiển. |

## Đọc thêm
- [Hastie, Tibshirani, Friedman: Elements of Statistical Learning, Ch. 7](https://hastie.su.domains/ElemStatLearn/) · Giáo trình trình bày phân rã độ lệch–phương sai.
- [Belkin et al., Reconciling modern machine learning practice and the bias-variance trade-off (2019)](https://arxiv.org/abs/1812.11118) · Bài báo về hiện tượng giảm kép.
- [Nakkiran et al., Deep Double Descent (2019)](https://arxiv.org/abs/1912.02292) · Phân tích giảm kép khi đổi số mẫu hoặc epoch.
- [Scott Fortmann-Roe: Understanding the Bias-Variance Tradeoff](http://scott.fortmann-roe.com/docs/BiasVariance.html) · Giải thích trực quan đánh đổi độ lệch–phương sai.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/model-evaluation) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/ensemble-methods)
