---
schema: 1
id: tokenized-dataset-sliding-window
legacyId: phase-19-capstone-projects/31-tokenized-dataset-sliding-window
title: Tập dữ liệu đã tách token với cửa sổ trượt
order: 29
numLabel: "31"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài ở Phase 04, các bài về transformer ở Phase 07, Bài 30 của phase này
summary: Một lượt tiền huấn luyện là một hàm từ các id token sang gradient. Bài
  này xây dựng băng chuyền đưa các id đó vào.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md
---

## Mục tiêu học tập
- Chuyển một tập văn bản thô thành một dòng id token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bằng cách gọi bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* một lần.
- Cắt dòng id thành các cửa sổ có độ dài cố định với bước trượt (stride) chồng lấp có thể cấu hình.
- Xây dựng một PyTorch Dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)* trả về tensor đầu vào và đầu đích cho việc dự đoán token kế tiếp.
- Bọc tập dữ liệu trong một DataLoader với thứ tự xáo trộn xác định, đặt hạt giống theo từng epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*.
- Lập luận về sự đánh đổi giữa stride, độ dư thừa và kích thước tập dữ liệu hiệu dụng.

![Sơ đồ minh họa](assets/cap-sliding-window.png)

## Khung hình

Một lượt tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* đọc từng batch *(chú thích: nhóm mẫu xử lý cùng lúc)* id token một rồi cập nhật mô hình. Hình dạng của mỗi batch được cố định bởi giao kèo huấn luyện. Với một mô hình ngôn ngữ nhân quả, batch chứa `(B, T)` id đầu vào và `(B, T)` id đầu đích, trong đó đầu đích là đầu vào dịch sang trái một vị trí. Nhiệm vụ của đường ống dữ liệu là tạo ra giao kèo đó khi cần, theo cách xác định và tái lập được, từ một tập văn bản có thể lên tới vài gigabyte văn bản thô.

Bài này xây dựng đường ống đó. Bộ tách token của bài trước biến văn bản thành một danh sách id phẳng dài. Một cửa sổ trượt cắt danh sách đó thành các ví dụ huấn luyện. Một Dataset tùy chỉnh phơi các ví dụ đó ra dưới dạng tensor. Một DataLoader gom chúng thành batch và xáo trộn bằng một hạt giống đã biết.

## Giao kèo hình dạng

Một LM nhân quả tiêu thụ các id có hình dạng `(B, T)` với `B` là kích thước batch và `T` là độ dài ngữ cảnh. Đầu đích ở vị trí `t` là đầu vào ở vị trí `t+1`. Điều đó có nghĩa mỗi ví dụ huấn luyện bao phủ `T+1` id thô. Stride của cửa sổ điều khiển mức chồng lấp giữa các ví dụ liên tiếp.

```mermaid
flowchart LR
    A[raw corpus text] --> B[tokenizer.encode]
    B --> C[flat list of ids]
    C --> D[sliding window slicer]
    D --> E[(id_window_0)]
    D --> F[(id_window_1)]
    D --> G[(id_window_n)]
    E --> H[PyTorch Dataset]
    F --> H
    G --> H
    H --> I[DataLoader with seeded shuffle]
    I --> J[batches of B x T+1 ids]
    J --> K[split into input and target]
```

Bộ cắt không bao giờ tràn quá ranh giới của tập văn bản. Nếu cửa sổ cuối không đủ id để lấp đầy `T+1` vị trí, bộ cắt bỏ nó. Đệm phần đuôi bằng `<|pad|>` cũng là một lựa chọn hợp lệ nhưng nó làm phức tạp mặt nạ loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*. Với bài này, chúng ta bỏ.

## Vì sao dùng cửa sổ trượt

Một tập văn bản tiền huấn luyện là một dòng id dài liền mạch. Nếu mô hình chỉ thấy các cửa sổ không chồng lấp, mọi ví dụ huấn luyện sẽ dạy nó cùng một bộ `T` ranh giới. Điều chỉnh stride sẽ dịch chuyển các ranh giới đó để mô hình thấy nhiều bài dự đoán token kế tiếp đa dạng hơn.

Stride bằng `T` tạo ra các cửa sổ không chồng lấp. Stride bằng `T // 2` tạo ra chồng lấp năm mươi phần trăm và gấp đôi tập dữ liệu hiệu dụng. Stride bằng `1` tạo ra chồng lấp tối đa và tăng tập dữ liệu lên hệ số `T`. Cái giá là nhiều tính toán hơn mỗi epoch. Lợi ích là đa dạng ranh giới hơn. Hầu hết các lượt tiền huấn luyện dùng stride bằng độ dài ngữ cảnh vì tập văn bản vốn đã lớn hơn nhiều so với những gì mô hình có thể chạy hết trong một epoch, nên lập luận về đa dạng ranh giới yếu hơn.

## Lớp Dataset

Một PyTorch Dataset có hai phương thức bắt buộc. `__len__` trả về số ví dụ. `__getitem__` trả về một ví dụ dưới dạng một cặp tensor. Dataset của chúng ta lưu dòng id đã mã hóa và stride. Khi lập chỉ mục, nó tính điểm bắt đầu của cửa sổ ngay lúc đó nên chi phí bộ nhớ chỉ là một bản sao của dòng id bất kể stride tạo ra bao nhiêu ví dụ.

```mermaid
sequenceDiagram
    participant Trainer
    participant DataLoader
    participant Dataset
    participant Tokenizer
    Trainer->>DataLoader: iter(dataloader)
    DataLoader->>Dataset: __len__
    DataLoader->>Dataset: __getitem__(i)
    Dataset->>Dataset: window = ids[start:start+T+1]
    Dataset->>DataLoader: (input_ids, target_ids)
    DataLoader->>Trainer: batch (B,T) input, (B,T) target
    Note over Tokenizer,Dataset: tokenizer.encode runs once at build time
```

Phép dịch sang phải một vị trí diễn ra bên trong `__getitem__`. Dataset trả về `(input, target)` với `input = window[:-1]` và `target = window[1:]`. Cả hai đều là tensor long của PyTorch. Vòng lặp huấn luyện coi chúng là đáp án chuẩn.

## Xáo trộn xác định

Một DataLoader với `shuffle=True` đọc từ bộ sinh số ngẫu nhiên của PyTorch. Bằng cách truyền một `torch.Generator` tường minh được đặt hạt giống theo từng epoch, chúng ta có cùng một thứ tự xáo trộn mỗi lần khởi động lại lượt chạy. Tính chất đó quan trọng khi bạn muốn so sánh hai lượt chạy chỉ khác nhau ở đúng một siêu tham số. Không có hạt giống, hai lượt chạy thấy dữ liệu theo thứ tự khác nhau và các đường cong loss rẽ nhau vì những lý do không liên quan tới thay đổi đó.

Giao kèo hạt giống trong bài này rất đơn giản. `epoch_seed = base_seed + epoch_index`. Hạt giống gốc được truyền lúc khởi tạo. Chỉ số epoch được bộ huấn luyện tăng ở đầu mỗi epoch. Chạy lại với cùng hạt giống gốc luôn thấy cùng một thứ tự trong mọi epoch.

## Bộ lấy mẫu batch

Bộ lấy mẫu mặc định của PyTorch chọn chỉ số ngẫu nhiên đều nhau mà không lặp lại. Đó là thứ chúng ta muốn cho tiền huấn luyện. Với việc tinh chỉnh trên một tập dữ liệu nhỏ, giao kèo vẫn như vậy. DataLoader ghép một batch bằng cách gọi `__getitem__` `B` lần và xếp chồng kết quả. Vì mọi ví dụ có cùng độ dài theo thiết kế, không cần logic đệm nào.

Bài này giữ `num_workers=0` cho đơn giản. Trong một lượt chạy sản xuất, các worker song song hóa các lời gọi `__getitem__`. Với đường ống của chúng ta, điều đó hầu như không tạo ra khác biệt vì công việc chỉ là cắt một lát của tensor trong bộ nhớ, nhưng cùng API Dataset đó vẫn hỗ trợ worker gọn gàng.

## Đếm số ví dụ

Với một dòng id độ dài `N`, độ dài ngữ cảnh `T` và stride `S`, số ví dụ là `max(0, 1 + (N - (T + 1)) // S)`. Bài này phơi phép tính đó ra dưới dạng một phương thức tĩnh trên Dataset để bộ huấn luyện có thể tính tổng số bước mỗi epoch mà không cần duyệt vòng.

## Những điều bài này không làm

Bài này không đọc dòng từ đĩa. Tập văn bản được mã hóa hoàn toàn trong bộ nhớ và giữ dưới dạng một tensor duy nhất. Với một tập văn bản vài triệu id, kích thước đó dưới một trăm megabyte và đúng hình dạng cho bài học. Đọc dòng từ đĩa là một mối bận tâm riêng, có thể cắm vào bằng cách thay phần lưu trữ nhưng vẫn giữ giao kèo Dataset.

Bài này không xử lý nhiều tài liệu. Tập văn bản được coi là một dòng id liên tục. Ranh giới tài liệu tiếp theo được mã hóa bằng cách chèn các id `<|endoftext|>` khi tập văn bản được dựng từ nhiều tài liệu. Mô hình học cách dự đoán quanh ranh giới đó.

## Đọc code như thế nào

`main.py` định nghĩa hai lớp và một hàm trợ giúp. `SlidingWindowDataset` là PyTorch Dataset. `make_dataloader` trả về một DataLoader đã cấu hình với bộ sinh số có hạt giống. `_encode_corpus_to_ids` là lời gọi bộ tách token một lần. Phần demo ở cuối dựng một bộ tách token nhỏ ngay trong tiến trình, mã hóa một tập văn bản có sẵn, xây dựng Dataset và DataLoader, in một batch và xác nhận giao kèo hình dạng. Các kiểm thử trong `code/tests/test_dataset.py` khóa chặt công thức đếm cửa sổ, tính chất dịch sang phải một vị trí, thứ tự xáo trộn xác định và sự đánh đổi của stride.

Chạy bản demo. Sau đó đổi độ dài ngữ cảnh từ 16 lên 32 và xem số ví dụ mỗi epoch giảm xuống ra sao. Con số đó là ngân sách số bước mỗi epoch của bạn.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/bpe-tokenizer-from-scratch) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/token-positional-embeddings)
