---
schema: 1
id: hyperparameter-tuning
legacyId: phase-02-ml-fundamentals/12-hyperparameter-tuning
title: Điều chỉnh siêu tham số
order: 12
numLabel: "12"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 02, bài 11 về phương pháp tổ hợp.
summary: Siêu tham số là những thiết lập ta chọn để điều khiển cách mô hình học.
  Chọn tốt có thể cải thiện lớn hiệu năng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/12-hyperparameter-tuning/docs/en.md
---

## Mục tiêu học tập

- Tự viết tìm lưới, tìm ngẫu nhiên và tối ưu Bayes, rồi so số lượt đánh giá cần thiết.
- Giải thích vì sao tìm ngẫu nhiên có lợi khi chỉ một số ít chiều ảnh hưởng mạnh.
- Dùng mô hình thay thế và hàm thu nhận để chọn điểm thử tiếp theo.
- Thiết kế quy trình điều chỉnh tránh quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* tập xác thực bằng kiểm định chéo phù hợp.

## Vấn đề

Boosting có tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)*, số cây, độ sâu, số mẫu tối thiểu ở lá, tỷ lệ lấy hàng và tỷ lệ lấy cột. Nếu mỗi tham số có 5 giá trị, có $5^6=15{,}625$ cấu hình. Mỗi lượt 10 giây thì cần hơn 43 giờ.
Tìm theo lưới dễ nghĩ tới nhưng khó mở rộng. Tìm ngẫu nhiên dùng ngân sách hiệu quả hơn trong nhiều bài toán. Tối ưu Bayes còn học từ điểm số trước đó. Biết cái gì quan trọng giúp tiết kiệm thời gian tính.

## Khái niệm

### Tham số và siêu tham số

Trọng số, bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* và ngưỡng chia được học trong huấn luyện. Siêu tham số như tốc độ học hoặc độ sâu được đặt để điều khiển quá trình.

| Siêu tham số | Vai trò | Khoảng minh họa |
|---------------|-----------------|---------------|
| Tốc độ học | Độ lớn bước cập nhật | 0.001–1.0 |
| Số cây hoặc epoch | Thời lượng học | 10–10.000 |
| Độ sâu tối đa | Độ phức tạp | 1–30 |
| Chính quy hóa $\lambda$ | Mức hạn chế quá khớp | 0.0001–100 |
| Cỡ batch | Độ nhiễu ước lượng gradient | 16–512 |
| Tỷ lệ dropout | Phần nơ-ron bị tạm tắt | 0.0–0.5 |

### Tìm kiếm theo lưới

Đánh giá mọi tổ hợp trong danh sách. Cách này dễ hiểu nhưng số lượt tăng theo hàm mũ của số chiều.

```
Grid for 2 hyperparameters:

  learning_rate: [0.01, 0.1, 1.0]
  max_depth:     [3, 5, 7]

  Evaluations: 3 x 3 = 9 combinations

  (0.01, 3)  (0.01, 5)  (0.01, 7)
  (0.1,  3)  (0.1,  5)  (0.1,  7)
  (1.0,  3)  (1.0,  5)  (1.0,  7)
```

Nếu một trong hai siêu tham số thực sự quan trọng, lưới 3×3 vẫn chỉ thử 3 giá trị khác nhau của tham số đó sau 9 lượt.

### Tìm kiếm ngẫu nhiên

Lấy cấu hình từ các phân phối thay vì các giao điểm lưới. Với biến liên tục, 9 lượt thường cho 9 giá trị khác nhau trên mỗi trục.

```mermaid
flowchart TD
    subgraph GridSearch["Tìm theo lưới"]
        G1["Ba tốc độ học khác nhau"]
        G2["Ba độ sâu khác nhau"]
        G3["Chín lượt đánh giá"]
    end

    subgraph RandomSearch["Tìm ngẫu nhiên"]
        R1["Chín tốc độ học khác nhau"]
        R2["Tối đa chín độ sâu khác nhau"]
        R3["Chín lượt đánh giá"]
    end
```

Lý do tìm ngẫu nhiên có lợi theo Bergstra và Bengio (2012).

- Trong sáu thiết lập thường chỉ một hoặc hai chiều có ảnh hưởng lớn với bài toán đang xét.
- Lưới tiêu nhiều lượt cho chiều ít ảnh hưởng.
- Cùng ngân sách, tìm ngẫu nhiên khảo sát nhiều giá trị hơn theo chiều quan trọng.
- Nếu vùng tốt chiếm 5% xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* lấy mẫu, 60 lượt độc lập có khoảng 95% xác suất chạm vùng đó. Điều kiện ở đây là khối lượng xác suất của vùng theo phân phối lấy mẫu.

### Tối ưu Bayes

Tìm ngẫu nhiên không cập nhật theo điểm đã thấy. Tối ưu Bayes dùng điểm trước để học rằng một số vùng có triển vọng hơn các vùng khác rồi chọn lượt tiếp theo.

```mermaid
flowchart TD
    A["Đặt miền tìm"] --> B["Thử vài điểm ngẫu nhiên"]
    B --> C["Khớp mô hình thay thế"]
    C --> D["Chọn ứng viên theo hàm thu nhận"]
    D --> E["Đánh giá ứng viên"]
    E --> F{"Hết ngân sách?"}
    F -->|"Chưa"| C
    F -->|"Rồi"| G["Trả cấu hình tốt nhất"]
```

Hai thành phần chính gồm
**Mô hình thay thế.** Mô hình rẻ hơn, thường là quá trình Gaussian, xấp xỉ hàm mục tiêu và dự đoán cả giá trị lẫn độ bất định ở mỗi điểm.

**Hàm thu nhận.** Chọn điểm tiếp theo bằng cách cân bằng thử vùng đã biết tốt và khám phá nơi còn bất định.
- **EI.** Kỳ vọng mức cải thiện so với giá trị tốt nhất hiện có.
- **UCB.** Dự đoán cộng bội số độ bất định, ưu tiên điểm có dự đoán cao hoặc còn chưa khám phá.
- **PI.** Xác suất điểm ứng viên vượt giá trị tốt nhất.
Tối ưu Bayes có thể cần ít lượt hơn nhiều khi mỗi lần huấn luyện đắt tiền. Chi phí khớp mô hình thay thế thường nhỏ nếu số điểm thử vừa phải.

### Dừng sớm

Nếu sau vài epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* cấu hình đã cho kết quả kém rõ rệt, có thể dừng thử để dành tài nguyên cho ứng viên khác.
Một số chiến lược gồm
- **Kiên nhẫn.** Dừng khi loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* xác thực không cải thiện sau $N$ epoch liên tiếp.
- **Cắt theo trung vị.** Dừng lượt có kết quả giữa chừng kém trung vị các lượt đã hoàn thành ở cùng bước.
- **Hyperband.** Cấp ít tài nguyên cho nhiều cấu hình, rồi tăng ngân sách cho các ứng viên mạnh.
Ví dụ Hyperband bắt đầu 81 cấu hình với một epoch, giữ một phần ba tốt nhất, tăng ngân sách lên ba epoch và lặp. Mức tiết kiệm phụ thuộc bài toán và ngân sách.

### Lịch tốc độ học

Tốc độ học rất quan trọng với tối ưu dựa trên gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Lịch thay đổi nó trong suốt huấn luyện.

| Lịch | Cách tính | Khi dùng |
|-----------|---------|-------------|
| Giảm theo bước | Nhân 0.1 mỗi $N$ epoch | CNN cổ điển |
| Cosine | $\mathrm{lr}\cdot0.5(1+\cos(\pi t/T))$ | Lịch phổ biến |
| Warmup rồi giảm | Tăng tuyến tính rồi giảm cosine | Transformer |
| One-cycle | Tăng rồi giảm một chu kỳ | Tìm hội tụ nhanh |
| Giảm khi chững | Nhân hệ số giảm khi điểm không tiến bộ | Lịch dựa trên điểm |

### Mức quan trọng của siêu tham số

Nghiên cứu về rừng và boosting ghi nhận các mẫu thường gặp. Thứ hạng vẫn phụ thuộc dữ liệu và thuật toán.

**Thường quan trọng cao**
- Tốc độ học.
- Số mô hình hoặc epoch. Có thể dùng dừng sớm.
- Mức chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)*.

**Thường quan trọng vừa**
- Độ sâu tối đa hoặc số lớp.
- Số mẫu tối thiểu ở lá hoặc weight decay.
- Tỷ lệ lấy mẫu con.
**Có thể ít ảnh hưởng trong phạm vi phù hợp**
- Số đặc trưng tối đa trong rừng.
- Lựa chọn hàm kích hoạt cụ thể.
- Cỡ batch.

Ưu tiên chỉnh nhóm quan trọng rồi xem xét các thiết lập còn lại.

### Quy trình thực hành

```mermaid
flowchart TD
    A["Bắt đầu từ mặc định"] --> B["Tìm ngẫu nhiên thô 20–50 lượt"]
    B --> C["Tìm siêu tham số ảnh hưởng mạnh"]
    C --> D["Tìm tinh trong vùng hẹp 50–100 lượt"]
    D --> E["Chọn cấu hình tốt nhất"]
    E --> F["Huấn luyện lại trên tập học"]
```

Làm theo thứ tự sau.
1. **Bắt đầu từ mặc định.** Đây là mốc so sánh đã được người viết thư viện cân nhắc.
2. **Tìm thô ngẫu nhiên.** Thử miền rộng khoảng 20–50 lượt, dừng cấu hình kém sớm.
3. **Phân tích.** Xem các thiết lập nào tương quan với điểm và thu hẹp miền tìm.
4. **Tìm tinh.** Dùng tối ưu Bayes hoặc lấy ngẫu nhiên trong vùng hẹp, ví dụ 50–100 lượt.
5. **Huấn luyện lại** trên toàn bộ phần dùng cho huấn luyện với cấu hình đã chọn.

### Điều chỉnh với kiểm định chéo

Chỉnh dựa trên một lần chia có thể quá khớp phần xác thực đó. Kiểm định chéo lồng nhau dùng hai vòng.

- **Vòng ngoài.** Chia phần dùng để chọn mô hình và phần kiểm thử của fold, rồi báo cáo điểm trên phần giữ lại.
- **Vòng trong.** Chia phần huấn luyện của vòng ngoài để tìm cấu hình tốt.

```mermaid
flowchart TD
    D["Toàn bộ dữ liệu"] --> O1["Fold ngoài 1 · Kiểm thử"]
    D --> O2["Fold ngoài 2 · Kiểm thử"]
    D --> O3["Fold ngoài 3 · Kiểm thử"]
    D --> O4["Fold ngoài 4 · Kiểm thử"]
    D --> O5["Fold ngoài 5 · Kiểm thử"]

    O1 --> I1["Kiểm định 5-fold bên trong"]
    I1 --> T1["Cấu hình tốt cho fold 1"]
    T1 --> E1["Đo trên fold ngoài 1"]

    O2 --> I2["Kiểm định 5-fold bên trong"]
    I2 --> T2["Cấu hình tốt cho fold 2"]
    T2 --> E2["Đo trên fold ngoài 2"]
```

Mỗi fold ngoài chọn cấu hình độc lập. Điểm ngoài cho ước lượng khái quát hóa của toàn quy trình chọn.

Ví dụ với sklearn.

```python
from sklearn.model_selection import cross_val_score, GridSearchCV
from sklearn.ensemble import GradientBoostingRegressor

inner_cv = GridSearchCV(
    GradientBoostingRegressor(),
    param_grid={
        "learning_rate": [0.01, 0.05, 0.1],
        "max_depth": [2, 3, 5],
        "n_estimators": [50, 100, 200],
    },
    cv=5,
    scoring="neg_mean_squared_error",
)

outer_scores = cross_val_score(
    inner_cv, X, y, cv=5, scoring="neg_mean_squared_error"
)

print(f"Nested CV MSE: {-outer_scores.mean():.4f} +/- {outer_scores.std():.4f}")
```

Năm fold ngoài nhân năm fold trong và 27 cấu hình thành 675 lượt khớp. Tốn tài nguyên hơn nhưng có ích khi báo cáo kết quả hoặc quyết định cần ước lượng đáng tin.

### Mẹo thực hành

**Bắt đầu từ tốc độ học.** Giữ các thiết lập khác cố định và quét trước vì tốc độ học sai có thể làm mọi cấu hình kém.

**Dùng phân phối đều trên thang log cho tốc độ học và mức phạt.** Thay đổi 0.001 thành 0.01 mang tỷ lệ giống 0.1 thành 1.0. Lấy mẫu theo thang tuyến tính dễ dồn lượt vào vùng lớn.
**Dùng dừng sớm cho số lượt học.** Đặt giới hạn cây hoặc epoch đủ cao rồi dùng xác thực để chọn điểm dừng.

**Phân bố ngân sách.** Một mốc minh họa là 60% cho hai siêu tham số quan trọng nhất, 40% cho phần còn lại.
**Chọn thang hợp lý.** Cỡ batch có thể dùng tập rời rạc 16, 32, 64. Tốc độ học nên quét theo bậc độ lớn.

| Mô hình | Ưu tiên | Nên thử | Ngân sách minh họa |
|-----------|--------------------|--------------------|--------|
| Rừng ngẫu nhiên | n_estimators, max_depth, min_samples_leaf | Ngẫu nhiên 50 lượt | Thấp |
| Gradient boosting | learning_rate, n_estimators, max_depth | Bayes 100 lượt và dừng sớm | Vừa |
| Mạng nơ-ron | learning_rate, weight_decay, batch_size | Bayes hoặc ngẫu nhiên 100+ lượt | Cao |
| SVM RBF | C, gamma | Lưới log 25–50 lượt | Thấp |
| Lasso/Ridge | alpha | Tìm một chiều trên thang log khoảng 20 lượt | Rất thấp |
| XGBoost | learning_rate, max_depth, subsample, colsample | Bayes 100–200 lượt và dừng sớm | Vừa |

Khi chưa rõ, thử ít nhất cỡ hai lần số siêu tham số bằng lấy mẫu ngẫu nhiên để lấy mốc, chẳng hạn 12 lượt cho 6 thiết lập. Thực nghiệm 50 lượt thường rất cạnh tranh với lưới thủ công.

![Trong mỗi lượt, khớp toàn pipeline trên bốn phần huấn luyện. Dùng phần màu cam để xác thực và luân phiên qua từng phần.](assets/k-fold-cv.png)

*Trong mỗi lượt, khớp toàn pipeline trên bốn phần huấn luyện. Dùng phần màu cam để xác thực và luân phiên qua từng phần.*

## Thực hành

### Bước 1. Tự viết tìm kiếm lưới

`code/tuning.py` cài đặt tìm kiếm lưới, ngẫu nhiên và một bộ tối ưu Bayes đơn giản.

```python
def grid_search(model_fn, param_grid, X_train, y_train, X_val, y_val):
    keys = list(param_grid.keys())
    values = list(param_grid.values())
    best_score = -float("inf")
    best_params = None
    n_evals = 0

    for combo in itertools.product(*values):
        params = dict(zip(keys, combo))
        model = model_fn(**params)
        model.fit(X_train, y_train)
        score = evaluate(model, X_val, y_val)
        n_evals += 1

        if score > best_score:
            best_score = score
            best_params = params

    return best_params, best_score, n_evals
```

### Bước 2. Tự viết tìm kiếm ngẫu nhiên

```python
def random_search(model_fn, param_distributions, X_train, y_train,
                  X_val, y_val, n_iter=50, seed=42):
    rng = np.random.RandomState(seed)
    best_score = -float("inf")
    best_params = None

    for _ in range(n_iter):
        params = {k: sample(v, rng) for k, v in param_distributions.items()}
        model = model_fn(**params)
        model.fit(X_train, y_train)
        score = evaluate(model, X_val, y_val)

        if score > best_score:
            best_score = score
            best_params = params

    return best_params, best_score, n_iter
```

### Bước 3. Tối ưu Bayes giản lược

Khớp quá trình Gaussian vào các cặp cấu hình và điểm số đã đo. Từ đó tính hàm thu nhận.

```python
class SimpleBayesianOptimizer:
    def __init__(self, search_space, n_initial=5):
        self.search_space = search_space
        self.n_initial = n_initial
        self.X_observed = []
        self.y_observed = []

    def _kernel(self, x1, x2, length_scale=1.0):
        dists = np.sum((x1[:, None, :] - x2[None, :, :]) ** 2, axis=2)
        return np.exp(-0.5 * dists / length_scale ** 2)

    def _fit_gp(self, X_new):
        X_obs = np.array(self.X_observed)
        y_obs = np.array(self.y_observed)
        y_mean = y_obs.mean()
        y_centered = y_obs - y_mean

        K = self._kernel(X_obs, X_obs) + 1e-4 * np.eye(len(X_obs))
        K_star = self._kernel(X_new, X_obs)

        L = np.linalg.cholesky(K)
        alpha = np.linalg.solve(L.T, np.linalg.solve(L, y_centered))
        mu = K_star @ alpha + y_mean

        v = np.linalg.solve(L, K_star.T)
        var = 1.0 - np.sum(v ** 2, axis=0)
        var = np.maximum(var, 1e-6)

        return mu, var

    def _expected_improvement(self, mu, var, best_y):
        sigma = np.sqrt(var)
        z = (mu - best_y) / (sigma + 1e-10)
        ei = sigma * (z * norm_cdf(z) + norm_pdf(z))
        return ei

    def suggest(self):
        if len(self.X_observed) < self.n_initial:
            return sample_random(self.search_space)

        candidates = [sample_random(self.search_space) for _ in range(500)]
        X_cand = np.array([to_vector(c) for c in candidates])
        mu, var = self._fit_gp(X_cand)
        ei = self._expected_improvement(mu, var, max(self.y_observed))
        return candidates[np.argmax(ei)]

    def observe(self, params, score):
        self.X_observed.append(to_vector(params))
        self.y_observed.append(score)
```

Quá trình Gaussian cho điểm dự đoán `mu` và độ bất định `var`. EI ưu tiên điểm có khả năng cải thiện nhờ dự đoán cao hoặc bất định lớn. Ban đầu nó thường khám phá, về sau tập trung vào vùng tốt.

### Bước 4. So các phương pháp

Dùng chung hàm mục tiêu giả lập cho cả ba cách. Wrapper gọi hàm trực tiếp mà không huấn luyện mô hình, nên giao diện khác đoạn trên.

```python
def synthetic_objective(params):
    lr = params["learning_rate"]
    depth = params["max_depth"]
    return -(np.log10(lr) + 2) ** 2 - (depth - 4) ** 2 + 10

param_grid = {
    "learning_rate": [0.001, 0.01, 0.1, 1.0],
    "max_depth": [2, 3, 4, 5, 6, 7, 8],
}

grid_best = None
grid_score = -float("inf")
grid_history = []
for combo in itertools.product(*param_grid.values()):
    params = dict(zip(param_grid.keys(), combo))
    score = synthetic_objective(params)
    grid_history.append((params, score))
    if score > grid_score:
        grid_score = score
        grid_best = params

param_dist = {
    "learning_rate": ("log_float", 0.001, 1.0),
    "max_depth": ("int", 2, 8),
}

rand_best = None
rand_score = -float("inf")
rand_history = []
rng = np.random.RandomState(42)
for _ in range(28):
    params = {k: sample(v, rng) for k, v in param_dist.items()}
    score = synthetic_objective(params)
    rand_history.append((params, score))
    if score > rand_score:
        rand_score = score
        rand_best = params

optimizer = SimpleBayesianOptimizer(param_dist, n_initial=5)
bayes_history = []
for _ in range(28):
    params = optimizer.suggest()
    score = synthetic_objective(params)
    optimizer.observe(params, score)
    bayes_history.append((params, score))
bayes_score = max(s for _, s in bayes_history)

print(f"{'Method':<20} {'Best Score':>12} {'Evaluations':>12}")
print("-" * 50)
print(f"{'Grid Search':<20} {grid_score:>12.4f} {len(grid_history):>12}")
print(f"{'Random Search':<20} {rand_score:>12.4f} {len(rand_history):>12}")
print(f"{'Bayesian Opt':<20} {bayes_score:>12.4f} {len(bayes_history):>12}")
```

Khi ngân sách bằng nhau, Bayes có thể tránh vùng kém đã biết. Ngẫu nhiên phủ nhiều điểm theo trục quan trọng. Lưới hợp lý nếu ít biến và đủ ngân sách vét cạn.

## Áp dụng

### Dùng Optuna

Optuna cung cấp việc cắt lượt, chạy phân tán và trực quan hóa.

```python
import optuna

def objective(trial):
    lr = trial.suggest_float("learning_rate", 1e-4, 1e-1, log=True)
    n_est = trial.suggest_int("n_estimators", 50, 500)
    max_depth = trial.suggest_int("max_depth", 2, 10)

    model = GradientBoostingRegressor(
        learning_rate=lr,
        n_estimators=n_est,
        max_depth=max_depth,
    )
    model.fit(X_train, y_train)
    return mean_squared_error(y_val, model.predict(X_val))

study = optuna.create_study(direction="minimize")
study.optimize(objective, n_trials=100)

print(f"Best params: {study.best_params}")
print(f"Best MSE: {study.best_value:.4f}")
```

Một số tính năng chính gồm
- `suggest_float(..., log=True)` cho tốc độ học hoặc mức phạt theo thang log.
- `suggest_int` cho số nguyên.
- `suggest_categorical` cho tập lựa chọn rời rạc.
- MedianPruner dừng lượt kém.
- `study.trials_dataframe()` xuất dữ liệu để phân tích.

### Optuna với pruning

Dừng ứng viên ít triển vọng giữa chừng để tiết kiệm tài nguyên.

```python
import optuna
from sklearn.model_selection import cross_val_score

def objective(trial):
    params = {
        "learning_rate": trial.suggest_float("lr", 1e-4, 0.5, log=True),
        "max_depth": trial.suggest_int("max_depth", 2, 10),
        "n_estimators": trial.suggest_int("n_estimators", 50, 500),
        "subsample": trial.suggest_float("subsample", 0.5, 1.0),
    }

    model = GradientBoostingRegressor(**params)
    scores = cross_val_score(model, X_train, y_train, cv=3,
                             scoring="neg_mean_squared_error")
    mean_score = -scores.mean()

    trial.report(mean_score, step=0)
    if trial.should_prune():
        raise optuna.TrialPruned()

    return mean_score

pruner = optuna.pruners.MedianPruner(n_startup_trials=10, n_warmup_steps=5)
study = optuna.create_study(direction="minimize", pruner=pruner)
study.optimize(objective, n_trials=200)
```

`MedianPruner` so điểm giữa chừng với trung vị ở cùng bước. Gọi `trial.report()` để gửi điểm và `trial.should_prune()` để hỏi có dừng không. `n_startup_trials=10` dành 10 lượt khởi đầu trước khi áp dụng. Bài nêu một mức tiết kiệm minh họa 40–60%.

### Bộ tìm kiếm của sklearn

Dùng `GridSearchCV`, `RandomizedSearchCV` và `HalvingRandomSearchCV` để thử nhanh.

```python
from sklearn.model_selection import RandomizedSearchCV
from scipy.stats import loguniform, randint

param_dist = {
    "learning_rate": loguniform(1e-4, 0.5),
    "max_depth": randint(2, 10),
    "n_estimators": randint(50, 500),
}

search = RandomizedSearchCV(
    GradientBoostingRegressor(),
    param_dist,
    n_iter=100,
    cv=5,
    scoring="neg_mean_squared_error",
    random_state=42,
    n_jobs=-1,
)
search.fit(X_train, y_train)
print(f"Best params: {search.best_params_}")
print(f"Best CV MSE: {-search.best_score_:.4f}")
```

Dùng `loguniform` cho tốc độ học hoặc mức phạt, `randint` cho tham số nguyên. `n_jobs=-1` cho phép dùng các lõi CPU khả dụng.

### Lỗi điều chỉnh thường gặp

**Rò rỉ qua bước xử lý.** Khớp scaler trước kiểm định chéo cho nó thấy fold xác thực. Hãy đặt scaler trong `Pipeline`.
**Quá khớp phần xác thực.** Hàng nghìn lượt thử có thể học theo nhiễu của tập xác thực. Dùng kiểm định lồng nhau hoặc một tập kiểm thử giữ riêng.

**Miền quá hẹp.** Nếu cấu hình tốt nhất nằm sát biên, thử mở rộng miền.
**Bỏ qua tương tác.** Trong boosting, tốc độ học nhỏ thường cần nhiều cây hơn. Chỉnh hai giá trị phối hợp.

**Bỏ qua dừng sớm.** Với mô hình lặp, có thể đặt trần cao rồi dừng theo điểm xác thực.

## Bài tập

1. Cho lưới và ngẫu nhiên cùng ngân sách, ví dụ 50 lượt. So điểm tốt nhất qua 10 seed. Tìm ngẫu nhiên thắng mấy lần?

2. Tự viết quy trình Hyperband minh họa với 81 cấu hình, một epoch ban đầu, giữ một phần ba và nhân ba ngân sách qua các vòng. So tổng epoch với huấn luyện đủ ngân sách cho cả 81.
3. Thêm lịch cosine vào gradient boosting bài 11. So với tốc độ học cố định.

4. Dùng Optuna điều chỉnh RandomForestClassifier trên dữ liệu thật như tập breast cancer của sklearn. Xem `optuna.visualization.plot_param_importances(study)` và đối chiếu thứ hạng trong bài.
5. Tự viết EI. Vẽ trung bình và độ bất định của mô hình thay thế rồi đánh dấu điểm thử tiếp theo.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Siêu tham số | Thiết lập điều khiển | Giá trị ta chọn để điều khiển việc học. |
| Tìm lưới | Thử tất cả tổ hợp | Vét cạn lưới đã chọn, chi phí tăng nhanh theo số trục. |
| Tìm ngẫu nhiên | Rút cấu hình | Lấy từ phân phối để khảo sát nhiều giá trị theo chiều quan trọng. |
| Tối ưu Bayes | Học từ lượt trước | Dùng mô hình thay thế cân bằng khám phá và khai thác. |
| Mô hình thay thế | Xấp xỉ rẻ | Dự đoán mục tiêu đắt tiền từ các điểm đã đo. |
| Hàm thu nhận | Chọn nơi thử | Chấm điểm dựa trên cải thiện kỳ vọng và độ bất định, ví dụ EI và UCB. |
| Dừng sớm | Tiết kiệm lượt học | Dừng khi hiệu năng xác thực không tiến bộ. |
| Hyperband | Phân bổ ngân sách | Nhiều ứng viên lúc đầu, tăng tài nguyên cho nhóm nổi trội. |
| Lịch tốc độ học | Đổi lr theo thời gian | Điều chỉnh kích cỡ bước để hỗ trợ hội tụ. |

## Đọc thêm
- [Bergstra & Bengio: Random Search for Hyper-Parameter Optimization (2012)](https://jmlr.org/papers/v13/bergstra12a.html) · Bài báo so tìm kiếm ngẫu nhiên với lưới.
- [Snoek et al., Practical Bayesian Optimization of Machine Learning Algorithms (2012)](https://arxiv.org/abs/1206.2944) · Bài báo về tối ưu Bayes cho học máy.
- [Li et al., Hyperband: A Novel Bandit-Based Approach (2018)](https://jmlr.org/papers/v18/16-558.html) · Bài báo giới thiệu Hyperband.
- [Optuna: A Next-generation Hyperparameter Optimization Framework](https://arxiv.org/abs/1907.10902) · Bài báo giới thiệu Optuna.
- [Probst et al., Tunability: Importance of Hyperparameters (2019)](https://jmlr.org/papers/v20/18-444.html) · Nghiên cứu mức quan trọng và khả năng tinh chỉnh từng siêu tham số.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/ensemble-methods) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/ml-pipelines)
