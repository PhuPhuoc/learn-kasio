---
schema: 1
id: hdf5-tokenized-corpus
legacyId: phase-19-capstone-projects/43-hdf5-tokenized-corpus
title: Corpus token hóa dạng HDF5
order: 41
numLabel: "43"
durationMin: 90
type: Build
language: Python
prereq: Phase 19 bài 30-37
summary: Corpus đã tải về phải nằm trong một bố trí mà bộ huấn luyện có thể đọc
  luồng ở tốc độ đường (line speed). JSONL trên đĩa không trụ nổi 16 worker
  dataloader. HDF5 với tập dữ liệu số nguyên có thể thay đổi kích thước và chia
  chunk thì trụ được. Bài học này xây dựng bước tách token dạng luồng vào một
  tập dữ liệu HDF5 có thể thay đổi kích thước, ghi phân mảnh (sharded) trên
  nhiều tệp, đọc theo chunk lúc huấn luyện, và một dataloader cửa sổ trượt tạo
  ra các chuỗi có độ dài cố định với quy tắc đóng gói (packing) đúng đắn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/43-hdf5-tokenized-corpus/docs/en.md
---

## Mục tiêu học tập

- Đưa luồng tài liệu vào một tập dữ liệu số nguyên HDF5 có thể thay đổi kích thước với cách chia chunk tất định.
- Phân mảnh việc ghi trên nhiều tệp HDF5 để thất bại bị giới hạn và có thể song song hóa.
- Đọc token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* trở lại qua bố trí chunk dựa trên page-cache của HDF5 để dataloader chỉ sao chép vào bộ đệm batch *(chú thích: nhóm mẫu xử lý cùng lúc)* đúng lúc tạo batch.
- Cài đặt một dataloader cửa sổ trượt phát ra các chuỗi huấn luyện độ dài cố định với quy tắc packing tường minh.

## Vấn đề

Một lượt huấn luyện mô hình ngôn ngữ hiện đại đọc token với tốc độ hàng trăm nghìn mẫu mỗi giây trên hàng chục worker. JSONL trên đĩa chết ngay ở page fault cold-cache đầu tiên: bộ phân tích JSON chậm, biên tài liệu không thể truy cập trực tiếp, và việc nhảy tới "mẫu 4.217.884" đòi hỏi quét cả tệp. Ngay cả Parquet, vốn nén tốt, cũng không phù hợp vì bộ huấn luyện không muốn các cột; nó muốn một luồng token phẳng với truy cập ngẫu nhiên $O(1)$.

HDF5 phù hợp vì nó cung cấp một tập dữ liệu chỉ chứa số nguyên, chia chunk, có thể thay đổi kích thước, mà các chunk của nó thân thiện với page-cache lúc đọc. Bộ huấn luyện yêu cầu một lát cắt của `tokens[3_200_000 : 3_208_192]` và HDF5 sao chép hyperslab được yêu cầu từ page cache vào một mảng NumPy vừa được cấp phát. Chi phí là một file handle mở và một dấu chân page-cache cỡ chunk cho mỗi worker, không đáng kể so với chi phí giải mã JSONL.

Bài toán xây dựng là làm cho phía ghi trở nên trung thực. Tập dữ liệu có thể thay đổi kích thước rất dễ bị dùng sai: ghi từng tài liệu một thì tệp HDF5 bị phân mảnh đến mức không dùng được. Ghi tất cả tài liệu trong một lần resize thì cái chết của tiến trình làm mất cả shard. Kỷ luật đúng là đệm rồi mới mở rộng (buffer-then-extend), với kích thước bộ đệm khớp với kích thước chunk, và việc ghi phân mảnh chia khối lượng công việc trên nhiều tệp để một cú sập mất nhiều nhất một shard.

## Khái niệm

```mermaid
flowchart TD
  JSONL[JSONL documents] --> Tokenize[Tokenize incrementally]
  Tokenize --> Buffer[Append to in-memory buffer]
  Buffer --> Flush{buffer >= chunk?}
  Flush -- no --> Tokenize
  Flush -- yes --> Resize[Resize HDF5 dataset]
  Resize --> Write[Write buffer to new range]
  Write --> Buffer
  Buffer --> Close[Final flush + close]
  Close --> ShardDone[Shard file finalized]
  ShardDone --> MMapRead[Chunked read]
  MMapRead --> Window[Sliding-window dataloader]
  Window --> Train[Train batch]
```

### Tập dữ liệu HDF5 thay đổi kích thước cho đúng cách

Tập dữ liệu token được tạo với `maxshape=(None,)` và `chunks=(chunk_size,)` cố định. Việc ghi diễn ra bằng cách đệm token trong một mảng NumPy dài `chunk_size`. Khi bộ đệm đầy, tập dữ liệu được resize đúng thêm `chunk_size` và bộ đệm được ghi vào khoảng mới. Ở cuối shard, phần bộ đệm dư được ghi vào một khoảng thiếu cuối cùng. Mọi lần ghi đều liền mạch và căn thẳng theo chunk, trừ lần cuối cùng, mà bộ đọc được dặn cắt (truncate) tại `token_count` đã ghi trong thuộc tính HDF5 của shard.

### Ghi phân mảnh

Một tệp HDF5 duy nhất là một điểm lỗi đơn. Pipeline ghi các shard song song: mỗi shard đầu vào từ Phase 19 bài 42 tạo ra một shard đầu ra HDF5. Một chỉ mục `shards.json` ghi lại, theo từng shard, đường dẫn tệp, số token, số tài liệu và sha256 trên các token. Bộ huấn luyện đọc `shards.json` để tính offset toàn cục và xác thực corpus.

### Đọc theo chunk

Lúc huấn luyện, mỗi worker mở phần tệp HDF5 của mình ở chế độ `swmr=True` và yêu cầu `tokens[start:stop]`. Bố trí chunk của HDF5 làm cho đây là một lần đọc rẻ khi chunk đã nóng: h5py không memory-map tệp, nó đọc cả các chunk qua bộ đệm chunk của HDF5 và page cache của hệ điều hành, rồi sao chép hyperslab được yêu cầu ra ngoài. Worker không bao giờ hiện thực hóa toàn bộ tệp: lát cắt được sao chép vào bộ đệm batch của dataloader, rồi dataloader sao chép vào một tensor huấn luyện trong bộ nhớ ghim (pinned memory) đúng lúc tạo batch. Đường nóng có một syscall cho mỗi lần chuyển chunk; mọi thứ còn lại là truy cập RAM.

### Dataloader cửa sổ trượt

Dataloader là giai đoạn duy nhất biết về độ dài chuỗi huấn luyện. Nó chọn một chỉ số bắt đầu ngẫu nhiên trong luồng token toàn cục, đọc `window_size + 1` token, và trả về `(input, target) = (tokens[:-1], tokens[1:])`. Biên tài liệu không được bắt buộc: một cửa sổ có thể vắt ngang hai tài liệu, với một `boundary_token_id` tường minh ở giữa để mô hình học cách dùng dấu phân cách. Đây là quy tắc packing chuẩn; nó cũng là quy tắc mà người mới thường quên, dẫn đến một corpus gồm 8 phần trăm token biên huấn luyện và 92 phần trăm văn bản tự nhiên.

![Sơ đồ minh họa](assets/cc-hdf5-corpus.png)

## Xây dựng

`code/main.py` triển khai:

- `Tokenizer` - một bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* mức byte tất định, đủ dùng cho demo. Giao diện là `encode(text) -> list[int]` và `vocab_size`.
- `HDF5ShardWriter` - mở một tập dữ liệu số nguyên có thể thay đổi kích thước, đệm token tới cỡ chunk, resize và ghi theo bước độ dài cố định, ghi `token_count` và `sha256` làm thuộc tính HDF5 khi đóng.
- `ShardedTokenizationPipeline` - duyệt các tài liệu đầu vào, định tuyến chúng tới một writer, và phát ra chỉ mục `shards.json`.
- `MmapTokenStore` - mở các tệp shard để đọc theo chunk (cái tên chỉ là tiện dụng; h5py đọc chunk chứ không mmap tệp), tính offset toàn cục, để lộ một API `get_slice(start, stop)` duy nhất.
- `SlidingWindowDataloader` - chọn ngẫu nhiên các cửa sổ từ luồng toàn cục và yield các mảng NumPy `(input_ids, target_ids)`.

Một demo ở cuối tệp dựng một corpus nhỏ trong bộ nhớ, tách token thành hai shard, mở chúng để đọc theo chunk, chạy dataloader 10 batch, và in ra shape theo từng batch cùng một checksum.

Chạy nó:

```bash
python3 code/main.py
```

Script thoát với mã 0 và in ra checksum các batch.

## Mẫu cho môi trường sản xuất

Bốn mẫu giúp mở rộng bài học này cho một lượt huấn luyện thực tế.

**Cỡ chunk bằng với lần đọc điển hình.** Bộ huấn luyện đọc `window_size + 1` token cho mỗi mẫu. Đặt chunk HDF5 là bội của `window_size` thì các lần đọc căn thẳng với page-cache. Chunk không khớp làm giảm một nửa thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* vì mỗi mẫu chạm vào hai chunk.

**Số token nằm trong thuộc tính, không nằm trong tập dữ liệu.** Lát cắt cuối của tập dữ liệu có thể chỉ đầy một phần vì cỡ chunk không chia hết biên tài liệu. Lưu `token_count` thật làm thuộc tính HDF5 trên tập dữ liệu và để bộ đọc cắt tại giá trị đó. Không có điều này, bộ đọc bước ra ngoài phần cuối vào các token đệm số không và mô hình học cách dự đoán số không.

**sha256 theo shard với xác minh song song.** Mỗi shard có sha256 riêng trên các byte token. Bộ huấn luyện có thể xác minh tất cả shard song song trước khi huấn luyện bắt đầu. Một sha256 sai làm lượt chạy hỏng sớm, chứ không phải ở epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* thứ ba sau mười sáu giờ.

**`swmr=True` ở cả hai phía, cùng `libver="latest"` ở writer.** Chế độ Single-Writer-Multiple-Reader đòi hỏi writer mở với `libver="latest"`, tạo mọi tập dữ liệu ngay từ đầu, rồi đặt `file.swmr_mode = True`. Sau đó writer phải gọi `dataset.flush()` sau mỗi lần resize để các worker đọc (mở với `swmr=True`) thấy dữ liệu nhất quán. Bỏ qua `libver="latest"` hoặc bật SWMR sau các thay đổi cấu trúc là nguồn phổ biến của lỗi "file is locked".

## Sử dụng

Các mẫu cho môi trường sản xuất:

- **Một HDF5 cho mỗi shard nguồn.** Trình tải (bài 42) phát ra một shard cho mỗi URL; bước tách token (bài này) phát ra một HDF5 cho mỗi shard nguồn. Ánh xạ 1:1 làm cho resume và khôi phục sau thất bại cục bộ trở nên đơn giản.
- **Id token biên.** Token biên nằm trong vocab của bộ tách token và là token duy nhất dataloader chèn vào. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* huấn luyện che token biên nếu mô hình được kỳ vọng bỏ qua nó; nếu không, nó học cách dùng nó như một dấu phân cách chuỗi.
- **`shards.json` là nguồn chân lý.** Thêm một shard mới nghĩa là ghi HDF5, tính sha256 của nó, và nối thêm một mục. Bộ huấn luyện đọc tệp này một lần lúc khởi động và không bao giờ chạm vào danh sách thư mục.

## Đóng gói

`outputs/skill-hdf5-tokenized-corpus.md`, trong một dự án thực tế, sẽ mô tả bộ tách token nào cấp dữ liệu cho pipeline, cỡ chunk nào khớp với cửa sổ của bộ huấn luyện, `shards.json` nằm ở đâu trong hệ thống quản lý phiên bản, và các worker dataloader được phân shard trên các tệp như thế nào. Bài học này đóng gói bộ máy.

## Bài tập

1. Thêm cờ `--compression gzip` vào writer HDF5 và đo chi phí thông lượng trên corpus demo. Bảo vệ lựa chọn giá trị mặc định của bạn.
2. Thêm một seed tất định cho dataloader cửa sổ trượt và xác minh rằng hai lần chạy với cùng seed tạo ra các batch giống hệt nhau.
3. Thêm chế độ `--validate` đọc mọi shard, tính lại sha256 trên các token của nó, và so sánh với `shards.json`. CI nên chạy nó trước khi huấn luyện bắt đầu.
4. So sánh thông lượng dataloader ở cỡ chunk bằng, bằng một nửa, và gấp đôi cỡ cửa sổ. Báo cáo hiệu ứng page-cache.
5. Thêm cờ `--max-document-tokens` cắt các tài liệu quá dài ngay lúc ghi. Bảo vệ sự đánh đổi so với việc quyết định lúc đọc.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Tập dữ liệu thay đổi kích thước | "Chỉ ghi nối (append-only)" | Một tập dữ liệu HDF5 với `maxshape=(None,)` phát triển qua các lời gọi `resize` theo bước cỡ chunk |
| Bố trí chunk | "Cách HDF5 lưu nó" | Các khối trên đĩa cỡ cố định mà HDF5 đọc và đệm như một đơn vị, để dataloader đọc một khoảng liền mạch một cách rẻ |
| Chế độ `swmr` | "Đọc-trong-khi-ghi" | Chế độ Single-Writer-Multiple-Reader cho phép các worker dataloader chia sẻ tệp an toàn |
| Chỉ mục shard | "shards.json" | Chỉ mục bền vững của tất cả các shard token với offset và hash nội dung |
| Cửa sổ trượt | "Mẫu huấn luyện" | Một lát cắt độ dài cố định của luồng token toàn cục mà bộ huấn luyện ghép cặp với target dịch đi một vị trí |

## Đọc thêm

- [HDF5 chunking documentation](https://support.hdfgroup.org/documentation/hdf5/latest/hdf5_chunking.html) - bố trí tập dữ liệu chia chunk, thay đổi kích thước mà bài học này dùng
- [h5py user guide](https://docs.h5py.org/en/stable/) - binding Python cho HDF5
- [h5py chunked storage](https://docs.h5py.org/en/stable/high/dataset.html#chunked-storage) - cách h5py đọc tập dữ liệu chia chunk và định cỡ bộ đệm chunk
- Phase 19 · 42 - trình tải mà bài học này tách token đầu ra của nó
- Phase 19 · 44 - lịch cosine tiêu thụ dataloader này
- Phase 19 · 45 - vòng lặp AMP bọc bước huấn luyện

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/large-corpus-downloader) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/cosine-lr-warmup)
