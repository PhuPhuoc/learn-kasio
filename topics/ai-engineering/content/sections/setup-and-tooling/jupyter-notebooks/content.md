---
schema: 1
id: jupyter-notebooks
legacyId: phase-00-setup-and-tooling/05-jupyter-notebooks
title: Notebook Jupyter
order: 5
numLabel: "05"
durationMin: 30
type: Thực hành
language: Python
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/05-jupyter-notebooks/docs/en.md
---

Notebook là nơi bạn thử từng bước, xem kết quả, rồi chuyển phần ổn định sang mã có thể chạy lặp lại.





## Mục tiêu học tập

- Cài và mở JupyterLab, Jupyter Notebook hoặc VS Code có tiện ích Jupyter.
- Dùng `%timeit`, `%%time` và `%matplotlib inline` để đo thời gian và xem biểu đồ ngay trong notebook.
- Biết khi nào khám phá bằng notebook, khi nào đưa mã vào script.
- Nhận biết lỗi chạy ô sai thứ tự, trạng thái còn sót và vấn đề bộ nhớ.

## Vấn đề

Bài báo, hướng dẫn AI và ví dụ Kaggle thường dùng notebook. Bạn có thể chạy từng đoạn mã, xem kết quả ngay bên dưới và đặt lời giải thích cạnh đoạn mã vừa thực thi. Đó là cách thử nhanh một giả thuyết ngay trong quá trình học.

Notebook cho phép chạy ô theo ý muốn. Khi chia sẻ hoặc chạy lại từ đầu, tính linh hoạt này có thể làm lộ những phụ thuộc giữa các ô mà bạn quên lưu. Bài sẽ chỉ cách chọn đúng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* cho từng việc.

## Khái niệm

Notebook là một tài liệu gồm nhiều ô (*cell*). Ô mã chạy chương trình, còn ô Markdown trình bày văn bản và hình.

![Notebook có ô Markdown mô tả, ô mã trả số, và ô mã vẽ biểu đồ](assets/05-cac-o-notebook.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Ô Markdown · Ghi mục tiêu thí nghiệm"]
    B["Ô mã · Huấn luyện với tốc độ học 0,01"]
    C["Kết quả ô · Loss 0,342"]
    D["Ô mã · Vẽ giá trị loss"]
    E["Kết quả ô · Biểu đồ hiện ngay bên dưới"]
    A --> B
    B -->|"Chạy"| C
    B -->|"Ô tiếp theo"| D
    D -->|"Chạy"| E
```

</details>

*Kernel* là tiến trình Python chạy ở nền. Khi bạn bấm chạy một ô, giao diện gửi mã cho kernel và nhận kết quả để hiển thị. Các ô chia sẻ cùng kernel nên biến do một ô tạo có thể dùng ở ô khác.

![Giao diện notebook gửi mã cho kernel, các ô dùng chung biến trong bộ nhớ](assets/05-notebook-va-kernel.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Giao diện notebook · Gửi mã ô đã chọn"]
    B["Kernel Python · Thực thi mã"]
    C["Trạng thái dùng chung · Giữ biến từ các ô đã chạy"]
    D["Khởi động lại kernel · Đưa trạng thái về rỗng"]
    E["Giao diện notebook · Hiện kết quả dưới ô"]
    A --> B
    B -->|"Trả kết quả"| E
    B -->|"Lưu biến"| C
    D -->|"Xóa biến cũ"| C
```

</details>

Chạy theo thứ tự tự chọn rất tiện khi thử nghiệm. Bạn cần để ý ô nào đã tạo biến trước khi chạy ô cần biến đó.

## Thực hành

### Bước 1. Chọn giao diện

Ba cách mở cùng định dạng notebook.

| Giao diện | Cách cài | Phù hợp khi |
|---|---|---|
| JupyterLab | `pip install jupyterlab`, rồi `jupyter lab` | Cần nhiều tab, trình duyệt tệp và terminal. |
| Jupyter Notebook | `pip install notebook`, rồi `jupyter notebook` | Muốn giao diện nhẹ để làm từng notebook. |
| VS Code | Cài tiện ích Jupyter | Đã làm việc trong VS Code và muốn dùng Git, trình gỡ lỗi ở cùng chỗ. |

Cả ba đều đọc và ghi tệp `.ipynb`. Bài gốc dùng JupyterLab làm ví dụ.

```bash
pip install jupyterlab
jupyter lab
```

### Bước 2. Các phím tắt cần biết

Bấm `Escape` để chuyển sang chế độ lệnh, nơi bạn thao tác trên ô. Bấm `Enter` để sửa nội dung trong ô. Giao diện trong bài minh họa hai chế độ bằng thanh màu xanh dương và xanh lá.

**Chế độ lệnh**

| Phím | Thao tác |
|---|---|
| `Shift+Enter` | Chạy ô rồi chuyển xuống ô kế tiếp. |
| `A` | Chèn một ô phía trên. |
| `B` | Chèn một ô phía dưới. |
| `DD` | Bấm D hai lần để xóa ô. |
| `M` | Chuyển ô thành Markdown. |
| `Y` | Chuyển ô thành mã. |
| `Z` | Hoàn tác thao tác trên ô. |
| `Ctrl+Shift+H` | Mở danh sách phím tắt trong giao diện của bài. |

**Chế độ chỉnh sửa**

| Phím | Thao tác |
|---|---|
| `Tab` | Tự động hoàn thành. |
| `Shift+Tab` | Hiện chữ ký hàm, tức các tham số hàm nhận. |
| `Ctrl+/` | Bật hoặc tắt chú thích mã. |

Hãy tập dùng `Shift+Enter` trước vì bạn sẽ dùng phím này để chạy hầu hết các ô.

### Bước 3. Các loại ô

Ô mã chạy Python và hiển thị kết quả.

```python
import numpy as np
data = np.random.randn(1000)
data.mean(), data.std()
```

Kết quả mẫu trong khóa là `(0.0032, 0.9987)`. Hai giá trị có thể khác giữa các lần sinh dữ liệu ngẫu nhiên.

Ô Markdown hiển thị tiêu đề, chữ đậm, chữ nghiêng, biểu thức LaTeX như `$E = mc^2$`, bảng và hình. Dùng ô này để giải thích bạn làm gì và vì sao.

### Bước 4. Lệnh riêng của Jupyter

Cú pháp bắt đầu bằng `%` áp dụng cho một dòng, còn `%%` áp dụng cho cả ô. Jupyter gọi chúng là *magic commands*.

Đo thời gian một dòng mã.

```python
%timeit np.random.randn(10000)
```

Kết quả mẫu là `45.2 us +/- 1.3 us per loop`.

```python
%%time
model.fit(X_train, y_train, epochs=10)
```

Ví dụ kết quả cho cả ô là `Wall time: 2.34 s`.

`%timeit` chạy lặp nhiều lần và thống kê thời gian. `%%time` đo một lần chạy. Dùng cách đầu cho đoạn nhỏ và cách sau cho tác vụ dài như huấn luyện.

Bật hiển thị biểu đồ ngay trong notebook.

```python
%matplotlib inline
```

Các biểu đồ từ `plt.plot()` hoặc `plt.show()` có thể hiện ngay dưới ô.

Cài thư viện từ trong notebook.

```python
!pip install scikit-learn
```

Tiền tố `!` gửi phần sau cho shell để chạy lệnh trong môi trường của phiên làm việc.

Kiểm tra biến môi trường.

```python
%env CUDA_VISIBLE_DEVICES
```

### Bước 5. Hiển thị bảng, biểu đồ và hình

Notebook tự hiển thị giá trị biểu thức cuối ô. Bạn cũng có thể chỉ rõ đối tượng cần hiển thị.

```python
import pandas as pd

df = pd.DataFrame({
    "model": ["Linear", "Random Forest", "Neural Net"],
    "accuracy": [0.72, 0.89, 0.94],
    "training_time": [0.1, 2.3, 45.6]
})
df
```

DataFrame hiện dưới dạng bảng có định dạng. Bạn có thể vẽ biểu đồ theo cách tương tự.

```python
import matplotlib.pyplot as plt

plt.figure(figsize=(8, 4))
plt.plot([1, 2, 3, 4], [1, 4, 2, 3])
plt.title("Inline Plot")
plt.show()
```

Biểu đồ hiện ngay dưới ô tạo ra nó. Bạn có thể đối chiếu dữ liệu, hình và đoạn mã trong cùng tài liệu.

Ví dụ hiển thị ảnh.

```python
from IPython.display import Image, display
display(Image(filename="architecture.png"))
```

### Bước 6. Google Colab

Colab chạy notebook Jupyter trên đám mây, có các thư viện cài sẵn và có thể kết nối Google Drive. Bạn có thể chọn phiên có GPU khi tài khoản được cấp.

1. Mở [Google Colab](https://colab.research.google.com/).
2. Tải một tệp `.ipynb` của khóa lên.
3. Chọn **Runtime → Change runtime type → T4 GPU** nếu có.

Những khác biệt so với Jupyter chạy trên máy bạn.

- Tệp trong máy ảo có thể mất khi phiên kết thúc. Lưu vào Drive hoặc tải xuống.
- Thường có sẵn NumPy, pandas, Matplotlib, PyTorch, TensorFlow và scikit-learn.
- Dùng `from google.colab import files` để tải tệp lên hoặc xuống.
- Dùng `from google.colab import drive; drive.mount('/content/drive')` để truy cập tệp lưu trong Drive.
- Phiên có thể hết hạn khi để lâu. Thời hạn cụ thể tùy gói, phiên và mức sử dụng.

## Áp dụng

### Khi nào dùng notebook, khi nào dùng script?

| Notebook | Script |
|---|---|
| Khám phá dữ liệu | Quy trình huấn luyện có thể chạy lại |
| Thử mô hình | Hàm và công cụ tái sử dụng |
| Vẽ và xem kết quả | Chương trình có điểm vào `if __name__` |
| Trình bày quá trình làm | Mã chạy định kỳ |
| Thử nghiệm nhanh | Mã vận hành thực tế |
| Bài thực hành của khóa | Gói và thư viện |

Khám phá bằng notebook. Đưa mã ổn định cần tái sử dụng vào script.

Một trình tự thường gặp.

1. Xem và khám phá dữ liệu trong notebook.
2. Thử một mô hình ngay trong notebook.
3. Khi chạy ổn, chuyển phần có thể dùng lại sang tệp `.py`.
4. Import các tệp `.py` vào notebook để thử nghiệm tiếp.

### Các lỗi thường gặp

**Chạy sai thứ tự.** Bạn chạy ô 5, 2 rồi 7. Máy bạn có thể cho kết quả nhờ biến còn trong kernel, trong khi người khác chạy từ trên xuống lại lỗi. Trước khi chia sẻ, chọn **Kernel → Restart & Run All**.

**Trạng thái ẩn.** Xóa một ô không xóa biến mà ô ấy đã tạo trong bộ nhớ. Khởi động lại kernel để thấy tài liệu thật sự phụ thuộc vào những ô nào.

**Bộ nhớ tích tụ.** Nếu đọc nhiều dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)* hoặc huấn luyện lặp lại, dữ liệu cũ có thể vẫn được giữ. Có thể dùng `del variable_name` và `gc.collect()` cho đối tượng không còn dùng, hoặc khởi động lại kernel để làm sạch trạng thái.

## Đầu ra của bài

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hỗ trợ xử lý lỗi notebook.

- `outputs/prompt-notebook-helper.md`.

## Bài tập

1. Mở JupyterLab và dùng `%timeit` để so list comprehension với NumPy khi tạo 100.000 số ngẫu nhiên.
2. Tạo notebook có ô văn bản lẫn ô mã, đọc CSV, hiện DataFrame và vẽ biểu đồ. Chạy **Kernel → Restart & Run All** để thử lại từ đầu.
3. Chép mã từ `code/notebook_tips.py` vào Colab và chạy với một phiên có GPU.

### Gợi ý

**Bài 1.** Chạy `jupyter lab`, đặt mỗi phiên bản vào một ô đo riêng và dùng cùng kích thước 100.000.

**Bài 2.** Đọc bằng `pd.read_csv`, để DataFrame là biểu thức cuối ô và dùng `df.plot()` hoặc Matplotlib. Sau khi chạy lại toàn bộ theo thứ tự, các ô mã cần có số thứ tự thực thi và không báo lỗi.

**Bài 3.** Bật GPU trước khi dán mã. Kiểm tra mỗi hàm trong `code/notebook_tips.py` in đúng phần của mình và `torch.cuda.is_available()` trả về `True`.

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa |
|---|---|---|
| Kernel | Bộ chạy mã | Tiến trình Python chạy ô và giữ biến trong bộ nhớ. |
| Cell | Một ô | Đơn vị có thể chạy hoặc hiển thị độc lập, chứa mã hoặc Markdown. |
| Magic command | Lệnh riêng của notebook | Lệnh dùng tiền tố `%` hoặc `%%` để thao tác trong Jupyter. |
| `.ipynb` | Tệp notebook | Tệp JSON lưu các ô, kết quả và siêu dữ liệu. Tên gốc là IPython Notebook. |

## Đọc thêm

- [Tài liệu JupyterLab](https://jupyterlab.readthedocs.io/) trình bày đầy đủ các tính năng.
- [Câu hỏi thường gặp về Google Colab](https://research.google.com/colaboratory/faq.html) nói về tính năng và giới hạn của Colab.
- [28 mẹo dùng Jupyter Notebook](https://www.dataquest.io/blog/jupyter-notebook-tips-tricks-shortcuts/) bổ sung phím tắt và cách sử dụng.

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/apis-and-keys) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/python-environments)
