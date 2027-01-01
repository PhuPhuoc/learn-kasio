---
schema: 1
id: what-is-machine-learning
legacyId: phase-02-ml-fundamentals/01-what-is-machine-learning
title: Học máy là gì?
order: 1
numLabel: "01"
durationMin: 45
type: Kiến thức
language: Python
prereq: Phase 1 (Nền tảng toán học)
summary: Học máy là dạy máy tính tìm ra quy luật trong dữ liệu thay vì viết quy
  tắc bằng tay.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/01-what-is-machine-learning/docs/en.md
---

## Mục tiêu học tập

- Giải thích khác biệt giữa học có giám sát *(chú thích: học từ dữ liệu có nhãn đáp án)*, học không giám sát *(chú thích: tìm cấu trúc trong dữ liệu không nhãn)* và học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)*, rồi xác định loại nào phù hợp với một bài toán cho trước
- Tự triển khai bộ phân loại tâm gần nhất từ đầu và đánh giá nó so với mốc đoán ngẫu nhiên
- Phân biệt nhiệm vụ phân loại và hồi quy, đồng thời chọn hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* phù hợp cho từng loại
- Đánh giá xem một bài toán kinh doanh cho trước có phù hợp với học máy hay được giải quyết tốt hơn bằng các quy tắc xác định

## Vấn đề

Bạn muốn xây dựng một bộ lọc thư rác. Cách truyền thống là ngồi xuống và viết hàng trăm quy tắc. “Nếu email chứa ‘FREE MONEY’, đánh dấu là thư rác. Nếu email có hơn 3 dấu chấm than, đánh dấu là thư rác.” Bạn dành hàng tuần để viết quy tắc. Rồi những kẻ gửi thư rác thay đổi cách dùng từ. Các quy tắc của bạn hỏng. Bạn lại viết thêm quy tắc. Vòng lặp này không bao giờ kết thúc.

Học máy lật ngược tình thế. Thay vì viết quy tắc, bạn đưa cho máy tính hàng nghìn email đã được gắn nhãn (“thư rác” hoặc “không phải thư rác”) và để nó tự tìm ra các quy tắc. Máy tính phát hiện những quy luật mà bạn sẽ không bao giờ nghĩ tới. Khi những kẻ gửi thư rác thay đổi chiến thuật, bạn huấn luyện lại trên dữ liệu mới thay vì viết lại mã.

Sự chuyển dịch từ “lập trình quy tắc” sang “học từ dữ liệu” này là cốt lõi của học máy. Mọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* gợi ý, trợ lý giọng nói, xe tự lái và mô hình ngôn ngữ đều hoạt động theo cách này.

## Khái niệm

### Học từ dữ liệu, không phải từ quy tắc

Lập trình truyền thống và học máy giải quyết vấn đề theo hai hướng ngược nhau.

```mermaid
flowchart LR
    subgraph Traditional["Traditional Programming"]
        direction LR
        R[Rules] --> P1[Program]
        D1[Data] --> P1
        P1 --> O1[Output]
    end

    subgraph ML["Machine Learning"]
        direction LR
        D2[Data] --> P2[Learning Algorithm]
        O2[Expected Output] --> P2
        P2 --> M[Model / Rules]
    end
```

Lập trình truyền thống: bạn viết ra quy tắc. Chương trình áp dụng chúng lên dữ liệu để tạo đầu ra.

Học máy: bạn cung cấp dữ liệu và các đầu ra mong đợi. Thuật toán tự khám phá ra các quy tắc.

“Mô hình” thu được sau khi huấn luyện CHÍNH LÀ các quy tắc, được mã hóa dưới dạng số (trọng số, tham số). Nó khái quát hóa từ các ví dụ đã thấy để đưa ra dự đoán trên dữ liệu mà nó chưa từng thấy.

### Ba loại học máy

```mermaid
flowchart TD
    ML[Machine Learning] --> SL[Supervised Learning]
    ML --> UL[Unsupervised Learning]
    ML --> RL[Reinforcement Learning]

    SL --> C[Classification]
    SL --> R[Regression]

    UL --> CL[Clustering]
    UL --> DR[Dimensionality Reduction]

    RL --> PO[Policy Optimization]
    RL --> VL[Value Learning]
```

**Học có giám sát**: Bạn có các cặp đầu vào - đầu ra. Mô hình học cách ánh xạ đầu vào sang đầu ra.
- “Đây là 10.000 bức ảnh được gắn nhãn mèo hoặc chó. Hãy học cách phân biệt chúng.”
- “Đây là các đặc trưng và giá của những căn nhà. Hãy học cách dự đoán giá.”

**Học không giám sát**: Bạn chỉ có đầu vào. Không có nhãn. Mô hình tự tìm cấu trúc.
- “Đây là 10.000 lịch sử mua hàng của khách hàng. Hãy tìm các nhóm tự nhiên.”
- “Đây là các điểm dữ liệu 1.000 chiều. Hãy giảm xuống 2 chiều trong khi vẫn giữ cấu trúc.”

**Học tăng cường**: Một tác tử thực hiện hành động trong môi trường và nhận phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* hoặc hình phạt. Nó học một chiến lược (chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*) để tối đa hóa tổng phần thưởng.
- “Hãy chơi trò chơi này. +1 khi thắng, -1 khi thua. Hãy tìm ra một chiến lược.”
- “Hãy điều khiển cánh tay robot này. +1 khi nhặt được vật, -0.01 cho mỗi giây lãng phí.”

Hầu hết những gì bạn sẽ xây dựng trong thực tế đều dùng học có giám sát. Học không giám sát phổ biến trong tiền xử lý và khám phá dữ liệu. Học tăng cường làm nền tảng cho AI trò chơi, robotics và RLHF *(chú thích: học tăng cường từ phản hồi con người)* cho mô hình ngôn ngữ.

### Ngoài ba loại lớn

Ba phạm trù ở trên rất rõ ràng, nhưng học máy trong thực tế thường làm mờ ranh giới.

**Học bán giám sát** sử dụng một tập nhỏ dữ liệu có nhãn và một tập lớn dữ liệu chưa có nhãn. Bạn có thể có 100 ảnh y tế có nhãn và 100.000 ảnh chưa có nhãn. Các kỹ thuật gồm:

- **Lan truyền nhãn:** Xây một đồ thị nối các điểm dữ liệu tương tự. Nhãn lan từ các nút có nhãn sang các nút lân cận chưa có nhãn qua đồ thị.
- **Gán nhãn giả:** Huấn luyện một mô hình trên dữ liệu có nhãn, dùng nó để dự đoán nhãn cho dữ liệu chưa có nhãn, rồi huấn luyện lại trên toàn bộ dữ liệu. Mô hình tự khởi tạo tập huấn luyện của chính nó.
- **Chính quy hóa tính nhất quán:** Mô hình nên đưa ra cùng một dự đoán cho một đầu vào và một phiên bản bị nhiễu nhẹ của đầu vào đó. Kỹ thuật này hoạt động ngay cả khi không có nhãn.

**Học tự giám sát** tạo ra tín hiệu giám sát từ chính dữ liệu. Không cần nhãn do con người cung cấp. Mô hình tự tạo ra nhiệm vụ dự đoán của nó từ cấu trúc của dữ liệu.

- **Mô hình hóa ngôn ngữ có mặt nạ (BERT):** Che 15% số từ trong một câu, huấn luyện mô hình dự đoán các từ còn thiếu. “Nhãn” đến từ văn bản gốc.
- **Học tương phản (SimCLR):** Lấy một ảnh, tạo hai phiên bản tăng cường. Huấn luyện mô hình nhận ra chúng đến từ cùng một ảnh, đồng thời phân biệt chúng với các phiên bản tăng cường của những ảnh khác.
- **Dự đoán token tiếp theo (GPT):** Dự đoán từ tiếp theo dựa trên tất cả các từ trước đó. Mọi tài liệu văn bản đều trở thành một mẫu huấn luyện.

Đây không phải là các phạm trù tách biệt khỏi ba loại lớn. Chúng là những chiến lược kết hợp các ý tưởng học có giám sát và học không giám sát. Học tự giám sát về mặt kỹ thuật là học có giám sát (mô hình dự đoán một thứ gì đó), nhưng nhãn được sinh tự động chứ không phải do con người tạo ra.

### Phân loại và hồi quy

Đây là hai nhiệm vụ chính của học có giám sát.

| Khía cạnh | Phân loại | Hồi quy |
|--------|---------------|------------|
| Đầu ra | Các hạng mục rời rạc | Các số liên tục |
| Ví dụ | “Email này có phải thư rác không?” | “Giá nhà sẽ là bao nhiêu?” |
| Không gian đầu ra | {mèo, chó, chim} | Mọi số thực |
| Hàm mất mát | Cross-entropy, độ chính xác | Mean squared error, MAE |
| Quyết định | Ranh giới giữa các lớp | Một đường cong khớp dữ liệu |

Phân loại trả lời câu hỏi “hạng mục nào?”. Hồi quy trả lời câu hỏi “bao nhiêu?”.

Một số bài toán có thể được đặt theo cả hai cách. Dự đoán một cổ phiếu tăng hay giảm là phân loại. Dự đoán giá chính xác là hồi quy.

### Quy trình ML

Mọi dự án học máy đều đi theo cùng một quy trình, bất kể thuật toán nào.

```mermaid
flowchart LR
    A[Collect Data] --> B[Clean & Explore]
    B --> C[Feature Engineering]
    C --> D[Split Data]
    D --> E[Train Model]
    E --> F[Evaluate]
    F -->|Not good enough| C
    F -->|Good enough| G[Deploy]
    G --> H[Monitor]
    H -->|Performance drops| A
```

**Thu thập dữ liệu**: Thu thập dữ liệu thô. Dữ liệu nhiều gần như luôn tốt hơn, nhưng chất lượng quan trọng hơn số lượng.

**Làm sạch và khám phá**: Xử lý giá trị thiếu, loại bỏ bản trùng lặp, trực quan hóa phân phối, phát hiện bất thường. Bước này thường chiếm 60-80% tổng thời gian dự án.

**Kỹ thuật đặc trưng**: Biến đổi dữ liệu thô thành các đặc trưng mà mô hình có thể dùng. Biến ngày thành thứ trong tuần. Chuẩn hóa các cột số. Mã hóa các biến phân loại. Đặc trưng tốt quan trọng hơn thuật toán phức tạp.

**Chia dữ liệu**: Chia thành tập huấn luyện, xác thực và kiểm thử. Mô hình học trên dữ liệu huấn luyện, bạn tinh chỉnh siêu tham số trên dữ liệu xác thực, và bạn báo cáo hiệu năng cuối cùng trên dữ liệu kiểm thử.

**Huấn luyện mô hình**: Đưa dữ liệu huấn luyện vào một thuật toán. Thuật toán điều chỉnh các tham số bên trong để giảm thiểu một hàm mất mát.

**Đánh giá**: Đo hiệu năng trên dữ liệu xác thực/kiểm thử. Nếu hiệu năng chưa chấp nhận được, quay lại và thử các đặc trưng, thuật toán hoặc siêu tham số khác.

**Triển khai**: Đưa mô hình vào môi trường sản xuất, nơi nó đưa ra dự đoán trên dữ liệu mới.

**Giám sát**: Theo dõi hiệu năng theo thời gian. Phân phối dữ liệu thay đổi (dịch chuyển dữ liệu), và các mô hình suy giảm. Khi hiệu năng giảm, hãy huấn luyện lại.

### Tập huấn luyện, xác thực và kiểm thử

Đây là khái niệm quan trọng nhất mà người mới học thường làm sai. Bạn phải đánh giá mô hình của mình trên dữ liệu mà nó chưa từng thấy trong quá trình huấn luyện. Nếu không, bạn đang đo khả năng ghi nhớ chứ không phải khả năng học.

```mermaid
flowchart LR
    subgraph Dataset["Full Dataset (100%)"]
        direction LR
        TR["Training Set (70%)"]
        VA["Validation Set (15%)"]
        TE["Test Set (15%)"]
    end

    TR -->|Train model| M[Model]
    M -->|Tune hyperparameters| VA
    VA -->|Final evaluation| TE
```

| Tập | Mục đích | Khi nào dùng | Kích thước điển hình |
|-------|---------|-----------|-------------|
| Huấn luyện | Mô hình học từ dữ liệu này | Trong khi huấn luyện | 60-80% |
| Xác thực | Tinh chỉnh siêu tham số, so sánh mô hình | Sau mỗi lần huấn luyện | 10-20% |
| Kiểm thử | Ước lượng hiệu năng cuối cùng không thiên lệch | Một lần, ở cuối cùng | 10-20% |

Tập kiểm thử là thiêng liêng. Bạn chỉ nhìn vào nó đúng một lần. Nếu bạn liên tục điều chỉnh mô hình dựa trên hiệu năng kiểm thử, bạn đang thực chất huấn luyện trên tập kiểm thử và những con số bạn báo cáo trở nên vô nghĩa.

Với tập dữ liệu nhỏ, hãy dùng kiểm định chéo k-fold: chia dữ liệu thành $k $ phần, huấn luyện trên $ k-1$ phần, xác thực trên phần còn lại, xoay vòng, rồi lấy trung bình kết quả.

### Quá khớp và thiếu khớp

```mermaid
flowchart LR
    subgraph UF["Underfitting"]
        U1["Model too simple"]
        U2["High bias"]
        U3["Misses patterns"]
    end

    subgraph GF["Good Fit"]
        G1["Right complexity"]
        G2["Balanced"]
        G3["Generalizes well"]
    end

    subgraph OF["Overfitting"]
        O1["Model too complex"]
        O2["High variance"]
        O3["Memorizes noise"]
    end

    UF -->|Increase complexity| GF
    GF -->|Too much complexity| OF
```

**Thiếu khớp**: Mô hình quá đơn giản để nắm bắt các quy luật trong dữ liệu. Một đường thẳng cố gắng khớp một quan hệ cong. Lỗi huấn luyện cao. Lỗi kiểm thử cao.

**Quá khớp**: Mô hình quá phức tạp và ghi nhớ dữ liệu huấn luyện, kể cả nhiễu của nó. Một đường cong ngoằn ngoèo đi qua mọi điểm huấn luyện nhưng thất bại trên dữ liệu mới. Lỗi huấn luyện thấp. Lỗi kiểm thử cao.

**Khớp tốt**: Mô hình nắm bắt các quy luật thật mà không ghi nhớ nhiễu. Lỗi huấn luyện và lỗi kiểm thử đều tương đối thấp.

Dấu hiệu của quá khớp:
- Độ chính xác trên tập huấn luyện cao hơn nhiều so với độ chính xác trên tập xác thực
- Mô hình hoạt động tốt trên dữ liệu huấn luyện nhưng kém trên dữ liệu mới
- Thêm dữ liệu huấn luyện giúp cải thiện hiệu năng (mô hình đang ghi nhớ chứ không phải đang học)

Cách khắc phục quá khớp:
- Thu thập thêm dữ liệu huấn luyện
- Giảm độ phức tạp của mô hình (ít tham số hơn, kiến trúc đơn giản hơn)
- Chính quy hóa (thêm một hình phạt cho các trọng số lớn)
- Dropout (đặt ngẫu nhiên một số nơ-ron về 0 trong quá trình huấn luyện)
- Dừng sớm (dừng huấn luyện khi lỗi xác thực bắt đầu tăng)

Cách khắc phục thiếu khớp:
- Dùng một mô hình phức tạp hơn
- Thêm đặc trưng
- Giảm chính quy hóa
- Huấn luyện lâu hơn

### Sự đánh đổi giữa độ lệch và phương sai

Đây là khung toán học đằng sau quá khớp và thiếu khớp.

**Độ lệch**: Lỗi do những giả định sai trong mô hình. Một mô hình tuyến tính có độ lệch cao khi quan hệ thật là phi tuyến. Độ lệch cao dẫn đến thiếu khớp.

**Phương sai**: Lỗi do tính nhạy cảm với những dao động nhỏ trong dữ liệu huấn luyện. Một mô hình có phương sai cao đưa ra các dự đoán rất khác nhau khi được huấn luyện trên các tập con khác nhau của dữ liệu. Phương sai cao dẫn đến quá khớp.

| Độ phức tạp của mô hình | Độ lệch | Phương sai | Kết quả |
|-----------------|------|----------|--------|
| Quá thấp (mô hình tuyến tính cho dữ liệu cong) | Cao | Thấp | Thiếu khớp |
| Vừa phải | Trung bình | Trung bình | Khái quát hóa tốt |
| Quá cao (đa thức bậc 20 cho 10 điểm) | Thấp | Cao | Quá khớp |

$\text{Total error} = \text{Bias}^2 + \text{Variance} + \text{Irreducible noise}$

Bạn không thể giảm nhiễu không thể giảm (đó là tính ngẫu nhiên trong chính dữ liệu). Bạn muốn tìm điểm ngọt nơi $\text{bias}^2 + \text{variance}$ được tối thiểu hóa.

### Định lý No Free Lunch

Không có một thuật toán đơn lẻ nào hoạt động tốt nhất cho mọi bài toán. Một thuật toán hoạt động tốt trên lớp bài toán này sẽ hoạt động kém trên lớp bài toán khác. Đây là lý do vì sao các nhà khoa học dữ liệu thử nhiều thuật toán và so sánh kết quả.

Trong thực tế, lựa chọn phụ thuộc vào:
- Bạn có bao nhiêu dữ liệu
- Có bao nhiêu đặc trưng
- Quan hệ là tuyến tính hay phi tuyến
- Bạn có cần khả năng diễn giải hay không
- Bạn có thể chi trả bao nhiêu tài nguyên tính toán

### Khi nào KHÔNG nên sử dụng học máy

Học máy mạnh mẽ nhưng không phải lúc nào cũng là công cụ đúng. Trước khi với tay tới một mô hình, hãy tự hỏi liệu bạn có thực sự cần nó hay không.

**Không nên dùng học máy khi:**

- **Quy tắc đơn giản và được định nghĩa rõ ràng.** Tính thuế, thuật toán sắp xếp, chuyển đổi đơn vị. Nếu bạn có thể viết logic trong vài câu lệnh if, một mô hình sẽ thêm độ phức tạp mà không mang lại lợi ích.
- **Bạn không có dữ liệu hoặc có rất ít dữ liệu.** Học máy cần các ví dụ để học. Với 10 điểm dữ liệu, bạn không thể huấn luyện bất cứ thứ gì có ý nghĩa. Hãy thu thập dữ liệu trước.
- **Chi phí của việc sai là thảm khốc và bạn cần sự đúng đắn được đảm bảo.** Tính liều thuốc y tế, điều khiển lò phản ứng hạt nhân, xác minh mật mã. Các mô hình học máy mang tính xác suất. Đôi khi chúng sẽ sai. Nếu “đôi khi sai” là không thể chấp nhận, hãy dùng các phương pháp xác định.
- **Một bảng tra cứu hoặc heuristic giải quyết được bài toán.** Nếu một ngưỡng hoặc bảng đơn giản bao phủ 99% trường hợp, việc thêm học máy làm tăng chi phí bảo trì mà không cải thiện đáng kể.
- **Bạn không thể giải thích quyết định và khả năng diễn giải là bắt buộc.** Các ngành được quản lý chặt (cho vay, bảo hiểm, tư pháp hình sự) đôi khi yêu cầu mọi quyết định phải được giải thích đầy đủ. Một số mô hình học máy có thể diễn giải được (hồi quy tuyến tính, cây quyết định nhỏ). Hầu hết thì không.
- **Bài toán thay đổi nhanh hơn tốc độ bạn có thể huấn luyện lại.** Nếu các quy tắc thay đổi hàng ngày và việc huấn luyện lại mất một tuần, mô hình sẽ luôn lỗi thời.

Hãy dùng sơ đồ quyết định này:

```mermaid
flowchart TD
    A["Do you have data?"] -->|No| B["Collect data first or use rules"]
    A -->|Yes| C["Can you write the rules explicitly?"]
    C -->|"Yes, and they are simple"| D["Use rules. Skip ML."]
    C -->|"No, or they are too complex"| E["Is the cost of errors acceptable?"]
    E -->|"No, need guaranteed correctness"| F["Use deterministic methods"]
    E -->|Yes| G["Do you need explainability?"]
    G -->|"Yes, strictly"| H["Use interpretable models only"]
    G -->|"No, or partially"| I["Use ML"]
    I --> J["Do you have enough labeled data?"]
    J -->|Yes| K["Supervised learning"]
    J -->|"Some labels"| L["Semi-supervised learning"]
    J -->|"No labels"| M["Unsupervised or self-supervised"]
```

![Sơ đồ minh họa](assets/f3-learning-boundary.png)

## Tự xây dựng

Đoạn mã trong `code/ml_intro.py` triển khai bộ phân loại tâm gần nhất từ đầu, thuật toán học máy đơn giản nhất có thể. Nó minh họa ý tưởng cốt lõi: học từ dữ liệu, rồi dự đoán trên dữ liệu mới.

### Bước 1: Bộ phân loại tâm gần nhất từ đầu

Bộ phân loại tâm gần nhất tính tâm (giá trị trung bình) của mỗi lớp trong dữ liệu huấn luyện. Để dự đoán, nó gán mỗi điểm mới cho lớp có tâm gần nhất.

```python
class NearestCentroid:
    def fit(self, X, y):
        self.classes = np.unique(y)
        self.centroids = np.array([
            X[y == c].mean(axis=0) for c in self.classes
        ])

    def predict(self, X):
        distances = np.array([
            np.sqrt(((X - c) ** 2).sum(axis=1))
            for c in self.centroids
        ])
        return self.classes[distances.argmin(axis=0)]
```

Đó là toàn bộ thuật toán. Fit tính hai giá trị trung bình. Predict tính khoảng cách. Không hạ gradient, không lặp, không siêu tham số.

### Bước 2: Huấn luyện trên dữ liệu tổng hợp

Chúng ta tạo một tập dữ liệu phân loại 2D với hai lớp chồng lấn nhẹ lên nhau. Bộ phân loại tâm vẽ một ranh giới quyết định tuyến tính giữa các tâm của hai lớp.

```python
rng = np.random.RandomState(42)
X_class0 = rng.randn(100, 2) + np.array([1.0, 1.0])
X_class1 = rng.randn(100, 2) + np.array([-1.0, -1.0])
X = np.vstack([X_class0, X_class1])
y = np.array([0] * 100 + [1] * 100)
```

### Bước 3: So sánh với mốc cơ sở

Mọi mô hình học máy nên được so sánh với một mốc cơ sở tầm thường. Ở đây, mốc cơ sở dự đoán một lớp ngẫu nhiên. Nếu mô hình học máy của bạn không vượt qua được việc đoán ngẫu nhiên, thì có điều gì đó sai.

```python
baseline_preds = rng.choice([0, 1], size=len(y_test))
baseline_acc = np.mean(baseline_preds == y_test)
```

Bộ phân loại tâm gần nhất nên đạt độ chính xác khoảng 90%+ trên tập dữ liệu sạch này. Mốc ngẫu nhiên đạt khoảng 50%.

### Vì sao điều này quan trọng

Bộ phân loại tâm gần nhất cực kỳ đơn giản. Nó không có siêu tham số, không lặp, không hạ gradient. Tuy vậy, nó nắm bắt mô thức nền tảng của học máy:

1. **Học** một biểu diễn từ dữ liệu huấn luyện (các tâm)
2. **Dự đoán** trên dữ liệu mới dùng biểu diễn đó (khoảng cách gần nhất)
3. **Đánh giá** so với một mốc cơ sở (đoán ngẫu nhiên)

Mọi thuật toán học máy, từ hồi quy logistic đến transformer, đều tuân theo cùng mô thức ba bước này. Biểu diễn trở nên phức tạp hơn, nhưng quy trình vẫn giữ nguyên.

### Bước 4: Những gì bộ phân loại tâm không làm được

Bộ phân loại tâm gần nhất giả định mỗi lớp tạo thành một cụm duy nhất. Nó vẽ các ranh giới quyết định tuyến tính. Nó thất bại khi:

- Các lớp có nhiều cụm (ví dụ, chữ số “1” có thể được viết theo nhiều cách khác nhau)
- Ranh giới quyết định là phi tuyến (ví dụ, một lớp bao quanh một lớp khác)
- Các đặc trưng có thang đo rất khác nhau (khoảng cách bị chi phối bởi đặc trưng có thang đo lớn nhất)

Những hạn chế này là động lực cho mọi thuật toán khác mà bạn sẽ học. K láng giềng gần nhất xử lý nhiều cụm. Cây quyết định xử lý ranh giới phi tuyến. Chuẩn hóa đặc trưng khắc phục vấn đề thang đo. Mỗi bài học xây dựng trên những hạn chế của bài trước.

## Áp dụng

sklearn cung cấp `NearestCentroid` và các bộ sinh dữ liệu tổng hợp:

```python
from sklearn.neighbors import NearestCentroid
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split

X, y = make_classification(
    n_samples=500, n_features=2, n_redundant=0,
    n_clusters_per_class=1, random_state=42
)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3)

clf = NearestCentroid()
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.3f}")
```

## Đầu ra của bài

Bài học này tạo ra `outputs/prompt-ml-problem-framer.md` -- một prompt biến những bài toán kinh doanh mơ hồ thành các nhiệm vụ học máy cụ thể. Đưa vào đó một mô tả bài toán (“chúng tôi muốn giảm tỷ lệ rời bỏ khách hàng” hoặc “dự báo nhu cầu cho quý tới”) và nó sẽ xác định loại học, định nghĩa mục tiêu dự đoán, liệt kê các đặc trưng ứng viên, chọn một chỉ số thành công, thiết lập mốc cơ sở, và chỉ ra các cạm bẫy như rò rỉ dữ liệu hoặc mất cân bằng lớp. Hãy dùng nó ở đầu bất kỳ dự án học máy nào để tránh xây sai thứ.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Mô hình | “AI” | Một hàm toán học có các tham số học được, ánh xạ đầu vào sang đầu ra |
| Huấn luyện | “Dạy AI” | Chạy một thuật toán tối ưu để điều chỉnh tham số mô hình sao cho các dự đoán khớp với đầu ra đã biết |
| Đặc trưng | “Một cột đầu vào” | Một thuộc tính đo được của dữ liệu mà mô hình dùng để đưa ra dự đoán |
| Nhãn | “Đáp án” | Đầu ra đã biết của một mẫu huấn luyện, được dùng để tính tín hiệu lỗi |
| Siêu tham số | “Một thiết lập bạn tinh chỉnh” | Một tham số được đặt trước khi huấn luyện để kiểm soát quá trình học (tốc độ học, số lớp) |
| Hàm mất mát | “Mô hình sai bao nhiêu” | Một hàm đo khoảng cách giữa đầu ra dự đoán và đầu ra thực tế, mà quá trình huấn luyện cố gắng tối thiểu hóa |
| Quá khớp | “Nó ghi nhớ bài kiểm tra” | Mô hình học nhiễu đặc thù của tập huấn luyện thay vì các quy luật tổng quát, nên thất bại trên dữ liệu mới |
| Thiếu khớp | “Nó chẳng học được gì” | Mô hình quá đơn giản để nắm bắt các quy luật thật trong dữ liệu |
| Khái quát hóa | “Nó hoạt động trên dữ liệu mới” | Khả năng của mô hình đưa ra dự đoán chính xác trên dữ liệu mà nó không được huấn luyện |
| Kiểm định chéo | “Kiểm tra trên các mảnh khác nhau” | Liên tục chia dữ liệu thành các fold huấn luyện/kiểm thử và lấy trung bình kết quả, cho một ước lượng hiệu năng bền vững hơn |
| Chính quy hóa | “Giữ trọng số nhỏ” | Thêm một số hạng phạt vào hàm mất mát để ngăn mô hình quá phức tạp |
| Dịch chuyển dữ liệu | “Thế giới đã thay đổi” | Phân phối thống kê của dữ liệu đầu vào dịch chuyển theo thời gian, làm suy giảm hiệu năng mô hình |

## Bài tập

1. Lấy một tập dữ liệu bất kỳ (ví dụ Iris, Titanic). Chia nó theo tỷ lệ 70/15/15 thành tập huấn luyện/xác thực/kiểm thử. Giải thích vì sao bạn không nên tinh chỉnh siêu tham số trên tập kiểm thử.
2. Liệt kê ba bài toán trong thực tế. Với mỗi bài toán, xác định nó là phân loại, hồi quy hay phân cụm, và nó là học có giám sát hay học không giám sát.
3. Một mô hình đạt độ chính xác 99% trên dữ liệu huấn luyện nhưng chỉ 60% trên dữ liệu kiểm thử. Hãy chẩn đoán vấn đề và liệt kê ba điều bạn sẽ thử để khắc phục.

## Đọc thêm

- [An Introduction to Statistical Learning](https://www.statlearning.com/) - sách giáo khoa miễn phí bao quát mọi phương pháp ML cổ điển với các ví dụ thực tế
- [Google's Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course) - giới thiệu trực quan, súc tích về các khái niệm ML
- [Scikit-learn User Guide](https://scikit-learn.org/stable/user_guide.html) - tài liệu tham chiếu thực hành để triển khai ML trong Python

---

[Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/linear-regression)
