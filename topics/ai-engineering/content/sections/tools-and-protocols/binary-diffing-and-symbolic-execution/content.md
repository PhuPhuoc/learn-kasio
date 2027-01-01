---
schema: 1
id: binary-diffing-and-symbolic-execution
legacyId: phase-13-tools-and-protocols/44-binary-diffing-and-symbolic-execution
title: "So khớp binary (Binary Diffing) và Thực thi tượng trưng: Khớp hàm và
  giải tìm đầu vào"
order: 44
numLabel: "44"
durationMin: 150
type: Build
language: Python, C, assembly x86-64, Java (một script Ghidra)
prereq: Phase 13 · 33 (disassembly và luồng điều khiển), 34 (nâng lên mã giả),
  36 (rebuild và chứng minh tương đương)
summary: Một match giữa hai hàm là một khẳng định do một chữ ký đưa ra kèm một
  mức chất lượng, và một đầu vào đã giải được là một mô hình của một điều kiện
  đường đi; bài này xây dựng cả hai và kiểm chứng chúng với radiff2, Ghidra,
  angr và z3.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution/docs/en.md
---

## Mục tiêu học tập

- Xây dựng năm chữ ký hàm từ một object và listing của nó: byte chính xác, byte với các trường relocation được che, chuỗi mnemonic, hình dạng đồ thị luồng, và tên symbol.
- Chạy một bộ khớp tham lam (greedy) theo từng giai đoạn theo kiểu BinDiff, trong đó một chữ ký chỉ khớp khi nó duy nhất ở cả hai phía, và ghi lại giai đoạn cùng mức chất lượng đằng sau mọi match.
- Tái tạo trường hợp hai hàm giống hệt nhau về byte nhưng trượt bộ đối chiếu byte trên ảnh đã nạp lên và khớp sau khi che, kèm phép tính relocation giải thích bốn byte bị thay đổi.
- Tái tạo các tỉ lệ tương đồng của radiff2 từ khoảng cách Levenshtein và giải thích vì sao một tỉ lệ chỉ xuất hiện khi phép so sánh dùng 82 byte mà radare2 đã chạm tới.
- Liệt kê các đường đi của một hàm trên một IR nhỏ, mang theo một điều kiện cho mỗi đường đi, và giải từng lá để tìm đầu vào bằng tìm kiếm có giới hạn.
- Đo sự bùng nổ đường đi trên một vòng lặp với biên tượng trưng và so sánh số lượng, các lớp, và các mô hình với angr 10.0.3 và z3 5.1.0.

## Vấn đề

Bạn rebuild `ledger.c` ở `-O2` và hỏi một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* xem có gì thay đổi kể từ bản build `-O1` không. Tác nhân chạy một bộ diff và báo rằng `grade` đã bị sửa, vì byte của nó khác nhau trong hai chương trình đã nạp. Sau đó nó tiêu hết ngân sách để giải thích một thay đổi không hề tồn tại. 46 byte của `grade` giống hệt nhau trong hai tệp object. Bộ diff đã so sánh các ảnh sau khi relocation, và `.rodata` nằm xa hơn 0x70 byte trong chương trình `-O2`, nên một displacement trong `grade` tăng thêm 0x70.

Cùng buổi chiều đó bạn hỏi điểm số nào khiến `grade` trả về 4. Tác nhân đọc mã giả và trả lời "90". Đó là một đáp án. Hàm trả về 4 cho mọi điểm từ 90 đến 109, và câu hỏi không đặt ra biên, nên đáp án của tác nhân là một mẫu trong khi bạn cần một tập hợp.

Cả hai thất bại đều xuất phát từ cùng một khoảng trống. Một match và một đầu vào đã giải được đều là những khẳng định có phương pháp phía sau. Bài này xây dựng hai phương pháp bằng Python thư viện chuẩn và chạy các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* thực tế chuyên nghiệp ngay bên cạnh. Chỗ nào công cụ và mã nguồn đồng ý thì bạn có hai cách dẫn ra. Chỗ nào chúng bất đồng thì bạn có một địa chỉ, một byte, hoặc một biên để soi.

![Sơ đồ minh họa](assets/re-44-matches-and-paths.png)

## Chữ ký hàm là một khẳng định có mức chất lượng

Flake đã đặt nền cho binary diffing năm 2004 như việc xây dựng một đẳng cấu (isomorphism) giữa các tập hàm của hai tệp thực thi tương tự. Dullien và Rolles mở rộng nó năm 2005 xuống basic block và lệnh. Trang concepts của BinDiff mô tả chiến lược sinh ra từ công trình đó. Tính một thuộc tính cho mọi hàm ở cả hai phía. Một giá trị xuất hiện đúng một lần ở mỗi phía là một match. Một giá trị xuất hiện nhiều lần là mơ hồ và được khoan sâu xuống bằng thuộc tính kế tiếp trong lớp tương đương đó. Một giá trị không có đối tác thì vẫn chưa khớp. Sau mỗi lượt, những hàm gọi và hàm bị gọi của các match mới tạo thành các tập nhỏ nơi thuộc tính kế tiếp có khả năng là duy nhất, và quá trình lặp lại với thuộc tính kế tiếp.

Mỗi thuật toán khớp mang một mức chất lượng. Trang này xếp việc khớp hash của byte hàm thô và khớp hash tên là rất tốt, chỉ số MD của đồ thị luồng và khớp chữ ký số nguyên tố (mỗi mnemonic là một số nguyên tố nhỏ, tích trên toàn hàm) là tốt, tham chiếu chuỗi là trung bình, và đếm vòng lặp hoặc trình tự địa chỉ là kém. Độ tin cậy của một match là chất lượng trung bình của các thuật toán đã tạo ra nó, có trọng số theo hàm sigmoid. Độ tương đồng hàm chủ yếu gồm khoảng 25% cạnh đồ thị luồng khớp, 15% basic block khớp, 10% lệnh khớp, và 50% chênh lệch chỉ số MD của đồ thị luồng, nhân với độ tin cậy.

Bài này giữ lại năm thuộc tính trong số đó và một quy tắc quan trọng: duy nhất ở cả hai phía, nếu không thì không khớp. Nó bỏ chỉ số MD, vì trang concepts nêu tên nó mà không cho công thức, và dùng một trình tự bậc (degree sequence) đơn giản thay thế. Các nhãn chất lượng được giữ lại, vì một match chỉ tốt ngang sự kiện yếu nhất đã tạo ra nó.

## Năm chữ ký từ một bản ghi hàm

Bộ diff đọc hai thứ cho mỗi object. ELF cung cấp byte, kích thước symbol, và các bản ghi `.rela.*`. Listing của `llvm-objdump -d` cung cấp ranh giới lệnh và mnemonic, và bài 33 đã chứng minh một bộ giải mã ngang bằng với listing đó trên mọi lệnh của các object này. `function_record()` kiểm tra rằng byte của mọi lệnh trong listing bằng byte của object tại địa chỉ đó và nêu lỗi nếu không. Một listing cũ là một fixture đã thay đổi.

Lấy `grade` trong `ledger-x86_64-O1.o`. Symbol cho biết offset 0x10 và kích thước 46, nên bản ghi bao phủ 0x10 đến 0x3e và loại trừ lệnh `nop` hai byte căn lề hàm kế tiếp.

Chữ ký byte chính xác là SHA-256 của 46 byte. Chữ ký byte được che đặt mọi trường relocation về 0 trước. Có một trường: bản ghi `R_X86_64_PC32 .rodata+0x10` tại offset 0x36, rộng bốn byte, là displacement của lệnh `leaq (%rip), %rcx` tại 0x33. Trong một object RELA, bốn byte đó vốn đã là 0, nên hai chữ ký đồng ý trên mọi hàm của mọi object ở đây. Mặt nạ tồn tại vì phần kế tiếp.

Chữ ký mnemonic băm chuỗi 14 mnemonic:

```text
movslq imulq movq sarq shrq addl addl xorl cmpl ja movl leaq movl retq
```

Chữ ký hình dạng đồ thị luồng đến từ các basic block và cạnh có kiểu của bài 33, giới hạn ở các block mà điểm vào có thể chạm tới. `grade` ở `-O1` có ba block và ba cạnh. Block 0x10 kết thúc bằng `ja 0x3d` với một cạnh rẽ nhánh và một cạnh rơi xuống, block 0x31 rơi xuống 0x3d, và 0x3d trả về. Trình tự bậc liệt kê (vào, ra) cho mỗi block theo thứ tự đã sắp xếp, nên chữ ký đọc là `3b 3e [0/2,1/1,2/0]`. Với `grade` ở `-O0`, bản ghi phân giải bước nhảy gián tiếp qua năm bản ghi `.rela.rodata` đúng như bài 33 đã làm, cho ra tám block và mười một cạnh với bốn cạnh `table`.

Chữ ký tên là tên symbol. Nó là sự kiện mạnh nhất khi tồn tại và là không gì cả khi bản build bị strip.

Một trường nữa đi kèm cho trường hợp vá lỗi (patch) về sau. Khi một hàm có một relocation `lea` trỏ vào `.rodata`, một phép kiểm tra biên, và một phép nạp có chỉ mục, `referenced_table()` đọc bảng theo cách bài 36 đã làm: lệnh `cmpl $0x4` trước `ja` cho năm mục và phép nạp `movl (%rcx,%rax,4), %eax` cho bốn byte mỗi mục. Với `grade` ở `-O1`, bảng tại `.rodata+0x14` đọc là `1, 2, 3, 4, 4`.

## Bộ khớp tham lam (greedy)

`match_functions()` chạy các giai đoạn theo thứ tự. Ở mỗi giai đoạn, nó nhóm các hàm còn chưa khớp ở mỗi phía theo chữ ký của giai đoạn đó và chấp nhận mọi giá trị có đúng một hàm ở mỗi phía. Match ghi lại giai đoạn, chất lượng của giai đoạn, mọi chữ ký khác cũng đồng ý, và một tỉ lệ tương đồng.

```python
for stage in order:
    for signature, candidates in left_groups.items():
        partners = right_groups.get(signature, [])
        if len(candidates) != 1 or len(partners) != 1:
            continue
        a, b = candidates[0], partners[0]
        agreeing = [s.id for s in STAGES if a.signatures()[s.id] == b.signatures()[s.id]]
        matches.append(Match(a, b, stage, agreeing, radare2_ratio(a.raw, b.raw), data_equal))
```

Thứ tự của bài chạy bốn giai đoạn cấu trúc trước và tên sau cùng, để các giai đoạn cấu trúc được kiểm tra và tên dùng để chấm chúng về sau. Với `-O1` so với `-O2`:

| Hàm | Giai đoạn | Các chữ ký đồng ý | Tương đồng |
|---|---|---|---|
| `percent_change` | byte chính xác | cả năm | 1.000 |
| `grade` | byte chính xác | cả năm | 1.000 |
| `total` | tên | chỉ tên | 0.171 |
| `grade_label` | byte chính xác | cả năm | 1.000 |

`total` tăng từ 31 byte và 13 lệnh lên 140 byte và 41 lệnh, vì clang đã vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa vòng lặp bằng SSE2 và giữ lại một vòng lặp phần dư vô hướng. Hình dạng của nó đi từ năm block và năm cạnh lên mười block và mười ba cạnh. Không có gì về cấu trúc sống sót, và chỉ symbol nối hai bản lại.

Với `-O0` so với `-O1`, cùng thứ tự đó tạo ra một match sai:

| Hàm ở -O0 | Khớp ở -O1 | Giai đoạn | Tên đồng ý |
|---|---|---|---|
| `percent_change` | `grade_label` | hình dạng đồ thị luồng | không |
| `grade` | `grade` | tên | có |
| `total` | `total` | tên | có |
| `grade_label` | chưa khớp | | |

`percent_change` ở `-O0` là một hình thoi bốn block: một điểm vào rẽ nhánh theo `before == 0`, hai nhánh, và một điểm nối trả về. Trình tự bậc của nó là `0/2, 1/1, 1/1, 2/0`. `grade_label` ở `-O1` có `grade` được inline và cùng hình thoi đó quanh phép kiểm tra biên. Hình dạng này là duy nhất ở cả hai phía và quy tắc chấp nhận nó. Nhãn chất lượng trung bình là lời cảnh báo, và giai đoạn tên chạy sau đó mâu thuẫn với nó. Match sai còn chiếm mất `grade_label` ở phía phải, nên cặp thật `percent_change` và `grade_label` vẫn chưa khớp.

Thứ tự BinDiff chạy khớp tên ở giai đoạn thứ hai khi có tên thật, và `BINDIFF_ORDER` trong mã nguồn làm điều tương tự. Với thứ tự đó, cả bốn hàm `-O0` khớp với phiên bản `-O1` theo tên, đó là kết quả Ghidra báo dưới đây. Bài này giữ cả hai thứ tự trong demo để thấy rõ thất bại. Hình dạng đồ thị luồng gồm bốn nút là hình dạng của mọi `if`/`else` nối lại trước lệnh return.

## Byte giống hệt, toán hạng đã relocation

Ghidra áp dụng relocation khi nó import một object. Bởi vậy bộ đối chiếu byte của nó so sánh các ảnh đã nạp, và bài 36 đã che các trường relocation vì lý do này. `load_image()` tái tạo việc import đó. Nó duyệt các section được cấp phát theo thứ tự header, căn lề từng section theo `sh_addralign` của nó, và xếp chúng bắt đầu từ 0x100000. Sau đó nó áp dụng từng bản ghi: `S + A - P` được ghi dưới dạng giá trị 32-bit có dấu cho `R_X86_64_PC32` và `R_X86_64_PLT32`, `S + A` dưới dạng 64-bit cho `R_X86_64_64`.

Bố cục đồng ý với Ghidra 12.1.4 ở mọi điểm bắt đầu section trong cả hai chương trình, và bộ kiểm thử đối chiếu với đầu ra Version Tracking đã lưu:

| Section | Chương trình `-O1` | Chương trình `-O2` |
|---|---|---|
| `.text` | 0x100000, 159 byte | 0x100000, 271 byte |
| `.rodata` | 0x1000a0 | 0x100110 |
| `.rodata.str1.1` | 0x1000f0 | 0x100160 |

`.text` dài hơn 112 byte ở `-O2`, do sự tăng trưởng của `total`, nên `.rodata` bắt đầu xa hơn 0x70 byte. `grade` nằm tại 0x100010 trong cả hai chương trình. Lệnh `leaq` của nó tại offset 0x33 có trường displacement tại 0x36 và kết thúc tại 0x3a. Addend relocation 0x10 cộng với 4 thông thường đặt bảng tại `.rodata+0x14`.

Trong ảnh `-O1`: `0x1000a0 + 0x14 - 0x10003a = 0x7a = 122`. Trong ảnh `-O2`: `0x100110 + 0x14 - 0x10003a = 0xea = 234`. Các byte của trường là `7a 00 00 00` trong một ảnh và `ea 00 00 00` trong ảnh kia. Một trong 46 byte khác, tỉ lệ Levenshtein là 0.978, và giai đoạn byte chính xác trượt. Giai đoạn byte đã che đặt trường về 0 và khớp. `grade_label` di chuyển cùng 0x70 như bảng của nó, nên các displacement của nó vẫn bằng nhau và nó khớp theo byte chính xác ở cả hai góc nhìn.

Ghidra báo cùng sự phân tách đó. Trên `-O1` so với `-O2`, Exact Function Bytes Match tìm thấy `percent_change` và `grade_label`, Exact Function Instructions Match tìm thấy hai hàm đó cộng thêm `grade`, và Exact Function Mnemonics Match tìm thấy cùng ba hàm. Bộ đối chiếu lệnh che các toán hạng, điều đó bao phủ displacement. Góc nhìn ảnh của bài này cho ra match theo byte chính xác đúng cho hai hàm mà bộ đối chiếu byte của Ghidra tìm thấy, và đồng thuận theo byte được che đúng cho ba hàm mà bộ đối chiếu lệnh của nó tìm thấy. Bộ kiểm thử khẳng định cả hai đẳng thức.

Dòng `compare_functions` của rea 6.5.0 so sánh văn bản nhà cung cấp theo kiểu diff dòng. Trên chiều assembly nó ghi kèm giới hạn "relocation normalization is unavailable". Bộ nạp và mặt nạ trong bài này cung cấp chuẩn hóa đó.

## radiff2 đo cái gì

radare2 6.2.4 đi kèm `radiff2`. Với `-AC` nó phân tích cả hai tệp và in một dòng cho mỗi hàm: kích thước và địa chỉ bên trái, MATCH hoặc UNMATCH, một tỉ lệ, và kích thước và địa chỉ bên phải. Các dòng đã lưu cho các object của chúng ta:

| Cặp | `percent_change` | `grade` | `total` | `grade_label` |
|---|---|---|---|---|
| `-O0` vs `-O1` | UNMATCH 0.130435 | UNMATCH 0.426829 | UNMATCH 0.106061 | UNMATCH 0.269841 |
| `-O1` vs `-O2` | MATCH 1.000000 | MATCH 1.000000 | UNMATCH 0.171429 | MATCH 1.000000 |
| `-O1` vs `-O1` | MATCH 1.000000 | MATCH 1.000000 | MATCH 1.000000 | MATCH 1.000000 |

Tỉ lệ trong mã nguồn radare2 là `1 - distance / max(len_a, len_b)`, trong đó distance là khoảng cách Levenshtein giữa hai fingerprint của hàm và fingerprint là phép nối các basic block của hàm theo thứ tự địa chỉ. Ngưỡng khớp là 0.7. `radare2_ratio()` trong `code/main.py` cài đặt cùng công thức trên byte thô của hàm và tái tạo 0.130435, 0.106061, 0.269841, và 0.171429 tới sáu chữ số thập phân.

Nó không tái tạo 0.426829 cho `grade` ở `-O0`. Trên 118 byte của hàm, tỉ lệ là 0.296610. radare2 in `118` ở cột kích thước. Fingerprint của nó ngắn hơn. Không có relocation được áp dụng, nó không thể phân giải bảng nhảy, nên phân tích của nó chạm tới block điểm vào, block kết thúc bằng `jmpq *%rax`, trường hợp mặc định, và lệnh return: 82 byte, đúng 82 byte mà phép duyệt đệ quy thuần túy của bài 33 đã khẳng định. Khoảng cách Levenshtein giữa 82 byte đó và 46 byte ở `-O1` là 47, và `1 - 47/82 = 0.426829`. Với `-e bin.relocs.apply=true`, radare2 tìm thấy toàn bộ 118 byte và in 0.288136, bằng tỉ lệ của bài này trên các ảnh đã relocation, nơi bốn byte displacement khác với các trường bằng 0 của object. Hai công cụ chỉ đồng ý khi chúng so sánh cùng một tập byte, và cột kích thước không nói byte nào đã được đưa vào.

`-O` giới hạn fingerprint vào các byte opcode và đặt toán hạng về 0. Các tỉ lệ `-O0` so với `-O1` tăng lên 0.239130, 0.512195, 0.303030, và 0.523810, và tỉ lệ của `total` ở `-O1` so với `-O2` tăng lên 0.192857. Khoảng cách toàn tệp cũng có: `-s` (Myers) báo tương đồng 0.956 và khoảng cách 162 giữa hai object, `-ss` (Levenshtein) báo 0.927 và 137. Những con số đó bao gồm header, bảng symbol, và section relocation và không nói gì về các hàm.

## Các bộ tương quan của Ghidra Version Tracking

Công cụ Version Tracking của Ghidra khớp một chương trình nguồn với một chương trình đích bằng các bộ tương quan (correlator). Các correlator hàm là Exact Function Bytes Match, Exact Function Instructions Match (che toán hạng), Exact Function Mnemonics Match, và Duplicate Function Instructions Match (1:N và N:M). Các correlator dữ liệu là Exact, Duplicate, và Similar Data Match. Các correlator symbol khớp tên chính xác, theo dạng trùng lặp, hoặc theo độ tương đồng. Các correlator tham chiếu dùng các match đã được chấp nhận để tìm thêm. Hàm phải được định nghĩa trong chương trình đích, và độ dài hàm tối thiểu mặc định là 10 byte. Auto Version Tracking chạy Exact Symbol Name, Exact Data, Exact Function Bytes, Exact Function Instructions, Exact Function Mnemonics, Duplicate Function Instructions, rồi một correlator tham chiếu, và tạo implied match cho các match được chấp nhận. Một correlator BSim được thêm vào năm 11.2.

Bài này đã ghi lại các correlator theo chế độ không giao diện (headless). `capture_ghidra_vt.sh` import ba object vào một project và chạy `ListVersionTrackingMatches.java`, một script ngắn kế thừa `AbstractGhidraVersionTrackingScript`, mở chương trình nguồn và đích theo đường dẫn, chạy sáu correlator không phải tham chiếu theo thứ tự Auto Version Tracking, và in một dòng cho mỗi block, hàm, correlator, và match. Mọi con số trong mục này đến từ hai tệp văn bản đó.

| Correlator | `-O0` đến `-O1` | `-O1` đến `-O2` |
|---|---|---|
| Exact Symbol Name Match | 4 hàm | 4 hàm, 5 mục dữ liệu (`labels.rel`, `.L.str.1` đến `.L.str.4`) |
| Exact Data Match | 0 | 0 |
| Exact Function Bytes Match | 0 | 2 (`percent_change`, `grade_label`) |
| Exact Function Instructions Match | 0 | 3 (thêm `grade`) |
| Exact Function Mnemonics Match | 0 | 3 |
| Duplicate Function Instructions Match | 0 | 0 |

Mọi hàm đều thay đổi giữa `-O0` và `-O1`, nên chỉ có tên khớp, đó là kết quả mà bộ khớp của bài này cho ra theo thứ tự BinDiff. Mọi match in ra đều có tương đồng 1.000 và độ tin cậy 10.000. Trang trợ giúp mô tả các correlator chính xác là tương đồng 1.0 và độ tin cậy 1.0, nên thang đo của độ tin cậy được in ra là một câu hỏi mở mà bài này ghi lại và không giải quyết.

Program Differences, nằm trong Tools, là một thứ khác. Nó so sánh hai chương trình có cùng không gian địa chỉ trên byte, nhãn, code unit, tham chiếu, chú thích, và hàm tại các địa chỉ bằng nhau. Đó là một diff căn theo địa chỉ và không khớp gì đã di chuyển.

## Diaphora và Binary Ninja, theo tài liệu của họ

Diaphora là một plugin IDA Pro, phát hành lần đầu năm 2015 và ở phiên bản 3.4.2 tính đến 2026-08-18. Nó dùng giấy phép AGPL-3.0 từ phiên bản 2.0 và cần IDAPython, nên nó chạy trong IDA Home hoặc IDA Pro chứ không chạy trong IDA Free. Nó xuất mỗi cơ sở dữ liệu ra SQLite và chạy các heuristic của mình dưới dạng truy vấn SQL. Mỗi heuristic có một tên, một nhóm Best, Partial, hay Unreliable, một kiểu tỉ lệ, và các cờ tuỳ chọn như SAME_CPU hoặc SLOW. Các tên trong mã nguồn hiện tại đọc giống như các giai đoạn của bài này nhưng có nhiều hơn: Bytes hash, Same address and mnemonics, Same cleaned assembly, Mnemonics small-primes-product, Same nodes, edges, loops and strongly connected components, Topological sort hash, và các hash mờ của mã giả cần đến trình dịch ngược Hex-Rays. Ghi chú phát hành của nó cho thấy lịch sử tinh chỉnh: các heuristic chậm chỉ chạy khi dưới khoảng 2.000 hàm, và "Same graph" đã được chuyển sang nhóm không đáng tin cậy. Sự chuyển dịch đó chính là hình thoi bốn block của bài này, nhìn ở quy mô lớn.

Binary Ninja 6.0, phát hành 2026-09-03, thêm Binary Similarity như một framework với các provider và resolver. Nó đi kèm BinDiff như một provider cấu trúc và WARP cho các match hàm chính xác bỏ qua toán hạng có thể relocation, và hướng dẫn của nó khuyên dùng WARP khi các hàm khớp nhau ngoại trừ các lệnh có thể relocation và dùng BinDiff khi chúng vẫn còn liên quan về cấu trúc sau khi biên dịch lại. Tính năng này chỉ có trong bản Ultimate. Binary Ninja không có bản cài qua trình quản lý gói ở đây và đã không được chạy, nên đoạn này chỉ đến từ tài liệu của nó và không gì khác.

Bản thân BinDiff đã mã nguồn mở từ 2023-09-25 theo giấy phép Apache-2.0, với v8 là bản phát hành mới nhất. Nó cần một bộ disassembler và plugin BinExport, vốn hỗ trợ IDA Pro 9.4 trở lên, Binary Ninja, và Ghidra. Con đường miễn phí cho người học là Ghidra cộng BinExport cộng dòng lệnh BinDiff. Bài này không chạy nó, và Practice Lab của nó yêu cầu bạn làm vậy.

## Cùng mã, khác hằng số

Bài 36 giữ một bản rebuild ứng viên của `grade` có bảng với 3 là mục cuối cùng, trong khi bản gốc có 4. `grade_case10_wrong.o` có cùng 46 byte mã như `grade` ở `-O1`. Bộ khớp ghép chúng theo byte chính xác với mọi chữ ký đồng ý. Phép kiểm tra bảng được tham chiếu đọc `1, 2, 3, 4, 4` qua một relocation và `1, 2, 3, 4, 3` qua relocation kia và báo `dataEqual: false`. Ba hàm `-O1` còn lại chưa khớp ở phía trái, vì object ứng viên chỉ chứa một hàm.

Đây là hình mẫu của phân tích bản vá. Một bộ diff hàm dừng ở byte sẽ nói không có gì thay đổi. Exact Data Match của Ghidra và khớp tham chiếu chuỗi của BinDiff tồn tại vì cùng lý do. Phiên bản của bài này nhỏ gọn: với mỗi cặp đã khớp, so sánh các byte mà relocation của mỗi hàm trỏ tới, với số đếm lấy từ phép kiểm tra biên và độ rộng lấy từ phép nạp.

## Thực thi tượng trưng: đường đi, điều kiện, bộ giải

King đã mô tả thực thi tượng trưng năm 1976. Đầu vào trở thành các ký hiệu. Mỗi câu lệnh cập nhật một store tượng trưng. Mỗi nhánh thêm một điều kiện vào đường đi, và một bộ giải quyết định đường đi có khả thi hay không và tạo ra một đầu vào cụ thể đi theo nó. Một hàm có nhánh trở thành một cây các đường đi, và mỗi lá là một lệnh return với một điều kiện đi kèm.

Baldoni, Coppa, D'Elia, Demetrescu, và Finocchi đã khảo sát lĩnh vực này năm 2018. Mục 5 của họ gọi sự bùng nổ đường đi là chi phí trung tâm: một bộ thực thi có thể rẽ nhánh ở mỗi nhánh, nên số trạng thái có thể tăng theo hàm mũ trong số nhánh, và một vòng lặp có biên phụ thuộc đầu vào tượng trưng cho ra một tập đường đi không giới hạn. Các biện pháp giảm nhẹ họ liệt kê là cắt tỉa các đường đi không thể thực hiện bằng cách giải ở mỗi nhánh, các bản tóm tắt cho hàm và vòng lặp, hợp nhất trạng thái, và xấp xỉ dưới. Thực thi concolic chạy chương trình cụ thể và tượng trưng cùng một lúc, ghi các điều kiện dọc theo lần chạy cụ thể, phủ định một điều kiện, và hỏi bộ giải để lấy đầu vào kế tiếp. DART (2005), CUTE (2005), và SAGE (2008) là các hệ thống được nêu tên.

KLEE (Cadar, Dunbar, Engler, OSDI 2008) là một máy ảo tượng trưng trên bitcode LLVM, nên đầu vào của nó là đầu ra của `clang -emit-llvm` chứ không phải một binary. Nó đi kèm một mô hình môi trường POSIX và một thư viện phát lại. Trên 89 chương trình GNU coreutils, nó đạt độ phủ dòng 84.5% so với 67.7% của các bài kiểm thử nhà phát triển và tìm thấy 56 lỗi nghiêm trọng. KLEE 3.2 được phát hành 2025-12-23 theo giấy phép NCSA, khuyến nghị dùng LLVM 16.

angr làm việc trên binary. `angr.Project` giữ một bộ nạp CLE ánh xạ object và áp dụng relocation, một bộ nâng chuyển một block thành VEX IR (`block.vex`) với pypcode là lựa chọn thay thế, và một factory cho các trạng thái. Một `SimState` giữ thanh ghi, bộ nhớ, và một bộ giải. Một `SimulationManager` bước qua các stash trạng thái có tên `active`, `deadended`, `found`, `avoided`, và `errored`, và `explore(find=..., avoid=...)` bọc nó lại. Ở mỗi bước, các engine chạy theo thứ tự: failure, syscall, hook, unicorn cho dữ liệu cụ thể, và VEX là phương án dự phòng. claripy là giao diện bộ giải trên Z3, và trong angr 10.0 nó là một bản cài đặt Rust được nhúng kèm, import qua `from angr import claripy`. angr 10.0.3 được tải lên 2026-10-10, dùng giấy phép BSD-2-Clause, và cần Python 3.12 trở lên. Z3 5.1.0, phát hành 2026-08-16 theo giấy phép MIT, là bộ giải đằng sau angr, Triton, và backend tuỳ chọn của KLEE.

## Một bộ thực thi nhỏ trên IR của bài 34

Bộ thực thi trong `code/main.py` dùng một IR nhỏ với các hình dạng câu lệnh của bài 34: `Assign`, `Branch`, `Jump`, `Return`, cộng thêm kết thúc `Switch` mà Practice Lab của bài 34 yêu cầu. Biểu thức là `Const`, `Var`, `Bin` với một độ rộng, `Cast`, `Load` từ một bảng cụ thể có tên, và `Not`. Bốn hàm fixture được nâng lên bằng tay ở mức mà bài 34 đạt được sau khi đơn giản hóa, nơi phép nhân `0x66666667` đã trở thành `score / 10`, và mọi block IR liệt kê các địa chỉ lệnh mà nó đến từ. `check_ir_against_listing()` khẳng định rằng các địa chỉ bao phủ listing của hàm đúng một lần.

`grade` ở `-O0` trong IR đó:

```text
0x30: local_8 = score; local_10 = score / 10 - 6; if (local_10 >u 4) goto 0x9a else 0x62
0x62: switch local_10 -> 0x91, 0x88, 0x7f, 0x76, 0x76
0x76: local_4 = 4; goto 0xa1        0x7f: local_4 = 3; goto 0xa1
0x88: local_4 = 2; goto 0xa1        0x91: local_4 = 1; goto 0xa1
0x9a: local_4 = 0                    0xa1: return local_4
```

Các đích của switch đến từ `jump_table_targets()`, cùng phép tính relocation như bài 33, nên IR đọc được fixture.

`execute()` giữ một worklist các trạng thái đường đi. Một trạng thái có block hiện tại, vết các block, danh sách điều kiện, và một môi trường ánh xạ mỗi biến thành biểu thức trên các đầu vào. `Assign` thế môi trường vào nguồn và lưu kết quả. `Branch` thế vào điều kiện, rồi hỏi bộ giải hai lần: một lần với điều kiện được thêm vào, một lần với phủ định của nó. Một phía mà bộ giải không thể thỏa mãn sẽ bị bỏ, đó là cắt tỉa chủ động mà khảo sát mô tả. `Switch` nhóm các mục của bảng theo đích và rẽ nhánh một lần cho mỗi đích phân biệt với phép tuyển của các đẳng thức mục, đó cũng là cách angr xử lý một đích nhảy tượng trưng. `Return` thế vào giá trị và đóng lá. Một vết dài hơn giới hạn bước sẽ đánh dấu đường đi là bị cắt và dừng nó.

Hãy đi theo đường đi tới `return 4` bằng tay. Điểm vào gán `local_10 = score / 10 - 6`. Điều kiện nhánh `local_10 >u 4` là sai trên đường đi này, nên danh sách điều kiện giữ `!(score / 10 - 6 >u 4)`. Các mục switch 3 và 4 cùng trỏ tới 0x76, nên nhánh rẽ tới 0x76 thêm `score / 10 - 6 == 3 || score / 10 - 6 == 4`. Block 0x76 gán `local_4 = 4`, nhảy tới 0xa1, và lệnh return thế thành `4`. Lá là cặp của điều kiện đó và giá trị đó.

Bộ giải là `BoundedSearch`. Nó giữ một miền hữu hạn cho mỗi đầu vào, liệt kê tích các miền, và đánh giá từng ràng buộc với ngữ nghĩa C: tràn 32-bit, chia cắt bỏ phần dư, so sánh có dấu và không dấu, và dịch số học hoặc logic. Phép chia cho 0 hoặc chỉ mục bảng nằm ngoài bảng làm phép gán đó không thỏa điều kiện. Với `score` trong khoảng -200 đến 1200, năm đường đi của `grade` tốn 44.460 lần đánh giá và vài mili giây. Giải từng lá để tìm tập đầu vào cho:

| Lá | Trả về | Điều kiện | Điểm trong biên |
|---|---|---|---|
| 0x76 | 4 | `!(q >u 4) && (q == 3 \|\| q == 4)` | 90 đến 109, 20 đầu vào |
| 0x7f | 3 | `!(q >u 4) && q == 2` | 80 đến 89, 10 đầu vào |
| 0x88 | 2 | `!(q >u 4) && q == 1` | 70 đến 79, 10 đầu vào |
| 0x91 | 1 | `!(q >u 4) && q == 0` | 60 đến 69, 10 đầu vào |
| 0x9a | 0 | `q >u 4` | 1.351 đầu vào, phần còn lại của biên |

`q` viết tắt cho `score / 10 - 6`. Các lớp tương tự cho ra từ `grade` ở `-O1`, nơi IR có hai đường đi, đường đi qua bảng trả về `lookup_14[q]` và đường mặc định trả về 0, và câu hỏi trở thành một ràng buộc trên giá trị trả về, vì không có block case nào để chạm tới. Bảng `lookup_14` được đọc từ `.rodata` của object tại 0x14.

Biên là giới hạn của phương pháp. Một phép tìm kiếm có biên là đầy đủ bên trong miền của nó và im lặng bên ngoài. Trong khoảng -200 đến 1200, không điểm nào trong 60 đến 109 trả về 0 và không điểm nào từ 110 trở lên trả về giá trị khác 0. z3 chứng minh cả hai cho tất cả 2^32 điểm, và mục kế tiếp cho thấy nơi hai phương pháp trả về các nhân chứng khác nhau.

## Sự bùng nổ đường đi được đo

`total` ở `-O1` là vòng lặp của bài 33: một phép kiểm tra trên `count`, một thân vòng lặp cộng `values[rdx]` và tăng `rdx`, và một lệnh `jne` quay lại thân trong khi `rdx != rcx`. Trong IR, `rcx` là `zext64(count)` và `rdx` bắt đầu từ 0. Mỗi lần qua cạnh quay ngược lại rẽ nhánh theo `rdx != count` với `rdx` là một hằng số, nên đường đi cho `count = c` chạy thân vòng lặp `c` lần rồi thoát. Với `count` bị chặn trong 0 đến 2, bộ thực thi tìm thấy 3 đường đi. Với 0 đến 4 nó tìm thấy 5, và với 0 đến 8 nó tìm thấy 9. Mọi đường đi trả về tổng tam giác của số đếm của nó: (0, 0), (1, 1), (2, 3), cho tới (8, 36). angr báo 3, 5, và 9 trạng thái deadended và cùng chín cặp số đếm-và-tổng ở cả ba mức tối ưu hóa, kể cả `-O2`, nơi vòng lặp vector cần số đếm ít nhất là 8 và do đó không bao giờ thay đổi số đường đi trong khoảng này.

Không có biên, bộ thực thi không bao giờ kết thúc, vì mọi số đếm vòng lặp là thêm một đường đi khả thi. Giới hạn 24 block cho mỗi đường đi của bài này, khi chạy với `count` lên tới 64, trả về 22 đường đi, cắt 2, và không bao giờ bắt đầu 41 đường đi còn lại trong tổng số 65 đường đi tồn tại. Báo cáo đưa ra ba con số đó. Chi phí giải cũng tăng: 33 lần đánh giá ở biên 2, 115 ở 4, 531 ở 8, và 6.900 cho lần chạy có giới hạn.

## angr và z3 trên cùng các câu hỏi

`capture_angr.py` chạy angr 10.0.3 trên ba object. CLE nạp mỗi object có thể relocation với backend ELF tại 0x400000, áp dụng 13 relocation cho `-O0` và 8 cho các object khác, và phân giải bốn symbol. Với `grade` với một tham số 64-bit tượng trưng, `run()` kết thúc với 5 trạng thái deadended ở `-O0` và 2 ở `-O1` và `-O2`, trong 0.475, 0.408, và 0.318 giây. Thêm `eax == v` vào mỗi trạng thái deadended và hỏi bộ giải giá trị nhỏ nhất và lớn nhất có dấu cho ra 60 đến 69, 70 đến 79, 80 đến 89, và 90 đến 109 cho `v` từ 1 đến 4 ở mọi mức, và -2147483648 đến 2147483647 cho 0. Cả hai phép kiểm tra chéo đều unsatisfiable.

Dạng chạm tới một block dùng CFGFast trên `grade` ở `-O0`, vốn liệt kê tám block mà bài 33 đã tìm thấy, rồi `explore(find=0x400076)` cho block gán 4. Nó tìm thấy một trạng thái với ba trạng thái còn active trong 0.47 giây, với giá trị nhỏ nhất 90 và lớn nhất 109 trên tham số và các mẫu 91, 93, 94, 97, và 101.

Với `percent_change`, hai trạng thái deadended với các ràng buộc `before[31:0] != 0` và `before[31:0] == 0`. Hỏi trạng thái khác 0 cho `eax == 50` cho ra `before = 21055744, after = 332315210` ở `-O0`, `40566804, 834296877` ở `-O1`, và `-24484867, 993934694` ở `-O2`. Phép tìm kiếm có biên trong khoảng -16 đến 16 trả lời `before = -10, after = -15`. z3, được hỏi cùng câu hỏi trên listing của bài 34, trả lời `before = -25092599, after = 305712160`. Bộ kiểm thử đánh giá cả năm cặp với bộ đánh giá IR và mỗi cặp cho 50. Một mô hình chứng minh rằng một đầu vào tồn tại. Nó không phải là đầu vào đó, và ba công cụ đúng đã cho ba đầu vào khác nhau.

`capture_z3.py` mô hình hóa listing `-O1` của `grade` bằng bit-vector 32-bit với phép nhân, hai phép dịch, và bảng, và hỏi thêm bốn câu hỏi. Listing khác với `switch` trong mã nguồn đối với một số điểm 32-bit: unsat trong 0.068 giây, nên hàm đã biên dịch bằng mã nguồn trên tất cả 2^32 đầu vào. Listing khác với bản rebuild theo ngưỡng của bài 36: sat tại điểm 706346536, nơi `score / 10` là 70634653 và switch rơi xuống mặc định trong khi các ngưỡng trả về 4. Cũng chênh lệch đó khi giới hạn trong 0 đến 109: unsat, đó là lý do lưới của bài 36 không thể thấy nó. Với `percent_change`, `before == 3` với kết quả -133 là sat với `after = 1073741823`, ô tràn của bài 36, và phép tìm kiếm có biên tìm thấy một nhân chứng thứ hai bên trong miền của nó, `after = -1`, nơi `(-1 - 3) * 100 / 3` cắt thành -133 mà không hề tràn.

## Xây dựng nó

Chạy demo:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution
python3 code/main.py
```

Đầu ra là một báo cáo JSON. `diffs` giữ các match trên tệp object và trên ảnh đã nạp cho `-O0` so với `-O1` và `-O1` so với `-O2`, cộng thêm cặp `-O0` theo thứ tự BinDiff. `toolComparison` đặt giai đoạn của bài này bên cạnh phán quyết và tỉ lệ của radiff2 cùng các correlator của Ghidra cho mọi hàm. `patch` là trường hợp `grade_case10_wrong.o`. `radare2Ratios` tái tạo các con số của radiff2, `gradeRelocationCase` cho thấy bố cục và hai displacement, và `symbolic` giữ các đường đi, các lớp, và số đếm bùng nổ.

Đọc `code/main.py` theo thứ tự này:

1. `ElfObject` đọc section, symbol, và các bản ghi `.rela.*`. `parse_listing()` đọc văn bản `llvm-objdump`.
2. `jump_table_targets()` và `build_cfg()` cho ra các block có thể chạm tới và các cạnh có kiểu. `FunctionRecord.signatures()` xây năm chữ ký.
3. `load_image()` xếp các section được cấp phát và áp dụng `S + A - P` và `S + A`.
4. `match_functions()` là bộ khớp theo giai đoạn. `levenshtein()` và `radare2_ratio()` cho ra độ tương đồng.
5. `parse_radiff2()` và `parse_ghidra_vt()` đọc các đầu ra công cụ đã lưu để so sánh.
6. `evaluate()`, `substitute()`, và `BoundedSearch` là ngữ nghĩa biểu thức và bộ giải.
7. `execute()` liệt kê các đường đi. `solve_returns()` hỏi từng lá để lấy tập đầu vào.
8. `grade_ir_o0()`, `grade_ir_o1()`, `percent_change_ir_o1()`, và `total_ir_o1()` là các bản nâng bằng tay kèm địa chỉ lệnh của chúng.

Có thêm ba lệnh. `python3 code/main.py diff A.o B.o` diff hai object có listing nằm cạnh chúng, và `--image` diff các ảnh đã nạp của chúng. `python3 code/main.py paths grade O0` in các đường đi và các lớp của một hàm, `paths total 8` in vòng lặp với một biên. `python3 code/main.py figure-data` in dữ liệu mà hình tương tác nhúng vào.

## Dùng nó

Hãy dùng bộ diff và bộ thực thi theo thứ tự này trên hai bản build của chương trình của bạn.

1. Thu một listing cho mỗi object và để `function_record()` kiểm chứng nó với byte. Sửa listing trước mọi việc khác.
2. Diff các tệp object trước. Đọc giai đoạn của mọi match và coi các match theo hình dạng đồ thị luồng là gợi ý cho tới khi một chữ ký thứ hai đồng ý.
3. Diff các ảnh đã nạp. Một hàm rơi từ byte chính xác xuống byte được che đã di chuyển so với dữ liệu của nó, và phép tính displacement nêu tên section đã di chuyển.
4. Với mọi match, so sánh các bảng được tham chiếu. Cùng mã với hằng số khác là một hàm đã bị sửa.
5. Chạy giai đoạn tên và so sánh. Khi bản build có symbol, chạy thứ tự BinDiff và chỉ dùng kết quả cấu trúc để chấm các giai đoạn.
6. Khi một công cụ báo một tỉ lệ, hãy tìm hiểu byte nào đã đi vào nó trước khi so với tỉ lệ của bạn.
7. Với hàm mà bạn muốn biết đầu vào, viết IR với một địa chỉ cho mỗi câu lệnh, chạy `execute()` với biên cho mọi bộ đếm vòng lặp tượng trưng, và giải từng lá. Báo cáo biên cùng với kết quả.
8. Chạy cùng truy vấn qua angr hoặc z3 khi có và so sánh các biên của lớp. Một mẫu chỉ là một mô hình.

## Phòng thí nghiệm tương tác

### Lab A: năm chữ ký bằng tay

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution/code
python3 -q
```

Chạy:

```python
from main import *
grade = {r.name: r for r in fixture_records("ledger-x86_64-O1.o")}["grade"]
grade.raw.hex(" ")
grade.masked_bytes() == grade.raw
grade.mnemonics
grade.cfg_shape()
grade.signatures()
```

Viết ra bốn byte tại offset 0x26 của hàm trước khi bạn in `grade.raw`. Sau đó chạy cùng các dòng đó trên `grade` từ `ledger-x86_64-O0.o` và đếm các cạnh `table` trong `grade.edges`.

### Lab B: xem relocation phá vỡ hash byte

```python
case = grade_relocation_case()
case["layout"]
case["displacements"], case["rodataShift"]
case["objectBytesEqual"], case["imageBytesEqual"], case["maskedImageBytesEqual"]
```

Tính `0x100110 + 0x14 - 0x10003a` ra giấy trước khi bạn đọc `displacements`. Sau đó đổi base trong `load_image()` thành 0x400000 và xác nhận rằng các displacement không đổi, vì cả hai toán hạng cùng di chuyển.

### Lab C: match sai và thứ tự tránh được nó

```python
report = diff_fixtures("ledger-x86_64-O1.o", "ledger-x86_64-O2.o")
[(m.left.name, m.right.name, m.stage) for m in report.matches]
report = diff_fixtures("ledger-x86_64-O0.o", "ledger-x86_64-O1.o")
[(m.left.name, m.right.name, m.stage, m.names_agree) for m in report.matches]
report = diff_fixtures("ledger-x86_64-O0.o", "ledger-x86_64-O1.o", stages=BINDIFF_ORDER)
[(m.left.name, m.right.name, m.stage) for m in report.matches]
```

In `records(...)["percent_change"].cfg_shape()` cho `-O0` và `grade_label` cho `-O1` rồi đọc hai trình tự bậc. Sau đó viết một giai đoạn thứ sáu băm các mnemonic đã sắp xếp, để thứ tự không còn quan trọng, và xem liệu nó có phân biệt được chúng không.

### Lab D: các đường đi và biên

```python
report = grade_paths("O0")
[(p["trace"], p["condition"], p["returns"]) for p in report["paths"]]
report["returns"]["4"]
total_paths(2), total_paths(4), total_paths(8)
total_paths(64, step_limit=24)["truncated"]
```

Đổi `SCORE_DOMAIN` thành `range(0, 110)` và chạy lại `grade_paths("O0")`. Lớp cho 0 co lại còn 60 đầu vào và hai phép kiểm tra chéo vẫn đúng. Sau đó đặt miền thành `range(90, 100)` và đọc xem những lá nào không có mô hình nào cả.

## Lab thực hành

Chạy BinDiff trên các fixture và so sánh nó với ba kết quả bạn đã có.

Yêu cầu:

- Cài tiện ích BinExport trong Ghidra 12.1.4 và xuất ba chương trình ledger. Ghi lại tag phát hành của BinExport và phiên bản Ghidra.
- Cài dòng lệnh BinDiff 8 và tạo các kết quả `-O0` so với `-O1` và `-O1` so với `-O2` với tuỳ chọn chỉ tương đồng.
- Ghi lại độ tương đồng và độ tin cậy theo từng hàm vào `code/fixtures/` bằng các lệnh chính xác trong `build_fixtures.sh`.
- Mở rộng `tool_comparison()` với một cột `bindiff` và thêm một bài kiểm thử so sánh tập match của BinDiff trên `-O1` so với `-O2` với tập byte được che của bài này.
- Viết một đoạn nêu thuật toán mà BinDiff đã dùng cho `grade` và liệu nó có so sánh các ảnh đã nạp hay không.

Thành công nghĩa là demo in ra bốn cột công cụ cho mỗi hàm và bài kiểm thử mới nêu một đẳng thức hoặc một chênh lệch có giải thích.

## Sản phẩm của bài học

Bài này bao gồm `outputs/skill-binary-diffing-and-symbolic-execution.md`. Hãy dùng nó để biến hai bản build và một hàm thành một diff theo giai đoạn với chất lượng được nêu cho mỗi match, một lời giải thích cho mọi hàm chưa khớp hoặc đã thay đổi, và một báo cáo đường đi với tập đầu vào đã giải cho mỗi lá cùng biên đã tạo ra nó.

## Kiểm chứng nó

Chạy demo và bộ kiểm thử:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Kiểm chứng phải chứng minh:

- bảng symbol cho bốn hàm với kích thước 46, 118, 66, 39 ở `-O0`, 16, 46, 31, 63 ở `-O1`, và 16, 46, 140, 63 ở `-O2`
- các bản ghi `.rela.text` của object `-O1` mô tả đúng như `llvm-objdump -r` in ra
- mọi lệnh trong listing nằm trong phạm vi symbol của nó và byte của nó bằng byte trong object, và một byte bị thay đổi sẽ gây lỗi
- `total` ở `-O1` có năm block, năm cạnh, và một self loop, và chuỗi hình dạng của nó có tính xác định
- `grade` ở `-O0` khôi phục năm đích bảng nhảy từ `.rela.rodata` và có tám block và mười một cạnh
- không có bảng, `grade` ở `-O0` chạm tới 82 byte trong bốn block
- `percent_change` ở `-O0` và `grade_label` ở `-O1` có cùng hình dạng bốn block
- hash chính xác và hash được che đồng ý trên mọi hàm của một object có thể relocation
- `-O1` và `-O2` chia sẻ byte cho ba hàm, `-O0` và `-O1` không chia sẻ byte nào
- bảng được tham chiếu của `grade` đọc là `1, 2, 3, 4, 4` và của ứng viên đọc là `1, 2, 3, 4, 3`
- bộ nạp đặt `.text`, `.rodata`, và `.rodata.str1.1` đúng nơi Ghidra đặt chúng trong cả hai chương trình
- `R_X86_64_PC32` được ghi dưới dạng `S + A - P` và cho displacement 122, và các mục `R_X86_64_64` trong `.data` nhận địa chỉ chuỗi
- byte của `grade` đồng ý trong các object và khác nhau trong các ảnh bởi một sự dịch 0x70, và việc che khôi phục match
- `-O1` so với `-O2` khớp ba hàm theo byte chính xác và `total` theo tên; góc nhìn ảnh khớp `grade` theo byte được che với tương đồng 1 - 1/46
- thứ tự của bài tạo ra một match sai theo hình dạng đồ thị luồng trên `-O0` so với `-O1`, và thứ tự BinDiff khớp cả bốn theo tên
- ứng viên bản vá khớp theo byte và trượt theo dữ liệu được tham chiếu
- tỉ lệ Levenshtein tái tạo 0.130435, 0.106061, 0.269841, 0.171429, 0.426829 trên 82 byte, và các tỉ lệ byte đã relocation mà radiff2 in khi relocation được áp dụng
- tập MATCH của radiff2 bằng giai đoạn byte chính xác, và các correlator byte và lệnh của Ghidra bằng các tập chính xác và được che của góc nhìn ảnh
- Ghidra chỉ tìm thấy tên trên `-O0` so với `-O1`, với tương đồng 1.0 và độ tin cậy 10.0 trên mọi match
- IR được nâng bằng tay bao phủ mọi lệnh trong listing đúng một lần, và bộ đánh giá tuân theo ngữ nghĩa C
- `grade` có năm đường đi ở `-O0` với các điều kiện switch và hai ở `-O1` với cùng các lớp
- các lớp có biên 60 đến 69, 70 đến 79, 80 đến 89, 90 đến 109 bằng của angr ở cả ba mức và của z3, với 5 và 2 trạng thái deadended và dải chạm-tới-block 90 đến 109
- hai phép kiểm tra chéo không có mô hình trong biên, trong angr, hay trong z3, và z3 chứng minh listing bằng switch trong mã nguồn
- mọi mô hình `percent_change` từ phép tìm kiếm có biên, angr, và z3 đều đánh giá ra giá trị được yêu cầu
- `total` cho 3, 5, 9 đường đi với các tổng tam giác, giống angr, và giới hạn bước trả về 22 và cắt 2
- dữ liệu hình mang cả hai góc nhìn, các con số relocation, và năm lá cùng tập đầu vào của chúng, và module trên site nhúng cùng dữ liệu

## Các chế độ thất bại trong thực tế

| Thất bại | Công cụ yếu báo gì | Phân tích phải chứng minh điều gì |
|---|---|---|
| Hash byte trên ảnh đã nạp | "grade đã bị sửa" giữa hai bản build có mã giống hệt | Offset của trường, hai displacement, và sự dịch của section; hash được che khớp |
| Hash được che trên object có thể relocation | "việc che không tạo khác biệt" | Các trường vốn đã bằng 0; bản ghi relocation và các hằng số được tham chiếu mang sự thay đổi |
| Chỉ dựa vào hình dạng đồ thị luồng | Một cặp hàm không liên quan được khớp đầy tự tin | Một chữ ký thứ hai đồng ý, hoặc tên mâu thuẫn và match bị bỏ |
| Tên trước cấu trúc trên bản build bị strip | Không gì khớp | Các giai đoạn cấu trúc cùng chất lượng của chúng, và danh sách chưa khớp |
| So sánh một tỉ lệ giữa các công cụ | "radiff2 nói 0.43 còn bài này nói 0.30" | Mỗi phía đã lấy fingerprint từ những byte nào; 82 byte không relocation, 118 byte có |
| Cùng mã, khác hằng số | "khớp chính xác" | Bảng được đọc qua relocation và phép kiểm tra biên |
| Một mô hình được báo như đầu vào | "điểm là 90" | Lớp 90 đến 109 với số lượng của nó, và biên nó được tìm trong |
| Tìm kiếm có biên được báo là unsat | "không đầu vào nào cho -133" | Unsat chỉ bên trong biên; z3 tìm thấy 1073741823 bên ngoài |
| Vòng lặp tượng trưng không có biên | Hết giờ | Biên hoặc giới hạn, các đường đi được trả về, bị cắt, và không bao giờ bắt đầu |
| Công cụ đóng được mô tả như đã chạy | Các con số không có bản ghi chụp | Một tệp chụp kèm lệnh và phiên bản, hoặc một câu nói rằng chỉ từ tài liệu |

## Quy tắc vận hành

Khớp theo một chữ ký mỗi lần, chỉ chấp nhận các giá trị duy nhất ở cả hai phía, và giữ giai đoạn cùng chất lượng của nó đi kèm match. Diff cả các object lẫn các ảnh đã nạp và giải thích mọi hàm đổi giai đoạn giữa hai góc nhìn. Liệt kê đường đi với bộ giải ở mọi nhánh, đặt biên cho mọi vòng lặp tượng trưng, và báo tập đầu vào cùng biên của nó. Một mô hình đơn lẻ không có biên chỉ là một mẫu.

## Đọc thêm

- [BinDiff concepts: chiến lược khớp, thuật toán, và xếp hạng chất lượng](https://github.com/google/bindiff/blob/main/docs/concepts.md)
- [Kho BinDiff và bản phát hành mã nguồn mở v8](https://github.com/google/bindiff/releases/tag/v8)
- [BinExport README: các bộ xuất cho IDA Pro, Binary Ninja, và Ghidra](https://github.com/google/binexport)
- [Flake, "Structural Comparison of Executable Objects" (DIMVA 2004) và Dullien, Rolles, "Graph-based comparison of Executable Objects" (SSTIC 2005), đi kèm trong kho BinDiff](https://github.com/google/bindiff/tree/main/docs/papers)
- [Diaphora README và mã nguồn heuristic](https://github.com/joxeankoret/diaphora)
- [Trang trợ giúp các correlator của Ghidra Version Tracking](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/VersionTracking/src/main/help/help/topics/VersionTrackingPlugin/VT_Correlators.html)
- [Trang trợ giúp Auto Version Tracking của Ghidra](https://www.ghidradocs.com/11.0_PUBLIC/help/VersionTracking/help/topics/VersionTrackingPlugin/VT_AutoVT.html)
- [Bản phát hành Ghidra 12.1.4](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Ghi chú phát hành Binary Ninja 6.0 "Krypton"](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html) và [hướng dẫn người dùng Binary Similarity](https://docs.binary.ninja/guide/similarity.html)
- [Sách radare2: radiff2](https://book.rada.re/tools/radiff2/intro.html) và [mã nguồn radare2 6.2.4](https://github.com/radareorg/radare2/releases/tag/6.2.4)
- [King, "Symbolic execution and program testing" (CACM 1976)](https://dl.acm.org/doi/10.1145/360248.360252)
- [Baldoni et al., "A Survey of Symbolic Execution Techniques" (ACM Computing Surveys 2018)](https://dl.acm.org/doi/10.1145/3182657)
- [Cadar, Sen, "Symbolic execution for software testing: three decades later" (CACM 2013)](https://dl.acm.org/doi/10.1145/2408776.2408795)
- [Cadar, Dunbar, Engler, "KLEE: Unassisted and Automatic Generation of High-Coverage Tests for Complex Systems Programs" (OSDI 2008)](https://www.usenix.org/legacy/events/osdi08/tech/full_papers/cadar/cadar.pdf) và [bản phát hành KLEE 3.2](https://github.com/klee/klee/releases/tag/v3.2)
- [Shoshitaishvili et al., "SoK: (State of) The Art of War: Offensive Techniques in Binary Analysis" (IEEE S&P 2016)](https://oaklandsok.github.io/papers/shoshitaishvili2016.pdf)
- [Tài liệu angr: nạp, simulation manager, và pipeline mô phỏng](https://docs.angr.io/en/latest/core-concepts/toplevel.html) và [angr 10.0.3 trên PyPI](https://pypi.org/project/angr/)
- [Bản phát hành Z3 5.1.0](https://github.com/Z3Prover/z3/releases/tag/z3-5.1.0)
- [Thư viện phân tích binary động Triton](https://github.com/JonathanSalwan/Triton)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Bảng 4.9: Kiểu relocation](https://gitlab.com/x86-psABIs/x86-64-ABI)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/bytecode-and-managed-formats) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/ai-assisted-reverse-engineering)
