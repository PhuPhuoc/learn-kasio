---
schema: 1
id: complex-numbers
legacyId: phase-01-math-foundations/19-complex-numbers
title: Số phức trong AI
order: 19
numLabel: "19"
durationMin: 60
type: Kiến thức
language: Python, TypeScript
prereq: Phase 01, bài 01–04
summary: Đơn vị ảo giúp biểu diễn phép quay, tần số và tín hiệu dao động.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/19-complex-numbers/docs/en.md
---

## Mục tiêu học tập

* Cộng, nhân, chia và lấy liên hợp số phức ở dạng đại số và dạng cực.
* Dùng công thức Euler để đổi giữa hàm mũ phức và lượng giác.
* Tự viết biến đổi Fourier rời rạc bằng các căn đơn vị.
* Giải thích phép quay phức trong RoPE và mã hóa vị trí sin/cos của transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*.

## Vấn đề

Khi đọc Fourier bạn gặp $i$, còn mã hóa vị trí transformer dùng sin/cos ở nhiều tần số. Cả hai có thể diễn tả bằng phần thực và phần ảo của hàm mũ phức. Không gian vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* phức cũng xuất hiện trong cơ học lượng tử.
Số phức giúp tính toán những đại lượng có cả độ lớn và pha. Đây là cách ghi thuận tiện cho phép quay, rung và dao động.
Hiểu số phức giúp đọc DFT, FFT, RoPE và mã hóa vị trí hình sin trong Transformer.

Bài dựng các phép toán số phức, nối với hình học và minh họa ứng dụng ML.

## Khái niệm

### Số phức là gì?

Một số phức có phần thực và phần ảo.

```
z = a + bi

where:
  a is the real part
  b is the imaginary part
  i is the imaginary unit, defined by i^2 = -1
```

Trục số thực trở thành một mặt phẳng gồm trục thực và trục ảo. Mỗi số phức tương ứng một điểm.

### Các phép toán số phức

**Cộng.** Cộng hai phần thực và cộng hai hệ số phần ảo.

$$
\begin{aligned}
(a + bi) + (c + di) &= (a + c) + (b + d)i \\[4pt]
\text{Ví dụ } (3 + 2i) + (1 + 4i) &= 4 + 6i
\end{aligned}
$$

**Nhân.** Nhân phân phối rồi thay $i^2=-1$.
$$
\begin{aligned}
(a + bi)(c + di) &= ac + adi + bci + bdi^2 \\
&= ac + adi + bci - bd \\
&= (ac - bd) + (ad + bc)i \\[8pt]
\text{Ví dụ } (3 + 2i)(1 + 4i) &= 3 + 12i + 2i + 8i^2 \\
&= 3 + 14i - 8 \\
&= -5 + 14i
\end{aligned}
$$

**Liên hợp.** Đổi dấu phần ảo.

$$
\text{conjugate of } (a + bi) = a - bi
$$

Nhân một số phức với liên hợp của nó cho một số thực không âm.

$$
(a + bi)(a - bi) = a^2 + b^2
$$
**Chia.** Nhân cả tử và mẫu với liên hợp của mẫu khác 0.

$$
\frac{a + bi}{c + di} = \frac{(a + bi)(c - di)}{c^2 + d^2}
$$

Sau đó mẫu là số thực, nên dễ tách hai phần.

### Mặt phẳng phức

Trục ngang là trục thực, trục dọc là trục ảo. $a+bi $ có tọa độ $(a,b)$.

```
z = 3 + 2i  corresponds to the point (3, 2)
z = -1 + 0i corresponds to the point (-1, 0) on the real axis
z = 0 + 4i  corresponds to the point (0, 4) on the imaginary axis
```

Cũng có thể nhìn $a+bi$ như mũi tên từ gốc đến điểm ấy.

### Dạng cực

Mô tả một điểm bằng khoảng cách tới gốc và góc so với chiều dương trục thực.

$$
\begin{aligned}
z &= r (\cos\theta + i \sin\theta) \\[4pt]
\text{với } r &= |z| = \sqrt{a^2 + b^2} \quad \text{(magnitude, or modulus)} \\
\theta &= \mathop{\mathrm{atan2}}(b, a) \quad \text{(phase, or argument)}
\end{aligned}
$$

Cộng thuận tiện ở dạng $a+bi $. Nhân thuận tiện ở dạng cực $(r,\theta)$.
Khi nhân ở dạng cực, nhân các mô-đun và cộng các góc.

$$
\begin{aligned}
z_1 &= r_1 e^{i\theta_1} \\
z_2 &= r_2 e^{i\theta_2} \\[4pt]
z_1 z_2 &= (r_1 r_2) \, e^{i(\theta_1 + \theta_2)}
\end{aligned}
$$

Nhân bởi một số phức có mô-đun 1 làm quay mà giữ độ dài.

### Công thức Euler

Công thức nối hàm mũ phức với sin và cos.

$$
e^{i\theta} = \cos\theta + i \sin\theta
$$

Thay $\theta=\pi$ cho đẳng thức Euler.

$$
\begin{aligned}
e^{i\pi} &= \cos\pi + i \sin\pi = -1 + 0i = -1 \\[4pt]
\text{Therefore: } e^{i\pi} + 1 &= 0
\end{aligned}
$$

Đẳng thức liên kết $e $, $ i $, $\pi $, $ 1 $ và $ 0$.

### Công thức Euler trong ML

Điểm $e^{i\theta}$ chạy trên đường tròn đơn vị. Các góc $ 0,\pi/2,\pi,3\pi/2 $ ứng với $(1,0),(0,1),(-1,0),(0,-1)$. Một vòng là $ 2\pi$.

Nhờ đó có thể viết phép quay bằng hàm mũ phức và dùng chung ký hiệu khi xử lý tín hiệu.

### Quay trong hai chiều

Nhân $x+yi $ với $ e^{i\theta}$ quay điểm $(x,y)$ một góc $\theta$ quanh gốc.
$$
\begin{aligned}
&\text{Rotation via complex multiplication:} \\
&\quad (x + yi)(\cos\theta + i \sin\theta) = (x \cos\theta - y \sin\theta) + (x \sin\theta + y \cos\theta)i \\[8pt]
&\text{Rotation via matrix multiplication:} \\
&\quad \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix} \begin{bmatrix} x \\ y \end{bmatrix} = \begin{bmatrix} x \cos\theta - y \sin\theta \\ x \sin\theta + y \cos\theta \end{bmatrix}
\end{aligned}
$$
Kết quả trùng phép nhân với ma trận *(chú thích: bảng số xếp theo hàng và cột)* quay $2\times2$. Hai dạng biểu diễn cùng phép biến đổi.
```mermaid
graph TD
    subgraph "Nhân số phức để quay trong 2D"
        A["z = x + yi tại (x,y)"] -->|"Nhân với e^(iθ)"| B["z′ = z e^(iθ) quay góc θ"]
    end
    subgraph "Biểu diễn bằng ma trận"
        C["Vector [x,y]"] -->|"Nhân với ma trận quay"| D["[x cos θ − y sin θ, x sin θ + y cos θ]"]
    end
    B -.->|"Cùng kết quả"| D
```

### Vector pha và tín hiệu quay

$e^{i\omega t}$ quay theo tần số góc $\omega $ khi thời gian $ t$ tăng.

Phần thực là $\cos(\omega t)$, phần ảo là $\sin(\omega t)$. Mỗi sóng là hình chiếu của vector quay lên một trục.
$$
\begin{aligned}
e^{i\omega t} &= \cos(\omega t) + i \sin(\omega t) \\[4pt]
\text{Real part: } & \cos(\omega t) \quad \text{-- a cosine wave} \\
\text{Imaginary part: } & \sin(\omega t) \quad \text{-- a sine wave}
\end{aligned}
$$

Vector pha giúp đọc biên độ từ độ dài và độ lệch pha từ góc. Cộng hai tín hiệu cùng tần số có thể thực hiện qua cộng vector pha.

### Các căn đơn vị

Các căn bậc $N $ của 1 là $ N$ điểm cách đều trên đường tròn đơn vị.

$$
w_k = e^{2\pi i k/N} \quad \text{với } k = 0, 1, 2, \ldots, N-1
$$

Khi $N=4 $, các căn là $ 1,i,-1,-i $. Khi $ N=8$, thêm bốn điểm ở các hướng chéo.
Với $N=8$, có bốn điểm theo trục và bốn điểm theo các hướng chéo.

DFT sử dụng các căn này để biểu diễn thành phần tần số của tín hiệu rời rạc.

### Liên hệ với DFT

Biến đổi Fourier rời rạc của dãy $x[0],\ldots,x[N-1]$.

$$
X[k] = \sum_{n=0}^{N-1} x[n] \, e^{-2\pi i k n/N}
$$

Mỗi $X[k]$ là điểm tương quan phức với một sóng ở chỉ số tần số $ k$. Độ lớn và pha của hệ số mô tả biên độ và pha của thành phần đó.

### Hiểu đơn vị ảo bằng phép quay

Tên gọi “ảo” mang tính lịch sử. Đơn vị $i $ mở rộng hệ số để giải phương trình $ x^2=-1$, tương tự cách số âm mở rộng phép trừ.
Nhân với $i $ quay $ 90^\circ $. Nhân hai lần cho nửa vòng, nên $ i^2=-1$.
Sóng điện từ, dao động, trạng thái lượng tử và mã vị trí là các bài toán có thể dùng cách biểu diễn phức.

### Hàm mũ phức và lượng giác

Tín hiệu $A\cos(\omega t+\phi)$ có biên độ $ A $, tần số góc $\omega $ và pha $\phi$.
Viết nó là phần thực của $A e^{i(\omega t+\phi)}$. Có thể dùng phép cộng phức, nhân độ lớn và cộng góc, hoặc nhân với vector pha để dịch tần số trong biểu diễn phức.
Phần ảo giữ thông tin pha phục vụ tính toán, ngay cả khi tín hiệu quan sát được lấy từ phần thực.

### Liên hệ với transformer

Transformer gốc dùng mã hóa vị trí bằng các cặp sin và cos ở nhiều tần số.

$$
\begin{aligned}
PE(pos, 2i) &= \sin\left(pos / 10000^{2i/d}\right) \\
PE(pos, 2i+1) &= \cos\left(pos / 10000^{2i/d}\right)
\end{aligned}
$$
Cặp sin/cos là hai hình chiếu của hàm mũ phức. Tần số thấp thay đổi chậm, tần số cao thay đổi nhanh, nên nhiều tần số cung cấp nhiều mức phân giải vị trí.
RoPE quay các cặp chiều của query và key theo vị trí. Trong tích vô hướng attention, độ lệch góc phụ thuộc vào vị trí tương đối giữa hai token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.

| Phép toán | Dạng đại số | Ý nghĩa hình học |
|-----------|---------------|-------------------|
| Cộng | $(a+c)+(b+d)i$ | Cộng vector |
| Nhân | $(ac-bd)+(ad+bc)i$ | Quay và co giãn |
| Liên hợp | $a-bi$ | Đối xứng qua trục thực |
| Mô-đun | $\sqrt{a^2+b^2}$ | Khoảng cách từ gốc |
| Pha | $\mathrm{atan2}(b,a)$ | Góc từ chiều dương trục thực |
| Chia | Nhân tử và mẫu với liên hợp mẫu | Quay ngược và đổi tỉ lệ |
| Lũy thừa | $r^n e^{in\theta}$ | Nhân góc lên $ n$ lần, lấy lũy thừa mô-đun |
```mermaid
graph TD
    subgraph "Đường tròn đơn vị"
        direction TB
        U1["e^(i·0) = 1"] -.-> U2["e^(iπ/2) = i"]
        U2 -.-> U3["e^(iπ) = −1"]
        U3 -.-> U4["e^(3iπ/2) = −i"]
        U4 -.-> U1
    end
    subgraph "Ứng dụng"
        A1["Euler: e^(iθ) = cos θ + i sin θ"]
        A2["Căn đơn vị trong DFT: e^(2πik/N)"]
        A3["Phép quay trong RoPE: q e^(imθ)"]
    end
    U1 --> A1
    U1 --> A2
    U1 --> A3
```

![Các căn bậc tám của 1 cách đều trên đường tròn đơn vị.](assets/roots-of-unity.png)

*Các căn bậc tám của 1 cách đều trên đường tròn đơn vị.*

## Thực hành

### Bước 1. Lớp Complex

Xây lớp có phép toán, mô-đun, pha và chuyển giữa dạng đại số với dạng cực.

```python
import math

class Complex:
    def __init__(self, real, imag=0.0):
        self.real = real
        self.imag = imag

    def __add__(self, other):
        return Complex(self.real + other.real, self.imag + other.imag)

    def __mul__(self, other):
        r = self.real * other.real - self.imag * other.imag
        i = self.real * other.imag + self.imag * other.real
        return Complex(r, i)

    def __truediv__(self, other):
        denom = other.real ** 2 + other.imag ** 2
        r = (self.real * other.real + self.imag * other.imag) / denom
        i = (self.imag * other.real - self.real * other.imag) / denom
        return Complex(r, i)

    def magnitude(self):
        return math.sqrt(self.real ** 2 + self.imag ** 2)

    def phase(self):
        return math.atan2(self.imag, self.real)

    def conjugate(self):
        return Complex(self.real, -self.imag)
```

### Bước 2. Dạng cực và công thức Euler

```python
def to_polar(z):
    return z.magnitude(), z.phase()

def from_polar(r, theta):
    return Complex(r * math.cos(theta), r * math.sin(theta))

def euler(theta):
    return Complex(math.cos(theta), math.sin(theta))
```

Kiểm tra `euler(theta).magnitude()` gần 1, `euler(0)` gần $(1,0)$, và `euler(pi)` gần $(-1,0)$.

### Bước 3. Quay một điểm

Quay điểm $(x,y)$ một góc $\theta$ bằng một phép nhân phức.

```python
point = Complex(3, 4)
rotated = point * euler(math.pi / 4)
```

Phép nhân này giữ mô-đun và đổi góc.

### Bước 4. Tự viết DFT

```python
def dft(signal):
    N = len(signal)
    result = []
    for k in range(N):
        total = Complex(0, 0)
        for n in range(N):
            angle = -2 * math.pi * k * n / N
            total = total + Complex(signal[n], 0) * euler(angle)
        result.append(total)
    return result
```

DFT trực tiếp tốn $O(N^2)$. Mỗi hệ số là một tổng mẫu nhân với căn đơn vị thích hợp.

### Bước 5. DFT nghịch đảo

Đổi dấu trong số mũ và chia cho $N$ để khôi phục tín hiệu từ phổ.
```python
def idft(spectrum):
    N = len(spectrum)
    result = []
    for n in range(N):
        total = Complex(0, 0)
        for k in range(N):
            angle = 2 * math.pi * k * n / N
            total = total + spectrum[k] * euler(angle)
        result.append(Complex(total.real / N, total.imag / N))
    return result
```

Áp dụng DFT rồi IDFT cho tín hiệu gốc tới giới hạn sai số dấu phẩy động.

### Bước 6. Các căn đơn vị

```python
def roots_of_unity(N):
    return [euler(2 * math.pi * k / N) for k in range(N)]
```

Kiểm tra hai tính chất.
* Mọi căn đều có mô-đun 1.
* Tổng mọi căn bằng 0 nếu $N>1$.

Tính đối xứng giúp các vector sóng phức tạo hệ cơ sở trực giao và DFT khả nghịch.

## Áp dụng

Python hỗ trợ kiểu phức dựng sẵn, dùng `j` trong literal số phức.

```python
z = 3 + 2j
w = 1 + 4j

print(z + w)
print(z * w)
print(abs(z))

import cmath
print(cmath.phase(z))
print(cmath.exp(1j * cmath.pi))
```

NumPy hỗ trợ mảng số phức trực tiếp.

```python
import numpy as np

z = np.array([1+2j, 3+4j, 5+6j])
print(np.abs(z))
print(np.angle(z))
print(np.conj(z))
print(np.real(z))
print(np.imag(z))

signal = np.sin(2 * np.pi * 5 * np.linspace(0, 1, 128))
spectrum = np.fft.fft(signal)
freqs = np.fft.fftfreq(128, d=1/128)
```

## Đầu ra của bài

Chạy `code/complex_numbers.py` để thực hành cùng đầu ra `outputs/skill-complex-arithmetic.md`.

## Bài tập

1. Tính tay $(2+3i)(4-i)$ và $(5+2i)/(1-3i)$. Kiểm tra bằng mã và biểu diễn hai kết quả trên mặt phẳng phức.

2. Từ $(1,0)$ nhân với $ e^{i\pi/6}$ 12 lần. In các vị trí và xem chúng có tạo đa giác đều rồi quay về gốc ban đầu không.
3. Lấy 32 mẫu của $\sin(2\pi\cdot3t)+0.5\sin(2\pi\cdot7t)$. DFT phải cho đỉnh ở 3 và 7, trong đó đỉnh 7 cao bằng nửa.

4. Vẽ tám căn đơn vị. Tổng gần 0, và nhân với $e^{2\pi i/8}$ sẽ sang căn kế tiếp.
5. Với 10 điểm và 10 góc ngẫu nhiên, so phép nhân phức với ma trận quay và in sai lệch lớn nhất.

### Gợi ý

**Bài 1.** Dùng $i^2=-1 $ khi khai triển. Với phép chia, nhân trên dưới với $ 1+3i$. Kiểm tra tích mô-đun và tổng pha.
**Bài 2.** Dùng `euler(math.pi / 6)`; mỗi bước dài 1 và quay 30 độ. Điểm cuối sai khác cỡ `1e-12` hoặc thấp hơn.

**Bài 3.** Đặt $t=n/32 $, xem bin 0–15. Độ lớn đỉnh của sin là $ AN/2$, kỳ vọng 16 tại bin 3 và 8 tại bin 7.
**Bài 4.** Gọi `roots_of_unity(8)`. Chia mỗi căn cho căn liền trước rồi đối chiếu `euler(2 * math.pi / 8)`.

**Bài 5.** So `euler(t) * Complex(x, y)` với phép nhân ma trận quay. Chênh lệch kỳ vọng gần $10^{-15}$.

## Thuật ngữ
| Thuật ngữ | Ý nghĩa |
|------|---------------|
| Số phức | $a+bi $ với $ a $ là phần thực, $ b $ là hệ số phần ảo và $ i^2=-1$. |
| Đơn vị ảo | $i $, tương ứng phép quay $ 90^\circ$ khi nhân. |
| Mặt phẳng phức | Trục thực và trục ảo, còn gọi mặt phẳng Argand. |
| Mô-đun | Khoảng cách tới gốc, $\lvert z\rvert=\sqrt{a^2+b^2}$. |
| Pha | Góc $\arg(z)=\mathrm{atan2}(b,a)$ đối với số khác 0. |
| Liên hợp | $a-bi$, đối xứng qua trục thực. |
| Dạng cực | $re^{i\theta}$, thuận tiện để nhân. |
| Euler | $e^{i\theta}=\cos\theta+i\sin\theta$. |
| Vector pha | Vector phức quay, dùng để biểu diễn tín hiệu hình sin. |
| Căn đơn vị | $N $ nghiệm của $ z^N=1$. |
| DFT | Biểu diễn tín hiệu rời rạc theo hệ số tần số phức. |
| RoPE | Dùng phép quay để thể hiện vị trí tương đối trong attention. |

## Đọc thêm
* [Trực giác hình học của công thức Euler](https://betterexplained.com/articles/intuitive-understanding-of-eulers-formula/).
* [RoFormer](https://arxiv.org/abs/2104.09864), bài giới thiệu RoPE.
* [Attention Is All You Need](https://arxiv.org/abs/1706.03762), mã hóa sin/cos ban đầu.
* [Bài giảng 3Blue1Brown về Euler](https://www.3blue1brown.com/lessons/eulers-formula).
* *Visual Complex Analysis* của Needham. [Needham: Visual Complex Analysis](https://global.oup.com/academic/product/visual-complex-analysis-9780198534464)
* *Introduction to Linear Algebra*, chương 10 của Gilbert Strang. [Strang: Introduction to Linear Algebra, Ch. 10](https://math.mit.edu/~gs/linearalgebra/) · --

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/convex-optimization) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/fourier-transform)
