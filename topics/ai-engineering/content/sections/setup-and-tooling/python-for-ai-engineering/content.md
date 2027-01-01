---
schema: 1
id: python-for-ai-engineering
legacyId: phase-00-setup-and-tooling/13-python-for-ai-engineering
title: Python cho AI Engineering
order: 13
numLabel: "13"
durationMin: 120
type: Thực hành
language: Python, TypeScript
prereq: Môi trường phát triển, Môi trường Python
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/13-python-for-ai-engineering/docs/en.md
---

Mã của khóa học dùng lặp lại một số mẫu Python. Bài này giải thích chúng trước khi bạn gặp lại trong các bài toán và mô hình.





## Mục tiêu học tập

- Đọc và viết các mẫu cú pháp thường gặp, gồm unpacking, f-string, dataclass và comprehension.
- Tìm ba lỗi không tự báo gồm dùng chung list, đối số mặc định sửa được, và generator đã đọc hết.
- Dùng thư viện chuẩn để nạp CSV và JSON, chia dữ liệu có seed, và tạo mini-batch bằng generator.
- Tự viết tích vô hướng, trung bình và độ lệch chuẩn bằng Python rồi đo thời gian và bộ nhớ.
- Hiểu chi phí của vòng lặp trên số Python, và cách NumPy chuyển phép tính mảng sang mã đã biên dịch.

## Vấn đề

Sau phase này, bạn sẽ gặp Python thuần trong mã toán học và mô hình. Khi tác giả thống kê 541 tệp, 276 tệp import `dataclasses`, và 187 tệp đặt seed hoặc tạo bộ phát số ngẫu nhiên riêng. Nếu chưa quen cú pháp này, bạn sẽ phải ngừng ở từng dòng để giải mã Python, trong khi mục tiêu của bài sau là hiểu phép tính.

Một số lỗi vẫn cho chương trình chạy hết. Hai tên có thể cùng trỏ tới một list nên sửa từ bên nào cũng ảnh hưởng bên kia. Một đối số mặc định có thể còn thay đổi từ lần gọi trước. Generator đã cạn làm lượt huấn luyện thứ hai không nhận được dữ liệu, nên loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* có thể đứng yên.

Vấn đề thứ ba là tốc độ. Trong phép đo của tác giả, Python thuần mất khoảng 30 mili giây để tính tích vô hướng trên một triệu số, còn NumPy mất chưa đến một mili giây. Hiểu nguyên nhân giúp chọn cách viết tương ứng với lượng dữ liệu.

## Khái niệm

### Các cú pháp được dùng trong khóa

Tác giả dùng mô-đun `ast` để đọc cấu trúc 541 tệp Python trong `phases/*/*/code/`. Mỗi cột đếm số tệp có ít nhất một lần dùng cú pháp tương ứng. Đây là ảnh chụp của kho mã lúc bài được viết.

| Cú pháp | Số tệp | Tỉ lệ |
|---|---:|---:|
| Định nghĩa hàm | 541 | 100% |
| `if __name__ == "__main__":` | 529 | 98% |
| f-string | 517 | 96% |
| Tách giá trị tuple | 448 | 83% |
| Class | 379 | 70% |
| List comprehension | 375 | 69% |
| Gợi ý kiểu trên hàm | 342 | 63% |
| Biểu thức generator | 326 | 60% |
| Slice | 314 | 58% |
| `lambda` | 175 | 32% |
| `try` và `except` | 120 | 22% |
| Khối `with` | 96 | 18% |
| Dict comprehension | 93 | 17% |
| Hàm generator dùng `yield` | 14 | 3% |

Số lần import cho biết thư viện chuẩn được dùng ở đâu. Trong 541 tệp, 340 dùng `from __future__ import annotations` và 276 dùng `dataclasses`. `math`, `random`, `json` có mặt tương ứng ở 187, 175 và 126 tệp. `collections` xuất hiện ở 70 tệp, `itertools` ở 4 tệp.

Trong tập tệp được thống kê, các bài dùng comprehension cho công việc có thể làm bằng `map()` hoặc `filter()`. Các lời gọi `sorted`, `min`, `max` hoặc `.sort` với `key=` xuất hiện trong hơn 140 tệp. Bài dành nhiều thời gian cho các cú pháp thường gặp nhất.

### Tên biến trỏ tới đối tượng

Trong Python, biến là tên gắn với một đối tượng. Sau phép gán `b = a`, hai tên có thể trỏ tới cùng một list. Sửa phần tử qua `b` thì nhìn qua `a` cũng thấy nội dung mới. Bạn không sửa tại chỗ được giá trị số, chuỗi hoặc các vị trí của tuple. List, dict và set có thể sửa được, nên hãy tạo bản sao khi cần bản độc lập.

### List lưu tham chiếu, mảng NumPy lưu giá trị số

List Python có các ô chứa tham chiếu tới đối tượng. Trong bản CPython 64-bit được dùng để minh họa, tham chiếu chiếm khoảng 8 byte và mỗi đối tượng `float` khoảng 24 byte. Mảng NumPy `float64` có thể đặt các giá trị 8 byte liền nhau trong một vùng nhớ.

![List giữ ba tham chiếu đến ba đối tượng số, còn mảng NumPy giữ ba giá trị float64 liền nhau](assets/13-list-va-mang-numpy.png)

Số byte trong hình minh họa cho bản CPython 64-bit được dùng trong bài. Nhánh NumPy là cách lưu độc lập với list.

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["List Python · 3 tham chiếu, khoảng 8 byte mỗi ô"]
    B["Đối tượng float 1 · Khoảng 24 byte"]
    C["Đối tượng float 2 · Khoảng 24 byte"]
    D["Đối tượng float 3 · Khoảng 24 byte"]
    E["Mảng NumPy float64 · 3 giá trị liền nhau, 8 byte mỗi giá trị"]
    A --> B
    A --> C
    A --> D
```

</details>

Khi lặp qua list, trình thông dịch chạy nhiều chỉ thị bytecode cho từng phần tử. Nó truy cập theo tham chiếu, kiểm tra kiểu của toán hạng, gọi phép tính rồi tạo đối tượng Python cho kết quả.

NumPy chạy phần tính trên những giá trị thô cùng kiểu trong mã đã biên dịch. Thay vì viết vòng lặp, bạn có thể mô tả phép toán cho cả mảng như `(x - mean) / std`. Đó là cách viết vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa. Các hàm tính toán trong bài làm riêng từng phép để về sau có thể thay bằng thao tác trên mảng.

### List tạo sẵn phần tử, generator tạo dần

List comprehension tạo mọi phần tử trước khi sang dòng tiếp. Generator tạo mục kế tiếp khi được yêu cầu. Dung lượng list tăng theo số phần tử. Với generator chỉ đọc và trả từng mục rồi bỏ qua, bộ nhớ giữ trạng thái có thể gần như cố định.

Khi đã cạn, generator báo `StopIteration` ở mỗi lần xin phần tử tiếp theo. Vòng `for` thứ hai trên cùng đối tượng sẽ kết thúc ngay. Nếu mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* cần đọc hết tập dữ liệu, hãy tạo một lượt đọc mới cho mỗi epoch.

Hàm generator ít xuất hiện trực tiếp trong tập mã của bài, nhưng bộ nạp dữ liệu ở các bài học sâu thường duyệt ra từng batch *(chú thích: nhóm mẫu xử lý cùng lúc)*. Hình bên dưới so sánh hai cách trên cùng tám dòng.

![Cùng tám dòng dữ liệu, list tạo đủ tám trước khi trả kết quả còn generator làm theo từng yêu cầu](assets/13-list-va-generator.png)

Mỗi yêu cầu mới tiếp tục từ dòng kế tiếp. Khi nguồn đã cạn, tạo một generator mới nếu cần đọc lại.

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Nguồn 8 dòng"]
    B["List · Tạo sẵn dòng 1 đến 8"]
    C["Giữ 8 kết quả cùng lúc"]
    D["Generator · Yêu cầu dòng tiếp theo"]
    E["Xử lý 1 dòng, rồi đọc tiếp · Dừng khi tới hết nguồn"]
    A --> B
    B --> C
    A --> D
    D -->|"yield một mục"| E
```

</details>

## Những mẫu Python cần biết

Mỗi ví dụ ở phần này có thể lưu vào tệp `.py` và chạy độc lập bằng `python3`. Bài dùng Python 3.11 trở lên như trong bài Môi trường phát triển. Chẳng hạn, lưu một đoạn vào `bai13.py` rồi chạy `python3 bai13.py`. Ô **text** ngay sau mã là kết quả mẫu.

### 1. Giá trị, kiểu tập hợp và tách giá trị

Bốn kiểu tập hợp có sẵn trong Python, với cách dùng khác nhau trong khóa.

| Kiểu | Ví dụ | Có thứ tự? | Sửa được? | Dùng trong khóa |
|---|---|---|---|---|
| `list` | `[0.5, 1.2]` | Có | Có | Mẫu, giá trị loss, trọng số |
| `tuple` | `(32, 784)` | Có | Không sửa được vị trí | Kích thước, bản ghi cố định, khóa dict |
| `dict` | `{"lr": 0.01}` | Theo thứ tự thêm khóa | Có | Cấu hình, bộ từ vựng, dòng JSON |
| `set` | `{"cat", "dog"}` | Không cam kết thứ tự duyệt | Có | Mục duy nhất, kiểm tra phần giao nhau |

Ví dụ sau cho thấy phép gán gắn thêm tên với list đang có.

```python
weights = [0.5, -1.2, 3.0]
alias = weights
alias[0] = 99.0
print(weights)

independent = list(weights)
independent[1] = 0.0
print(weights, independent)

grid = [[0] * 3] * 2
grid[0][0] = 1
print(grid)

grid = [[0] * 3 for _ in range(2)]
grid[0][0] = 1
print(grid)
```

```text
[99.0, -1.2, 3.0]
[99.0, -1.2, 3.0] [99.0, 0.0, 3.0]
[[1, 0, 0], [1, 0, 0]]
[[1, 0, 0], [0, 0, 0]]
```

`[[0] * 3] * 2` tạo danh sách ngoài chứa hai tham chiếu tới cùng một hàng. Khi sửa một ô, cả hai hàng hiển thị thay đổi vì chúng là cùng đối tượng. Comprehension tạo từng hàng riêng. Dùng cách sau khi dựng ma trận *(chú thích: bảng số xếp theo hàng và cột)* bằng list trong phần Toán.

*Unpacking* đưa từng phần tử của một dãy vào một tên riêng. Tên có dấu `*` gom phần dư vào list. F-string chèn biểu thức trong `{}` vào văn bản. Phần sau dấu hai chấm chỉ cách định dạng, chẳng hạn `.3f` hiển thị ba chữ số sau dấu thập phân.

```python
shape = (32, 784)
batch_size, n_features = shape
first, *middle, last = [1, 2, 3, 4, 5]
x, y = 1.0, 3.0
x, y = y, x

config = {"lr": 0.01, "epochs": 5}
config["seed"] = 7
tokens = ["the", "cat", "sat", "on", "the", "mat"]
vocab = set(tokens)

print(batch_size, n_features, first, middle, last, x, y)
print(config.get("momentum", 0.9), "cat" in vocab, len(vocab))
print(f"lr={config['lr']:.0e} loss={0.123456:.3f} n={60_000:,} {batch_size=}")
```

```text
32 784 1 [2, 3, 4] 5 3.0 1.0
0.9 True 5
lr=1e-02 loss=0.123 n=60,000 batch_size=32
```

`dict.get` trả giá trị mặc định khi thiếu khóa. Phép kiểm tra `in` trên set thường có chi phí trung bình gần như không đổi khi số mục tăng. Cú pháp `{batch_size=}` trong f-string in tên và giá trị để dễ gỡ lỗi.

Slice `a[start:stop:step]` bắt đầu ở `start` và dừng trước `stop`. Chỉ số âm đọc từ cuối. Lấy slice của list tạo list mới cùng các tham chiếu phần tử được chọn, nên lấy lát lớn vẫn có chi phí sao chép.

```python
tokens = ["<s>", "the", "cat", "sat", "on", "the", "mat", "</s>"]
print(tokens[1:-1])
print(tokens[:3], tokens[-3:])
print(tokens[::2])
print(tokens[::-1][:2])
windows = [tokens[i:i + 3] for i in range(len(tokens) - 2)]
print(len(windows), windows[0])
```

```text
['the', 'cat', 'sat', 'on', 'the', 'mat']
['<s>', 'the', 'cat'] ['the', 'mat', '</s>']
['<s>', 'cat', 'on', 'mat']
['</s>', 'mat']
6 ['<s>', 'the', 'cat']
```

### 2. Comprehension

Comprehension tạo list, dict hoặc set từ một nguồn duyệt được chỉ trong một biểu thức. Đọc phần `for` trước để biết lấy phần tử từ đâu, rồi đọc phần đầu để biết kết quả cho mỗi phần tử.

```python
scores = [0.91, 0.42, 0.77, 0.15, 0.66]
labels = [1 if s >= 0.5 else 0 for s in scores]
high = [s for s in scores if s > 0.6]
squares = {i: i * i for i in range(4)}
lengths = {len(word) for word in ["a", "bb", "cc", "ddd"]}
sum_sq = sum(s * s for s in scores)

matrix = [[1, 2, 3], [4, 5, 6]]
transposed = [list(column) for column in zip(*matrix)]
flat = [v for row in matrix for v in row]

print(labels, high, squares, lengths, round(sum_sq, 4))
print(transposed, flat)
```

```text
[1, 0, 1, 0, 1] [0.91, 0.77, 0.66] {0: 0, 1: 1, 2: 4, 3: 9} {1, 2, 3} 2.0555
[[1, 4], [2, 5], [3, 6]] [1, 2, 3, 4, 5, 6]
```

`if` ở cuối dùng để lọc. Biểu thức `a if condition else b` đứng trước `for` chọn một trong hai giá trị cho từng mục. Hai mệnh đề `for` chạy theo thứ tự của hai vòng lặp lồng nhau.

Ngoặc tròn có thể tạo biểu thức generator. Trong `sum(s * s for s in scores)`, `sum` nhận từng bình phương theo yêu cầu. Trong `zip(*matrix)`, dấu `*` truyền từng hàng như một đối số. `zip` ghép các phần tử cùng vị trí từ các hàng thành cột.

### 3. Hàm, đối số và closure

Giá trị mặc định cho phép bỏ qua một đối số. Đối số theo tên ghi rõ tham số được nhận giá trị đó. Dấu `*` đứng riêng trong định nghĩa buộc các tham số sau nó phải được gọi kèm tên.

```python
def clip(value, low=0.0, high=1.0):
    return max(low, min(high, value))


def train(data, *, lr=0.01, epochs=3):
    return f"{len(data)} samples, lr={lr}, epochs={epochs}"


def make_scaler(factor):
    def scale(values):
        return [v * factor for v in values]
    return scale


print(clip(1.7), clip(-3.0, low=-1.0), clip(0.4, high=0.3))
print(train([1, 2, 3], lr=0.1))
to_percent = make_scaler(100)
print(to_percent([0.25, 0.5]))
```

```text
1.0 -1.0 0.3
3 samples, lr=0.1, epochs=3
[25.0, 50.0]
```

Với ví dụ này, `train(data, 0.1, 3)` báo `TypeError`. Viết `train(data, lr=0.1, epochs=3)` để cho biết số nào là tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* và số nào là số lượt huấn luyện.

Hàm `scale` bên trong dùng `factor` từ hàm tạo nó. Khi hàm ngoài trả về, `scale` vẫn giữ được `factor` để dùng vào lần gọi sau. Hàm giữ biến của phạm vi tạo nó gọi là *closure*. Bước chuẩn hóa giữ thống kê train theo cách này.

`lambda` tạo một hàm ngắn từ một biểu thức. Mục 8 cho thấy khóa thường dùng nó để chọn `key=` khi sắp xếp.

Python tính giá trị mặc định khi thực thi định nghĩa `def`. Những lần gọi bỏ qua đối số nhận lại cùng một đối tượng mặc định.

```python
def add_bad(item, bucket=[]):
    bucket.append(item)
    return bucket


def add_good(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket


add_bad("a")
print(add_bad("b"))
add_good("a")
print(add_good("b"))
```

```text
['a', 'b']
['b']
```

Dùng `None` làm mặc định cho list, dict hoặc set, rồi tạo đối tượng mới bên trong khi tham số là `None`.

### 4. Class và dataclass

`@dataclass` sinh `__init__`, `__repr__` và `__eq__` từ các trường có chú thích kiểu. `frozen=True` chặn gán lại trường sau khi tạo. Đối tượng như ví dụ `Example`, với các trường đều băm được, có thể làm khóa dict hoặc phần tử set.

```python
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Example:
    features: tuple[float, ...]
    label: int


@dataclass
class TrainConfig:
    lr: float = 0.01
    epochs: int = 5
    hidden: list[int] = field(default_factory=lambda: [64, 32])

    def describe(self):
        return f"lr={self.lr} epochs={self.epochs} hidden={self.hidden}"


ex = Example((1.5, 2.0), 1)
print(ex)
print(ex == Example((1.5, 2.0), 1), len({ex, Example((1.5, 2.0), 1)}))
print(TrainConfig(epochs=10).describe())
try:
    ex.label = 0
except AttributeError as err:
    print(type(err).__name__)
```

```text
Example(features=(1.5, 2.0), label=1)
True 1
lr=0.01 epochs=10 hidden=[64, 32]
FrozenInstanceError
```

`field(default_factory=...)` tạo list mới cho mỗi đối tượng. Nó xử lý cùng vấn đề đối tượng mặc định dùng chung ở mục 3, lần này bên trong dataclass.

Phương thức đặc biệt nối class với cú pháp Python. `len(ds)` gọi `__len__`, còn `ds[2]` gọi `__getitem__`.

```python
class SquaresDataset:
    def __init__(self, n):
        self.n = n

    def __len__(self):
        return self.n

    def __getitem__(self, index):
        if not 0 <= index < self.n:
            raise IndexError(index)
        return index, index * index


ds = SquaresDataset(4)
print(len(ds), ds[2])
print(list(ds))
```

```text
4 (2, 4)
[(0, 0), (1, 1), (2, 4), (3, 9)]
```

Trong ví dụ này, `list(ds)` vẫn duyệt được khi class chưa có `__iter__`. Python lấy chỉ số 0, 1, 2… qua `__getitem__` đến lúc gặp `IndexError`. Dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)* truy cập theo chỉ số của PyTorch cũng dùng `__len__` và `__getitem__`.

### 5. Iterable, iterator và generator

*Iterable* là đối tượng có thể duyệt trong `for`. `iter()` lấy một iterator từ nguồn đó. Iterator giống như con trỏ đang đọc, và `next()` yêu cầu mục kế tiếp. Khi nó báo `StopIteration`, vòng `for` tự dừng.

```python
numbers = [10, 20, 30]
it = iter(numbers)
print(next(it), next(it), next(it))
try:
    next(it)
except StopIteration:
    print("no more items")


def countdown(n):
    while n > 0:
        yield n
        n -= 1


gen = countdown(3)
print(type(gen).__name__)
print(list(gen))
print(list(gen))
```

```text
10 20 30
no more items
generator
[3, 2, 1]
[]
```

Hàm chứa `yield` là hàm generator. Gọi nó tạo đối tượng generator và thân hàm bắt đầu chạy khi bạn yêu cầu phần tử đầu. Mỗi `next()` tiếp tục đến `yield` kế rồi tạm dừng. Lần `list(gen)` thứ hai trả list rỗng vì lần đầu đã đọc hết nguồn đó.

Bạn có thể dùng generator để đọc tệp từng dòng.

```python
import os
import tempfile


def read_rows(path):
    with open(path, encoding="utf-8") as fh:
        header = fh.readline().rstrip("\n").split(",")
        for line in fh:
            yield dict(zip(header, line.rstrip("\n").split(",")))


with tempfile.TemporaryDirectory() as tmp:
    path = os.path.join(tmp, "rows.csv")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("x,label\n")
        fh.writelines(f"{i * 0.5},{i % 2}\n" for i in range(5))
    rows = read_rows(path)
    print(next(rows))
    print(sum(1 for _ in rows))
```

```text
{'x': '0.0', 'label': '0'}
4
```

`read_rows` đọc rồi trả từng dòng. Để ví dụ ngắn, nó tách chuỗi tại dấu phẩy. CSV thật có thể có dấu phẩy bên trong một trường đặt trong dấu nháy, vì vậy phần Thực hành dùng mô-đun `csv`.

```python
import sys

as_list = [i * i for i in range(1_000_000)]
as_generator = (i * i for i in range(1_000_000))
print(sys.getsizeof(as_list), sys.getsizeof(as_generator))
print(sum(as_list) == sum(as_generator))
```

Trong bản CPython 64-bit của bài, list báo khoảng 8 MB và generator khoảng 200 byte. `sys.getsizeof` ở đây đếm kích thước bản thân list và các con trỏ, còn các đối tượng số nguyên cũng chiếm thêm bộ nhớ. Phần Thực hành đo đỉnh cấp phát bằng `tracemalloc` đã gặp ở bài gỡ lỗi.

### 6. Context manager và ngoại lệ

Khối `with` thực hiện chuẩn bị, chạy phần thân, rồi dọn tài nguyên. Bước dọn vẫn chạy nếu có ngoại lệ. Chẳng hạn, đối tượng từ `open()` đóng tệp khi bạn ra khỏi khối.

Bài gỡ lỗi có class `Timer` dùng `__enter__` và `__exit__`. `@contextlib.contextmanager` làm được việc tương tự bằng generator. Mã trước `yield` là bước chuẩn bị. Khối `finally` chạy khi kết thúc để dọn.

```python
import time
from contextlib import contextmanager


@contextmanager
def timer(label):
    start = time.perf_counter()
    try:
        yield
    finally:
        print(f"{label}: {(time.perf_counter() - start) * 1000:.1f} ms")


def parse_label(text):
    try:
        return int(text)
    except ValueError:
        raise ValueError(f"label must be an integer, got {text!r}") from None


with timer("sum of squares"):
    total = sum(i * i for i in range(200_000))

print(parse_label("3"))
try:
    parse_label("cat")
except ValueError as err:
    print("rejected:", err)
```

```text
sum of squares: 9.4 ms
3
rejected: label must be an integer, got 'cat'
```

Thời gian in ra sẽ thay đổi theo máy. Trong `except`, hãy ghi loại lỗi dự kiến như `ValueError` hay `KeyError`. Một `except:` trống bắt cả `KeyboardInterrupt`, nên có thể nuốt tín hiệu Ctrl+C. Khi đầu vào sai, `raise` với thông điệp rõ ràng. Dùng `from None` khi muốn thay chuỗi lỗi hiển thị bằng thông báo mới.

### 7. Gợi ý kiểu, module và điều kiện gọi main

Gợi ý kiểu mô tả hàm lấy gì và trả gì. Python mặc định không kiểm tra chúng khi chạy. Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* như mypy phân tích chúng để báo lỗi kiểu trước khi thực thi.

```python
from __future__ import annotations

from collections.abc import Iterable, Sequence


def mean(values: Sequence[float]) -> float:
    if not values:
        raise ValueError("mean() needs at least one value")
    return sum(values) / len(values)


def count_tokens(docs: Iterable[str]) -> int:
    return sum(len(doc.split()) for doc in docs)


def main() -> None:
    print(mean([1.0, 2.0, 4.0]))
    print(count_tokens(["the cat sat", "on the mat"]))
    print(mean.__annotations__)


if __name__ == "__main__":
    main()
```

```text
2.3333333333333335
6
{'values': 'Sequence[float]', 'return': 'float'}
```

Với `from __future__ import annotations`, phiên bản Python dùng trong ví dụ lưu gợi ý dưới dạng chuỗi, thể hiện ở dòng cuối. `Sequence` mô tả dãy như list hoặc tuple có độ dài và chỉ số. `Iterable` mô tả nguồn có thể duyệt bằng `for`. Nhiều tệp nhập hai tên này từ `typing` với cùng mục đích.

Tệp `.py` có thể được dùng như module. Khi chạy `python3 file.py`, Python đặt `__name__` thành `"__main__"`. Khi một tệp khác import nó, `__name__` là tên module. Điều kiện ở cuối chỉ gọi `main()` trong trường hợp chạy trực tiếp, nên mã kiểm thử trong `code/tests/` có thể import `main.py` mà không tự khởi động demo.

### 8. Tệp, JSON, CSV và sắp xếp

`pathlib.Path` ghép đường dẫn bằng `/` và hỗ trợ đọc hoặc ghi cả tệp. Chỉ rõ `encoding="utf-8"` để cách đọc văn bản ổn định trên các hệ điều hành.

```python
import csv
import json
import tempfile
from pathlib import Path

rows = [
    {"text": "great movie", "label": 1, "score": 0.93},
    {"text": "boring plot", "label": 0, "score": 0.12},
    {"text": "fine acting", "label": 1, "score": 0.58},
]

with tempfile.TemporaryDirectory() as tmp:
    json_path = Path(tmp) / "reviews.json"
    json_path.write_text(json.dumps(rows, indent=2), encoding="utf-8")
    from_json = json.loads(json_path.read_text(encoding="utf-8"))

    csv_path = Path(tmp) / "reviews.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["text", "label", "score"])
        writer.writeheader()
        writer.writerows(rows)
    with csv_path.open(newline="", encoding="utf-8") as fh:
        from_csv = list(csv.DictReader(fh))

print(from_json == rows)
print(from_csv[0])

by_score = sorted(rows, key=lambda r: r["score"], reverse=True)
print([r["text"] for r in by_score])
print(max(rows, key=lambda r: r["score"])["text"])
print([r["text"] for r in sorted(rows, key=lambda r: (-r["label"], r["text"]))])
```

```text
True
{'text': 'great movie', 'label': '1', 'score': '0.93'}
['great movie', 'fine acting', 'boring plot']
great movie
['fine acting', 'great movie', 'boring plot']
```

JSON nạp số thành kiểu số. `csv.DictReader` mặc định nạp các ô thành chuỗi, nên bạn cần đổi kiểu cho những cột muốn tính toán. Khi mở CSV, dùng `newline=""` để mô-đun `csv` tự xử lý xuống dòng.

Hàm `key=` trả về giá trị dùng để so sánh. `sorted`, `min` và `max` đều nhận tham số này. Với key là tuple, Python so lần lượt từng thành phần và chỉ xét mục thứ hai nếu mục đầu bằng nhau. Dùng dấu trừ ở nhãn số để đưa nhãn lớn hơn lên trước. Khi hai khóa hoàn toàn bằng nhau, sắp xếp của Python giữ thứ tự ban đầu.

### 9. Đếm, gom nhóm và công cụ iterator

`collections` bổ sung các cấu trúc dữ liệu tiện dụng. `itertools` cung cấp công cụ duyệt và phối hợp nhiều nguồn dữ liệu.

```python
from collections import Counter, defaultdict, deque
from itertools import chain, islice, product

labels = ["cat", "dog", "cat", "bird", "cat", "dog"]
counts = Counter(labels)
print(counts.most_common(2))

positions = defaultdict(list)
for i, label in enumerate(labels):
    positions[label].append(i)
print(dict(positions))

recent = deque(maxlen=3)
for loss in [2.0, 1.5, 1.2, 1.1, 0.9]:
    recent.append(loss)
print(list(recent), round(sum(recent) / len(recent), 3))

print(list(product([0.1, 0.01], [16, 32])))
print(list(chain([1, 2], [3], [4, 5])))
print(list(islice(range(100), 5, 10)))
```

```text
[('cat', 3), ('dog', 2)]
{'cat': [0, 2, 4], 'dog': [1, 5], 'bird': [3]}
[1.2, 1.1, 0.9] 1.067
[(0.1, 16), (0.1, 32), (0.01, 16), (0.01, 32)]
[1, 2, 3, 4, 5]
[5, 6, 7, 8, 9]
```

`Counter` đếm số lần xuất hiện của các giá trị dùng được làm khóa, ví dụ nhãn hoặc token. `defaultdict(list)` tự tạo list rỗng ở lần đầu đọc một khóa mới bằng dấu ngoặc vuông. `deque(maxlen=3)` bỏ mục cũ nhất khi thêm mục thứ tư, nên có thể giữ ba giá trị loss gần đây. `enumerate` trả mỗi mục kèm chỉ số.

`product` tạo mọi tổ hợp từ các đầu vào, ví dụ một lưới thử siêu tham số. `chain` nối các nguồn theo thứ tự. `islice` lấy một lát từ iterator, kể cả generator. Ta sẽ dùng `islice` để lấy từng mini-batch.

### 10. Vì sao vòng lặp qua số có thể chậm?

`dis` in các chỉ thị bytecode mà trình thông dịch chạy cho một hàm.

```python
import dis


def dot(a, b):
    total = 0.0
    for x, y in zip(a, b):
        total += x * y
    return total


dis.dis(dot)
```

Nhóm chỉ thị từ `FOR_ITER` đến câu lệnh nhảy ngược về nó lặp cho mỗi phần tử. Tác giả quan sát khoảng mười chỉ thị cho một lượt nhân và cộng. Tên và số chỉ thị có thể khác theo phiên bản Python.

Khi một phần công việc chạy trong hàm dựng sẵn viết bằng C, Python thực hiện ít chỉ thị bytecode hơn. `sum`, `map` và `zip` là ví dụ. Phần Thực hành đo tác động trong Python, rồi phần Áp dụng dùng NumPy để thực hiện phép tính trên mảng.

## Thực hành

Tạo lần lượt các mảnh cần cho những bài sau. Mã hoàn chỉnh nằm trong `code/main.py`, và `code/tests/test_main.py` kiểm thử nó. Mỗi khối dưới đây có thể chạy riêng.

### Bước 1. Tạo bản ghi và trình nạp dữ liệu

Đưa cả CSV lẫn JSON về cùng kiểu dữ liệu. Mỗi bản ghi gồm tuple chứa các *feature* (số đo đầu vào kiểu float) và *label* (nhãn kiểu số nguyên).

```python
import csv
import json
import tempfile
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Record:
    features: tuple[float, ...]
    label: int


def row_to_record(row, names, label_field="label"):
    if label_field not in row:
        raise ValueError(f"row has no {label_field!r} field: {row}")
    if set(row) != {*names, label_field}:
        raise ValueError(f"row fields {list(row)} do not match {[*names, label_field]}")
    return Record(tuple(float(row[name]) for name in names), int(row[label_field]))


def load_records(path, label_field="label"):
    path = Path(path)
    if path.suffix == ".json":
        rows = json.loads(path.read_text(encoding="utf-8"))
    elif path.suffix == ".csv":
        with path.open(newline="", encoding="utf-8") as fh:
            rows = list(csv.DictReader(fh))
    else:
        raise ValueError(f"unsupported file type: {path.suffix!r}")
    if not rows:
        return []
    names = [key for key in rows[0] if key != label_field]
    return [row_to_record(row, names, label_field) for row in rows]


with tempfile.TemporaryDirectory() as tmp:
    csv_path = Path(tmp) / "data.csv"
    csv_path.write_text("x1,x2,label\n1.5,60,1\n1.8,82.5,0\n", encoding="utf-8")
    json_path = Path(tmp) / "data.json"
    json_path.write_text('[{"x1": 1.5, "x2": 60, "label": 1}]', encoding="utf-8")
    print(load_records(csv_path))
    print(load_records(json_path))
```

```text
[Record(features=(1.5, 60.0), label=1), Record(features=(1.8, 82.5), label=0)]
[Record(features=(1.5, 60.0), label=1)]
```

Lấy tên cột và thứ tự feature từ dòng đầu. `DictReader` và `json.loads` giữ thứ tự vừa đọc trong đối tượng dict, nhưng theo chuẩn JSON, các khóa của một đối tượng không có thứ tự mang ý nghĩa. `row_to_record` luôn lấy giá trị theo tên và theo thứ tự đã ghi. Nếu thiếu nhãn, thiếu hoặc thừa feature, hoặc đuôi tệp không hỗ trợ, hàm báo `ValueError` ngay ở đầu quy trình.

`main.py` cũng có `save_records` để ghi dữ liệu về hai định dạng.

### Bước 2. Chia train và test với seed

```python
import random


def train_test_split(items, test_fraction=0.2, seed=0):
    if not 0.0 < test_fraction < 1.0:
        raise ValueError(f"test_fraction must be between 0 and 1, got {test_fraction}")
    if len(items) < 2:
        raise ValueError(f"need at least 2 items to split, got {len(items)}")
    order = list(range(len(items)))
    random.Random(seed).shuffle(order)
    n_test = min(max(1, round(len(items) * test_fraction)), len(items) - 1)
    test = [items[i] for i in order[:n_test]]
    train = [items[i] for i in order[n_test:]]
    return train, test


items = list(range(10))
print(train_test_split(items, seed=1))
print(train_test_split(items, seed=1) == train_test_split(items, seed=1))
print(train_test_split(items, seed=2)[1])
print(items)
```

```text
([9, 7, 5, 3, 0, 4, 1, 2], [6, 8])
True
[5, 9]
[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
```

`random.Random(seed)` tạo một bộ sinh số riêng. `random.seed(seed)` đặt lại trạng thái bộ sinh toàn cục mà nhiều module có thể cùng dùng. Trong lần thống kê của khóa, 100 tệp gọi `random.seed` và 96 tệp tạo `random.Random`. Bộ sinh riêng giúp một thư viện khác khó làm xáo trộn trạng thái của phần chia dữ liệu.

Hàm trộn danh sách chỉ số nên dữ liệu đầu vào giữ nguyên thứ tự. Cùng seed và đầu vào cho cùng cách chia. Mỗi phần cần ít nhất một bản ghi, nên dưới hai bản ghi sẽ báo `ValueError`. Chia trước bước nào cần học từ dữ liệu, chẳng hạn chuẩn hóa. Nếu dữ liệu test ảnh hưởng các bước học hoặc trùng với train, điểm đánh giá có thể cao hơn khả năng thật.

### Bước 3. Dùng generator tạo mini-batch

```python
from itertools import islice


def batches(items, batch_size, drop_last=False):
    if batch_size < 1:
        raise ValueError(f"batch_size must be at least 1, got {batch_size}")
    return _batch_iter(iter(items), batch_size, drop_last)


def _batch_iter(iterator, batch_size, drop_last):
    while True:
        batch = list(islice(iterator, batch_size))
        if not batch or (drop_last and len(batch) < batch_size):
            return
        yield batch


print(list(batches(range(10), 4)))
print(list(batches(range(10), 4, drop_last=True)))
squares = (i * i for i in range(7))
print([len(b) for b in batches(squares, 3)])

for epoch in range(2):
    sizes = [len(b) for b in batches(range(10), 4)]
    print(f"epoch {epoch}: {sizes}")
```

```text
[[0, 1, 2, 3], [4, 5, 6, 7], [8, 9]]
[[0, 1, 2, 3], [4, 5, 6, 7]]
[3, 3, 1]
epoch 0: [4, 4, 2]
epoch 1: [4, 4, 2]
```

`islice` lấy tối đa `batch_size` mục mỗi lượt từ iterator. `batches` dùng `iter()` nên nhận được list, tệp hoặc generator. Nhóm cuối có thể ngắn. Dùng `drop_last=True` khi mô hình yêu cầu kích thước batch cố định.

Hàm generator chỉ bắt đầu chạy ở lần gọi `next()` đầu. Nếu kiểm tra `batch_size` ở trong hàm đó, `batches(data, 0)` có thể trả đối tượng ngay và lỗi chỉ xảy ra sau khi vòng huấn luyện bắt đầu đọc. Hàm thường bọc bên ngoài kiểm tra đối số ngay lúc gọi. Mỗi epoch tạo lại lượt duyệt để có thể đọc các batch từ đầu.

### Bước 4. Tính toán vector và chuẩn hóa dữ liệu

```python
import math


def dot(a, b):
    return sum(x * y for x, y in zip(a, b, strict=True))


def mean(values):
    if not values:
        raise ValueError("mean() needs at least one value")
    return sum(values) / len(values)


def std(values):
    mu = mean(values)
    return math.sqrt(sum((v - mu) ** 2 for v in values) / len(values))


def make_standardizer(rows):
    columns = list(zip(*rows))
    means = [mean(c) for c in columns]
    scales = [s if s > 0 else 1.0 for s in (std(c) for c in columns)]

    def standardize(row):
        return [(v - m) / s for v, m, s in zip(row, means, scales, strict=True)]

    return standardize


print(dot([1.0, 2.0, 3.0], [4.0, 5.0, 6.0]))
values = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0]
print(mean(values), std(values))

train_rows = [(1.0, 100.0), (2.0, 300.0), (3.0, 500.0)]
standardize = make_standardizer(train_rows)
print([[round(v, 3) for v in standardize(r)] for r in train_rows])
print([round(v, 3) for v in standardize((4.0, 700.0))])
```

```text
32.0
5.0 2.0
[[-1.225, -1.225], [0.0, 0.0], [1.225, 1.225]]
[2.449, 2.449]
```

Với `zip(..., strict=True)`, hai vector lệch độ dài sẽ báo `ValueError`. Nếu không có tùy chọn này, `zip` dừng ở bên ngắn và có thể làm tích vô hướng thiếu một số cặp. Tùy chọn có từ Python 3.10.

`std` chia cho `n` để tính độ lệch chuẩn của toàn bộ dãy, như `statistics.pstdev`. Khi cần ước lượng độ phân tán của tổng thể từ mẫu, công thức độ lệch chuẩn mẫu thường dùng mẫu số `n - 1` cho phương sai.

`make_standardizer` tính trung bình và độ lệch chuẩn từng cột từ train, rồi trả hàm `standardize` giữ các giá trị đó. Áp dụng cùng hàm cho test, để test không tham gia tính các tham số. Theo công thức, trừ trung bình rồi chia cho độ lệch chuẩn. Nếu cột có độ lệch chuẩn 0, dùng hệ số chia 1 để tránh chia 0.

### Bước 5. Chạy chương trình hoàn chỉnh

`code/main.py` nối các bước. Nó tạo 400 bản ghi từ hai cụm, ghi ra CSV và JSON, rồi đọc lại cả hai. Sau đó nó chia dữ liệu, tính thống kê chuẩn hóa từ train và tính các điểm tâm của từng lớp qua batch 48 mẫu.

Bộ phân loại theo tâm gần nhất giữ vector trung bình của mỗi lớp. Với một mẫu mới, nó chọn nhãn có tâm gần mẫu nhất. `fit_centroids` cộng dần các hàng từ từng batch. Riêng hàm này có thể tích lũy thống kê mà không giữ toàn bộ batch cùng lúc. `predict` dùng `min(..., key=...)` để chọn tâm có khoảng cách nhỏ nhất.

```bash
python3 phases/00-setup-and-tooling/13-python-for-ai-engineering/code/main.py
```

```text
Python for AI engineering: a standard-library toolkit
data     400 records, CSV and JSON load back unchanged: True
split    320 train, 80 test, records in both: 0
batches  size 48: [48, 48, 48, 48, 48, 48, 32]
scale    train feature means after standardizing: [0.0, 0.0]
model    nearest-centroid test accuracy: raw 0.86, standardized 0.89
speed    dot product of 200,000 floats, best of 5:
           index loop         6.60 ms
           zip generator      5.93 ms
           map + mul          2.89 ms
memory   peak bytes to sum 100,000 squares:
           list              4,000,616
           generator               472
```

Hai feature trong demo có thang đo khác nhau. Feature thứ hai phân tán lớn hơn khoảng mười lần nên ảnh hưởng mạnh hơn tới khoảng cách chưa chuẩn hóa. Trong ví dụ, độ chính xác trước chuẩn hóa thấp hơn. Số đo thời gian và bộ nhớ tùy máy.

### Bước 6. Đo tốc độ và bộ nhớ

```python
import operator
import random
import time
import tracemalloc


def dot_index_loop(a, b):
    total = 0.0
    for i in range(len(a)):
        total += a[i] * b[i]
    return total


def dot_zip(a, b):
    return sum(x * y for x, y in zip(a, b, strict=True))


def dot_map(a, b):
    return sum(map(operator.mul, a, b))


def best_time(fn, *args, repeat=5):
    times = []
    for _ in range(repeat):
        start = time.perf_counter()
        fn(*args)
        times.append(time.perf_counter() - start)
    return min(times)


def peak_bytes(fn):
    tracemalloc.start()
    try:
        fn()
        return tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()


rng = random.Random(0)
a = [rng.random() for _ in range(1_000_000)]
b = [rng.random() for _ in range(1_000_000)]
for fn in (dot_index_loop, dot_zip, dot_map):
    print(f"{fn.__name__:15} {best_time(fn, a, b) * 1000:7.2f} ms")

print(peak_bytes(lambda: sum([i * i for i in range(100_000)])))
print(peak_bytes(lambda: sum(i * i for i in range(100_000))))
```

`best_time` chạy nhiều lần và lấy lần nhanh nhất. Các lần chậm có thể bị nhiễu do công việc khác trên máy. Tài liệu `timeit` giải thích vì sao giá trị nhỏ nhất hữu ích khi đo một đoạn mã ngắn.

Trên máy thử của tác giả với Python 3.11, vòng theo chỉ số mất khoảng 33 ms, bản `zip` khoảng 30 ms và `map` khoảng 14 ms. Ba cách làm cùng phép tính. `map` và `operator.mul` chuyển thêm công việc sang C. Số đo bộ nhớ ở ví dụ cộng bình phương cũng cho thấy khác biệt, khoảng 4 MB với list và dưới 1 KB với generator.

## Áp dụng

### Những hàm tương ứng trong thư viện chuẩn

Thư viện chuẩn có các hàm đã được kiểm thử cho phần lớn thao tác bạn vừa viết.

| Bạn đã viết | Thư viện chuẩn | Ghi chú |
|---|---|---|
| `mean`, `std` | `statistics.fmean`, `statistics.pstdev` | Bài kiểm thử đối chiếu với hai hàm này. |
| `dot` | `math.sumprod` | Từ Python 3.12. |
| `batches` | `itertools.batched` | Từ Python 3.12, mỗi nhóm là một tuple. |
| `best_time` | `timeit.repeat` | Theo mặc định tạm tắt bộ thu gom rác khi đo. |
| `peak_bytes` | `tracemalloc` | Cùng mô-đun, có thêm chức năng chụp trạng thái và xem thống kê theo dòng. |

```python
import statistics
import sys

values = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0]
print(statistics.fmean(values), statistics.pstdev(values))

if sys.version_info >= (3, 12):
    import math
    from itertools import batched

    print(math.sumprod([1.0, 2.0, 3.0], [4.0, 5.0, 6.0]))
    print(list(batched(range(10), 4)))
```

```text
5.0 2.0
32.0
[(0, 1, 2, 3), (4, 5, 6, 7), (8, 9)]
```

Vì khóa hỗ trợ Python 3.11, `main.py` dùng `dot` và `batches` tự viết. Trên Python 3.11, ví dụ này chỉ in dòng đầu.

### Dùng mảng NumPy cho cùng phép tính

Cài NumPy trong môi trường ảo của bài 06, ví dụ bằng `uv pip install numpy`. Script chính và bài kiểm thử của bài này chỉ dùng thư viện chuẩn.

```python
import time

import numpy as np

n = 1_000_000
rng = np.random.default_rng(0)
a = rng.random(n)
b = rng.random(n)
a_list, b_list = a.tolist(), b.tolist()

start = time.perf_counter()
slow = sum(x * y for x, y in zip(a_list, b_list))
python_ms = (time.perf_counter() - start) * 1000

start = time.perf_counter()
fast = float(a @ b)
numpy_ms = (time.perf_counter() - start) * 1000

print(f"pure Python {python_ms:8.2f} ms")
print(f"NumPy       {numpy_ms:8.2f} ms")
print(f"difference  {abs(slow - fast):.1e}")
print(a.dtype, a.itemsize, a.nbytes)
```

Ví dụ đo của tác giả cho dưới 1 ms với NumPy và khoảng 30 ms với Python thuần. Kết quả có thể khác chút ở vài chữ số cuối, do phép cộng số dấu phẩy động làm tròn theo thứ tự cộng.

Ba nguyên nhân giúp NumPy chạy nhanh với mảng số lớn.

- Mảng `float64` giữ các số 8 byte liên tiếp. List Python giữ tham chiếu 8 byte, cộng với đối tượng `float` của từng giá trị trên bản 64-bit minh họa.
- Vòng lặp đã biên dịch có thể xử lý cả mảng đồng kiểu mà không tạo đối tượng Python mới cho từng phép tính.
- Các giá trị liền nhau giúp sử dụng chỉ thị SIMD, tức một chỉ thị tính trên nhiều số.

Với mảng rất nhỏ, chi phí gọi một hàm NumPy có thể vượt thời gian của vòng lặp Python ngắn. Bài tập 4 tìm kích thước giao nhau trên máy của bạn.

### Broadcasting

Broadcasting giúp NumPy tính trên hai mảng khác kích thước mà mã Python không cần tự lặp từng phần tử. Ví dụ làm phép tính tương tự `make_standardizer` ở bước 4.

```python
import numpy as np

X = np.array([[1.0, 100.0], [2.0, 300.0], [3.0, 500.0]])
mu = X.mean(axis=0)
sigma = X.std(axis=0)
Z = (X - mu) / sigma
print(X.shape, mu.shape, Z.shape)
print(Z.round(3))

norms = np.sqrt((X ** 2).sum(axis=1, keepdims=True))
print(norms.shape, (X / norms).shape)
```

```text
(3, 2) (2,) (3, 2)
[[-1.225 -1.225]
 [ 0.     0.   ]
 [ 1.225  1.225]]
(3, 1) (3, 2)
```

So kích thước từ chiều cuối sang trái. Hai chiều tương thích nếu bằng nhau hoặc một trong hai bằng 1. Chiều còn thiếu ở đầu được xem là 1. Chiều 1 được dùng lại dọc theo chiều lớn hơn mà không cần nhân bản dữ liệu đầu vào.

| Kích thước `X` | Kích thước mảng còn lại | Kết quả |
|---|---|---|
| `(3, 2)` | `(2,)`, trung bình từng cột | `(3, 2)` |
| `(3, 2)` | `(3, 1)`, độ dài từng hàng với `keepdims=True` | `(3, 2)` |
| `(3, 2)` | `(3,)`, độ dài từng hàng không giữ chiều | `ValueError` |

Hàng cuối báo lỗi vì NumPy so 2 với 3 ở chiều cuối. Đặt `keepdims=True` khi tính theo từng hàng để giữ dạng `(3, 1)`, rồi mới kết hợp với mảng gốc.

## Đầu ra của bài

`outputs/prompt-python-review.md` là prompt rà soát mã Python cho AI và dữ liệu. Đưa cho nó một tệp hoặc phần thay đổi. Prompt dựa trên các lỗi đã học.

- Hai tên dùng chung đối tượng có thể sửa, hoặc đối số mặc định giữ lại thay đổi.
- Epoch thứ hai lấy dữ liệu từ generator đã cạn.
- Dữ liệu ngẫu nhiên không có seed, hoặc chỉ đặt seed toàn cục khi cần bộ sinh riêng.
- Tham số thống kê được tính bằng dữ liệu test.
- Mảng số lớn được xử lý bằng vòng lặp Python thuần mà chưa đo hiệu năng.

Mỗi phát hiện cần cho biết vị trí, vấn đề và cách sửa.

## Bài tập

1. Chạy `run_demo(seed=8)` từ `main.py`. Tìm các dòng đổi và các dòng giữ nguyên. Giải thích vì sao số mẫu train và test không đổi.
2. Viết `median(values)` bằng Python thuần rồi đối chiếu `statistics.median` với list số phần tử lẻ và chẵn.
3. Viết `stream_records(path)` để yield từng `Record` từ CSV. Tạo tệp 200.000 dòng và dùng `tracemalloc` để so đỉnh bộ nhớ với `load_records`.
4. Viết `matvec(matrix, vector)` bằng Python và NumPy. Đo cả hai bằng `best_time` ở cỡ 4, 64 và 1024. Tìm điểm NumPy nhanh hơn trên máy bạn.
5. Làm lại phép thống kê cú pháp bằng `ast.parse` và `ast.walk` trên `phases/*/*/code/*.py`. Đếm số tệp có `ast.ListComp`, `ast.Yield` và `ast.With`, rồi so với bảng phần Khái niệm.

### Gợi ý

**Bài 1.** Import `run_demo` từ `code/main.py`, gọi một lần với `seed=7` và lần nữa với `seed=8`. In cả hai bằng `format_report`. Giá trị sinh ngẫu nhiên có thể đổi. Kích thước phần chia chỉ phụ thuộc `n` và `test_fraction`.

**Bài 2.** Sắp xếp một bản sao. Lấy mục giữa khi số phần tử lẻ, lấy trung bình hai mục giữa khi chẵn. So với `statistics.median` trên `[3, 1, 2]` và `[4, 1, 3, 2]`.

**Bài 3.** Giữ phần phân tích dòng của `load_records` nhưng dùng `yield` cho mỗi `Record` thay vì thêm vào list. Tạo dữ liệu với `save_records` và `make_dataset(200_000)`. So `peak_bytes(lambda: load_records(path))` với `peak_bytes(lambda: sum(1 for _ in your_generator(path)))`. Hãy đọc hết generator trong hàm được đo, vì chỉ tạo generator sẽ bỏ sót phần cấp phát lúc đọc.

**Bài 4.** Lấy `dot` làm mẫu và gọi cho từng hàng của ma trận. Với NumPy, viết `np.array(matrix) @ np.array(vector)`. Đối chiếu kết quả, có xét sai số dấu phẩy động, rồi đo và in một dòng cho mỗi kích thước.

**Bài 5.** Dùng `Path.read_text` rồi `ast.parse`. Ví dụ, `any(isinstance(node, ast.ListComp) for node in ast.walk(tree))` kiểm tra có list comprehension. Mỗi tệp được tính tối đa một lần cho mỗi loại cú pháp.

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa |
|---|---|---|
| Iterable | Nguồn có thể duyệt | Đối tượng `iter()` nhận được, như list, tệp hoặc generator. |
| Iterator | Lượt đọc có vị trí | `__next__` trả một mục hoặc báo `StopIteration` khi hết. |
| Generator | Tạo phần tử khi cần | Một iterator sinh từ `yield` hoặc biểu thức generator và dùng được một lượt. |
| Comprehension | Biểu thức tạo tập hợp | Tạo list, dict hoặc set từ nguồn duyệt được, có thể kèm điều kiện. |
| Closure | Hàm giữ biến bên ngoài | Hàm tiếp tục dùng biến của phạm vi đã tạo ra nó. |
| Dataclass | Class cho dữ liệu | Python tạo `__init__`, `__repr__` và `__eq__` dựa trên trường được khai báo. |
| Context manager | Quản lý vòng đời tài nguyên | Thực hiện chuẩn bị và dọn dẹp ở đầu và cuối `with`, kể cả khi có ngoại lệ. |
| Seed | Giá trị khởi đầu | Cùng seed cho cùng chuỗi giả ngẫu nhiên khi các điều kiện còn lại giống nhau. |
| Vectorized code | Phép toán cho cả mảng | Diễn tả thao tác trên mảng để vòng tính bên trong chạy trong mã đã biên dịch. |
| Broadcasting | Ghép chiều khi tính | Quy tắc NumPy lặp lại về mặt tính toán những chiều có kích thước 1 để phối hợp hai mảng. |

## Đọc thêm

- [Hướng dẫn cấu trúc dữ liệu Python](https://docs.python.org/3/tutorial/datastructures.html) về list, tuple, set, dict và comprehension.
- [Hướng dẫn class Python](https://docs.python.org/3/tutorial/classes.html) về phạm vi biến, class, iterator và generator.
- [dataclasses](https://docs.python.org/3/library/dataclasses.html) về toàn bộ lựa chọn của decorator, gồm `frozen` và `field`.
- [collections](https://docs.python.org/3/library/collections.html) về `Counter`, `defaultdict`, `deque` và các cấu trúc khác.
- [itertools](https://docs.python.org/3/library/itertools.html) về `islice`, `chain`, `product`, `batched` và các mẫu kết hợp.
- [Kỹ thuật sắp xếp](https://docs.python.org/3/howto/sorting.html) về khóa sắp xếp, tính ổn định và sắp theo nhiều trường.
- [timeit](https://docs.python.org/3/library/timeit.html) về đo đoạn mã ngắn và cách đọc giá trị nhỏ nhất.
- [random](https://docs.python.org/3/library/random.html) về bộ sinh toàn cục, `random.Random` và khả năng lặp lại.
- [PEP 255 về generator](https://peps.python.org/pep-0255/) giải thích `yield`.
- [Broadcasting trong NumPy](https://numpy.org/doc/stable/user/basics.broadcasting.html) trình bày quy tắc kích thước có kèm hình.
- [Harris và cộng sự, Array programming with NumPy, Nature 585 (2020)](https://doi.org/10.1038/s41586-020-2649-2) mô tả thiết kế mảng NumPy và hiệu năng.

---

[← Bài 12](/topics/ai-engineering/sections/setup-and-tooling/lessons/debugging-and-profiling) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Phase 01 · Nền tảng toán học](https://aiengineeringfromscratch.com/phase/math-foundations)

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/debugging-and-profiling) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling)
