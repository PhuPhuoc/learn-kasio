---
schema: 1
id: convex-optimization
legacyId: phase-01-math-foundations/18-convex-optimization
title: Tối ưu hóa lồi
order: 18
numLabel: "18"
durationMin: 90
type: Thực hành
language: Python, TypeScript, Julia
prereq: Phase 01, bài 04, 08
summary: Tính lồi cho phép dùng điều kiện cục bộ để kết luận về nghiệm toàn cục,
  với những giả thiết phù hợp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/18-convex-optimization/docs/en.md
---

## Mục tiêu học tập

* Kiểm tra một hàm có lồi không bằng định nghĩa, đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* bậc hai hoặc Hessian.
* Thực hiện phương pháp Newton và so tốc độ hội tụ với gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent.
* Dùng nhân tử Lagrange cho bài toán có ràng buộc và giải thích các điều kiện KKT.
* Hiểu những khó khăn khi tối ưu loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* không lồi của mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* và vì sao SGD vẫn có thể tìm nghiệm tốt.

## Vấn đề

Bài 08 giới thiệu gradient descent, momentum và Adam. Với loss không lồi, một vòng lặp có thể gặp cực tiểu cục bộ, tiến chậm quanh điểm yên ngựa hoặc dao động. Bài này xem tính lồi cho phép bảo đảm điều gì.
Hồi quy tuyến tính, logistic, SVM, Lasso và Ridge cho nhiều ví dụ bài toán lồi. Trong các bài toán ấy, một cực tiểu cục bộ cũng là cực tiểu toàn cục.
Tính lồi cho biết khi nào có thể bảo đảm chất lượng nghiệm, chọn phương pháp và hiểu các giới hạn tối ưu trong mạng nơ-ron.

## Khái niệm

### Tập lồi

Một tập $S $ là lồi nếu đoạn thẳng nối bất kỳ hai điểm trong $ S $ nằm hoàn toàn trong $ S$.

| Tập lồi | Tập không lồi |
|---|---|
| Hình chữ nhật: đoạn nối hai điểm bất kỳ nằm trong hình | Hình sao hay hình lưỡi liềm: có đoạn đi ra ngoài |
| Tam giác: đoạn nối nằm trong hình | Hình vành khăn: một số đoạn đi qua lỗ |
| Mọi cặp điểm thỏa điều kiện đoạn thẳng | Tồn tại một cặp không thỏa |
Nói chính xác, nếu $x,y\in S $ và $ t\in[0,1]$, thì $ tx+(1-t)y\in S$.

Ví dụ tập lồi.
* Đường thẳng, mặt phẳng và toàn bộ $\mathbb R^n$.
* Đĩa tròn, khối cầu hay quả cầu nhiều chiều.
* Nửa không gian $\{x:a^T x\le b\}$.
* Giao của các tập lồi.

Ví dụ tập không lồi.
- Hình vành khăn có lỗ ở giữa.
* Hợp hai đĩa tròn rời nhau.
* Tập có một phần lõm hoặc có lỗ.

### Hàm lồi

Hàm $f $ là lồi khi miền xác định lồi và với mọi $ x,y $ trong miền, mọi $ t\in[0,1]$, nó thỏa bất đẳng thức sau.

$$
f(tx + (1-t)y) \le t f(x) + (1-t) f(y)
$$

Về hình học, dây cung nối hai điểm trên đồ thị ở trên hoặc trùng đồ thị.

| Tính chất | Hàm lồi | Hàm không lồi |
|---|---|---|
| Dây cung | Nằm trên hoặc trùng đồ thị | Có cặp điểm khiến dây cung đi dưới đồ thị |
| Hình dạng | Đường giới hạn dưới lồi lên | Có thể có nhiều đỉnh, đáy và độ cong đổi dấu |
| Cực tiểu | Mỗi cực tiểu cục bộ cũng là toàn cục | Có thể có các cực tiểu với giá trị khác nhau |
Một số hàm lồi.
* $f(x)=x^2$, parabol.
* $f(x)=\lvert x\rvert$, trị tuyệt đối.
* $f(x)=e^x$, hàm mũ.
* $f(x)=\max(0,x)$, ReLU tuyến tính từng đoạn.
* $f(x)=-\log(x)$ với $ x>0$.
* Hàm affine $f(x)=a^T x+b$, vừa lồi vừa lõm.

### Kiểm tra tính lồi

Ba cách kiểm tra.

**Đạo hàm bậc hai, một chiều.** Nếu $f''(x)\ge0 $ khắp một khoảng và đạo hàm bậc hai tồn tại, $ f$ lồi trên khoảng đó.

* $f(x)=x^2 $ có $ f''(x)=2>0$, nên lồi.
* $f(x)=x^3 $ có $ f''(x)=6x $, âm ở $ x<0$, nên không lồi trên toàn trục thực.
* $f(x)=e^x $ có $ f''(x)=e^x>0$, nên lồi.
**Hessian, nhiều chiều.** Trên miền lồi, nếu $H(x)$ nửa xác định dương tại mọi điểm với hàm khả vi bậc hai, hàm lồi.

**Định nghĩa.** Kiểm tra trực tiếp bất đẳng thức dây cung. Cách này dùng được khi hàm không trơn hoặc khó lấy đạo hàm.

### Vai trò của tính lồi

Tính chất trung tâm.

**Với hàm lồi, mọi cực tiểu cục bộ đều là cực tiểu toàn cục.**

Gradient descent không bị mắc kẹt tại một đáy cục bộ có loss cao hơn đáy toàn cục. Với hàm lồi trơn, có nghiệm và cỡ bước phù hợp, giá trị loss hội tụ tới mức tối ưu.
```mermaid
graph TD
    subgraph "Hàm lồi"
        direction TB
        C1["Mọi cực tiểu cục bộ đều là cực tiểu toàn cục"] --> C2["Bước phù hợp có thể hội tụ đến cực tiểu toàn cục"]
    end
    subgraph "Hàm không lồi"
        direction TB
        N1["Có nhiều vùng trũng và đỉnh"] --> N2["Gradient descent có thể dừng ở cực tiểu cục bộ"]
        N2 --> N3["Có thể bỏ lỡ cực tiểu toàn cục"]
    end
```
Những hệ quả trong điều kiện của bài toán lồi.
* Không cần nhiều lượt khởi tạo chỉ để tránh các cực tiểu cục bộ xấu.
* Một bước cố định có thể đủ khi chọn theo độ trơn.
* Có thể chứng minh hội tụ. Tốc độ phụ thuộc giả thiết.
* Nghiệm có thể không duy nhất nếu hàm có vùng phẳng. Tính lồi nghiêm ngặt giúp bảo đảm nhiều nhất một nghiệm.

### Bài toán lồi và không lồi trong ML
| Bài toán | Lồi? | Lý do |
|---------|---------|-----|
| Hồi quy tuyến tính MSE | Có | Hàm bậc hai theo trọng số |
| Hồi quy logistic | Có | Log-loss lồi theo trọng số tuyến tính |
| SVM hinge | Có | Cực đại của các hàm affine |
| Lasso | Có | Tổng các hàm lồi |
| Ridge | Có | Hai hạng lồi bậc hai |
| Mạng nơ-ron nhiều tầng | Thường không | Hàm hợp phi tuyến theo tham số |
| k-means | Không | Gán cụm rời rạc |
| Phân rã ma trận | Thường không | Nhân các thừa số chưa biết |
Nhiều mô hình tuyến tính với loss lồi tạo bài toán lồi theo tham số. Khi nhân nhiều tầng chưa biết hoặc dùng kích hoạt phi tuyến, tính lồi thường mất.

### Ma trận Hessian

Hessian $H $ của hàm $ f:\mathbb R^n\to\mathbb R $ là ma trận *(chú thích: bảng số xếp theo hàng và cột)* $ n\times n$ các đạo hàm riêng bậc hai.

$$
H_{ij} = \frac{\partial^2 f}{\partial x_i \, \partial x_j}
$$

Ví dụ $f(x,y)=x^2+3xy+y^2$.
$$
\begin{gathered}
\begin{aligned}
\frac{\partial f}{\partial x} &= 2x + 3y & \frac{\partial^2 f}{\partial x^2} &= 2 & \frac{\partial^2 f}{\partial x \, \partial y} &= 3 \\
\frac{\partial f}{\partial y} &= 3x + 2y & \frac{\partial^2 f}{\partial y \, \partial x} &= 3 & \frac{\partial^2 f}{\partial y^2} &= 2
\end{aligned} \\[8pt]
H = \begin{bmatrix} 2 & 3 \\ 3 & 2 \end{bmatrix}
\end{gathered}
$$
Dấu trị riêng cho biết độ cong ở điểm đang xét.
* Tất cả dương: cong lên theo mọi hướng.
* Tất cả âm: cong xuống theo mọi hướng.
* Có cả dương và âm: cong lên và xuống tùy hướng, cho điểm yên ngựa nếu gradient bằng 0.
* Trị riêng bằng 0: độ cong bậc hai bằng 0 theo hướng tương ứng, cần xem thêm.

Hessian nửa xác định dương tại mọi điểm trong miền lồi là điều kiện của tính lồi đối với hàm khả vi bậc hai. Kiểm tra một điểm chỉ cho biết hành vi độ cong tại chỗ.

### Phương pháp Newton

Gradient descent dùng thông tin bậc một. Newton xấp xỉ hàm bằng một hàm bậc hai dựa trên gradient và Hessian, rồi đi tới điểm dừng của xấp xỉ.

$$
\begin{aligned}
\text{Update rule:} \quad & x_{\text{new}} = x - H^{-1} \cdot \text{gradient} \\
\text{Compare to gradient descent:} \quad & x_{\text{new}} = x - \text{lr} \cdot \text{gradient}
\end{aligned}
$$
Newton đổi hướng và độ dài bước theo độ cong, bằng cách giải hệ với Hessian thay vì nhân gradient với một tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* chung.
```mermaid
graph TD
    subgraph "Gradient descent"
        GD1["Điểm đầu"] --> GD2["Bước 1"]
        GD2 --> GD3["Bước 2"]
        GD3 --> GD4["…"]
        GD4 --> GD5["Khoảng bước 500: hội tụ"]
        GD_note["Theo gradient, nhiều bước nhỏ"]
    end
    subgraph "Phương pháp Newton"
        NM1["Điểm đầu"] --> NM2["Bước 1"]
        NM2 --> NM3["…"]
        NM3 --> NM4["Khoảng bước 5: hội tụ"]
        NM_note["Dùng độ cong để chọn bước"]
    end
```
Ưu điểm trong điều kiện phù hợp.
* Hội tụ bậc hai gần nghiệm đủ trơn có Hessian khả nghịch.
* Bước Newton thuần không có tốc độ học cố định; bản thực tế có thể giảm bước để giữ ổn định.
* Quan hệ tốt với phép đổi tham số tuyến tính khả nghịch.

Chi phí.
* Lưu Hessian tốn $O(n^2)$ ô. Giải trực tiếp có thể tốn $ O(n^3)$ phép toán.
* Một triệu tham số tương ứng $10^{12}$ ô Hessian và cỡ $ 10^{18}$ phép tính nếu dùng cách trực tiếp.
* Do đó cần xấp xỉ khi huấn luyện mạng lớn.

### Tối ưu có ràng buộc

Tối ưu không ràng buộc tìm cực tiểu của $f(x)$ trên toàn miền.
Tối ưu có ràng buộc chỉ xét những $x$ thỏa điều kiện đã định.

Ví dụ tối thiểu hóa sai số dưới giới hạn độ lớn trọng số, hoặc giảm chi phí khi có giới hạn ngân sách.
```mermaid
graph TD
    subgraph "Không ràng buộc"
        U1["Hàm loss"] --> U2["Điểm thấp nhất của hàm"]
    end
    subgraph "Có ràng buộc"
        C1["Hàm loss"] --> C2["Điểm thấp nhất trong miền khả thi"]
        C3["Biên giới hạn miền tìm kiếm"]
    end
```

### Nhân tử Lagrange

Nhân tử Lagrange đưa điều kiện đẳng thức vào một hàm Lagrange để lập phương trình điểm dừng.

Xét cực tiểu của $f(x)$ với $ g(x)=0$.

Đưa thêm nhân tử $\lambda$ và lập hàm sau.

$$
L(x, \lambda) = f(x) + \lambda g(x)
$$

Tại nghiệm thỏa các điều kiện chính quy, đạo hàm của $L $ theo $ x $ và $\lambda$ bằng 0.
$$
\begin{aligned}
\frac{\partial L}{\partial x} &= \frac{\partial f}{\partial x} + \lambda \frac{\partial g}{\partial x} = 0 \\
\frac{\partial L}{\partial \lambda} &= g(x) = 0
\end{aligned}
$$

Tại điểm tối ưu trên biên đẳng thức trơn, gradient $f $ phải song song gradient $ g$. Nếu còn thành phần dọc theo biên, có thể đi theo biên để giảm mục tiêu.
```mermaid
graph TD
    A["Đường đồng mức của f"] --- S["Điểm nghiệm"]
    B["Đường ràng buộc g(x,y) = 0"] --- S
    S --- C["Hai gradient song song tại nghiệm"]
```

Ví dụ, cực tiểu hóa $x^2+y^2 $ khi $ x+y=1$.
$$
\begin{aligned}
L &= x^2 + y^2 + \lambda(x + y - 1) \\[4pt]
\frac{\partial L}{\partial x} &= 2x + \lambda = 0 \implies x = -\lambda/2 \\
\frac{\partial L}{\partial y} &= 2y + \lambda = 0 \implies y = -\lambda/2 \\
\frac{\partial L}{\partial \lambda} &= x + y - 1 = 0 \\[4pt]
&\text{From first two: } x = y \\
&\text{Substituting: } 2x = 1, \text{ so } x = y = 0.5, \ \lambda = -1
\end{aligned}
$$

Điểm trên đường $x+y=1 $ gần gốc nhất là $(0.5,0.5)$.

### Điều kiện KKT

Điều kiện Karush–Kuhn–Tucker mở rộng cách dùng nhân tử sang ràng buộc bất đẳng thức.

Cực tiểu hóa $f(x)$ với $ g_i(x)\le0 $ cho $ i=1,\ldots,m$.

Các điều kiện KKT cần thiết tại nghiệm với điều kiện chính quy phù hợp.
$$
\begin{aligned}
&\text{1. Stationarity:} && \frac{\partial f}{\partial x} + \sum_i \lambda_i \frac{\partial g_i}{\partial x} = 0 \\
&\text{2. Primal feasibility:} && g_i(x) \le 0 \quad \text{với all } i \\
&\text{3. Dual feasibility:} && \lambda_i \ge 0 \quad \text{với all } i \\
&\text{4. Complementary slackness:} && \lambda_i \, g_i(x) = 0 \quad \text{với all } i
\end{aligned}
$$
Bù trừ lỏng cho $\lambda_i g_i(x)=0$. Ràng buộc không chạm biên phải có nhân tử 0. Ràng buộc đang chạm biên vẫn có thể có nhân tử bằng 0.

Trong SVM, các điểm có nhân tử dương góp vào quyết định. Chúng nằm trên hoặc vi phạm biên tùy dạng SVM đang xét.

### Chính quy hóa như một ràng buộc

Có thể nhìn chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* L1 hoặc L2 như tối ưu loss dưới một giới hạn về chuẩn trọng số.

**Chính quy hóa L2 của Ridge.**

$$
\begin{aligned}
&\text{cực tiểu hóa } \text{Loss}(w) \text{ với ràng buộc } \lVert w \rVert^2 \le t \\[4pt]
&\text{Equivalent unconstrained form:} \\
&\text{cực tiểu hóa } \text{Loss}(w) + \lambda \lVert w \rVert^2
\end{aligned}
$$
Ràng buộc $\lVert w\rVert_2^2\le t$ có hình đĩa trong 2D. Nghiệm nằm nơi vùng loss thấp nhất còn chạm miền khả thi.

**Chính quy hóa L1 của Lasso.**

$$
\begin{aligned}
&\text{cực tiểu hóa } \text{Loss}(w) \text{ với ràng buộc } \lVert w \rVert_1 \le t \\[4pt]
&\text{Equivalent unconstrained form:} \\
&\text{cực tiểu hóa } \text{Loss}(w) + \lambda \lVert w \rVert_1
\end{aligned}
$$

Giới hạn $\lVert w\rVert_1\le t$ tạo miền hình thoi trong hai chiều.

| Tính chất | L2 | L1 |
|---|---|---|
| Miền ràng buộc | Hình tròn hoặc cầu | Hình thoi trong 2D |
| Vị trí tiếp xúc loss | Biên trơn | Thường có thể tại góc trên một trục |
| Nghiệm | Trọng số được co nhỏ | Một số trọng số có thể bằng 0 |
| Kết quả | Co trọng số | Khuyến khích nghiệm thưa |
Góc của miền L1 nằm trên trục. Khi đường đồng mức tiếp xúc tại góc, một trọng số đúng bằng 0. Miền L2 có biên trơn nên chủ yếu co nhỏ trọng số.

### Đối ngẫu

Bài toán đối ngẫu cho một cận của bài toán gốc. Hai giá trị tối ưu bằng nhau khi có đối ngẫu mạnh, ví dụ trong nhiều bài toán lồi thỏa điều kiện Slater.

Hàm đối ngẫu Lagrange.
$$
\begin{aligned}
&\text{Primal:} && \text{cực tiểu hóa } f(x) \text{ với ràng buộc } g(x) \le 0 \\
&\text{Lagrangian:} && L(x, \lambda) = f(x) + \lambda g(x) \\
&\text{Dual function:} && d(\lambda) = \min_x L(x, \lambda) \\
&\text{Dual problem:} && \text{maximize } d(\lambda) \text{ với ràng buộc } \lambda \ge 0
\end{aligned}
$$
Đối ngẫu có các lợi ích sau.
* Đôi khi bài toán đối ngẫu dễ giải hơn bài toán gốc.
* SVM đối ngẫu dùng tích vô hướng, nhờ đó thay được bằng kernel.
* Giá trị đối ngẫu cho cận dưới đối với cực tiểu gốc.

Ví dụ cụ thể với SVM.

```
Primal: find w, b that maximize the margin 2/||w|| subject to
        y_i(w^T x_i + b) >= 1 for all i
Dual:   maximize sum(alpha_i) - 0.5 * sum_ij(alpha_i * alpha_j * y_i * y_j * x_i^T x_j)
        subject to alpha_i >= 0 and sum(alpha_i * y_i) = 0

The dual only involves dot products x_i^T x_j.
Replace x_i^T x_j with K(x_i, x_j) to get the kernel trick.
```

### Vì sao học sâu tối ưu được dù loss không lồi

Loss mạng nhiều tầng thường không lồi, nhưng các bộ tối ưu vẫn hay tìm mô hình đủ tốt. Có vài cách giải thích phụ thuộc mô hình.
**Nhiều nghiệm có chất lượng gần nhau.** Trong một số mô hình chiều cao, nhiều điểm tới hạn là yên ngựa. Không thể suy từ số chiều rằng mọi cực tiểu đều tốt.
**Điểm yên ngựa cản trở tối ưu.** Khi có cả hướng cong lên và cong xuống, bước gần gradient 0 có thể chậm. Mô hình trực giác với dấu trị riêng ngẫu nhiên độc lập cho xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* toàn dương cỡ $2^{-n}$. Đây là minh họa, không phải định luật của mọi mạng.
**Dư tham số.** Thêm tham số có thể tạo thêm đường đi và nghiệm với loss thấp trong một số mạng rộng.

**Cấu trúc bề mặt loss.**

| Tính chất | Không gian ít chiều | Không gian nhiều chiều |
|---|---|---|
| Bề mặt | Có thể có các thung lũng tách nhau | Có thể có nhiều đường đi giữa các vùng loss thấp |
| Cực tiểu | Có thể cô lập | Tùy mô hình, nhiều nghiệm có chất lượng tương tự |
| Tối ưu | Khó nếu đường đi bị chắn | Có thể tìm được nhiều nghiệm phù hợp |
| Điểm tới hạn | Hỗn hợp cực tiểu và yên ngựa | Các mô hình lý thuyết thường có nhiều điểm yên ngựa |
**Nhiễu khi lấy mini-batch.** Nhiễu có thể thiên bộ tối ưu về vùng nghiệm rộng. Quan hệ giữa độ phẳng và tổng quát hóa còn phụ thuộc cách tham số hóa.

### Phương pháp bậc hai trong thực tế

Newton đầy đủ tốn kém cho mô hình lớn. Các bản xấp xỉ lấy một phần thông tin độ cong.

**L-BFGS.** Giữ $m $ cặp chênh lệch bước và gradient để xấp xỉ nghịch đảo Hessian, tốn $ O(mn)$ bộ nhớ. Phù hợp nhiều mô hình cổ điển cỡ vừa.
**Natural gradient.** Dùng ma trận Fisher để xét hình học của phân phối. K-FAC xấp xỉ các khối bằng tích Kronecker.
**Tối ưu không dựng Hessian.** Dùng CG giải $Hx=g$ chỉ qua các tích Hessian–vector có thể tính bằng autodiff.

**Xấp xỉ đường chéo.** Moment bậc hai của Adam cho tỉ lệ gradient theo từng tọa độ. AdaHessian xấp xỉ đường chéo Hessian qua ước lượng Hutchinson.

| Cách | Bộ nhớ | Chi phí mỗi bước | Trường hợp |
|--------|--------|--------------|-------------|
| Gradient descent | $O(n)$ | $ O(n)$ cho bước cập nhật | Mốc đối chiếu, mô hình lớn |
| Newton | $O(n^2)$ | $ O(n^3)$ với bộ giải trực tiếp | Bài toán nhỏ đủ trơn |
| L-BFGS | $O(mn)$ | $ O(mn)$ | Kích thước vừa, giữ $ m$ lượt lịch sử |
| Adam | $O(n)$ | $ O(n)$ | Học sâu |
| K-FAC | Phụ thuộc các khối xấp xỉ | Phụ thuộc kích thước tầng | Nghiên cứu và batch lớn |

![Hàm lồi và không lồi có cảnh quan cực tiểu khác nhau.](assets/convex-vs-nonconvex.png)

*Hàm lồi và không lồi có cảnh quan cực tiểu khác nhau.*

## Thực hành

### Bước 1. Kiểm tra tính lồi

Lấy điểm thử ngẫu nhiên và kiểm tra bất đẳng thức của hàm lồi. Một phản ví dụ đủ để bác bỏ, còn nhiều điểm đạt chưa phải chứng minh.

```python
import random
import math

def check_convexity(f, dim, bounds=(-5, 5), samples=1000):
    violations = 0
    for _ in range(samples):
        x = [random.uniform(*bounds) for _ in range(dim)]
        y = [random.uniform(*bounds) for _ in range(dim)]
        t = random.uniform(0, 1)
        mid = [t * xi + (1 - t) * yi for xi, yi in zip(x, y)]
        lhs = f(mid)
        rhs = t * f(x) + (1 - t) * f(y)
        if lhs > rhs + 1e-10:
            violations += 1
    return violations == 0, violations
```

### Bước 2. Newton cho bài toán 2D

Dùng Hessian tường minh cho Newton và đối chiếu số bước với gradient descent.
```python
def newtons_method(f, grad_f, hessian_f, x0, steps=50, tol=1e-12):
    x = list(x0)
    history = [x[:]]
    for _ in range(steps):
        g = grad_f(x)
        H = hessian_f(x)
        det = H[0][0] * H[1][1] - H[0][1] * H[1][0]
        if abs(det) < 1e-15:
            break
        H_inv = [
            [H[1][1] / det, -H[0][1] / det],
            [-H[1][0] / det, H[0][0] / det],
        ]
        dx = [
            H_inv[0][0] * g[0] + H_inv[0][1] * g[1],
            H_inv[1][0] * g[0] + H_inv[1][1] * g[1],
        ]
        x = [x[0] - dx[0], x[1] - dx[1]]
        history.append(x[:])
        if sum(gi ** 2 for gi in g) < tol:
            break
    return history
```

### Bước 3. Giải bằng nhân tử Lagrange

Thực hiện bước lặp trên Lagrangian của bài có ràng buộc.
```python
def lagrange_solve(f_grad, g_val, g_grad, x0, lr=0.01,
                   lr_lambda=0.01, steps=5000):
    x = list(x0)
    lam = 0.0
    history = []
    for _ in range(steps):
        fg = f_grad(x)
        gv = g_val(x)
        gg = g_grad(x)
        x = [
            xi - lr * (fgi + lam * ggi)
            for xi, fgi, ggi in zip(x, fg, gg)
        ]
        lam = lam + lr_lambda * gv
        history.append((x[:], lam, gv))
    return history
```

### Bước 4. So bậc hai với bậc nhất

Chạy hai cách trên cùng hàm bậc hai và đếm bước đến ngưỡng dừng.

```python
def quadratic(x):
    return 5 * x[0] ** 2 + x[1] ** 2

def quadratic_grad(x):
    return [10 * x[0], 2 * x[1]]

def quadratic_hessian(x):
    return [[10, 0], [0, 2]]
```
Newton với Hessian đúng giải hàm bậc hai trong một bước số học chính xác. Gradient descent có thể lâu hơn vì độ cong hai hướng khác nhau.

## Áp dụng

Nhận diện tính lồi hỗ trợ chọn mô hình và bộ giải.

Với bài toán lồi như logistic, SVM và Lasso.
* Chọn bộ giải chuyên dụng, như liblinear, CVXPY hoặc `scipy.optimize.minimize`.
* Có thể kiểm tra tính tối ưu toàn cục. Tính duy nhất còn phụ thuộc bài toán.
* Cân nhắc phương pháp bậc hai khi kích thước cho phép.
Với mạng nơ-ron và các bài toán không lồi.
* Thử SGD hay Adam.
* Đánh giá ảnh hưởng của khởi tạo và seed.
* Theo dõi tác động của độ rộng mạng, nhiễu, lịch tốc độ học và regularization.
* Dùng chất lượng trên dữ liệu giữ riêng để quyết định khi nào nghiệm đủ tốt.

```python
from scipy.optimize import minimize

result = minimize(
    fun=lambda w: sum((y - X @ w) ** 2) + 0.1 * sum(w ** 2),
    x0=np.zeros(d),
    method='L-BFGS-B',
    jac=lambda w: -2 * X.T @ (y - X @ w) + 0.2 * w,
)
```

Dạng đối ngẫu SVM cho phép dùng mẹo kernel.

```python
from sklearn.svm import SVC

svm = SVC(kernel='rbf', C=1.0)
svm.fit(X_train, y_train)
print(f"Support vectors: {svm.n_support_}")
```

## Bài tập

1. **Thử tính lồi.** Kiểm tra $x^4 $, $\sin x $, $ x^2+y^2 $, $ xy $ và $\max(x,0)$. Giải thích từng trường hợp.
2. **So Newton và gradient descent.** Tối ưu $50x^2+y^2 $ từ $(10,10)$ tới loss dưới `1e-10`. Tăng số điều kiện rồi đo lại số bước.

3. **Hình học của Lagrange.** Tối ưu $(x-3)^2+(y-3)^2 $ với $ x+2y=4$. So hướng gradient ở nghiệm.
4. **Ràng buộc L1.** Tối ưu $(x-3)^2+(y-2)^2 $ với $\lvert x\rvert+\lvert y\rvert\le1$. Kiểm tra có nghiệm nằm ở góc và có một tọa độ 0 hay không.

5. **Trị riêng Hessian.** Với Rosenbrock, tính Hessian tại $(1,1)$ và $(-1,1)$, rồi giải thích độ cong.

### Gợi ý

**Bài 1.** Dự đoán dấu đạo hàm bậc hai trước khi chạy `check_convexity`. Hessian của $xy $ có trị riêng $ 1 $ và $-1$.
**Bài 2.** Dùng `optimize_gd` và `newtons_method`. Với $50x^2 $, tốc độ của gradient descent cần nhỏ hơn $ 2/100 $. Thử lại với $ 100x^2$.

**Bài 3.** Với `lagrange_solve`, lấy $g=x+2y-4 $. Kiểm tra $ g=0 $ và $\nabla f $ là bội của $(1,2)$.
**Bài 4.** Bước gradient rồi chiếu trở lại quả cầu L1. Kiểm tra ràng buộc bằng dấu bằng ở nghiệm rồi so `demo_regularization_geometry`.
**Bài 5.** Gọi `rosenbrock_hessian`, sau đó `hessian_eigenvalues_2d`. So dấu và tỉ số trị riêng ở hai vị trí.

## Thuật ngữ
| Thuật ngữ | Ý nghĩa |
|------|---------------|
| Tập lồi | Đoạn nối mọi cặp điểm nằm hoàn toàn trong tập. |
| Hàm lồi | Dây cung nằm trên đồ thị. Với hàm khả vi bậc hai trên miền lồi, Hessian nửa xác định dương. |
| Cực tiểu cục bộ | Giá trị thấp nhất trong một lân cận. |
| Cực tiểu toàn cục | Giá trị thấp nhất trên miền. |
| Hessian | Ma trận đạo hàm riêng bậc hai, mô tả độ cong. |
| Nửa xác định dương | Các trị riêng không âm với ma trận đối xứng. |
| Số điều kiện | Tỉ số đo độ chênh giữa độ cong mạnh và yếu trong Hessian xác định dương. |
| Newton | Dùng Hessian để tính bước bậc hai. Có thể hội tụ bậc hai gần nghiệm. |
| Nhân tử Lagrange | Biến phụ đưa ràng buộc vào hàm Lagrange. |
| Điều kiện KKT | Điều kiện tối ưu cho bài toán có bất đẳng thức dưới các giả thiết thích hợp. |
| Bù trừ lỏng | Tích giữa nhân tử và giá trị slack bằng 0. |
| Đối ngẫu | Dựng một bài toán phụ cho cận của bài toán gốc. |
| Đối ngẫu mạnh | Hai giá trị tối ưu bằng nhau, ví dụ dưới điều kiện Slater trong bài toán lồi. |
| L-BFGS | Xấp xỉ bậc hai từ $m$ chênh lệch bước và gradient gần nhất. |
| Điểm yên ngựa | Gradient bằng 0 nhưng có hướng tăng và giảm. |
| Dư tham số | Dùng nhiều tham số; có thể tạo thêm đường đi hoặc nghiệm phù hợp tùy mô hình. |

## Đọc thêm
- [Boyd & Vandenberghe: Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/) · sách giáo khoa tiêu chuẩn, có sẵn trực tuyến miễn phí
- [Bottou, Curtis, Nocedal: Optimization Methods for Large-Scale Machine Learning (2018)](https://arxiv.org/abs/1606.04838) · cầu thuyết tối ưu hóa lồi và thực hành học tập sâu
- [Choromanska et al.: The Loss Surfaces of Multilayer Networks (2015)](https://arxiv.org/abs/1412.0233) · tại sao các khung cảnh mạng nơ-ron không lồi không tệ như họ có vẻ
- [Nocedal & Wright: Numerical Optimization](https://link.springer.com/book/10.1007/978-0-387-40065-5) · tham chiếu toàn diện cho phương pháp Newton, L-BFGS, và tối ưu hóa hạn chế

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/linear-systems) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/complex-numbers)
