---
schema: 1
id: time-series
legacyId: phase-02-ml-fundamentals/15-time-series
title: Cơ sở chuỗi thời gian
order: 15
numLabel: "15"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 02, bài 01–09
summary: Thành tích quá khứ có dự đoán được kết quả tương lai -- miễn là bạn
  kiểm tra tính dừng trước.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/15-time-series/docs/en.md
---

## Mục tiêu học tập

- Phân tách chuỗi thời gian thành xu hướng, mùa vụ và phần dư, rồi kiểm tra tính dừng.
- Cài đặt đặc trưng trễ và thống kê trượt để chuyển chuỗi thời gian thành bài toán học có giám sát *(chú thích: học từ dữ liệu có nhãn đáp án)*.
- Xây dựng khung xác thực tiến dần để ngăn dữ liệu tương lai rò rỉ vào huấn luyện.
- Giải thích vì sao chia ngẫu nhiên tập huấn luyện/kiểm thử không hợp lệ với chuỗi thời gian và minh họa khoảng cách hiệu năng so với chia theo thời gian đúng cách.

## Vấn đề

Bạn có dữ liệu được sắp theo thời gian. Doanh số theo ngày, nhiệt độ theo giờ, mức dùng CPU theo phút, giá cổ phiếu theo tuần. Bạn muốn dự đoán giá trị tiếp theo, tuần tới, quý tới.

Bạn chạm vào bộ công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* ML quen thuộc: chia ngẫu nhiên tập huấn luyện/kiểm thử, kiểm định chéo, ma trận *(chú thích: bảng số xếp theo hàng và cột)* đặc trưng vào, dự đoán ra. Mọi bước đều sai.

Chuỗi thời gian phá vỡ các giả định mà ML tiêu chuẩn dựa vào. Các mẫu không độc lập -- nhiệt độ hôm nay phụ thuộc nhiệt độ hôm qua. Chia ngẫu nhiên làm rò rỉ thông tin tương lai vào quá khứ. Những đặc trưng trông tuyệt vời khi backtest lại thất bại trong thực tế vì chúng dựa vào các mẫu thay đổi theo thời gian.

Một mô hình đạt 95% accuracy với kiểm định chéo ngẫu nhiên có thể chỉ đạt 55% với đánh giá đúng theo thời gian. Khác biệt này không phải chuyện kỹ thuật vụn vặt. Đó là khác biệt giữa một mô hình chạy tốt trên giấy và một mô hình chạy tốt trong thực tế.

Bài này bao phủ phần nền tảng: điều gì làm dữ liệu thời gian khác biệt, cách đánh giá mô hình một cách trung thực, và cách biến chuỗi thời gian thành các đặc trưng mà mô hình ML tiêu chuẩn có thể dùng.

## Khái niệm

### Điều gì làm cho chuỗi thời gian khác biệt

ML tiêu chuẩn giả định i.i.d. -- độc lập và phân phối giống nhau. Mỗi mẫu được rút ra từ cùng một phân phối, độc lập với các mẫu khác. Chuỗi thời gian vi phạm cả hai:

- **Không độc lập.** Giá cổ phiếu hôm nay phụ thuộc vào giá hôm qua. Doanh số tuần này tương quan với doanh số tuần trước.
- **Không cùng phân phối.** Phân phối thay đổi theo thời gian. Doanh số tháng 12 trông khác với doanh số tháng 3.

Những vi phạm này không hề nhỏ. Chúng thay đổi cách bạn xây dựng đặc trưng, cách bạn đánh giá mô hình và thuật toán nào hoạt động.

```mermaid
flowchart LR
    subgraph IID["ML tiêu chuẩn (i.i.d.)"]
        direction TB
        S1["Mẫu 1"] ~~~ S2["Mẫu 2"]
        S2 ~~~ S3["Mẫu 3"]
    end
    subgraph TS["Chuỗi thời gian (không i.i.d.)"]
        direction LR
        T1["t = 1"] --> T2["t = 2"]
        T2 --> T3["t = 3"]
        T3 --> T4["t = 4"]
    end
```

Trong ML tiêu chuẩn, các mẫu có thể hoán đổi cho nhau. Xáo trộn chúng không thay đổi gì. Trong chuỗi thời gian, thứ tự là tất cả. Xáo trộn phá hủy tín hiệu.

### Các thành phần của chuỗi thời gian

Mỗi chuỗi thời gian là sự kết hợp của:

```mermaid
flowchart TD
    A["Chuỗi quan sát"] --> B["Xu hướng"]
    A --> C["Mùa vụ"]
    A --> D["Phần dư/nhiễu"]

    B --> E["Hướng dài hạn: tăng, giảm, đi ngang"]
    C --> F["Mẫu lặp lại: ngày, tuần, năm"]
    D --> G["Biến thiên ngẫu nhiên sau khi loại xu hướng và mùa vụ"]
```

- **Xu hướng:** Hướng dài hạn. Doanh thu tăng 10% mỗi năm. Nhiệt độ toàn cầu tăng.
- **Mùa vụ:** Mẫu lặp lại theo các khoảng cố định. Doanh số bán lẻ tăng vọt vào tháng 12. Mức dùng điều hòa đạt đỉnh vào tháng 7.
- **Phần dư:** Phần còn lại sau khi loại xu hướng và mùa vụ. Nếu phần dư trông như nhiễu trắng, phép phân tách đã nắm được tín hiệu.

### Tính dừng

Một chuỗi thời gian là **dừng** (stationary) nếu các tính chất thống kê của nó (trung bình, phương sai, tự tương quan) không thay đổi theo thời gian. Hầu hết các phương pháp dự báo đều giả định tính dừng.

**Vì sao điều này quan trọng:** Một chuỗi không dừng có trung bình trôi. Một mô hình huấn luyện trên dữ liệu tháng Một đã học một trung bình khác với trung bình mà tháng Hai sẽ thể hiện. Nó sẽ sai một cách có hệ thống.

**Cách kiểm tra:** Tính trung bình trượt và độ lệch chuẩn trượt trên các cửa sổ. Nếu chúng trôi, chuỗi không dừng.

**Cách khắc phục:** Sai phân. Thay vì mô hình hóa các giá trị thô, hãy mô hình hóa sự thay đổi giữa các giá trị liên tiếp:

$$
\text{diff}[t] = \text{value}[t] - \text{value}[t-1]
$$

Nếu một vòng sai phân không làm chuỗi trở nên dừng, hãy áp dụng nó một lần nữa (sai phân bậc hai). Hầu hết các chuỗi thực tế cần nhiều nhất hai vòng.

**Ví dụ:**

Chuỗi gốc: [100, 102, 106, 112, 120]
Sai phân bậc một: [2, 4, 6, 8] (vẫn có xu hướng tăng)
Sai phân bậc hai: [2, 2, 2] (hằng số -- dừng)

Chuỗi gốc có xu hướng bậc hai. Sai phân bậc một biến nó thành xu hướng tuyến tính. Sai phân bậc hai làm nó phẳng đi. Trong thực tế, bạn hiếm khi cần hơn hai vòng.

**Kiểm định chính thức:** Kiểm định Augmented Dickey-Fuller (ADF) là kiểm định thống kê chuẩn cho tính dừng. Giả thuyết không là "chuỗi không dừng". Giá trị p dưới 0.05 nghĩa là bạn có thể bác bỏ giả thuyết không và kết luận chuỗi dừng. Chúng ta không tự cài đặt ADF từ đầu (nó cần các bảng phân phối tiệm cận), nhưng cách tiếp cận thống kê trượt trong mã của chúng ta cho một cách kiểm tra trực quan thực tế.

### Tự tương quan

Tự tương quan đo mức độ một giá trị tại thời điểm $t $ tương quan với giá trị tại thời điểm $ t-k $ ($ k $ bước trong quá khứ). Hàm tự tương quan (ACF) vẽ tương quan này cho mỗi độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* $ k$.

**ACF cho bạn biết:**
- Chuỗi "nhớ" xa tới đâu. Nếu ACF giảm về 0 sau độ trễ 5, các giá trị cách hơn 5 bước là không liên quan.
- Có tính mùa vụ hay không. Nếu ACF tăng vọt ở độ trễ 12 (dữ liệu hàng tháng), có tính mùa vụ hàng năm.
- Cần tạo bao nhiêu đặc trưng trễ. Dùng các độ trễ tới khi ACF trở nên không đáng kể.

**PACF (Partial Autocorrelation Function -- hàm tự tương quan riêng)** loại bỏ các tương quan gián tiếp. Nếu hôm nay tương quan với 3 ngày trước chỉ vì cả hai đều tương quan với hôm qua, PACF ở độ trễ 3 sẽ bằng 0 còn ACF ở độ trễ 3 sẽ không.

### Đặc trưng trễ: Chuyển chuỗi thời gian thành học có giám sát

Các mô hình ML tiêu chuẩn cần ma trận đặc trưng X và mục tiêu y. Chuỗi thời gian cho bạn một cột giá trị duy nhất. Cây cầu nối là đặc trưng trễ.

Lấy chuỗi [10, 12, 14, 13, 15] và tạo đặc trưng trễ bậc 1 và bậc 2:

| lag_2 | lag_1 | target |
|-------|-------|--------|
| 10    | 12    | 14     |
| 12    | 14    | 13     |
| 14    | 13    | 15     |

Bây giờ bạn có một bài toán hồi quy tiêu chuẩn. Bất kỳ mô hình ML nào (hồi quy tuyến tính, rừng ngẫu nhiên, tăng cường gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*) đều có thể dự đoán mục tiêu từ các độ trễ.

Các đặc trưng bổ sung bạn có thể thiết kế:
- **Thống kê trượt:** trung bình, std, min, max trên $k$ giá trị cuối cùng
- **Đặc trưng lịch:** ngày trong tuần, tháng, is_holiday, is_weekend
- **Giá trị sai phân:** thay đổi so với bước trước
- **Thống kê mở rộng:** trung bình tích lũy, tổng tích lũy
- **Đặc trưng tỷ lệ:** giá trị hiện tại / trung bình trượt (cách xa trung bình gần đây bao nhiêu)
- **Đặc trưng tương tác:** lag_1 * day_of_week (ảnh hưởng của ngày trong tuần tới động lượng)

**Bao nhiêu độ trễ?** Dùng hàm tự tương quan. Nếu ACF có ý nghĩa tới độ trễ 10, hãy dùng ít nhất 10 độ trễ. Nếu có tính mùa vụ hàng tuần, hãy bao gồm độ trễ 7 (và có thể cả 14). Nhiều độ trễ hơn cho mô hình nhiều lịch sử hơn nhưng cũng có nhiều đặc trưng hơn để khớp, làm tăng nguy cơ quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.

**Bẫy căn chỉnh mục tiêu.** Khi tạo đặc trưng trễ, mục tiêu phải là giá trị tại thời điểm $t $, và mọi đặc trưng phải dùng giá trị tại thời điểm $ t-1 $ hoặc sớm hơn. Nếu bạn vô tình đưa giá trị tại thời điểm $ t$ vào làm đặc trưng, bạn có một bộ dự đoán hoàn hảo -- và một mô hình hoàn toàn vô dụng. Đây là lỗi phổ biến nhất trong kỹ thuật đặc trưng cho chuỗi thời gian.

### Xác thực tiến dần

Đây là khái niệm quan trọng nhất trong bài học này. Kiểm định chéo k-fold tiêu chuẩn gán ngẫu nhiên các mẫu vào huấn luyện và kiểm thử. Với chuỗi thời gian, điều này làm rò rỉ thông tin tương lai.

```mermaid
flowchart TD
    subgraph WRONG["Chia ngẫu nhiên (SAI)"]
        direction LR
        W1["Tháng 1"] --> W2["Tháng 3"]
        W2 --> W3["Tháng 2"]
        W3 --> W4["Tháng 5"]
        W4 --> W5["Tháng 4"]
    end
    subgraph RIGHT["Xác thực tiến dần (ĐÚNG)"]
        direction LR
        R1["Huấn luyện: tháng 1–3"] --> R2["Kiểm thử: tháng 4"]
        R3["Huấn luyện: tháng 1–4"] --> R4["Kiểm thử: tháng 5"]
        R5["Huấn luyện: tháng 1–5"] --> R6["Kiểm thử: tháng 6"]
    end
```

Xác thực tiến dần:
1. Huấn luyện trên dữ liệu tính đến thời điểm $t$
2. Dự đoán tại thời điểm $t+1 $ (hoặc $ t+1 $ đến $ t+k$ cho nhiều bước)
3. Trượt cửa sổ về phía trước
4. Lặp lại

Mỗi fold kiểm thử chỉ chứa dữ liệu đến sau toàn bộ dữ liệu huấn luyện. Không có rò rỉ tương lai. Điều này cho bạn một ước tính trung thực về hiệu suất của mô hình khi được triển khai.

**Cửa sổ mở rộng** dùng toàn bộ dữ liệu lịch sử để huấn luyện (cửa sổ lớn dần). **Cửa sổ trượt** dùng cửa sổ huấn luyện kích thước cố định (cửa sổ trượt đi). Dùng cửa sổ mở rộng khi bạn tin rằng dữ liệu cũ vẫn có liên quan. Dùng cửa sổ trượt khi thế giới thay đổi và dữ liệu cũ gây hại.

### Trực giác ARIMA

ARIMA là mô hình chuỗi thời gian cổ điển. Nó có ba thành phần:

- **AR (Autoregressive -- Tự hồi quy):** Dự đoán từ các giá trị quá khứ. AR(p) dùng $p$ giá trị cuối cùng.
- **I (Integrated -- Tích hợp):** Sai phân để đạt tính dừng. I(d) áp dụng $d$ vòng sai phân.
- **MA (Moving Average -- Trung bình trượt):** Dự đoán từ các sai số dự báo quá khứ. MA(q) dùng $q$ sai số cuối cùng.

ARIMA(p, d, q) kết hợp cả ba. Bạn chọn $p $, $ d $, $ q$ dựa trên phân tích ACF/PACF hoặc tìm kiếm tự động (auto-ARIMA).

Chúng ta sẽ không cài đặt ARIMA từ đầu -- nó đòi hỏi tối ưu hóa số vượt quá phạm vi bài học này. Ý chính là hiểu mỗi thành phần làm gì để bạn có thể giải thích kết quả ARIMA và biết khi nào nên dùng nó.

### Khi nào dùng gì

| Cách tiếp cận | Phù hợp nhất cho | Xử lý mùa vụ | Xử lý đặc trưng bên ngoài |
|----------|---------|-------------------|------------------------|
| Đặc trưng trễ + ML | Dữ liệu bảng có nhiều đặc trưng bên ngoài | Có, với đặc trưng lịch | Có |
| ARIMA | Một chuỗi đơn biến, ngắn hạn | Biến thể SARIMA | Không (ARIMAX cho mức hạn chế) |
| Làm trơn mũ | Xu hướng + mùa vụ đơn giản | Có (Holt-Winters) | Không |
| Prophet | Dự báo nghiệp vụ, ngày lễ | Có (thành phần Fourier) | Hạn chế |
| Mạng nơ-ron (LSTM, Transformer) | Chuỗi dài, nhiều chuỗi | Học được | Có |

Với hầu hết bài toán thực tế, đặc trưng trễ + tăng cường gradient là điểm khởi đầu mạnh nhất. Nó xử lý đặc trưng bên ngoài một cách tự nhiên, không đòi hỏi tính dừng và dễ gỡ lỗi.

### Chân trời và chiến lược dự báo

Dự báo một bước dự đoán một bước phía trước. Dự báo nhiều bước dự đoán nhiều bước. Có ba chiến lược:

**Đệ quy (recursive/iterated):** Dự đoán một bước trước, dùng dự đoán đó làm đầu vào cho bước tiếp theo. Đơn giản nhưng sai số tích lũy -- mỗi dự đoán dùng dự đoán trước, nên sai lầm cộng dồn.

**Trực tiếp (direct):** Huấn luyện một mô hình riêng cho mỗi chân trời. Mô hình-1 dự đoán $t+1 $, mô hình-5 dự đoán $ t+5$. Không có tích lũy sai số, nhưng mỗi mô hình có ít mẫu huấn luyện hơn và chúng không chia sẻ thông tin.

**Đa đầu ra (multi-output):** Huấn luyện một mô hình xuất ra tất cả các chân trời cùng lúc. Chia sẻ thông tin giữa các chân trời nhưng đòi hỏi một mô hình hỗ trợ nhiều đầu ra (hoặc hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* tùy chỉnh).

Với hầu hết bài toán thực tế, hãy bắt đầu với đệ quy cho chân trời ngắn (1-5 bước) và trực tiếp cho chân trời dài hơn.

### Những sai lầm phổ biến trong chuỗi thời gian

| Lỗi | Vì sao xảy ra | Cách khắc phục |
|---------|---------------|-----------|
| Chia ngẫu nhiên tập huấn luyện/kiểm thử | Thói quen từ ML tiêu chuẩn | Dùng xác thực tiến dần hoặc chia theo thời gian |
| Dùng đặc trưng tương lai | Vô tình đưa đặc trưng tại thời điểm $t$ vào | Rà soát mọi đặc trưng để đảm bảo căn chỉnh thời gian |
| Quá khớp tính mùa vụ | Mô hình ghi nhớ các mẫu lịch | Giữ lại một chu kỳ mùa vụ đầy đủ trong tập kiểm thử |
| Bỏ qua thay đổi thang đo | Doanh thu tăng gấp đôi nhưng mẫu giữ nguyên | Mô hình hóa phần trăm thay đổi thay vì giá trị tuyệt đối |
| Quá nhiều đặc trưng trễ | "Càng nhiều lịch sử càng tốt" | Dùng ACF để xác định các độ trễ liên quan |
| Không sai phân | "Mô hình sẽ tự tìm ra" | Mô hình cây xử lý được xu hướng; mô hình tuyến tính cần tính dừng |

![Trong mô hình cộng, chuỗi quan sát bằng xu hướng cộng thành phần mùa vụ và phần dư.](assets/f3-series-decompose.png)

*Trong mô hình cộng, chuỗi quan sát bằng xu hướng cộng thành phần mùa vụ và phần dư.*

## Thực hành

Mã trong `code/time_series.py` cài đặt các khối xây dựng cốt lõi từ đầu.

### Tạo đặc trưng trễ

```python
def make_lag_features(series, n_lags):
    n = len(series)
    X = np.full((n, n_lags), np.nan)
    for lag in range(1, n_lags + 1):
        X[lag:, lag - 1] = series[:-lag]
    valid = ~np.isnan(X).any(axis=1)
    return X[valid], series[valid]
```

Đoạn này chuyển một chuỗi 1D thành ma trận đặc trưng, trong đó mỗi hàng có `n_lags` giá trị cuối cùng làm đặc trưng và giá trị hiện tại làm mục tiêu.

### Kiểm định chéo tiến dần

```python
def walk_forward_split(n_samples, n_splits=5, min_train=50):
    assert min_train < n_samples, "min_train must be less than n_samples"
    step = max(1, (n_samples - min_train) // n_splits)
    for i in range(n_splits):
        train_end = min_train + i * step
        test_end = min(train_end + step, n_samples)
        if train_end >= n_samples:
            break
        yield slice(0, train_end), slice(train_end, test_end)
```

Mỗi lần chia đảm bảo dữ liệu huấn luyện đến trước dữ liệu kiểm thử một cách nghiêm ngặt. Cửa sổ huấn luyện mở rộng sau mỗi fold.

### Mô hình tự hồi quy đơn giản

Một mô hình AR thuần túy chỉ là hồi quy tuyến tính trên các đặc trưng trễ:

```python
class SimpleAR:
    def __init__(self, n_lags=5):
        self.n_lags = n_lags
        self.weights = None
        self.bias = None

    def fit(self, series):
        X, y = make_lag_features(series, self.n_lags)
        # Solve via normal equations
        X_b = np.column_stack([np.ones(len(X)), X])
        theta = np.linalg.lstsq(X_b, y, rcond=None)[0]
        self.bias = theta[0]
        self.weights = theta[1:]
        return self
```

Về khái niệm, điều này giống hệt hồi quy tuyến tính ở bài 02, nhưng áp dụng cho các phiên bản trễ thời gian của cùng một biến.

### Kiểm tra tính dừng

Mã tính toán thống kê trượt để đánh giá tính dừng cả trực quan lẫn định lượng:

```python
def check_stationarity(series, window=50):
    rolling_mean = np.array([
        series[max(0, i - window):i].mean()
        for i in range(1, len(series) + 1)
    ])
    rolling_std = np.array([
        series[max(0, i - window):i].std()
        for i in range(1, len(series) + 1)
    ])
    return rolling_mean, rolling_std
```

Nếu trung bình trượt trôi hoặc độ lệch chuẩn trượt thay đổi, chuỗi không dừng. Hãy áp dụng sai phân rồi kiểm tra lại.

Mã cũng kiểm tra tính dừng bằng cách so sánh nửa đầu và nửa sau của chuỗi. Nếu trung bình chênh nhau hơn nửa độ lệch chuẩn hoặc tỷ lệ phương sai vượt quá 2 lần, chuỗi bị gắn cờ không dừng.

### Tự tương quan

```python
def autocorrelation(series, max_lag=20):
    n = len(series)
    mean = series.mean()
    var = series.var()
    acf = np.zeros(max_lag + 1)
    for k in range(max_lag + 1):
        cov = np.mean((series[:n-k] - mean) * (series[k:] - mean))
        acf[k] = cov / var if var > 0 else 0
    return acf
```

## Áp dụng

Với sklearn, bạn dùng đặc trưng trễ trực tiếp với bất kỳ bộ hồi quy nào:

```python
from sklearn.linear_model import Ridge
from sklearn.ensemble import GradientBoostingRegressor

X, y = make_lag_features(series, n_lags=10)

for train_idx, test_idx in walk_forward_split(len(X)):
    model = Ridge(alpha=1.0)
    model.fit(X[train_idx], y[train_idx])
    predictions = model.predict(X[test_idx])
```

Với ARIMA, hãy dùng statsmodels:

```python
from statsmodels.tsa.arima.model import ARIMA

model = ARIMA(train_series, order=(5, 1, 2))
fitted = model.fit()
forecast = fitted.forecast(steps=30)
```

Mã trong `time_series.py` minh họa cả hai cách tiếp cận và so sánh chúng bằng xác thực tiến dần.

### TimeSeriesSplit của sklearn

sklearn cung cấp `TimeSeriesSplit` triển khai xác thực tiến dần:

```python
from sklearn.model_selection import TimeSeriesSplit

tscv = TimeSeriesSplit(n_splits=5)
for train_index, test_index in tscv.split(X):
    X_train, X_test = X[train_index], X[test_index]
    y_train, y_test = y[train_index], y[test_index]
    model.fit(X_train, y_train)
    score = model.score(X_test, y_test)
```

Điều này tương đương với `walk_forward_split` viết từ đầu của chúng ta, nhưng được tích hợp vào khung kiểm định chéo của sklearn. Bạn có thể dùng nó với `cross_val_score`:

```python
from sklearn.model_selection import cross_val_score

scores = cross_val_score(model, X, y, cv=TimeSeriesSplit(n_splits=5))
print(f"Mean score: {scores.mean():.4f} +/- {scores.std():.4f}")
```

### Số liệu đánh giá

Dự báo chuỗi thời gian dùng các số liệu hồi quy, nhưng với bối cảnh nhận thức về thời gian:

- **MAE (Mean Absolute Error -- sai số tuyệt đối trung bình):** Trung bình của $\lvert y_{\text{true}} - y_{\text{pred}} \rvert$. Dễ diễn giải theo đơn vị gốc. "Trung bình, dự đoán lệch 3,2 độ."
- **RMSE (Root Mean Squared Error -- căn bậc hai sai số bình phương trung bình):** Căn bậc hai của sai số bình phương trung bình. Phạt lỗi lớn nặng hơn MAE. Dùng khi lỗi lớn tệ hơn nhiều lỗi nhỏ.
- **MAPE (Mean Absolute Percentage Error -- sai số phần trăm tuyệt đối trung bình):** Trung bình của $|\text{sai số} / \text{giá trị thực}| \times 100$. Độc lập thang đo, hữu ích để so sánh giữa các chuỗi khác nhau. Nhưng không xác định khi giá trị thực bằng 0.
- **So sánh với mốc ngây thơ:** Luôn so sánh với các mốc đơn giản. Mốc ngây thơ theo mùa dự đoán giá trị từ một chu kỳ trước (hôm qua, tuần trước). Nếu mô hình của bạn không đánh bại được mốc ngây thơ, có gì đó sai.

### Đặc trưng trượt

Mã minh họa việc thêm thống kê trượt (trung bình, std, min, max trên các cửa sổ 7 và 14 ngày) vào các đặc trưng trễ. Những thống kê này cung cấp cho mô hình thông tin về xu hướng và biến động gần đây mà chỉ đặc trưng trễ không nắm được.

Ví dụ, nếu trung bình trượt đang tăng, nó gợi ý một xu hướng đi lên. Nếu độ lệch chuẩn trượt đang tăng, nó gợi ý biến động đang lớn dần. Đây là những kiểu mẫu mà mô hình dựa trên cây có thể học được nhưng mô hình tuyến tính không thể.

## Đầu ra của bài

Bài học này tạo ra:
- `outputs/prompt-time-series-advisor.md` -- một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* để khung các bài toán chuỗi thời gian
- `code/time_series.py` -- đặc trưng trễ, xác thực tiến dần, mô hình AR, kiểm tra tính dừng

### Các mốc bạn phải vượt qua

Trước khi xây dựng bất kỳ mô hình nào, hãy thiết lập các mốc:

1. **Giá trị cuối (persistence).** Dự đoán ngày mai giống hệt hôm nay. Với nhiều chuỗi, rất khó để đánh bại mốc này.
2. **Mốc ngây thơ theo mùa.** Dự đoán hôm nay giống cùng ngày tuần trước (hoặc năm trước). Nếu mô hình của bạn không đánh bại được điều này, nó chưa học được mẫu hữu ích nào ngoài tính mùa vụ.
3. **Trung bình trượt.** Dự đoán trung bình $k$ giá trị gần nhất. Làm trơn nhiễu nhưng không nắm được thay đổi đột ngột.

Nếu mô hình ML hoa mỹ của bạn thua mốc ngây thơ theo mùa, bạn có lỗi. Thường gặp nhất là: rò rỉ tương lai trong đặc trưng, phương pháp đánh giá sai, hoặc chuỗi thực sự ngẫu nhiên và không thể dự đoán.

### Mẹo thực tế

1. **Bắt đầu bằng vẽ đồ thị.** Trước khi mô hình hóa, hãy vẽ chuỗi thô. Tìm xu hướng, tính mùa vụ, ngoại lai, đứt gãy cấu trúc (thay đổi đột ngột trong hành vi). Một cái nhìn trực quan trong 30 giây thường cho bạn nhiều hơn một giờ phân tích tự động.

2. **Sai phân trước, mô hình sau.** Nếu chuỗi có xu hướng rõ, hãy sai phân nó trước khi tạo đặc trưng trễ. Mô hình dựa trên cây xử lý được xu hướng, nhưng mô hình tuyến tính không có số hạng xu hướng tường minh thì không. Dừng lại khi chuỗi đã dừng: mỗi vòng sai phân thêm gây nhiễu và loại bỏ thông tin mức.

3. **Giữ lại ít nhất một chu kỳ mùa vụ đầy đủ.** Nếu có mùa vụ hàng tuần, tập kiểm thử cần ít nhất một tuần đầy đủ. Nếu hàng tháng, ít nhất một tháng đầy đủ. Nếu không bạn không thể đánh giá liệu mô hình có nắm bắt mẫu mùa vụ hay không.

4. **Giám sát khi triển khai.** Các mô hình chuỗi thời gian suy giảm theo thời gian khi thế giới thay đổi. Theo dõi sai số dự đoán trên cơ sở trượt. Khi sai số bắt đầu tăng, huấn luyện lại mô hình trên dữ liệu gần đây.

5. **Cảnh giác với thay đổi chế độ.** Một mô hình huấn luyện trên dữ liệu trước đại dịch sẽ không dự đoán được hành vi sau đại dịch. Thêm chỉ báo về các thay đổi chế độ đã biết làm đặc trưng, hoặc dùng cửa sổ trượt "quên" dữ liệu cũ.

6. **Biến đổi log cho chuỗi lệch.** Doanh thu, giá và số đếm thường lệch phải. Lấy log ổn định phương sai và biến các mẫu nhân tính thành cộng tính, thứ mà mô hình tuyến tính xử lý được. Dự báo trong không gian log, sau đó lũy thừa để trở lại đơn vị gốc.

## Bài tập

1. **Thí nghiệm tính dừng.** Sinh một chuỗi có xu hướng tuyến tính. Kiểm tra tính dừng bằng thống kê trượt. Áp dụng sai phân bậc một. Kiểm tra lại. Cần bao nhiêu vòng sai phân cho một xu hướng bậc hai?

2. **Chọn độ trễ.** Tính ACF trên một chuỗi có tính mùa vụ (period=7). Độ trễ nào có tự tương quan cao nhất? Tạo đặc trưng trễ chỉ dùng các độ trễ đó (không dùng các độ trễ liên tiếp). Độ chính xác có cải thiện so với dùng các độ trễ 1 đến 7 không?

3. **Xác thực tiến dần so với chia ngẫu nhiên.** Huấn luyện hồi quy Ridge trên đặc trưng trễ. Đánh giá bằng chia ngẫu nhiên 80/20 và bằng xác thực tiến dần. Chia ngẫu nhiên đánh giá quá cao hiệu năng bao nhiêu?

4. **Kỹ thuật đặc trưng.** Thêm trung bình trượt (cửa sổ=7), độ lệch chuẩn trượt (cửa sổ=7) và đặc trưng ngày trong tuần vào các đặc trưng trễ. So sánh độ chính xác có và không có các đặc trưng thêm này bằng xác thực tiến dần.

5. **Dự báo nhiều bước.** Sửa mô hình AR để dự đoán 5 bước thay vì 1. So sánh hai chiến lược: (a) dự đoán một bước, dùng dự đoán làm đầu vào cho bước tiếp theo (đệ quy), và (b) huấn luyện các mô hình riêng cho từng chân trời (trực tiếp). Chiến lược nào chính xác hơn?

## Thuật ngữ

| Thuật ngữ | Người ta hay nói | Nó thực sự nghĩa là |
|------|----------------|----------------------|
| Tính dừng | "Các thống kê không đổi theo thời gian" | Một chuỗi có trung bình, phương sai và cấu trúc tự tương quan không đổi theo thời gian |
| Sai phân | "Trừ các giá trị liên tiếp" | Tính $y[t] - y[t-1]$ để loại xu hướng và đạt tính dừng |
| Tự tương quan (ACF) | "Chuỗi tương quan với chính nó thế nào" | Tương quan giữa một chuỗi thời gian và bản sao trễ của nó, như một hàm của độ trễ |
| Tự tương quan riêng (PACF) | "Chỉ tương quan trực tiếp" | Tự tương quan ở độ trễ $k$ sau khi loại bỏ ảnh hưởng của mọi độ trễ ngắn hơn |
| Đặc trưng trễ | "Giá trị quá khứ làm đầu vào" | Dùng $y[t-1], y[t-2], \ldots, y[t-k]$ làm đặc trưng để dự đoán $ y[t]$ |
| Xác thực tiến dần | "Kiểm định chéo tôn trọng thời gian" | Đánh giá mà dữ liệu huấn luyện luôn đứng trước dữ liệu kiểm thử theo thời gian |
| ARIMA | "Mô hình chuỗi thời gian cổ điển" | Tự hồi quy tích hợp trung bình trượt: kết hợp giá trị quá khứ (AR), sai phân (I) và sai số quá khứ (MA) |
| Mùa vụ | "Các mẫu lịch lặp lại" | Chu kỳ đều đặn, dự đoán được trong chuỗi thời gian gắn với các giai đoạn lịch (ngày, tuần, năm) |
| Xu hướng | "Hướng dài hạn" | Sự tăng hoặc giảm bền vững của mức chuỗi theo thời gian |
| Cửa sổ mở rộng | "Dùng toàn bộ lịch sử" | Xác thực tiến dần trong đó tập huấn luyện lớn dần sau mỗi fold |
| Cửa sổ trượt | "Lịch sử kích thước cố định" | Xác thực tiến dần trong đó tập huấn luyện là một cửa sổ độ dài cố định trượt về phía trước |

## Đọc thêm
- [Hyndman and Athanasopoulos, Forecasting: Principles and Practice (3rd ed.)](https://otexts.com/fpp3/) -- sách giáo khoa miễn phí tốt nhất về dự báo chuỗi thời gian
- [scikit-learn Time Series Split](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html) -- bộ chia xác thực tiến dần của sklearn
- [statsmodels ARIMA docs](https://www.statsmodels.org/stable/generated/statsmodels.tsa.arima.model.ARIMA.html) -- cài đặt ARIMA kèm chẩn đoán
- [Makridakis et al., The M5 Competition (2022)](https://www.sciencedirect.com/science/article/pii/S0169207021001874) -- cuộc thi dự báo quy mô lớn so sánh các phương pháp ML với các phương pháp thống kê

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/naive-bayes) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/anomaly-detection)
