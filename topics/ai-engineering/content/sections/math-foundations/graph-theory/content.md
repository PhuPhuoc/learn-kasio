---
schema: 1
id: graph-theory
legacyId: phase-01-math-foundations/21-graph-theory
title: Lý thuyết đồ thị cho học máy
order: 21
numLabel: "21"
durationMin: 90
type: Thực hành
language: Python, TypeScript
prereq: Phase 01, bài 01–03
summary: Đồ thị biểu diễn các quan hệ giữa đối tượng. Dữ liệu có cấu trúc liên
  kết cần những phép toán riêng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/21-graph-theory/docs/en.md
---

## Mục tiêu học tập

* Tự viết lớp đồ thị bằng danh sách và ma trận *(chú thích: bảng số xếp theo hàng và cột)* kề, thực hiện BFS và DFS.
* Tính Laplacian, dùng trị riêng để tìm thành phần liên thông và cụm.
* Viết một vòng truyền thông điệp bằng nhân ma trận kề đã chuẩn hóa.
* Dùng vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* Fiedler để phân cụm phổ.

## Vấn đề

Mạng xã hội, phân tử, cơ sở tri thức, mạng trích dẫn và bản đồ đường đều là đồ thị. Bảng đặc trưng phẳng không tự chứa cấu trúc các cạnh.

Để dự đoán sản phẩm một người mua, lịch sử bạn bè có thể thêm thông tin ngoài dữ liệu của riêng người đó.
Trong phân tử, cả nguyên tử và cách chúng nối với nhau ảnh hưởng khả năng liên kết với protein.

Mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* đồ thị GNN dùng quan hệ cho phát hiện gian lận, gợi ý, khám phá thuốc và suy luận tri thức.
Bốn thành phần chính.
1. Biểu diễn đồ thị bằng ma trận.
2. Thuật toán duyệt các nút và cạnh.
3. Ma trận Laplacian để phân tích phổ.
4. Truyền thông điệp để mỗi nút dùng dữ liệu láng giềng.

## Khái niệm

### Nút và cạnh

Đồ thị $G=(V,E)$ gồm tập nút $ V $ và tập cạnh $ E$. Mỗi cạnh nối hai nút.

Đồ thị vô hướng coi liên kết chạy theo cả hai chiều. Cạnh có hướng $u\to v$ chưa hàm ý có chiều ngược.
Cạnh có trọng số còn ghi một số như chi phí, khoảng cách hoặc độ mạnh.

| Loại đồ thị | Ví dụ |
|-----------|---------|
| Vô hướng, không trọng số | Quan hệ bạn bè |
| Có hướng, không trọng số | Quan hệ theo dõi tài khoản |
| Vô hướng, có trọng số | Đường đi với khoảng cách |
| Có hướng, có trọng số | Liên kết trang có trọng số chuyển tiếp |

### Ma trận kề

Với $n $ nút, dùng ma trận $ A $ có $ n $ hàng và $ n$ cột.

$$
A[i][j] = \begin{cases} 1 & \text{if there is an edge from node } i \text{ to node } j \\ 0 & \text{otherwise} \end{cases}
$$

Đồ thị vô hướng cho $A_{ij}=A_{ji}$. Khi cạnh có trọng số, lưu trọng số ở ô tương ứng.

Ví dụ một tam giác.

```
Nodes: 0, 1, 2
Edges: (0,1), (1,2), (0,2)

A = [[0, 1, 1],
     [1, 0, 1],
     [1, 1, 0]]
```
Ma trận kề cho phép diễn tả phép lan truyền trên đồ thị bằng đại số ma trận.

### Bậc của nút

Bậc đếm cạnh nối với nút. Đồ thị có hướng có bậc vào và bậc ra.

Ma trận bậc $D$ là ma trận đường chéo.

$$
\begin{aligned}
D[i][i] &= \text{degree of node } i \\
D[i][j] &= 0 \quad \text{với } i \ne j
\end{aligned}
$$

Trong tam giác, mỗi nút có hai láng giềng nên $D=\mathrm{diag}(2,2,2)$.
Nút bậc cao là nút kết nối mạnh. Phân bố bậc giúp mô tả cấu trúc mạng. Mạng xã hội có thể có đuôi nặng, còn mô hình đồ thị ngẫu nhiên thưa có thể gần Poisson.

### BFS và DFS

Hai thuật toán duyệt khác nhau ở thứ tự mở rộng.

BFS duyệt láng giềng gần trước rồi tới các lớp xa hơn, dùng hàng đợi FIFO.

```
BFS from node 0:
  Visit 0
  Queue: [1, 2]        (neighbors of 0)
  Visit 1
  Queue: [2, 3]        (add neighbors of 1)
  Visit 2
  Queue: [3]           (neighbors of 2 already visited)
  Visit 3
  Queue: []            (done)
```
Với cạnh không trọng số, lớp BFS cho số cạnh ít nhất từ điểm xuất phát đến nút được phát hiện.

DFS đi sâu theo một nhánh rồi quay lui, dùng stack hoặc đệ quy.
```
DFS from node 0:
  Visit 0
  Stack: [1, 2]        (neighbors of 0)
  Visit 2               (pop from stack)
  Stack: [1, 3]         (add neighbors of 2)
  Visit 3               (pop from stack)
  Stack: [1]
  Visit 1               (pop from stack)
  Stack: []             (done)
```

Ứng dụng DFS.
* Tìm thành phần liên thông bằng cách tiếp tục từ nút chưa thăm.
* Phát hiện chu trình dựa vào các cạnh gặp trong cây duyệt.
* Sắp xếp topo đồ thị có hướng không chu trình bằng thứ tự hoàn thành đảo ngược.

| Thuật toán | Cấu trúc | Tìm được | Ví dụ |
|-----------|---------------|-------|----------|
| BFS | Hàng đợi | Đường đi ngắn nhất theo số cạnh | Số bước giữa hai người, duyệt tri thức |
| DFS | Stack | Thành phần và chu trình | Liên thông, thứ tự topo |

### Laplacian của đồ thị

Laplacian không chuẩn hóa là $L=D-A$.

Ví dụ cho đồ thị tam giác.

$$
D = \begin{bmatrix} 2 & 0 & 0 \\ 0 & 2 & 0 \\ 0 & 0 & 2 \end{bmatrix} \qquad A = \begin{bmatrix} 0 & 1 & 1 \\ 1 & 0 & 1 \\ 1 & 1 & 0 \end{bmatrix} \qquad L = \begin{bmatrix} 2 & -1 & -1 \\ -1 & 2 & -1 \\ -1 & -1 & 2 \end{bmatrix}
$$

Các tính chất với đồ thị vô hướng có trọng số không âm.

1. Laplacian nửa xác định dương, mọi trị riêng không âm.
2. Bội của trị riêng 0 bằng số thành phần liên thông.

3. Với đồ thị liên thông, trị riêng nhỏ thứ hai, giá trị Fiedler, đo mức liên thông đại số. Giá trị nhỏ có thể cho thấy nút thắt.
4. Dấu các phần tử của vector Fiedler cho một cách chia phổ hai nhóm.
```mermaid
graph TD
    subgraph "Từ đồ thị đến ma trận"
        G["Đồ thị G"] --> A["Ma trận kề A"]
        G --> D["Ma trận bậc D"]
        A --> L["Laplacian L = D − A"]
        D --> L
    end
    subgraph "Phân tích phổ"
        L --> E["Trị riêng của L"]
        L --> V["Vector riêng của L"]
        E --> C["Thành phần liên thông (trị riêng 0)"]
        E --> F["Độ liên thông (giá trị Fiedler)"]
        V --> S["Phân cụm phổ"]
    end
```

### Tính chất phổ

Trị riêng và vector riêng giúp đọc cấu trúc từ $A $ hoặc $ L$ mà không cần chỉ duyệt theo cạnh.

Một quy trình phân cụm phổ.
1. Lập Laplacian.
2. Tìm các vector riêng ứng với trị riêng nhỏ. Trong ví dụ đồ thị liên thông, bỏ hướng tầm thường hằng số khi dùng các hướng không tầm thường.
3. Dùng giá trị tại mỗi nút làm tọa độ đặc trưng mới.
4. Chạy k-means trên các tọa độ đó.
Vector riêng đầu thường biến đổi ít trên cạnh mạnh. Nút nối mạnh có tọa độ gần nhau, còn hai phía của nút thắt có thể tách xa.

Laplacian chuẩn hóa liên hệ với bước ngẫu nhiên. Với đồ thị vô hướng liên thông, phân phối dừng tỉ lệ bậc. Tốc độ trộn còn phụ thuộc khe phổ và điều kiện không tuần hoàn.

### Truyền thông điệp

Mỗi nút lấy thông điệp từ láng giềng, tổng hợp chúng rồi cập nhật trạng thái.

$$
h_v^{(k+1)} = \text{UPDATE}\left(h_v^{(k)}, \text{AGGREGATE}\left(\{h_u^{(k)} : u \in \text{neighbors}(v)\}\right)\right)
$$

Trường hợp đơn giản lấy trung bình láng giềng, nhân trọng số và áp dụng hàm kích hoạt.

$$
h_v^{(k+1)} = \sigma\left(W \cdot \text{mean}\left(\{h_u^{(k)} : u \in \text{neighbors}(v)\}\right)\right)
$$
Viết các đặc trưng nút thành ma trận $H$ để thực hiện đồng thời cho cả đồ thị.

$$
H^{(k+1)} = \sigma\left(A_{\text{norm}} H^{(k)} W\right)
$$

Trong công thức, $A_{\mathrm{norm}}$ là ma trận kề chuẩn hóa theo hàng.

Một vòng truyền dữ liệu qua một cạnh. Hai vòng truyền tới láng giềng của láng giềng. $k $ vòng mở rộng vùng quan sát đến tối đa $ k$ bước.
```mermaid
graph TD
    subgraph "Vòng 0"
        A0["Nút A: [1,0]"]
        B0["Nút B: [0,1]"]
        C0["Nút C: [1,1]"]
    end
    subgraph "Vòng 1: gom từ nút láng giềng"
        A1["Nút A: trung bình B và C = [0.5,1.0]"]
        B1["Nút B: trung bình A và C = [1.0,0.5]"]
        C1["Nút C: trung bình A và B = [0.5,0.5]"]
    end
    A0 --> A1
    B0 --> A1
    C0 --> A1
    A0 --> B1
    C0 --> B1
    A0 --> C1
    B0 --> C1
```

### Khái niệm và ứng dụng
| Khái niệm | Ứng dụng |
|---------|---------------|
| Ma trận kề | Đầu vào GNN |
| Laplacian | Phân cụm phổ, tìm cộng đồng |
| BFS và DFS | Duyệt đồ thị tri thức, tìm đường |
| Phân bố bậc | Đặc trưng nút và mức kết nối |
| Truyền thông điệp | Các tầng GCN, GAT, GraphSAGE |
| Trị riêng của $L$ | Tách cộng đồng, phân hoạch đồ thị |
| Phân cụm phổ | Gom nút không giám sát |
| PageRank | Xếp mức quan trọng của nút hoặc trang |
![Bậc nút và phân bố bậc mô tả cấu trúc liên kết của đồ thị.](assets/graph-degree-distribution.png)

*Bậc nút và phân bố bậc mô tả cấu trúc liên kết của đồ thị.*

## Thực hành

### Bước 1. Tự viết lớp đồ thị

```python
class Graph:
    def __init__(self, n_nodes, directed=False):
        self.n = n_nodes
        self.directed = directed
        self.adj = {i: {} for i in range(n_nodes)}

    def add_edge(self, u, v, weight=1.0):
        self.adj[u][v] = weight
        if not self.directed:
            self.adj[v][u] = weight

    def neighbors(self, node):
        return list(self.adj[node].keys())

    def degree(self, node):
        return len(self.adj[node])

    def weighted_degree(self, node):
        return sum(self.adj[node].values())

    def adjacency_matrix(self):
        import numpy as np
        A = np.zeros((self.n, self.n))
        for u in range(self.n):
            for v, w in self.adj[u].items():
                A[u][v] = w
        return A

    def degree_matrix(self):
        import numpy as np
        D = np.zeros((self.n, self.n))
        for i in range(self.n):
            D[i][i] = self.weighted_degree(i)
        return D

    def laplacian(self):
        return self.degree_matrix() - self.adjacency_matrix()
```

Danh sách kề `self.adj` lưu láng giềng. Khi cần đại số phổ, chuyển sang ma trận kề NumPy.

### Bước 2. BFS và DFS

```python
from collections import deque

def bfs(graph, start):
    visited = set()
    order = []
    distances = {}
    queue = deque([(start, 0)])
    visited.add(start)
    while queue:
        node, dist = queue.popleft()
        order.append(node)
        distances[node] = dist
        for neighbor in graph.neighbors(node):
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append((neighbor, dist + 1))
    return order, distances


def dfs(graph, start):
    visited = set()
    order = []
    stack = [start]
    while stack:
        node = stack.pop()
        if node in visited:
            continue
        visited.add(node)
        order.append(node)
        for neighbor in reversed(graph.neighbors(node)):
            if neighbor not in visited:
                stack.append(neighbor)
    return order
```
BFS dùng deque để lấy đầu hàng với $O(1)$; DFS dùng list làm stack. Duyệt hết đồ thị hoặc một thành phần có chi phí tuyến tính theo số nút và cạnh đã xét.

### Bước 3. Thành phần liên thông và phổ Laplacian

```python
def connected_components(graph):
    visited = set()
    components = []
    for node in range(graph.n):
        if node not in visited:
            order, _ = bfs(graph, node)
            visited.update(order)
            components.append(order)
    return components


def laplacian_eigenvalues(graph):
    import numpy as np
    L = graph.laplacian()
    eigenvalues = np.linalg.eigvalsh(L)
    return eigenvalues
```
`eigvalsh` xử lý ma trận đối xứng và trả trị riêng tăng dần. Đếm số trị gần 0 có xét sai số để biết số thành phần.

### Bước 4. Phân cụm phổ

```python
def spectral_clustering(graph, k=2):
    import numpy as np
    L = graph.laplacian()
    eigenvalues, eigenvectors = np.linalg.eigh(L)
    features = eigenvectors[:, 1:k+1]

    labels = np.zeros(graph.n, dtype=int)
    for i in range(graph.n):
        if features[i, 0] >= 0:
            labels[i] = 0
        else:
            labels[i] = 1
    return labels
```
Với hai cụm, trong demo dùng dấu vector Fiedler. Nhiều cụm có thể dùng k-means trên các vector riêng đầu.

### Bước 5. Truyền thông điệp

```python
def message_passing(graph, features, weight_matrix):
    import numpy as np
    A = graph.adjacency_matrix()
    row_sums = A.sum(axis=1, keepdims=True)
    row_sums[row_sums == 0] = 1
    A_norm = A / row_sums
    aggregated = A_norm @ features
    output = aggregated @ weight_matrix
    return output
```
Một vòng gom giá trị láng giềng theo trọng số rồi nhân ma trận học được. Xếp nhiều vòng để truyền xa hơn.

## Áp dụng

NetworkX và NumPy có sẵn các phép này.

```python
import networkx as nx
import numpy as np

G = nx.karate_club_graph()

A = nx.adjacency_matrix(G).toarray()
L = nx.laplacian_matrix(G).toarray()

eigenvalues = np.linalg.eigvalsh(L.astype(float))
print(f"Smallest eigenvalues: {eigenvalues[:5]}")
print(f"Connected components: {nx.number_connected_components(G)}")

communities = nx.community.greedy_modularity_communities(G)
print(f"Communities found: {len(communities)}")

pr = nx.pagerank(G)
top_nodes = sorted(pr.items(), key=lambda x: x[1], reverse=True)[:5]
print(f"Top 5 PageRank nodes: {top_nodes}")
```

Dùng bản tự viết để hiểu cơ chế. Quy mô NetworkX xử lý được tùy bộ nhớ và thuật toán.

### Phân tích phổ với NumPy

```python
import numpy as np

A = np.array([
    [0, 1, 1, 0, 0],
    [1, 0, 1, 0, 0],
    [1, 1, 0, 1, 0],
    [0, 0, 1, 0, 1],
    [0, 0, 0, 1, 0]
])

D = np.diag(A.sum(axis=1))
L = D - A

eigenvalues, eigenvectors = np.linalg.eigh(L)
print(f"Eigenvalues: {np.round(eigenvalues, 4)}")
print(f"Fiedler value: {eigenvalues[1]:.4f}")
print(f"Fiedler vector: {np.round(eigenvectors[:, 1], 4)}")

fiedler = eigenvectors[:, 1]
group_a = np.where(fiedler >= 0)[0]
group_b = np.where(fiedler < 0)[0]
print(f"Cluster A: {group_a}")
print(f"Cluster B: {group_b}")
```

Bài minh họa một cách chia hai nhóm bằng dấu vector riêng sau phép phân rã.

## Đầu ra của bài

Đầu ra dùng lại.
* `outputs/skill-graph-analysis.md` hỗ trợ phân tích dữ liệu đồ thị.

## Liên hệ
| Khái niệm | Nơi dùng |
|---------|------------------|
| Ma trận kề | GCN, GAT và GraphSAGE |
| Laplacian | Phân cụm phổ và bộ lọc ChebNet |
| BFS | Duyệt tri thức và truy vấn đường đi |
| Truyền thông điệp | Các tầng GNN |
| Khe phổ | Liên thông và tốc độ trộn bước ngẫu nhiên |
| Phân bố bậc | Phân tích mạng và đặc trưng nút |
| Thành phần liên thông | Tiền xử lý các nhóm rời |
| PageRank | Xếp hạng nút |
GCN thêm tự nối bằng $\hat A=A+I$, để mỗi nút nhận cả đặc trưng của mình.

$$
H^{(l+1)} = \sigma\left(\hat{D}^{-1/2} \hat{A} \hat{D}^{-1/2} H^{(l)} W^{(l)}\right)
$$
$\hat D $ là ma trận bậc sau khi thêm tự nối. Chuẩn hóa đối xứng là $\hat D^{-1/2}\hat A\hat D^{-1/2}$, liên hệ với Laplacian chuẩn hóa $ L_{\mathrm{sym}}=I-D^{-1/2}AD^{-1/2}$ khi dùng cùng quy ước về ma trận kề.

## Bài tập

1. Tự viết PageRank với điểm đầu đều và hệ số suy giảm 0.85. Lặp đến khi thay đổi dưới `1e-6` và thử trên đồ thị web nhỏ.
2. Nối hai đồ thị đầy đủ bằng một cạnh. Phân cụm phổ, rồi thêm cạnh nối và quan sát cách chia đổi thế nào.

3. Viết Dijkstra cho đồ thị trọng số. Khi mọi cạnh có trọng số 1, so kết quả với BFS.
4. Chạy hai lượt truyền thông điệp với hai ma trận trọng số. Kiểm tra nút tiếp nhận thông tin cách hai cạnh.

5. Phân tích Karate Club gồm 34 nút và 78 cạnh. So bậc, phổ Laplacian và kết quả chia với nhóm đã biết.

### Gợi ý

**Bài 1.** Nút không có cạnh đi ra phân bổ phần điểm của nó đều cho toàn bộ nút. Sau mỗi bước tổng điểm phải là 1. So với `pagerank(graph)`.
**Bài 2.** Dùng `spectral_clustering(graph, k=2)`. Theo dõi trị riêng nhỏ thứ hai khi thêm cạnh giữa hai nhóm.

**Bài 3.** Dùng `heapq` để lấy nút có khoảng cách tạm thời nhỏ nhất. Khi trọng số đều là 1, độ dài Dijkstra bằng mức BFS.
**Bài 4.** Lấy ma trận đơn vị làm đặc trưng ban đầu. Sau hai lượt, xem các cột khác 0 trong hàng của một nút rồi đối chiếu vùng hai bước. Tự nối bảo đảm giữ được thông tin ở bước ngắn hơn.
**Bài 5.** Dùng `networkx.karate_club_graph()` và thuộc tính `club`. Đối chiếu nhãn sau khi cho phép hoán đổi tên hai nhóm.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Đồ thị | Nút và cạnh | $G=(V,E)$ biểu diễn quan hệ cặp. |
| Ma trận kề | Bảng cạnh | Ô $(i,j)$ mang giá trị cạnh từ $ i $ sang $ j$. |
| Bậc | Số cạnh tại nút | Có thể tách bậc vào và ra. |
| Laplacian | $D-A$ | Phổ mang thông tin cấu trúc đồ thị. |
| Giá trị Fiedler | Liên thông đại số | Trị riêng nhỏ thứ hai của Laplacian. |
| BFS | Duyệt theo lớp | Tìm đường ngắn nhất theo số cạnh. |
| DFS | Duyệt sâu | Đi dọc một nhánh trước khi quay lui. |
| Truyền thông điệp | Tổng hợp láng giềng | Thao tác cốt lõi của GNN. |
| Phân cụm phổ | Gom theo vector riêng | Dùng phổ Laplacian để phân hoạch các nút. |
| Thành phần liên thông | Cụm nối được | Tập nút tối đại có đường đi nối từng cặp. |

## Đọc thêm
* [GCN của Kipf và Welling](https://arxiv.org/abs/1609.02907).
* Bài giảng *Spectral Graph Theory* của Daniel Spielman.
* *Graph Representation Learning* của William Hamilton.
* [Geometric Deep Learning](https://arxiv.org/abs/2104.13478).
* [Graph Attention Networks](https://arxiv.org/abs/1710.10903).

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/fourier-transform) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/stochastic-processes)
