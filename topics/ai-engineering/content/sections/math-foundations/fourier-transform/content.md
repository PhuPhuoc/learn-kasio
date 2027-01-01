---
schema: 1
id: fourier-transform
legacyId: phase-01-math-foundations/20-fourier-transform
title: Biến đổi Fourier
order: 20
numLabel: "20"
durationMin: 90
type: Thực hành
language: Python, TypeScript, Julia
prereq: Phase 01, bài 01–04, 19
summary: Biến đổi Fourier cho biết các tần số đóng góp bao nhiêu vào một tín hiệu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/20-fourier-transform/docs/en.md
---

## Mục tiêu học tập

- Tự viết DFT và kiểm tra với FFT Cooley–Tukey có độ phức tạp $O(N\log N)$.
- Đọc biên độ, pha và phổ công suất từ các hệ số tần số.
- Dùng định lý tích chập để tính tích chập bằng phép nhân trong miền Fourier.
- Liên hệ phân tích Fourier với mã hóa vị trí của transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* và các tầng tích chập của CNN.

## Vấn đề

Bản ghi âm chứa các số đo áp suất theo thời gian. Giá cổ phiếu là một chuỗi giá trị theo ngày. Ảnh là lưới cường độ pixel. Cả ba đều cho biết giá trị thay đổi theo thời gian hoặc không gian.
Một số cấu trúc rất khó thấy trực tiếp trong dãy mẫu. Âm thu được gồm một nốt hay nhiều nốt trộn lại? Chuỗi giá có xu hướng lặp hằng tuần không?
Biến đổi Fourier chuyển cách biểu diễn từ miền thời gian sang miền tần số. Nó phân rã tín hiệu thành các sóng có tần số khác nhau, rồi cho biết biên độ và pha của từng thành phần.
Trong ML, tích chập của CNN liên hệ với phép nhân trong miền tần số. Transformer dùng nhiều dải tần số để mã hóa vị trí. Mô hình âm thanh dùng phổ của tín hiệu, còn mô hình chuỗi thời gian tìm mẫu lặp.

## Khái niệm

### Định nghĩa DFT

Từ $N $ mẫu $ x[0],x[1],\ldots,x[N-1]$, biến đổi Fourier rời rạc (DFT) tạo $ N $ hệ số $ X[0],X[1],\ldots,X[N-1]$.

$$
X[k] = \sum_{n=0}^{N-1} x[n] \, e^{-2\pi i k n/N} \qquad \text{với } k = 0, 1, \ldots, N-1
$$
Mỗi $X[k]$ là một số phức. Độ lớn $\lvert X[k]\rvert $ phản ánh biên độ ở ô tần số $ k $, còn $\angle X[k]$ cho biết pha. Với sóng sin thực biên độ $ A $ nằm đúng một ô dương, ngoài ô DC và Nyquist, DFT chưa chuẩn hóa cho $\lvert X[k]\rvert=AN/2 $. Chia cho $ N/2$ để đọc lại biên độ.
Thừa số $e^{-2\pi i k n/N}$ là một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* pha quay ở tần số ứng với $ k $. DFT so tín hiệu với $ N $ tần số cách đều. Khi tín hiệu chứa thành phần khớp tần số $ k$, các mẫu cộng với nhau và cho hệ số lớn.

### Ý nghĩa từng hệ số

**Thành phần DC $X[0]$.** Tổng các mẫu, tỉ lệ với giá trị trung bình. Đây là phần không dao động của tín hiệu.

$$
X[0] = \sum_{n=0}^{N-1} x[n] \, e^0 = \text{sum of all samples}
$$

**Các tần số dương.** Với $1\le k<N/2 $, hệ số $ X[k]$ mô tả dao động $ k $ chu kỳ trên $ N $ mẫu. Chỉ số $ k$ lớn hơn tương ứng với dao động nhanh hơn.
**Tần số Nyquist.** Nếu $N $ chẵn, $ X[N/2]$ tương ứng với nửa tốc độ lấy mẫu. Tần số lớn hơn có thể xuất hiện sai thành tần số thấp hơn do chồng phổ.

**Các tần số âm.** Các ô $N/2<k<N $ tương ứng tần số âm. Với tín hiệu thực, $ X[N-k]=\overline{X[k]}$. Khi $ N $ chẵn, chỉ cần $ N/2+1$ hệ số từ DC đến Nyquist để lưu thông tin độc lập.

### DFT nghịch đảo

DFT ngược tái tạo tín hiệu ban đầu từ các hệ số tần số của nó:

$$
x[n] = \frac{1}{N} \sum_{k=0}^{N-1} X[k] \, e^{2\pi i k n/N} \qquad \text{với } n = 0, 1, \ldots, N-1
$$

DFT nghịch đảo đổi dấu trong số mũ thành dương và chia kết quả cho $N$.
Về lý thuyết, DFT nghịch đảo phục hồi chính xác tín hiệu. DFT chỉ đổi cơ sở biểu diễn. Khi chạy bằng số dấu phẩy động có thể có sai số nhỏ.

### FFT tính DFT nhanh hơn

Tính trực tiếp từng hệ số từ $N $ mẫu tốn tổng cộng $ O(N^2)$. Với $ N$ khoảng một triệu, số phép tính theo quy mô này là khoảng một nghìn tỷ.

FFT tính cùng các hệ số với $O(N\log N)$. Ở quy mô một triệu mẫu, con số minh họa giảm còn khoảng 20 triệu.

Cooley–Tukey dùng chia để trị.
1. Tách các mẫu có chỉ số chẵn và lẻ.
2. Tính DFT của hai dãy con bằng đệ quy.
3. Ghép hai DFT bằng hệ số pha (twiddle factor) $e^{-2\pi i k/N}$.

$$
\begin{aligned}
X[k] &= E[k] + e^{-2\pi i k/N} \, O[k] && \text{với } k = 0, \ldots, N/2 - 1 \\
X[k + N/2] &= E[k] - e^{-2\pi i k/N} \, O[k] && \text{với } k = 0, \ldots, N/2 - 1 \\[6pt]
\text{với } E &= \text{DFT of even-indexed samples} \\
O &= \text{DFT of odd-indexed samples}
\end{aligned}
$$
Mỗi tầng đệ quy tốn $O(N)$ phép tính, có $\log_2 N $ tầng nên tổng chi phí là $ O(N\log N)$.
```mermaid
graph TD
    subgraph "FFT 8 điểm (Cooley–Tukey)"
        X["x[0..7] gồm 8 mẫu"] -->|"Tách theo chỉ số"| E["Chẵn: x[0,2,4,6]"]
        X -->|"Tách theo chỉ số"| O["Lẻ: x[1,3,5,7]"]
        E -->|"FFT 4 điểm"| EK["E[0..3]"]
        O -->|"FFT 4 điểm"| OK["O[0..3]"]
        EK -->|"Ghép bằng hệ số pha"| XK["X[0..7]"]
        OK -->|"Ghép bằng hệ số pha"| XK
    end
    subgraph "Độ phức tạp"
        C1["DFT: O(N²)"]
        C2["FFT: O(N log N)"]
    end
```
FFT radix-2 trong bài hiệu quả nhất khi độ dài là lũy thừa của 2. Mã mẫu quay về `dft` trực tiếp khi gặp bài toán con độ dài lẻ. Có thể đệm thêm 0 lên lũy thừa kế tiếp. `numpy.fft` xử lý độ dài khác bằng các thuật toán hiệu quả, đặc biệt với độ dài có thừa số nguyên tố nhỏ.

### Phân tích phổ

- **Phổ công suất** dùng $\lvert X[k]\rvert^2$, bình phương độ lớn của hệ số, để cho thấy năng lượng theo tần số.

- **Phổ pha** dùng $\angle X[k]$ để biểu diễn góc pha ở mỗi tần số. Nhiều tác vụ phân tích phổ trước hết quan tâm đến công suất.
$$
\begin{aligned}
\text{Power at frequency } k: \quad P[k] &= |X[k]|^2 = \mathop{\mathrm{Re}}(X[k])^2 + \mathop{\mathrm{Im}}(X[k])^2 \\
\text{Phase at frequency } k: \quad \phi[k] &= \mathop{\mathrm{atan2}}(\mathop{\mathrm{Im}}(X[k]), \mathop{\mathrm{Re}}(X[k]))
\end{aligned}
$$

### Độ phân giải tần số

Khoảng cách giữa các ô tần số phụ thuộc số mẫu $N $ và tốc độ lấy mẫu $ f_s$.

$$
\begin{aligned}
\text{Frequency of bin } k: \quad & f_k = k \cdot f_s / N \\
\text{Frequency resolution:} \quad & \Delta f = f_s / N \\
\text{Maximum frequency:} \quad & f_{\max} = f_s / 2 \quad \text{(Nyquist)}
\end{aligned}
$$

Kéo dài thời gian đo để phân biệt hai tần số gần nhau. Tăng tốc độ lấy mẫu để ghi được tần số cao hơn.

### Định lý tích chập

Đây là một trong những kết quả quan trọng nhất trong xử lý tín hiệu và trực tiếp liên quan đến CNN.

Tích chập trong miền thời gian tương ứng với phép nhân từng phần tử trong miền tần số.

$$
\begin{aligned}
& x * h = \text{IFFT}(\text{FFT}(x) \cdot \text{FFT}(h)) \\[4pt]
& \text{với } * \text{ is convolution and } \cdot \text{ is element-wise multiplication}
\end{aligned}
$$

Tại sao điều này quan trọng:
- Tích chập trực tiếp hai dãy dài $N $ và $ M $ cần $ O(NM)$ phép tính.
- Tích chập dùng FFT có chi phí $O(L\log L)$ với $ L$ là độ dài sau đệm. Biến đổi hai dãy, nhân từng phần tử rồi biến đổi nghịch đảo.
- Đối với các kernel lớn, FFT convolution nhanh hơn đáng kể.
- Đây chính xác là những gì xảy ra trong các lớp convolutional với các lĩnh vực thụ thể lớn.

Phép nhân hai phổ DFT trực tiếp cho tích chập vòng. Muốn tích chập tuyến tính của hai dãy dài $N $ và $ M $, đệm 0 cả hai tới ít nhất $ N+M-1$ trước khi biến đổi.
```mermaid
graph TD
    subgraph "Miền thời gian"
        TA["Tín hiệu x[n]"] -->|"Tích chập O(NM)"| TC["Đầu ra y[n]"]
        TB["Bộ lọc h[n]"] -->|"Tích chập"| TC
    end
    subgraph "Miền tần số"
        FA["FFT(x)"] -->|"Nhân từng phần tử O(N)"| FC["FFT(x) · FFT(h)"]
        FB["FFT(h)"] -->|"Nhân"| FC
        FC -->|"IFFT"| FD["y[n]"]
    end
    TA -.->|"FFT"| FA
    TB -.->|"FFT"| FB
    FD -.->|"Cùng kết quả"| TC
```

### Hàm cửa sổ

DFT xử lý đoạn $N$ mẫu như một chu kỳ của tín hiệu lặp lại. Khi chỗ ghép giữa cuối đoạn và đầu đoạn tạo bước nhảy, năng lượng có thể rò sang nhiều ô tần số khác.

Hàm cửa sổ giảm trọng số của các mẫu ở hai đầu đoạn trước khi tính DFT, nhờ đó giảm rò phổ.

**Các hàm cửa sổ thường dùng**

| Cửa sổ | Dạng | Búp chính | Búp phụ | Dùng khi |
|--------|-------|----------------|-----------------|----------|
| Chữ nhật | Giữ nguyên mẫu | Hẹp nhất | Cao, cỡ -13 dB | Tín hiệu lặp trọn chu kỳ trong đoạn đo |
| Hann | Cosine nâng | Vừa | Cỡ -31 dB | Phân tích thông dụng |
| Hamming | Cosine biến đổi | Vừa | Cỡ -42 dB | Phân tích âm thanh, giọng nói |
| Blackman | Tổng cosine | Rộng | Cỡ -58 dB | Cần giảm búp phụ |
$$
\begin{aligned}
\text{Hann window:} \quad & w[n] = 0.5 \left(1 - \cos\frac{2\pi n}{N-1}\right) \\
\text{Hamming window:} \quad & w[n] = 0.54 - 0.46 \cos\frac{2\pi n}{N-1}
\end{aligned}
$$

Nhân từng mẫu tín hiệu với hệ số cửa sổ rồi tính DFT, viết gọn là `X = DFT(x * w)`.

### Tính chất của DFT
| Tính chất | Miền thời gian | Miền tần số |
|----------|-------------|-----------------|
| Tuyến tính | $ax+by $ | $ aX+bY$ |
| Dịch thời gian | $x[n-k]$ | $ X[f]e^{-2\pi ifk/N}$ |
| Dịch tần số | $x[n]e^{2\pi if_0n/N}$ | $ X[f-f_0]$ |
| Tích chập | $x*h $ | $ XH$ theo phần tử |
| Nhân theo phần tử | $xh $ | Tích chập vòng của phổ, nhân $ 1/N$ |
| Parseval | $\sum_n\lvert x[n]\rvert^2 $ | $\frac1N\sum_k\lvert X[k]\rvert^2$ |
| Đối xứng liên hợp | $x[n]$ thực | $ X[k]=\overline{X[N-k]}$ với chỉ số theo modulo $ N$ |
Theo định lý Parseval, tổng năng lượng trong hai miền bằng nhau khi đã tính hệ số chuẩn hóa $1/N$.

### Liên hệ với mã hóa vị trí

Transformer gốc mã hóa vị trí bằng các hàm sin và cos.

$$
\begin{aligned}
PE(pos, 2i) &= \sin\left(pos / 10000^{2i/d_{\text{model}}}\right) \\
PE(pos, 2i+1) &= \cos\left(pos / 10000^{2i/d_{\text{model}}}\right)
\end{aligned}
$$
Mỗi cặp chiều $(2i,2i+1)$ dùng cùng một tần số. Tần số giảm theo cấp số nhân từ cặp đầu đến cặp cuối, tạo mẫu riêng cho mỗi vị trí trên các dải tần.

**Tính chất của mã hóa**
- Mỗi vị trí có một mẫu mã hóa riêng trong dải vị trí đang dùng.
- Thành phần sin và cos luôn nằm trong $[-1,1]$.
- Với độ dịch $k $ cố định, mã hóa ở $ p+k $ là một biến đổi tuyến tính của mã hóa ở $ p$. Mô hình có thể học quan hệ vị trí tương đối.

### Liên hệ với CNN

Tầng tích chập trượt một bộ lọc học được qua tín hiệu hoặc ảnh.

Để thực hiện tích chập theo định lý trên, làm lần lượt các bước sau.
1. FFT đầu vào
2. Tính FFT của kernel tích chập.
3. Nhân từng phần tử của hai phổ.
4. IFFT kết quả
CNN thường dùng phép tính trực tiếp cho kernel nhỏ như 3×3. FFT có thể có lợi khi bộ lọc lớn hoặc tác động toàn tín hiệu. FNet dùng biến đổi Fourier để trộn token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thay cho self-attention, với chi phí $O(N\log N)$ thay cho $ O(N^2)$ theo chiều dài chuỗi trong so sánh này.

### Phổ thời gian–tần số và STFT

Một FFT đơn lẻ cho bạn nội dung tần số của toàn bộ tín hiệu, nhưng không cho bạn biết khi nào tần số đó xảy ra.
Biến đổi Fourier thời gian ngắn (STFT) tính FFT lần lượt trên những đoạn cửa sổ chồng lấn. Phổ thời gian–tần số dùng một trục cho thời gian, một trục cho tần số, và màu hoặc độ sáng cho độ mạnh thành phần ở từng điểm.
```
STFT procedure:
1. Choose a window size (e.g., 1024 samples)
2. Choose a hop size (e.g., 256 samples -- 75% overlap)
3. For each window position:
   a. Extract the windowed segment
   b. Apply a Hann/Hamming window
   c. Compute FFT
   d. Store the magnitude spectrum as one column of the spectrogram
```
Phổ thời gian–tần số là đầu vào thường dùng của mô hình âm thanh. Các hệ thống nhận dạng giọng nói có thể dùng biểu diễn theo thang mel, gần hơn với cảm nhận cao độ của con người.

### Chồng phổ do lấy mẫu

Nếu tín hiệu chứa thành phần cao hơn $f_s/2 $, lấy mẫu ở tốc độ $ f_s$ có thể khiến nó hiện thành tần số thấp. Ví dụ thành phần 90 Hz lấy mẫu ở 100 Hz hiện ở tần số 10 Hz, với pha phù hợp. Chỉ từ các mẫu đó ta không phân biệt được hai nguồn.

```
Example:
  True signal: 90 Hz sine wave
  Sampling rate: 100 Hz
  Apparent frequency: 100 - 90 = 10 Hz
  The samples from the 90 Hz signal at 100 Hz sampling rate
  are identical to the samples from a 10 Hz signal.
  No amount of math can recover the original 90 Hz.
```

Bộ chuyển đổi tương tự–số thường lọc bỏ phần trên Nyquist trước lấy mẫu để tránh chồng phổ. Trong ML, lấy mẫu giảm các bản đồ đặc trưng cũng có thể gây chồng phổ. Một số mạng lọc thông thấp trước khi pooling hoặc giảm mẫu.

### Đệm 0 và độ phân giải

Đệm 0 trước FFT làm tăng số ô tần số và cho đường phổ mịn hơn. Độ phân giải vật lý vẫn do thời gian quan sát dữ liệu thật quyết định.
Với thời gian đo $T=N/f_s $, khoảng cách đặc trưng là $ 1/T $. Để phân giải hai tần số cách nhau $\Delta f $, thông thường cần quan sát cỡ $ 1/\Delta f $ trở lên. Đệm 0 giữ nguyên $ T$.

![Tổng hai sóng cho hai đỉnh tương ứng trong phổ.](assets/fourier-synthesis.png)

*Tổng hai sóng cho hai đỉnh tương ứng trong phổ.*

## Thực hành

### Bước 1. Tự viết DFT

* $O(N^2)$ DFT theo nghĩa trực tiếp từ định nghĩa.

```python
import math

class Complex:
    ...

def dft(x):
    N = len(x)
    result = []
    for k in range(N):
        total = Complex(0, 0)
        for n in range(N):
            angle = -2 * math.pi * k * n / N
            w = Complex(math.cos(angle), math.sin(angle))
            xn = x[n] if isinstance(x[n], Complex) else Complex(x[n])
            total = total + xn * w
        result.append(total)
    return result
```

### Bước 2. DFT nghịch đảo

cùng cấu trúc, nhân tích, chia bằng N- ($N$).

```python
def idft(X):
    N = len(X)
    result = []
    for n in range(N):
        total = Complex(0, 0)
        for k in range(N):
            angle = 2 * math.pi * k * n / N
            w = Complex(math.cos(angle), math.sin(angle))
            total = total + X[k] * w
        result.append(Complex(total.real / N, total.imag / N))
    return result
```

### Bước 3. FFT Cooley–Tukey

FFT thu hồi đòi hỏi sức mạnh của 2 chiều dài. chia thành ngang và lẻ, thu hồi, kết hợp với các yếu tố trộn.

```python
def fft(x):
    N = len(x)
    if N <= 1:
        return [x[0] if isinstance(x[0], Complex) else Complex(x[0])]
    if N % 2 != 0:
        return dft(x)

    even = fft([x[i] for i in range(0, N, 2)])
    odd = fft([x[i] for i in range(1, N, 2)])

    result = [Complex(0)] * N
    for k in range(N // 2):
        angle = -2 * math.pi * k / N
        twiddle = Complex(math.cos(angle), math.sin(angle))
        t = twiddle * odd[k]
        result[k] = even[k] + t
        result[k + N // 2] = even[k] - t
    return result
```

### Bước 4. Hàm hỗ trợ phân tích phổ

```python
def power_spectrum(X):
    return [xk.real ** 2 + xk.imag ** 2 for xk in X]

def convolve_fft(x, h):
    N = len(x) + len(h) - 1
    padded_N = 1
    while padded_N < N:
        padded_N *= 2

    x_padded = x + [0.0] * (padded_N - len(x))
    h_padded = h + [0.0] * (padded_N - len(h))

    X = fft(x_padded)
    H = fft(h_padded)

    Y = [xk * hk for xk, hk in zip(X, H)]

    y = idft(Y)
    return [y[n].real for n in range(N)]
```

## Áp dụng

Đối với công việc thực, sử dụng Numpy's FFT được hỗ trợ bởi các thư viện C tối ưu hóa cao.

```python
import numpy as np

signal = np.sin(2 * np.pi * 5 * np.arange(256) / 256)
spectrum = np.fft.fft(signal)
freqs = np.fft.fftfreq(256, d=1/256)

power = np.abs(spectrum) ** 2

positive_freqs = freqs[:len(freqs)//2]
positive_power = power[:len(power)//2]
```

Đối với việc phân tích quang phổ cửa sổ và tiên tiến hơn:

```python
from scipy.signal import windows, stft

window = windows.hann(256)
windowed = signal * window
spectrum = np.fft.fft(windowed)
```

Đối với sự xoắn:

```python
from scipy.signal import fftconvolve

result = fftconvolve(signal, kernel, mode='full')
```

Đối với các quang phổ:

```python
from scipy.signal import stft

frequencies, times, Zxx = stft(signal, fs=sample_rate, nperseg=256)
spectrogram = np.abs(Zxx) ** 2
```
Các mô hình của các quang phổ có hình dạng (n_frequencies, n_time_frames). Mỗi cột là quang phổ năng lượng tại một cửa sổ thời gian. Đây là những gì các mô hình âm thanh ML tiêu thụ như là đầu vào.

## Đầu ra của bài

Chạy `code/fourier.py ` để thực hành, rồi xem ` outputs/prompt-spectral-analyzer.md`.

## Bài tập

1. **Tìm tần số của sóng sin.** Tạo sóng sin với tần số chọn trong khoảng 1–50 Hz, lấy mẫu ở 128 Hz trong 1 giây. Dùng DFT để xác định lại tần số. Thêm nhiễu Gaussian với độ lệch chuẩn 0.5 rồi lặp lại. Nhiễu làm phổ thay đổi thế nào?
2. **Đối chiếu FFT và DFT.** Tạo tín hiệu ngẫu nhiên dài 64. Tính DFT có độ phức tạp $O(N^2)$ và tính FFT. Kiểm tra các hệ số khớp trong sai số `1e-10`. Đo thời gian trên độ dài 256, 512, 1024 và 2048, rồi vẽ tỉ số thời gian DFT trên FFT.
3. **Thử định lý tích chập.** Tạo `x = [1, 2, 3, 4, 0, 0, 0, 0]` và bộ lọc `h = [1, 1, 1, 0, 0, 0, 0, 0]`. Tính tích chập vòng bằng hai vòng lặp lồng nhau và bằng FFT với ba bước biến đổi, nhân, biến đổi ngược. Đối chiếu hai kết quả rồi dùng đệm 0 cho tích chập tuyến tính.
4. **Tác động của hàm cửa sổ.** Cộng hai sóng sin tần số 10 và 12 Hz rồi lấy mẫu trong 1 giây ở 128 Hz. Tính phổ công suất trong ba trường hợp gồm để nguyên, áp cửa sổ Hann và áp cửa sổ Hamming. Cách nào làm hai đỉnh dễ phân biệt nhất? Vì sao?
5. **Phân tích mã hóa vị trí.** Tạo mã hóa hình sin với `d_model = 128` và `max_pos = 512`. Tính tích vô hướng cho mỗi cặp $(p_1,p_2)$ và chứng tỏ nó chỉ phụ thuộc khoảng cách $\lvert p_1-p_2\rvert$. Tích vô hướng thay đổi thế nào khi khoảng cách tăng?

### Gợi ý

**Bài 1.** Với 128 mẫu trong 1 giây, ô phổ $k $ ứng với $ k$ Hz. Chọn tần số nguyên và tìm đỉnh trong các ô từ 1 đến 63. Nếu tần số nằm giữa hai ô, năng lượng rò sang lân cận và đỉnh chỉ cho ô gần nhất. Dùng `generate_signal` và `magnitude_spectrum`. Kiểm tra khi thêm nhiễu, ô đỉnh còn ở chỗ cũ trong khi các ô khác tăng.

**Bài 2.** Dùng độ dài là lũy thừa của 2 vì `fft` liên tiếp chia đôi tín hiệu. Lấy `max(abs(a - b))` trên các hệ số. Tỉ số thời gian kỳ vọng tăng xấp xỉ $N/\log_2 N$.

**Bài 3.** Với tích chập vòng, tính $y[n]=\sum_k h[k]x[(n-k)\bmod8]$ bằng tay cho $ n=0,1,2$. So ba giá trị đó với `convolve_direct` và `convolve_fft`. Tích chập tuyến tính dài $4+3-1=6$, nên thử xem độ dài 8 đã đủ chưa.

**Bài 4.** Dùng `hann_window`, `hamming_window`, `apply_window` và `power_spectrum`. Đếm các đỉnh từ 9 đến 13 Hz. Vì 10 Hz và 12 Hz đều hoàn thành số chu kỳ nguyên trong 1 giây, để nguyên tín hiệu có thể cho kết quả rõ nhất. Thử lại với 10.5 Hz và 12.5 Hz để thấy cửa sổ giảm rò phổ.

**Bài 5.** Tính `positional_encoding(pos, 128)`. Tích vô hướng tại (0,10) và (100,110) phải khớp trong khoảng `1e-10`. Sau đó giữ $p_1 $ cố định, vẽ tích vô hướng theo khoảng cách $\lvert p_1-p_2\rvert$.

## Thuật ngữ
| Thuật ngữ | Ý nghĩa |
|------|---------------|
| DFT | Tính các hệ số tần số phức từ $N$ mẫu rời rạc. |
| FFT | Thuật toán $O(N\log N)$ tính DFT, ví dụ Cooley–Tukey chia chỉ số chẵn/lẻ. |
| DFT nghịch đảo | Đổi dấu mũ và chia $N$ để tái dựng tín hiệu. |
| Bin tần số | Ô rời rạc $k $ đại diện tần số $ kf_s/N$. |
| Thành phần DC | $X[0]$, tỉ lệ với trung bình tín hiệu. |
| Nyquist | $f_s/2$, mốc trên của tần số không nhập nhằng trong điều kiện lấy mẫu chuẩn. |
| Phổ công suất | Bình phương độ lớn $\lvert X[k]\rvert^2$. |
| Phổ pha | Góc $\arg X[k]$ của từng hệ số. |
| Rò rỉ phổ | Năng lượng lan sang các bin do biên đoạn đo hoặc không tròn chu kỳ. |
| Hàm cửa sổ | Giảm mẫu ở mép trước DFT để giảm rò rỉ. |
| Twiddle factor | Hệ số quay $e^{-2\pi ik/N}$ để ghép các DFT con. |
| Định lý tích chập | Tích chập ở miền thời gian ứng với nhân từng phần tử ở miền tần số. |
| Tích chập vòng | Chỉ số quay vòng theo độ dài. |
| Tích chập tuyến tính | Tích chập không quay vòng, có thể tính bằng đệm 0 đủ dài. |
| Parseval | Bảo toàn năng lượng với hệ số chuẩn hóa tương ứng. |
| Aliasing | Tần số vượt miền phân biệt được xuất hiện ở tần số thấp khác. |

## Đọc thêm
- [Cooley & Tukey: An Algorithm for the Machine Calculation of Complex Fourier Series (1965)](https://www.ams.org/journals/mcom/1965-19-090/S0025-5718-1965-0178586-1/) · giấy FFT ban đầu đã thay đổi máy tính
- [3Blue1Brown: But what is the Fourier Transform?](https://www.youtube.com/watch?v=spUNpyF58BY) · giới thiệu trực quan tốt nhất về biến Fourier
- [Lee-Thorp et al.: FNet: Mixing Tokens with Fourier Transforms (2021)](https://arxiv.org/abs/2105.03824) · thay thế sự chú ý tự mình bằng FFT trong các máy biến
- [Smith: The Scientist and Engineer's Guide to Digital Signal Processing](http://www.dspguide.com/) · sách giáo khoa trực tuyến miễn phí bao gồm FFT, cửa sổ và phân tích quang phổ sâu sắc
- [Vaswani et al.: Attention Is All You Need (2017)](https://arxiv.org/abs/1706.03762) · Mã hóa vị trí chân lưng có nguồn gốc từ phân rã tần số Fourier
- [Radford et al.: Whisper (2022)](https://arxiv.org/abs/2212.04356) · nhận dạng giọng nói sử dụng các quang phổ mel như là đại diện đầu vào

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/complex-numbers) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/graph-theory)
