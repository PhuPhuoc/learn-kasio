---
schema: 1
id: norms-and-distances
legacyId: phase-01-math-foundations/14-norms-and-distances
title: Chuẩn và khoảng cách
order: 14
numLabel: "14"
durationMin: 90
type: Thực hành
language: Python, TypeScript
prereq: Phase 01, bài 01–02
summary: Chọn cách đo khoảng cách cũng là chọn thế nào được coi là giống nhau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/14-norms-and-distances/docs/en.md
---

## Mục tiêu học tập

* Tự viết L1, L2, cosine, Mahalanobis, Jaccard và khoảng cách chỉnh sửa.
* Chọn độ đo phù hợp với một bài toán ML.
* Liên hệ L1/L2 với Lasso/Ridge và hình dạng miền ràng buộc.
* Quan sát cùng bộ dữ liệu cho các láng giềng khác nhau dưới những độ đo khác nhau.

## Vấn đề

Hai vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* có thể biểu diễn từ, hồ sơ người dùng hoặc pixel. Độ gần giữa chúng phải được định nghĩa trước.
Điểm gần nhất theo một thước đo có thể ở xa theo thước đo khác. Lựa chọn này ảnh hưởng KNN, gợi ý, tìm vector, phân cụm và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*.
L2 đo khoảng cách hình học, cosine so hướng, Jaccard so tập hợp, Levenshtein so chuỗi, Mahalanobis xét hiệp phương sai, và Wasserstein đo vận chuyển khối xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*.
Bài tự xây từng độ đo rồi so kết quả trên cùng dữ liệu.

## Khái niệm

### Chuẩn đo độ lớn vector

Một chuẩn đo kích thước vector. Áp dụng chuẩn vào hiệu $a-b $ sinh ra một khoảng cách giữa $ a $ và $ b$. Những độ đo khác như cosine và Jaccard có cơ sở khác.

### Chuẩn L1 và khoảng cách Manhattan

Chuẩn L1 là tổng trị tuyệt đối các thành phần.

$$
\lVert x \rVert_1 = |x_1| + |x_2| + \cdots + |x_n|
$$

Hình dung di chuyển theo các con phố vuông góc, chỉ đi dọc trục và cộng quãng đường từng đoạn.

```
Point A = (1, 1)
Point B = (4, 5)

L1 distance = |4-1| + |5-1| = 3 + 4 = 7

On a grid, you walk 3 blocks east and 4 blocks north.
```
Các trường hợp có thể dùng L1.
* Đặc trưng thưa như văn bản hoặc mã one-hot.
* Muốn chênh lệch lớn tăng chi phí tuyến tính thay vì theo bình phương.
* Regularization để khuyến khích nhiều trọng số bằng 0.
Lasso thêm $\lVert w\rVert_1$ vào loss. Miền ràng buộc L1 trong hai chiều có dạng hình thoi, các góc đặt trên trục nơi một trọng số bằng 0.
MAE lấy trung bình sai lệch tuyệt đối. So với MSE, sai lệch lớn chịu phạt nhẹ hơn vì không bị bình phương.

### Chuẩn L2 và khoảng cách Euclid

Lấy căn bậc hai của tổng bình phương các thành phần.

$$
\lVert x \rVert_2 = \sqrt{x_1^2 + x_2^2 + \cdots + x_n^2}
$$

Đây là định lý Pythagoras mở rộng ra nhiều chiều.

```
Point A = (1, 1)
Point B = (4, 5)

L2 distance = sqrt((4-1)^2 + (5-1)^2) = sqrt(9 + 16) = sqrt(25) = 5.0

The straight line, cutting diagonally through the grid.
```
L2 thường phù hợp trong những trường hợp sau.
* Đặc trưng liên tục ở số chiều thấp hoặc vừa.
* Các chiều có thang đo tương đương.
* Tọa độ vật lý hoặc giá trị cảm biến đã quy đổi phù hợp.
* So sai lệch pixel trong các ảnh đã căn chỉnh.
Ridge thêm $\lVert w\rVert_2^2$ vào loss. Vùng ràng buộc L2 trong hai chiều tròn và trơn, nên thường làm trọng số nhỏ đi mà hiếm khi về đúng 0.

MSE lấy trung bình bình phương sai số. Sai lệch lớn tác động mạnh hơn sai lệch nhỏ.
$$
\begin{aligned}
\text{MAE (L1 loss):} \quad & |y - \hat{y}| && \text{Linear penalty. Robust to outliers.} \\
\text{MSE (L2 loss):} \quad & (y - \hat{y})^2 && \text{Quadratic penalty. Sensitive to outliers.}
\end{aligned}
$$

### Họ chuẩn Lp

L1 và L2 là các trường hợp $p=1 $ và $ p=2$ của họ chuẩn Lp.

$$
\lVert x \rVert_p = (|x_1|^p + |x_2|^p + \cdots + |x_n|^p)^{1/p}
$$

Quả cầu đơn vị gồm các điểm có chuẩn không quá 1. Hình biên đổi theo $p$.
```
p=1:    Diamond shape      (corners on axes)
p=2:    Circle/sphere      (the usual round ball)
p=3:    Superellipse       (rounded square)
p=inf:  Square/hypercube   (flat sides along axes)
```

### Chuẩn L-vô cực và khoảng cách Chebyshev

Khi $p$ tăng đến vô cực, chuẩn tiến tới trị tuyệt đối của phần tử lớn nhất.

$$
\lVert x \rVert_\infty = \max(|x_1|, |x_2|, \ldots, |x_n|)
$$

Khoảng cách chỉ phụ thuộc vào chiều có mức chênh lệch lớn nhất.

$$
\begin{aligned}
\text{Point } A &= (1, 1) \\
\text{Point } B &= (4, 5) \\[6pt]
L_\infty \text{ distance} &= \max(|4-1|, |5-1|) = \max(3, 4) = 4
\end{aligned}
$$
Các trường hợp ứng dụng.
* Cần khống chế sai lệch trường hợp xấu nhất trên từng chiều.
* Quân vua trong cờ vua đi một bước theo hướng ngang, dọc hoặc chéo với cùng chi phí.
* Kiểm tra dung sai đồng thời của nhiều kích thước sản xuất.

### Độ tương tự và khoảng cách cosine

Cosine đo góc giữa hai vector khác 0, không đổi nếu nhân mỗi vector với một số dương.

$$
\text{cos\_sim}(a, b) = \frac{a \cdot b}{\lVert a \rVert_2 \, \lVert b \rVert_2}
$$

Cùng hướng cho 1, vuông góc cho 0, ngược hướng cho -1.

Giá trị thường gọi là khoảng cách cosine bằng 1 trừ cosine, trong khoảng 0 đến 2. Dạng này tự nó không nhất thiết thỏa bất đẳng thức tam giác.
$$
\begin{aligned}
& a = (1, 0) \qquad b = (1, 1) \\[6pt]
& \text{cos\_sim} = \frac{1 \cdot 1 + 0 \cdot 1}{1 \cdot \sqrt{2}} = \frac{1}{\sqrt{2}} = 0.707 \\
& \text{cos\_dist} = 1 - 0.707 = 0.293
\end{aligned}
$$
Với vector tần suất từ, hai tài liệu có cùng tỉ lệ dùng từ nhưng độ dài khác nhau có thể cùng hướng. Cosine khi ấy bằng 1.
Các ví dụ dùng cosine.
* TF-IDF, embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* từ hoặc câu.
* Khi hướng mang tín hiệu còn độ lớn dễ gây nhiễu.
* So vector sở thích trong hệ gợi ý.
* Truy xuất embedding từ cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)*.

### Tích vô hướng so với cosine

Tích vô hướng nhân các thành phần tương ứng rồi cộng.

$$
\begin{aligned}
a \cdot b &= a_1 b_1 + a_2 b_2 + \cdots + a_n b_n \\
&= \lVert a \rVert \, \lVert b \rVert \cos(\text{angle})
\end{aligned}
$$

Cosine chia tích vô hướng cho tích hai độ dài. Khi cả hai đã chuẩn hóa L2 về 1, hai điểm số bằng nhau.
$$
\text{If } \lVert a \rVert = 1 \text{ and } \lVert b \rVert = 1: \quad a \cdot b = \cos(\text{angle between } a \text{ and } b)
$$

Tích vô hướng còn phụ thuộc độ lớn. Trong truy xuất, độ lớn có thể mang tín hiệu như độ tự tin nếu mô hình được thiết kế theo cách đó.

```
a = (3, 0)    b = (1, 0)    c = (0, 1)
dot(a, b) = 3     dot(a, c) = 0
cos(a, b) = 1.0   cos(a, c) = 0.0

Both agree on direction, but dot product also reflects magnitude.
```

Cách chọn trong thực tế.
* Dùng cosine khi chỉ muốn so hướng.
* Dùng tích vô hướng nếu độ lớn mang thông tin cần giữ.
* Pinecone, Weaviate và Qdrant là các ví dụ cho phép cấu hình độ đo.
* Nếu embedding đều có chuẩn 1, hai cách xếp cùng thứ tự.

### Khoảng cách Mahalanobis

L2 đối xử các chiều như nhau. Thang đo lệch hoặc tương quan mạnh có thể khiến kết quả khó diễn giải.

Mahalanobis hiệu chỉnh theo ma trận *(chú thích: bảng số xếp theo hàng và cột)* hiệp phương sai.

$$
d_M(x, y) = \sqrt{(x - y)^T S^{-1} (x - y)}
$$

$S$ là ma trận hiệp phương sai dùng trong phép tính.
Hình dung làm trắng để bỏ tương quan và chuẩn hóa rồi đo L2. Nếu $S=I$, Mahalanobis bằng Euclid.

```
Example: height and weight are correlated.
Someone 6'2" and 180 lbs is not unusual.
Someone 5'0" and 180 lbs is unusual.
Euclidean distance might say they are equally far from the mean.
Mahalanobis distance correctly identifies the second as an outlier
because it accounts for the height-weight correlation.
```
Các trường hợp ứng dụng.
* Đánh dấu điểm xa trung bình theo cấu trúc của dữ liệu.
* Phân loại khi các đặc trưng tương quan hoặc khác thang đo.
* Có đủ mẫu để ước lượng hiệp phương sai đáng tin.
* Theo dõi đồng thời nhiều chỉ số trong kiểm soát chất lượng.

### Độ tương tự Jaccard cho tập hợp

Chia số phần tử chung cho số phần tử trong hợp của hai tập.

$$
J(A, B) = \frac{|A \cap B|}{|A \cup B|}
$$

Hai tập rời cho 0, hai tập giống hệt cho 1. Khoảng cách Jaccard bằng $1-J$.

```
A = {cat, dog, fish}
B = {cat, bird, fish, snake}

Intersection = {cat, fish}         size = 2
Union = {cat, dog, fish, bird, snake}  size = 5

Jaccard similarity = 2/5 = 0.4
Jaccard distance = 0.6
```
Các trường hợp ứng dụng.
* So tập thẻ, danh mục hoặc đặc trưng.
* So tài liệu theo sự xuất hiện của từ, bỏ tần suất.
* Phát hiện bản gần trùng bằng xấp xỉ MinHash.
* So đặc trưng nhị phân có hoặc không.
* Đánh giá phân đoạn bằng giao trên hợp (IoU).

### Khoảng cách chỉnh sửa Levenshtein

Đếm số lần chèn, xóa hoặc thay một ký tự ít nhất để biến chuỗi này thành chuỗi kia.

```
"kitten" -> "sitting"

kitten -> sitten  (substitute k -> s)
sitten -> sittin  (substitute e -> i)
sittin -> sitting (insert g)

Edit distance = 3
```
Dùng quy hoạch động. Ô $(i,j)$ giữ kết quả trên hai tiền tố dài $ i $ và $ j$.

```
        ""  s  i  t  t  i  n  g
    ""   0  1  2  3  4  5  6  7
    k    1  1  2  3  4  5  6  7
    i    2  2  1  2  3  4  5  6
    t    3  3  2  1  2  3  4  5
    t    4  4  3  2  1  2  3  4
    e    5  5  4  3  2  2  3  4
    n    6  6  5  4  3  3  2  3
```
Các trường hợp ứng dụng.
* Kiểm tra và sửa chính tả.
* So chuỗi DNA bằng chi phí chỉnh sửa có trọng số.
* Đối sánh chuỗi gần đúng.
* Loại bản gần trùng trong dữ liệu văn bản.

### Độ phân kỳ KL

Bài 09 giải thích cách KL đo độ lệch giữa hai phân phối xác suất.

$$
D_{KL}(P \,\|\, Q) = \sum_x p(x) \log\frac{p(x)}{q(x)}
$$

Thứ tự hai phân phối ảnh hưởng giá trị KL.

$$
D_{KL}(P \,\|\, Q) \ne D_{KL}(Q \,\|\, P)
$$
KL nói chung không đối xứng và không thỏa bất đẳng thức tam giác, nên được gọi là độ phân kỳ.

Khi xấp xỉ $P $ bằng $ Q $, giảm $ D_{KL}(P\Vert Q)$ thường khuyến khích $ Q $ bao phủ các vùng mà $ P$ có khối xác suất đáng kể.
Giảm $D_{KL}(Q\Vert P)$ thường khuyến khích $ Q $ tập trung vào một vùng có xác suất cao của $ P$.
Các ví dụ gặp KL.
* VAE đưa phân phối ẩn gần phân phối tiên nghiệm qua số hạng KL trong ELBO.
* Chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* dùng phân phối của mô hình giáo viên để dạy học sinh.
* RLHF *(chú thích: học tăng cường từ phản hồi con người)* giới hạn độ lệch với mô hình tham chiếu.
* Tối ưu chính sách có thể ràng buộc độ lớn cập nhật bằng KL.

### Khoảng cách Wasserstein

Đo chi phí nhỏ nhất khi di chuyển khối xác suất từ phân phối này sang phân phối khác. Chi phí phụ thuộc lượng di chuyển và quãng đường.

$$
W(P, Q) = \inf_{\gamma} \mathbb{E}[d(x, y)] \quad \text{(over all transport plans } \gamma\text{)}
$$
Ở một chiều, Wasserstein bậc một bằng tích phân trị tuyệt đối của hiệu hai CDF.

$$
W_1(P, Q) = \int |\text{CDF}_P(x) - \text{CDF}_Q(x)| \, dx
$$

Vai trò của Wasserstein.
* Là khoảng cách đối xứng có bất đẳng thức tam giác trong điều kiện phù hợp.
* Có thể cho tín hiệu hữu ích khi hai phân phối có miền hỗ trợ rời nhau, trường hợp KL có thể vô hạn.
* Đặc tính đó là động cơ dùng Wasserstein trong WGAN để cải thiện huấn luyện.
```
Distributions with no overlap:

P: [1, 0, 0, 0, 0]    Q: [0, 0, 0, 0, 1]

KL divergence: infinity (log of zero)
Wasserstein: 4 (move all mass 4 bins)

Wasserstein gives a meaningful gradient. KL does not.
```

Các trường hợp ứng dụng.
* WGAN và WGAN-GP.
* So phân phối có khả năng không chồng lấp.
* Bài toán vận chuyển tối ưu.
* So histogram màu khi truy xuất ảnh.

### Chọn độ đo theo tác vụ
| Tác vụ | Độ đo | Lý do |
|------|--------------|-----|
| Tương tự văn bản | Cosine | So hướng. |
| So pixel ảnh | L2 | Các pixel so được trực tiếp khi đã căn chỉnh và cùng thang đo. |
| Đặc trưng thưa nhiều chiều | L1 | Tổng sai lệch tuyến tính. |
| Thẻ, danh mục | Jaccard | Dựa trên phần giao và phần hợp. |
| Chuỗi gần đúng | Chỉnh sửa | Đếm các thao tác thay đổi chuỗi. |
| Phát hiện ngoại lệ | Mahalanobis | Hiệu chỉnh theo tương quan và phương sai. |
| So phân phối | KL | Đo chi phí thông tin tương đối. |
| Huấn luyện GAN | Wasserstein | So khối xác suất cần di chuyển. |
| Cơ sở dữ liệu vector | Cosine hoặc tích vô hướng | Tùy cách mô hình mã hóa độ lớn và hướng. |
| Gợi ý | Tích vô hướng | Có thể giữ tín hiệu mã hóa trong độ lớn. |
| So chuỗi DNA | Chỉnh sửa có trọng số | Chi phí thay đổi khác nhau tùy cặp nucleotide. |
| Dung sai sản xuất | L-vô cực | Xét chiều sai nhiều nhất. |

### Liên hệ với hàm mất mát

Nhiều loss là sai lệch hoặc độ phân kỳ giữa dự đoán và giá trị mục tiêu.
```
Loss function       Distance it uses       Behavior
MSE                 L2 squared             Penalizes large errors heavily
MAE                 L1                     Penalizes all errors equally
Huber loss          L1 for large errors,   Best of both: robust to outliers,
                    L2 for small errors    smooth gradient near zero
Cross-entropy       KL divergence          Measures distribution mismatch
Hinge loss          max(0, margin - d)     Only penalizes below margin
Triplet loss        L2 (typically)         Pulls positives close, pushes
                                           negatives away
Contrastive loss    L2                     Similar pairs close, dissimilar
                                           pairs beyond margin
```

### Liên hệ với regularization

Regularization thêm tiền phạt dựa trên độ lớn trọng số.

```
L1 regularization (Lasso):   loss + lambda * ||w||_1
  -> Sparse weights. Some weights become exactly zero.
  -> Automatic feature selection.
  -> Solution has corners (non-differentiable at zero).

L2 regularization (Ridge):   loss + lambda * ||w||_2^2
  -> Small weights. All weights shrink toward zero.
  -> No feature selection (nothing goes to exactly zero).
  -> Smooth solution everywhere.
Elastic Net:                  loss + lambda_1 * ||w||_1 + lambda_2 * ||w||_2^2
  -> Combines sparsity of L1 with stability of L2.
  -> Groups of correlated features are kept or dropped together.
```
Đường đồng mức loss có thể chạm miền L1 ở một góc, nơi trọng số kia bằng 0. Với miền L2 tròn, điểm tiếp xúc thường nằm ở một đoạn biên trơn.

### Tìm láng giềng gần nhất

Với truy vấn và độ đo đã chọn, tìm điểm có độ đo nhỏ nhất hoặc độ tương tự lớn nhất.

Quét chính xác $n $ vector, mỗi vector $ d $ chiều, thường tốn $ O(nd)$ phép tính cho một truy vấn.

Tìm gần đúng ANN đánh đổi một phần độ chính xác để giảm thời gian tìm.
```
Algorithm         Approach                      Used by
KD-trees          Axis-aligned space partition   scikit-learn (low-dim)
Ball trees        Nested hyperspheres            scikit-learn (medium-dim)
LSH               Random hash projections        Near-duplicate detection
HNSW              Hierarchical navigable         FAISS, Qdrant, Weaviate
                  small-world graph
IVF               Inverted file index with       FAISS (billion-scale)
                  cluster-based search
Product quant.    Compress vectors, search       FAISS (memory-constrained)
                  in compressed space
```
HNSW dùng đồ thị nhiều tầng. Bắt đầu ở tầng thưa để đi xa, rồi hạ xuống các tầng dày để tinh chỉnh.

![Quả cầu đơn vị L1, L2 và L-vô cực khác nhau theo cách đo chiều dài.](assets/norm-unit-balls.png)

*Quả cầu đơn vị L1, L2 và L-vô cực khác nhau theo cách đo chiều dài.*

## Thực hành

### Bước 1. Các hàm chuẩn và khoảng cách

Xem `code/distances.py` và `code/distances.ts` để chạy toàn bộ các hàm và ví dụ trong bài.

### Bước 2. So láng giềng trên cùng dữ liệu

Demo tạo một dataset, chọn truy vấn rồi lần lượt tìm láng giềng theo L1, L2, cosine và các độ đo khác.

### Bước 3. Tìm embedding tương tự

Demo còn so thứ hạng tài liệu khi dùng cosine và L2 trên các embedding giả lập.

## Áp dụng

Ứng dụng thường gặp là truy xuất dữ liệu tương tự bằng một chỉ mục vector.

```python
import numpy as np

def cosine_similarity_matrix(X):
    norms = np.linalg.norm(X, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1, norms)
    X_normalized = X / norms
    return X_normalized @ X_normalized.T

embeddings = np.random.randn(1000, 768)

sim_matrix = cosine_similarity_matrix(embeddings)

query_idx = 0
similarities = sim_matrix[query_idx]
top_k = np.argsort(similarities)[::-1][1:6]
print(f"Top 5 most similar to item 0: {top_k}")
print(f"Similarities: {similarities[top_k]}")
```

`model.encode(text)` mã hóa văn bản thành vector. Hệ tìm kiếm chấm điểm theo độ đo thiết lập và có thể dùng ANN để tránh quét toàn bộ.

## Bài tập

1. Tính L1, L2 và L-vô cực giữa $(1,2,3)$ và $(4,0,6)$. Chứng minh $\lVert d\rVert_\infty\le\lVert d\rVert_2\le\lVert d\rVert_1$.

2. Tạo cặp có cosine trên 0.9 và L2 trên 10, rồi cặp có cosine dưới 0.3 và L2 dưới 0.5. Giải thích hình học.
3. Viết hàm tìm láng giềng theo L1, L2, cosine và Mahalanobis. Tìm dataset cho bốn kết quả khác nhau.

4. Tính Wasserstein theo CDF giữa `[0.5,0.5,0,0]` và `[0,0,0.5,0.5]`. So với phân phối đều `[0.25,0.25,0.25,0.25]` ở vế đầu.
5. Viết MinHash cho 100 tập ngẫu nhiên. So Jaccard chính xác với xấp xỉ bằng 50, 100 và 200 hàm băm rồi vẽ sai số.

### Gợi ý

**Bài 1.** Vector hiệu là $(-3,2,-3)$. So lớn nhất với căn tổng bình phương, rồi so tổng bình phương với bình phương tổng trị tuyệt đối.
**Bài 2.** Thử hai vector gần cùng hướng nhưng khác độ dài. Trường hợp thứ hai dùng hai vector rất ngắn khác hướng.
**Bài 3.** Dùng `find_nearest_neighbor` với từng hàm. Bắt đầu bằng bộ điểm trong `demo_different_neighbors` rồi thay đổi điểm.
**Bài 4.** Tính tổng tích lũy mỗi phân phối, rồi cộng sai lệch tuyệt đối giữa hai dãy. Kiểm tra với `wasserstein_1d`.
**Bài 5.** Chữ ký cho mỗi hàm băm là giá trị băm nhỏ nhất trong tập. Tỉ lệ chữ ký trùng xấp xỉ Jaccard, sai số điển hình giảm theo cỡ $1/\sqrt k$.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Chuẩn | Kích thước vector | Không âm, bằng 0 chỉ ở vector 0, đồng nhất tuyệt đối và thỏa bất đẳng thức tam giác. |
| L1 | Manhattan | Tổng trị tuyệt đối, dùng trong Lasso. |
| L2 | Euclid | Căn tổng bình phương, độ dài đường thẳng. |
| Lp | Họ chuẩn | Căn bậc $p $ của tổng lũy thừa bậc $ p$ của trị tuyệt đối. |
| L-vô cực | Chebyshev | Trị tuyệt đối lớn nhất. |
| Cosine | Độ tương tự hướng | Tích vô hướng chia độ dài, từ -1 đến 1. |
| Khoảng cách cosine | Bù của cosine | $1-\mathrm{cosine}$, từ 0 đến 2. |
| Tích vô hướng | Tổng tích từng ô | Bằng cosine nhân tích hai độ dài. |
| Mahalanobis | Khoảng cách xét hiệp phương sai | Tương đương L2 sau khi làm trắng. |
| Jaccard | Mức trùng tập hợp | Kích thước giao trên hợp. |
| Levenshtein | Khoảng cách chỉnh sửa | Số thao tác ít nhất để đổi chuỗi. |
| KL | Độ phân kỳ | Chi phí thông tin tương đối, phụ thuộc thứ tự. |
| Wasserstein | Chi phí vận chuyển | Chi phí nhỏ nhất giữa hai phân phối. |
| ANN | Láng giềng gần đúng | Dùng HNSW, LSH hay IVF để giảm thời gian tìm. |
| HNSW | Đồ thị nhiều tầng | Tổ chức tìm gần đúng từ tầng thưa xuống tầng dày. |
| Regularization L1 | Lasso | Thêm tổng trị tuyệt đối vào loss, giúp nghiệm thưa. |
| Regularization L2 | Ridge | Thêm bình phương chuẩn L2, làm nhỏ trọng số. |
| Elastic Net | Kết hợp L1 và L2 | Cân bằng độ thưa với ổn định ở nhóm đặc trưng tương quan. |

## Đọc thêm
* [FAISS](https://github.com/facebookresearch/faiss).
* [Wasserstein GAN](https://arxiv.org/abs/1701.07875).
* [Locality-Sensitive Hashing](https://dl.acm.org/doi/10.1145/276698.276876).
* [Word2Vec](https://arxiv.org/abs/1301.3781).
* [Hướng dẫn láng giềng của scikit-learn](https://scikit-learn.org/stable/modules/neighbors.html).

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/numerical-stability) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/statistics-for-ml)
