---
schema: 1
id: large-corpus-downloader
legacyId: phase-19-capstone-projects/42-large-corpus-downloader
title: Trình tải corpus quy mô lớn
order: 40
numLabel: "42"
durationMin: 90
type: Build
language: Python
prereq: Phase 19 bài 30-37
summary: "Việc huấn luyện một mô hình ngôn ngữ bắt đầu từ rất lâu trước lượt lan
  truyền tiến (forward pass) đầu tiên. Corpus phải nằm trên đĩa, đã giải nén, đã
  khử trùng lặp và có thể truy cập được, với kịch bản tải tiếp (resume) đã được
  tính sẵn trước khi mạng rớt ở mốc 4 phần trăm. Bài học này xây dựng một trình
  tải dạng luồng (streaming downloader): kéo các shard nén, giải nén trên đường
  truyền bằng Zstandard, lấy dấu vân tay các bản gần trùng bằng MinHash kết hợp
  hashing nhạy địa phương (locality-sensitive hashing, LSH), và ghi ra một
  manifest shard mà các phần còn lại của pipeline có thể tin cậy."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/42-large-corpus-downloader/docs/en.md
---

## Mục tiêu học tập

- Tải luồng các shard từ xa bằng `urllib` và giải nén bằng `zstandard` mà không phải đệm toàn bộ tệp vào bộ nhớ.
- Tiếp tục các bản tải dở dang bằng cách gửi yêu cầu HTTP `Range` dựa trên byte offset đã được xác minh.
- Tạo chữ ký MinHash cho mỗi tài liệu và đưa vào nhóm (bucket) bằng LSH để các bản gần trùng va chạm vào nhau.
- Xuất ra manifest shard gồm hash nội dung, kích thước byte, số tài liệu và phán quyết khử trùng lặp.

## Vấn đề

Lần đầu tiên bạn huấn luyện trên một corpus 200 GB, mạng rớt ở mốc 41 phần trăm và script thoát ra với một ngoại lệ của `urllib`. Lần thứ hai, mạng rớt ở mốc 78 phần trăm. Đến mốc 99 phần trăm, bạn đã viết lại vòng lặp ba lần. Hai thất bại mà bạn phải thiết kế để phòng ngừa ngay từ phút đầu tiên là tải tiếp bản dở dang và loại bỏ tài liệu trùng lặp. Cả hai đều có giải pháp nổi tiếng; cả hai đều thường bị bỏ qua bởi vì pipeline khởi đầu là một lời gọi `requests.get` một dòng rồi dần mọc răng nanh.

Resume là một bài toán HTTP. Server phải tôn trọng `Range`, client phải theo dõi offset đã xác minh dựa trên một bản ghi trên đĩa, và offset đã xác minh phải sống sót qua cái chết của tiến trình. Nếu offset và tệp lệch nhau dù chỉ một byte, bản tải tiếp sẽ ghi ra rác và corpus bị hỏng theo cách chỉ bộc lộ khi tách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.

Khử trùng lặp là một bài toán chữ ký. Khử trùng lặp bằng hash chính xác bỏ sót các bản gần trùng: cùng một bài Wikipedia xuất hiện với ba chân trang boilerplate khác nhau, cùng một tệp mã nguồn với header giấy phép khác, cùng một bài blog với tham số tracking trên mỗi liên kết. MinHash kết hợp LSH bắt được những trường hợp này với chi phí dưới tuyến tính. Chi phí là một chữ ký cho mỗi tài liệu và một lần tra nhóm (bucket) cho mỗi chữ ký.

## Khái niệm

```mermaid
flowchart TD
  Source[Remote shard URLs] --> Plan[Plan manifest entries]
  Plan --> Download[Streaming GET with Range]
  Download --> Verify[Hash partial bytes]
  Verify -->|mismatch| Resume[Issue Range request]
  Verify -->|match| Decompress[Stream through zstd]
  Decompress --> Iterate[Iterate JSONL documents]
  Iterate --> Sig[MinHash signature]
  Sig --> Bucket[LSH bucket lookup]
  Bucket -->|new| Keep[Append to shard]
  Bucket -->|near-duplicate| Drop[Drop with verdict]
  Keep --> Manifest[Update manifest entry]
  Drop --> Manifest
  Manifest --> Done[Shard manifest emitted]
```

### Tải luồng bằng `urllib`

`urllib.request.urlopen` của thư viện chuẩn trả về một đối tượng giống tệp. Bọc nó trong `zstandard.ZstdDecompressor().stream_reader` và các byte sẽ chảy từ mạng qua bộ giải nén vào bộ duyệt tài liệu mà không bao giờ hiện thực hóa toàn bộ shard nén hay shard đã giải nén trong bộ nhớ. Chi phí bộ nhớ duy nhất là bộ đệm dòng, chữ ký MinHash của tài liệu hiện tại và chỉ mục LSH.

### Resume bằng `Range`

Trình tải ghi hai tệp cho mỗi shard: bản thân shard và một điểm lưu *(chú thích: bản lưu trạng thái để chạy tiếp (checkpoint))* `.partial.json`. Điểm lưu ghi lại `verified_bytes`, `expected_size`, `sha256_prefix` (được tính trên `verified_bytes` byte đầu tiên), và URL nguồn. Khi khởi động, trình tải đọc điểm lưu, tính lại `sha256_prefix` trên các byte trên đĩa, và chỉ tải tiếp nếu hash tính lại khớp. Nếu hash sai, phần dở dang bị loại bỏ và bản tải bắt đầu lại từ byte số không. Hỏng ngầm là bất khả thi vì các byte đã xác minh được kiểm tra chứ không phải giả định.

### MinHash kết hợp LSH

MinHash ước lượng độ tương đồng Jaccard của hai tập hợp trong không gian cố định. Với một tài liệu, tập hợp là các shingle (n-gram chồng lấn) của văn bản. Chữ ký là `k` giá trị hash nhỏ nhất, mỗi giá trị ứng với một hàm hash độc lập. Hai tài liệu có độ tương đồng Jaccard `s` có xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* `s` khớp nhau ở bất kỳ thành phần đơn lẻ nào của chữ ký.

LSH sau đó nhóm `k` thành phần vào `b` dải (band) mỗi dải `r` hàng, với `k = b * r`. Hai tài liệu va chạm ở ít nhất một dải với xác suất `1 - (1 - s^r)^b`, đây là một ngưỡng sắc nét quanh giá trị `s` mà bạn tinh chỉnh `(b, r)` để đạt tới. Ngưỡng cho khử trùng lặp corpus điển hình là `s = 0.8`, mà tài liệu nghiên cứu LSH đạt được với `k = 128`, `b = 32`, `r = 4`.

### Manifest shard như một khế ước

Đầu ra bền vững duy nhất của trình tải là manifest. Manifest lưu, theo từng shard, URL, số byte đã giải nén, số tài liệu, số tài liệu duy nhất sau khử trùng lặp, và sha256 của tệp shard cuối cùng. Bước tách token ở hạ nguồn đọc manifest, không đọc danh sách thư mục. Nếu một shard bị thiếu hoặc sha256 của nó sai, manifest báo cho giai đoạn kế tiếp từ chối khởi động. Manifest là cạnh quyết định giữa "dữ liệu đã được tải về" và "dữ liệu đã được tải về và có thể kiểm chứng".

![Sơ đồ minh họa](assets/cap-corpus-downloader.png)

## Xây dựng

`code/main.py` triển khai:

- `ShardPlanner` - đọc danh sách URL shard và tạo ra các mục manifest dự kiến.
- `StreamingDownloader` - mở một luồng `urllib` với `Range` tùy chọn, ghi vào tệp tạm, cập nhật điểm lưu `.partial.json` sau mỗi chunk, và xác minh tiền tố sha256 khi resume.
- `ZstdDocIterator` - bọc luồng giống tệp trong `zstandard.ZstdDecompressor` và yield một tài liệu mỗi dòng.
- `MinHasher` - tạo chữ ký gồm `k` thành phần cho một chuỗi bằng một họ hạt giống hash cố định.
- `LSHIndex` - nhóm các chữ ký theo dải và báo cáo các va chạm.
- `Dedup` - kết hợp hasher và index để gán nhãn cho mỗi tài liệu là `keep` hoặc `near_duplicate` kèm theo id shard khớp.
- `ManifestWriter` - thu thập thống kê theo từng shard và ghi `manifest.json`.

Một demo ở cuối tệp dựng một corpus tổng hợp nhỏ trên đĩa, nén nó bằng `zstandard`, tải nó qua URL `file://`, khử trùng lặp, và in ra manifest.

Chạy nó:

```bash
python3 code/main.py
```

Script thoát với mã 0 và in ra tóm tắt manifest.

## Mẫu cho môi trường sản xuất

Bốn mẫu giúp mở rộng bài học này cho các corpus thực tế.

**Điểm lưu trước khi ghi.** Tệp `.partial.json` phải được `fsync` trước khi các byte được nối vào shard. Nếu không, một cú mất điện sẽ đảo ngược thứ tự: byte của shard đã trên đĩa, điểm lưu chưa có chúng, lần resume kế tiếp tin rằng nó có ít byte đã xác minh hơn thực tế, phần hậu tố byte bị lặp lại làm hỏng tệp. Ghi điểm lưu trước, rồi mới ghi dữ liệu. Đây chính là kỷ luật giống như write-ahead log.

**Chỉ mục LSH phân mảnh.** Một chỉ mục LSH duy nhất trên toàn corpus không vừa trong RAM ở quy mô 200 GB. Phân vùng chỉ mục LSH theo hash của dải đầu tiên, lưu các phân vùng trên đĩa, và chỉ tra cứu phân vùng mà một chữ ký mới sẽ rơi vào. Chi phí là thêm một lần đọc đĩa cho mỗi tài liệu; lợi ích là chỉ mục LSH không còn là trần bộ nhớ cứng.

**Đánh dấu (tombstone), đừng xóa.** Các bản trùng lặp bị loại được ghi trong manifest với phán quyết `near_duplicate` và id shard của tài liệu mà chúng va chạm. Xóa chúng làm mất liên kết giữa bản trùng lặp và bản được giữ lại (keeper). Đánh dấu bảo toàn dấu vết kiểm toán và cho phép một lượt hạ nguồn đổi ý về ngưỡng.

**sha256 theo từng shard trong manifest, cộng thêm sha256 của manifest.** Bản thân manifest cũng có một hash nội dung. Các giai đoạn hạ nguồn xác minh hash của manifest trước khi tin các mục theo shard. Không có điều này, manifest là bề mặt tấn công ngầm: một kẻ tấn công sửa được một tệp duy nhất có thể làm hỏng cả pipeline.

## Sử dụng

Các mẫu cho môi trường sản xuất:

- **Resume trong mọi lần chạy CI.** Runner CI là tạm thời. Trình tải phải giả định có đĩa mới mỗi lần chạy và khôi phục từ cache hoặc từ xa. `--cache-dir` là một cờ hạng nhất.
- **Khử trùng lặp trước khi tách token.** Tách token tốn kém. Chạy nó hai lần trên cùng một tài liệu là gấp đôi chi phí cho cùng một đường cong loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*. Khử trùng lặp nằm ở thượng nguồn của bước tách token, không phải hạ nguồn.
- **Manifest như cổng trộn (merge gate).** Lượt huấn luyện đọc sha256 của manifest từ một commit được ghim. Một phiên bản tập dữ liệu mới đòi hỏi một commit manifest mới. Liên kết giữa mã và dữ liệu là git, không phải truyền miệng.

## Đóng gói

`outputs/skill-corpus-downloader.md`, trong một dự án thực tế, sẽ mô tả những URL nào cấp dữ liệu cho trình tải, thư mục điểm lưu được bố trí ra sao, độ rộng shingle và bộ ba `(k, b, r)` mà bước khử trùng lặp dùng là gì, và manifest nằm ở đâu trong hệ thống quản lý phiên bản. Bài học này đóng gói bộ máy.

## Bài tập

1. Thêm cờ `--shingle-width` và đo xem phán quyết khử trùng lặp thay đổi thế nào ở các độ rộng 3, 5, 9. Bảo vệ lựa chọn giá trị mặc định của bạn.
2. Thêm hỗ trợ gzip bên cạnh zstd bằng cách nhận diện magic bytes. Trình tải không nên bắt người gọi phải chỉ định codec.
3. Thêm chế độ `--resume-only` từ chối bắt đầu một bản tải mới nếu không tìm thấy điểm lưu. Hữu ích trong CI để ngăn một lần chạy vô tình kéo lại 200 GB.
4. Chuyển chỉ mục LSH sang một tệp shelf hoặc sqlite và đo thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* so với biến thể trong bộ nhớ.
5. Thêm việc kiểm tra sha256 của manifest lúc khởi động. Trình tải nên fail closed nếu manifest trên đĩa không khớp với hash của manifest trong `manifest.lock`.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Shard | "Một tệp" | Một lát cắt tự chứa của corpus có sha256 riêng, được dùng làm đơn vị resume và khử trùng lặp |
| Chữ ký MinHash | "Dấu vân tay" | Một bản phác (sketch) `k` thành phần của một tập hợp, mỗi thành phần là giá trị nhỏ nhất của một hàm hash độc lập trên tập hợp đó |
| Dải LSH | "Nhóm (bucket)" | Một nhóm `r` thành phần chữ ký được dùng làm một khóa nhóm duy nhất để phát hiện va chạm |
| Byte đã xác minh | "Offset resume" | Byte trên đĩa mà tiền tố sha256 khớp với điểm lưu; offset duy nhất an toàn để tải tiếp |
| Manifest | "Chỉ mục" | Bản ghi bền vững duy nhất về những gì trình tải tạo ra, bao gồm hash nội dung |

## Đọc thêm

- [RFC 7233](https://datatracker.ietf.org/doc/html/rfc7233) - HTTP Range requests, giao thức cho resume
- [Zstandard format specification](https://datatracker.ietf.org/doc/html/rfc8478) - định dạng frame làm cho giải nén dạng luồng an toàn
- [MinHash](https://en.wikipedia.org/wiki/MinHash) - họ chữ ký mà bài học này dùng
- [Locality-sensitive hashing](https://en.wikipedia.org/wiki/Locality-sensitive_hashing) - lược đồ banding đằng sau ngưỡng khử trùng lặp
- Phase 19 · 43 - corpus token HDF5 mà trình tải cấp dữ liệu cho
- Phase 19 · 44 - lịch cosine huấn luyện trên corpus
- Phase 19 · 45 - vòng lặp AMP tiêu thụ lịch này

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/eval-pipeline) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/hdf5-tokenized-corpus)
