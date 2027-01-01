---
schema: 1
id: naive-bayes
legacyId: phase-02-ml-fundamentals/14-naive-bayes
title: Naive Bayes
order: 14
numLabel: "14"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 02, bài 01–07 (phân loại, định lý Bayes)
summary: Giả thiết "ngây thơ" là sai, nhưng nó vẫn hoạt động. Đó chính là vẻ đẹp của nó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/14-naive-bayes/docs/en.md
---

## Mục tiêu học tập

- Tự viết Multinomial Naive Bayes có làm trơn Laplace để phân loại văn bản
- Giải thích vì sao giả thiết độc lập ngây thơ sai về mặt toán học nhưng vẫn cho thứ hạng lớp đúng trong thực tế
- So sánh các biến thể Multinomial, Bernoulli và Gaussian Naive Bayes rồi chọn biến thể phù hợp với kiểu đặc trưng
- Đánh giá Naive Bayes so với hồi quy logistic trên dữ liệu thưa, nhiều chiều và giải thích sự đánh đổi độ lệch–phương sai đang diễn ra

## Vấn đề

Bạn cần phân loại văn bản. Email thành spam hoặc không phải spam. Đánh giá của khách hàng thành tích cực hoặc tiêu cực. Phiếu hỗ trợ thành các danh mục. Bạn có hàng nghìn đặc trưng (mỗi từ là một đặc trưng) và dữ liệu huấn luyện hạn chế.

Hầu hết bộ phân loại đều bế tắc ở đây. Hồi quy logistic cần đủ mẫu để ước lượng hàng nghìn trọng số một cách đáng tin cậy. Cây quyết định chia theo từng từ một và quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* dữ dội. KNN trong 10.000 chiều là vô nghĩa vì mọi điểm đều cách mọi điểm khác như nhau.

Naive Bayes xử lý được điều này. Nó đưa ra một giả thiết sai về mặt toán học (mọi đặc trưng độc lập với mọi đặc trưng khác khi đã biết lớp), và vẫn vượt trội hơn các mô hình "thông minh" hơn trên bài toán phân loại văn bản, đặc biệt khi tập huấn luyện nhỏ. Nó huấn luyện chỉ trong một lượt duyệt dữ liệu. Nó mở rộng được tới hàng triệu đặc trưng. Nó cho ra ước lượng xác suất (dù thường được hiệu chuẩn kém do giả thiết độc lập).

Hiểu vì sao một giả thiết sai lại dẫn tới dự đoán tốt dạy cho bạn một điều nền tảng về học máy: mô hình tốt nhất không phải mô hình đúng nhất, mà là mô hình có sự đánh đổi độ lệch–phương sai tốt nhất cho dữ liệu của bạn.

## Khái niệm

### Ôn nhanh định lý Bayes

Định lý Bayes đảo ngược xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* có điều kiện:

$$
P(\text{class} \mid \text{features}) = \frac{P(\text{features} \mid \text{class}) \cdot P(\text{class})}{P(\text{features})}
$$

Chúng ta muốn tính `P(class | features)` -- xác suất mà một tài liệu thuộc về một lớp khi biết các từ trong đó. Ta có thể tính nó từ:
- `P(features | class)` -- độ hợp lý của việc nhìn thấy những từ này trong các tài liệu thuộc lớp đó
- `P(class)` -- xác suất tiên nghiệm của lớp (spam nói chung phổ biến đến mức nào?)
- `P(features)` -- bằng chứng, giống nhau với mọi lớp, nên ta có thể bỏ qua khi so sánh

Lớp có `P(class | features)` cao nhất sẽ thắng.

### Giả thiết độc lập ngây thơ

Tính chính xác `P(features | class)` đòi hỏi phải ước lượng phân phối đồng thời của tất cả đặc trưng cùng lúc. Với từ vựng 10.000 từ, bạn sẽ phải ước lượng một phân phối trên $2^{10{,}000}$ tổ hợp có thể. Không thể làm được.

Giả thiết ngây thơ: mọi đặc trưng đều độc lập có điều kiện khi đã biết lớp.

$$
P(w_1, w_2, \ldots, w_n \mid \text{class}) = P(w_1 \mid \text{class}) \cdot P(w_2 \mid \text{class}) \cdots P(w_n \mid \text{class})
$$

Thay vì một phân phối đồng thời bất khả thi, bạn ước lượng $n$ phân phối đơn giản cho từng đặc trưng. Mỗi phân phối chỉ cần một phép đếm.

Giả thiết này rõ ràng là sai. Các từ "machine" và "learning" không độc lập trong bất kỳ tài liệu nào. Nhưng bộ phân loại không cần ước lượng xác suất đúng. Nó cần thứ hạng đúng -- lớp nào có xác suất cao nhất. Giả thiết độc lập đưa vào những sai số hệ thống, nhưng những sai số đó ảnh hưởng đến mọi lớp tương tự nhau, nên thứ hạng vẫn đúng.

### Vì sao nó vẫn hoạt động

Ba lý do:

1. **Xếp hạng quan trọng hơn hiệu chuẩn.** Phân loại chỉ cần lớp đứng đầu được chọn đúng. Kể cả khi $P(\text{spam}) = 0.99999$ trong khi xác suất thật là 0.7, bộ phân loại vẫn chọn spam đúng. Chúng ta không cần xác suất đúng. Chúng ta cần người thắng đúng.

2. **Độ lệch cao, phương sai thấp.** Giả thiết độc lập là một tiên nghiệm mạnh. Nó ràng buộc mô hình mạnh mẽ, điều này ngăn chặn quá khớp. Với dữ liệu huấn luyện hạn chế, một mô hình sai một chút nhưng ổn định đánh bại một mô hình đúng về lý thuyết nhưng bất định dữ dội. Đây là sự đánh đổi độ lệch–phương sai đang diễn ra trong thực tế.

3. **Tín hiệu dư thừa triệt tiêu lẫn nhau.** Các đặc trưng tương quan cung cấp bằng chứng dư thừa. Bộ phân loại đếm bằng chứng đó hai lần, nhưng nó cũng đếm hai lần cho lớp đúng. Nếu "machine" và "learning" luôn xuất hiện cùng nhau, cả hai đều cung cấp bằng chứng cho lớp "tech". NB đếm chúng hai lần, nhưng nó đếm hai lần cho đúng lớp.

Lý do thứ tư mang tính thực dụng: Naive Bayes cực kỳ nhanh. Huấn luyện là một lượt duyệt dữ liệu để đếm tần số. Dự đoán là một phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*. Bạn có thể huấn luyện trên hàng triệu tài liệu trong vài giây. Tốc độ này nghĩa là bạn có thể lặp nhanh hơn, thử nhiều bộ đặc trưng hơn và chạy nhiều thí nghiệm hơn so với các mô hình chậm hơn.

### Toán học từng bước

Hãy đi qua một ví dụ cụ thể. Giả sử ta có hai lớp: spam và không phải spam. Từ vựng của ta có ba từ: "free", "money", "meeting".

Dữ liệu huấn luyện:
- Email spam nhắc đến "free" 80 lần, "money" 60 lần, "meeting" 10 lần (tổng cộng 150 từ)
- Email không phải spam nhắc đến "free" 5 lần, "money" 10 lần, "meeting" 100 lần (tổng cộng 115 từ)
- 40% email là spam, 60% không phải spam

Với làm trơn Laplace ($\alpha=1$):

$$
\begin{aligned}
P(\text{free} \mid \text{spam}) &= (80 + 1) / (150 + 3) = 81/153 = 0.529 \\
P(\text{money} \mid \text{spam}) &= (60 + 1) / (150 + 3) = 61/153 = 0.399 \\
P(\text{meeting} \mid \text{spam}) &= (10 + 1) / (150 + 3) = 11/153 = 0.072 \\[6pt]
P(\text{free} \mid \text{not-spam}) &= (5 + 1) / (115 + 3) = 6/118 = 0.051 \\
P(\text{money} \mid \text{not-spam}) &= (10 + 1) / (115 + 3) = 11/118 = 0.093 \\
P(\text{meeting} \mid \text{not-spam}) &= (100 + 1) / (115 + 3) = 101/118 = 0.856
\end{aligned}
$$

Email mới có chứa: "free" (2 lần), "money" (1 lần), "meeting" (0 lần).

$$
\begin{aligned}
\log P(\text{spam} \mid \text{email}) &= \log(0.4) + 2 \log(0.529) + 1 \log(0.399) + 0 \log(0.072) \\
&= -0.916 + 2(-0.637) + (-0.919) + 0 \\
&= -3.109 \\[6pt]
\log P(\text{not-spam} \mid \text{email}) &= \log(0.6) + 2 \log(0.051) + 1 \log(0.093) + 0 \log(0.856) \\
&= -0.511 + 2(-2.976) + (-2.375) + 0 \\
&= -8.838
\end{aligned}
$$

Spam thắng với khoảng cách rất lớn. Từ "free" xuất hiện hai lần là bằng chứng mạnh cho spam. Lưu ý rằng việc "meeting" không xuất hiện đóng góp số 0 vào cả hai tổng log ($0 \cdot \log P$) -- trong Multinomial NB, các từ vắng mặt không có tác dụng. Chính Bernoulli NB mới mô hình hóa tường minh sự vắng mặt của từ.

### Ba biến thể

Naive Bayes có ba biến thể. Mỗi biến thể mô hình hóa `P(feature | class)` theo cách khác nhau.

#### Multinomial Naive Bayes

Mô hình hóa mỗi đặc trưng như một số đếm. Phù hợp nhất với dữ liệu văn bản nơi đặc trưng là tần số từ hoặc giá trị TF-IDF.

$$
P(\text{word}_i \mid \text{class}) = \frac{\text{count of } \text{word}_i \text{ in class} + \alpha}{\text{total words in class} + \alpha \cdot \text{vocab\_size}}
$$

`alpha` là làm trơn Laplace (giải thích bên dưới). Biến thể này là con ngựa thồ cho phân loại văn bản.

#### Gaussian Naive Bayes

Mô hình hóa mỗi đặc trưng như một phân phối chuẩn. Phù hợp nhất với đặc trưng liên tục.

$$
P(x_i \mid \text{class}) = \frac{1}{\sqrt{2 \pi \cdot \text{var}}} \cdot \exp\left(-\frac{(x_i - \text{mean})^2}{2 \cdot \text{var}}\right)
$$

Mỗi lớp có trung bình và phương sai riêng cho từng đặc trưng. Cách này hoạt động tốt khi các đặc trưng thực sự tuân theo đường cong chuông trong mỗi lớp.

#### Bernoulli Naive Bayes

Mô hình hóa mỗi đặc trưng dưới dạng nhị phân (có mặt hoặc vắng mặt). Phù hợp nhất với văn bản ngắn hoặc vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đặc trưng nhị phân.

$$
P(\text{word}_i \mid \text{class}) = \frac{\text{docs in class containing } \text{word}_i + \alpha}{\text{total docs in class} + 2 \alpha}
$$

Khác với Multinomial, Bernoulli trừng phạt sự vắng mặt của một từ một cách tường minh. Nếu "free" thường xuất hiện trong spam nhưng vắng mặt trong email này, Bernoulli tính đó là bằng chứng chống lại spam.

### Khi nào dùng biến thể nào

| Biến thể | Kiểu đặc trưng | Phù hợp nhất cho | Ví dụ |
|----------|----------------|------------------|-------|
| Multinomial | Số đếm hoặc tần suất | Phân loại văn bản, túi từ (bag-of-words) | Spam email, phân loại chủ đề |
| Gaussian | Giá trị liên tục | Dữ liệu bảng có đặc trưng gần chuẩn | Phân loại Iris, dữ liệu cảm biến |
| Bernoulli | Nhị phân (0/1) | Văn bản ngắn, vector đặc trưng nhị phân | Spam SMS, đặc trưng có/không |

### Làm trơn Laplace

Điều gì xảy ra khi một từ xuất hiện trong dữ liệu kiểm tra nhưng chưa từng xuất hiện trong dữ liệu huấn luyện của một lớp cụ thể?

Không làm trơn: `P(word | class) = 0/N = 0`. Một số 0 nhân xuyên suốt toàn bộ tích làm cho `P(class | features) = 0`, bất kể mọi bằng chứng khác. Một từ chưa gặp duy nhất phá hủy toàn bộ dự đoán, dù có bao nhiêu bằng chứng khác ủng hộ nó đi chăng nữa.

Làm trơn Laplace cộng thêm một lượng đếm nhỏ `alpha` (thường là 1) vào mọi số đếm đặc trưng:

$$
P(\text{word}_i \mid \text{class}) = \frac{\text{count}(\text{word}_i, \text{class}) + \alpha}{\text{total\_words\_in\_class} + \alpha \cdot \text{vocab\_size}}
$$

Với $\alpha=1$, mọi từ đều có ít nhất một xác suất rất nhỏ. Từ "discombobulate" xuất hiện trong một email kiểm tra không còn giết chết xác suất spam. Việc làm trơn có cách diễn giải theo Bayes: nó tương đương với việc đặt một tiên nghiệm Dirichlet đều lên các phân phối từ.

Alpha cao hơn nghĩa là làm trơn mạnh hơn (các phân phối đều hơn). Alpha thấp hơn nghĩa là mô hình tin dữ liệu hơn. Alpha là một siêu tham số bạn tinh chỉnh.

Tác động của alpha:

| Alpha | Tác động | Khi nào dùng |
|-------|----------|--------------|
| 0.001 | Hầu như không làm trơn, tin dữ liệu | Tập huấn luyện rất lớn, không dự kiến có đặc trưng chưa gặp |
| 0.1 | Làm trơn nhẹ | Tập huấn luyện lớn |
| 1.0 | Làm trơn Laplace tiêu chuẩn | Điểm khởi đầu mặc định |
| 10.0 | Làm trơn mạnh, làm phẳng phân phối | Tập huấn luyện rất nhỏ, dự kiến có nhiều đặc trưng chưa gặp |

### Tính toán trong không gian log

Nhân hàng trăm xác suất (mỗi giá trị nhỏ hơn 1) gây tràn dưới số dấu phẩy động. Tích trở thành 0 trong số học dấu phẩy động dù giá trị thật là một số dương rất nhỏ.

Giải pháp: làm việc trong không gian log. Thay vì nhân các xác suất, hãy cộng logarit của chúng:

$$
\log P(\text{class} \mid x_1, x_2, \ldots, x_n) = \log P(\text{class}) + \sum_i \log P(x_i \mid \text{class})
$$

Điều này biến dự đoán thành một tích vô hướng (dot product):

```
log_scores = X @ log_feature_probs.T + log_class_priors
prediction = argmax(log_scores)
```

Phép nhân ma trận. Đó là lý do vì sao dự đoán của Naive Bayes nhanh đến vậy -- nó chính là phép toán giống như một mô hình tuyến tính một lớp.

### Naive Bayes so với hồi quy logistic

Cả hai đều là bộ phân loại tuyến tính cho văn bản. Khác biệt nằm ở chỗ chúng mô hình hóa cái gì.

| Khía cạnh | Naive Bayes | Hồi quy logistic |
|-----------|-------------|------------------|
| Loại | Sinh (mô hình hóa $P(X \mid Y)$) | Phân biệt (mô hình hóa $ P(Y \mid X)$) |
| Huấn luyện | Đếm tần số | Tối ưu hóa hàm mất mát |
| Dữ liệu ít | Tốt hơn (tiên nghiệm mạnh giúp ích) | Kém hơn (không đủ để ước lượng trọng số) |
| Dữ liệu lớn | Kém hơn (giả thiết sai gây hại) | Tốt hơn (ranh giới linh hoạt) |
| Đặc trưng | Giả định độc lập | Xử lý được tương quan |
| Tốc độ | Một lượt, rất nhanh | Tối ưu hóa lặp |
| Hiệu chuẩn | Xác suất kém | Xác suất tốt hơn |

Quy tắc kinh nghiệm: hãy bắt đầu với Naive Bayes. Nếu bạn có đủ dữ liệu và NB đi vào bình nguyên (plateau), hãy chuyển sang hồi quy logistic.

### Pipeline phân loại

```mermaid
flowchart TD
    A["Văn bản gốc"] --> B["Tách token"]
    B --> C["Dựng từ vựng"]
    C --> D["Đếm từ"]
    D --> E["Làm trơn"]
    E --> F["Tính log xác suất"]
    F --> G["Chọn lớp có điểm lớn nhất"]
```

Trong thực tế, ta làm việc trong không gian log để tránh tràn dưới số dấu phẩy động. Thay vì nhân nhiều xác suất nhỏ, ta cộng logarit của chúng:

$$
\log P(\text{class} \mid \text{features}) = \log P(\text{class}) + \sum_i \log P(\text{feature}_i \mid \text{class})
$$

![Cộng 1 vào số đếm của mọi từ rồi chuẩn hóa. Từ chưa xuất hiện trong một lớp sẽ có xác suất dương nhỏ.](assets/naive-bayes.png)

*Cộng 1 vào số đếm của mọi từ rồi chuẩn hóa. Từ chưa xuất hiện trong một lớp sẽ có xác suất dương nhỏ.*

## Thực hành

Mã trong `code/naive_bayes.py` cài đặt cả MultinomialNB và GaussianNB từ đầu.

### MultinomialNB

Cài đặt từ đầu:

1. **fit(X, y)**: Với mỗi lớp, đếm tần số của từng đặc trưng. Thêm làm trơn Laplace. Tính log xác suất. Lưu xác suất tiên nghiệm của lớp (log của tần số các lớp).

2. **predict_log_proba(X)**: Với mỗi mẫu, tính $\log P(\text{class})$ + tổng của $\log P(\text{feature}_i \mid \text{class})$ cho tất cả các lớp. Đây là một phép nhân ma trận: X @ log_probs.T + log_priors.

3. **predict(X)**: Trả về lớp có log xác suất cao nhất.

```python
class MultinomialNB:
    def __init__(self, alpha=1.0):
        self.alpha = alpha

    def fit(self, X, y):
        classes = np.unique(y)
        n_classes = len(classes)
        n_features = X.shape[1]

        self.classes_ = classes
        self.class_log_prior_ = np.zeros(n_classes)
        self.feature_log_prob_ = np.zeros((n_classes, n_features))

        for i, c in enumerate(classes):
            X_c = X[y == c]
            self.class_log_prior_[i] = np.log(X_c.shape[0] / X.shape[0])
            counts = X_c.sum(axis=0) + self.alpha
            self.feature_log_prob_[i] = np.log(counts / counts.sum())

        return self
```

Điểm mấu chốt: sau khi fit xong, dự đoán chỉ là một phép nhân ma trận cộng thêm một hệ số chệch (bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*). Đó là lý do vì sao Naive Bayes nhanh đến vậy.

### GaussianNB

Với đặc trưng liên tục, ta ước lượng trung bình và phương sai cho từng lớp và từng đặc trưng:

```python
class GaussianNB:
    def __init__(self):
        pass

    def fit(self, X, y):
        classes = np.unique(y)
        self.classes_ = classes
        self.means_ = np.zeros((len(classes), X.shape[1]))
        self.vars_ = np.zeros((len(classes), X.shape[1]))
        self.priors_ = np.zeros(len(classes))

        for i, c in enumerate(classes):
            X_c = X[y == c]
            self.means_[i] = X_c.mean(axis=0)
            self.vars_[i] = X_c.var(axis=0) + 1e-9
            self.priors_[i] = X_c.shape[0] / X.shape[0]

        return self
```

Dự đoán dùng PDF Gaussian cho từng đặc trưng, nhân lại với nhau (cộng trong không gian log).

### Minh họa: Phân loại văn bản

Mã sinh dữ liệu túi từ tổng hợp mô phỏng hai lớp (bài viết công nghệ so với bài viết thể thao). Mỗi lớp có một phân phối tần số từ khác nhau. MultinomialNB phân loại chúng bằng số đếm từ.

Dữ liệu tổng hợp hoạt động như sau: ta tạo ra 200 "từ" (cột đặc trưng). Các từ 0–39 có tần suất cao trong bài công nghệ và thấp trong bài thể thao. Các từ 80–119 có tần suất cao trong bài thể thao và thấp trong bài công nghệ. Các từ 40–79 có tần suất trung bình ở cả hai. Điều này tạo ra một tình huống thực tế nơi một số từ là dấu hiệu mạnh cho lớp, còn những từ khác chỉ là nhiễu.

### Minh họa: Đặc trưng liên tục

Mã sinh dữ liệu giống Iris (3 lớp, 4 đặc trưng, các cụm Gaussian). GaussianNB phân loại bằng trung bình và phương sai của từng lớp. Mỗi lớp có một trung tâm khác nhau (vector trung bình) và độ phân tán khác nhau (phương sai), mô phỏng dữ liệu thực tế nơi các phép đo khác nhau một cách có hệ thống giữa các danh mục.

Mã cũng minh họa:
- **So sánh làm trơn:** Huấn luyện MultinomialNB với các giá trị alpha khác nhau để thấy tác động của độ mạnh làm trơn lên độ chính xác.
- **Thí nghiệm kích thước tập huấn luyện:** Độ chính xác của NB cải thiện thế nào khi dữ liệu huấn luyện tăng từ 20 lên 1600 mẫu. NB đạt độ chính xác khá tốt ngay cả với rất ít mẫu -- đây là ưu thế chính của nó.
- **Ma trận nhầm lẫn:** Precision, recall và điểm F1 theo từng lớp để thấy NB mắc lỗi ở đâu.

### Tốc độ dự đoán

Dự đoán của Naive Bayes là một phép nhân ma trận. Với $n $ mẫu, $ d $ đặc trưng và $ k$ lớp:
- MultinomialNB: một phép nhân ma trận $(n \times d) \mathbin{@} (d \times k) = O(n \cdot d \cdot k)$
- GaussianNB: $n \cdot k $ lần tính PDF Gaussian, mỗi lần trên $ d $ đặc trưng $= O(n \cdot d \cdot k)$

Cả hai đều tuyến tính theo mọi chiều kích. So sánh với KNN (phải tính khoảng cách tới mọi điểm huấn luyện) hoặc SVM với kernel RBF (phải tính kernel với mọi vector hỗ trợ). NB nhanh hơn hàng bậc độ lớn, ở thời điểm dự đoán.

## Áp dụng

Với sklearn, cả hai biến thể chỉ là một dòng:

```python
from sklearn.naive_bayes import GaussianNB, MultinomialNB

gnb = GaussianNB()
gnb.fit(X_train, y_train)
print(f"GaussianNB accuracy: {gnb.score(X_test, y_test):.3f}")

mnb = MultinomialNB(alpha=1.0)
mnb.fit(X_train_counts, y_train)
print(f"MultinomialNB accuracy: {mnb.score(X_test_counts, y_test):.3f}")
```

Với phân loại văn bản dùng sklearn:

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

text_clf = Pipeline([
    ("vectorizer", CountVectorizer()),
    ("classifier", MultinomialNB(alpha=1.0)),
])

text_clf.fit(train_texts, train_labels)
accuracy = text_clf.score(test_texts, test_labels)
```

Mã trong `naive_bayes.py` so sánh cài đặt từ đầu với sklearn trên cùng dữ liệu để xác minh tính đúng đắn.

### TF-IDF với Naive Bayes

Số đếm từ thô cho mỗi từ trọng số như nhau ở mỗi lần xuất hiện. Nhưng những từ phổ biến như "the" và "is" xuất hiện thường xuyên trong mọi lớp -- chúng không mang thông tin. TF-IDF (Term Frequency - Inverse Document Frequency) giảm trọng số các từ phổ biến và tăng trọng số các từ hiếm, có sức phân biệt.

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

text_clf = Pipeline([
    ("tfidf", TfidfVectorizer()),
    ("classifier", MultinomialNB(alpha=0.1)),
])
```

Giá trị TF-IDF không âm, nên chúng dùng được với MultinomialNB. Sự kết hợp TF-IDF + MultinomialNB là một trong những baseline mạnh nhất cho phân loại văn bản. Nó thường vượt qua các mô hình phức tạp hơn trên những tập dữ liệu có ít hơn 10.000 mẫu huấn luyện.

### BernoulliNB cho văn bản ngắn

Với văn bản ngắn (tweet, SMS, tin nhắn chat), BernoulliNB có thể vượt trội hơn MultinomialNB. Văn bản ngắn có số đếm từ thấp, nên thông tin tần số mà MultinomialNB dựa vào bị nhiễu. BernoulliNB chỉ quan tâm đến sự có mặt hay vắng mặt, điều này đáng tin cậy hơn với văn bản ngắn.

```python
from sklearn.naive_bayes import BernoulliNB
from sklearn.feature_extraction.text import CountVectorizer

text_clf = Pipeline([
    ("vectorizer", CountVectorizer(binary=True)),
    ("classifier", BernoulliNB(alpha=1.0)),
])
```

Cờ `binary=True` trong CountVectorizer chuyển mọi số đếm thành 0/1. Nếu không có nó, BernoulliNB vẫn chạy nhưng nó đang nhìn thấy các số đếm mà nó không được thiết kế để xử lý.

### Hiệu chuẩn xác suất của NB

Xác suất của NB được hiệu chuẩn kém. Khi NB nói $P(\text{spam}) = 0.95$, xác suất thật có thể là 0.7. Nếu bạn cần ước lượng xác suất đáng tin cậy (ví dụ để đặt ngưỡng hoặc kết hợp với các mô hình khác), hãy dùng CalibratedClassifierCV của sklearn:

```python
from sklearn.calibration import CalibratedClassifierCV

calibrated_nb = CalibratedClassifierCV(MultinomialNB(), cv=5, method="sigmoid")
calibrated_nb.fit(X_train, y_train)
proba = calibrated_nb.predict_proba(X_test)
```

Cách này fit một hồi quy logistic trên điểm thô của NB bằng kiểm định chéo. Xác suất thu được gần với tần số lớp thật hơn nhiều.

### Những lỗi thường gặp

1. **Giá trị đặc trưng âm.** MultinomialNB yêu cầu đặc trưng không âm. Nếu bạn có giá trị âm (như TF-IDF với một số cài đặt hoặc đặc trưng đã chuẩn hóa), hãy dùng GaussianNB thay thế, hoặc dịch chuyển đặc trưng để chúng dương.

2. **Đặc trưng có phương sai bằng 0.** GaussianNB chia cho phương sai. Nếu một đặc trưng có phương sai bằng 0 trong một lớp (mọi giá trị giống nhau), phép tính xác suất sẽ hỏng. Mã thêm một số làm trơn nhỏ (1e-9) vào mọi phương sai để tránh điều này.

3. **Mất cân bằng lớp.** Nếu 99% email không phải spam, tiên nghiệm $P(\text{not-spam}) = 0.99$ mạnh đến mức nó lấn át bằng chứng độ hợp lý. Bạn có thể đặt xác suất tiên nghiệm của lớp thủ công hoặc dùng tham số class_prior trong sklearn.

4. **Thang đo đặc trưng.** MultinomialNB không cần chuẩn hóa thang đo (nó làm việc trên số đếm). GaussianNB cũng không cần chuẩn hóa thang đo (nó ước lượng thống kê theo từng đặc trưng). Đây là lợi thế so với hồi quy logistic và SVM, hai mô hình nhạy cảm với thang đo đặc trưng.

## Đầu ra của bài

Bài học này tạo ra:
- `outputs/skill-naive-bayes-chooser.md` -- một kỹ năng ra quyết định để chọn đúng biến thể NB
- `code/naive_bayes.py` -- MultinomialNB và GaussianNB từ đầu, kèm so sánh với sklearn

### Khi Naive Bayes thất bại

NB thất bại khi giả thiết độc lập gây ra thứ hạng sai (chứ không chỉ xác suất sai). Điều này xảy ra khi:

1. **Tương tác mạnh giữa các đặc trưng.** Nếu lớp phụ thuộc vào tổ hợp của hai đặc trưng nhưng không phụ thuộc vào từng đặc trưng riêng lẻ (các mẫu kiểu XOR), NB sẽ bỏ lỡ hoàn toàn. Mỗi đặc trưng riêng lẻ không cung cấp bằng chứng nào, và NB không thể kết hợp chúng theo cách phi tuyến.

2. **Các đặc trưng tương quan cao với bằng chứng ngược chiều.** Nếu đặc trưng A nói "spam" và đặc trưng B nói "không phải spam", nhưng A và B tương quan hoàn hảo (trong thực tế chúng luôn đồng thuận), NB sẽ thấy bằng chứng mâu thuẫn ở nơi thực ra không có mâu thuẫn.

3. **Tập huấn luyện rất lớn.** Khi có đủ dữ liệu, các mô hình phân biệt như hồi quy logistic học được ranh giới quyết định thật và vượt qua NB. Giả thiết độc lập vốn giúp ích khi dữ liệu ít giờ lại kìm hãm mô hình.

Trong thực tế, những kiểu thất bại này hiếm gặp với phân loại văn bản. Đặc trưng văn bản nhiều, từng đặc trưng yếu, và sai số của giả thiết độc lập có xu hướng triệt tiêu lẫn nhau. Với dữ liệu bảng có ít đặc trưng tương quan mạnh, hãy cân nhắc hồi quy logistic hoặc các mô hình dựa trên cây trước.

## Bài tập

1. **Thí nghiệm làm trơn.** Huấn luyện MultinomialNB trên dữ liệu văn bản với các giá trị alpha 0.01, 0.1, 1.0, 10.0 và 100.0. Vẽ độ chính xác theo alpha. Hiệu năng đạt đỉnh ở đâu? Vì sao alpha quá cao làm giảm hiệu năng?

2. **Kiểm tra tính độc lập của đặc trưng.** Lấy một tập dữ liệu văn bản thật. Chọn hai từ rõ ràng tương quan ("machine" và "learning"). Tính $P(\text{word}_1 \mid \text{class}) \cdot P(\text{word}_2 \mid \text{class})$ và so với $ P(\text{word}_1 \text{ AND } \text{word}_2 \mid \text{class})$. Giả thiết độc lập sai đến mức nào? Nó có ảnh hưởng tới độ chính xác phân loại không?

3. **Cài đặt Bernoulli.** Mở rộng mã với một lớp BernoulliNB. Chuyển túi từ sang nhị phân (có/không) rồi so độ chính xác với MultinomialNB trên dữ liệu văn bản. Khi nào Bernoulli thắng?

4. **NB so với hồi quy logistic.** Huấn luyện cả hai trên dữ liệu văn bản. Bắt đầu với 100 mẫu huấn luyện và tăng lên 10.000. Vẽ độ chính xác theo kích thước tập huấn luyện cho cả hai. Đến điểm nào thì hồi quy logistic vượt qua Naive Bayes?

5. **Bộ lọc spam.** Xây dựng một bộ phân loại spam hoàn chỉnh: tách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* văn bản email thô, dựng từ vựng, tạo đặc trưng túi từ, huấn luyện MultinomialNB, đánh giá bằng precision và recall (không chỉ accuracy -- vì sao?).

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa thực sự |
|-----------|---------------------|-----------------|
| Naive Bayes | "Bộ phân loại xác suất đơn giản" | Một bộ phân loại áp dụng định lý Bayes với giả định các đặc trưng độc lập có điều kiện khi đã biết lớp |
| Độc lập có điều kiện | "Các đặc trưng không ảnh hưởng lẫn nhau" | $P(A, B \mid C) = P(A \mid C) \cdot P(B \mid C)$ -- khi đã biết $ C $, biết $ B $ không cho bạn thêm thông tin gì về $ A$ |
| Làm trơn Laplace | "Làm trơn cộng một" | Cộng thêm một lượng đếm nhỏ vào mọi đặc trưng để ngăn xác suất bằng 0 chi phối dự đoán |
| Tiên nghiệm (prior) | "Điều bạn tin trước khi thấy dữ liệu" | $P(\text{class})$ -- xác suất của từng lớp trước khi quan sát đặc trưng nào |
| Độ hợp lý (likelihood) | "Dữ liệu khớp với giả thuyết đến đâu" | $P(\text{features} \mid \text{class})$ -- xác suất quan sát các đặc trưng này nếu biết lớp |
| Hậu nghiệm (posterior) | "Điều bạn tin sau khi thấy dữ liệu" | $P(\text{class} \mid \text{features})$ -- xác suất cập nhật của lớp sau khi quan sát đặc trưng |
| Mô hình sinh (generative) | "Mô hình hóa cách dữ liệu được sinh ra" | Một mô hình học $P(X \mid Y)$ và $ P(Y)$, rồi dùng định lý Bayes để có $ P(Y \mid X)$ |
| Mô hình phân biệt (discriminative) | "Mô hình hóa ranh giới quyết định" | Một mô hình học trực tiếp $P(Y \mid X)$ mà không mô hình hóa cách $ X$ được sinh ra |
| Log xác suất | "Tránh tràn dưới" | Làm việc với $\log P $ thay vì $ P$ để ngăn tích của nhiều số nhỏ trở thành 0 trong số học dấu phẩy động |

## Đọc thêm

- [scikit-learn Naive Bayes docs](https://scikit-learn.org/stable/modules/naive_bayes.html) -- cả ba biến thể kèm chi tiết toán học
- [McCallum and Nigam, A Comparison of Event Models for Naive Bayes Text Classification (1998)](https://www.cs.cmu.edu/~knigam/papers/multinomial-aaaiws98.pdf) -- so sánh kinh điển giữa Multinomial và Bernoulli cho văn bản
- [Rennie et al., Tackling the Poor Assumptions of Naive Bayes Text Classifiers (2003)](https://people.csail.mit.edu/jrennie/papers/icml03-nb.pdf) -- các cải tiến cho NB trong văn bản
- [Ng and Jordan, On Discriminative vs. Generative Classifiers (2001)](https://ai.stanford.edu/~ang/papers/nips01-discriminativegenerative.pdf) -- chứng minh NB hội tụ nhanh hơn LR khi có ít dữ liệu

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/ml-pipelines) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/time-series)
