---
schema: 1
id: anomaly-detection
legacyId: phase-02-ml-fundamentals/16-anomaly-detection
title: Phát hiện bất thường
order: 16
numLabel: "16"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 02, bài 01–09.
summary: Học mẫu hành vi bình thường trước, rồi tìm những quan sát lệch khỏi mẫu đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/16-anomaly-detection/docs/en.md
---

## Mục tiêu học tập

- Tự viết bộ phát hiện bất thường dùng Z-score, IQR và Isolation Forest.
- Phân biệt bất thường điểm, theo ngữ cảnh và theo nhóm để chọn phương pháp.
- Giải thích vì sao thường mô hình hóa dữ liệu bình thường khi thiếu nhãn bất thường.
- So phát hiện không giám sát với phân loại có giám sát về độ bao phủ các dạng mới và precision.

## Vấn đề

Thẻ xuất hiện ở New York lúc 14 giờ rồi ở Tokyo sau năm phút. Cảm biến báo 150 trong khi thông thường là 80–120. Máy chủ gửi 50.000 yêu cầu mỗi giây, cao hơn mức trung bình 200.

Những điểm này đáng kiểm tra vì có thể liên quan tới gian lận, hỏng thiết bị hoặc sự cố mạng.
Nhãn bất thường hiếm. Gian lận có thể chỉ chiếm 0.1% giao dịch, hỏng máy chỉ vài lần mỗi năm. Mô hình phân loại khó học từ rất ít mẫu, và các dạng đã biết không bao phủ vấn đề tương lai.
Học hành vi bình thường rồi gắn cờ các sai lệch là một hướng khác. Nó dùng được khi thiếu nhãn, có thể bắt dạng mới và mở rộng được theo dữ liệu.

## Khái niệm

### Các loại bất thường

Có ba loại điển hình.
- **Theo điểm.** Một giá trị lạ, như nhiệt độ 500 độ hoặc giao dịch 50.000 USD ở tài khoản thường chi khoảng 50 USD.
- **Theo ngữ cảnh.** Một giá trị có thể bình thường vào mùa hè nhưng lạ vào mùa đông. Thời gian hoặc địa điểm làm đổi cách diễn giải.
- **Theo nhóm.** Một chuỗi lạ dù mỗi phần tử có vẻ bình thường. Vài lần đăng nhập sai có thể xảy ra. Hàng chục lần liên tiếp đáng kiểm tra.
Nhiều bộ phát hiện nhắm vào bất thường điểm. Bất thường ngữ cảnh cần đặc trưng thời gian hoặc địa điểm. Bất thường nhóm cần xét chuỗi.

```mermaid
flowchart TD
    A["Các dạng bất thường"] --> B["Theo điểm"]
    A --> C["Theo ngữ cảnh"]
    A --> D["Theo nhóm"]

    B --> B1["Một trị số lạ · 500°F"]
    C --> C1["Lạ theo mùa · 90°F tháng Một"]
    D --> D1["Chuỗi lạ · 50 lần đăng nhập sai"]
```

### Cách đặt bài toán không giám sát

Phân loại thường có nhãn hai lớp. Với bất thường, thường gặp ba mức thông tin.
1. **Hoàn toàn không giám sát.** Khớp trên toàn tập chưa gán nhãn, giả định bất thường đủ ít để không làm lệch mốc bình thường.
2. **Chỉ có tập sạch.** Khớp trên tập gồm duy nhất quan sát bình thường rồi chấm dữ liệu còn lại. Đây là thiết lập thuận lợi nếu thu được tập sạch.
3. **Giám sát yếu.** Giữ một ít mẫu bất thường có nhãn để đánh giá precision/recall. Bộ phát hiện được huấn luyện không giám sát.
Mục tiêu là học phân phối bình thường rồi đo độ lệch của mẫu mới.

### Đánh đổi giữa có giám sát và không giám sát

Khi có nhãn bất thường, ta có thể dùng chúng để huấn luyện phân loại hoặc giữ để đánh giá bộ phát hiện.

**Phân loại có giám sát**
- Bắt tốt dạng bất thường từng thấy.
- Precision thường cao hơn trên dạng đã biết.
- Có thể bỏ lỡ dạng mới.
- Khi xuất hiện loại mới, cần thu nhãn và cập nhật mô hình.
- Cần đủ ví dụ bất thường để học.
**Mô hình hóa trạng thái bình thường**
- Có thể phát hiện kiểu lệch mới.
- Không cần nhãn bất thường để huấn luyện.
- Có thể báo giả nhiều vì hiện tượng lạ chưa chắc có hại.
- Khả năng bắt kiểu chưa thấy tốt hơn, dù vẫn cần theo dõi khi phân phối bình thường thay đổi.

Hệ thống thực tế có thể ghép phát hiện rộng, phân loại các loại đã biết và người duyệt ca khó.

### Phương pháp Z-score

Tính trung bình và độ lệch chuẩn từng đặc trưng. Cảnh báo nếu giá trị cách trung bình quá $k$ độ lệch chuẩn.

```text
z_score = (x - mean) / std
anomaly if |z_score| > threshold
```

Ngưỡng phổ biến là 3. Khoảng 99.7% khối lượng phân phối chuẩn nằm trong ba độ lệch chuẩn.

**Ưu điểm.** Nhanh, đơn giản và diễn giải được, ví dụ điểm này lệch 4.5 độ lệch chuẩn.
**Hạn chế.** Quy tắc xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* dựa trên giả thiết gần chuẩn. Ngoại lệ làm lệch trung bình và phình độ lệch chuẩn. Dữ liệu nhiều cụm có thể làm hỏng mốc.

**Phù hợp** với theo dõi một đặc trưng gần hình chuông, ví dụ cảm biến ổn định hoặc dung sai sản xuất.
**Dễ sai** nếu hai văn phòng có nền khác nhau, giá trị giao dịch lệch phải hoặc dữ liệu huấn luyện lẫn ngoại lệ.

### Phương pháp IQR

Dùng khoảng tứ phân vị để giảm ảnh hưởng của giá trị cực đoan.

```
Q1 = 25th percentile
Q3 = 75th percentile
IQR = Q3 - Q1
lower_bound = Q1 - factor * IQR
upper_bound = Q3 + factor * IQR
anomaly if x < lower_bound or x > upper_bound
```

Hệ số mặc định thường là 1.5.

**Ưu điểm.** Phân vị ít nhạy với cực trị. Dùng được cho dữ liệu lệch và không cần giả thiết chuẩn.
**Hạn chế.** Xét riêng từng cột. Một điểm có thể bình thường ở mọi trục riêng nhưng lạ khi ghép các trục.
Hệ số 1.5 liên hệ hàng rào của box plot. Điểm ngoài hàng rào là ứng viên ngoại lệ. Hệ số 3.0 cho ít cảnh báo hơn. Chọn theo mức dung nạp báo giả.

### Isolation Forest

Bất thường thường hiếm và tách biệt. Chia ngẫu nhiên khiến mẫu cô lập được tách khỏi phần còn lại sau ít bước hơn.

```mermaid
flowchart TD
    A["Tất cả dữ liệu"] --> B{"Chọn cột và ngưỡng ngẫu nhiên"}
    B --> C["Nhánh trái"]
    B --> D["Nhánh phải"]
    C --> E{"Tiếp tục chia ngẫu nhiên"}
    E --> F["Điểm thường ở sâu"]
    E --> G["Cần thêm phép chia"]
    D --> H["Điểm lạ được tách sớm"]

```

**Cách làm**
1. Xây nhiều cây phân tách ngẫu nhiên.
2. Mỗi nút chọn một đặc trưng và một ngưỡng ngẫu nhiên giữa min và max.
3. Tiếp tục chia đến khi còn một mẫu hoặc đạt giới hạn cây.
4. Lấy trung bình độ dài đường đi. Điểm có đường đi ngắn thường bất thường hơn.

Điểm ở vùng dày có nhiều láng giềng nên khó tách. Điểm ở vùng thưa có thể tách sau rất ít phép chia.
Điểm bất thường dùng đường đi trung bình trên các cây, chuẩn hóa theo độ dài tìm kiếm kỳ vọng của cây tìm kiếm nhị phân.

$$
\text{score}(x) = 2^{-\text{average\_path\_length}(x) / c(n)}
$$

`c(n)` là độ dài đường đi kỳ vọng với $n$ mẫu. Điểm gần 1 gợi ý bất thường, quanh 0.5 là vùng trung gian, và gần 0 gợi ý mẫu nằm sâu trong cụm.
**Ưu điểm.** Không áp đặt dạng phân phối, xử lý nhiều chiều và nhanh nhờ lấy mẫu con mỗi cây. Cột phân loại cần biểu diễn phù hợp với cách triển khai.

**Hạn chế.** Có thể bỏ sót bất thường bị che trong vùng dày hoặc khi có quá nhiều đặc trưng vô ích.
**Siêu tham số chính**
- `n_estimators` là số cây. Khoảng 100 thường là điểm xuất phát. Nhiều cây giúp điểm ổn định hơn và tốn thời gian hơn.
- `max_samples` là cỡ mẫu con mỗi cây. Mốc của bài báo là 256. Mẫu nhỏ khiến mỗi cây thấy ít dữ liệu nhưng tăng tính đa dạng và tốc độ.
- `contamination` là tỉ lệ bất thường dự kiến để đặt ngưỡng. Điểm thô được tính độc lập với ngưỡng này.

### Local Outlier Factor (LOF)

So mật độ địa phương của điểm với mật độ các láng giềng. Một điểm thưa hơn rõ rệt so với xung quanh có thể bất thường.

**Cách làm**
1. Tìm $k$ láng giềng của từng điểm.
2. Tính mật độ tiếp cận địa phương.
3. Đối chiếu mật độ của điểm và của các láng giềng.
4. Cảnh báo khi mật độ điểm thấp hơn đáng kể.
**Đọc điểm LOF**
- Gần 1.0 nghĩa là mật độ tương tự láng giềng.
- Lớn hơn 1.0 nghĩa là mật độ thấp hơn.
- Lớn hơn nhiều, ví dụ trên 2.0, là ứng viên bất thường rõ.
Xét một cụm 1.000 điểm rất dày và một cụm 50 điểm thưa. Điểm ở rìa cụm thưa có thể không xa mọi dữ liệu, nhưng vẫn có mật độ rất thấp so với các láng giềng gần nhất. LOF khai thác sự khác biệt cục bộ này.
**Ưu điểm.** Bắt bất thường cục bộ và dùng được khi các cụm có mật độ khác nhau.

**Hạn chế.** Cách trực tiếp tốn $O(n^2)$, nhạy với $ k$ và suy giảm trong số chiều rất cao khi khoảng cách mất tính phân biệt.

### Đối chiếu phương pháp

| Phương pháp | Giả thiết | Tốc độ | Nhiều chiều | Bất thường cục bộ |
|--------|------------|-------|-------------------|------------------------|
| Z-score | Gần chuẩn nếu diễn giải ngưỡng theo xác suất | Rất nhanh | Theo từng cột | Không |
| IQR | Không cần chuẩn | Rất nhanh | Theo từng cột | Không |
| Isolation Forest | Tách ngẫu nhiên hợp lý | Nhanh | Có | Một phần |
| LOF | Khoảng cách có ý nghĩa | Chậm | Kém ở số chiều cao | Có |

### Khó khăn khi đánh giá

Đánh giá bộ phát hiện thường khó hơn phân loại cân bằng.
- Với bất thường 0.1%, báo bình thường hết vẫn có accuracy 99.9%.
- AUROC có thể cao trong khi ở ngưỡng thực dụng mô hình bỏ lỡ nhiều bất thường.
- Dùng precision`k, AUPRC hoặc recall tại một tỷ lệ dương giả cố định.

```mermaid
flowchart TD
    A["Dữ liệu thô"] --> B["Học từ dữ liệu bình thường"]
    B --> C["Chấm các mẫu giữ riêng"]
    C --> D["Xếp theo điểm bất thường"]
    D --> E["Kiểm tra K cảnh báo đầu"]
    E --> F["Precision@K hoặc AUPRC"]

```

### Pipeline phát hiện bất thường

Quy trình thực tế gồm
1. **Thu dữ liệu mốc.** Chọn giai đoạn có ít hoặc không có bất thường.
2. **Tạo đặc trưng.** Kết hợp cột thô, thống kê trượt, thời gian và tỉ số.
3. **Huấn luyện.** Khớp detector trên tập mốc để học hành vi thường.
4. **Chấm mẫu mới.** Gán điểm bất thường cho từng quan sát.
5. **Chọn ngưỡng.** Ngưỡng cao giảm báo giả và tăng nguy cơ bỏ sót.
6. **Cảnh báo rồi điều tra.** Gửi trường hợp bị gắn cờ cho người hoặc quy trình phù hợp.
7. **Thu phản hồi.** Ghi cảnh báo đúng và sai, dùng để đo và chỉnh lại ngưỡng.
Cần tiếp tục theo dõi khi phân phối, các loại bất thường và mức báo giả thay đổi.

![Hàng rào nằm tại Q₁ − 1.5×IQR và Q₃ + 1.5×IQR. Các điểm vượt ngưỡng cần được kiểm tra.](assets/f3-anomaly-fence.png)

*Hàng rào nằm tại Q₁ − 1.5×IQR và Q₃ + 1.5×IQR. Các điểm vượt ngưỡng cần được kiểm tra.*

## Thực hành

`code/anomaly_detection.py` tự viết Z-score, IQR và Isolation Forest.

### Bộ phát hiện Z-score

```python
def zscore_detect(X, threshold=3.0):
    mean = X.mean(axis=0)
    std = X.std(axis=0)
    std[std == 0] = 1.0
    z = np.abs((X - mean) / std)
    return z.max(axis=1) > threshold
```

Tính theo vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* và gắn cờ mẫu nếu bất kỳ đặc trưng nào vượt ngưỡng.

### Bộ phát hiện IQR

```python
def iqr_detect(X, factor=1.5):
    q1 = np.percentile(X, 25, axis=0)
    q3 = np.percentile(X, 75, axis=0)
    iqr = q3 - q1
    iqr[iqr == 0] = 1.0
    lower = q1 - factor * iqr
    upper = q3 + factor * iqr
    outside = (X < lower) | (X > upper)
    return outside.any(axis=1)
```

### Tự viết Isolation Forest

Các cây cô lập liên tiếp chia ngẫu nhiên không gian đặc trưng.

```python
def _c_factor(n):
    if n <= 1:
        return 0.0
    if n == 2:
        return 1.0
    return 2.0 * (np.log(n - 1) + 0.5772156649) - 2.0 * (n - 1.0) / n


class IsolationTree:
    def __init__(self, max_depth):
        self.max_depth = max_depth

    def fit(self, X, depth=0):
        n, p = X.shape
        if depth >= self.max_depth or n <= 1:
            self.is_leaf = True
            self.size = n
            return self
        self.is_leaf = False
        self.feature = np.random.randint(p)
        x_min = X[:, self.feature].min()
        x_max = X[:, self.feature].max()
        if x_min == x_max:
            self.is_leaf = True
            self.size = n
            return self
        self.threshold = np.random.uniform(x_min, x_max)
        left_mask = X[:, self.feature] < self.threshold
        self.left = IsolationTree(self.max_depth).fit(X[left_mask], depth + 1)
        self.right = IsolationTree(self.max_depth).fit(X[~left_mask], depth + 1)
        return self

    def path_length(self, x, depth=0):
        if self.is_leaf:
            return depth + _c_factor(self.size)
        if x[self.feature] < self.threshold:
            return self.left.path_length(x, depth + 1)
        return self.right.path_length(x, depth + 1)
```

Đường đi ngắn vì điểm dễ bị cô lập được chấm bất thường cao hơn.

Lớp `IsolationForest` gom nhiều cây.

```python
class IsolationForest:
    def __init__(self, n_estimators=100, max_samples=256, seed=42):
        self.n_estimators = n_estimators
        self.max_samples = max_samples
        self.seed = seed
        self.trees = []
        self.n_train = 0

    def fit(self, X):
        self.n_train = X.shape[0]
        rng = np.random.RandomState(self.seed)
        self.trees = []
        sample_size = min(self.max_samples, X.shape[0])
        max_depth = int(np.ceil(np.log2(sample_size)))
        for _ in range(self.n_estimators):
            idx = rng.choice(X.shape[0], size=sample_size, replace=False)
            tree = IsolationTree(max_depth=max_depth)
            tree.fit(X[idx])
            self.trees.append(tree)
        return self

    def anomaly_score(self, X):
        avg_path = np.zeros(X.shape[0])
        for tree in self.trees:
            for i in range(X.shape[0]):
                avg_path[i] += tree.path_length(X[i])
        avg_path /= self.n_estimators
        c = _c_factor(min(self.max_samples, self.n_train))
        return 2.0 ** (-avg_path / c) if c > 0 else np.zeros(X.shape[0])
```

`_c_factor` tính `c(n)`, độ dài kỳ vọng của một phép tìm không thành công trên cây nhị phân ngẫu nhiên. Công thức là `2 * H(n-1) - 2*(n-1)/n`. Mã xấp xỉ số điều hòa bằng `H(i) ≈ ln(i) + 0.5772` để chuẩn hóa giữa các cỡ mẫu.

### Các kịch bản minh họa

Mã sinh ba nhóm dữ liệu để so phương pháp.
1. **Cụm đơn và ngoại lệ.** Một cụm Gaussian 2D và các điểm chèn ở xa tâm. Các phương pháp thường đều bắt được.
2. **Nhiều cụm.** Ba cụm khác kích thước và mật độ, điểm ở giữa là bất thường. Z-score dễ bỏ lỡ vì khoảng từng trục rộng.
3. **Nhiều chiều.** 50 cột, bất thường chỉ khác ở 5 cột. Kiểm tra detector có thấy tín hiệu trong tập con không.
Đối chiếu precision, recall, F1 và precision`k ở từng kịch bản.

## Áp dụng

Thử các cách tương ứng trong sklearn.

```python
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor

iso = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
iso.fit(X_train)
predictions = iso.predict(X_test)

lof = LocalOutlierFactor(n_neighbors=20, contamination=0.05, novelty=True)
lof.fit(X_train)
predictions = lof.predict(X_test)
```

`contamination` quá thấp có thể bỏ sót. Đặt quá cao dễ báo giả.

`anomaly_detection.py` đối chiếu mã tự viết và sklearn trên cùng dữ liệu.

### Tham số contamination trong sklearn

Nó chọn ngưỡng nhị phân từ điểm bất thường liên tục, giữ nguyên điểm thô.

```python
iso_5 = IsolationForest(contamination=0.05)
iso_10 = IsolationForest(contamination=0.10)
```

Hai mô hình cho cùng điểm nếu giữ các thiết lập khác. `iso_5` đánh dấu khoảng 5%, `iso_10` khoảng 10% trên tập dùng để đặt ngưỡng. Có thể để `auto`, dùng điểm thô và tự chọn ngưỡng theo chi phí.

### SVM một lớp

One-Class SVM dùng kernel để học vùng bao quanh dữ liệu bình thường trong không gian đặc trưng.

```python
from sklearn.svm import OneClassSVM

oc_svm = OneClassSVM(kernel="rbf", gamma="auto", nu=0.05)
oc_svm.fit(X_train)
predictions = oc_svm.predict(X_test)
```

`nu` liên hệ với tỷ lệ ngoại lệ huấn luyện và tỷ lệ vector hỗ trợ. Phương pháp phù hợp tập nhỏ hoặc vừa vì ma trận *(chú thích: bảng số xếp theo hàng và cột)* kernel tăng theo bình phương số mẫu.

### Giới thiệu autoencoder

Autoencoder học nén rồi khôi phục dữ liệu. Huấn luyện trên mẫu bình thường. Mẫu lạ có thể có sai số tái dựng lớn vì mạng học chủ yếu mẫu thường.

Phase 03 đi sâu vào mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)*. Ý tưởng ở đây vẫn là học cấu trúc bình thường rồi đo sai lệch.

### Tổ hợp bộ phát hiện

Tương tự bài 11, có thể phối hợp các thuật toán phát hiện theo quy trình đơn giản.

1. Chạy Z-score, IQR, Isolation Forest và LOF.
2. Chuẩn hóa điểm về $[0,1]$ với cùng chiều bất thường.
3. Lấy trung bình các điểm.
4. Đánh dấu mẫu có trung bình vượt ngưỡng.
Các thuật toán có điểm yếu khác nhau. Nhiều bộ cùng báo là tín hiệu đáng kiểm tra. Chỉ một bộ báo có thể do đặc thù của phương pháp đó.

Có thể học trọng số theo độ tin cậy trên tập xác thực có nhãn nếu có.

### Vận hành trong production
1. **Ngưỡng lạc hậu.** Khi phân phối trôi, theo dõi điểm và đánh giá lại ngưỡng định kỳ.
2. **Mệt mỏi vì báo động.** Bắt đầu ở ngưỡng bảo thủ để tạo ít cảnh báo dễ kiểm tra, rồi giảm khi có dữ liệu phản hồi.
3. **Dùng tổ hợp.** Có thể yêu cầu nhiều phương pháp đồng thuận để giảm dương giả, đồng thời kiểm tra mức bỏ sót.
4. **Đặc trưng.** Thêm thống kê trượt, tỷ lệ, thời gian từ sự kiện trước và hiểu biết nghiệp vụ.
5. **Phản hồi.** Lưu kết quả người vận hành xác nhận hoặc bác bỏ cảnh báo. Tập nhãn tích lũy dùng được để kiểm tra và cải thiện.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/skill-anomaly-detector.md` giúp chọn bộ phát hiện.
- `code/anomaly_detection.py` tự triển khai ba phương pháp và so với sklearn.

### Chọn ngưỡng

Điểm liên tục cần đổi thành hành động. Ngưỡng phụ thuộc chi phí của báo giả và bỏ sót.
Bài đưa hai kịch bản minh họa.
- **Gian lận.** Bỏ sót tốn hoàn tiền và niềm tin. Một cảnh báo cần khoảng năm phút để kiểm tra. Ngưỡng có thể thấp để tăng recall.
- **Bảo trì.** Dừng máy nhầm tốn 50.000 USD, sự cố bị bỏ sót có thể tốn 500.000 USD. Chọn ngưỡng để cân bằng hai chi phí.
Vẽ precision và recall theo ngưỡng, tính chi phí từ dương giả và âm giả rồi chọn điểm chi phí thấp nhất.

### Mở rộng sang hệ thống thật

Với phát hiện thời gian thực, cần lưu ý
1. **Huấn luyện theo lô, chấm trực tuyến.** Huấn luyện định kỳ trên dữ liệu thường gần đây, chấm mỗi mẫu khi nó đến.
2. **Đồng nhất đặc trưng.** Nếu dùng thống kê cửa sổ 30 ngày, phần chạy thật phải có đủ lịch sử 30 ngày để tính.
3. **Giám sát phân phối điểm.** Trung vị tăng có thể do dữ liệu đổi hoặc mô hình đã cũ.
4. **Giải thích cảnh báo.** Ví dụ cột $X$ lệch 4.2 độ lệch chuẩn hoặc chỉ cần 3.1 phép chia trung bình để cô lập, so với 8.5 ở mẫu bình thường.

## Bài tập

1. Quét ngưỡng Z-score từ 1.0 tới 5.0, bước 0.5. Vẽ precision và recall rồi chọn điểm phù hợp dữ liệu.

2. Tạo dữ liệu 2D có từng cột nhìn bình thường nhưng tổ hợp bất thường, ví dụ điểm xa đường chéo chính. So Z-score từng cột với Isolation Forest.
3. Tự viết LOF từ KNN và so với sklearn trên cùng dữ liệu. Thay $k=10 $ và $ k=50$ rồi giải thích tác động.

4. Chuyển Z-score sang xử lý luồng. Cập nhật trung bình và phương sai trực tuyến bằng Welford rồi so với Z-score theo lô.
5. Chọn bộ dữ liệu có nhãn bất thường như tập giao dịch Kaggle. So bốn phương pháp bằng precision`100, precision`500 và AUPRC. Giải thích kết quả.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Bất thường | Quan sát lạ | Lệch đáng kể so với mẫu thông thường kỳ vọng. |
| Bất thường điểm | Một điểm lạ | Giá trị nổi bật riêng lẻ. |
| Bất thường ngữ cảnh | Lạ trong bối cảnh | Có thể bình thường ở lúc hoặc nơi khác. |
| Isolation Forest | Cây chia ngẫu nhiên | Mẫu cần ít phép chia để cô lập có điểm lạ cao hơn. |
| LOF | So mật độ láng giềng | Kiểm tra điểm thưa hơn đáng kể so với khu vực xung quanh. |
| Z-score | Độ lệch tính theo độ lệch chuẩn | $(x-\mathrm{mean})/\mathrm{std}$. |
| IQR | Khoảng tứ phân vị | $Q_3-Q_1$, đo độ trải của nửa giữa tập dữ liệu. |
| Contamination | Tỷ lệ bất thường dự kiến | Giúp chọn ranh giới điểm để cảnh báo. |
| Precision`k | Số cảnh báo đúng trong nhóm đầu | Precision chỉ trên $k$ điểm đáng ngờ nhất. |
| AUPRC | Diện tích dưới đường PR | Tóm tắt hiệu năng precision–recall qua các ngưỡng. |

## Đọc thêm
- [Liu et al., Isolation Forest (2008)](https://cs.nju.edu.cn/zhouzh/zhouzh.files/publication/icdm08b.pdf) · Bài báo gốc về Isolation Forest.
- [Breunig et al., LOF: Identifying Density-Based Local Outliers (2000)](https://dl.acm.org/doi/10.1145/342009.335388) · Bài báo gốc về LOF.
- [scikit-learn Outlier Detection docs](https://scikit-learn.org/stable/modules/outlier_detection.html) · Tổng quan bộ phát hiện bất thường trong sklearn.
- [Chandola et al., Anomaly Detection: A Survey (2009)](https://dl.acm.org/doi/10.1145/1541880.1541882) · Khảo sát phương pháp phát hiện bất thường.
- [Goldstein and Uchida, A Comparative Evaluation of Unsupervised Anomaly Detection Algorithms (2016)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0152173) · So sánh thực nghiệm mười phương pháp trên dữ liệu thật.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/time-series) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/imbalanced-data)
