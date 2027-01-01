---
schema: 1
id: sampling-methods
legacyId: phase-01-math-foundations/16-sampling-methods
title: Các phương pháp lấy mẫu
order: 16
numLabel: "16"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 1, bài 06-07 (Xác suất , Định lý Bayes)
summary: Lấy mẫu là cách AI khám phá không gian các khả năng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/16-sampling-methods/docs/en.md
---

## Mục tiêu học tập

- Tự cài đặt lấy mẫu CDF nghịch đảo, lấy mẫu loại bỏ và lấy mẫu theo tầm quan trọng chỉ từ số ngẫu nhiên đều.
- Xây dựng lấy mẫu theo nhiệt độ, top-k và top-p (hạt nhân) để sinh token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho mô hình ngôn ngữ.
- Giải thích mẹo tái tham số hóa và vì sao nó cho phép lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* qua bước lấy mẫu trong VAE.
- Chạy Metropolis-Hastings MCMC để lấy mẫu từ một phân phối đích chưa chuẩn hóa.

## Vấn đề

Một mô hình ngôn ngữ xử lý xong prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* của bạn và tạo ra một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* gồm 50.000 logit, mỗi token trong từ vựng của nó ứng với một logit. Giờ nó phải chọn một token. Bằng cách nào?

Nếu luôn chọn token có xác suất cao nhất, mọi câu trả lời đều giống hệt nhau. Tất định. Nhàm chán. Nếu chọn đều ngẫu nhiên, đầu ra sẽ vô nghĩa. Câu trả lời nằm đâu đó giữa hai thái cực này, và vị trí đó được điều khiển bởi lấy mẫu.

Lấy mẫu không chỉ giới hạn ở sinh văn bản. Học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)* ước lượng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* bằng cách lấy mẫu quỹ đạo. VAE học biểu diễn ẩn bằng cách lấy mẫu từ các phân phối đã học rồi lan truyền ngược qua yếu tố ngẫu nhiên. Mô hình khuếch tán tạo ảnh bằng cách lấy mẫu nhiễu rồi khử nhiễu lặp đi lặp lại. Phương pháp Monte Carlo ước lượng các tích phân không có lời giải dạng đóng. Thuật toán MCMC khám phá các phân phối hậu nghiệm nhiều chiều mà không thể liệt kê hết.

Mọi hệ thống AI tạo sinh đều là một hệ thống lấy mẫu. Chiến lược lấy mẫu quyết định chất lượng, độ đa dạng và khả năng kiểm soát của đầu ra. Bài học này xây dựng mọi phương pháp lấy mẫu lớn từ đầu, bắt đầu từ số ngẫu nhiên đều và kết thúc bằng những kỹ thuật làm nền tảng cho các LLM và mô hình tạo sinh hiện đại.

## Khái niệm

### Vì sao lấy mẫu quan trọng

Lấy mẫu xuất hiện trong bốn vai trò cơ bản trên AI và học máy:

**Tạo sinh.** Mô hình ngôn ngữ, mô hình khuếch tán và GAN đều tạo đầu ra bằng lấy mẫu. Thuật toán lấy mẫu trực tiếp kiểm soát tính sáng tạo, tính mạch lạc và độ đa dạng. Nhiệt độ, top-k và lấy mẫu hạt nhân là những nút vặn mà kỹ sư xoay hằng ngày.

**Huấn luyện.** Hạ gradient ngẫu nhiên lấy mẫu các mini-batch. Dropout lấy mẫu nơ-ron để vô hiệu hóa. Tăng cường dữ liệu lấy mẫu các phép biến đổi ngẫu nhiên. Lấy mẫu theo tầm quan trọng đánh lại trọng số các mẫu để giảm phương sai gradient trong học tăng cường (PPO, TRPO).

**Ước lượng.** Nhiều đại lượng trong ML không có lời giải dạng đóng. Kỳ vọng của tổn thất trên phân phối dữ liệu, hàm phân vùng của mô hình dựa trên năng lượng, bằng chứng trong suy luận Bayes. Ước lượng Monte Carlo xấp xỉ tất cả những điều này bằng cách lấy trung bình trên các mẫu.

**Khám phá.** Thuật toán MCMC khám phá phân phối hậu nghiệm trong suy luận Bayes. Chiến lược tiến hóa lấy mẫu các nhiễu tham số. Thompson sampling cân bằng giữa khám phá và khai thác trong bài toán bandit.

Thách thức cốt lõi: bạn chỉ có thể lấy mẫu trực tiếp từ các phân phối đơn giản (đều, chuẩn). Với mọi thứ khác, bạn cần một phương pháp biến các mẫu đơn giản thành mẫu từ phân phối đích.

### Lấy mẫu đều ngẫu nhiên

Mọi phương pháp lấy mẫu đều bắt đầu từ đây. Bộ sinh số ngẫu nhiên đều tạo ra các giá trị trong $[0, 1)$ sao cho mọi khoảng con có độ dài bằng nhau đều có xác suất bằng nhau.

```
U ~ Uniform(0, 1)

P(a <= U <= b) = b - a    for 0 <= a <= b <= 1

Properties:
  E[U] = 0.5
  Var(U) = 1/12
```

Để lấy mẫu đều từ một tập rời rạc gồm $n $ phần tử, sinh $ U $ và trả về $\lfloor n U \rfloor $. Để lấy mẫu từ một miền liên tục $[a, b]$, tính $ a + (b - a) U$.

Ý tưởng chính: một số ngẫu nhiên đều duy nhất chứa đúng lượng ngẫu nhiên cần thiết để tạo ra một mẫu từ bất kỳ phân phối nào. Bí quyết là tìm phép biến đổi đúng.

### Phương pháp CDF nghịch đảo (lấy mẫu biến đổi nghịch đảo)

Hàm phân phối tích lũy (CDF) ánh xạ các giá trị thành xác suất:

```
F(x) = P(X <= x)

Properties:
  F is non-decreasing
  F(-inf) = 0
  F(+inf) = 1
  F maps the real line to [0, 1]
```

CDF nghịch đảo ánh xạ xác suất trở lại thành giá trị. Nếu $U \sim \text{Uniform}(0, 1)$, thì $ X = F^{-1}(U)$ tuân theo phân phối đích.

```
Algorithm:
  1. Generate u ~ Uniform(0, 1)
  2. Return F_inverse(u)

Why it works:
  P(X <= x) = P(F_inverse(U) <= x) = P(U <= F(x)) = F(x)
```

**Ví dụ với phân phối mũ:**

```
PDF: f(x) = lambda * exp(-lambda * x),   x >= 0
CDF: F(x) = 1 - exp(-lambda * x)

Solve F(x) = u for x:
  u = 1 - exp(-lambda * x)
  exp(-lambda * x) = 1 - u
  x = -ln(1 - u) / lambda

Since (1 - U) and U have the same distribution:
  x = -ln(u) / lambda
```

Phương pháp này hoạt động hoàn hảo khi bạn có thể viết $F^{-1}$ dưới dạng đóng. Với phân phối chuẩn, không có CDF nghịch đảo dạng đóng, nên ta dùng các phương pháp khác (Box-Muller, hoặc xấp xỉ số).

**Phiên bản rời rạc:** Với phân phối rời rạc, dựng CDF dưới dạng tổng tích lũy, sinh $U $, rồi tìm chỉ số đầu tiên mà tổng tích lũy vượt quá $ U$. Đây là cách `sample_categorical` hoạt động trong bài 06.

### Lấy mẫu loại bỏ

Khi bạn không thể đảo ngược CDF nhưng có thể tính giá trị PDF đích sai khác một hằng số, lấy mẫu loại bỏ sẽ hoạt động.

```
Target distribution: p(x)  (can evaluate, possibly unnormalized)
Proposal distribution: q(x)  (can sample from)
Bound: M such that p(x) <= M * q(x) for all x

Algorithm:
  1. Sample x ~ q(x)
  2. Sample u ~ Uniform(0, 1)
  3. If u < p(x) / (M * q(x)), accept x
  4. Otherwise, reject and go to step 1

Acceptance rate = Z/M, where Z is the integral of p(x)
                (Z = 1, so the rate is 1/M, when p is normalized)
```

Biên $M$ càng chặt thì tỷ lệ chấp nhận càng cao. Trong số chiều thấp (1-3), lấy mẫu loại bỏ hoạt động tốt. Trong số chiều cao, tỷ lệ chấp nhận giảm theo cấp số nhân vì phần lớn thể tích của phân phối đề xuất bị từ chối. Đây là lời nguyền số chiều đối với lấy mẫu loại bỏ.

**Ví dụ: lấy mẫu từ phân phối chuẩn bị cắt.** Dùng phân phối đề xuất đều trên miền bị cắt. Đường bao $M$ là giá trị cực đại của PDF chuẩn trên miền đó.

**Ví dụ: lấy mẫu từ nửa hình tròn.** Đề xuất đều trong hình chữ nhật bao quanh. Chấp nhận nếu điểm nằm trong nửa hình tròn. Đây là cách Monte Carlo tính $\pi $: tỷ lệ chấp nhận bằng tỷ số diện tích $\pi/4$.

### Lấy mẫu theo tầm quan trọng

Đôi khi bạn không cần các mẫu từ phân phối đích $p(x)$. Bạn cần ước lượng một kỳ vọng dưới $ p(x)$, và bạn có các mẫu từ một phân phối khác $ q(x)$.

```
Goal: estimate E_p[f(x)] = integral of f(x) * p(x) dx

Rewrite:
  E_p[f(x)] = integral of f(x) * (p(x)/q(x)) * q(x) dx
            = E_q[f(x) * w(x)]

where w(x) = p(x) / q(x)  are the importance weights.

Estimator:
  E_p[f(x)] ~ (1/N) * sum(f(x_i) * w(x_i))    where x_i ~ q(x)
```

Điều này rất quan trọng trong học tăng cường. Trong PPO (Proximal Policy Optimization), bạn thu thập quỹ đạo theo một chính sách cũ $\pi_{\text{old}}$ nhưng muốn tối ưu hóa một chính sách mới $\pi_{\text{new}}$. Trọng số tầm quan trọng là $\pi_{\text{new}}(a \mid s) / \pi_{\text{old}}(a \mid s)$. PPO cắt các trọng số này để ngăn chính sách mới lệch quá xa chính sách cũ.

Phương sai của ước lượng lấy mẫu theo tầm quan trọng phụ thuộc vào mức độ giống nhau giữa $q $ và $ p $. Nếu $ q $ rất khác $ p$, một vài mẫu nhận trọng số khổng lồ và chi phối ước lượng. Lấy mẫu theo tầm quan trọng tự chuẩn hóa chia cho tổng các trọng số để giảm vấn đề này:

```math
\mathbb{E}_p[f(x)] \approx \frac{\sum_i w_i \, f(x_i)}{\sum_i w_i}
```

### Ước lượng Monte Carlo

Ước lượng Monte Carlo xấp xỉ các tích phân bằng cách lấy trung bình trên các mẫu ngẫu nhiên. Luật số lớn bảo đảm sự hội tụ.

```
Goal: estimate I = integral of g(x) dx over domain D

Method:
  1. Sample x_1, ..., x_N uniformly from D
  2. I ~ (Volume of D / N) * sum(g(x_i))

Error: O(1 / sqrt(N))   regardless of dimension
```

Tốc độ sai số không phụ thuộc số chiều. Đây là lý do phương pháp Monte Carlo chiếm ưu thế trong không gian nhiều chiều, nơi tích phân dựa trên lưới là bất khả thi.

**Ước lượng pi:**

```
Sample (x, y) uniformly from [-1, 1] x [-1, 1]
Count how many fall inside the unit circle: x^2 + y^2 <= 1
pi ~ 4 * (count inside) / (total count)
```

**Ước lượng kỳ vọng:**

```
E[f(X)] ~ (1/N) * sum(f(x_i))    where x_i ~ p(x)

The sample mean converges to the true expectation.
Variance of the estimator = Var(f(X)) / N
```

### Mô phỏng chuỗi Markov (MCMC): Metropolis-Hastings

MCMC xây dựng một chuỗi Markov có phân phối dừng là phân phối đích $p(x)$. Sau đủ nhiều bước, các mẫu từ chuỗi là các mẫu (xấp xỉ) từ $ p(x)$.

```
Target: p(x)  (known up to a normalizing constant)
Proposal: q(x'|x)  (how to propose the next state given the current state)

Metropolis-Hastings algorithm:
  1. Start at some x_0
  2. For t = 1, 2, ..., T:
     a. Propose x' ~ q(x'|x_t)
     b. Compute acceptance ratio:
        alpha = [p(x') * q(x_t|x')] / [p(x_t) * q(x'|x_t)]
     c. Accept with probability min(1, alpha):
        - If u < alpha (u ~ Uniform(0,1)): x_{t+1} = x'
        - Otherwise: x_{t+1} = x_t
  3. Discard first B samples (burn-in)
  4. Return remaining samples
```

Với đề xuất đối xứng $(q(x' \mid x) = q(x \mid x'))$, tỷ số rút gọn thành $ p(x')/p(x)$. Đây là thuật toán Metropolis ban đầu.

**Vì sao nó hoạt động.** Quy tắc chấp nhận bảo đảm cân bằng chi tiết: xác suất đang ở $x $ và chuyển tới $ x'$ bằng xác suất đang ở $ x'$ và chuyển tới $ x $. Cân bằng chi tiết hàm ý $ p(x)$ là phân phối dừng của chuỗi.

**Lưu ý thực tế:**
- Burn-in: bỏ các mẫu đầu trước khi chuỗi đạt cân bằng
- Làm thưa: giữ mỗi mẫu thứ $k$ để giảm tự tương quan
- Thang đề xuất: quá nhỏ thì chuỗi di chuyển chậm (tỷ lệ chấp nhận cao, khám phá chậm); quá lớn thì phần lớn đề xuất bị từ chối (tỷ lệ chấp nhận thấp, kẹt tại chỗ)
- Tỷ lệ chấp nhận tối ưu cho đề xuất Gaussian trong không gian nhiều chiều là khoảng 0.234

### Lấy mẫu Gibbs

Lấy mẫu Gibbs là một trường hợp đặc biệt của MCMC cho phân phối nhiều biến. Thay vì đề xuất một bước đi ở tất cả các chiều cùng lúc, nó cập nhật từng biến một từ phân phối có điều kiện của biến đó.

```
Target: p(x_1, x_2, ..., x_d)

Algorithm:
  For each iteration t:
    Sample x_1^{t+1} ~ p(x_1 | x_2^t, x_3^t, ..., x_d^t)
    Sample x_2^{t+1} ~ p(x_2 | x_1^{t+1}, x_3^t, ..., x_d^t)
    ...
    Sample x_d^{t+1} ~ p(x_d | x_1^{t+1}, x_2^{t+1}, ..., x_{d-1}^{t+1})
```

Lấy mẫu Gibbs đòi hỏi bạn có thể lấy mẫu từ từng phân phối có điều kiện $p(x_i \mid x_{-i})$. Điều này dễ dàng với nhiều mô hình:
- Mạng Bayes: các điều kiện suy ra từ cấu trúc đồ thị
- Hỗn hợp Gaussian: các điều kiện là Gaussian
- Mô hình Ising: điều kiện của mỗi spin chỉ phụ thuộc các spin lân cận

Tỷ lệ chấp nhận luôn bằng 1 (mọi đề xuất đều được chấp nhận) vì lấy mẫu từ điều kiện chính xác tự động thỏa mãn cân bằng chi tiết.

**Hạn chế.** Khi các biến tương quan mạnh, lấy mẫu Gibbs trộn chậm vì việc cập nhật từng biến một không thể thực hiện các bước đi chéo lớn trong phân phối.

### Lấy mẫu theo nhiệt độ (dùng trong LLM)

Mô hình ngôn ngữ xuất ra logit $z_1, \ldots, z_V$ cho mỗi token trong từ vựng. Softmax chuyển chúng thành xác suất. Nhiệt độ định lại thang các logit trước softmax:

```
p_i = exp(z_i / T) / sum(exp(z_j / T))

T = 1.0: standard softmax (original distribution)
T -> 0:  argmax (deterministic, always picks highest logit)
T -> inf: uniform (all tokens equally likely)
T < 1.0: sharpens the distribution (more confident, less diverse)
T > 1.0: flattens the distribution (less confident, more diverse)
```

**Vì sao nó hoạt động.** Chia logit cho $T < 1 $ khuếch đại chênh lệch giữa các logit. Nếu $ z_1 = 2 $ và $ z_2 = 1 $, chia cho $ T = 0.5 $ cho $ z_1/T = 4 $ và $ z_2/T = 2$, làm khoảng cách rộng hơn. Sau softmax, token có logit cao nhất nhận phần xác suất lớn hơn nhiều.

**Trong thực tế:**
- $T = 0.0$: giải mã tham lam, tốt nhất cho hỏi đáp sự thật
- $T = 0.3\text{-}0.7$: hơi sáng tạo, tốt cho sinh mã
- $T = 0.7\text{-}1.0$: cân bằng, tốt cho hội thoại thông thường
- $T = 1.0\text{-}1.5$: viết sáng tạo, động não
- $T > 1.5$: ngày càng ngẫu nhiên, hiếm khi hữu ích

Nhiệt độ không thay đổi tập token có thể xuất hiện. Nó thay đổi khối lượng xác suất được phân bổ cho mỗi token.

### Lấy mẫu top-k

Lấy mẫu top-k giới hạn tập ứng viên vào $k$ token có xác suất cao nhất, sau đó chuẩn hóa lại và lấy mẫu từ tập bị giới hạn đó.

```
Algorithm:
  1. Compute softmax probabilities for all V tokens
  2. Sort tokens by probability (descending)
  3. Keep only the top k tokens
  4. Renormalize: p_i' = p_i / sum(p_j for j in top-k)
  5. Sample from the renormalized distribution

k = 1:  greedy decoding
k = V:  no filtering (standard sampling)
k = 40: typical setting, removes long tail of unlikely tokens
```

Top-k ngăn mô hình chọn các token cực kỳ khó xảy ra (lỗi gõ, vô nghĩa) nằm trong đuôi dài của phân phối từ vựng. Vấn đề: $k $ cố định bất kể ngữ cảnh. Khi mô hình tự tin (một token có xác suất 95%), $ k = 40 $ vẫn cho phép 39 lựa chọn thay thế. Khi mô hình không chắc (xác suất trải trên 1000 token), $ k = 40$ cắt bỏ các lựa chọn hợp lý.

### Lấy mẫu top-p (hạt nhân)

Lấy mẫu top-p điều chỉnh kích thước tập ứng viên một cách động. Thay vì giữ số token cố định, nó giữ tập token nhỏ nhất có xác suất tích lũy vượt quá $p$.

```
Algorithm:
  1. Compute softmax probabilities for all V tokens
  2. Sort tokens by probability (descending)
  3. Find smallest k such that sum of top-k probabilities >= p
  4. Keep only those k tokens
  5. Renormalize and sample

p = 0.9:  keeps tokens covering 90% of probability mass
p = 1.0:  no filtering
p = 0.1:  very restrictive, nearly greedy
```

Khi mô hình tự tin, lấy mẫu hạt nhân giữ ít token (có lẽ 2-3 token). Khi mô hình không chắc, nó giữ nhiều token (có lẽ 200). Hành vi thích ứng này là lý do lấy mẫu hạt nhân thường tạo văn bản tốt hơn top-k.

**Kết hợp phổ biến:**
- Nhiệt độ 0.7 + top-p 0.9: thiết lập đa dụng tốt
- Nhiệt độ 0.0 (tham lam): tốt nhất cho tác vụ tất định
- Nhiệt độ 1.0 + top-k 50: thiết lập trong bài báo gốc của Fan et al. (2018)

Có thể kết hợp top-k và top-p. Áp dụng top-k trước, rồi áp dụng top-p trên tập còn lại.

### Mẹo tái tham số hóa (dùng trong VAE)

Bộ tự mã hóa biến phân (VAE) học bằng cách mã hóa đầu vào thành một phân phối trong không gian ẩn, lấy mẫu từ phân phối đó, rồi giải mã mẫu trở lại. Vấn đề: bạn không thể lan truyền ngược qua phép lấy mẫu.

```
Standard sampling (not differentiable):
  z ~ N(mu, sigma^2)

  The randomness blocks gradient flow.
  d/d_mu [sample from N(mu, sigma^2)] = ???
```

Mẹo tái tham số hóa tách yếu tố ngẫu nhiên khỏi các tham số:

```
Reparameterized sampling:
  epsilon ~ N(0, 1)          (fixed random noise, no parameters)
  z = mu + sigma * epsilon   (deterministic function of parameters)

  Now z is a deterministic, differentiable function of mu and sigma.
  d(z)/d(mu) = 1
  d(z)/d(sigma) = epsilon

  Gradients flow through mu and sigma.
```

Điều này hoạt động vì $\mathcal{N}(\mu, \sigma^2)$ có cùng phân phối với $\mu + \sigma \cdot \mathcal{N}(0, 1)$. Ý tưởng chính: chuyển yếu tố ngẫu nhiên sang một nguồn không tham số ($\epsilon$), rồi biểu diễn mẫu như một phép biến đổi khả vi của các tham số.

**Trong vòng lặp huấn luyện VAE:**
1. Bộ mã hóa xuất ra $\mu $ và $\log(\sigma^2)$ cho mỗi đầu vào
2. Lấy mẫu $\epsilon \sim \mathcal{N}(0, 1)$
3. Tính $z = \mu + \sigma \epsilon$
4. Giải mã $z$ để tái tạo đầu vào
5. Lan truyền ngược qua các bước 4, 3, 2, 1 (khả thi vì bước 3 khả vi)

Nếu không có mẹo tái tham số hóa, VAE không thể huấn luyện bằng lan truyền ngược tiêu chuẩn. Chính ý tưởng này đã đưa VAE thành thực tế.

### Gumbel-Softmax (lấy mẫu phân loại khả vi)

Mẹo tái tham số hóa hoạt động với các phân phối liên tục (Gaussian). Với phân phối phân loại rời rạc, ta cần cách tiếp cận khác. Gumbel-Softmax cung cấp một xấp xỉ khả vi cho lấy mẫu phân loại.

**Mẹo Gumbel-Max (không khả vi):**

```
To sample from a categorical distribution with log-probabilities log(p_1), ..., log(p_k):
  1. Sample g_i ~ Gumbel(0, 1) for each category
     (g = -log(-log(u)), where u ~ Uniform(0, 1))
  2. Return argmax(log(p_i) + g_i)

This produces exact categorical samples.
```

**Gumbel-Softmax (xấp xỉ khả vi):**

```
Replace the hard argmax with a soft softmax:
  y_i = exp((log(p_i) + g_i) / tau) / sum(exp((log(p_j) + g_j) / tau))

tau (temperature) controls the approximation:
  tau -> 0:  approaches a one-hot vector (hard categorical)
  tau -> inf: approaches uniform (1/k, 1/k, ..., 1/k)
  tau = 1.0: soft approximation
```

Gumbel-Softmax tạo ra một nới lỏng liên tục của một mẫu rời rạc. Đầu ra là một vector xác suất (one-hot mềm) thay vì one-hot cứng. Gradient chảy qua softmax. Trong lượt truyền xuôi khi huấn luyện, bạn có thể dùng bộ ước lượng "xuyên thẳng": dùng argmax cứng cho lượt truyền xuôi nhưng dùng gradient mềm của Gumbel-Softmax cho lượt truyền ngược.

**Ứng dụng:**
- Biến ẩn rời rạc trong VAE
- Tìm kiếm kiến trúc nơ-ron (chọn các phép toán rời rạc)
- Cơ chế chú ý cứng
- Học tăng cường với hành động rời rạc

### Lấy mẫu phân tầng

Lấy mẫu Monte Carlo tiêu chuẩn có thể để lại khoảng trống trong không gian mẫu do tình cờ. Lấy mẫu phân tầng buộc phủ đều bằng cách chia không gian thành các tầng và lấy mẫu từ mỗi tầng.

```
Standard Monte Carlo:
  Sample N points uniformly from [0, 1]
  Some regions may have clusters, others gaps

Stratified sampling:
  Divide [0, 1] into N equal strata: [0, 1/N), [1/N, 2/N), ..., [(N-1)/N, 1)
  Sample one point uniformly within each stratum
  x_i = (i + u_i) / N   where u_i ~ Uniform(0, 1),  i = 0, ..., N-1
```

Lấy mẫu phân tầng luôn có phương sai nhỏ hơn hoặc bằng so với Monte Carlo tiêu chuẩn:

```
Var(stratified) <= Var(standard Monte Carlo)

The improvement is largest when f(x) varies smoothly.
For piecewise-constant functions, stratified sampling is exact.
```

**Ứng dụng:**
- Tích phân số (quasi-Monte Carlo)
- Chia tập dữ liệu huấn luyện (bảo đảm cân bằng lớp trong mỗi fold)
- Lấy mẫu theo tầm quan trọng kết hợp phân tầng (kết hợp cả hai kỹ thuật)
- NeRF (Trường bức xạ nơ-ron) dùng lấy mẫu phân tầng dọc theo các tia camera

### Liên hệ với mô hình khuếch tán

Mô hình khuếch tán tạo ảnh qua một quá trình lấy mẫu. Quá trình xuôi thêm nhiễu Gaussian vào ảnh qua $T$ bước cho đến khi nó thành nhiễu thuần. Quá trình ngược học cách khử nhiễu, khôi phục ảnh gốc từng bước một.

```
Forward process (known):
  x_t = sqrt(alpha_t) * x_{t-1} + sqrt(1 - alpha_t) * epsilon
  where epsilon ~ N(0, I)

  After T steps: x_T ~ N(0, I)  (pure noise)

Reverse process (learned):
  x_{t-1} = (1/sqrt(alpha_t)) * (x_t - (1 - alpha_t)/sqrt(1 - alpha_bar_t) * epsilon_theta(x_t, t)) + sigma_t * z
  where z ~ N(0, I)

  Each denoising step is a sampling step.
```

Liên hệ với các phương pháp trong bài học này:
- Mỗi bước khử nhiễu dùng mẹo tái tham số hóa (lấy mẫu nhiễu, áp dụng phép biến đổi tất định)
- Lịch nhiễu $\lbrace \alpha_t \rbrace$ điều khiển một dạng ủ nhiệt (temperature annealing)
- Huấn luyện dùng ước lượng Monte Carlo để xấp xỉ ELBO (cận dưới bằng chứng)
- Lấy mẫu tuần tự trong mô hình khuếch tán là một chuỗi Markov (mỗi bước chỉ phụ thuộc trạng thái hiện tại)

Toàn bộ quá trình tạo ảnh là lấy mẫu lặp: bắt đầu từ nhiễu, và ở mỗi bước, lấy mẫu một phiên bản ít nhiễu hơn một chút, điều kiện hóa theo mô hình khử nhiễu đã học.

![Monte Carlo xấp xỉ π bằng tỉ lệ mẫu nằm trong phần tư hình tròn.](assets/monte-carlo-pi.png)

*Monte Carlo xấp xỉ π bằng tỉ lệ mẫu nằm trong phần tư hình tròn.*

## Thực hành

### Bước 1: Lấy mẫu đều và CDF nghịch đảo

```python
import math
import random

def sample_uniform(a, b):
    return a + (b - a) * random.random()

def sample_exponential_inverse_cdf(lam):
    u = random.random()
    return -math.log(u) / lam
```

Sinh 10.000 mẫu mũ và kiểm chứng giá trị trung bình là $1/\lambda$.

### Bước 2: Lấy mẫu loại bỏ

```python
def rejection_sample(target_pdf, proposal_sample, proposal_pdf, M):
    while True:
        x = proposal_sample()
        u = random.random()
        if u < target_pdf(x) / (M * proposal_pdf(x)):
            return x
```

Dùng lấy mẫu loại bỏ để rút mẫu từ phân phối chuẩn bị cắt. Kiểm chứng hình dạng bằng biểu đồ tần suất của các mẫu.

### Bước 3: Lấy mẫu theo tầm quan trọng

```python
def importance_sampling_estimate(f, target_pdf, proposal_pdf, proposal_sample, n):
    total = 0
    for _ in range(n):
        x = proposal_sample()
        w = target_pdf(x) / proposal_pdf(x)
        total += f(x) * w
    return total / n
```

Ước lượng $\mathbb{E}[X^2]$ dưới phân phối chuẩn bằng một phân phối đề xuất đều. So sánh với đáp án đã biết ($\mu^2 + \sigma^2$).

### Bước 4: Ước lượng pi bằng Monte Carlo

```python
def monte_carlo_pi(n):
    inside = 0
    for _ in range(n):
        x = random.uniform(-1, 1)
        y = random.uniform(-1, 1)
        if x*x + y*y <= 1:
            inside += 1
    return 4 * inside / n
```

### Bước 5: Metropolis-Hastings MCMC

```python
def metropolis_hastings(target_log_pdf, proposal_sample, proposal_log_pdf, x0, n_samples, burn_in):
    samples = []
    x = x0
    for i in range(n_samples + burn_in):
        x_new = proposal_sample(x)
        log_alpha = (target_log_pdf(x_new) + proposal_log_pdf(x, x_new)
                     - target_log_pdf(x) - proposal_log_pdf(x_new, x))
        if math.log(random.random()) < log_alpha:
            x = x_new
        if i >= burn_in:
            samples.append(x)
    return samples
```

Lấy mẫu từ một phân phối lưỡng đỉnh (hỗn hợp hai Gaussian). Trực quan hóa quỹ đạo của chuỗi.

### Bước 6: Lấy mẫu Gibbs

```python
def gibbs_sampling_2d(conditional_x_given_y, conditional_y_given_x, x0, y0, n_samples, burn_in):
    x, y = x0, y0
    samples = []
    for i in range(n_samples + burn_in):
        x = conditional_x_given_y(y)
        y = conditional_y_given_x(x)
        if i >= burn_in:
            samples.append((x, y))
    return samples
```

### Bước 7: Lấy mẫu theo nhiệt độ

```python
def softmax(logits):
    max_l = max(logits)
    exps = [math.exp(z - max_l) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def temperature_sample(logits, temperature):
    scaled = [z / temperature for z in logits]
    probs = softmax(scaled)
    return sample_from_probs(probs)
```

Cho thấy nhiệt độ thay đổi phân phối đầu ra như thế nào với một tập logit token.

### Bước 8: Lấy mẫu top-k và top-p

```python
def top_k_sample(logits, k):
    indexed = sorted(enumerate(logits), key=lambda x: -x[1])
    top = indexed[:k]
    top_logits = [l for _, l in top]
    probs = softmax(top_logits)
    idx = sample_from_probs(probs)
    return top[idx][0]

def top_p_sample(logits, p):
    probs = softmax(logits)
    indexed = sorted(enumerate(probs), key=lambda x: -x[1])
    cumsum = 0
    selected = []
    for token_idx, prob in indexed:
        cumsum += prob
        selected.append((token_idx, prob))
        if cumsum >= p:
            break
    sel_probs = [pr for _, pr in selected]
    total = sum(sel_probs)
    sel_probs = [pr / total for pr in sel_probs]
    idx = sample_from_probs(sel_probs)
    return selected[idx][0]
```

### Bước 9: Mẹo tái tham số hóa

```python
def reparam_sample(mu, sigma):
    epsilon = random.gauss(0, 1)
    return mu + sigma * epsilon

def reparam_gradient(mu, sigma, epsilon):
    dz_dmu = 1.0
    dz_dsigma = epsilon
    return dz_dmu, dz_dsigma
```

Chứng minh gradient chảy qua mẫu được tái tham số hóa nhưng không chảy qua lấy mẫu trực tiếp.

### Bước 10: Gumbel-Softmax

```python
def gumbel_sample():
    u = random.random()
    return -math.log(-math.log(u))

def gumbel_softmax(logits, temperature):
    gumbels = [math.log(p) + gumbel_sample() for p in logits]
    return softmax([g / temperature for g in gumbels])
```

Cho thấy nhiệt độ giảm dần làm đầu ra tiến tới một vector one-hot.

Các cài đặt đầy đủ với tất cả hình trực quan hóa nằm trong `code/sampling.py`.

## Áp dụng

Với NumPy và SciPy, các phiên bản thư viện:

```python
import numpy as np

rng = np.random.default_rng(42)

exponential_samples = rng.exponential(scale=2.0, size=10000)
print(f"Exponential mean: {exponential_samples.mean():.4f} (expected 2.0)")

from scipy import stats
normal = stats.norm(loc=0, scale=1)
print(f"CDF at 1.96: {normal.cdf(1.96):.4f}")
print(f"Inverse CDF at 0.975: {normal.ppf(0.975):.4f}")

logits = np.array([2.0, 1.0, 0.5, 0.1, -1.0])
temperature = 0.7
scaled = logits / temperature
probs = np.exp(scaled - scaled.max()) / np.exp(scaled - scaled.max()).sum()
token = rng.choice(len(logits), p=probs)
print(f"Sampled token index: {token}")
```

Với MCMC ở quy mô lớn, dùng các thư viện chuyên dụng:
- PyMC: mô hình Bayes đầy đủ với NUTS (HMC thích ứng)
- emcee: bộ lấy mẫu MCMC dạng tập hợp
- NumPyro/JAX: MCMC tăng tốc GPU

Bạn đã tự xây dựng những thứ này từ đầu. Giờ bạn biết các lời gọi thư viện đang làm gì.

## Bài tập

1. Cài đặt lấy mẫu CDF nghịch đảo cho phân phối Cauchy. CDF là $F(x) = 0.5 + \arctan(x)/\pi$. Sinh 10.000 mẫu và vẽ biểu đồ tần suất so với PDF thật. Chú ý đuôi nặng (các giá trị cực đoan xa tâm).

2. Dùng lấy mẫu loại bỏ để sinh mẫu từ phân phối Beta(2, 5) với đề xuất Uniform(0, 1). Vẽ các mẫu được chấp nhận so với PDF Beta thật. Tỷ lệ chấp nhận lý thuyết là bao nhiêu?

3. Ước lượng tích phân của $\sin(x)$ từ 0 đến $\pi $ bằng Monte Carlo với 1.000, 10.000 và 100.000 mẫu. So sánh sai số ở từng mức. Kiểm chứng sai số giảm theo $ O(1/\sqrt{N})$.

4. Cài đặt Metropolis-Hastings để lấy mẫu từ phân phối 2D $p(x, y)$ tỷ lệ với $\exp(-(x^2 y^2 + x^2 + y^2 - 8x - 8y) / 2)$. Vẽ các mẫu và quỹ đạo của chuỗi. Thử nghiệm với các độ lệch chuẩn đề xuất khác nhau.

5. Xây dựng bản demo sinh văn bản hoàn chỉnh: với từ vựng 10 từ và logit cho sẵn, sinh chuỗi 20 token bằng (a) tham lam, (b) nhiệt độ 0.7, (c) top-k 3, (d) top-p 0.9. So sánh độ đa dạng của đầu ra qua 5 lần chạy.

### Gợi ý

**Bài tập 1.** Giải $u = F(x)$ để tìm $ x $, cho $ x = \tan(\pi(u - 0.5))$. Kiểm tra trung vị của mẫu gần 0 và khoảng 6% số mẫu có $\lvert x \rvert > 10 $, tức là $ 1 - (2/\pi)\arctan(10)$.

**Bài tập 2.** Mật độ Beta(2, 5) là $30x(1-x)^4 $. Tìm giá trị lớn nhất của nó tại mode $ x = 1/5 $ và dùng giá trị đó làm $ M$ trong `rejection_sample`. Tỷ lệ chấp nhận lý thuyết là $1/M$, nên hãy so sánh với tỷ lệ các đề xuất mà bạn chấp nhận.

**Bài tập 3.** Giá trị chính xác là 2. Gọi `monte_carlo_integral(math.sin, 0, math.pi, n)` với từng $n $ và lặp mỗi lần với nhiều seed. Khi $ n $ tăng gấp 10, sai số trung bình nên giảm khoảng $\sqrt{10} \approx 3.2$ lần.

**Bài tập 4.** Viết log của mục tiêu, là $-(x^2 y^2 + x^2 + y^2 - 8x - 8y)/2$, và truyền vào `metropolis_hastings_2d`. Ghi lại tỷ lệ chấp nhận cho mỗi độ lệch chuẩn đề xuất: giá trị rất nhỏ chấp nhận gần như mọi bước nhưng di chuyển chậm, còn giá trị rất lớn từ chối gần như mọi bước.

**Bài tập 5.** Giải mã tham lam chọn chỉ số của logit lớn nhất ở mỗi bước. Dùng `temperature_sample`, `top_k_sample` và `top_p_sample` cho ba phương pháp còn lại. Tham lam phải cho cùng chuỗi trong cả 5 lần chạy, nên hãy đếm số chuỗi khác nhau cho mỗi phương pháp để đo độ đa dạng.

## Thuật ngữ

| Thuật ngữ | Cách nói phổ biến | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Lấy mẫu | "Rút giá trị ngẫu nhiên" | Sinh giá trị theo một phân phối xác suất. Cơ chế đằng sau mọi AI tạo sinh |
| Phân phối đều | "Mọi giá trị đều như nhau" | Mỗi giá trị trong $[a, b]$ có mật độ xác suất bằng nhau $ 1/(b-a)$. Điểm khởi đầu cho mọi phương pháp lấy mẫu |
| CDF nghịch đảo | "Biến đổi xác suất" | $F^{-1}(U)$ chuyển một mẫu đều thành mẫu từ bất kỳ phân phối nào có CDF đã biết. Chính xác và hiệu quả |
| Lấy mẫu loại bỏ | "Đề xuất rồi chấp nhận/từ chối" | Sinh từ một đề xuất đơn giản, chấp nhận với xác suất tỷ lệ với tỷ số đích/đề xuất. Chính xác nhưng lãng phí mẫu |
| Lấy mẫu theo tầm quan trọng | "Đánh lại trọng số mẫu" | Ước lượng kỳ vọng dưới $p(x)$ bằng mẫu từ $ q(x)$ và gán trọng số $ p(x)/q(x)$ cho từng mẫu. Cốt lõi của PPO trong RL |
| Monte Carlo | "Lấy trung bình mẫu ngẫu nhiên" | Xấp xỉ tích phân bằng trung bình mẫu. Sai số $O(1/\sqrt{N})$ bất kể số chiều |
| MCMC | "Bước đi ngẫu nhiên hội tụ" | Xây dựng chuỗi Markov có phân phối dừng là phân phối đích. Metropolis-Hastings là thuật toán nền tảng |
| Metropolis-Hastings | "Chấp nhận hướng lên, đôi khi hướng xuống" | Đề xuất bước đi, chấp nhận dựa trên tỷ số mật độ. Cân bằng chi tiết bảo đảm hội tụ tới phân phối đích |
| Lấy mẫu Gibbs | "Mỗi lần một biến" | Cập nhật từng biến từ phân phối có điều kiện của nó, giữ cố định các biến khác. Tỷ lệ chấp nhận 100% |
| Nhiệt độ | "Nút vặn độ tự tin" | Chia logit cho $T $ trước softmax. $ T<1 $ làm sắc (tự tin hơn), $ T>1$ làm phẳng (đa dạng hơn) |
| Lấy mẫu top-k | "Giữ $k $ tốt nhất" | Đặt về 0 mọi token trừ $ k$ token có xác suất cao nhất, chuẩn hóa lại, lấy mẫu. Kích thước tập ứng viên cố định |
| Lấy mẫu hạt nhân (top-p) | "Giữ các token có khả năng" | Giữ tập token nhỏ nhất có xác suất tích lũy vượt quá $p$. Kích thước tập ứng viên thích ứng |
| Mẹo tái tham số hóa | "Đưa ngẫu nhiên ra ngoài" | Viết $z = \mu + \sigma \epsilon $ với $\epsilon \sim \mathcal{N}(0,1)$. Làm cho lấy mẫu khả vi. Thiết yếu để huấn luyện VAE |
| Gumbel-Softmax | "Lấy mẫu phân loại mềm" | Xấp xỉ khả vi cho lấy mẫu phân loại dùng nhiễu Gumbel + softmax với nhiệt độ |
| Lấy mẫu phân tầng | "Buộc phủ đều" | Chia không gian mẫu thành các tầng, lấy mẫu từ mỗi tầng. Luôn có phương sai thấp hơn Monte Carlo thường |
| Burn-in | "Giai đoạn khởi động" | Các mẫu MCMC đầu tiên bị bỏ trước khi chuỗi đạt phân phối dừng |
| Cân bằng chi tiết | "Điều kiện thuận nghịch" | $p(x) T(x \to y) = p(y) T(y \to x)$. Điều kiện đủ để $ p$ là phân phối dừng của chuỗi Markov |
| Lấy mẫu khuếch tán | "Khử nhiễu lặp" | Sinh dữ liệu bằng cách bắt đầu từ nhiễu và áp dụng các bước khử nhiễu đã học. Mỗi bước là một phép lấy mẫu có điều kiện |

## Đọc thêm

- [Holbrook (2023): The Metropolis-Hastings Algorithm](https://arxiv.org/abs/2304.07010) - hướng dẫn chi tiết về cơ sở MCMC
- [Jang, Gu, Poole (2017): Categorical Reparameterization with Gumbel-Softmax](https://arxiv.org/abs/1611.01144) - bài báo gốc về Gumbel-Softmax
- [Holtzman et al. (2020): The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751) - bài báo lấy mẫu hạt nhân (top-p)
- [Kingma & Welling (2014): Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) - bài báo VAE giới thiệu mẹo tái tham số hóa
- [Ho, Jain, Abbeel (2020): Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) - DDPM kết nối lấy mẫu với tạo ảnh

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/statistics-for-ml) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/linear-systems)
