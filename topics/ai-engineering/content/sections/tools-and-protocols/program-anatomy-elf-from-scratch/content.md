---
schema: 1
id: program-anatomy-elf-from-scratch
legacyId: phase-13-tools-and-protocols/32-program-anatomy-elf-from-scratch
title: "Giải phẫu chương trình: Trình đọc ELF từ con số không"
order: 32
numLabel: "32"
durationMin: 120
type: Xây dựng
language: Python (thư viện chuẩn), C (chỉ dùng cho tệp mẫu)
prereq: Phase 0 · 01 (Môi trường phát triển) đã cài clang, Python 3.10 trở lên,
  số học thập lục phân
summary: Một chương trình đã biên dịch là một tập hợp các bảng trỏ vào nhau. Một
  trình đọc do chính bạn viết cho ra kết quả mà bạn có thể kiểm tra từng byte
  một.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md
---

## Mục tiêu học tập

- Nêu quy tắc cấp phép cho mọi mục tiêu trong lộ trình này và bốn giới hạn của 17 U.S.C. 1201(f).
- Đọc ELF header, bảng section header và cả hai bảng chuỗi bằng `struct.unpack`.
- Giải mã các mục `.symtab` và các bản ghi `.rela` bằng tên từ gABI và x86-64 psABI.
- Trả về chính xác từng byte của một hàm có tên và ánh xạ mọi offset trong tệp tới cấu trúc sở hữu nó.
- Đọc program header và ánh xạ một địa chỉ ảo tới offset trong tệp thông qua `PT_LOAD`.
- Đọc các load command của một đối tượng Mach-O và gọi tên ý tưởng ELF mà mỗi lệnh tương ứng.

## Trước khi bắt đầu: Cấp phép và luật pháp

Mọi mục tiêu trong bài 32 đến 36 là một chương trình do bạn viết và biên dịch. Mã nguồn là `code/fixtures/ledger.c`, gồm bốn hàm C ngắn. Bạn sở hữu mã nguồn, lệnh biên dịch và các tệp đối tượng mà nó tạo ra. Không có giấy phép nào phải đọc, không có biện pháp bảo vệ nào phải vượt qua, và không có mã của bên thứ ba nào bạn phải mở ra. Lộ trình này không bao giờ đề cập tới bảo vệ phần mềm, kiểm tra giấy phép hay các chương trình không do bạn sở hữu.

Quy tắc này tồn tại vì luật xem việc dịch ngược mã máy (disassembly) là sao chép. Trong vụ *Sega Enterprises Ltd. v. Accolade, Inc.*, 977 F.2d 1510 (9th Cir. 1992), tòa án phán quyết rằng các bản sao trung gian được tạo trong quá trình dịch ngược là bản sao theo Đạo luật Bản quyền. Sau đó tòa án phán quyết rằng "khi việc dịch ngược là cách duy nhất để tiếp cận các ý tưởng và thành phần chức năng thể hiện trong một chương trình máy tính có bản quyền, và khi có lý do chính đáng để tìm kiếm cách tiếp cận đó, thì việc dịch ngược là sử dụng hợp lý (fair use) tác phẩm có bản quyền, như một vấn đề pháp lý."

Vụ thứ hai là *Sony Computer Entertainment, Inc. v. Connectix Corp.*, 203 F.3d 596 (9th Cir. 2000). Connectix sao chép BIOS của PlayStation trong lúc xây dựng một trình giả lập, và tòa án phán quyết các bản sao đó là sử dụng hợp lý. Cả hai vụ án bảo vệ việc nghiên cứu. Không vụ nào bảo vệ việc sao chép mã trong sản phẩm cuối cùng.

Hai đạo luật đặt ra các giới hạn. 17 U.S.C. 1201(f) cho phép người "đã hợp pháp có được quyền sử dụng một bản sao chương trình máy tính" vượt qua một biện pháp kiểm soát truy cập "chỉ nhằm mục đích xác định và phân tích những thành phần của chương trình cần thiết để đạt được khả năng tương tác của một chương trình máy tính được tạo độc lập với các chương trình khác". Bốn giới hạn chồng lên nhau: một bản sao hợp pháp, mục đích tương tác, các thành phần chưa "sẵn có", và việc phân tích không xâm phạm theo cách khác. Mục 1201(f) chỉ là ngoại lệ cho quy tắc chống vượt qua biện pháp bảo vệ. Câu hỏi sao chép vẫn thuộc về sử dụng hợp lý.

Ở Liên minh châu Âu, Chỉ thị 2009/24/EC Điều 5(3) đề cập việc nghiên cứu. Người có quyền sử dụng một bản sao có thể "quan sát, nghiên cứu hoặc kiểm thử hoạt động của chương trình để xác định các ý tưởng và nguyên lý làm cơ sở cho bất kỳ thành phần nào của chương trình". Quyền này áp dụng trong lúc nạp, hiển thị, chạy, truyền hoặc lưu trữ chương trình.

Điều 6 cho phép dịch ngược mã (decompilation) không cần sự cho phép của chủ quyền khi việc đó là "không thể thiếu để có được thông tin cần thiết nhằm đạt được khả năng tương tác của một chương trình máy tính được tạo độc lập". Các điều kiện khớp với 1201(f). Một người được cấp phép thực hiện hành vi, thông tin chưa từng sẵn có, và hành vi chỉ giới hạn trong những phần cần thiết. Điều 6(2) cấm dùng kết quả cho bất kỳ mục tiêu nào khác hoặc cho một chương trình có cách thể hiện tương tự về cơ bản. Điều 8 làm cho các điều khoản hợp đồng trái với Điều 6 hoặc Điều 5(3) trở nên vô hiệu.

| Nguồn | Cho phép điều gì | Điều kiện |
|---|---|---|
| 17 U.S.C. 1201(f) | Vượt qua biện pháp kiểm soát truy cập để phân tích một chương trình | Bản sao hợp pháp, mục đích tương tác, thông tin chưa sẵn có, không xâm phạm |
| Chỉ thị 2009/24/EC Điều 5(3) | Quan sát, nghiên cứu và kiểm thử một chương trình đang chạy | Có quyền sử dụng bản sao, hành vi trong phạm vi nạp và chạy bình thường |
| Chỉ thị 2009/24/EC Điều 6 | Dịch ngược mã | Người được cấp phép, mục đích tương tác, thông tin chưa sẵn có, chỉ giới hạn trong các phần cần thiết |
| *Sega v. Accolade* | Dịch ngược mã như sử dụng hợp lý | Cách duy nhất để tiếp cận các ý tưởng và thành phần chức năng, có lý do chính đáng |
| *Sony v. Connectix* | Các bản sao trung gian trong quá trình kỹ nghệ ngược | Một sản phẩm cuối cùng không xâm phạm |

Những ghi chú này lấy từ các đạo luật và bản án, và chúng không phải là tư vấn pháp lý. Khi một mục tiêu trong tương lai không phải của bạn, hãy xin phép bằng văn bản trước khi mở tệp và lưu giấy phép cùng bằng chứng. Mục 2.1 của sổ tay Reverse Engineering 101 đưa ra các trích dẫn đầy đủ và các vụ án CJEU.

## Vấn đề

Bạn biên dịch `ledger.c` và chạy `llvm-objdump -t` trên tệp đối tượng. Kết quả liệt kê `percent_change` tại giá trị `0000000000000000` với kích thước `0000000000000010`. 16 byte nào trong tệp 1.768 byte chính là hàm đó? Danh sách còn cho thấy `R_X86_64_PC32 .rodata+0x10` tại offset `0x36`, và bốn byte tại vị trí đó trong tệp đều là số không. Chúng sẽ trở thành gì, và tại sao số hạng cộng (addend) là `0x10` khi bảng bắt đầu tại `0x14`?

rea trả lời các câu hỏi về bố cục bằng `inspect_binary_layout`, và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đó chỉ tồn tại trên Linux x64 với pwntools 4.15.0 đặt sau `REA_PWNTOOLS_PYTHON`. Trên máy Mac này nó không có. `address_to_file_offset` cần một phiên Ghidra và một bản sao đầy đủ các byte gốc của tệp với SHA-256 khớp. `inspect_artifact` liệt kê những gì một vùng chứa nắm giữ theo đường dẫn và hash nội dung. Nó không bao giờ mở các bảng bên trong một tệp đối tượng. Vì vậy bạn tự viết trình đọc trong khoảng 950 dòng Python dùng `struct.unpack` và không phụ thuộc gì. Các bài kiểm thử so sánh từng bảng với văn bản `llvm-objdump` được chụp một lần vào các tệp mẫu.

![Sơ đồ minh họa](assets/elf-byte-map.png)

## Tệp là những bảng trỏ tới bảng

System V gABI, chương 4, Hình 4-1, vẽ hai góc nhìn của một tệp. Góc nhìn liên kết (linking view) có ELF header, bảng program header tùy chọn, các section và bảng section header bắt buộc. Góc nhìn thực thi (execution view) có ELF header, bảng program header bắt buộc, các segment và bảng section header tùy chọn. gABI thêm một câu chi phối toàn bộ trình đọc: "Chỉ ELF header có vị trí cố định trong tệp". Mọi cấu trúc khác đều được tìm thấy qua một offset được lưu trong một cấu trúc khác.

gABI cũng cố định các kiểu vô hướng và nói rằng "ELF không dùng bit-field". `Elf64_Addr` và `Elf64_Off` là 8 byte, `Elf64_Half` là 2, `Elf64_Word` là 4, và `Elf64_Xword` là 8. x86-64 psABI, mục 4.1.1, yêu cầu `ELFCLASS64`, `ELFDATA2LSB`, `e_machine` là `EM_X86_64` (62), và `e_flags` là 0. Little-endian với độ rộng cố định nghĩa là `struct.unpack` với tiền tố `<` đọc mọi bản ghi trong một lần gọi.

64 byte đầu tiên của `ledger-x86_64-O1.o`:

```text
00000000: 7f45 4c46 0201 0100 0000 0000 0000 0000  .ELF............
00000010: 0100 3e00 0100 0000 0000 0000 0000 0000  ..>.............
00000020: 0000 0000 0000 0000 2804 0000 0000 0000  ........(.......
00000030: 0000 0000 4000 0000 0000 4000 0b00 0100  ....@.....@.....
```

Hãy đọc chúng đối chiếu với trang "ELF Header" của gABI. `e_ident` là 16 byte `7f 45 4c 46` (magic), class 2 (64-bit), data 1 (little-endian), version 1, OS ABI 0 (System V), và phần đệm.

Tiếp theo `e_type` `0x0001` là `ET_REL`, một đối tượng dịch chuyển được (relocatable object). `e_machine` `0x003e` là 62, `EM_X86_64`. `e_entry` bằng không vì một đối tượng không có điểm vào. `e_phoff` bằng không vì một đối tượng không có program header. `e_shoff` là `0x428`, offset trong tệp của bảng section header. Hàng cuối chứa `e_ehsize` `0x40`, `e_phentsize` 0, `e_phnum` 0, `e_shentsize` `0x40`, `e_shnum` `0x0b` (11 header), và `e_shstrndx` `0x0001`.

Trình đọc biến hàng đó thành một lần gọi:

```python
fields = struct.unpack_from("<HHIQQQIHHHHHH", data, 16)
```

Chuỗi định dạng chính là hình vẽ gABI đọc từ trái sang phải: hai halfword, một word, ba giá trị 8 byte, một word, và sáu halfword. Trình đọc từ chối một tệp có magic, class hoặc thứ tự byte khác, và nó từ chối các giá trị `e_shentsize` hoặc `e_phentsize` không phải 64 và 56. Độ rộng sai sẽ làm mọi offset về sau sai, nên phép kiểm tra nằm ở trên cùng.

## Section header và hai bảng chuỗi

Mỗi section header là một `Elf64_Shdr` 64 byte (gABI Hình 4-8): `sh_name`, `sh_type`, `sh_flags`, `sh_addr`, `sh_offset`, `sh_size`, `sh_link`, `sh_info`, `sh_addralign`, và `sh_entsize`. Chuỗi định dạng là `<IIQQQQIIQQ`. `sh_name` là một offset vào section có chỉ số `e_shstrndx`, và tên kết thúc tại byte không đầu tiên. Trong đối tượng này `e_shstrndx` là 1, và clang đặt tên section đó là `.strtab`, nên một bảng phục vụ cả tên section lẫn tên symbol.

Trình đọc in ra 11 header của đối tượng -O1:

```text
Idx Name             Type         Flags   Offset     Size       Addr Link Info Align
  0                  NULL                    0x0      0x0        0x0    0    0     0
  1 .strtab          STRTAB                0x368     0xbe        0x0    0    0     1
  2 .text            PROGBITS     AX        0x40     0x9f        0x0    0    0    16
  3 .rela.text       RELA         I        0x2a8     0x48        0x0   10    2     8
  4 .rodata          PROGBITS     A         0xe0     0x50        0x0    0    0     8
  5 .rela.rodata     RELA         I        0x2f0     0x78        0x0   10    4     8
  6 .rodata.str1.1   PROGBITS     AMS      0x130      0xa        0x0    0    0     1
  7 .comment         PROGBITS     MS       0x13a     0x2f        0x0    0    0     1
  8 .note.GNU-stack  PROGBITS              0x169      0x0        0x0    0    0     1
  9 .llvm_addrsig    LLVM_ADDRSIG E        0x368      0x0        0x0   10    0     1
 10 .symtab          SYMTAB                0x170    0x138        0x0    1    9     8
```

Chỉ số 0 là header null dành riêng. `.text` chứa 159 byte mã tại offset trong tệp `0x40`, ngay sau header, với các cờ `A` (được cấp phát trong bộ nhớ) và `X` (thực thi được). `.rodata` chứa 80 byte dữ liệu chỉ đọc. `.rodata.str1.1` chứa năm chuỗi nhãn `F\0D\0C\0B\0A\0`, 10 byte, với các cờ `M` (có thể gộp) và `S` (chuỗi).

`.comment` chứa dấu ấn trình biên dịch 47 byte `\0Apple clang version 17.0.0 (clang-1700.6.3.2)\0`. `.llvm_addrsig` có kiểu `0x6fff4c03`, nằm trong dải riêng của hệ điều hành từ `SHT_LOOS` đến `SHT_HIOS` mà gABI dành riêng, và `ELF.h` của LLVM đặt tên cho nó. Cờ `E` của nó là `SHF_EXCLUDE`, nên trình liên kết bỏ nó đi.

Các cột `sh_link` và `sh_info` là những con trỏ giữa các bảng. `.rela.text` có `sh_info` 2 và `sh_link` 10: nó vá section 2 và lấy symbol từ section 10. `.symtab` có `sh_link` 1, bảng chuỗi cho tên symbol, và `sh_info` 9, chỉ số của symbol không phải local đầu tiên. `sh_addr` bằng không ở mọi hàng vì một đối tượng chưa có địa chỉ. Trình liên kết gán chúng.

Hai quy tắc của gABI cho phép trình đọc vẽ một bản đồ hoàn chỉnh của tệp. Các section "liền nhau và không chồng lấn", và một tệp "có thể chứa không gian không hoạt động". Trình đọc sắp xếp mọi cấu trúc theo offset và lấp các lỗ hổng:

```text
     0x0 +64    header   ELF header
    0x40 +159   section  .text
    0xdf +1     gap      inactive space
    0xe0 +80    section  .rodata
   0x130 +10    section  .rodata.str1.1
   0x13a +47    section  .comment
   0x169 +7     gap      inactive space
   0x170 +312   section  .symtab
   0x2a8 +72    section  .rela.text
   0x2f0 +120   section  .rela.rodata
   0x368 +190   section  .strtab
   0x426 +2     gap      inactive space
   0x428 +704   table    section header table
```

Ba lỗ hổng cộng lại là 10 byte, và mỗi lỗ hổng là căn chỉnh. `.rodata` có `sh_addralign` 8, nên nó bắt đầu tại `0xe0` chứ không phải `0xdf`. `.symtab` có căn chỉnh 8, nên bảy byte nằm không dùng sau `.comment`. Bản thân bảng section header được căn chỉnh theo 8.

Các section kiểu `SHT_NOBITS` không chiếm byte nào trong tệp, nên bản đồ bỏ qua chúng. Trong đối tượng này không có gì thuộc kiểu đó. Một `.bss` trong chương trình đã liên kết thì có, và một trình đọc tin tưởng `sh_size` ở đó sẽ đọc vượt quá cuối tệp.

## Symbol: liên kết, kiểu, section, giá trị, kích thước

Một `Elf64_Sym` là 24 byte (gABI Hình 4-18): `st_name`, `st_info`, `st_other`, `st_shndx`, `st_value`, `st_size`, định dạng `<IBBHQQ`. `st_info` đóng gói hai trường: liên kết (binding) ở bốn bit cao và kiểu ở bốn bit thấp. gABI đặt tên các liên kết là `STB_LOCAL` 0, `STB_GLOBAL` 1, `STB_WEAK` 2, và các kiểu là `STT_NOTYPE` 0, `STT_OBJECT` 1, `STT_FUNC` 2, `STT_SECTION` 3, `STT_FILE` 4. Hai bit thấp của `st_other` chứa mức hiển thị (visibility), ở đây luôn là `STV_DEFAULT` 0.

```text
Idx            Value   Size Bind   Type    Section          Name
  0              0x0      0 LOCAL  NOTYPE  *UND*
  1              0x0      0 LOCAL  FILE    *ABS*            ledger.c
  2              0x0     20 LOCAL  OBJECT  .rodata          labels.rel
  3              0x0      0 LOCAL  SECTION .rodata          .rodata
  4              0x2      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.1
  5              0x4      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.2
  6              0x6      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.3
  7              0x8      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.4
  8              0x0      0 LOCAL  SECTION .rodata.str1.1   .rodata.str1.1
  9              0x0     16 GLOBAL FUNC    .text            percent_change
 10             0x10     46 GLOBAL FUNC    .text            grade
 11             0x40     31 GLOBAL FUNC    .text            total
 12             0x60     63 GLOBAL FUNC    .text            grade_label
```

Chỉ số 0 là symbol không xác định dành riêng. `st_shndx` chỉ ra section định nghĩa symbol, với ba giá trị dành riêng: `SHN_UNDEF` 0, `SHN_ABS` `0xfff1` cho tên tệp, và `SHN_COMMON` `0xfff2`. Các symbol section có tên rỗng, nên `llvm-objdump` in ra tên của chính section đó, và trình đọc cũng làm như vậy. Quy tắc của gABI rằng "mọi symbol có liên kết STB_LOCAL đứng trước các symbol weak và global" thể hiện ở chín hàng đầu tiên, và `.symtab` ghi 9 vào `sh_info` chính vì lý do đó.

Trong một đối tượng dịch chuyển được, `st_value` là một offset bên trong section của symbol, vì `sh_addr` bằng không. Offset trong tệp của một hàm do đó là `sh_offset + st_value - sh_addr`, và độ dài của nó là `st_size`:

```python
section = elf.sections[symbol.st_shndx]
file_offset = section.sh_offset + (symbol.st_value - section.sh_addr)
code = elf.data[file_offset : file_offset + symbol.st_size]
```

Đối với `percent_change` đó là `0x40 + 0`, và 16 byte là `85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3`. Kích thước quan trọng ngang với điểm bắt đầu. `grade` kết thúc tại offset `0x3e` trong `.text`. Hai byte `66 90` theo sau là một `nop` mà trình biên dịch thêm vào để `total` bắt đầu tại `0x40`, một biên 16 byte. Hai byte đó không thuộc symbol nào. Bài 33 dùng `st_size` làm điều kiện dừng cho một trình dịch ngược mã, và bài 36 che chúng đi trước khi so sánh một bản dựng lại.

## Dịch chuyển (relocation): các byte số không nghĩa là gì

Một `Elf64_Rela` là 24 byte (gABI Hình 4-23): `r_offset`, `r_info`, và một `r_addend` có dấu, định dạng `<QQq`. gABI tách `r_info` bằng hai macro: `ELF64_R_SYM(i)` là `i >> 32` và `ELF64_R_TYPE(i)` là `i & 0xffffffff`. Trong một tệp dịch chuyển được, `r_offset` là một offset bên trong section được chỉ định bởi `sh_info` của bảng. Tên kiểu và công thức đến từ x86-64 psABI, Bảng 4.9. Ở đó `S` là giá trị symbol, `A` là addend, `P` là vị trí đang được vá, và `L` là mục PLT. `R_X86_64_64` là `S + A`, `R_X86_64_PC32` là `S + A - P`, và `R_X86_64_PLT32` là `L + A - P`.

Đối tượng -O1 có tám bản ghi:

```text
  .rela.text       0x36 R_X86_64_PC32          .rodata+0x10
  .rela.text       0x84 R_X86_64_PC32          .rodata+0x24
  .rela.text       0x93 R_X86_64_PC32          .rodata-0x4
  .rela.rodata      0x0 R_X86_64_PC32          .rodata.str1.1
  .rela.rodata      0x4 R_X86_64_PC32          .L.str.1+0x4
  .rela.rodata      0x8 R_X86_64_PC32          .L.str.2+0x8
  .rela.rodata      0xc R_X86_64_PC32          .L.str.3+0xc
  .rela.rodata     0x10 R_X86_64_PC32          .L.str.4+0x10
```

Hãy mổ xẻ bản ghi đầu tiên. Offset `0x36` nằm trong `grade`, chiếm từ `0x10` đến `0x3e`. Lệnh tại `0x33` là `48 8d 0d 00 00 00 00`, một `lea` của một địa chỉ tương đối RIP, và độ dời bốn byte của nó nằm tại `0x36`. Bộ xử lý cộng độ dời vào địa chỉ của lệnh kế tiếp, `0x3a`.

Trình biên dịch muốn kết quả là `.rodata + 0x14`, nơi một bảng năm mục giá trị 32-bit `1, 2, 3, 4, 4` bắt đầu. Vậy giá trị được lưu phải là `(.rodata + 0x14) - 0x3a`. Công thức `S + A - P` với `P = 0x36` cho `.rodata + A - 0x36`. Cho hai bên bằng nhau cho ra `A = 0x14 - 4 = 0x10`. Addend mang offset đích trừ đi bốn byte nằm giữa độ dời và cuối lệnh.

Bảng đó là cách clang biên dịch câu lệnh `switch` trong `grade` ở mức -O1. Đoạn mã tính `score / 10` bằng một phép nhân với `0x66666667` và hai phép dịch bit, trừ 6, so sánh với 4, rồi lập chỉ mục vào bảng. Đối tượng ELF -O1 không giữ symbol nào cho bảng đó. Tham chiếu là symbol section `.rodata` cộng một addend, và chỉ bản dựng arm64 của cùng mã nguồn mới đặt tên nó là `l_switch.table.grade`. Bản ghi thứ hai, tại `0x84` trong `grade_label`, trỏ tới một bảng thứ hai gồm các giá trị 8 byte tại `.rodata + 0x28`. Bản ghi thứ ba, tại `0x93`, trỏ tới `.rodata + 0x0`, điểm bắt đầu của `labels.rel`.

Năm bản ghi `.rela.rodata` lấp đầy `labels.rel`. Mỗi mục nằm tại offset `4i` và nhận addend `4i`, nên `S + A - P` rút gọn thành địa chỉ của chuỗi trừ đi đáy của bảng. `grade_label` đọc một mục bằng `movslq`, cộng lại đáy bảng, và có được con trỏ. Bản ghi đầu tiên gọi tên symbol section `.rodata.str1.1` với addend 0 vì chuỗi `F` là byte đầu tiên của section đó. Những bản ghi khác gọi tên `.L.str.1` đến `.L.str.4`, các nhãn local của trình biên dịch cho `D`, `C`, `B`, và `A`.

Cùng mã nguồn biên dịch thành ba bảng khác nhau ở ba mức tối ưu hóa. Trình đọc cho thấy sự khác biệt mà không cần trình dịch ngược mã:

| Bản dựng | `labels` nằm ở đâu | `grade` chọn thế nào | `grade_label` tới được `grade` bằng cách nào |
|---|---|---|---|
| -O0 | `.data`, năm con trỏ 8 byte, năm bản ghi `R_X86_64_64` | Một bảng nhảy trong `.rodata`: năm bản ghi `R_X86_64_PC32` trỏ vào `.text` | Một lời gọi với `R_X86_64_PLT32 grade-0x4` |
| -O1 | `.rodata` dưới dạng `labels.rel`, năm mục tương đối 32-bit | Một bảng giá trị tại `.rodata+0x14`, một `R_X86_64_PC32` | Được nhúng (inline), không có lời gọi |
| -O2 | Giống -O1 | Giống -O1 | Được nhúng, `total` tăng lên 140 byte |

Ở -O0, `switch` là một bảng nhảy thực sự với năm mục trỏ ngược vào `.text` tại `+0x91`, `+0x8c`, `+0x87`, `+0x82`, và `+0x86`. Lời gọi tới `grade` mang cùng addend `-0x4` vì cùng lý do như với `lea`. Ở -O1, trình tối ưu thấy mọi nhánh đều trả về một hằng số và thay các bước nhảy bằng một bảng kết quả. Bài 33 giải mã cả hai hình dạng.

## Program header: góc nhìn của trình nạp

Một đối tượng dịch chuyển được không có program header, nên `e_phnum` là 0. Một tệp thực thi hoặc một đối tượng dùng chung thì có chúng, và trình nạp không đọc gì khác. Một `Elf64_Phdr` là 56 byte (gABI Hình 5-1): `p_type`, `p_flags`, `p_offset`, `p_vaddr`, `p_paddr`, `p_filesz`, `p_memsz`, `p_align`, định dạng `<IIQQQQQQ`. gABI cố định ba quy tắc cho các mục `PT_LOAD`. Chúng xuất hiện theo thứ tự `p_vaddr` tăng dần, và `p_memsz` lớn hơn `p_filesz` nghĩa là điền số không. `p_vaddr` đồng dư với `p_offset` theo modulo `p_align`.

Mọi mục tiêu trong lộ trình này là một chương trình bạn đã dựng, và không có trình liên kết nào trên máy Mac này có thể tạo ra một tệp thực thi Linux từ `ledger.o`. Vì vậy tệp mẫu `tiny-x86_64` đến từ `code/fixtures/build_tiny_elf.py`, tập lệnh ghi 736 byte bằng `struct.pack`. Tệp chứa một ELF header, hai program header, một `_start` 36 byte, một `.rodata` 3 byte, một bảng symbol, và sáu section header. `_start` ghi `ok\n` ra bộ mô tả tệp 1 và thoát với mã trạng thái 42. Trên Linux x86-64 nó chạy được. Ở đây nó là một tệp mẫu cho đường đi program header.

```text
Program headers:
  PT_LOAD          r-x offset=0x0 vaddr=0x400000 filesz=0x2e0 memsz=0x2e0 align=0x1000
  PT_GNU_STACK     rw- offset=0x0 vaddr=0x0 filesz=0x0 memsz=0x0 align=0x10

entry 0x4000b0 is file offset 0xb0 through PT_LOAD
```

`PT_LOAD` duy nhất ánh xạ toàn bộ tệp 736 byte tại `0x400000`. Trình đọc ánh xạ một địa chỉ tới offset trong tệp bằng cách tìm `PT_LOAD` chứa nó và tính `p_offset + (address - p_vaddr)`. Với điểm vào đó là `0 + (0x4000b0 - 0x400000) = 0xb0`, điểm bắt đầu của `.text`.

Đây là phép tính nằm sau `address_to_file_offset` của rea. Với một mục tiêu Ghidra, công cụ đó trả về `{address, file_offset}`. Provider Hopper cũng trả về `provider_file_offset` và `image_base_file_offset`. Công cụ cần một bản sao gốc đầy đủ của tệp, và SHA-256 của bản sao đó phải khớp với mục tiêu. Tài liệu của `inspect_binary_layout` trong rea thêm một câu cần ghi nhớ: "Địa chỉ đã liên kết không phải là địa chỉ lúc chạy". Một tệp thực thi độc lập vị trí nạp tại một đáy do kernel chọn, và offset trong tệp là tọa độ ổn định duy nhất.

Program header cũng giải thích tại sao một tệp thực thi đã bị tước (stripped) vẫn chạy được. Trình liên kết có thể xóa hẳn bảng section header, và `e_shoff` trở thành 0. Một công cụ duyệt qua các section khi đó không thấy gì. Trình nạp chưa bao giờ nhìn vào chúng.

## Những ý tưởng tương tự trong Mach-O

Apple không công bố một đặc tả văn xuôi cho Mach-O. Các header trong mã nguồn XNU chính là đặc tả: `EXTERNAL_HEADERS/mach-o/loader.h`, `nlist.h`, và `reloc.h`. Tệp mẫu `ledger-arm64-O1.o` là cùng `ledger.c` được dựng bằng `clang -target arm64-apple-macos -O1 -fno-asynchronous-unwind-tables -c`.

Một `mach_header_64` là 32 byte: `magic`, `cputype`, `cpusubtype`, `filetype`, `ncmds`, `sizeofcmds`, `flags`, `reserved`. Magic là `0xfeedfacf`, `MH_MAGIC_64`. `cputype` là `0x0100000c`, `CPU_TYPE_ARM64`. `filetype` là 1, `MH_OBJECT`. `ncmds` là 5 và `sizeofcmds` là 616: các load command chiếm 616 byte sau header, và mỗi lệnh bắt đầu bằng `{cmd, cmdsize}`. Cờ `0x2000` là `MH_SUBSECTIONS_VIA_SYMBOLS`.

```text
Load commands:
  0 LC_SEGMENT_64                cmdsize=472 at 0x20
  1 LC_BUILD_VERSION             cmdsize=24 at 0x1f8
  2 LC_LINKER_OPTIMIZATION_HINT  cmdsize=16 at 0x210
  3 LC_SYMTAB                    cmdsize=24 at 0x220
  4 LC_DYSYMTAB                  cmdsize=80 at 0x238
```

`LC_SEGMENT_64` (0x19) là câu trả lời của Mach-O cho cả hai bảng ELF. `segment_command_64` của nó có `segname`, `vmaddr`, `vmsize`, `fileoff`, `filesize`, `maxprot`, `initprot`, `nsects`, và `flags`. Sau đó `nsects` bản ghi kiểu `section_64`, mỗi bản 80 byte, theo ngay trong cùng lệnh đó. Chú thích trong `loader.h` về `MH_OBJECT` nói rằng các section nằm "trong một segment không tên không có đệm segment". Tệp mẫu cho thấy điều đó: một segment với tên rỗng, `fileoff` 648, `filesize` 456, và năm section.

```text
  Idx Section                    Addr   Size Offset Reloff Nreloc Type
    1 __TEXT,__text               0x0   0xd0    648   1104      6 S_REGULAR
    2 __DATA,__const             0xd0   0x28    856   1152      5 S_REGULAR
    3 __TEXT,__cstring           0xf8    0xa    896      0      0 S_CSTRING_LITERALS
    4 __TEXT,__const            0x108   0x40    912      0      0 S_REGULAR
    5 __LD,__compact_unwind     0x148   0x80    976   1192      4 S_REGULAR
```

Mỗi section nêu tên segment cha của nó trong `segname`, nên hai section cùng tên `__const` là khác nhau vì một cái là `__DATA,__const` và cái kia là `__TEXT,__const`. Dịch chuyển được tính theo từng section thông qua `reloff` và `nreloc`, trong khi ELF có một section `.rela.X` riêng cho mỗi đích.

Mỗi `relocation_info` là 8 byte. Một `r_address` có dấu đến trước. Một trường 32-bit theo sau, đóng gói `r_symbolnum` (24 bit), `r_pcrel` (1), `r_length` (2), `r_extern` (1), và `r_type` (4). Sáu bản ghi `__text` là ba cặp `ARM64_RELOC_PAGE21` và `ARM64_RELOC_PAGEOFF12`, mỗi cặp cho một tham chiếu tới bảng. Một `adrp` cộng `add` của arm64 làm cùng việc với một `lea` của x86-64, nên mỗi tham chiếu cần hai bản ghi. Năm bản ghi `__DATA,__const` là `ARM64_RELOC_UNSIGNED` với `r_length` 3, nên mỗi bản ghi vá một con trỏ tuyệt đối 8 byte.

Ở -O1, bản dựng arm64 giữ `labels` như các con trỏ thường, trong khi bản dựng x86-64 tạo một bảng tương đối.

`LC_SYMTAB` (0x2) chứa `symoff` 1240, `nsyms` 17, `stroff` 1512, `strsize` 176, và 1512 cộng 176 là 1688, kích thước tệp. Mỗi `nlist_64` là 16 byte: `n_strx`, `n_type`, `n_sect`, `n_desc`, `n_value`. `n_type` là một trường bit. `N_TYPE` (mặt nạ `0x0e`) bằng `N_SECT` (`0xe`) nghĩa là được định nghĩa trong section có số thứ tự 1-based là `n_sect`. `N_EXT` (`0x01`) đánh dấu một symbol bên ngoài.

`nlist_64` không có trường kích thước. Để lấy 24 byte của `_percent_change`, trình đọc lấy địa chỉ symbol kế tiếp trong cùng section, `_grade` tại `0x18`. Các symbol C mang thêm một dấu `_` ở phía trước tại đây, nên hàm có tên là `_percent_change`.

`LC_DYSYMTAB` (0xb) ghi quy tắc local đứng trước giống như `sh_info` của ELF: `ilocalsym` 0, `nlocalsym` 13, `iextdefsym` 13, `nextdefsym` 4. `LC_BUILD_VERSION` (0x32) ghi `platform` 1 (macOS), `minos` 26.0, và `sdk` 26.2 dưới dạng các số nguyên đóng gói `XXXX.YY.ZZ`. Lệnh đó là lý do tệp mẫu arm64 được commit dưới dạng byte. Một bản dựng trên máy Mac với SDK khác tạo ra một tệp khác.

`compare_formats` của trình đọc đặt hai tệp cạnh nhau:

| Ý tưởng | ELF, `ledger-x86_64-O1.o` | Mach-O, `ledger-arm64-O1.o` |
|---|---|---|
| Danh tính tệp | `e_ident` `7f 45 4c 46`, class 64, data LSB | `magic` `0xfeedfacf` |
| Kiến trúc máy | `e_machine` 62, `EM_X86_64` | `cputype` `0x100000c`, `CPU_TYPE_ARM64` |
| Loại tệp | `e_type` 1, `ET_REL` | `filetype` 1, `MH_OBJECT` |
| Các bảng nằm ở đâu | `e_shoff` `0x428`, 11 section header | 5 load command, 616 byte sau header |
| Đoạn mã | `.text` tại `0x40`, kích thước `0x9f`, cờ `AX` | `__TEXT,__text` tại 648, kích thước `0xd0`, trong segment không tên |
| Tên symbol | `.symtab` (section 10), tên trong `.strtab` qua `sh_link` 1 | `LC_SYMTAB` `symoff` 1240, `nsyms` 17, tên tại `stroff` 1512 |
| Kích thước symbol | `st_size`: `percent_change` là 16 byte | Không có trường: symbol kế tiếp trừ đi symbol này, 24 byte |
| Dịch chuyển | `.rela.text`, 3 bản ghi, `R_X86_64_PC32` | `__text` `reloff` 1104, 6 bản ghi, `PAGE21` và `PAGEOFF12` |
| Byte của hàm | `percent_change`: 16 byte tại `0x40` | `_percent_change`: 24 byte tại `0x288` |

rea đọc Mach-O thông qua `inspect_macho`, lệnh này chạy `otool -h -l`, `nm -gjU`, `dyld_info -imports -exports`, và `dwarfdump --uuid` qua `xcrun`. Trình đọc của bạn không cần công cụ nào trong số đó, và nó đọc cùng `symoff` và `stroff` mà `otool -l` in ra. Công cụ `open_binary` của rea nhận diện ELF, MZ, PE, và Mach-O đơn hoặc đa kiến trúc (universal) từ các byte magic. Nó cũng tự đọc `e_machine` tại offset 18. Đó là 20 byte đầu tiên của những gì bạn đã dựng ở đây. Với một tệp không có header, bạn đưa ra `format: raw-binary`, kiến trúc, và địa chỉ điểm vào. Provider Ghidra từ chối một tệp nhị phân đa kiến trúc và yêu cầu một lát đã tách mỏng. Trình đọc của bạn cũng làm như vậy khi nó thấy `0xcafebabe`.

## Dựng nó

Chạy trình đọc dùng thư viện chuẩn:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/main.py
```

Bản demo đọc `ledger-x86_64-O1.o` và in header, các section, symbol, dịch chuyển, và bản đồ offset trong tệp của nó. Sau đó nó in bốn chuỗi byte của các hàm, đọc `ledger-arm64-O1.o`, và in bảng so sánh. Nó kết thúc với các program header của `tiny-x86_64`. Các dòng mong đợi:

```text
percent_change: 16 bytes at file offset 0x40: 85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3
grade: 46 bytes at file offset 0x50: 48 63 c7 48 69 c0 67 66 66 66 ...
entry 0x4000b0 is file offset 0xb0 through PT_LOAD
```

Truyền vào một đường dẫn để đọc một tệp: `python3 code/main.py code/fixtures/ledger-x86_64-O0.o`. Trình đọc chọn ELF hoặc Mach-O từ bốn byte đầu tiên.

Đọc `code/main.py` theo thứ tự này:

1. `ElfFile._read_header()` kiểm tra magic, class, thứ tự byte, và độ lớn mục, rồi giải nén header.
2. `ElfFile._read_sections()` và `read_cstring()` đọc bảng section header và phân giải tên qua `e_shstrndx`.
3. `ElfFile._read_symbols()` tách `st_info`, phân giải tên qua `sh_link`, và giữ cho các chỉ số section dành riêng vẫn đọc được.
4. `ElfFile._read_relocations()` duyệt mọi section `SHT_RELA`, tách `r_info`, và gọi tên các kiểu theo Bảng 4.9.
5. `ElfFile.function_span()` và `function_bytes()` biến một symbol thành một khoảng trong tệp và các byte trong đó.
6. `ElfFile.file_offset_map()` sắp xếp mọi cấu trúc theo offset và lấp không gian không hoạt động.
7. `ElfFile._read_program_headers()` và `address_to_file_offset()` xử lý các tệp thực thi.
8. `MachOFile` đọc header, các load command, `LC_SEGMENT_64` cùng các section của nó, `LC_SYMTAB`, `LC_BUILD_VERSION`, và các dịch chuyển theo từng section.
9. `compare_formats()` gọi tên cùng một ý tưởng trong cả hai tệp bằng các giá trị đọc từ mỗi tệp.

## Dùng nó

Nhập trình đọc từ những bài sau bằng `from main import ElfFile` sau khi thêm thư mục `code` của bài này vào `sys.path`. Bài 33 hỏi nó `function_bytes` và `relocations_for(".text")`. Bài 35 ghi lại kết quả của nó làm bằng chứng quan sát được. Bài 36 hỏi nó các offset dịch chuyển cần che trước khi so sánh byte.

Biên dịch C của chính bạn thành một đối tượng với cùng lệnh `clang -target x86_64-unknown-linux-gnu -c` và chạy trình đọc trên đó. Chỉ thêm một tên dịch chuyển khi x86-64 psABI Bảng 4.9 có liệt kê nó. Chỉ thêm một kiểu section khi gABI hoặc bộ công cụ tạo ra tài liệu hóa nó. Khi trình đọc gặp một giá trị không có tên, nó in số dưới dạng thập lục phân thay vì đoán.

## Phòng thí nghiệm tương tác

### Lab A: header bằng tay

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/code
python3 -q
```

Chạy:

```python
import struct
from main import ElfFile, FIXTURES
data = (FIXTURES / "ledger-x86_64-O1.o").read_bytes()
data[:4], data[4], data[5]
struct.unpack_from("<HHIQQQIHHHHHH", data, 16)
elf = ElfFile(data)
elf.header.e_shoff, elf.header.e_shnum, elf.sections[elf.header.e_shstrndx].name
```

Bộ tuple cho thấy `e_type` 1, `e_machine` 62, và `e_shoff` 1064, tức là `0x428`. Dòng cuối cho thấy section 1, `.strtab`, chứa tên các section.

### Lab B: bảng giá trị nằm sau câu lệnh switch

```python
rodata = elf.section_bytes(elf.section(".rodata"))
[int.from_bytes(rodata[i : i + 4], "little") for i in range(0x14, 0x28, 4)]
[int.from_bytes(rodata[i : i + 8], "little") for i in range(0x28, 0x50, 8)]
[r for r in elf.relocations_for(".text") if r.symbol == ".rodata"]
```

Cả hai bảng đều đọc ra `1, 2, 3, 4, 4`. Hãy kiểm tra chúng đối chiếu với `ledger.c`: `grade(65)` tính `65 / 10 - 6 = 0` và đọc mục 0, tức là 1, giá trị của `case 6`. `grade(100)` đọc mục 4, tức là 4, giá trị dùng chung cho `case 10` và `case 9`.

### Lab C: ba bản dựng của một mã nguồn

```python
for level in ("O0", "O1", "O2"):
    obj = ElfFile.from_path(FIXTURES / f"ledger-x86_64-{level}.o")
    print(level, [s.name for s in obj.sections if s.name in (".data", ".rodata")])
    print(level, sorted({r.type_name for r in obj.relocations}))
    print(level, {s.name: s.st_size for s in obj.symbols if s.type == "FUNC"})
```

Đối tượng -O0 có một section `.data` và ba kiểu dịch chuyển. Các đối tượng -O1 và -O2 không có `.data` và chỉ có một kiểu. `total` là 66 byte ở -O0, 31 ở -O1, và 140 ở -O2.

### Lab D: cùng hàm đó trong Mach-O

```python
from main import MachOFile
macho = MachOFile.from_path(FIXTURES / "ledger-arm64-O1.o")
[(c.name, c.cmdsize) for c in macho.load_commands]
macho.function_span("_percent_change")
macho.function_bytes("_percent_change")[:4].hex()
```

Khoảng đó là 24 byte tại offset trong tệp 648. Bốn byte đầu tiên là `a0000034`, dạng little-endian của lệnh `0x340000a0`, mà `llvm-objdump -d` in ra là `cbz w0, 0x14`. Đó là phép kiểm tra `before == 0`, cùng phép kiểm tra mà bản dựng x86-64 mã hóa thành `85 ff 74 09`.

## Lab thực hành

Mở rộng trình đọc cho một chương trình đã liên kết. Trên một máy Linux x86-64, dựng `clang -O1 -shared -fPIC code/fixtures/ledger.c -o libledger.so` và `clang -O1 code/fixtures/ledger.c -o ledger_main` với một `main` bạn thêm vào, rồi chạy trình đọc trên cả hai.

Các yêu cầu:

- Đọc `.dynsym` với cùng bố cục `Elf64_Sym`, vì `SHT_DYNSYM` là 11 và bản ghi không đổi.
- Đọc `.dynamic` như các bản ghi `Elf64_Dyn` gồm `d_tag` và `d_val`, và gọi tên `DT_NEEDED`, `DT_STRTAB`, `DT_SYMTAB`, `DT_RELA`, và `DT_JMPREL` theo trang "Dynamic Section" của gABI.
- Liệt kê các symbol không xác định với `st_shndx` `SHN_UNDEF` như các mục nhập (import), và các bản ghi `R_X86_64_JUMP_SLOT` trong `.rela.plt` như các điểm gọi chạm tới chúng.
- Ánh xạ mọi segment `PT_LOAD` tới các section mà nó chứa, dùng quy tắc gABI rằng "một segment của tệp đối tượng chứa một hoặc nhiều section".
- Chứng minh bằng `address_to_file_offset` rằng byte của mọi hàm được định nghĩa trong đối tượng dùng chung chính là các byte mà `function_bytes` trả về.
- Chụp văn bản `llvm-objdump -h -t -r -p` và `llvm-objdump -T` cho cả hai tệp vào `code/fixtures/` và so sánh trình đọc với chúng trong các bài kiểm thử.

Đạt yêu cầu nghĩa là danh sách mục nhập, bản đồ segment, và mọi khoảng hàm đều khớp với kết quả công cụ đã chụp, không chạy công cụ nào trong lúc kiểm thử.

## Lab chấm điểm

Năm câu hỏi về các tệp mẫu của bài này. Hãy tìm từng câu trả lời bằng đoạn mã bạn đã dựng, rồi ghi nó vào `code/lab_answers.json`. Ghi số dưới dạng số hoặc chuỗi thập lục phân như `"0x40"`, và danh sách dưới dạng mảng JSON.

1. `t1`: e_shoff của ledger-x86_64-O1.o, dưới dạng số.
2. `t2`: st_size của percent_change trong ledger-x86_64-O1.o.
3. `t3`: offset trong tệp của .text trong ledger-x86_64-O1.o, dưới dạng thập lục phân.
4. `t4`: tên các kiểu dịch chuyển trong ledger-x86_64-O0.o, đã sắp xếp, dưới dạng danh sách.
5. `t5`: năm giá trị int tại .rodata+0x14 trong ledger-x86_64-O1.o, dưới dạng danh sách.

Kiểm tra câu trả lời của bạn:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/lab.py
```

Trình kiểm tra tính mỗi giá trị mong đợi từ `code/main.py` trên các tệp mẫu đã commit. Nó in `PASS`, `FAIL` hoặc `TODO` cho từng nhiệm vụ và một điểm số, và nó thoát với mã 0 chỉ khi cả năm đều đạt. `python3 code/lab.py my-answers.json` kiểm tra một tệp khác. `code/tests/test_lab.py` chứng minh rằng trình kiểm tra chấp nhận đáp án đúng và từ chối đáp án sai.

### Xem nó chạy

Máy [Bên trong một trình dịch ngược](https://aiengineeringfromscratch.com/inside-a-decompiler) chạy bài này như hai trạm đầu tiên của nó. Cuộn phim đọc header của tệp đối tượng chứa `percent_change`, và tủ mở `.text` và đọc symbol. Tắt Symbols để xem những dữ kiện nào đến từ bảng symbol.

## Tài sản của bài học

Bài này tạo ra `outputs/skill-program-anatomy-elf-from-scratch.md`. Dùng nó với Claude, Cursor, Codex, OpenClaw, Hermes, hoặc bất kỳ tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* nào đọc SKILL.md. Kỹ năng này biến một đối tượng hoặc tệp thực thi đã biên dịch do người dùng dựng thành một báo cáo bố cục. Báo cáo đưa ra khoảng trong tệp của mọi cấu trúc, symbol, và dịch chuyển, được kiểm tra đối chiếu với kết quả công cụ đã chụp.

## Kiểm chứng nó

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Bộ kiểm thử chứng minh:

- mọi chỉ số section, tên, kích thước, địa chỉ, và loại đều khớp với văn bản `llvm-objdump -h` đã chụp cho ba đối tượng x86-64 và tệp thực thi tiny
- mọi giá trị symbol, liên kết, kiểu, section, kích thước, và tên đều khớp với văn bản `llvm-objdump -t` đã chụp
- mọi offset dịch chuyển, tên kiểu, symbol, và addend đều khớp với văn bản `llvm-objdump -r` đã chụp, kể cả `R_X86_64_PLT32` và `R_X86_64_64` ở -O0
- cả hai program header của `tiny-x86_64` đều khớp với văn bản `llvm-objdump -p` đã chụp, và các đối tượng không có program header nào
- `percent_change` là 16 byte tại offset trong tệp `0x40` với các byte mong đợi, và mọi hàm đều nằm trong `.text`
- bản đồ offset trong tệp phủ mỗi byte của mọi tệp mẫu đúng một lần, với ba lỗ căn chỉnh của đối tượng -O1 ở đúng chỗ
- điểm vào của `tiny-x86_64` ánh xạ tới offset trong tệp `0xb0` qua `PT_LOAD`, và một đối tượng dịch chuyển được từ chối việc ánh xạ địa chỉ
- header Mach-O, mọi load command, segment, năm section, `LC_SYMTAB`, và `LC_BUILD_VERSION` đều khớp với văn bản `--private-headers` đã chụp
- các symbol Mach-O và 15 dịch chuyển đều khớp với văn bản `llvm-objdump` đã chụp, và `_percent_change` là 24 byte tại offset 648
- magic sai, class 32-bit, tệp big-endian, bảng bị cắt cụt, tệp nhị phân đa kiến trúc, và một tệp mã nguồn C đều ném ra `FormatError`
- `build_tiny_elf.py` tái tạo `tiny-x86_64` đã commit từng byte một
- mô-đun hình vẽ `site/figures-re-32.js` chứa chính xác các byte của `ledger-x86_64-O1.o`

## Các chế độ lỗi trong thực tế

| Lỗi | Cách đọc yếu báo cáo gì | Trình đọc phải chứng minh điều gì |
|---|---|---|
| `st_value` được dùng làm offset trong tệp | "`percent_change` nằm ở 0" | Offset là `sh_offset + st_value - sh_addr`, ở đây là `0x40` |
| Phần đệm bị tính là mã | "`grade` là 48 byte" | `st_size` là 46 và hai byte `66 90` sau đó không thuộc symbol nào |
| Tên section đọc từ bảng sai | Tên rác hoặc một ngoại lệ | `e_shstrndx` chỉ ra bảng, ở đây là section 1 |
| Tin tưởng `sh_size` với `SHT_NOBITS` | Đọc vượt quá cuối tệp | `.bss` không có byte nào trong tệp và bản đồ bỏ qua nó |
| Đọc byte số không làm toán hạng | "`lea 0(%rip)`" | Bản ghi `.rela.text` tại `0x36` chỉ ra `.rodata+0x10` |
| Đọc addend làm offset đích | "bảng bắt đầu tại `0x10`" | `S + A - P` với cuối lệnh cho ra `0x14` |
| Duyệt section trên một tệp thực thi đã tước | "tệp không có mã" | `PT_LOAD` ánh xạ mọi địa chỉ trình nạp dùng |
| Coi địa chỉ đã liên kết là địa chỉ lúc chạy | Offset sai dưới một đáy ngẫu nhiên | Offset trong tệp tính từ `PT_LOAD` là tọa độ ổn định |
| Tra một section Mach-O chỉ bằng `sectname` | Hai section `__const` gộp thành một | `segname,sectname` là tên |
| Mong đợi một trường kích thước trong `nlist_64` | Một ngoại lệ hoặc không byte | Symbol kế tiếp trong cùng section kết thúc hàm |
| Đọc tệp nhị phân đa kiến trúc như một Mach-O | "magic `0xcafebabe` không rõ" | Từ chối nó và yêu cầu một lát đã tách mỏng |
| Đối tượng arm64 dựng lại trên máy Mac khác | "tệp mẫu đã thay đổi" | `LC_BUILD_VERSION` ghi SDK, nên các byte đã commit chính là tệp mẫu |

## Quy tắc vận hành

Đọc header mà bạn có thể tin cậy, theo các offset nó chứa, và gọi tên mọi trường từ đặc tả định nghĩa nó. Giữ kết quả công cụ bạn đã so sánh làm một tệp mẫu đã commit, để việc so sánh chạy được mà không cần công cụ. Khi một giá trị không có tên trong đặc tả, hãy in số đó. Trình đọc mà bạn có thể kiểm tra từng byte là thứ mà mọi bài học sau đây dựa vào.

## Đọc thêm

- [System V gABI, chương 4: Object Files](https://www.sco.com/developers/gabi/latest/ch4.intro.html) và các trang [ELF Header](https://www.sco.com/developers/gabi/latest/ch4.eheader.html), [Sections](https://www.sco.com/developers/gabi/latest/ch4.sheader.html), [Symbol Table](https://www.sco.com/developers/gabi/latest/ch4.symtab.html), và [Relocation](https://www.sco.com/developers/gabi/latest/ch4.reloc.html)
- [System V gABI, chương 5: Program Header](https://www.sco.com/developers/gabi/latest/ch5.pheader.html) và [Dynamic Linking](https://www.sco.com/developers/gabi/latest/ch5.dynamic.html)
- [System V ABI, AMD64 Architecture Processor Supplement](https://gitlab.com/x86-psABIs/x86-64-ABI), Bảng 4.9 Relocation Types
- [Apple XNU `loader.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h), [`nlist.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/nlist.h), và [`reloc.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/reloc.h)
- [17 U.S.C. 1201](https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title17-section1201&num=0&edition=prelim) và [Chỉ thị 2009/24/EC](https://eur-lex.europa.eu/eli/dir/2009/24/oj/eng)
- [Sega v. Accolade, 977 F.2d 1510](https://law.resource.org/pub/us/case/reporter/F2/977/977.F2d.1510.92-15655.html) và [Sony v. Connectix, 203 F.3d 596](https://law.resource.org/pub/us/case/reporter/F3/203/203.F3d.596.99-15852.html)
- [rea 6.5.0 `docs/binary-diagnostics.md`](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/binary-diagnostics.md) và [`docs/ghidra-provider.md`](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/ghidra-provider.md)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-conformance-versioning-and-operations) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/disassembly-and-control-flow)
