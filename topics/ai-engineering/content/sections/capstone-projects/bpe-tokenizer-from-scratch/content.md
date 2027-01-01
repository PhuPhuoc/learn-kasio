---
schema: 1
id: bpe-tokenizer-from-scratch
legacyId: phase-19-capstone-projects/30-bpe-tokenizer-from-scratch
title: Bộ tách token BPE từ đầu
order: 28
numLabel: "30"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài ở Phase 04, các bài về transformer ở Phase 07
summary: Byte vào, id ra, id lại trở về đúng dòng byte đó. Hãy xây dựng bộ tách
  token mà mọi mô hình văn bản hiện đại vẫn khởi đầu từ đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md
---

## Mục tiêu học tập
- Huấn luyện một bộ từ vựng Byte-Pair Encoding từ một tập văn bản thô bằng cách liên tục gộp cặp ký hiệu liền kề xuất hiện thường xuyên nhất.
- Cài đặt một bảng gộp deterministic (xác định) và áp dụng nó lên văn bản mới để tạo ra một dòng các id dưới mức từ (subword id).
- Chuyển đổi qua lại bất kỳ đầu vào UTF-8 nào thành id rồi trở lại mà không mất thông tin.
- Dành riêng và bảo vệ các token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đặc biệt (`<|endoftext|>`, `<|pad|>`) để chúng không bị mất trong lúc huấn luyện và giải mã.
- Lập luận tại sao bảng chữ cái ở mức byte là đáy đúng cho một bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* dùng cho mọi mục đích.

![Sơ đồ minh họa](assets/cap-bpe-merge.png)

## Khung hình

Một mô hình ngôn ngữ không bao giờ nhìn thấy văn bản. Nó chỉ nhìn thấy các số nguyên. Phép ánh xạ từ một chuỗi sang một danh sách số nguyên và ngược lại chính là bộ tách token. Nếu lớp này sai thì mọi đường cong loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* trong quá trình huấn luyện đều đang đo sai thứ.

Họ bộ tách token dưới mức từ (subword) phổ biến nhất cho các mô hình văn bản tổng quát là Byte-Pair Encoding. Ý tưởng rất nhỏ gọn. Bắt đầu từ một bảng chữ cái đã biết. Tìm cặp ký hiệu liền kề xuất hiện nhiều nhất trong tập huấn luyện. Gộp nó thành một ký hiệu mới. Lặp lại cho đến khi từ vựng đạt kích thước mục tiêu. Mã hóa văn bản mới sẽ dùng lại cùng danh sách gộp theo đúng thứ tự đó.

Chúng ta sẽ xây dựng biến thể mức byte. Bảng chữ cái là 256 byte thô, không phải các điểm mã Unicode. Chính lựa chọn này cho phép bộ tách token xử lý mọi đầu vào UTF-8 mà không phải quay về một token không xác định.

## Đường ống xử lý

```mermaid
flowchart LR
    A[raw corpus text] --> B[byte split per word]
    B --> C[count adjacent pair frequencies]
    C --> D{pair table empty?}
    D -- no --> E[merge most frequent pair]
    E --> F[append merge to merge table]
    F --> G[grow vocabulary by one id]
    G --> C
    D -- yes --> H[final vocab + merges]
    H --> I[encode new text]
    H --> J[decode ids back to bytes]
```

Phía huấn luyện và phía suy luận dùng chung bảng gộp. Sự chia sẻ đó là giao kèo. Nếu bạn thay đổi thứ tự gộp lúc suy luận, bạn sẽ giải mã ra một dòng id khác.

## Bảng chữ cái byte

256 id đầu tiên được dành cho các byte thô từ 0x00 đến 0xFF. Điều đó bảo đảm mọi chuỗi đầu vào đều có thể biểu diễn trong từ vựng trước khi bất kỳ phép gộp nào diễn ra. Sau khối byte, chúng ta dành một khoảng nhỏ cho các token đặc biệt. Vòng lặp huấn luyện không bao giờ đề xuất các id đó làm mục tiêu gộp bởi vì chúng ta hoàn toàn giữ chúng ngoài dòng đã tách sơ bộ.

Bộ tách sơ bộ (pretokenizer) chia tập văn bản theo ranh giới khoảng trắng và dấu câu trước khi quá trình huấn luyện nhìn thấy nó. Nếu không có bước chia đó, phép gộp BPE sẽ vô tư học các phép gộp vắt qua ranh giới từ và từ vựng sẽ đầy các cụm từ phổ biến nguyên khối. Với bước chia đó, các phép gộp nằm gọn trong một từ và kết quả tổng quát hóa được.

## Vòng lặp huấn luyện

Ở mỗi bước huấn luyện, vòng lặp làm ba việc. Nó duyệt mọi từ trong tập văn bản và đếm mỗi cặp ký hiệu liền kề hiện tại xuất hiện bao nhiêu lần, có trọng số theo số lần bản thân từ đó xuất hiện. Nó chọn cặp có số đếm cao nhất. Nó viết lại mọi lần xuất hiện của cặp đó thành một ký hiệu mới duy nhất có id là ô trống kế tiếp trong từ vựng. Sau đó nó ghi lại phép gộp.

```mermaid
sequenceDiagram
    participant Corpus
    participant PairCount
    participant MergeTable
    participant Vocab
    Corpus->>PairCount: count adjacent pairs
    PairCount->>MergeTable: pick top pair (a,b)
    MergeTable->>Vocab: assign new id = a+b
    MergeTable->>Corpus: rewrite every (a,b) to new id
    Corpus->>PairCount: recount for next step
```

Chi phí mỗi bước là tuyến tính theo kích thước tập văn bản khi biểu diễn dưới dạng danh sách các chuỗi ký hiệu. Với một triệu từ và kích thước từ vựng mục tiêu mười nghìn id, vòng lặp chạy xong trong vài giây vì các chuỗi ký hiệu co ngắn lại mỗi khi một phép gộp được thực hiện.

## Mã hóa văn bản mới

Phía suy luận không gọi bộ đếm cặp. Nó áp dụng bảng gộp theo đúng thứ tự đã học. Với một từ mới, bộ mã hóa bắt đầu từ bước chia byte. Nó quét chuỗi hiện tại để tìm phép gộp có thứ hạng thấp nhất (phép đầu tiên còn áp dụng được). Nó thực hiện phép gộp đó. Nó quét lại. Vòng lặp kết thúc khi không còn phép gộp nào trong bảng áp dụng được cho chuỗi hiện tại.

Thứ tự theo thứ hạng chính là tính chất làm cho việc mã hóa mang tính xác định và khớp với hành vi lúc huấn luyện trên cùng đầu vào. Một phép gộp được học sớm nằm ở đầu bảng và được áp dụng trước. Nếu hai phép gộp có thể áp dụng tại cùng một vị trí, phép có thứ hạng thấp hơn thắng.

## Token đặc biệt

Token đặc biệt là các id mà dòng byte không bao giờ có thể sinh ra. Chúng ta tự tay dành riêng chúng. Hai token là đủ cho bài này.

- `<|endoftext|>` phân tách các tài liệu trong lúc tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*. Nó báo cho mô hình biết "một tài liệu mới bắt đầu ở đây, đừng để ngữ cảnh của tài liệu trước rò rỉ vào."
- `<|pad|>` lấp đầy các chuỗi ngắn để một batch *(chú thích: nhóm mẫu xử lý cùng lúc)* có thể là một tensor hình chữ nhật. Mặt nạ loss che nó đi trong lúc huấn luyện.

Bộ mã hóa nhận một cờ để cho phép token đặc biệt trong đầu vào. Khi cờ tắt, các chuỗi `<|endoftext|>` và `<|pad|>` được tách token như những byte cấu thành nên chúng. Khi cờ bật, các chuỗi nguyên văn được ánh xạ sang id dành riêng của chúng và không bị phép gộp nào chạm tới.

## Bảo đảm chuyển đổi vòng tròn

Mã hóa rồi giải mã phải trả về đúng các byte đầu vào. Bộ giải mã nối phần khai triển byte của từng id theo đúng thứ tự. Vì mỗi id hoặc là một byte thô hoặc là phép nối của hai id đã biết trước đó, sự khai triển đệ quy luôn dừng ở các byte thô. Giải mã sau đó trả về chuỗi UTF-8 mà các byte đó tạo thành.

Bộ kiểm thử trong bài này kiểm tra tính chất đó trên một câu chưa từng thấy, trên một câu có emoji Unicode, và trên một câu chứa token `<|endoftext|>` nguyên văn.

## Những điều bài này không làm

Bài này không xây dựng bộ tách sơ bộ dựa trên regex theo phong cách của các bộ tách token sản xuất lớn nhất. Bộ tách sơ bộ ở đây là một bước chia khoảng trắng và dấu câu nhỏ gọn. Nó đủ để tạo ra những phép gộp hợp lý trên một tập huấn luyện nhỏ và giao kèo với phần còn lại của chuỗi bài học vẫn giữ nguyên. Bài tiếp theo xem bộ tách token như một hộp đen và xây dựng tập dữ liệu cửa sổ trượt trên nền nó.

Bài này không song song hóa bộ đếm cặp. Một vòng lặp Python trên tập văn bản vài nghìn từ chạy xong trong chưa tới một giây. Với các tập lớn hơn, việc hiển nhiên cần làm là đếm cặp theo từng từ song song rồi gộp kết quả lại.

## Đọc code như thế nào

`main.py` định nghĩa bốn đối tượng. `BPETokenizer` giữ từ vựng, bảng gộp và bảng token đặc biệt. `train` là vòng lặp huấn luyện. `encode` là đường suy luận. `decode` là phép nối byte. Phần demo ở cuối huấn luyện một bộ tách token nhỏ trên một tập văn bản có sẵn, mã hóa một câu giữ lại, giải mã các id trở lại và in cả hai. Các kiểm thử trong `code/tests/test_bpe.py` khóa chặt tính chất chuyển đổi vòng tròn, việc dành riêng token đặc biệt và thứ tự gộp.

Chạy bản demo. Sau đó đổi kích thước từ vựng mục tiêu trong bản demo từ 300 lên 600 và xem độ dài đã mã hóa của câu giữ lại giảm xuống ra sao. Đường cong đó là đường cong nén của BPE.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-coding-task-demo) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/tokenized-dataset-sliding-window)
