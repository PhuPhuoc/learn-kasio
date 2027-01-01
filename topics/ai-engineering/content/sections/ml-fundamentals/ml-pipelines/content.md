---
schema: 1
id: ml-pipelines
legacyId: phase-02-ml-fundamentals/13-ml-pipelines
title: Pipeline học máy
order: 13
numLabel: "13"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 02, bài 12 về điều chỉnh siêu tham số.
summary: Pipeline nối dữ liệu thô tới dự đoán đã triển khai. Từng bước phải tái
  lập được để mô hình trở thành một phần của sản phẩm.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/13-ml-pipelines/docs/en.md
---

## Mục tiêu học tập
- Tự ghép điền thiếu, đổi thang, mã hóa và huấn luyện thành một đối tượng tái lập.
- Nhận biết các tình huống rò rỉ. Giải thích cách pipeline chỉ khớp bộ biến đổi trên tập huấn luyện.
- Dùng ColumnTransformer áp dụng các chuỗi tiền xử lý khác nhau cho cột số và cột phân loại.
- Tuần tự hóa pipeline đã khớp và kiểm tra cùng đầu vào cho cùng dự đoán khi huấn luyện và triển khai.

## Vấn đề

Một notebook nạp dữ liệu, điền trung vị, chuẩn hóa, huấn luyện rồi in accuracy. Chạy thử xong, bạn đưa nó lên hệ thống thật.
Một tháng sau, lần huấn luyện lại cho điểm khác. Trung vị đã dùng cả tập kiểm thử, thống kê đổi thang không được lưu, hai bản sao mã huấn luyện và phục vụ khác dần, và cột phân loại có nhóm mới chưa từng thấy.
Đây là các lỗi vận hành phổ biến. Pipeline gom các phép biến đổi thành một đối tượng có thứ tự và có thể tái lập.

## Khái niệm

### Pipeline là gì?

Pipeline nối các bộ biến đổi rồi mới đến mô hình. Đầu ra mỗi bước là đầu vào bước sau. Khớp cả pipeline trên tập huấn luyện. Lúc suy luận dùng lại pipeline đã khớp để xử lý rồi dự đoán.

```mermaid
flowchart TD
    A["Dữ liệu thô"] --> B["Điền giá trị thiếu"]
    B --> C["Đổi thang cột số"]
    C --> D["Mã hóa cột phân loại"]
    D --> E["Huấn luyện"]
    E --> F["Dự đoán"]
```

Khi dùng đúng, pipeline giúp bảo đảm
- Bộ biến đổi học thống kê trong tập huấn luyện.
- Lúc suy luận dùng cùng phép xử lý.
- Có thể lưu và triển khai toàn bộ đối tượng cùng nhau.
- Kiểm định chéo khớp pipeline riêng với từng fold huấn luyện.

### Rò rỉ dữ liệu

Rò rỉ xảy ra khi thông tin từ tập giữ riêng hoặc tương lai ảnh hưởng quá trình học. Pipeline giúp tránh một số dạng thường gặp.

**Ví dụ có rò rỉ**

```python
X = df.drop("target", axis=1)
y = df["target"]

scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

X_train, X_test = X_scaled[:800], X_scaled[800:]
y_train, y_test = y[:800], y[800:]
```

Bộ đổi thang đã thấy dữ liệu kiểm thử, nên trung bình và độ lệch chuẩn dùng cả hai tập. Điểm đánh giá có thể lạc quan giả.

**Cách làm đúng**

```python
X_train, X_test = X[:800], X[800:]

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)
```

Đặt bước biến đổi bên trong pipeline rồi khớp pipeline sau khi chia.

### Pipeline của scikit-learn

`Pipeline` nối các bộ biến đổi và một estimator, cung cấp `.fit()`, `.predict()`, `.score()` theo thứ tự bước.

```python
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

pipe = Pipeline([
    ("scaler", StandardScaler()),
    ("model", LogisticRegression()),
])

pipe.fit(X_train, y_train)
predictions = pipe.predict(X_test)
```

Khi gọi `pipe.fit(X_train, y_train)`, các bước diễn ra như sau.
1. Bộ đổi thang gọi `fit_transform` trên `X_train`.
2. Mô hình gọi `fit` trên `X_train` đã đổi thang.

Khi gọi `pipe.predict(X_test)`, dùng lại thống kê đã học.
1. Bộ đổi thang gọi `transform` trên `X_test`.
2. Mô hình gọi `predict` trên kết quả.

Thống kê đổi thang chưa từng học từ tập kiểm thử.

### ColumnTransformer cho các nhóm cột

Dữ liệu thật có cột số và cột phân loại cần xử lý riêng. `ColumnTransformer` áp dụng chuỗi thích hợp cho từng nhóm rồi ghép kết quả.

```python
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.impute import SimpleImputer

numeric_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="median")),
    ("scale", StandardScaler()),
])

categorical_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="most_frequent")),
    ("encode", OneHotEncoder(handle_unknown="ignore")),
])

preprocessor = ColumnTransformer([
    ("num", numeric_pipe, ["age", "income", "score"]),
    ("cat", categorical_pipe, ["city", "gender", "plan"]),
])

full_pipeline = Pipeline([
    ("preprocess", preprocessor),
    ("model", GradientBoostingClassifier()),
])
```

`handle_unknown="ignore"` trong OneHotEncoder cho phép gặp nhóm mới. Khối cột one-hot của đặc trưng đó sẽ là 0 thay vì ném lỗi.

### Theo dõi thí nghiệm

Ngoài pipeline, cần ghi siêu tham số, phiên bản dữ liệu và mã, điểm số của từng lượt chạy để tái lập kết quả.

**MLflow** là một lựa chọn mã nguồn mở cho công việc này.

```python
import mlflow

with mlflow.start_run():
    mlflow.log_param("max_depth", 5)
    mlflow.log_param("n_estimators", 100)
    mlflow.log_param("learning_rate", 0.1)

    pipe.fit(X_train, y_train)
    accuracy = pipe.score(X_test, y_test)

    mlflow.log_metric("accuracy", accuracy)
    mlflow.sklearn.log_model(pipe, "model")
```

Mỗi lượt lưu tham số, chỉ số, tệp kết quả và mô hình. Dùng các bản ghi để so sánh, chạy lại và triển khai phiên bản cụ thể.

**Weights & Biases (wandb)** cung cấp chức năng tương tự với bảng theo dõi được lưu trữ.

```python
import wandb

wandb.init(project="my-pipeline")
wandb.config.update({"max_depth": 5, "n_estimators": 100})

pipe.fit(X_train, y_train)
accuracy = pipe.score(X_test, y_test)

wandb.log({"accuracy": accuracy})
```

### Phiên bản mô hình

Cần biết phiên bản nào đang phục vụ, đang thử ở staging và đã chạy tuần trước.

Model Registry giúp quản lý các nội dung sau. Nhãn bên dưới là quy trình minh họa của bài.
- **Theo dõi phiên bản.** Mô hình lưu có số phiên bản.
- **Trạng thái.** Ví dụ staging, production hoặc archived.
- **Phê duyệt.** Thăng cấp mô hình được kiểm tra rõ ràng.
- **Quay lui.** Chuyển về phiên bản trước khi cần.

### Quản lý phiên bản dữ liệu bằng DVC

Git theo dõi mã nhưng không phù hợp với dữ liệu lớn. DVC giúp quản lý phiên bản dữ liệu.

```
dvc init
dvc add data/training.csv
git add data/training.csv.dvc data/.gitignore
git commit -m "Track training data"
dvc push
```

DVC để dữ liệu thực ở kho như S3, GCS hoặc Azure và lưu tệp `.dvc` nhỏ có mã băm trong Git. Khi chuyển commit, `dvc checkout` phục hồi dữ liệu đã được ghim.
Nhờ vậy, commit ghim mã và tham chiếu dữ liệu dùng cho lần chạy.

### Thí nghiệm tái lập

Bài yêu cầu bốn thành phần.

1. **Seed cố định.** Đặt seed cho NumPy, random và các thư viện như PyTorch hoặc sklearn.
2. **Ghim phụ thuộc.** Lưu phiên bản chính xác vào requirements.txt hoặc poetry.lock.
3. **Quản lý dữ liệu.** Dùng DVC hoặc công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tương tự.
4. **Cấu hình rõ.** Đưa siêu tham số ra tệp cấu hình.

```python
import numpy as np
import random

def set_seed(seed=42):
    random.seed(seed)
    np.random.seed(seed)
    try:
        import torch
        torch.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
        torch.backends.cudnn.deterministic = True
    except ImportError:
        pass
```

### Từ notebook tới pipeline triển khai

```mermaid
flowchart TD
    A["Notebook Jupyter"] --> B["Tách chức năng"]
    B --> C["Ghép thành Pipeline"]
    C --> D["Ghi siêu tham số vào cấu hình"]
    D --> E["Thêm theo dõi thí nghiệm"]
    E --> F["Kiểm tra dữ liệu"]
    F --> G["Thêm kiểm thử"]
    G --> H["Đóng gói triển khai"]

```

Lộ trình điển hình gồm tám bước.
1. Thử nhanh trên notebook, vẽ và tìm ý tưởng đặc trưng.
2. Tách tiền xử lý, tạo đặc trưng và đánh giá ra các module.
3. Ghép bước bằng sklearn Pipeline hoặc lớp tự viết.
4. Đưa siêu tham số vào cấu hình YAML hoặc JSON.
5. Ghi thí nghiệm bằng MLflow hoặc wandb.
6. Kiểm tra schema, phân phối và kiểu thiếu dữ liệu trước huấn luyện.
7. Viết kiểm thử đơn vị cho biến đổi và kiểm thử tích hợp cho pipeline.
8. Lưu pipeline, bọc API như FastAPI/Flask và đóng container.

### Lỗi pipeline thường gặp

| Lỗi | Hậu quả | Cách xử lý |
|---------|-------------|-----|
| Khớp trước khi chia | Rò rỉ dữ liệu | Dùng Pipeline trong cross_val_score |
| Kỹ thuật đặc trưng nằm ngoài pipeline | Huấn luyện và phục vụ dùng phép khác nhau | Đưa mọi phép biến đổi vào Pipeline |
| Không xử lý nhóm mới | Hệ thống lỗi khi gặp giá trị mới | OneHotEncoder với handle_unknown="ignore" |
| Ghi cứng tên cột | Hỏng khi schema đổi | Lấy danh sách cột từ cấu hình |
| Thiếu kiểm tra dữ liệu | Âm thầm cho dự đoán sai | Kiểm tra schema trước dự đoán |
| Sai lệch huấn luyện–phục vụ | Mô hình thấy đặc trưng khác lúc chạy thật | Dùng cùng một pipeline đã khớp |

![Giai đoạn suy luận chỉ chạy transform và predict bằng những tham số đã khớp ở tập học.](assets/f3-pipeline-flow.png)

*Giai đoạn suy luận chỉ chạy transform và predict bằng những tham số đã khớp ở tập học.*

## Thực hành

`code/pipeline.py` tự xây một pipeline ML.

### Bước 1. Bộ biến đổi tùy chỉnh

```python
class CustomTransformer:
    def __init__(self):
        self.means = None
        self.stds = None

    def fit(self, X):
        self.means = np.mean(X, axis=0)
        self.stds = np.std(X, axis=0)
        self.stds[self.stds == 0] = 1.0
        return self

    def transform(self, X):
        return (X - self.means) / self.stds

    def fit_transform(self, X):
        return self.fit(X).transform(X)
```

### Bước 2. Tự viết pipeline

```python
class PipelineFromScratch:
    def __init__(self, steps):
        self.steps = steps

    def fit(self, X, y=None):
        X_current = X.copy()
        for name, step in self.steps[:-1]:
            X_current = step.fit_transform(X_current)
        name, model = self.steps[-1]
        model.fit(X_current, y)
        return self

    def predict(self, X):
        X_current = X.copy()
        for name, step in self.steps[:-1]:
            X_current = step.transform(X_current)
        name, model = self.steps[-1]
        return model.predict(X_current)
```

### Bước 3. Kiểm định chéo với pipeline

Trong ví dụ, bộ đổi thang được học riêng từ phần huấn luyện của mỗi fold để tránh rò rỉ.

### Bước 4. Pipeline hoàn chỉnh với sklearn

Ghép `ColumnTransformer`, nhiều đường tiền xử lý và mô hình, rồi kiểm định chéo và ghi thí nghiệm.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-ml-pipeline.md` hướng dẫn xây và gỡ lỗi pipeline.
- `code/pipeline.py` chứa mã tự viết và bản dùng sklearn.

## Bài tập

1. Xây pipeline cho 3 cột số và 2 cột phân loại. Dùng `ColumnTransformer` điền trung vị rồi đổi thang cột số, điền mode rồi one-hot cột phân loại. Huấn luyện với kiểm định 5-fold.

2. Cố ý tạo rò rỉ bằng cách khớp bộ đổi thang trước khi chia. Đo chênh lệch điểm kiểm định chéo so với pipeline sạch.
3. Lưu pipeline bằng `joblib.dump`, nạp từ chương trình khác và kiểm tra dự đoán khớp.

4. Viết bộ biến đổi tạo đặc trưng đa thức bậc 2 cho hai cột số quan trọng nhất. Bộ biến đổi nên nằm ở bước nào?

5. Ghi 5 lượt chạy với các siêu tham số khác nhau bằng MLflow. Dùng `mlflow ui` để so và chọn mô hình.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Pipeline | Chuỗi xử lý và mô hình | Thực thi các biến đổi đã khớp và mô hình như một đơn vị. |
| Rò rỉ | Lẫn thông tin ngoài tập huấn luyện | Thổi phồng hiệu năng ước lượng. |
| ColumnTransformer | Xử lý khác nhau theo cột | Áp dụng pipeline cho từng nhóm cột và ghép đầu ra. |
| Theo dõi thí nghiệm | Ghi lượt chạy | Lưu tham số, điểm số, tệp kết quả và phiên bản mã. |
| MLflow | Theo dõi và triển khai | Nền tảng có theo dõi, đăng ký và triển khai mô hình. |
| DVC | Quản lý phiên bản dữ liệu | Lưu mã băm ở Git và dữ liệu lớn ở kho bên ngoài. |
| Model Registry | Danh mục phiên bản | Theo dõi phiên bản cùng trạng thái triển khai. |
| Sai lệch huấn luyện–phục vụ | Mã xử lý khác nhau | Lúc suy luận, đặc trưng không còn theo cách mô hình đã học. |
| Tính tái lập | Lặp lại kết quả | Dùng cùng mã, dữ liệu và cấu hình để thu lại kết quả. |

## Đọc thêm
- [scikit-learn Pipeline docs](https://scikit-learn.org/stable/modules/compose.html) · Tài liệu chính thức về Pipeline.
- [MLflow documentation](https://mlflow.org/docs/latest/index.html) · Tài liệu theo dõi thí nghiệm.
- [DVC documentation](https://dvc.org/doc) · Hướng dẫn quản lý phiên bản dữ liệu.
- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html) · Bài báo nền tảng về nợ kỹ thuật và độ phức tạp của hệ thống ML.
- [Google ML Best Practices: Rules of ML](https://developers.google.com/machine-learning/guides/rules-of-ml) · Kinh nghiệm thực hành xây ML trong môi trường thật.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/hyperparameter-tuning) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/naive-bayes)
