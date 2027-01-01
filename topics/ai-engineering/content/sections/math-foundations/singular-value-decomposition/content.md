---
schema: 1
id: singular-value-decomposition
legacyId: phase-01-math-foundations/11-singular-value-decomposition
title: Phân rã giá trị kỳ dị
order: 11
numLabel: "11"
durationMin: 120
type: Thực hành
language: Python, Julia
prereq: Phase 01, bài 01–03
summary: SVD là chiếc dao đa năng của đại số tuyến tính. Ma trận nào cũng có
  SVD. Nhà khoa học dữ liệu nào cũng cần nó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/11-singular-value-decomposition/docs/en.md
---

## Mục tiêu học tập

- Cài đặt SVD bằng lặp lũy thừa và giải thích ý nghĩa hình học của $U $, $\Sigma $ và $ V^T$
- Áp dụng SVD cắt (truncated SVD) cho nén ảnh, đo tỉ lệ nén so với sai số tái dựng
- Tính giả nghịch đảo Moore-Penrose qua SVD để giải hệ bình phương tối thiểu quá xác định
- Nối SVD với PCA, hệ gợi ý (nhân tố ẩn) và Phân tích ngữ nghĩa tiềm ẩn trong NLP

## Vấn đề

Bạn có một ma trận *(chú thích: bảng số xếp theo hàng và cột)* 1000x2000. Có thể đó là điểm người dùng chấm phim. Có thể đó là bảng tần suất tài liệu–từ. Có thể đó là giá trị pixel của một ảnh. Bạn cần nén nó, khử nhiễu nó, tìm cấu trúc ẩn bên trong nó, hoặc giải một hệ bình phương tối thiểu với nó. Phân rã trị riêng chỉ hoạt động trên ma trận vuông. Thậm chí khi đó, nó còn đòi hỏi ma trận phải có một bộ đầy đủ các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* riêng độc lập tuyến tính.

SVD hoạt động trên mọi ma trận. Mọi kích thước. Mọi hạng. Không có điều kiện nào. Nó phân rã ma trận thành ba thừa số phơi bày hình học của những gì ma trận làm với không gian. Đây là phép phân tích tổng quát nhất và hữu ích nhất trong toàn bộ đại số tuyến tính.

## Khái niệm

### SVD làm gì về mặt hình học

Mọi ma trận, bất kể kích thước, thực hiện ba phép liên tiếp: xoay, co giãn, xoay. SVD làm cho phép phân rã này trở nên tường minh.

$$
\underset{\substack{m \times n \\ \text{(any)}}}{A} = \underset{\substack{m \times m \\ \text{(rotate)}}}{U} \cdot \underset{\substack{m \times n \\ \text{(scale)}}}{\Sigma} \cdot \underset{\substack{n \times n \\ \text{(rotate)}}}{V^T}
$$

Cho một ma trận $A$ bất kỳ, SVD phân tích nó thành:
- $V^T $ xoay các vector trong không gian đầu vào ($ n$ chiều)
- $\Sigma$ co giãn dọc theo mỗi trục (kéo giãn hoặc nén)
- $U $ xoay kết quả vào không gian đầu ra ($ m$ chiều)

```mermaid
graph LR
    A["Không gian đầu vào (n chiều)\nĐám mây dữ liệu\n(hướng tùy ý)"] -->|"V^T\n(xoay)"| B["Không gian đã co giãn\nCăn theo các trục\nrồi co giãn bởi Sigma"]
    B -->|"U\n(xoay)"| C["Không gian đầu ra (m chiều)\nXoay theo hướng\nđầu ra"]
```

Hãy nghĩ theo cách này. Bạn đưa cho SVD một ma trận. Nó nói với bạn: "Ma trận này lấy một mặt cầu các đầu vào, trước hết xoay nó bằng $V^T $, rồi kéo giãn nó thành một ellipsoid bằng $\Sigma $, rồi xoay ellipsoid bằng $ U$." Các giá trị kỳ dị là độ dài các trục của ellipsoid.

### Phân rã đầy đủ

Với ma trận $A $ kích thước $ m \times n$:

$$
\begin{aligned}
& A = U \cdot \Sigma \cdot V^T \\[6pt]
& \text{where:} \\
& \quad U \text{ is } m \times m, \text{ orthogonal } (U^T U = I) \\
& \quad \Sigma \text{ is } m \times n, \text{ diagonal (singular values on the diagonal)} \\
& \quad V \text{ is } n \times n, \text{ orthogonal } (V^T V = I) \\[6pt]
& \text{The singular values } \sigma_1 \ge \sigma_2 \ge \cdots \ge \sigma_r > 0 \\
& \text{where } r = \mathop{\mathrm{rank}}(A)
\end{aligned}
$$

Các cột của $U $ được gọi là vector kỳ dị trái. Các cột của $ V $ được gọi là vector kỳ dị phải. Các phần tử trên đường chéo của $\Sigma$ được gọi là giá trị kỳ dị. Chúng luôn không âm và theo quy ước được sắp xếp theo thứ tự giảm dần.

### Vector kỳ dị trái, giá trị kỳ dị, vector kỳ dị phải

Mỗi thành phần của SVD có một ý nghĩa hình học riêng biệt.

**Vector kỳ dị phải (các cột của $V $):** Chúng tạo thành một cơ sở trực chuẩn cho không gian đầu vào ($\mathbb{R}^n$). Đó là các hướng trong không gian đầu vào mà ma trận ánh xạ tới các hướng trực giao trong không gian đầu ra. Hãy coi chúng là hệ tọa độ tự nhiên của miền.

**Giá trị kỳ dị (đường chéo của $\Sigma $):** Đây là các hệ số co giãn. Giá trị kỳ dị thứ $ i $ cho bạn biết ma trận kéo giãn các vector dọc theo vector kỳ dị phải thứ $ i$ bao nhiêu. Giá trị kỳ dị bằng 0 nghĩa là ma trận nghiền nát hướng đó hoàn toàn.

**Vector kỳ dị trái (các cột của $U $):** Chúng tạo thành một cơ sở trực chuẩn cho không gian đầu ra ($\mathbb{R}^m $). Vector kỳ dị trái thứ $ i $ là hướng trong không gian đầu ra nơi vector kỳ dị phải thứ $ i$ đáp xuống (sau khi co giãn).

Mối quan hệ giữa chúng:

```
A * v_i = sigma_i * u_i

The matrix A takes the i-th right singular vector v_i,
scales it by sigma_i, and maps it to the i-th left singular vector u_i.
```

Điều này cho bạn một bức tranh theo từng tọa độ về những gì một ma trận bất kỳ làm.

### Dạng tổng các tích ngoài

SVD có thể được viết thành tổng các ma trận hạng 1:

```
A = sigma_1 * u_1 * v_1^T + sigma_2 * u_2 * v_2^T + ... + sigma_r * u_r * v_r^T

Each term sigma_i * u_i * v_i^T is a rank-1 matrix (an outer product).
The full matrix is the sum of r such matrices, where r is the rank.
```

Dạng này là nền tảng của xấp xỉ hạng thấp. Mỗi số hạng thêm một lớp cấu trúc. Số hạng đầu tiên nắm bắt mẫu quan trọng nhất. Số hạng thứ hai nắm bắt mẫu quan trọng thứ hai. Và cứ thế. Cắt ngắn tổng này cho bạn xấp xỉ tốt nhất có thể ở hạng bất kỳ.

$$
\begin{aligned}
\text{Rank-1 approx:} \quad & A_1 = \sigma_1 u_1 v_1^T \\
& \text{(captures the dominant pattern)} \\[6pt]
\text{Rank-2 approx:} \quad & A_2 = \sigma_1 u_1 v_1^T + \sigma_2 u_2 v_2^T \\
& \text{(captures the two most important patterns)} \\[6pt]
\text{Rank-}k\text{ approx:} \quad & A_k = \text{sum of top } k \text{ terms} \\
& \text{(optimal by the Eckart-Young theorem)}
\end{aligned}
$$

### Quan hệ với phân rã trị riêng

SVD và phân rã trị riêng liên hệ sâu sắc. Các giá trị kỳ dị và vector kỳ dị của $A $ đến trực tiếp từ các trị riêng và vector riêng của $ A^T A $ và $ A A^T$.

```
A^T A = V * Sigma^T * U^T * U * Sigma * V^T
      = V * Sigma^T * Sigma * V^T
      = V * D * V^T

where D = Sigma^T * Sigma is a diagonal matrix with sigma_i^2 on the diagonal.

So:
- The right singular vectors (V) are eigenvectors of A^T A
- The singular values squared (sigma_i^2) are eigenvalues of A^T A

Similarly:
A A^T = U * Sigma * V^T * V * Sigma^T * U^T
      = U * Sigma * Sigma^T * U^T

So:
- The left singular vectors (U) are eigenvectors of A A^T
- The eigenvalues of A A^T are also sigma_i^2
```

Kết nối này cho bạn biết ba điều:
1. Giá trị kỳ dị luôn là số thực và không âm (chúng là căn bậc hai của các trị riêng của một ma trận nửa xác định dương).
2. Bạn có thể tính SVD qua phân rã trị riêng của $A^T A$, nhưng cách này bình phương số điều kiện và mất độ chính xác số. Các thuật toán SVD chuyên dụng tránh điều này.
3. Khi $A$ vuông và đối xứng nửa xác định dương, SVD và phân rã trị riêng là cùng một thứ.

### SVD cắt: xấp xỉ hạng thấp

Định lý Eckart-Young-Mirsky phát biểu rằng xấp xỉ hạng $k $ tốt nhất cho $ A $ (theo cả chuẩn Frobenius và chuẩn phổ) thu được bằng cách chỉ giữ $ k$ giá trị kỳ dị lớn nhất và các vector tương ứng của chúng:

$$
\begin{aligned}
& A_k = U_k \cdot \Sigma_k \cdot V_k^T \\[6pt]
& \text{where:} \\
& \quad U_k \text{ is } m \times k \quad \text{(first } k \text{ columns of } U\text{)} \\
& \quad \Sigma_k \text{ is } k \times k \quad \text{(top-left } k \times k \text{ block of } \Sigma\text{)} \\
& \quad V_k \text{ is } n \times k \quad \text{(first } k \text{ columns of } V\text{)} \\[6pt]
& \text{Approximation error} = \sigma_{k+1} \quad \text{(in spectral norm)} \\
& \text{Approximation error} = \sqrt{\sigma_{k+1}^2 + \cdots + \sigma_r^2} \quad \text{(in Frobenius norm)}
\end{aligned}
$$

Đây không chỉ là "một xấp xỉ tốt". Nó là xấp xỉ tốt nhất có thể chứng minh được ở hạng $k $. Không ma trận hạng $ k $ nào khác gần $ A$ hơn.

| Thành phần | Độ lớn tương đối | Được giữ trong xấp xỉ hạng 3? |
|-----------|-------------------|------------------------|
| $\sigma_1$ | Lớn nhất | Có |
| $\sigma_2$ | Lớn | Có |
| $\sigma_3$ | Khá lớn | Có |
| $\sigma_4$ | Vừa | Không (sai số) |
| $\sigma_5$ | Khá nhỏ | Không (sai số) |
| $\sigma_6$ | Nhỏ | Không (sai số) |
| $\sigma_7$ | Rất nhỏ | Không (sai số) |
| $\sigma_8$ | Cực nhỏ | Không (sai số) |

Giữ 3 giá trị đầu: $A_3 $ nắm bắt ba giá trị kỳ dị lớn nhất. Sai số = các giá trị còn lại ($\sigma_4 $ tới $\sigma_8$).

Nếu các giá trị kỳ dị tắt nhanh, một $k$ nhỏ nắm bắt phần lớn ma trận. Nếu chúng tắt chậm, ma trận không có cấu trúc hạng thấp.

### Nén ảnh bằng SVD

Ảnh xám là một ma trận cường độ pixel. Một ảnh 800x600 có 480.000 giá trị. SVD cho phép bạn xấp xỉ nó với ít giá trị hơn nhiều.

```
Original image: 800 x 600 = 480,000 values

SVD with rank k:
  U_k:      800 x k values
  Sigma_k:  k values
  V_k:      600 x k values
  Total:    k * (800 + 600 + 1) = k * 1401 values

  k=10:   14,010 values   (2.9% of original)
  k=50:   70,050 values  (14.6% of original)
  k=100: 140,100 values  (29.2% of original)

  The compression ratio improves as k gets smaller,
  but visual quality degrades.
```

Ý chính: ảnh tự nhiên có các giá trị kỳ dị tắt nhanh. Vài giá trị kỳ dị đầu nắm bắt cấu trúc thô (hình dạng, gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*). Các giá trị sau nắm bắt chi tiết mịn và nhiễu. Cắt ở hạng 50 thường tạo ra ảnh trông gần như giống hệt bản gốc trong khi dùng ít hơn 85% dung lượng lưu trữ.

### SVD cho hệ gợi ý

Giải thưởng Netflix làm điều này trở nên nổi tiếng. Bạn có một ma trận điểm người dùng–phim trong đó phần lớn các ô bị thiếu.

```
             Movie1  Movie2  Movie3  Movie4  Movie5
  User1      [  5      ?       3       ?       1  ]
  User2      [  ?      4       ?       2       ?  ]
  User3      [  3      ?       5       ?       ?  ]
  User4      [  ?      ?       ?       4       3  ]

  ? = unknown rating
```

Ý tưởng: ma trận điểm này có hạng thấp. Người dùng không có sở thích hoàn toàn độc lập. Có một vài nhân tố ẩn (hành động so với kịch, cũ so với mới, trí tuệ so với cảm giác) giải thích phần lớn sở thích.

SVD trên ma trận điểm (đã điền đầy) phân rã nó thành:
- $U$: hồ sơ người dùng trong không gian nhân tố ẩn
- $\Sigma$: tầm quan trọng của mỗi nhân tố ẩn
- $V^T$: hồ sơ phim trong không gian nhân tố ẩn

Điểm dự đoán của người dùng cho một phim là tích vô hướng giữa hồ sơ người dùng với hồ sơ phim (có trọng số theo giá trị kỳ dị). Xấp xỉ hạng thấp điền vào các ô còn thiếu.

Trong thực tế, bạn dùng các biến thể như SVD tăng dần của Simon Funk hoặc ALS (bình phương tối thiểu xen kẽ) xử lý dữ liệu thiếu trực tiếp. Nhưng ý tưởng cốt lõi vẫn vậy: phân rã nhân tố ẩn qua SVD.

### SVD trong NLP: Phân tích ngữ nghĩa tiềm ẩn

Phân tích ngữ nghĩa tiềm ẩn (LSA), còn gọi là Chỉ mục ngữ nghĩa tiềm ẩn (LSI), áp dụng SVD cho một ma trận từ–tài liệu.

```
             Doc1   Doc2   Doc3   Doc4
  "cat"      [  3      0      1      0  ]
  "dog"      [  2      0      0      1  ]
  "fish"     [  0      4      1      0  ]
  "pet"      [  1      1      1      1  ]
  "ocean"    [  0      3      0      0  ]

After SVD with rank k=2:

  Each document becomes a point in 2D "concept space."
  Each term becomes a point in the same 2D space.
  Documents about similar topics cluster together.
  Terms with similar meanings cluster together.

  "cat" and "dog" end up near each other (land pets).
  "fish" and "ocean" end up near each other (water concepts).
  Doc1 and Doc3 cluster if they share similar topics.
```

LSA là một trong những phương pháp thành công đầu tiên để nắm bắt sự tương đồng ngữ nghĩa từ văn bản thô. Nó hoạt động vì các từ đồng nghĩa có xu hướng xuất hiện trong các tài liệu tương tự, nên SVD nhóm chúng vào cùng các chiều ẩn. Các embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* từ hiện đại (Word2Vec, GloVe) có thể được xem là hậu duệ của ý tưởng này.

### SVD để giảm nhiễu

Dữ liệu nhiễu có tín hiệu tập trung ở các giá trị kỳ dị lớn nhất và nhiễu trải rộng trên mọi giá trị kỳ dị. Việc cắt bớt loại đi sàn nhiễu.

**Giá trị kỳ dị của tín hiệu sạch:**

| Thành phần | Độ lớn | Loại |
|-----------|-----------|------|
| $\sigma_1$ | Rất lớn | Tín hiệu |
| $\sigma_2$ | Lớn | Tín hiệu |
| $\sigma_3$ | Vừa | Tín hiệu |
| $\sigma_4$ | Gần 0 | Không đáng kể |
| $\sigma_5$ | Gần 0 | Không đáng kể |

**Giá trị kỳ dị của tín hiệu nhiễu (nhiễu cộng vào tất cả):**

| Thành phần | Độ lớn | Loại |
|-----------|-----------|------|
| $\sigma_1$ | Rất lớn | Tín hiệu |
| $\sigma_2$ | Lớn | Tín hiệu |
| $\sigma_3$ | Vừa | Tín hiệu |
| $\sigma_4$ | Nhỏ | Nhiễu |
| $\sigma_5$ | Nhỏ | Nhiễu |
| $\sigma_6$ | Nhỏ | Nhiễu |
| $\sigma_7$ | Nhỏ | Nhiễu |

```mermaid
graph TD
    A["Tất cả giá trị kỳ dị"] --> B{"Có khoảng trống rõ?"}
    B -->|"Trên khoảng trống"| C["Tín hiệu: giữ lại (k lớn nhất)"]
    B -->|"Dưới khoảng trống"| D["Nhiễu: loại bỏ"]
    C --> E["Tái dựng bằng A_k để có bản đã khử nhiễu"]
```

Điều này được dùng trong xử lý tín hiệu, đo lường khoa học và làm sạch dữ liệu. Bất cứ khi nào bạn có một ma trận bị hỏng bởi nhiễu cộng thêm, SVD cắt là một cách có nguyên tắc để tách tín hiệu khỏi nhiễu.

### Giả nghịch đảo qua SVD

Giả nghịch đảo Moore-Penrose $A^+$ tổng quát hóa phép nghịch đảo ma trận cho các ma trận không vuông và suy biến. SVD làm cho việc tính nó trở nên tầm thường.

```
If A = U * Sigma * V^T, then:

A+ = V * Sigma+ * U^T

where Sigma+ is formed by:
  1. Transpose Sigma (swap rows and columns)
  2. Replace each non-zero diagonal entry sigma_i with 1/sigma_i
  3. Leave zeros as zeros

For A (m x n):      A+ is (n x m)
For Sigma (m x n):  Sigma+ is (n x m)
```

Giả nghịch đảo giải các bài toán bình phương tối thiểu. Nếu $Ax = b $ không có nghiệm chính xác (hệ quá xác định), thì $ x = A^+ b $ là nghiệm bình phương tối thiểu (giảm thiểu $\lVert Ax - b \rVert$).

```
Overdetermined system (more equations than unknowns):

  [1  1]         [3]
  [2  1] x   =   [5]       No exact solution exists.
  [3  1]         [6]

  x_ls = A+ b = V * Sigma+ * U^T * b

  This gives the x that minimizes the sum of squared residuals.
  Same result as the normal equations (A^T A)^(-1) A^T b,
  but numerically more stable.
```

### Lợi thế về ổn định số

Tính phân rã trị riêng của $A^T A $ bình phương các giá trị kỳ dị (trị riêng của $ A^T A $ là $\sigma_i^2$). Điều này bình phương số điều kiện, khuếch đại sai số số.

```
Example:
  A has singular values [1000, 1, 0.001]
  Condition number of A: 1000 / 0.001 = 10^6

  A^T A has eigenvalues [10^6, 1, 10^{-6}]
  Condition number of A^T A: 10^6 / 10^{-6} = 10^{12}

  Computing SVD directly: works with condition number 10^6
  Computing via A^T A:     works with condition number 10^{12}
                           (6 extra digits of precision lost)
```

Các thuật toán SVD hiện đại (hai đường chéo hóa Golub-Kahan) làm việc trực tiếp trên $A $, không bao giờ tạo ra $ A^T A$. Đó là lý do bạn nên luôn ưu tiên `np.linalg.svd(A)` thay vì `np.linalg.eig(A.T @ A)`.

### Liên hệ với PCA

PCA CHÍNH LÀ SVD trên dữ liệu đã tâm hóa. Đây không phải phép loại suy. Nó đúng nghĩa là cùng một phép tính.

```
Given data matrix X (n_samples x n_features), centered (mean subtracted):

Covariance matrix: C = (1/(n-1)) * X^T X

PCA finds eigenvectors of C. But:

  X = U * Sigma * V^T    (SVD of X)

  X^T X = V * Sigma^2 * V^T

  C = (1/(n-1)) * V * Sigma^2 * V^T

So the principal components are exactly the right singular vectors V.
The explained variance for each component is sigma_i^2 / (n-1).

In sklearn, PCA is implemented using SVD, not eigendecomposition.
It is faster and more numerically stable.
```

Điều này nghĩa là mọi thứ bạn học về giảm chiều trong Bài 10 đều là SVD bên dưới. PCA là ứng dụng phổ biến nhất của SVD trong học máy.

![Giữ nhiều giá trị kỳ dị hơn giúp tái dựng gần dữ liệu gốc hơn.](assets/svd-rank-reconstruction.png)

*Giữ nhiều giá trị kỳ dị hơn giúp tái dựng gần dữ liệu gốc hơn.*

## Thực hành

### Bước 1: SVD từ đầu bằng lặp lũy thừa

Ý tưởng: để tìm giá trị kỳ dị lớn nhất và các vector của nó, dùng lặp lũy thừa trên $A^T A $ (hoặc $ A A^T$). Sau đó giảm hạng ma trận (deflate) và lặp lại cho giá trị kỳ dị tiếp theo.

```python
import numpy as np

def power_iteration(M, num_iters=100):
    n = M.shape[1]
    v = np.random.randn(n)
    v = v / np.linalg.norm(v)

    for _ in range(num_iters):
        Mv = M @ v
        v = Mv / np.linalg.norm(Mv)

    eigenvalue = v @ M @ v
    return eigenvalue, v

def svd_from_scratch(A, k=None):
    m, n = A.shape
    if k is None:
        k = min(m, n)

    sigmas = []
    us = []
    vs = []

    A_residual = A.copy().astype(float)

    for _ in range(k):
        AtA = A_residual.T @ A_residual
        eigenvalue, v = power_iteration(AtA, num_iters=200)

        if eigenvalue < 1e-10:
            break

        sigma = np.sqrt(eigenvalue)
        u = A_residual @ v / sigma

        sigmas.append(sigma)
        us.append(u)
        vs.append(v)

        A_residual = A_residual - sigma * np.outer(u, v)

    U = np.column_stack(us) if us else np.empty((m, 0))
    S = np.array(sigmas)
    V = np.column_stack(vs) if vs else np.empty((n, 0))

    return U, S, V
```

### Bước 2: Kiểm thử và so sánh với NumPy

```python
np.random.seed(42)
A = np.random.randn(5, 4)

U_ours, S_ours, V_ours = svd_from_scratch(A)
U_np, S_np, Vt_np = np.linalg.svd(A, full_matrices=False)

print("Our singular values:", np.round(S_ours, 4))
print("NumPy singular values:", np.round(S_np, 4))

A_reconstructed = U_ours @ np.diag(S_ours) @ V_ours.T
print(f"Reconstruction error: {np.linalg.norm(A - A_reconstructed):.8f}")
```

### Bước 3: Demo nén ảnh

```python
def compress_image_svd(image_matrix, k):
    U, S, Vt = np.linalg.svd(image_matrix, full_matrices=False)
    compressed = U[:, :k] @ np.diag(S[:k]) @ Vt[:k, :]
    return compressed

image = np.random.seed(42)
rows, cols = 200, 300
image = np.random.randn(rows, cols)

for k in [1, 5, 10, 20, 50]:
    compressed = compress_image_svd(image, k)
    error = np.linalg.norm(image - compressed) / np.linalg.norm(image)
    original_size = rows * cols
    compressed_size = k * (rows + cols + 1)
    ratio = compressed_size / original_size
    print(f"k={k:>3d}  error={error:.4f}  storage={ratio:.1%}")
```

### Bước 4: Giảm nhiễu

```python
np.random.seed(42)
clean = np.outer(np.sin(np.linspace(0, 4*np.pi, 100)),
                 np.cos(np.linspace(0, 2*np.pi, 80)))
noise = 0.3 * np.random.randn(100, 80)
noisy = clean + noise

U, S, Vt = np.linalg.svd(noisy, full_matrices=False)
denoised = U[:, :5] @ np.diag(S[:5]) @ Vt[:5, :]

print(f"Noisy error:    {np.linalg.norm(noisy - clean):.4f}")
print(f"Denoised error: {np.linalg.norm(denoised - clean):.4f}")
print(f"Improvement:    {(1 - np.linalg.norm(denoised - clean) / np.linalg.norm(noisy - clean)):.1%}")
```

### Bước 5: Giả nghịch đảo

```python
A = np.array([[1, 1], [2, 1], [3, 1]], dtype=float)
b = np.array([3, 5, 6], dtype=float)

U, S, Vt = np.linalg.svd(A, full_matrices=False)
S_inv = np.diag(1.0 / S)
A_pinv = Vt.T @ S_inv @ U.T

x_svd = A_pinv @ b
x_lstsq = np.linalg.lstsq(A, b, rcond=None)[0]
x_pinv = np.linalg.pinv(A) @ b

print(f"SVD pseudoinverse solution:  {x_svd}")
print(f"np.linalg.lstsq solution:   {x_lstsq}")
print(f"np.linalg.pinv solution:    {x_pinv}")
```

## Áp dụng

Các bản demo đầy đủ đang hoạt động nằm trong `code/svd.py`. Chạy nó để xem SVD được áp dụng cho nén ảnh, hệ gợi ý, phân tích ngữ nghĩa tiềm ẩn và giảm nhiễu.

```bash
python svd.py
```

Phiên bản Julia trong `code/svd.jl` minh họa cùng các khái niệm bằng hàm `svd()` gốc của Julia và gói `LinearAlgebra`.

```bash
julia svd.jl
```

## Đầu ra của bài

Bài học này tạo ra:
- `outputs/skill-svd.md` - một kỹ năng để biết khi nào và làm thế nào áp dụng SVD trong các dự án thực

## Bài tập

1. Cài đặt SVD đầy đủ từ đầu mà không dùng lặp lũy thừa. Thay vào đó, tính phân rã trị riêng của $A^T A $ để thu $ V $ và các giá trị kỳ dị, rồi tính $ U = A V \Sigma^{-1}$. So sánh độ chính xác số với bản lặp lũy thừa của bạn và với NumPy.

2. Nạp một ảnh xám thật (hoặc chuyển một ảnh sang ảnh xám). Nén nó ở các hạng 1, 5, 10, 25, 50, 100. Với mỗi hạng, tính tỉ lệ nén và sai số tương đối. Tìm hạng mà ảnh trở nên chấp nhận được về mặt thị giác.

3. Dựng một hệ gợi ý nhỏ. Tạo ma trận điểm người dùng–phim 10x8 với một số ô đã biết. Điền các ô thiếu bằng trung bình hàng. Tính SVD và tái dựng xấp xỉ hạng 3. Dùng ma trận tái dựng để dự đoán các điểm còn thiếu. Kiểm chứng rằng các dự đoán là hợp lý.

4. Tạo ma trận tài liệu–từ 100x50 với 3 chủ đề tổng hợp. Mỗi chủ đề có 5 từ liên quan. Thêm nhiễu. Áp dụng SVD và kiểm chứng rằng 3 giá trị kỳ dị đầu lớn hơn nhiều so với phần còn lại. Chiếu tài liệu vào không gian ẩn 3 chiều và kiểm tra các tài liệu cùng chủ đề tụm lại với nhau.

5. Tạo một ma trận hạng thấp sạch (hạng 3, kích thước 50x40) và thêm nhiễu Gaussian ở các mức khác nhau ($\sigma $ = 0.1, 0.5, 1.0, 2.0). Với mỗi mức nhiễu, tìm hạng cắt tối ưu bằng cách quét $ k $ từ 1 đến 40 và đo sai số tái dựng so với ma trận sạch. Vẽ cách hạng $ k$ tối ưu thay đổi theo mức nhiễu.

### Gợi ý

**Bài tập 1.** Tính $A^T A$, lấy trị riêng và vector riêng của nó bằng `np.linalg.eigh`, rồi sắp xếp theo thứ tự giảm dần. Các giá trị kỳ dị là căn bậc hai của trị riêng; kiểm tra rằng $U \Sigma V^T $ dựng lại $ A$ và so sánh sai số với `svd_from_scratch` và `np.linalg.svd`.

**Bài tập 2.** Gọi `truncated_svd` cho từng hạng, dựng lại ảnh bằng `reconstruct`, và dùng `compression_ratio(m, n, k)` cho kích thước. Sai số tương đối phải giảm khi hạng tăng, và hạng đầu tiên mà bạn không thấy các khối rõ nữa là đáp án.

**Bài tập 3.** Đánh dấu các ô thiếu, điền chúng bằng trung bình hàng, rồi dựng lại xấp xỉ hạng 3 bằng `truncated_svd` và `reconstruct`. Sau đó đo kết quả: đếm các dự đoán nằm ngoài thang điểm, và in thay đổi lớn nhất ở một ô đã biết. Xấp xỉ hạng 3 không đảm bảo cả hai tính chất, nên hãy chặn dự đoán vào trong thang nếu bạn cần điểm hợp lệ.

**Bài tập 4.** Cho mỗi chủ đề một khối 5 từ với tần suất cao cho các tài liệu của nó, rồi thêm nhiễu nhỏ. In các giá trị kỳ dị: 3 giá trị đầu phải lớn hơn nhiều so với giá trị thứ 4. Sau đó tô màu các tọa độ 3D theo chủ đề và kiểm tra rằng mỗi chủ đề tạo thành một nhóm.

**Bài tập 5.** Tạo ma trận sạch bằng tích của một ma trận ngẫu nhiên 50x3 và một ma trận ngẫu nhiên 3x40, rồi thêm nhiễu cho từng $\sigma $. Với mỗi $ k $, so bản tái dựng hạng $ k $ với ma trận sạch; hãy kỳ vọng $ k$ tốt nhất gần 3 khi nhiễu thấp và nhỏ hơn khi nhiễu cao.

## Thuật ngữ

| Thuật ngữ | Người ta nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| SVD | "Phân rã mọi ma trận" | Phân rã $A $ thành $ U \Sigma V^T $ với $ U $ và $ V $ trực giao và $\Sigma$ chéo với các phần tử không âm. Hoạt động với mọi ma trận ở mọi kích thước. |
| Giá trị kỳ dị | "Thành phần này quan trọng thế nào" | Phần tử chéo thứ $i $ của $\Sigma $. Đo mức ma trận kéo giãn dọc theo hướng chính thứ $ i$. Luôn không âm, sắp xếp giảm dần. |
| Vector kỳ dị trái | "Hướng đầu ra" | Một cột của $U $. Hướng trong không gian đầu ra mà vector kỳ dị phải thứ $ i $ ánh xạ tới (sau khi co giãn bởi $\sigma_i$). |
| Vector kỳ dị phải | "Hướng đầu vào" | Một cột của $V $. Hướng trong không gian đầu vào mà ma trận ánh xạ tới vector kỳ dị trái thứ $ i $ (sau khi co giãn bởi $\sigma_i$). |
| SVD cắt | "Xấp xỉ hạng thấp" | Chỉ giữ $k $ giá trị kỳ dị lớn nhất và các vector của chúng. Tạo ra xấp xỉ hạng $ k$ tốt nhất có thể chứng minh được cho ma trận gốc (định lý Eckart-Young). |
| Hạng | "Số chiều thực sự" | Số giá trị kỳ dị khác 0. Cho bạn biết ma trận thực sự dùng bao nhiêu hướng độc lập. |
| Giả nghịch đảo | "Nghịch đảo tổng quát" | $V \Sigma^+ U^T$. Nghịch đảo các giá trị kỳ dị khác 0, để số 0 vẫn là 0. Giải các bài toán bình phương tối thiểu cho ma trận không vuông hoặc suy biến. |
| Số điều kiện | "Nhạy với sai số đến mức nào" | $\sigma_{\max} / \sigma_{\min}$. Số điều kiện lớn nghĩa là thay đổi nhỏ ở đầu vào gây thay đổi lớn ở đầu ra. SVD bộc lộ điều này trực tiếp. |
| Nhân tố ẩn | "Biến ẩn" | Một chiều trong không gian hạng thấp được SVD khám phá. Trong hệ gợi ý, nhân tố ẩn có thể ứng với sở thích thể loại. Trong NLP, nó có thể ứng với một chủ đề. |
| Chuẩn Frobenius | "Tổng kích thước ma trận" | Căn bậc hai của tổng bình phương các phần tử. Bằng căn bậc hai của tổng bình phương các giá trị kỳ dị. Dùng để đo sai số xấp xỉ. |
| Định lý Eckart-Young | "SVD cho nén tốt nhất" | Với mọi hạng đích $k $, SVD cắt giảm thiểu sai số xấp xỉ trên tất cả các ma trận hạng $ k$ có thể. |
| Lặp lũy thừa | "Tìm vector riêng lớn nhất" | Lặp lại việc nhân một vector ngẫu nhiên với ma trận rồi chuẩn hóa. Hội tụ tới vector riêng có trị riêng lớn nhất. Là viên gạch xây dựng của nhiều thuật toán SVD. |

## Đọc thêm

- [Gilbert Strang: Linear Algebra and Its Applications, Chapter 7](https://math.mit.edu/~gs/linearalgebra/) - trình bày kỹ lưỡng về SVD cùng các ứng dụng
- [3Blue1Brown: But what is the SVD?](https://www.youtube.com/watch?v=vSczTbgc8Rc) - trực giác hình học cho SVD
- [We Recommend a Singular Value Decomposition](https://www.ams.org/publicoutreach/feature-column/fcarc-svd) - tổng quan dễ tiếp cận từ Hội Toán học Hoa Kỳ
- [Netflix Prize and Matrix Factorization](https://sifter.org/~simon/journal/20061211.html) - bài blog gốc của Simon Funk về SVD cho hệ gợi ý
- [Latent Semantic Analysis](https://en.wikipedia.org/wiki/Latent_semantic_analysis) - ứng dụng NLP ban đầu của SVD
- [Numerical Linear Algebra by Trefethen and Bau](https://people.maths.ox.ac.uk/trefethen/text.html) - tiêu chuẩn vàng để hiểu các thuật toán SVD và các tính chất số của chúng

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/dimensionality-reduction) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/tensor-operations)
