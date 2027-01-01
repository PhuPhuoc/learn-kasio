---
schema: 1
id: model-monitoring-and-drift
legacyId: phase-02-ml-fundamentals/20-model-monitoring-and-drift
title: Giám sát mô hình, dịch chuyển dữ liệu và dịch chuyển khái niệm
order: 20
numLabel: "20"
durationMin: 110
type: Thực hành
language: Python
prereq: Phase 02, bài 09 (đánh giá mô hình), 16 (phát hiện bất thường) và 19
  (thiết kế hệ thống ML).
summary: Mô hình đã triển khai có thể giảm chất lượng trong khi hệ thống vẫn trả
  điểm bình thường. Giám sát giúp thấy độ lệch giữa dữ liệu hiện tại và dữ liệu
  đã dùng để huấn luyện.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/20-model-monitoring-and-drift/docs/en.md
---

## Mục tiêu học tập
- Chọn tín hiệu ở bốn lớp gồm sức khỏe dịch vụ, đầu vào, dự đoán và kết quả thật.
- Phân biệt dịch chuyển hiệp biến, dịch chuyển tỉ lệ nhãn và dịch chuyển khái niệm theo thành phần phân phối thay đổi.
- Tự viết PSI, thống kê Kolmogorov–Smirnov hai mẫu và kiểm định chi bình phương.
- So cửa sổ tham chiếu cố định với cửa sổ hiện tại trượt. Giải thích đánh đổi giữa nhiễu và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.
- Thiết kế cảnh báo theo kích thước hiệu ứng, hiệu chỉnh kiểm định nhiều lần và điều kiện kéo dài.
- Quyết định khi nào huấn luyện lại, khi nào thu nhãn mới và khi nào tiếp tục theo dõi.

## Vấn đề

Mô hình rủi ro thanh toán triển khai với accuracy 95%. Hai tháng sau, chiến dịch marketing kéo thêm người dùng app có giỏ hàng lớn. Bốn tháng sau, kiểu gian lận đổi và thanh toán từng an toàn bắt đầu phát sinh hoàn tiền tranh chấp.

Dịch vụ vẫn trả HTTP 200. Độ trễ bình thường và log không có lỗi. Báo cáo hoàn tiền vài tuần sau mới cho thấy thiệt hại.
Giám sát phần mềm kiểm tra dịch vụ có trả lời. Giám sát mô hình xem dự đoán còn đúng và dữ liệu có còn giống tập học hay không. Bài này tự dựng thống kê, cửa sổ và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* cảnh báo rồi thử trên một luồng có hai lần đổi có chủ đích.

## Khái niệm

### Theo dõi những gì?

Theo dõi bốn lớp. Ba lớp đầu cảnh báo sớm. Lớp cuối đo mức đúng và phải đợi nhãn.

| Lớp | Tín hiệu | Khi có | Câu hỏi |
|---|---|---|---|
| Sức khỏe dịch vụ | p50/p99 độ trễ, lỗi, thông lượng, bộ nhớ | Ngay | Dịch vụ có trả lời không? |
| Đầu vào | Phân phối cột, tỷ lệ thiếu, schema, nhóm mới | Ngay | Dữ liệu thật còn giống dữ liệu học không? |
| Dự đoán | Phân phối điểm, tỷ lệ báo dương, tỷ lệ trả mặc định | Ngay | Hành vi mô hình có đổi không? |
| Kết quả | Accuracy, precision, hiệu chuẩn, chỉ số kinh doanh | Khi có nhãn | Dự đoán còn đúng không? |

Trọng tâm là đầu vào vì đo được trước khi có nhãn. Ví dụ sẽ cho thấy một số thay đổi chỉ ảnh hưởng quan hệ giữa đầu vào và nhãn.

### Ba dạng dịch chuyển

Viết phân phối đồng thời của `x`, `y` theo hai cách.

$$
P(x, y) = P(x) \cdot P(y \mid x) = P(y) \cdot P(x \mid y)
$$

Mỗi dạng đổi một thành phần khác nhau.

| Dạng | Thay đổi | Giữ nguyên | Ví dụ thanh toán | Tín hiệu |
|---|---|---|---|---|
| Hiệp biến | `P(x)` | `P(y \| x)` | Người dùng app có giỏ lớn hơn | Đầu vào |
| Tỷ lệ nhãn | `P(y)` | `P(x \| y)` | Tỷ lệ gian lận tăng còn dạng gian lận tương tự | Dự đoán và kết quả |
| Khái niệm | `P(y \| x)` | Đầu vào có thể vẫn ổn định | Cùng giỏ hàng nhưng mức rủi ro đã đổi | Kết quả có nhãn |

Gama và cộng sự gọi đổi `P(y | x)` là dịch chuyển khái niệm thực. Đổi `P(x)` với `P(y | x)` cố định là dịch chuyển ảo. Thay đổi có thể đột ngột, tăng dần, chuyển tiếp dần hoặc lặp lại.

Dịch chuyển hiệp biến có thể không làm hại khi mô hình học đúng `P(y | x)`. Accuracy vẫn có thể giảm nếu lưu lượng đi vào vùng ít mẫu huấn luyện hoặc gần ranh giới quyết định.

### Nhãn tới trễ

Kết quả thật chỉ xuất hiện sau dự đoán, tùy bài toán.

| Bài toán | Khi có nhãn |
|---|---|
| Nhấp quảng cáo | Vài giây |
| Rời dịch vụ trong 30 ngày tới | Sau 30 ngày |
| Gian lận thẻ | Khi phát sinh tranh chấp, thường sau vài tuần |
| Vỡ nợ | Vài tháng đến vài năm |

Trong lúc đợi, theo dõi đầu vào và dự đoán. Khi nhãn về, ghép với bản ghi rồi tính chỉ số trên phần đã có nhãn. Ví dụ đặt độ trễ 500 sự kiện nên bộ giám sát kết quả luôn nhìn lùi 500 sự kiện.

### Cửa sổ tham chiếu và hiện tại

Mỗi phép đo so hai mẫu.

- **Tham chiếu.** Tập huấn luyện hoặc giai đoạn đã kiểm tra ở production. Giữ cố định tới lần đổi mốc.
- **Hiện tại.** `N` sự kiện hoặc `T` giờ gần nhất.
Cửa sổ trượt bước nhỏ hơn độ dài nên hai cửa sổ liên tiếp chồng lấn. Cửa sổ rời bước nguyên chiều dài. Cửa nhỏ báo nhanh nhưng nhiễu. Cửa lớn cho số ổn định hơn và báo muộn.

Mùa vụ tạo khác biệt tự nhiên, ví dụ thứ Hai so với thứ Bảy. Chọn mốc bao đủ chu kỳ hoặc so với cùng đoạn trong chu kỳ trước.

### Chỉ số ổn định tổng thể (PSI)

PSI xuất phát từ chấm điểm tín dụng. Chia mốc thành các khoảng theo phân vị, ví dụ mười khoảng theo decile. Đếm tỷ lệ hiện tại rơi vào từng khoảng rồi cộng số hạng của mọi khoảng.

$$
\text{PSI} = \sum_{\text{bins}} (\text{current\_share} - \text{reference\_share}) \cdot \ln\left(\frac{\text{current\_share}}{\text{reference\_share}}\right)
$$

Xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* 0 làm log vô hạn. Bài chặn dưới ở giá trị nhỏ như 0.0001. Với hai phân phối rời rạc chuẩn hóa có xác suất dương, PSI bằng tổng KL theo hai chiều nên đối xứng.
Quy ước thường đọc dưới 0.1 là ổn định, 0.1–0.25 là vừa, trên 0.25 là lớn. Đây là mốc kinh nghiệm. PSI phụ thuộc cách chia khoảng và cỡ mẫu. Cửa sổ sạch 500 sự kiện trong ví dụ cho 0.01–0.04.

### Thống kê Kolmogorov–Smirnov

Thống kê KS hai mẫu `D` là khoảng cách dọc lớn nhất giữa hai hàm phân phối tích lũy thực nghiệm.

$$
D = \max_x \left\lvert F_{\text{reference}}(x) - F_{\text{current}}(x) \right\rvert
$$

`D` bằng 0 nếu hai phân phối thực nghiệm trùng nhau, bằng 1 nếu hai mẫu tách hẳn. Không cần chia khoảng. P-value xấp xỉ dùng cỡ mẫu hiệu dụng `n * m / (n + m)`.
Với mẫu lớn, p-value nhỏ có thể ứng với chênh lệch không đáng kể, ví dụ 0.02 độ lệch chuẩn trên một triệu sự kiện. Dùng cả `D` làm kích thước hiệu ứng và yêu cầu cả hai ngưỡng đạt.

### Chi bình phương cho đặc trưng phân loại

Ví dụ kênh thanh toán. Lập bảng hai hàng tham chiếu và hiện tại, mỗi cột một nhóm. Tần số kỳ vọng tính từ tổng hàng và cột.

$$
\begin{aligned}
\text{expected}[r][c] &= \text{row\_total}[r] \cdot \text{column\_total}[c] / \text{grand\_total} \\
\text{chi2} &= \sum_{\text{cells}} (\text{observed} - \text{expected})^2 / \text{expected}
\end{aligned}
$$

Với `k` nhóm, bậc tự do là `k - 1`. Nhóm mới chỉ có ở cửa sổ hiện tại có thể làm thống kê tăng. Cramér’s V đo kích thước hiệu ứng. Với bảng hai hàng dùng căn của `chi2 / grand_total`.

### Ngưỡng và báo giả

Một phép kiểm định có tỷ lệ báo giả `alpha` khi phân phối không đổi. Kiểm tra 50 cột mỗi giờ ở `alpha = 0.05` có thể kỳ vọng khoảng 60 báo giả một ngày khi không có dịch chuyển.

Bốn quy tắc giúp số cảnh báo có thể xử lý được.
1. **Hiệu chỉnh nhiều lần.** Bonferroni chia `alpha` theo số phép thử. Ví dụ 0.01 cho hai phép thành 0.005 mỗi phép.
2. **Yêu cầu độ lớn hiệu ứng.** PSI, `D` hoặc Cramér’s V cũng phải vượt ngưỡng.
3. **Yêu cầu duy trì.** Chỉ cảnh báo khi có `k` cửa sổ drift liên tiếp. Ví dụ dùng `k = 2`.
4. **Hai mức phản hồi.** Cảnh báo nhẹ hiện trên dashboard, báo động gửi tới người xử lý.
Một cửa sạch có p-value chi bình phương 0.0009, dưới `alpha`. Cramér’s V dưới 0.1 nên ví dụ chỉ ghi cảnh báo nhẹ.

### Khi nào huấn luyện lại?

Ba loại kích hoạt phổ biến gồm

- **Theo lịch.** Huấn luyện lại theo tuần hoặc tháng. Đơn giản nhưng có thể chạy thừa hoặc phản ứng chậm.
- **Theo drift.** Chạy khi đặc trưng quan trọng dịch chuyển quá ngưỡng trong một thời gian.
- **Theo hiệu năng.** Chạy khi chỉ số kết quả giảm dưới mốc tham chiếu trừ phần dung sai.

Hành động phù hợp tùy loại dịch chuyển.

| Dạng | Hành động |
|---|---|
| Hiệp biến, accuracy ổn định | Tiếp tục theo dõi kết quả |
| Hiệp biến sang vùng ít dữ liệu | Huấn luyện trên dữ liệu mới có vùng đó |
| Dịch chuyển tỷ lệ nhãn | Hiệu chuẩn điểm hoặc chỉnh ngưỡng |
| Dịch chuyển khái niệm | Thu nhãn mới trước khi học lại |

Sau khi huấn luyện, kiểm tra trên dữ liệu có nhãn mới nhất. Triển khai shadow và canary như bài thiết kế hệ thống, rồi đặt lại cửa sổ tham chiếu theo dữ liệu học mới.

![Đây là đường minh họa theo các mốc trong bài. PSI phản ứng khi đầu vào đổi. Khi chỉ quan hệ với nhãn đổi, accuracy giảm sau thời gian chờ nhãn.](assets/mlprod-drift-psi.png)

*Đây là đường minh họa theo các mốc trong bài. PSI phản ứng khi đầu vào đổi. Khi chỉ quan hệ với nhãn đổi, accuracy giảm sau thời gian chờ nhãn.*

## Thực hành

`code/main.py` chỉ cần thư viện chuẩn.

### Bước 1. Khoảng theo phân vị và PSI

Dùng decile ở tập tham chiếu làm mép. `bisect_right` xác định mỗi giá trị thuộc khoảng nào.

```python
def quantile_edges(reference: list[float], bins: int = 10) -> list[float]:
    ordered = sorted(reference)
    n = len(ordered)
    edges = [ordered[min(n - 1, (n * i) // bins)] for i in range(1, bins)]
    return sorted(set(edges))


def psi_from_fractions(expected: list[float], actual: list[float], eps: float = 1e-4) -> float:
    total = 0.0
    for e, a in zip(expected, actual):
        e, a = max(e, eps), max(a, eps)
        total += (a - e) * math.log(a / e)
    return total
```

### Bước 2. Thống kê KS và p-value

Duyệt hai mẫu đã sắp xếp. Với mỗi giá trị khác nhau, đi qua mọi bản sao ở cả hai mẫu rồi so tỷ lệ tích lũy để xử lý đồng hạng đúng.

```python
def ks_statistic(sample_a: list[float], sample_b: list[float]) -> float:
    a, b = sorted(sample_a), sorted(sample_b)
    n, m = len(a), len(b)
    i = j = 0
    d = 0.0
    while i < n and j < m:
        x = min(a[i], b[j])
        while i < n and a[i] <= x:
            i += 1
        while j < m and b[j] <= x:
            j += 1
        d = max(d, abs(i / n - j / m))
    return d
```

P-value dùng chuỗi Kolmogorov `2 * sum((-1)^(k-1) * exp(-2 k^2 lambda^2))` với `lambda = sqrt(n * m / (n + m)) * D`.

### Bước 3. Kiểm định chi bình phương

`chi2_sf` tính xác suất đuôi bằng hàm gamma không đầy đủ trên đã chuẩn hóa. Dùng chuỗi ở đối số nhỏ và phân số liên tục ở đối số lớn. `chi_square_test` lập bảng, tính thống kê, p-value và Cramér’s V.

```python
def chi_square_test(reference_counts: dict[str, int], current_counts: dict[str, int]) -> ChiSquareResult:
    categories = [c for c in sorted(set(reference_counts) | set(current_counts))
                  if reference_counts.get(c, 0) + current_counts.get(c, 0) > 0]
    rows = [[reference_counts.get(c, 0) for c in categories], [current_counts.get(c, 0) for c in categories]]
    row_totals = [sum(r) for r in rows]
    grand = sum(row_totals)
    if len(categories) < 2 or 0 in row_totals:
        return ChiSquareResult(0.0, 0, 1.0, 0.0)
    statistic = 0.0
    for col, _ in enumerate(categories):
        col_total = rows[0][col] + rows[1][col]
        for r in range(2):
            expected = row_totals[r] * col_total / grand
            statistic += (rows[r][col] - expected) ** 2 / expected
    dof = len(categories) - 1
    return ChiSquareResult(statistic, dof, chi2_sf(statistic, dof), math.sqrt(statistic / grand))
```

### Bước 4. Cửa sổ và bộ giám sát

`SlidingWindow` giữ `size` sự kiện mới nhất trong `deque`. `DriftMonitor` chuẩn bị mốc một lần. `check` trả PSI, `D` và p-value KS cho cột số, kết quả chi bình phương cho cột phân loại.

### Bước 5. Chính sách cảnh báo

Chính sách đổi mỗi bộ chỉ số thành mức cảnh báo rồi đếm các cửa liên tiếp theo tín hiệu.

```python
def level(self, metrics: dict[str, float]) -> str:
    if "psi" in metrics:
        if metrics["psi"] >= self.psi_drift or (metrics["ks"] >= self.ks_drift and metrics["ks_p"] < self.alpha):
            return "drift"
        return "warn" if metrics["psi"] >= self.psi_warn else "ok"
    if metrics["p"] < self.alpha and metrics["v"] >= self.min_cramers_v:
        return "drift"
    return "warn" if metrics["p"] < self.alpha else "ok"
```

`update` trả `ALERT` ở cửa sổ đủ chuỗi drift. Sau đó, cửa sạch đầu tiên trả `resolved`.

### Bước 6. Luồng giả lập có dịch chuyển

Luồng gồm 9.000 giao dịch với `amount`, `channel` và nhãn gian lận `label`, chia bốn giai đoạn.

| Sự kiện | Số tiền | Tỷ lệ app, cửa hàng, web | Ngưỡng nhãn | Thay đổi |
|---|---|---|---|---|
| 0–2999 | Trung bình 100, độ lệch chuẩn 20 | 35%, 15%, 50% | 120 | Tham chiếu |
| 3000–4999 | Trung bình 118, độ lệch chuẩn 24 | 60%, 10%, 30% | 120 | Hiệp biến |
| 5000–6499 | Trung bình 100, độ lệch chuẩn 20 | 35%, 15%, 50% | 120 | Trở về mốc |
| 6500–8999 | Trung bình 100, độ lệch chuẩn 20 | 35%, 15%, 50% | 105 | Khái niệm |

Mô hình học ngưỡng `amount` trên 2.000 sự kiện đầu. Cửa sổ 500, bước 250 và nhãn trễ 500 sự kiện.

```bash
python3 code/main.py
```

```console
  end    PSI   KS D   chi2 p    acc  levels (amount/channel/accuracy)  events
 3000  0.010  0.041  3.0e-01  0.932  ok/ok/ok
 3250  0.152  0.163  7.6e-06  0.924  drift/warn/ok
 3500  0.463  0.298  2.8e-26  0.936  drift/drift/ok                     ALERT amount
 3750  0.609  0.343  3.5e-35  0.942  drift/drift/ok                     ALERT channel
 ...
 5500  0.026  0.044  2.6e-01  0.898  ok/ok/ok                           resolved amount, resolved channel
 ...
 7250  0.040  0.048  7.1e-01  0.848  ok/ok/drift
 7500  0.022  0.039  6.1e-01  0.778  ok/ok/drift                        ALERT accuracy
```

Đọc kết quả theo ba chặng.
- **Hiệp biến.** Bắt đầu ở 3000, báo `amount` ở 3500. Accuracy dao động 0.89–0.95 vì quy tắc nhãn không đổi.
- **Khôi phục.** Đầu vào về mốc ở 5000, hai cảnh báo kết thúc ở 5500.
- **Khái niệm.** Bắt đầu từ 6500. Đầu vào không đổi nên không báo drift đầu vào. Accuracy giảm từ 0.946 xuống 0.76–0.79. Báo ở 7500, tức muộn 1.000 sự kiện, trong đó 500 do đợi nhãn.

## Áp dụng

**SciPy.** `scipy.stats` triển khai hai kiểm định. Mã bài có thể chạy khi chưa cài SciPy.

```python
from scipy import stats

result = stats.ks_2samp(reference_amounts, current_amounts)
print(result.statistic, result.pvalue)

table = [[1000, 700, 300], [140, 290, 70]]
chi2 = stats.chi2_contingency(table)
print(chi2.statistic, chi2.pvalue, chi2.dof)
```

Tác giả đối chiếu với SciPy 1.18.1. Các thống kê KS, chi bình phương và p-value chi bình phương trùng tới sai số số học trong mẫu thử. Qua 200 cặp mẫu, chênh tương đối ở p-value KS lên tới 18%, lớn nhất khi p-value rất nhỏ.
Mã mẫu dùng phân phối Kolmogorov giới hạn. `ks_2samp` thường tính chính xác khi cả hai mẫu không quá khoảng 10.000 giá trị. Chế độ tiệm cận dùng phân phối cỡ mẫu hữu hạn theo quy ước thư viện. Với hai nhóm, `chi2_contingency` có thể dùng hiệu chỉnh liên tục Yates mặc định.

**Thư viện giám sát.** Bài gốc giới thiệu các lựa chọn có báo cáo và dashboard.
- **Evidently.** Tài liệu của bài mô tả mặc định chọn KS và chi bình phương cho mốc tới 1.000 hàng, còn dữ liệu lớn hơn dùng Wasserstein và Jensen–Shannon, ngưỡng 0.1 theo thiết lập nêu trong bài. Có thể chọn PSI.
- **NannyML.** CBPE ước lượng hiệu năng trước thời điểm nhãn đến từ xác suất đã hiệu chuẩn. Nó xử lý dịch chuyển hiệp biến theo giả thiết phương pháp. Với concept drift trong ví dụ, nhãn mới cho thấy chất lượng giảm.
- **TensorFlow Data Validation.** So lô nối tiếp bằng khoảng cách L-vô cực cho cột phân loại và Jensen–Shannon xấp xỉ cho cột số. Có thể so trực tiếp huấn luyện với phục vụ.
Mã tự viết minh họa phép tính cốt lõi. Các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* thực tế thêm lưu trữ, lịch chạy và bảng giám sát.

[LLM observability lesson](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/phases/17-infrastructure-and-production/13-llm-observability/docs/en.md) · Với ứng dụng LLM, bài về khả năng quan sát LLM trong phần hạ tầng giới thiệu tracing và đánh giá. Tư duy về giám sát đầu vào, đầu ra và kết quả vẫn áp dụng được.

## Đầu ra của bài

`outputs/skill-drift-monitoring.md` lên kế hoạch giám sát và phân loại cảnh báo. Nó hỏi lớp nào phát tín hiệu, loại drift nào phù hợp và nên đợi, hiệu chuẩn, thu nhãn hay huấn luyện lại.

## Bài tập
1. Chạy cửa sổ 200 và 2.000 sự kiện. Ghi cảnh báo giả trước 3000 và độ trễ khi phát hiện.
2. Đặt `n_tests=1`, `patience=1` và `min_cramers_v=0`. Đếm báo động trên giai đoạn sạch 5000–6500.
3. Thêm cột có trung bình tăng 0.01 sau mỗi 100 sự kiện. Xem PSI hay KS phản ứng trước.
4. Tính khoảng cách Jensen–Shannon trên cùng decile rồi so với PSI ở mỗi cửa sổ.
5. Thêm bộ theo dõi tỷ lệ dự đoán dương. Giải thích vì sao im lặng khi chỉ quan hệ với nhãn thay đổi.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Dịch chuyển dữ liệu | Dữ liệu đã đổi | Phân phối của đầu vào, dự đoán hoặc nhãn khác mốc. |
| Dịch chuyển hiệp biến | Có nhóm người dùng mới | `P(x)` thay đổi và `P(y \| x)` giữ nguyên. |
| Dịch chuyển tỷ lệ nhãn | Thêm trường hợp dương | `P(y)` đổi và `P(x \| y)` giữ nguyên. |
| Dịch chuyển khái niệm | Quan hệ đã đổi | `P(y \| x)` đổi nên cùng đầu vào có kết quả kỳ vọng khác. |
| Cửa sổ tham chiếu | Dữ liệu mốc | Mẫu cố định để so với các cửa sổ hiện tại. |
| PSI | Điểm ổn định | Tổng đối xứng theo khoảng của chênh tỷ lệ nhân log tỉ số. |
| Thống kê KS | Chênh CDF | Khoảng dọc lớn nhất giữa hai CDF thực nghiệm. |
| Cramér’s V | Độ lớn hiệu ứng phân loại | Chi bình phương đã chuẩn hóa về 0–1. |
| Độ trễ nhãn | Đáp án đến sau | Thời gian từ dự đoán đến khi quan sát kết quả thật. |
| Mệt mỏi cảnh báo | Quá nhiều báo động | Người xử lý có thể bỏ qua cảnh báo khi quá nhiều báo giả. |

## Đọc thêm
- [Gama et al., A Survey on Concept Drift Adaptation (ACM Computing Surveys, 2014)](https://research.tue.nl/en/publications/a-survey-on-concept-drift-adaptation) · Drift thực, ảo, mẫu diễn tiến và cách thích ứng.
- [Rabanser, Günnemann, and Lipton, Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift (NeurIPS 2019)](https://arxiv.org/abs/1810.11953) · Kiểm định hai mẫu để phát hiện dịch chuyển.
- [Lu et al., Learning under Concept Drift: A Review (2020)](https://arxiv.org/abs/2004.05785) · Tổng quan phát hiện, diễn giải và thích ứng drift.
- [Yurdakul, Statistical Properties of Population Stability Index (Western Michigan University, 2018)](https://scholarworks.wmich.edu/dissertations/3208/) · Ảnh hưởng của cỡ mẫu và số khoảng tới PSI.
- [scipy.stats.ks_2samp documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ks_2samp.html) · P-value chính xác và tiệm cận cho KS hai mẫu.
- [Evidently, How data drift detection works](https://docs.evidentlyai.com/metrics/explainer_drift) · Chọn kiểm định theo kiểu cột và cỡ dữ liệu.
- [NannyML, Performance estimation](https://nannyml.readthedocs.io/en/stable/how_it_works/performance_estimation.html) · CBPE và các giả thiết của phương pháp.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/ml-system-design) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/feature-stores-and-training-serving-skew)
