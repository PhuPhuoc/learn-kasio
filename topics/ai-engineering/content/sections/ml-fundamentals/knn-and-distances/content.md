---
schema: 1
id: knn-and-distances
legacyId: phase-02-ml-fundamentals/06-knn-and-distances
title: K láng giềng gần nhất và khoảng cách
order: 6
numLabel: "06"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01, bài 14 về chuẩn và khoảng cách.
summary: Hãy lưu dữ liệu huấn luyện và dự đoán bằng các điểm gần nhất. Đó là ý
  tưởng của KNN.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md
---

## Mục tiêu học tập

- Tự viết KNN phân loại và hồi quy, cho phép đổi K và dùng trọng số theo khoảng cách.
- So sánh L1, L2, cosine và Minkowski rồi chọn độ đo phù hợp với loại dữ liệu.
- Giải thích vì sao nhiều chiều làm khoảng cách khó phân biệt và có thể giảm chất lượng KNN.
- Tự viết KD-tree và đo thời điểm nó có lợi hơn tìm vét cạn.

## Vấn đề

Khi có điểm mới cần phân loại hoặc dự đoán giá trị, tìm $K$ mẫu huấn luyện gần nó. Dùng nhãn hoặc giá trị đích của chúng để dự đoán.

KNN hầu như không khớp trọng số tham số. Nó giữ dữ liệu rồi tính khoảng cách khi có truy vấn.
KNN cạnh tranh trên nhiều tập nhỏ và vừa. Bài dùng nó để giải thích thước đo khoảng cách, số chiều và khi nào tính trước hay tính lúc dự đoán.
Cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)* tìm láng giềng trong không gian embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*. RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* truy xuất các đoạn tài liệu gần truy vấn và hệ gợi ý tìm mục hoặc người dùng tương tự. Quy mô và cấu trúc tìm kiếm có thể khác nhau.

## Khái niệm

### KNN dự đoán thế nào?

Với một tập dữ liệu của các điểm được dán nhãn và một điểm truy vấn mới:

1. Xét khoảng cách từ truy vấn đến mọi điểm trong bộ dữ liệu
2. Định dạng theo khoảng cách
3. Hãy lấy các điểm gần nhất với K
4. Đối với phân loại: số phiếu đa số trong các láng giềng K
5. Với hồi quy, lấy trung bình thường hoặc có trọng số của các giá trị đích trong $K$ láng giềng.

```mermaid
flowchart TD
    Q["Điểm truy vấn"] --> D["Tính khoảng cách tới các mẫu"]
    D --> S["Sắp xếp theo khoảng cách"]
    S --> K["Lấy K điểm gần nhất"]
    K --> C{"Phân loại hay hồi quy?"}
    C -->|"Phân loại"| V["Bỏ phiếu đa số"]
    C -->|"Hồi quy"| A["Lấy trung bình"]
    V --> P["Dự đoán"]
    A --> P
```

Đó là toàn bộ thuật toán, không có phù hợp, không có sự giảm gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*, không có thời đại.

### Chọn K

K là một siêu tham số đơn. Nó kiểm soát sự đổi giá độ lệch-hình lệch:

| K | Hành vi |
|---|----------|
| $K=1$ | Theo sát từng điểm, có thể khớp hoàn toàn tập học và có phương sai cao. |
| Nhỏ (3–5) | Nhạy với cấu trúc cục bộ, khớp được biên phức tạp. |
| Lớn | Biên mượt và ít nhạy nhiễu, có thể thiếu khớp. |
| $K=N$ | Dự đoán lớp đa số cho mọi điểm. |

Với $N $ mẫu, có thể bắt đầu thử K gần $\sqrt N$. K lẻ giúp hạn chế hòa phiếu trong phân loại nhị phân.

```mermaid
flowchart TD
    subgraph "K = 1 (dễ quá khớp)"
        A["Biên bám sát mẫu"]
    end
    subgraph "K = 15 (minh họa)"
        B["Biên bớt gấp khúc"]
    end
    subgraph "K = N (dễ thiếu khớp)"
        C["Luôn đoán lớp đa số"]
    end
    A -->|"Tăng K"| B -->|"Tăng K"| C
```

### Các độ đo khoảng cách

Độ đo xác định “gần” là gì. Đổi độ đo có thể đổi các láng giềng và dự đoán.

**L2 (Euclid)** là độ dài đường thẳng nối hai điểm.

$$
d(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
$$

Nhẫn đến quy mô đặc trưng. Luôn chuẩn hóa đặc trưng trước khi sử dụng L2 với KNN.

**L1 (Manhattan)** cộng độ chênh tuyệt đối theo từng trục. Nó ít khuếch đại các chênh lệch lớn hơn L2.

$$
d(a, b) = \sum_i \lvert a_i - b_i \rvert
$$

**Cosine** đo độ khác hướng, không phụ thuộc độ lớn vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. Hữu ích cho biểu diễn văn bản và embedding.

$$
d(a, b) = 1 - \frac{a \cdot b}{\lVert a \rVert \, \lVert b \rVert}
$$

Minkowski dùng tham số $p$ để bao quát L1 và L2.

$$
\begin{aligned}
& d(a, b) = \left( \sum_i \lvert a_i - b_i \rvert^p \right)^{1/p} \\[6pt]
& p=1\text{: Manhattan} \\
& p=2\text{: Euclidean} \\
& p \to \infty\text{: Chebyshev (max absolute difference)}
\end{aligned}
$$

Métric nào để sử dụng phụ thuộc vào dữ liệu:

| Dữ liệu | Độ đo nên thử | Lý do |
|-----------|------------|-----|
| Số có cùng thang | L2 | Đo khoảng cách hình học trực tiếp. |
| Số có ngoại lệ | L1 | Không bình phương từng chênh lệch. |
| Embedding văn bản | Cosine | Nhấn mạnh hướng. |
| Nhiều chiều và thưa | Cosine hoặc L1 | L2 có thể mất khả năng phân biệt ở số chiều cao. |
| Nhiều kiểu cột | Độ đo tùy chỉnh | Kết hợp theo kiểu đặc trưng. |

### KNN có trọng số theo khoảng cách

KNN tiêu chuẩn cho trọng số bằng cho tất cả các láng giềng K. Nhưng một láng giềng ở khoảng cách 0.1 nên quan trọng hơn một ở khoảng cách 5.0.

Distance-weighted KNNtrọng số mỗi láng giềng ngược theo khoảng cách:

$$
\begin{aligned}
& \text{weight}_i = \frac{1}{\text{distance}_i + \epsilon} \\[6pt]
& \text{For classification: weighted vote} \\
& \text{For regression: weighted average} = \frac{\sum_i w_i y_i}{\sum_i w_i}
\end{aligned}
$$

KNN cân nặng ít nhạy cảm hơn với sự lựa chọn của K vì những người láng giềng xa đóng góp rất ít bất kể.

KNN có trọng số thường ít nhạy với K hơn vì láng giềng xa đóng góp nhỏ.

### Lời nguyền số chiều

Khi số chiều tăng, khoảng cách có thể mất khả năng tách láng giềng gần và xa, khiến KNN giảm hiệu năng.

Problem 1: distances converge.Khi chiều kích tăng lên, tỷ lệ khoảng cách tối đa với khoảng cách tối thiểu gần 1. Tất cả các điểm trở nên "sự xa" với truy vấn.

```
In d dimensions, for random uniform points:

d=2:    max_dist / min_dist = varies widely
d=100:  max_dist / min_dist ~ 1.01
d=1000: max_dist / min_dist ~ 1.001
When all distances are nearly equal, "nearest" is meaningless.
```

**Vấn đề 2.** Ở nhiều chiều, phải tăng bán kính đáng kể mới chứa đủ $K$ mẫu. Nhóm láng giềng có thể không còn mang ý nghĩa cục bộ.
**Vấn đề 3.** Trong khối lập phương nhiều chiều, phần ở xa trung tâm chiếm ưu thế. Tỷ lệ thể tích hình cầu nội tiếp tiến nhanh về 0.

Trong số chiều cao, có thể thử giảm chiều hoặc tìm gần đúng. Hiệu quả phụ thuộc chiều nội tại, độ đo và dữ liệu.

### KD-tree để tìm láng giềng nhanh

KNN lực lượng thô tính khoảng cách từ truy vấn đến mỗi điểm đào tạo.$O(n \cdot d)$ cho các bộ dữ liệu lớn, điều này là quá chậm.

KD-tree chia không gian đệ quy theo trục đặc trưng. Mỗi tầng chọn một trục và chia ở trung vị.

```mermaid
flowchart TD
    R["Chia x1 tại 5.0"] -->|"x1 ≤ 5.0"| L["Chia x2 tại 3.0"]
    R -->|"x1 > 5.0"| RR["Chia x2 tại 7.0"]
    L -->|"x2 ≤ 3.0"| LL["Lá có 3 điểm"]
    L -->|"x2 > 3.0"| LR["Lá có 4 điểm"]
    RR -->|"x2 ≤ 7.0"| RL["Lá có 2 điểm"]
    RR -->|"x2 > 7.0"| RRR["Lá có 5 điểm"]
```

Để tìm người láng giềng gần nhất, đi qua cây đến lá chứa câu hỏi, sau đó theo dõi lại và kiểm tra các phân vùng láng giềng chỉ nếu chúng có thể chứa các điểm gần hơn.
KD-tree có thể truy vấn nhanh gần $O(\log n)$ trong số chiều thấp và dữ liệu thuận lợi. Khi số chiều cao, phải xét nhiều nhánh nên có thể tiến gần $ O(n)$.

### Ball tree cho số chiều vừa phải

Các cây bóng phân chia dữ liệu thành siêu cầu tổ hợp thay vì các hộp liên kết với trục. Mỗi nút xác định một quả bóng (trung tâm + bán kính) chứa tất cả các điểm trong cây phụ đó.

Lợi ích so với cây KD:
- Làm việc tốt hơn trong kích thước vừa phải (tối đa ~50)
- Thiết kế không liên kết với trục
- Số lượng ranh giới chặt chẽ hơn có nghĩa là nhiều nhánh được cắt trong quá trình tìm kiếm
KD-tree và ball tree có thể tìm chính xác. Với hàng triệu vector và hàng trăm chiều, tìm xấp xỉ bằng HNSW, IVF hoặc lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* tích có thể phù hợp hơn.

### Học trì hoãn và học trước

KNN chủ yếu giữ dữ liệu và tính toán lúc dự đoán. Hồi quy tuyến tính, SVM và mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* dành phần lớn tính toán để khớp mô hình trước.

| Khía cạnh | Học trì hoãn như KNN | Học trước như SVM hoặc mạng |
|--------|------------|------------------------|
| Khi huấn luyện | Chủ yếu giữ dữ liệu | Tối ưu tham số qua nhiều lượt |
| Khi dự đoán | $O(n\cdot d)$ với tìm trực tiếp | Tùy mô hình, thường dùng tham số đã học |
| Bộ nhớ | Giữ điểm huấn luyện | Giữ mô hình hoặc vector hỗ trợ |
| Mẫu mới | Thêm trực tiếp | Có thể phải cập nhật hoặc học lại |
| Ranh giới | Tính tại truy vấn | Do mô hình sau huấn luyện quyết định |

Học lười biếng là lý tưởng khi:
- Bộ dữ liệu thay đổi thường xuyên (làm thêm/từ các điểm mà không cần huấn luyện lại)
- Bạn cần dự đoán cho rất ít câu hỏi
- Anh muốn không có thời gian tập luyện
- Bộ dữ liệu đủ nhỏ để tìm kiếm bằng lực lượng tàn bạo nhanh

### Hồi quy bằng KNN

Với bài toán số liên tục, lấy trung bình các giá trị đích của $K$ láng giềng thay cho bỏ phiếu nhãn.

$$
\begin{aligned}
& \text{prediction} = \frac{1}{K} \sum_{i \in K \text{ nearest neighbors}} y_i \\[6pt]
& \text{Or with distance weighting:} \\
& \text{prediction} = \frac{\sum_i w_i y_i}{\sum_i w_i} \quad \text{where } w_i = \frac{1}{\text{distance}_i + \epsilon}
\end{aligned}
$$

KTN regression tạo ra dự đoán liên tục theo từng mảnh (hoặc mềm mại theo từng mảnh với trọng số). Nó không thể chi tiết vượt ra ngoài phạm vi dữ liệu huấn luyện. Nếu các mục tiêu đào tạo đều nằm giữa 0 và 100, KNN sẽ không bao giờ dự đoán 200.

![K nhỏ bám sát từng mẫu. K lớn lấy ý kiến một vùng rộng hơn nên ranh giới thường mượt hơn.](assets/knn-smoothness.png)

*K nhỏ bám sát từng mẫu. K lớn lấy ý kiến một vùng rộng hơn nên ranh giới thường mượt hơn.*

## Thực hành

### Bước 1. Các hàm khoảng cách

Tự viết L1, L2, cosine và Minkowski. Xem lại Phase 01 bài 14.

```python
import math

def l2_distance(a, b):
    return math.sqrt(sum((ai - bi) ** 2 for ai, bi in zip(a, b)))

def l1_distance(a, b):
    return sum(abs(ai - bi) for ai, bi in zip(a, b))

def cosine_distance(a, b):
    dot_val = sum(ai * bi for ai, bi in zip(a, b))
    norm_a = math.sqrt(sum(ai ** 2 for ai in a))
    norm_b = math.sqrt(sum(bi ** 2 for bi in b))
    if norm_a == 0 or norm_b == 0:
        return 1.0
    return 1.0 - dot_val / (norm_a * norm_b)

def minkowski_distance(a, b, p=2):
    if p == float('inf'):
        return max(abs(ai - bi) for ai, bi in zip(a, b))
    return sum(abs(ai - bi) ** p for ai, bi in zip(a, b)) ** (1 / p)
```

### Bước 2. KNN phân loại và hồi quy

Xây dựng KNN đầy đủ với cấu hình K, đo khoảng cách và trọng số khoảng cách tùy chọn.

```python
class KNN:
    def __init__(self, k=5, distance_fn=l2_distance, weighted=False,
                 task="classification"):
        self.k = k
        self.distance_fn = distance_fn
        self.weighted = weighted
        self.task = task
        self.X_train = None
        self.y_train = None

    def fit(self, X, y):
        self.X_train = X
        self.y_train = y

    def predict(self, X):
        return [self._predict_one(x) for x in X]
```

### Bước 3. Dùng KD-tree để tìm hiệu quả

Xây dựng một cây KD từ đầu mà tái tạo chia trên trung bình của mỗi chiều.

```python
class KDTree:
    def __init__(self, X, indices=None, depth=0):
        # Recursively partition the data
        self.axis = depth % len(X[0])
        # Split on median of the current axis
        ...

    def query(self, point, k=1):
        # Traverse to leaf, then backtrack
        ...
```

`code/knn.py` chứa bản đầy đủ, hàm phụ và ví dụ chạy.

### Bước 4. Đổi thang đặc trưng

KNN cần lưu ý thang đo. Cột 0–1.000 có thể lấn át cột 0–1 khi đo khoảng cách trực tiếp.

```python
def standardize(X):
    n = len(X)
    d = len(X[0])
    means = [sum(X[i][j] for i in range(n)) / n for j in range(d)]
    stds = [
        max(1e-10, (sum((X[i][j] - means[j]) ** 2 for i in range(n)) / n) ** 0.5)
        for j in range(d)
    ]
    return [[((X[i][j] - means[j]) / stds[j]) for j in range(d)] for i in range(n)], means, stds
```

## Áp dụng

Với scikit-learn:

```python
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("knn", KNeighborsClassifier(n_neighbors=5, metric="euclidean")),
])
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.4f}")
```

Scikit-learn tự động sử dụng cây KD hoặc cây bóng khi bộ dữ liệu đủ lớn và kích thước đủ thấp. Đối với dữ liệu có chiều cao, nó rơi lại lực thô. Bạn có thể kiểm soát điều này bằng cách sử dụng `algorithm`tham số.

Đối với việc tìm kiếm láng giềng gần nhất (người hàng triệu vector), sử dụng FAISS, Annoy hoặc cơ sở dữ liệu vector:

```python
import faiss

index = faiss.IndexFlatL2(dimension)
index.add(embeddings)
distances, indices = index.search(query_vectors, k=5)
```

## Bài tập

1. Dùng KNN phân loại dữ liệu 2D có ba lớp. Vẽ ranh giới với $K=1,5,15,N$, quan sát chuyển từ quá khớp sang thiếu khớp *(chú thích: mô hình quá đơn giản, chưa học được quy luật)*.

2. Sinh 1.000 điểm ở 2, 5, 10, 50, 100 và 500 chiều. Đo tỉ số khoảng cách cặp lớn nhất trên nhỏ nhất ở mỗi số chiều rồi vẽ.
3. So L1, L2, cosine trên bài phân loại văn bản dùng TF-IDF. Độ đo nào cho accuracy cao nhất? Giải thích tác dụng của cosine.

4. Tự viết KD-tree. So thời gian truy vấn với tìm vét cạn trên 1.000, 10.000 và 100.000 điểm ở 2, 10 và 50 chiều. Ở chiều nào lợi thế biến mất?
5. Viết KNN hồi quy có trọng số cho $y=\sin(x)+\text{noise}$. So với lấy trung bình đều cho $ K=3,10,30$. Quan sát sự trơn mượt của các đường dự đoán.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|------|----------------------|
| K láng giềng gần | Thuật toán phi tham số dự đoán theo $K$ điểm gần truy vấn nhất. |
| Học trì hoãn | Giữ dữ liệu và làm phần lớn việc khi dự đoán. |
| Học trước | Dùng huấn luyện để tạo mô hình gọn trước khi có truy vấn. |
| Lời nguyền số chiều | Các khoảng cách kém phân biệt và vùng láng giềng trải rộng. |
| KD-tree | Cây chia theo trục; có thể truy vấn nhanh cỡ $O(\log n)$ ở chiều thấp trong trường hợp thuận lợi. |
| Ball tree | Cây các hình cầu lồng nhau, có thể tốt hơn KD-tree ở số chiều vừa phải. |
| KNN có trọng số | Cho láng giềng gần ảnh hưởng lớn hơn. |
| Đổi thang đặc trưng | Đưa các cột về thang so sánh được trước khi đo khoảng cách. |
| Bỏ phiếu đa số | Chọn nhãn có nhiều phiếu nhất trong nhóm láng giềng. |
| Tìm vét cạn | Tính khoảng cách tới mọi mẫu, $O(n\cdot d)$ mỗi truy vấn. |
| Tìm láng giềng xấp xỉ | HNSW, LSH hoặc IVF đổi bảo đảm chính xác lấy tốc độ. |
| Sơ đồ Voronoi | Chia không gian thành vùng gần từng mẫu nhất. KNN với $K=1$ dự đoán theo các vùng này. |

## Đọc thêm
- [Cover & Hart: Nearest Neighbor Pattern Classification (1967)](https://ieeexplore.ieee.org/document/1053964)- giấy KNN cơ bản chứng minh nó có tỷ lệ lỗi tối đa gấp đôi Bayes tối ưu
- [Friedman, Bentley, Finkel: An Algorithm for Finding Best Matches in Logarithmic Expected Time (1977)](https://dl.acm.org/doi/10.1145/355744.355745)- giấy cây KD gốc
- [Beyer et al.: When Is "Nearest Neighbor" Meaningful? (1999)](https://link.springer.com/chapter/10.1007/3-540-49257-7_15)- phân tích chính thức về lời nguyền của chiều kích đối với láng giềng gần nhất
- [scikit-learn Nearest Neighbors documentation](https://scikit-learn.org/stable/modules/neighbors.html)- hướng dẫn thực tế với việc lựa chọn thuật toán
- [FAISS: A Library for Efficient Similarity Search](https://github.com/facebookresearch/faiss)- Thư viện Meta cho tỉ tỉ số tìm kiếm gần nhất láng giềng

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/support-vector-machines) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/unsupervised-learning)
