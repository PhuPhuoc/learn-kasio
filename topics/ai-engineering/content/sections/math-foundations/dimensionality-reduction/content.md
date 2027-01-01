---
schema: 1
id: dimensionality-reduction
legacyId: phase-01-math-foundations/10-dimensionality-reduction
title: Giảm chiều với PCA, t-SNE và UMAP
order: 10
numLabel: "10"
durationMin: 90
type: Thực hành
language: Python, TypeScript, Julia
prereq: Phase 01, bài 01, 02, 03, 06
summary: Dữ liệu nhiều chiều có thể nằm gần một cấu trúc ít chiều hơn. Giảm
  chiều tìm cách biểu diễn cấu trúc ấy gọn hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/10-dimensionality-reduction/docs/en.md
---

## Mục tiêu học tập

* Tự làm PCA qua định tâm, hiệp phương sai, phân rã trị riêng và phép chiếu.
* Dùng tỉ lệ phương sai giải thích và điểm khuỷu để chọn số thành phần.
* So PCA, t-SNE và UMAP khi vẽ MNIST 2D.
* Dùng kernel PCA với RBF cho cấu trúc phi tuyến.

## Vấn đề

Một mẫu có thể có 784 giá trị pixel, đặc trưng gen hoặc tín hiệu người dùng. Ta khó trực tiếp hình dung từng chiều.
Nhiều đặc trưng mang thông tin lặp. Với chữ số 7, hướng và độ dài nét vẽ thường là một phần quan trọng trong cấu trúc đó.

Giảm chiều tạo biểu diễn 2, 10 hoặc 50 chiều từ dữ liệu gốc, cố giữ lại cấu trúc cần quan tâm.

## Khái niệm

### Lời nguyền chiều cao

Khi số chiều tăng, khoảng cách, thể tích và mật độ mẫu có những tính chất khác trực giác 2D.

Trong nhiều phân phối, khoảng cách giữa các cặp điểm có xu hướng tập trung tương đối. Chênh lệch gần–xa giảm có thể làm tìm láng giềng khó hơn.

```
Dimension    Avg distance ratio (max/min between random points)
2            ~5.0
10           ~1.8
100          ~1.2
1000         ~1.02
```
Khối lập phương $d $ chiều có $ 2^d$ góc. Trong nhiều chiều, điểm lấy đều thường nằm xa tâm và gần ít nhất một mặt biên.

Giữ cùng mức phủ theo mỗi trục cần số mẫu tăng theo hàm mũ. Nếu chia mỗi trục thành 10 đoạn, từ 2 lên 20 chiều cần gấp $10^{18}$ ô.

### PCA tìm hướng biến thiên mạnh nhất

PCA đổi hệ trục để trục đầu giữ lượng biến thiên lớn nhất, trục thứ hai giữ phần biến thiên lớn kế tiếp và vuông góc với trục đầu.

Các bước thuật toán.
```
1. Center the data        (subtract the mean from each feature)
2. Compute covariance     (how features move together)
3. Eigendecomposition     (find the principal directions)
4. Sort by eigenvalue     (biggest variance first)
5. Project               (keep top k eigenvectors, drop the rest)
```
Ma trận *(chú thích: bảng số xếp theo hàng và cột)* hiệp phương sai đối xứng và nửa xác định dương. Có thể chọn hệ vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* riêng trực giao. Trị riêng đo phương sai theo hướng riêng đó. Trị lớn nhất ứng với hướng biến thiên nhiều nhất.
```mermaid
graph TD
    A["Dữ liệu 2D trải theo cả hai trục"] -->|"Đổi hệ trục theo PCA"| B["PC1 giữ hướng trải rộng, PC2 giữ hướng hẹp. Bỏ PC2 làm mất ít thông tin."]
```
* Trước PCA, đám mây điểm kéo dài theo đường chéo.
* Sau khi đổi hệ trục, PC1 nằm theo chiều kéo dài và PC2 theo chiều hẹp.
* Bỏ PC2 rồi chiếu lên PC1 làm mất ít phương sai trong ví dụ này.

### Tỉ lệ phương sai giải thích

Tỉ lệ này cho biết mỗi thành phần giữ bao nhiêu phần của tổng phương sai.

```
Component    Eigenvalue    Explained ratio    Cumulative
PC1          4.73          0.473              0.473
PC2          2.51          0.251              0.724
PC3          1.12          0.112              0.836
PC4          0.89          0.089              0.925
...
```
Tổng 0.95 nghĩa là các thành phần đã giữ 95% phương sai. Phần còn lại có thể vẫn quan trọng với một tác vụ cụ thể.

### Chọn số thành phần

Ba cách thường dùng.

1. Giữ đủ thành phần để đạt ngưỡng, ví dụ 90–95% phương sai.
2. Vẽ phương sai theo thành phần và tìm điểm giảm đột ngột, gọi là điểm khuỷu.
3. Thử nhiều giá trị $k$ và đo chất lượng tác vụ phía sau. Chọn nơi chất lượng bắt đầu ổn định.

### t-SNE giữ lân cận

t-SNE là phương pháp phi tuyến để trực quan hóa còn 2 hoặc 3 chiều, nhằm giữ các quan hệ láng giềng.
Ở không gian gốc, điểm gần nhận xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* cặp lớn, điểm xa nhận xác suất nhỏ. Thuật toán tìm bố cục thấp chiều có xác suất lân cận gần với phân phối gốc.
Các đặc tính của t-SNE.
* Có thể bộc lộ đa tạp phi tuyến mà PCA không làm rõ.
* Bố cục có thể đổi theo lần chạy và khởi tạo.
* Perplexity ảnh hưởng số láng giềng hiệu dụng. Bài lấy khoảng 5–50 làm ví dụ.
* Khoảng cách giữa các cụm trong hình thường khó diễn giải. Quan hệ cục bộ hữu ích hơn.
* Cách tính chính xác theo mọi cặp có chi phí bậc hai. Có các phương án xấp xỉ cho dữ liệu lớn.

### UMAP và cấu trúc trên quy mô lớn

UMAP cũng tìm bố cục ít chiều giữ lân cận.
* Dùng đồ thị láng giềng gần đúng nên thường nhanh hơn khi có nhiều điểm.
* Quan hệ giữa cụm đôi khi được giữ tốt hơn t-SNE, tùy tham số và dữ liệu.
Thuật toán dựng đồ thị có trọng số biểu diễn lân cận trong không gian gốc, rồi tìm vị trí thấp chiều để giữ các cạnh quan trọng.

Hai tham số chính.
* `n_neighbors` kiểm soát phạm vi lân cận. Tăng nó thường làm bố cục phản ánh cấu trúc rộng hơn.
* `min_dist` ảnh hưởng mức các điểm có thể tụ gần. Giá trị thấp có thể tạo cụm dày.

### Chọn phương pháp
| Phương pháp | Trường hợp | Cấu trúc ưu tiên | Tốc độ tương đối |
|--------|----------|-----------|-------|
| PCA | Tiền xử lý khi huấn luyện | Phương sai toàn cục | Nhanh với bộ giải phù hợp |
| PCA | Khám phá nhanh | Cấu trúc tuyến tính | Nhanh |
| t-SNE | Hình hai chiều với tập vừa | Lân cận | Có thể chậm, bài gợi ý thử dưới 10.000 mẫu |
| UMAP | Hình hai chiều quy mô lớn | Cục bộ và một phần toàn cục | Thường dễ mở rộng hơn t-SNE |
| PCA | Giảm đặc trưng cho mô hình | Thành phần theo phương sai | Nhanh |
| t-SNE hoặc UMAP | Xem cụm | Cấu trúc lân cận và cụm | Phụ thuộc quy mô |
Dùng PCA cho nén và tiền xử lý tuyến tính. Dùng t-SNE hay UMAP khi cần quan sát bố cục hai chiều.

### Kernel PCA

PCA chuẩn đổi trục tuyến tính. Hai vòng tròn đồng tâm minh họa cấu trúc khó phân tách bằng một trục chiếu tuyến tính.

Kernel PCA thực hiện PCA trong không gian đặc trưng do một hàm kernel xác định. Tính tích vô hướng qua kernel mà không cần dựng tường minh mọi tọa độ.
Các bước.
1. Tính $K_{ij}=k(x_i,x_j)$.
2. Định tâm ma trận kernel trong không gian đặc trưng.
3. Phân rã trị riêng của ma trận đã định tâm.
4. Dùng vector riêng lớn nhất, chuẩn hóa theo căn trị riêng để tính tọa độ chiếu.

Các hàm kernel thường gặp.

| Kernel | Hàm | Phù hợp |
|--------|---------|----------|
| RBF Gaussian | $\exp(-\gamma\lVert x-y\rVert^2)$ | Quan hệ phi tuyến trơn |
| Đa thức | $(x\cdot y+c)^d$ | Tương tác đa thức |
| Sigmoid | $\tanh(\alpha x\cdot y+c)$ | Ánh xạ giống kích hoạt với cấu hình thích hợp |

So với PCA chuẩn.

| Tiêu chí | PCA chuẩn | Kernel PCA |
|-----------|-------------|------------|
| Cấu trúc | Không gian con tuyến tính | Đa tạp phi tuyến |
| Chi phí | $O(\min(n^2d,d^2n))$ cho cách phân rã thông dụng | $ O(n^2d+n^3)$ với ma trận đầy đủ |
| Diễn giải | Thành phần là tổ hợp tuyến tính đặc trưng | Khó giải nghĩa theo từng đặc trưng gốc |
| Quy mô | Có các thuật toán mở rộng | Giới hạn bởi ma trận $n\times n$ |
| Tái dựng | Chiếu ngược trực tiếp | Cần xấp xỉ nghịch ảnh |
Với hai vòng tròn đồng tâm, một phép chiếu tuyến tính trộn hai vòng. RBF có thể đưa chúng ra các vùng phân tách được trong không gian đặc trưng.

### Sai số tái dựng

Khi nén từ 784 xuống 50 chiều, đo xem giá trị khôi phục mất bao nhiêu so với ban đầu.

Đo sai số theo các bước.
1. Chiếu dữ liệu đã định tâm $X $ xuống $ k $ chiều, $ Z=XW_k$.
2. Tái dựng phần đã định tâm, $\hat X=ZW_k^\top$.
3. Tính trung bình bình phương sai lệch giữa $X $ và $\hat X$.

Phần phương sai bị bỏ liên hệ trực tiếp với sai số tái dựng của PCA.
$$
\begin{aligned}
\text{Reconstruction error} &= \text{sum of trị riêngs NOT included} \\
\text{Total variance} &= \text{sum of ALL trị riêngs} \\
\text{Fraction lost} &= \frac{\text{sum of dropped trị riêngs}}{\text{sum of all trị riêngs}}
\end{aligned}
$$

Tỉ lệ phương sai của thành phần thứ $k$ được tính như sau.

$$
\text{explained\_ratio}_k = \frac{\text{trị riêng}_k}{\sum \text{all trị riêngs}}
$$
Vẽ phương sai tích lũy theo số thành phần và cân nhắc những dấu hiệu sau.
* Đường cong bắt đầu phẳng, thêm thành phần ít đem lại lợi ích.
* Tổng phương sai giải thích đạt ngưỡng, ví dụ 0.90 hoặc 0.95.
* Kết quả tác vụ phía sau ổn định.
Sai số tái dựng lớn cũng có thể đánh dấu mẫu lệch xa không gian con đã học, dùng để phát hiện bất thường.

![PCA định tâm dữ liệu rồi đặt trục đầu theo hướng phương sai lớn nhất.](assets/pca-axes.png)

*PCA định tâm dữ liệu rồi đặt trục đầu theo hướng phương sai lớn nhất.*

## Thực hành

### Bước 1. Tự viết PCA

```python
import numpy as np

class PCA:
    def __init__(self, n_components):
        self.n_components = n_components
        self.components = None
        self.mean = None
        self.eigenvalues = None
        self.explained_variance_ratio_ = None

    def fit(self, X):
        self.mean = np.mean(X, axis=0)
        X_centered = X - self.mean

        cov_matrix = np.cov(X_centered, rowvar=False)

        eigenvalues, eigenvectors = np.linalg.eigh(cov_matrix)

        sorted_idx = np.argsort(eigenvalues)[::-1]
        eigenvalues = eigenvalues[sorted_idx]
        eigenvectors = eigenvectors[:, sorted_idx]

        self.components = eigenvectors[:, :self.n_components].T
        self.eigenvalues = eigenvalues[:self.n_components]
        total_var = np.sum(eigenvalues)
        self.explained_variance_ratio_ = self.eigenvalues / total_var

        return self

    def transform(self, X):
        X_centered = X - self.mean
        return X_centered @ self.components.T

    def fit_transform(self, X):
        self.fit(X)
        return self.transform(X)
```

### Bước 2. Thử trên dữ liệu giả lập

```python
np.random.seed(42)
n_samples = 500

t = np.random.uniform(0, 2 * np.pi, n_samples)
x1 = 3 * np.cos(t) + np.random.normal(0, 0.2, n_samples)
x2 = 3 * np.sin(t) + np.random.normal(0, 0.2, n_samples)
x3 = 0.5 * x1 + 0.3 * x2 + np.random.normal(0, 0.1, n_samples)

X_synthetic = np.column_stack([x1, x2, x3])

pca = PCA(n_components=2)
X_reduced = pca.fit_transform(X_synthetic)

print(f"Original shape: {X_synthetic.shape}")
print(f"Reduced shape:  {X_reduced.shape}")
print(f"Explained variance ratios: {pca.explained_variance_ratio_}")
print(f"Total variance captured: {sum(pca.explained_variance_ratio_):.4f}")
```

### Bước 3. Vẽ chữ số MNIST hai chiều

```python
from sklearn.datasets import fetch_openml

mnist = fetch_openml("mnist_784", version=1, as_frame=False, parser="auto")
X_mnist = mnist.data[:5000].astype(float)
y_mnist = mnist.target[:5000].astype(int)

pca_mnist = PCA(n_components=50)
X_pca50 = pca_mnist.fit_transform(X_mnist)
print(f"50 components capture {sum(pca_mnist.explained_variance_ratio_):.2%} of variance")

pca_2d = PCA(n_components=2)
X_pca2d = pca_2d.fit_transform(X_mnist)
print(f"2 components capture {sum(pca_2d.explained_variance_ratio_):.2%} of variance")
```

### Bước 4. Đối chiếu scikit-learn

```python
from sklearn.decomposition import PCA as SklearnPCA
from sklearn.manifold import TSNE

sklearn_pca = SklearnPCA(n_components=2)
X_sklearn_pca = sklearn_pca.fit_transform(X_mnist)

print(f"\nOur PCA explained variance:     {pca_2d.explained_variance_ratio_}")
print(f"Sklearn PCA explained variance: {sklearn_pca.explained_variance_ratio_}")

diff = np.abs(np.abs(X_pca2d) - np.abs(X_sklearn_pca))
print(f"Max absolute difference: {diff.max():.10f}")

tsne = TSNE(n_components=2, perplexity=30, random_state=42)
X_tsne = tsne.fit_transform(X_mnist)
print(f"\nt-SNE output shape: {X_tsne.shape}")
```

### Bước 5. So sánh UMAP

```python
try:
    from umap import UMAP

    reducer = UMAP(n_components=2, n_neighbors=15, min_dist=0.1, random_state=42)
    X_umap = reducer.fit_transform(X_mnist)
    print(f"UMAP output shape: {X_umap.shape}")
except ImportError:
    print("Install umap-learn: pip install umap-learn")
```

## Áp dụng

Dùng PCA làm bước tiền xử lý cho bộ phân loại.

```python
from sklearn.decomposition import PCA as SklearnPCA
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

X_train, X_test, y_train, y_test = train_test_split(
    X_mnist, y_mnist, test_size=0.2, random_state=42
)

results = {}
for k in [10, 30, 50, 100, 200]:
    pca_k = SklearnPCA(n_components=k)
    X_tr = pca_k.fit_transform(X_train)
    X_te = pca_k.transform(X_test)

    clf = LogisticRegression(max_iter=1000, random_state=42)
    clf.fit(X_tr, y_train)
    acc = accuracy_score(y_test, clf.predict(X_te))
    var_captured = sum(pca_k.explained_variance_ratio_)
    results[k] = (acc, var_captured)
    print(f"k={k:>3d}  accuracy={acc:.4f}  variance={var_captured:.4f}")
```
Trong ví dụ, chất lượng ổn định trước khi dùng đủ 784 chiều.

## Đầu ra của bài

Đầu ra từ bài.
* `outputs/skill-dimensionality-reduction.md` hỗ trợ chọn kỹ thuật giảm chiều.

## Bài tập

1. Thêm `inverse_transform`, khôi phục chữ số từ 10, 50 và 200 thành phần rồi so lỗi bình phương trung bình.

2. Chạy t-SNE trên cùng phần MNIST với perplexity 5, 30 và 100. Mô tả ảnh hưởng tới hình dạng cụm.
3. Dùng `make_classification` tạo 50 đặc trưng, trong đó 5 đặc trưng chứa tín hiệu. Xem đường phương sai giải thích có làm lộ cấu trúc năm chiều không.

### Gợi ý

**Bài 1.** Dùng `reconstruction_error` để so 10, 50 và 200 thành phần. Lỗi phải giảm khi giữ nhiều thành phần hơn.
**Bài 2.** Dùng cùng `random_state` và cùng mẫu. Perplexity thấp xét ít láng giềng, cao xét cấu trúc rộng hơn.
**Bài 3.** Thử `n_features=50, n_informative=5, n_redundant=45`. Các đặc trưng còn lại là tổ hợp tuyến tính, nên năm thành phần có thể giải thích gần hết. So với `n_redundant=0`, khi đó 45 đặc trưng còn lại là nhiễu riêng.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Lời nguyền chiều cao | Tác động khi tăng số chiều | Khoảng cách, thể tích và mật độ thay đổi. Giữ mức phủ cố định cần rất nhiều mẫu. |
| PCA | Phân tích thành phần chính | Đổi hệ trục theo các hướng phương sai lớn rồi có thể bỏ các hướng phía sau. |
| Thành phần chính | Trục biến thiên | Vector riêng của hiệp phương sai. |
| Tỉ lệ phương sai giải thích | Phần phương sai giữ được | Cộng $k$ tỉ lệ đầu để biết mức giữ lại. |
| Hiệp phương sai | Mức biến thiên chung | Phần tử $(i,j)$ đo hai đặc trưng biến đổi cùng nhau, đường chéo là phương sai riêng. |
| t-SNE | Bố cục lân cận | Ánh xạ phi tuyến tối ưu để thể hiện các điểm gần nhau. |
| UMAP | Bố cục theo đồ thị | Dùng đồ thị lân cận có trọng số để giữ quan hệ khi giảm chiều. |
| Perplexity | Độ rộng lân cận hiệu dụng | Điều khiển phạm vi cấu trúc mà t-SNE ưu tiên. |
| Đa tạp | Cấu trúc ít chiều | Bề mặt có số chiều nội tại thấp hơn không gian bao quanh. |

## Đọc thêm

* [Hướng dẫn PCA của Shlens](https://arxiv.org/abs/1404.1100).
* [Dùng t-SNE hiệu quả](https://distill.pub/2016/misread-tsne/).
* [Tài liệu UMAP](https://umap-learn.readthedocs.io/).

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/information-theory) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/singular-value-decomposition)
