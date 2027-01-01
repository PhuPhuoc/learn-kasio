---
schema: 1
id: data-management
legacyId: phase-00-setup-and-tooling/09-data-management
title: Quản lý dữ liệu
order: 9
numLabel: "09"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/09-data-management/docs/en.md
---

Cách bạn tải, lưu và chia dữ liệu quyết định tốc độ thử nghiệm và khả năng chạy lại một kết quả.





## Mục tiêu học tập

- Tải, đọc theo luồng và dùng bộ nhớ đệm với thư viện `datasets` của Hugging Face.
- Chuyển đổi CSV, JSON, Parquet và Arrow, đồng thời hiểu trường hợp phù hợp với từng định dạng.
- Chia train, validation và test theo cách có thể lặp lại bằng seed cố định.
- Quản lý tệp dữ liệu và mô hình lớn bằng `.gitignore`, Git LFS hoặc DVC.

## Vấn đề

Một dự án AI cần tìm, tải, chuyển định dạng và chia dữ liệu để huấn luyện và đánh giá. Bạn cũng cần biết thí nghiệm dùng phiên bản dữ liệu nào. Lặp lại toàn bộ bằng tay vừa chậm vừa dễ bỏ sót bước. Bài này xây một quy trình có thể chạy lại.

## Khái niệm

![Hugging Face Hub đưa dữ liệu qua thư viện datasets để đọc, đệm, đổi định dạng và chia train, validation, test](assets/09-luong-quan-ly-du-lieu.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Hugging Face Hub"]
    B["Thư viện datasets"]
    C["Tải hoặc đọc theo luồng"]
    D["Cache trên máy · Khi tải để dùng lại"]
    E["Đổi định dạng · CSV, JSON, Parquet, Arrow"]
    F["Chia train, validation và test"]
    G["Quy trình huấn luyện"]
    A --> B
    B --> C
    C -->|"Tải về"| D
    C --> E
    E --> F
    F --> G
```

</details>

Thư viện Hugging Face `datasets` hỗ trợ tải, lưu đệm, chuyển định dạng và đọc theo luồng.

## Thực hành

### Bước 1. Cài datasets

```bash
pip install datasets huggingface_hub
```

### Bước 2. Tải một tập dữ liệu

```python
from datasets import load_dataset

dataset = load_dataset("stanfordnlp/imdb")
print(dataset)
print(dataset["train"][0])
```

Đoạn mã tải tập bình luận phim IMDB. Những lượt sau có thể dùng lại dữ liệu đã đệm ở `~/.cache/huggingface/datasets/`.

### Bước 3. Đọc theo luồng khi dữ liệu lớn

Với dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)* quá lớn để tải cả tập về đĩa, bạn có thể đọc dần từng phần khi xử lý.

```python
dataset = load_dataset("wikimedia/wikipedia", "20231101.en", split="train", streaming=True)

for i, example in enumerate(dataset):
    print(example["title"])
    if i >= 4:
        break
```

Chế độ này trả `IterableDataset`, một nguồn có thể duyệt. Bộ nhớ có thể giữ ở mức thấp nếu xử lý rồi bỏ từng mục, thay vì gom hết kết quả vào một list.

### Bước 4. Hiểu định dạng dữ liệu

`datasets` dùng Apache Arrow bên trong. Bạn có thể xuất sang định dạng khác tùy nơi sẽ dùng dữ liệu.

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")

dataset.to_csv("imdb_train.csv")
dataset.to_json("imdb_train.json")
dataset.to_parquet("imdb_train.parquet")
```

So sánh tương đối các định dạng trong bài.

| Định dạng | Kích thước | Tốc độ đọc | Phù hợp với |
|---|---|---|---|
| CSV | Thường lớn | Thường chậm | Đọc bằng mắt và mở bằng bảng tính. |
| JSON | Thường lớn | Thường chậm | Trao đổi dữ liệu API và cấu trúc lồng nhau. |
| Parquet | Thường nhỏ | Nhanh với truy vấn cột | Lưu dữ liệu phân tích và đọc cột chọn lọc. |
| Arrow | Biểu diễn theo cột | Nhanh khi xử lý trong bộ nhớ | Định dạng bên trong thư viện `datasets`. |

Bài dùng Parquet cho dữ liệu cần cất lại, Arrow cho xử lý trong bộ nhớ, và CSV hoặc JSON để trao đổi với các hệ thống khác.

### Bước 5. Chia dữ liệu

Ba phần dữ liệu thường dùng trong bài toán ML.

- **Train.** Cho mô hình học, ví dụ 80%.
- **Validation.** Theo dõi và điều chỉnh trong khi làm mô hình, ví dụ 10%.
- **Test.** Đo kết quả cuối trên phần dữ liệu giữ riêng, ví dụ 10%.

Một số dataset có sẵn cách chia. Khi cần tự chia, dùng ví dụ sau.

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")

split = dataset.train_test_split(test_size=0.2, seed=42)
train_val = split["train"].train_test_split(test_size=0.125, seed=42)

train_ds = train_val["train"]
val_ds = train_val["test"]
test_ds = split["test"]

print(f"Train: {len(train_ds)}, Val: {len(val_ds)}, Test: {len(test_ds)}")
```

Cố định seed để chạy lại. Cùng seed, dữ liệu đầu vào theo cùng thứ tự và cùng phương pháp sẽ cho cùng kết quả chia.

### Bước 6. Tải và lưu đệm mô hình

Mô hình có thể gồm nhiều tệp lớn. `huggingface_hub` tải từng tệp hoặc bản chụp của repo và quản lý cache.

```python
from huggingface_hub import hf_hub_download, snapshot_download

model_path = hf_hub_download(
    repo_id="sentence-transformers/all-MiniLM-L6-v2",
    filename="config.json"
)
print(f"Cached at: {model_path}")

model_dir = snapshot_download("sentence-transformers/all-MiniLM-L6-v2")
print(f"Full model at: {model_dir}")
```

Cache mô hình thường ở `~/.cache/huggingface/hub/`. Lượt sau có thể đọc từ đĩa thay vì tải lại.

### Bước 7. Xử lý tệp lớn

Ba cách khóa dùng để giữ kho Git gọn khi có trọng số mô hình hoặc dataset lớn.

**Cách A.** Dùng `.gitignore` cho dữ liệu có thể tải lại.

```text
*.bin
*.safetensors
*.pt
*.onnx
data/*.parquet
data/*.csv
models/
```

**Cách B.** Dùng Git LFS nếu cần theo dõi tệp lớn trong Git.

```bash
git lfs install
git lfs track "*.bin"
git lfs track "*.safetensors"
git add .gitattributes
```

Git LFS lưu con trỏ trong kho Git và nội dung tệp ở kho lưu trữ riêng. Hạn mức GitHub phụ thuộc tài khoản và gói đang dùng.

**Cách C.** Dùng DVC để quản lý phiên bản dữ liệu.

```bash
pip install dvc
dvc init
dvc add data/training_set.parquet
git add data/training_set.parquet.dvc data/.gitignore
git commit -m "Track training data with DVC"
```

DVC tạo tệp `.dvc` nhỏ để trỏ tới dữ liệu. Nội dung có thể nằm ở S3, GCS hoặc dịch vụ lưu trữ từ xa khác.

| Cách làm | Độ phức tạp | Phù hợp với |
|---|---|---|
| `.gitignore` | Thấp | Dự án cá nhân và dữ liệu có thể tải lại. |
| Git LFS | Vừa | Nhóm chia sẻ trọng số đi kèm kho mã. |
| DVC | Cao | Dataset lớn, nhóm cần chạy lại thí nghiệm đúng phiên bản dữ liệu. |

Khóa dùng `.gitignore` cho các bài thường. Dùng DVC khi cần tái lập thí nghiệm qua nhiều máy trên cùng phiên bản dữ liệu.

### Bước 8. Chọn nơi lưu trữ

Bài lấy mốc khoảng 10 GB cho trường hợp có thể lưu trên máy. Cache Hugging Face xử lý phần lưu cục bộ nếu còn đủ dung lượng.

Dữ liệu lớn hoặc nhiều máy dùng chung có thể đặt ở kho đám mây.

```python
import os

local_path = os.path.expanduser("~/.cache/huggingface/datasets/")

# s3_path = "s3://my-bucket/datasets/"
# gcs_path = "gs://my-bucket/datasets/"
```

DVC tích hợp được với S3 và GCS.

```bash
dvc remote add -d myremote s3://my-bucket/dvc-store
dvc push
```

Lưu trên máy đủ cho phần lớn bài trong khóa. Lưu trữ đám mây hữu ích khi tinh chỉnh trên máy GPU từ xa hoặc cần chia sẻ dữ liệu.

## Các dataset được dùng trong khóa

| Dataset | Dùng ở bài | Dung lượng tham khảo | Nội dung học |
|---|---|---|---|
| IMDB | Tokenization, phân loại | 84 MB | Phân loại văn bản. |
| WikiText | Mô hình ngôn ngữ | 181 MB | Dự đoán token tiếp theo. |
| SQuAD | Hệ hỏi đáp | 35 MB | Tìm đoạn chứa câu trả lời. |
| Common Crawl, một phần | Embedding | Thay đổi | Xử lý văn bản quy mô lớn. |
| MNIST | Thị giác cơ bản | 21 MB | Phân loại ảnh. |
| COCO, một phần | Đa phương thức | Thay đổi | Cặp ảnh và văn bản. |

Mỗi bài ghi rõ dataset cần tải khi đến lúc dùng.

## Áp dụng

Chạy script tiện ích để kiểm tra các bước.

```bash
python code/data_utils.py
```

Script tải một tập nhỏ, chuyển định dạng, chia dữ liệu và in tóm tắt.

## Đầu ra của bài

Các tệp có thể dùng lại.

- `code/data_utils.py` hỗ trợ tải và lưu đệm dữ liệu.
- `outputs/prompt-data-helper.md` hỗ trợ tìm tập dữ liệu phù hợp.

## Bài tập

1. Tải `glue` với cấu hình `mrpc` rồi xem 5 mẫu đầu.
2. Đọc `c4` theo luồng và đếm số mẫu xử lý được trong 10 giây.
3. Chuyển một dataset sang Parquet rồi so kích thước với CSV.
4. Chia train/validation/test theo tỉ lệ 70/15/15, đặt seed cố định và kiểm tra số dòng.

### Gợi ý

**Bài 1.** Gọi `load_and_inspect("glue", "mrpc")` từ `code/data_utils.py` hoặc `load_dataset("glue", "mrpc")`. In `ds["train"][:5]` và đối chiếu `sentence1`, `sentence2`, `label`.

**Bài 2.** Dùng `streaming=True`. Đọc trong một vòng lặp và dừng khi `time.time()` vượt thời điểm bắt đầu cộng 10 giây. Chạy hai lần vì lần đầu có chi phí mở kết nối.

**Bài 3.** Ghi cùng dữ liệu bằng `to_csv` và `to_parquet`, so bằng `ls -lh` hoặc `os.path.getsize`. Đọc lại tệp Parquet như trong bài gốc để kiểm tra số hàng.

**Bài 4.** Dùng `train_test_split` hai lần với seed cố định. Tách 30% trước, rồi chia đôi phần 30%. Kiểm tra tổng số dòng và xem dòng đầu mỗi phần có ổn định qua hai lần chạy.

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa |
|---|---|---|
| Dataset split | Một phần của dataset | Phần có tên train, validation hoặc test, dùng ở những giai đoạn khác nhau. |
| Streaming | Đọc dần | Xử lý dữ liệu khi nó đến từ nguồn, tránh tải cả tập cùng lúc. |
| Parquet | Tệp lưu theo cột | Định dạng tối ưu cho lưu trữ và truy vấn phân tích. |
| Arrow | Dữ liệu theo cột trong bộ nhớ | Định dạng bên trong `datasets`, hỗ trợ đọc mà không phải sao chép dữ liệu trong trường hợp phù hợp. |
| Git LFS | Git cho tệp lớn | Giữ con trỏ trong Git, cất nội dung tệp ở kho riêng. |
| DVC | Quản lý phiên bản dữ liệu | Theo dõi các bản dữ liệu và mô hình gắn với các lần chạy. |
| Cache | Bản tải đã lưu | Bản cục bộ của dữ liệu từng lấy, mặc định dưới `~/.cache/huggingface/`. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/editor-setup) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/terminal-and-shell)
