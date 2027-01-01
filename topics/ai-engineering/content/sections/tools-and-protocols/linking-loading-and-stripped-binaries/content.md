---
schema: 1
id: linking-loading-and-stripped-binaries
legacyId: phase-13-tools-and-protocols/40-linking-loading-and-stripped-binaries
title: "Liên kết, nạp và tệp nhị phân đã strip: PLT, GOT, import, fixup và nhận
  diện hàm"
order: 40
numLabel: "40"
durationMin: 160
type: Xây dựng
language: Python, C, hợp ngữ x86-64 và arm64
prereq: Phase 13 · 32 (ELF từ con số không), 33 (dịch ngược và luồng điều
  khiển), 38 (quy ước gọi hàm)
summary: Một chương trình đã liên kết gọi những hàm mà chính nó không chứa. Bài
  học này đọc các bảng mà trình sửa liên kết (link editor) ghi cho những lời gọi
  đó trong ba định dạng, lần theo một lời gọi tới ô mà trình nạp (loader) sẽ
  điền, và tìm ra các hàm của một bản build sau khi tên của chúng đã biến mất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md
---

## Mục tiêu học tập

- Từ một bản ghi relocation và các bảng ký hiệu, quyết định xem trình sửa liên kết sẽ làm gì với nó: một khoảng cách cố định, một mục PLT với một ô GOT, hay một dynamic relocation.
- Đọc phần dynamic, PLT và GOT của một tệp ELF thực thi độc lập vị trí (position-independent), và lần theo một lời gọi xuyên qua chúng bằng các công thức của psABI.
- Đọc một đối tượng COFF (header tệp 20 byte, mục section 40 byte, ký hiệu 18 byte, relocation 10 byte) và các thư mục import, export, base relocation của một ảnh PE32+.
- Giải mã một chuỗi chained fixup của Mach-O từng từ một và đối chiếu từng từ với `dyld_info`.
- Nêu rõ `strip` loại bỏ những gì và những gì còn sống sót trong từng định dạng, rồi chạy chương trình đã strip để chứng minh nó vẫn hoạt động.
- Khôi phục điểm bắt đầu các hàm của một bản build arm64 đã strip bằng `LC_FUNCTION_STARTS`, quét prologue và đích của các lời gọi, chấm điểm từng phương pháp so với bảng ký hiệu của bản sinh đôi chưa strip, và đặt tên hàm bằng một chữ ký (signature) mang dạng FLIRT.

## Vấn đề

Bạn liên kết `main.c` với `libledger.dylib` và hỏi một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* xem `main` gọi hàm nào tại `0x1000005a0`. Tác nhân dịch ngược chỉ thị và đọc được `bl 0x100000694`. Địa chỉ đó chứa mười hai byte: `adrp x16`, `ldr x16, [x16, #0x38]`, `br x16`. Tác nhân lần theo phép nạp tới `0x100004038`, đọc tám byte `00 00 00 00 00 00 10 80`, và báo cáo một lời gọi qua con trỏ hỏng vào vùng nhân (kernel).

Sau đó bạn strip bản build tĩnh của cùng chương trình và hỏi nó có bao nhiêu hàm. Tác nhân chạy `nm`, thấy một tên duy nhất, `__mh_execute_header`, và trả lời là một.

Cả hai câu trả lời đều đọc tệp như thể nó là tiến trình đang chạy. Từ tại `0x100004038` là một chained fixup. Bit 63 báo đây là một bind, mười hai bit chỉ ra vị trí fixup kế tiếp, và các bit thấp chỉ ra import nào cần bind. dyld thay từ đó bằng địa chỉ của `_puts` trước khi `main` chạy. Tệp đã strip mất bảng ký hiệu nhưng vẫn giữ `LC_FUNCTION_STARTS`, thứ liệt kê cả năm điểm bắt đầu hàm chỉ trong chín byte.

Bài học này xây dựng năm trình đọc trong Python chuẩn. Một trình đọc COFF cho chính các đối tượng của chúng ta và một trình đọc PE32+ cho các thư mục import, export và base relocation. Một trình đọc Mach-O cho các load command, stub, bảng ký hiệu gián tiếp, chuỗi chained fixup và exports trie, được đối chiếu từng từ với `dyld_info`. Một trình đọc ELF cho phần dynamic, PLT và GOT, cùng một bộ lập kế hoạch nói điều mà một liên kết PIE của các đối tượng của chúng ta sẽ tạo ra. Một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tìm hàm cho bản build đã strip với bốn phương pháp và điểm số cho từng phương pháp. Một bộ dựng chữ ký theo hình dạng FLIRT, với các byte relocation được thay bằng ký tự đại diện và một CRC16 của phần đuôi.

Máy này chỉ liên kết Mach-O. Các tệp thực thi arm64 và tệp dylib đã được liên kết, strip và chạy. Các đối tượng ELF và COFF biên dịch ở đây bằng `clang -target`, và không có trình sửa liên kết ELF hay PE nào được cài, nên hai ảnh đã liên kết ở hai định dạng đó được viết từng byte theo đặc tả bởi hai script Python trong thư mục fixtures. `llvm-objdump` đọc được chúng, và thư viện thăm dò (probe) cũng vậy. Chúng không được chạy, và văn bản nói rõ điều đó ở những chỗ quan trọng.

![Sơ đồ minh họa](assets/re-40-call-through-three-formats.png)

## Trình sửa liên kết làm gì với một relocation

Bài 32 đã đọc các bản ghi relocation và bài 33 đã áp dụng `S + A - P` cho một lệnh `lea`. Một bản ghi nêu một vị trí `P`, một kiểu, một ký hiệu `S` và một số cộng thêm (addend) `A`. Bảng 4.9 của psABI x86-64 đưa ra một công thức cho mỗi kiểu, với `L` là vị trí của mục PLT của ký hiệu, `G` là độ lệch GOT của nó, `GOT` là địa chỉ GOT, và `B` là địa chỉ nền nạp của ảnh. Ba kết cục bao trùm các đối tượng của chúng ta.

Trình sửa liên kết ghi giá trị vào trường dữ liệu và bản ghi biến mất. `R_X86_64_PC32` với một ký hiệu được định nghĩa trong các đầu vào thuộc trường hợp này. Khoảng cách giữa hai byte trong cùng một ảnh không bao giờ thay đổi, bất kể địa chỉ nạp là gì.

Trình sửa liên kết tạo một mục PLT và một ô GOT. `R_X86_64_PLT32` với một hàm chưa định nghĩa thuộc trường hợp này. Lời gọi nhận `L + A - P`, khoảng cách tới mục PLT. Mục đó nhảy qua ô GOT. Một bản ghi `R_X86_64_JUMP_SLOT` trong `.rela.plt` bảo trình liên kết động (dynamic linker) điền vào ô này.

Trình sửa liên kết giữ lại một relocation cho trình nạp. `R_X86_64_64` là một địa chỉ tuyệt đối tám byte, và một tệp thực thi độc lập vị trí không biết địa chỉ của nó cho tới khi được nạp. Bản ghi trở thành `R_X86_64_RELATIVE` với công thức `B + A` trong `.rela.dyn`.

`main-x86_64-O1.o` có 18 bản ghi: 14 trong `.text`, 2 trong `.data.rel.ro` và 2 trong `.rodata`. `plan_dynamic_link()` trong `code/main.py` áp dụng ba quy tắc cho chúng cùng với `ledger-x86_64-O1.o`:

| Bản ghi | Số lượng | Quyết định | Lý do |
|---|---|---|---|
| `R_X86_64_PC32` tới `.rodata`, `.L.str`, `fns`, bảng trong `.rodata` | 16 | giữ nguyên tại chỗ | ký hiệu được định nghĩa trong các đầu vào |
| `R_X86_64_PLT32` tới `percent_change`, `grade`, `total`, `grade_label` | 4 | trực tiếp, không có PLT | được định nghĩa trong `ledger-x86_64-O1.o`, nên trình sửa liên kết rút gọn PLT32 thành PC32 |
| `R_X86_64_PLT32` tới `puts` hai lần và `printf` hai lần | 4 | một mục PLT và một ô GOT | chưa định nghĩa, được cung cấp bởi thư viện chia sẻ |
| `R_X86_64_64` tới `grade` trong `fns[]` | 2 | `R_X86_64_RELATIVE` | một trường tuyệt đối trong PIE |

Hai import cho ra một `.plt` dài 48 byte (PLT0 cộng hai mục 16 byte), một `.got.plt` dài 40 byte (ba ô dự trữ cộng hai ô), và một `.rela.plt` dài 48 byte. Hai bản ghi tương đối cho ra một `.rela.dyn` dài 48 byte. Những con số này đến từ đặc tả được áp dụng cho các bản ghi của chúng ta. Tệp `tiny-dyn-x86_64` được dựng thủ công cài đặt phần PLT của kế hoạch này cho cùng hai import, và kích thước của nó khớp với kế hoạch.

Trình biên dịch ghi `PLT32` cho mọi lời gọi, dù hàm được định nghĩa hay chưa, kể từ binutils 2.31 (H.J. Lu, 2018-02-13) và LLVM 7.0.0 (D43383, 2018-02-20). Trình sửa liên kết mới là bên quyết định. Vì thế một `PLT32` trong đối tượng chỉ nói "đây là một lời gọi", chứ không nói gì về việc có mục PLT hay không. Hai kiểu nữa xuất hiện trong các bản build khác. `R_X86_64_GOTPCRELX` và `R_X86_64_REX_GOTPCRELX` (`G + GOT + A - P`) yêu cầu một ô GOT không cần PLT, thứ mà `-fno-plt` tạo ra và trình sửa liên kết có thể nới lỏng thành `lea` hoặc `call` trực tiếp khi ký hiệu là cục bộ (Phụ lục B của psABI). `R_X86_64_32` và `R_X86_64_32S` không thể chứa một địa chỉ trong PIE và việc liên kết sẽ thất bại. Cả hai loại này đều không xuất hiện trong hai đối tượng của chúng ta.

## Phần dynamic, PLT và GOT

Chương 5 của gABI nói rằng một tệp thực thi tham gia liên kết động có một program header `PT_INTERP`, phải đứng trước bất kỳ segment nạp được nào, và một `PT_DYNAMIC`, bao trùm section `.dynamic`. Section này là một mảng các cặp `Elf64_Dyn`, gồm một thẻ (tag) có dấu và một giá trị, kết thúc bằng `DT_NULL`.

`tiny-dyn-x86_64` dài 5.184 byte, được `build_tiny_dyn_elf.py` viết từ gABI và psABI. Section dynamic của nó chứa mười hai cặp tại `0x1000`:

| Thẻ | Số | Giá trị | Ý nghĩa |
|---|---|---|---|
| `DT_NEEDED` | 1 | `libc.so.6` | độ lệch trong bảng chuỗi, `0xb`, thư viện cần nạp |
| `DT_HASH` | 4 | `0x1a0` | bảng băm kiểu SysV |
| `DT_STRTAB` | 5 | `0x188` | `.dynstr` |
| `DT_SYMTAB` | 6 | `0x140` | `.dynsym`, 24 byte mỗi mục |
| `DT_STRSZ` | 10 | `0x15` | 21 byte chuỗi |
| `DT_SYMENT` | 11 | `0x18` | 24 |
| `DT_PLTGOT` | 3 | `0x10c0` | `.got.plt` |
| `DT_PLTRELSZ` | 2 | `0x30` | hai bản ghi 24 byte |
| `DT_PLTREL` | 20 | 7 | các bản ghi là `DT_RELA` |
| `DT_JMPREL` | 23 | `0x1b8` | `.rela.plt` |
| `DT_FLAGS_1` | `0x6ffffffb` | `0x08000000` | `DF_1_PIE`, một thẻ của GNU |
| `DT_NULL` | 0 | 0 | kết thúc |

gABI giải thích vì sao `DT_JMPREL` tách riêng: nó "giữ địa chỉ của các mục relocation chỉ gắn với bảng liên kết thủ tục (procedure linkage table). Việc tách các mục relocation này cho phép trình liên kết động bỏ qua chúng trong lúc khởi tạo tiến trình, nếu lazy binding được bật." `DF_BIND_NOW` trong `DT_FLAGS`, `DF_1_NOW` trong `DT_FLAGS_1`, hoặc `LD_BIND_NOW` trong môi trường sẽ tắt lazy binding và trình liên kết động xử lý chúng ngay lúc khởi động.

### PLT0 và mục cho puts

Mục 5.2 của psABI đưa ra hai dạng trong Hình 5.2. Đây là các byte trong tệp của chúng ta:

```text
     1f0: ff 35 d2 0e 00 00    pushq  0xed2(%rip)      # 0x10c8 = GOT+8
     1f6: ff 25 d4 0e 00 00    jmpq   *0xed4(%rip)     # 0x10d0 = GOT+16
     1fc: 0f 1f 40 00          nopl   (%rax)

     200: ff 25 d2 0e 00 00    jmpq   *0xed2(%rip)     # 0x10d8 = GOT+24, the slot for puts
     206: 68 00 00 00 00       pushq  $0x0             # index 0 into DT_JMPREL
     20b: e9 e0 ff ff ff       jmp    0x1f0            # PLT0
```

Hãy làm phép tính một lần. Độ dịch tương đối RIP tính so với chỉ thị kế tiếp. `0x1f6 + 0xed2 = 0x10c8`, tức `.got.plt + 8`. `0x1fc + 0xed4 = 0x10d0`, tức `.got.plt + 16`. `0x206 + 0xed2 = 0x10d8`, ô thứ tư. `0x210 - 0x20 = 0x1f0`, PLT0. Mỗi mục dài 16 byte, nên mục cho `exit` bắt đầu tại `0x210`, đẩy `$0x1` và đọc `0x10e0`.

GOT dự trữ ba ô. psABI 5.2: ô số không chứa địa chỉ của `_DYNAMIC`, và "hai ô đầu tiên và thứ hai trong bảng offset toàn cục cũng được dự trữ". `.got.plt` của chúng ta đọc là `0x1000, 0, 0, 0x206, 0x216`. glibc điền ô một bằng `struct link_map` của nó và ô hai bằng `_dl_runtime_resolve` khi nạp tệp. Ô ba chứa `0x206` trong tệp, tức lệnh `pushq` bên trong `puts@plt`. psABI: ô đó "ban đầu ... chứa địa chỉ của chỉ thị pushq ngay sau".

Vậy lời gọi đầu tiên chạy `call 0x200`, `jmpq *0x10d8` rơi vào `pushq $0`, `jmp 0x1f0` đẩy GOT+8 và nhảy qua GOT+16 vào trình phân giải (resolver); trình này đọc bản ghi 0 của `DT_JMPREL`, `R_X86_64_JUMP_SLOT puts`, tra `puts` trong `libc.so.6`, ghi địa chỉ của nó vào `0x10d8` rồi nhảy tới đó. Lời gọi thứ hai chạy `call`, `jmpq *0x10d8` và tới đích. Drepper viết rằng "chi phí cho mọi lời gọi trừ lời gọi đầu tiên do đó 'chỉ là' một phép nhảy gián tiếp". Chú thích của psABI về `%r11` giải thích một lựa chọn thanh ghi trong bài 38: đây là thanh ghi nháp để "mã trong PLT không cần phải lưu bất kỳ thanh ghi nào".

Điểm gọi trong `.text` đọc `e8 d4 ff ff ff` tại `0x227`, và `0x22c - 0x2c = 0x200`. `llvm-objdump` in ra `callq 0x200 <puts@plt>` cho nó và đặt tên cho mục từ bản ghi `.rela.plt`, đó cũng là cách `plt_entries()` đặt tên cho nó.

### Những gì tệp không có

Tệp không có `PT_GNU_RELRO`. Jakub Jelinek đề xuất RELRO trên danh sách binutils vào ngày 2004-01-06: chuyển các section chỉ được ghi trong lúc relocation lên đầu segment ghi được, để trình liên kết động có thể `mprotect` chúng thành chỉ đọc sau đó. Script mặc định của GNU ld đặt `.init_array`, `.fini_array`, `.data.rel.ro`, `.dynamic` và `.got` vào trong, và chỉ giữ ba ô dự trữ của `.got.plt` ở trong, 24 byte, vì các ô khác được ghi một cách lười (lazily). Đó là RELRO từng phần (partial RELRO). `-z now` đặt `DF_BIND_NOW` và đưa toàn bộ `.got.plt` vào trong, RELRO đầy đủ (full RELRO), vì không có gì được ghi sau khi khởi động. `_dl_protect_relro` của glibc gọi `mprotect(start, end - start, PROT_READ)` trên vùng được căn theo trang. `-fno-plt` đi xa hơn một bước ở phía trình biên dịch: các lời gọi đi qua `jmpq *name@GOTPCREL(%rip)`, lazy binding là không thể, và sách hướng dẫn của GCC nói rằng "mọi ký hiệu bên ngoài được phân giải ngay lúc nạp".

Tệp cũng không có các section phiên bản (version). Một liên kết thật với `libc.so.6` thêm `.gnu.version`, một `Elfxx_Half` cho mỗi mục `.dynsym`, và `.gnu.version_r`, một `Verneed` cho mỗi thư viện cùng các bản ghi `Vernaux` cho từng tên phiên bản. `printf@GLIBC_2.2.5` có nghĩa là: mục của `printf` trong `.gnu.version` giữ một chỉ số, `Vernaux` có `vna_other` bằng chỉ số đó có `vna_name` là "GLIBC_2.2.5", nằm dưới `Verneed` có `vn_file` là "libc.so.6". Chỉ số 0 là cục bộ, 1 là toàn cục, và bit 15 (`VERSYM_HIDDEN`, `0x8000`) ẩn một phiên bản khỏi trình sửa liên kết.

Bảng băm là một `DT_HASH` kiểu SysV với một bucket và một chuỗi ba mục, dài 24 byte. Trình liên kết động cần `DT_HASH` hoặc `DT_GNU_HASH` để tra ký hiệu trong tệp. Tệp này không xuất bản (export) gì, và nó không được chạy ở đây, nên việc glibc có chấp nhận một bảng chỉ một bucket hay không vẫn chưa được kiểm chứng.

### .dynsym, .symtab và strip

gABI quy định `.dynsym` và `.dynstr` là các section được cấp phát (allocated), còn `.symtab` và `.strtab` thì không. Trình liên kết động đọc cặp đầu và không bao giờ đọc cặp sau. Drepper: "Bảng ký hiệu thông thường không được dùng lúc chạy, và do đó không cần thiết phải strip nó khỏi tệp nhị phân. Nó không ảnh hưởng đến hiệu năng."

GNU `strip --strip-all` loại bỏ `.symtab`, `.strtab`, `.debug_*` và `.comment`. Mọi section được cấp phát đều ở lại: `.interp`, `.dynsym`, `.dynstr`, `.gnu.hash`, `.gnu.version*`, `.rela.dyn`, `.rela.plt`, `.plt`, `.text`, `.rodata`, `.eh_frame`, `.init_array`, `.dynamic`, `.got`, `.got.plt`, `.data`, `.bss`, và các note. Các section header vẫn ở lại trừ khi bạn thêm `--strip-section-headers` (binutils 2.41) hoặc chạy `llvm-strip --strip-sections`. `--strip-debug` giữ lại các ký hiệu. `--only-keep-debug` ghi tệp debug mà `--add-gnu-debuglink` tham chiếu từ tệp đã strip, với một CRC32 trong `.gnu_debuglink`, và `ld --build-id` ghi `.note.gnu.build-id` để trình gỡ lỗi có thể khớp hai tệp với nhau.

## Đối tượng COFF

`clang -target x86_64-pc-windows-msvc -O1 -fno-asynchronous-unwind-tables -c` tạo ra `main-x86_64.obj` và `ledger-x86_64.obj`. Trang PE Format định nghĩa đối tượng: một header tệp 20 byte, không có optional header, một bảng section gồm các mục 40 byte, một bảng ký hiệu gồm các bản ghi 18 byte, và các bản ghi relocation 10 byte cho mỗi section.

`CoffObject` trong `code/main.py` đọc cả bốn. Header tệp cho biết máy `0x8664`, 10 section, 37 bản ghi ký hiệu, `SizeOfOptionalHeader` là 0. Bảng section nêu tên `.text`, `.data`, `.bss`, sáu section tên `.rdata`, và `/16`. Một tên bắt đầu bằng `/` là một độ lệch thập phân trong bảng chuỗi, bảng này bắt đầu bằng kích thước bốn byte của chính nó; `/16` phân giải thành `.llvm_addrsig`, tên mà `llvm-objdump -h` in ra.

37 bản ghi bao gồm cả các bản ghi phụ (auxiliary). Một ký hiệu section (lớp lưu trữ 3) mang theo một bản ghi phụ chứa độ dài section, số lượng relocation, một checksum và lựa chọn COMDAT. Năm trong các section `.rdata` có lựa chọn 2, "any", và mỗi section giữ một chuỗi ký tự dưới một tên bị xáo trộn (mangled) kiểu MSVC: `??_C@_04JDDJEAHN@even?$AA@` là chuỗi "even". Trình sửa liên kết giữ một bản sao của mỗi chuỗi. Bản ghi cuối cùng là `.file` với bản ghi phụ "main.c". `llvm-objdump -t` in chúng dưới dạng `[ 0]`, `AUX scnlen ...`, `[ 2]`, v.v., bỏ qua các chỉ số phụ, và bài kiểm tra so sánh các cặp chỉ số và tên của chúng ta với văn bản đó.

Các relocation: 14 `IMAGE_REL_AMD64_REL32` trong `.text` và 4 `IMAGE_REL_AMD64_ADDR64` trong `.rdata`. `REL32` là "địa chỉ tương đối 32 bit tính từ byte ngay sau relocation". Đó là `R_X86_64_PC32` với `-4` được tích hợp sẵn: bản ghi ELF mang addend `-4` vì bản ghi có trường addend, còn bản ghi COFF thì không có. `ledger-x86_64.obj` có ba `REL32` tại `0x36`, `0x84` và `0x93`, và `ledger-x86_64-O1.o` của bài 32 có ba `R_X86_64_PC32` tại đúng ba độ lệch đó. Mã là như nhau, và hai định dạng chỉ khác nhau ở chỗ số bốn được ghi ở đâu. `ADDR64` là một địa chỉ tuyệt đối tám byte, bảng `labels` chứa các con trỏ chuỗi, và nó trở thành một base relocation trong ảnh, như `R_X86_64_64` trở thành `R_X86_64_RELATIVE`.

| | ELF `Elf64_Rela` | relocation COFF | Mach-O `relocation_info` |
|---|---|---|---|
| kích thước bản ghi | 24 byte | 10 byte | 8 byte |
| các trường | offset, kiểu và ký hiệu trong `r_info`, addend | offset, chỉ số ký hiệu, kiểu | địa chỉ, rồi một từ 32 bit với symbolnum:24, pcrel:1, length:2, extern:1, type:4 |
| addend | tường minh | không có, nằm trong trường dữ liệu | không có, hoặc một bản ghi `ARM64_RELOC_ADDEND` đứng trước bản ghi thật |
| lời gọi tới `puts` | `R_X86_64_PLT32 puts-0x4` | `IMAGE_REL_AMD64_REL32 puts` | `ARM64_RELOC_BRANCH26 _puts` |

## Ảnh PE: import, export và base relocation

`tiny-x86_64.exe` dài 2.560 byte, được `build_tiny_pe.py` viết ra. Nó có cùng nhiệm vụ như tệp ELF nhỏ: gọi `puts` và `exit` từ `msvcrt.dll`. Nó cũng xuất một tên và mang một base relocation, nên cả ba thư mục mà bài học này cần đều hiện diện. `pefile` 2024.8.26 và `llvm-objdump -p` đều đọc được nó, và cả hai bản chụp đầu ra đều là fixture.

Hãy đi qua các header. Đoạn stub MS-DOS bắt đầu bằng `MZ` và tại độ lệch `0x3c` chứa `e_lfanew`, `0x40`. Tại `0x40` là chữ ký `PE\0\0`. Tiếp đó là header tệp COFF: máy `0x8664`, 4 section, `SizeOfOptionalHeader` 240, đặc tính `0x22` (ảnh thực thi, nhận biết địa chỉ lớn). Optional header bắt đầu bằng trường `Magic`, `0x20b`, nghĩa là PE32+. `AddressOfEntryPoint` là `0x1000`, `ImageBase` là `0x140000000`, `SectionAlignment` `0x1000`, `FileAlignment` `0x200`, `SizeOfImage` `0x5000`, `Subsystem` 3 (console). `DllCharacteristics` `0x8160` giải mã thành `HIGH_ENTROPY_VA 0x0020`, `DYNAMIC_BASE 0x0040`, `NX_COMPAT 0x0100` và `TERMINAL_SERVER_AWARE 0x8000`. Sau đó là 16 thư mục dữ liệu gồm RVA và kích thước. Bốn thư mục được đặt: Export tại `0x2080` kích thước `0x4d`, Import tại `0x2000` kích thước `0x28`, Base Relocation tại `0x4000` kích thước `0xc`, IAT tại `0x2040` kích thước `0x18`.

Địa chỉ trong một ảnh là RVA, độ lệch tính từ địa chỉ nền nạp. Bảng section ánh xạ chúng sang độ lệch trong tệp: `.text` RVA `0x1000` tại tệp `0x200`, `.rdata` RVA `0x2000` tại `0x400`, `.data` RVA `0x3000` tại `0x600`, `.reloc` RVA `0x4000` tại `0x800`. `PeImage.rva_to_offset()` chính là bảng đó.

### Thư mục import

Tại RVA `0x2000` là một mảng các descriptor import 20 byte, kết thúc bằng một descriptor toàn số không. Ảnh của chúng ta có một descriptor: Import Lookup Table `0x2028`, timestamp 0, forwarder chain 0, tên `0x2068`, Import Address Table `0x2040`. RVA của tên trỏ tới "msvcrt.dll". Bảng tra cứu chứa các mục 64 bit, kết thúc bằng số không. Bit 63 được đặt nghĩa là import theo số thứ tự (ordinal), với số thứ tự nằm trong các bit 15 đến 0. Bit 63 xóa nghĩa là các bit 30 đến 0 là RVA của một mục hint/name: một hint 16 bit, "một chỉ số trong bảng con trỏ tên export", rồi đến tên ASCII. Các mục của chúng ta là `0x2058` (hint 0, "puts") và `0x2060` (hint 0, "exit").

Đặc tả nói IAT "giống hệt nội dung của bảng tra cứu import cho tới khi ảnh được bind". IAT của chúng ta tại `0x2040` chứa đúng hai RVA đó, và bài kiểm tra kiểm tra rằng 24 byte tại `0x2028` bằng 24 byte tại `0x2040`. "Trong lúc bind, các mục trong bảng địa chỉ import được ghi đè bằng địa chỉ 32 bit (với PE32) hoặc 64 bit (với PE32+) của các ký hiệu đang được import." Trình nạp của Windows làm việc đó trước khi điểm vào (entry point) chạy. Không có lazy binding và không có stub. Mã đi thẳng tới ô:

```text
    100b: ff 15 2f 10 00 00    call qword ptr [rip + 0x102f]   # 0x1011 + 0x102f = 0x2040, the IAT slot of puts
    1013: ff 15 2f 10 00 00    call qword ptr [rip + 0x102f]   # 0x1019 + 0x102f = 0x2048, the IAT slot of exit
```

`FF /2` là lệnh gọi gần gián tiếp. Hai chỉ thị có cùng byte vì mỗi lệnh nằm sau lệnh kia tám byte và đọc một ô cách ô kia tám byte. `iat_calls()` quét section mã để tìm `ff 15`, cộng thêm sáu và độ dịch, rồi đặt tên cho ô từ thư mục import.

### Thư mục export

Tại RVA `0x2080` là bảng thư mục export 40 byte: flags, timestamp, version, một RVA tên trỏ tới "tiny-x86_64.exe", cơ sở số thứ tự (ordinal base) 1, 1 mục trong bảng địa chỉ, 1 con trỏ tên. Ba bảng nối theo. Export Address Table tại `0x20a8` chứa một RVA, `0x1000`. Export Name Pointer Table tại `0x20ac` chứa một RVA trỏ tới chuỗi "tiny_entry". Export Ordinal Table tại `0x20b0` chứa một chỉ số 16 bit chưa cộng cơ sở, 0. Tên thứ `k` ánh xạ tới mục địa chỉ `ordinals[k]`, và số thứ tự được xuất là `ordinals[k] + ordinal base`. Đặc tả thêm một quy tắc chúng ta không dùng: một mục địa chỉ trỏ vào bên trong section export là một chuỗi forwarder như `MYDLL.expfunc`, và bảng con trỏ tên "được sắp theo thứ tự từ điển để cho phép tìm kiếm nhị phân".

### Base relocation

`.reloc` chứa các block. Mỗi block bắt đầu bằng một page RVA và kích thước block, rồi đến các mục 16 bit với kiểu ở bốn bit trên và độ lệch trong trang ở mười hai bit dưới. Block duy nhất của chúng ta: trang `0x3000`, kích thước 12, mục `0xa000`, kiểu 10, `IMAGE_REL_BASED_DIR64`, độ lệch 0, và một mục đệm kiểu 0, `IMAGE_REL_BASED_ABSOLUTE`. Tám byte tại RVA `0x3000` chứa `0x1400020d0`, tức địa chỉ nền ảnh cộng RVA của chuỗi "linked by hand". Nếu trình nạp đặt ảnh ở nơi khác, nó cộng phần chênh vào trường đó. Đặc tả: "Các tệp ảnh không chứa relocation COFF ... Một ảnh chứa thông tin relocation dưới dạng base relocation trong section .reloc (trừ khi ảnh có thuộc tính IMAGE_FILE_RELOCS_STRIPPED)." `/DYNAMICBASE` được bật theo mặc định trong link.exe hiện nay, nên các ảnh mang `.reloc` và `DYNAMIC_BASE`.

Một ảnh PE không có bảng ký hiệu để strip. `PointerToSymbolTable` trong header tệp "nên bằng không đối với một ảnh vì thông tin gỡ lỗi COFF đã bị ngừng dùng", và các tên sống trong một tệp PDB riêng. Những gì còn sống trong mọi ảnh là thư mục import, thư mục export, và, với mã 64 bit, `.pdata`, mà các mục `RUNTIME_FUNCTION` của nó nêu điểm đầu và điểm cuối của mọi hàm có cấp phát stack hoặc gọi hàm khác. Các hàm lá (leaf) vắng mặt trong đó.

## Ảnh Mach-O: load command, stub và bảng ký hiệu gián tiếp

`ledger_main` là tệp thực thi arm64 đã liên kết. `otool -h` in ra 19 load command và các cờ `0x00200085`. `MH_NOUNDEFS 0x1`, `MH_DYLDLINK 0x4`, `MH_TWOLEVEL 0x80` và `MH_PIE 0x200000` cộng lại thành giá trị đó. 19 lệnh gồm bốn `LC_SEGMENT_64` (`__PAGEZERO`, `__TEXT`, `__DATA_CONST`, `__LINKEDIT`), hai `LC_LOAD_DYLIB` (`@rpath/libledger.dylib` rồi `/usr/lib/libSystem.B.dylib`), và mỗi loại một lệnh `LC_DYLD_CHAINED_FIXUPS`, `LC_DYLD_EXPORTS_TRIE`, `LC_SYMTAB`, `LC_DYSYMTAB`, `LC_LOAD_DYLINKER`, `LC_UUID`, `LC_BUILD_VERSION`, `LC_SOURCE_VERSION`, `LC_MAIN`, `LC_RPATH`, `LC_FUNCTION_STARTS`, `LC_DATA_IN_CODE` và `LC_CODE_SIGNATURE`. `MachoFile.command_names()` trả về đúng danh sách đó theo đúng thứ tự như `otool -l`.

`__TEXT` bắt đầu tại `0x100000000`. `__text` dài 256 byte tại `0x100000558`, chỉ chứa `main` và không có gì khác, vì bốn hàm của ledger sống trong tệp dylib. `__stubs` dài 84 byte tại `0x100000658`, gồm bảy stub mười hai byte. `__DATA_CONST` bắt đầu tại `0x100004000` với `__got`, 64 byte, tám ô con trỏ kiểu section `S_NON_LAZY_SYMBOL_POINTERS`, và `__const`, 32 byte, các bảng `fns[]` và `names[]` của `main.c`.

### Một stub, bằng tay

Stub cho `_puts` nằm tại `0x100000694`:

```text
    30 00 00 90    adrp x16, 0x100004000
    10 1e 40 f9    ldr  x16, [x16, #0x38]
    00 02 1f d6    br   x16
```

`0x90000030` là `adrp`. Thanh ghi là năm bit thấp, 16. `immlo` là các bit 30 đến 29, 0. `immhi` là các bit 23 đến 5, 1. Giá trị là `immhi << 2 | immlo = 4`, tính theo trang 4.096 byte, nên trang đích là trang của chỉ thị, `0x100000000`, cộng `0x4000`. `0xf9401e10` là `ldr` với độ lệch không dấu 12 bit nhân với 8: các bit 21 đến 10 là 7, nhân 8 ra `0x38`, nên phép nạp đọc `0x100004038`. `0xd61f0200` là `br x16`. Stub arm64 trong mã nguồn của ld64 chính là `StubAtom` ba chỉ thị này.

Tên nào thuộc về ô nào đến từ bảng ký hiệu gián tiếp. `LC_DYSYMTAB` trỏ tới 15 chỉ số trong bảng ký hiệu. Một section stub nói trong `reserved1` nơi chuỗi chỉ số của nó bắt đầu và trong `reserved2` kích thước mỗi stub là bao nhiêu (12). Một section con trỏ dùng `reserved1` và tám byte cho mỗi ô. `__stubs` bắt đầu tại chỉ số 0 và `__got` tại chỉ số 7, nên stub 5 ánh xạ tới mục bảng ký hiệu 10, `_puts`, và ô 7 của `__got` ánh xạ tới cùng mục đó. `otool -Iv` in ra cả hai chuỗi, và `indirect_table()` tái tạo từng dòng.

### Không gian tên hai mức (two-level namespace)

`nm -m` in ra `(undefined) external _puts (from libSystem)` và `(undefined) external _grade (from libledger)`. Thư viện đến từ chính bản ghi ký hiệu. `nlist.h` định nghĩa `GET_LIBRARY_ORDINAL(n_desc)` là các bit 15 đến 8 của `n_desc`, 1 cho `LC_LOAD_DYLIB` đầu tiên, 2 cho cái thứ hai, `0xfe` cho tra cứu động, `0xff` cho tệp thực thi. `ld(1)`: "Với -two_levelnamespace (mặc định), trình liên kết chỉ tìm ký hiệu trong các dylib có trên dòng lệnh, và ghi lại chúng được tìm thấy trong dylib nào." `nm_lines()` dựng mười hai bản ghi từ `n_type`, `n_sect`, `n_desc` và `n_value`, và bài kiểm tra so sánh đầu ra của nó từng dòng với bản chụp `nm -m`. Hãy liên kết lại với `-Wl,-flat_namespace` và đọc `otool -h` để thấy bit `MH_TWOLEVEL` biến mất.

## Chained fixup, từng byte một

`LC_DYLD_CHAINED_FIXUPS` là một `linkedit_data_command`: `dataoff 0x8000`, `datasize 208`. 208 byte đó theo đúng `fixup-chains.h`.

Header gồm bảy trường 32 bit: `fixups_version 0`, `starts_offset 32`, `imports_offset 80`, `symbols_offset 112`, `imports_count 8`, `imports_format 1` (`DYLD_CHAINED_IMPORT`), `symbols_format 0` (không nén). `llvm-objdump --macho --chained-fixups` in ra bảy giá trị này và bài kiểm tra so sánh chúng.

Tại độ lệch 32 là `dyld_chained_starts_in_image`: `seg_count 4` và bốn độ lệch, mỗi segment một độ lệch, bằng không với các segment không có fixup. Chỉ `__DATA_CONST` có. `dyld_chained_starts_in_segment` của nó đọc là `size 24`, `page_size 0x4000`, `pointer_format 6` (`DYLD_CHAINED_PTR_64_OFFSET`, "đích là độ lệch vm"), `segment_offset 0x4000`, `max_valid_pointer 0`, `page_count 1` và một `page_start` bằng 0. `DYLD_CHAINED_PTR_START_NONE`, `0xffff`, sẽ có nghĩa là một trang không có fixup.

Chuỗi bắt đầu tại độ lệch tệp `0x4000 + 0`. Mỗi từ 64 bit mang hai thứ: cần ghi gì vào đó, và từ kế tiếp ở đâu.

```text
  dyld_chained_ptr_64_bind    ordinal:24  addend:8  reserved:19  next:12  bind:1 = 1
  dyld_chained_ptr_64_rebase  target:36   high8:8   reserved:7   next:12  bind:1 = 0
```

Hãy đọc từ đầu tiên, `0x8010000000000000`. Bit 63 được đặt, đây là một bind. `next` là các bit 62 đến 51, `0x002`, tính theo đơn vị 4 byte, nên fixup kế tiếp cách đó 8 byte. Số thứ tự là 0. Đọc từ thứ mười hai tại `0x4058`, `0x00000000000006db`. Bit 63 xóa, đây là một rebase. `next` là 0, hết chuỗi. Đích là `0x6db`, một độ lệch vm, và địa chỉ nền ảnh `0x100000000` biến nó thành `0x1000006db`, chuỗi "odd" trong `__cstring`. Từ ngay trước đó, `0x00100000000006d6`, rebase `names[0]` tới "even".

Phép duyệt đi qua mười hai từ: tám bind trong `__got` với số thứ tự 0 đến 7, hai bind trong `__const` với số thứ tự 0 (cả hai mục của `fns[]` đều trỏ tới `_grade`), và hai rebase của `names[]`. `chained_fixups()` trả về chúng cùng độ lệch tệp và từ thô, và bài kiểm tra so sánh mười hai cặp `(offset, raw)` với `dyld_info -fixup_chain_details`, thứ in ra `raw: 0x8010000000000000 bind: (next: 002, bindOrdinal: 0x000000)` cho từ đầu tiên.

Bảng import tại độ lệch 80 có tám mục 32 bit: `lib_ordinal:8`, `weak_import:1`, `name_offset:23`, với các tên tại độ lệch 112. Số thứ tự 0 đến 3 là `_grade`, `_grade_label`, `_percent_change`, `_total` từ thư viện 1, còn 4 đến 7 là `___stack_chk_fail`, `___stack_chk_guard`, `_printf`, `_puts` từ thư viện 2. `fixup_rows()` nối hai bảng thành các dòng mà `dyld_info -fixups` in ra, chẳng hạn `__DATA_CONST __got 0x100004038 bind libSystem/_puts`, và bài kiểm tra so sánh cả mười hai dòng.

Vậy "con trỏ hỏng" tại `0x100004038` là import 7. dyld duyệt chuỗi này một lần, lúc nạp, và ghi địa chỉ của `_puts` vào ô. Phiên WWDC22 của Apple diễn đạt như sau: "trong vị trí con trỏ 64 bit trong DATA, một số bit chứa độ lệch tới vị trí fixup kế tiếp. Cũng được đóng gói trong đó là một bit nói fixup này là bind hay rebase." Xcode 13 biến định dạng này thành mặc định cho deployment target macOS 12 hoặc iOS 15, và Xcode 13.3 mở rộng nó tới macOS 11 và iOS 13.4. Không có lazy binding trong định dạng này. Mọi ô đều được bind trước khi `main` chạy.

### Bố cục mà nó thay thế

`ledger_main_nochain` là cùng một liên kết với `-Wl,-no_fixup_chains`. Nó có `LC_DYLD_INFO_ONLY` thay vào đó, với bốn bảng mã hóa theo byte: rebase 8 byte, bind 72, lazy bind 120, export 64. Nó cũng có ba section mà tệp dùng chained fixup không có: `__TEXT,__stub_helper` (108 byte), một `__got` chỉ 16 byte chứa `___stack_chk_guard` và `dyld_stub_binder`, và `__DATA,__la_symbol_ptr` (56 byte, bảy ô). `dyld_info -fixups` liệt kê bảy dòng `lazy-bind` và bảy rebase trỏ mỗi ô lười tới trampoline riêng của nó trong `__stub_helper`. Trampoline đẩy một chỉ số và nhảy tới `dyld_stub_binder`, thứ phân giải tên và ghi vào ô. Đó chính là PLT và GOT của phần trước dưới hình dạng Mach-O: `__la_symbol_ptr` là `.got.plt`, `__stub_helper` là PLT0 cộng `pushq $index`, và `dyld_stub_binder` là `_dl_runtime_resolve`. `code/main.py` báo cáo các độ lệch và section của tệp này và không giải mã các opcode bind; bài thực hành yêu cầu làm việc đó.

### Exports trie

`LC_DYLD_EXPORTS_TRIE` là một cây tiền tố (prefix tree). Mỗi nút là một kích thước terminal uleb128, rồi, nếu khác không, đến các cờ uleb128 và một độ lệch uleb128, rồi một byte số lượng con và, với mỗi con, một cạnh chuỗi và một độ lệch nút uleb128. `exports_trie()` duyệt nó. Trên `libledger.dylib` nó trả về `_percent_change 0x410`, `_grade 0x428`, `_total 0x464`, `_grade_label 0x498`, bốn độ lệch mà `dyld_info -exports` in ra. Trên tệp thực thi nó trả về `__mh_execute_header`, `_fns` và `_main`.

## strip để lại gì

`strip(1)` của Apple nói rằng khi không có tùy chọn nào trên một tệp thực thi được liên kết động, nó hoạt động như `-u -r`: giữ ký hiệu chưa định nghĩa và ký hiệu được tham chiếu động. `-x` loại bỏ ký hiệu cục bộ. `-N` loại bỏ cả bảng ký hiệu và bảng chuỗi. "Với thư viện chia sẻ động, mức strip tối đa thường là -x", vì "chỉ các ký hiệu toàn cục mới được quá trình liên kết động sử dụng".

Quan sát trên các fixture của chúng ta. `strip ledger_main` đưa `LC_SYMTAB` từ 12 xuống 10 bản ghi và loại bỏ `_main`, `_fns` và `_names`. Tám import chưa định nghĩa vẫn ở lại, vì dyld cần tên của chúng để bind, và `__mh_execute_header` vẫn ở lại vì nó là `REFERENCED_DYNAMICALLY`. Bản ghi thứ mười là một stab kiểu `N_OPT` tên `radr://5614542`, thứ mà các công cụ của Apple ghi để bảng không bao giờ rỗng; `nm` không in nó. Chương trình đã strip in ra đúng ba dòng như bản gốc và thoát với mã 0. `LC_FUNCTION_STARTS` vẫn có một điểm bắt đầu, `main`.

`strip libledger.dylib` không tùy chọn đi xa hơn `-x` thường gặp trong trang man: `LC_SYMTAB` có 0 bản ghi và `nm` in ra "no symbols". Exports trie vẫn liệt kê bốn hàm tại cùng các độ lệch, vì dyld bind qua trie chứ không bao giờ qua `LC_SYMTAB`. `LC_FUNCTION_STARTS` vẫn liệt kê bốn điểm bắt đầu. Lab C liên kết một `main.c` mới với tệp dylib đã strip để cho thấy trình sửa liên kết cũng được phục vụ bởi trie.

| Thứ | ELF sau `--strip-all` | Ảnh PE | Mach-O sau `strip` |
|---|---|---|---|
| bảng ký hiệu tĩnh | biến mất | không bao giờ có trong một ảnh | tên cục bộ và tên đã định nghĩa biến mất, import chưa định nghĩa ở lại |
| tên mà trình nạp bind | `.dynsym` và `.dynstr` ở lại | thư mục import ở lại | import ở lại trong `LC_SYMTAB` và trong bảng import chained |
| tên được xuất | `.dynsym` ở lại | thư mục export ở lại | exports trie ở lại |
| điểm bắt đầu hàm | các FDE trong `.eh_frame`, trừ khi dựng không có bảng unwind | `.pdata` cho các hàm không phải lá | `LC_FUNCTION_STARTS` ở lại |
| thông tin gỡ lỗi | `.debug_*` biến mất | trong PDB, không bao giờ trong ảnh | trong dSYM, không bao giờ trong ảnh |
| header section hoặc load command | ở lại trừ khi dùng `--strip-section-headers` | ở lại | ở lại |

## Tìm hàm khi không có ký hiệu

`static-arm64-O2` liên kết `main-arm64-O2.o` và `ledger-arm64-O2.o` thành một tệp thực thi với năm hàm trong `__text`. `nm -n` của tệp chưa strip là chân lý: `_main` tại `0x100000500` (244 byte), `_percent_change` tại `0x1000005f4` (24), `_grade` tại `0x10000060c` (60), `_total` tại `0x100000648` (248), `_grade_label` tại `0x100000740` (72). `static-arm64-O2.stripped` không có ký hiệu `N_SECT` nào bên trong `__text`. `FunctionFinder` chạy bốn phương pháp trên nó và `score()` so sánh từng danh sách với chân lý.

### LC_FUNCTION_STARTS

Lệnh này trỏ tới chín byte trong `__LINKEDIT`: `80 0a f4 01 18 3c f8 01 00`. Định dạng là các delta uleb128, delta đầu tiên tính từ địa chỉ `__TEXT`. `80 0a` là `0x500`, nên điểm bắt đầu đầu tiên là `0x100000500`. `f4 01` là `0xf4`, nên `0x1000005f4`. `18` cho `0x10000060c`, `3c` cho `0x100000648`, `f8 01` cho `0x100000740`, và `00` kết thúc danh sách. Năm trên năm, không có dương tính giả, ở cả `-O0` và `-O2`. Trình sửa liên kết ghi bảng này cho bộ unwinder và trình báo cáo sự cố, và `strip` không đụng tới nó. Ghidra đọc nó trong bộ phân tích "Mach-O Function Starts", `dyld_info -function_starts` in nó ra, và LIEF phơi nó ra dưới tên `function_starts`.

### Quét prologue

Các mẫu điểm bắt đầu AARCH64 của Ghidra bắt đầu bằng `fd 7b bf a9`, tức `stp x29, x30, [sp, #-0x10]!`. Trên các tệp của chúng ta nó tìm được 0 trên 5 ở cả hai mức tối ưu. clang phát ra `sub sp, sp, #N` trước rồi `stp x29, x30, [sp, #M]` với độ lệch dương, nên dạng tiền chỉ số (pre-index) không bao giờ xuất hiện. Một mặt nạ cho `sub sp, sp, #imm`, `(word & 0xff0003ff) == 0xd10003ff`, tìm được 5 trên 5 ở `-O0`, nơi mọi hàm đều có khung (frame), và 1 trên 5 ở `-O2`, nơi `percent_change`, `grade`, `total` và `grade_label` là các hàm lá không có khung nào cả. `percent_change` bắt đầu bằng `cbz w0, ...`. Một phép quét prologue báo cáo những gì trình biên dịch chọn phát ra, và bài 38 đã cho thấy điều đó thường xuyên là không có gì.

Cả hai phép quét đều không tạo ra dương tính giả ở đây, vì chương trình nhỏ. Các mẫu một byte như `55` của `push rbp` trên x86-64 rơi vào bên trong các chỉ thị khác, đó là lý do các tệp mẫu x86-64 của Ghidra ghép một mẫu hậu (post-pattern) như `55 48 89 e5` với một mẫu tiền (pre-pattern) như `ret` hoặc `nop` phải kết thúc hàm trước đó.

### Đích của lời gọi

Mọi `bl` trong `__text` nêu một điểm bắt đầu hàm, vì một `bl` vào giữa một hàm là thứ trình biên dịch không phát ra cho C. Mã hóa là `0x94000000` với độ lệch từ có dấu 26 bit. Lệnh `bl` tại `0x1000005a0` đọc là `3d 00 00 94`: `0x3d` là 61, nhân 4 ra `0xf4`, nên đích là `0x100000694`. Trong `ledger_main` đó là stub cho `_puts`. Trong bản build tĩnh, `call_targets()` thu các đích nằm trong `__text`, bỏ những đích rơi vào `__stubs`, và thêm điểm vào từ `LC_MAIN`, vì không có gì gọi `main`. Năm trên năm ở cả hai mức. Nucleus (Andriesse, Slowinska, Bos, 2017) xây dựng phép phát hiện hàm của nó trên ý tưởng này cho mã do trình biên dịch tạo ra, và Andriesse cùng những người khác đo được vào năm 2016 rằng ranh giới hàm là phần khó của việc dịch ngược, khó hơn cả ranh giới chỉ thị.

## Một chữ ký mang dạng FLIRT

Hex-Rays mô tả FLIRT trong tài liệu của mình: một mẫu (pattern) là "32 byte đầu tiên của một hàm, nơi mọi byte biến thiên được đánh dấu", các byte biến thiên đến từ fixup và tham chiếu bên ngoài, các mẫu sống trong một cây, và ngoài mẫu ra "chúng tôi tính CRC16 của các byte bắt đầu từ vị trí 33 cho tới byte biến thiên đầu tiên" và lưu độ dài đó. Hai hàm có cùng mẫu và cùng CRC được phân biệt bằng một byte đuôi ở một vị trí nơi chúng khác nhau, rồi bằng các tên mà chúng tham chiếu. Một vụ đụng độ mà không gì tách được sẽ "được giải quyết bằng trí tuệ tự nhiên". Các hàm ngắn hơn bốn byte và không có tham chiếu bên ngoài bị loại trừ, và "tệp chữ ký không chứa byte nào từ các thư viện gốc, ngoại trừ tên của các hàm".

`signatures_from_object()` dựng điều đó từ `ledger-arm64-O2.o` và `main-arm64-O2.o`, theo cách FLAIR dựng nó từ các đối tượng của một thư viện. Mỗi bản ghi `relocation_info` bao trùm một từ bốn byte, và những byte đó trở thành biến thiên. Bố cục dòng `.pat`, được tài liệu hóa trong trình phân tích của rizin, là mẫu, độ dài CRC, CRC16, độ dài hàm, `:0000` và tên, cùng `^offset name` cho mỗi tên được tham chiếu:

```text
A00000342800004B890C8052087D091B000DC01AC0035FD6 00 0000 0018 :0000 _percent_change
E8CC8C52C8CCAC72087C289B09FD7FD308FD62930801090B081900511F110071 04 9AAF 003C :0000 _grade ^0000 l_switch.table.grade ^0001 l_switch.table.grade
E8CC8C52C8CCAC72087C289B09FD7FD308FD62930801090B081900511F110071 04 9AAF 0048 :0000 _grade_label ^0000 l_switch.table.grade_label ^0001 l_switch.table.grade_label ^0002 _labels ^0003 _labels
```

`_percent_change` dài 24 byte, nên mẫu của nó là toàn bộ hàm và độ dài CRC là 0. `_grade` dài 60 byte với relocation đầu tiên ở byte 36, nên CRC bao trùm bốn byte. CRC16 là loại mà các trình phân tích `.pat` công khai dùng: đa thức `0x8408`, giá trị khởi đầu `0xffff`, lấy bù, rồi đổi chỗ hai byte. Giá trị của nó cho chuỗi ASCII "123456789" là `0x6e90`, và bài kiểm tra ghim giá trị đó.

`match_signatures()` thử mọi chữ ký tại mọi điểm bắt đầu hàm của bản build đã strip, mẫu trước rồi đến CRC. Ở `-O0` cả năm hàm đều nhận được tên và không có gì đụng độ. Ở `-O2` hai dòng trên đụng độ. `grade_label` đã nội tuyến (inline) `grade`, nên hai hàm dùng chung 36 byte đầu và bốn byte CRC. Cả hai chữ ký đều khớp tại `0x10000060c` và tại `0x100000740`. Phần đuôi tách chúng: tại byte 44 `_grade` có `20` còn `_grade_label` có `28`, tức `ldr w0, [x9, w8, uxtw #2]` so với `ldr x8, [x9, w8, uxtw #3]`, và độ dài là 60 so với 72. Báo cáo ghi lại cả hai vụ đụng độ và byte đã quyết định chúng. Năm trên năm được đặt tên, ở cả hai mức.

Bài kiểm tra `test_object_bytes_equal_linked_bytes_outside_relocated_words` kiểm tra tiền đề: mọi byte không biến thiên của mỗi hàm trong đối tượng bằng byte tại cùng độ lệch trong tệp thực thi đã liên kết, nên trình sửa liên kết chỉ thay đổi các từ đã relocation. `_total` không có relocation và không có byte biến thiên nào cả.

### Các công cụ làm gì với cùng ý tưởng đó

IDA Pro 9.4 cung cấp chữ ký FLIRT theo bộ xử lý và công cụ `sigmake` để dựng chúng; IDA Free chỉ hỗ trợ x86 và x86-64 và dành cho mục đích phi thương mại. Lumina là một máy chủ dùng md5 của hàm làm khóa cho siêu dữ liệu hàm và bỏ qua các hàm dưới 32 byte. Ghidra 12.1.4 (Apache-2.0) có Function ID: một hash đầy đủ trên các mnemonic và chế độ địa chỉ "bền vững với các thay đổi do liên kết" và một hash đặc thù thêm các toán hạng hằng số, được chấm điểm theo từng chỉ thị khớp, với hàm cha và hàm con làm tiêu chí phân xử; các cơ sở dữ liệu đi kèm của nó chỉ bao trùm các thư viện Visual Studio, và bạn tự điền vào từ chính các tệp nhị phân của bạn. Binary Ninja 6.0 Krypton (thương mại, có bản Free) dùng WARP (Apache-2.0): GUID của hàm là một UUIDv5 trên các GUID của các khối cơ bản (basic block), mỗi GUID lại là một UUIDv5 trên các byte của khối sau khi đặt về không "mọi chỉ thị có thể relocation" và bỏ các NOP, với các hàm được gọi, hàm gọi và các hàm kề làm ràng buộc. BinDiff 8 (Apache-2.0) khớp các hàm giữa hai tệp nhị phân theo một thứ tự bước cố định, từ khớp hash qua chỉ số MD của đồ thị luồng tới khớp chuỗi lời gọi, và cân trọng độ tương đồng từ các cạnh, khối, chỉ thị và chỉ số MD của đồ thị luồng đã khớp. Diaphora 3.4.3 (AGPL-3.0, chỉ IDA) bổ sung tích các số nguyên tố nhỏ, nơi mỗi mnemonic ánh xạ tới một số nguyên tố và một hàm là tích của chúng, một dấu vân tay đa tập không phụ thuộc thứ tự. radare2 6.2.4 (LGPL-3.0) có zignature (`zg`, `z/`, `zb`) và đọc các tệp `.sig` của FLIRT bằng `zfs`; rizin 0.9.1 (LGPL-3.0) tạo `.pat` hoặc `.sig` từ một tệp nhị phân đang mở bằng `Fc` và áp dụng một tệp bằng `Fs`.

IDA và Binary Ninja là phần mềm đóng và được mô tả ở đây từ tài liệu của chúng. radare2 và rizin không được cài trên máy này, và các lệnh của chúng được trích từ sách và mã nguồn của chúng. Các công cụ đã chạy trên các fixture này là `clang`, `ld`, `llvm-objdump`, `otool`, `nm`, `strip` và `dyld_info` từ Command Line Tools, cùng LIEF 1.0.0, pyelftools 0.33 và pefile 2024.8.26 thông qua thư viện thăm dò. LIEF đọc được mọi định dạng ở đây, kể cả các đối tượng COFF mà nó đã hỗ trợ từ 0.17.0, và báo cáo mười bind và hai rebase trên `ledger_main`, đúng mười hai fixup. pyelftools chỉ đọc các tệp ELF. pefile từ chối `main-x86_64.obj` với `PEFormatError: 'DOS Header magic not found.'` và đọc được ảnh nhỏ.

## Dựng thử

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries
python3 code/main.py
```

Đầu ra là một báo cáo JSON gồm năm phần. `elf` chứa số lượng relocation của hai đối tượng, kế hoạch liên kết, và phần dynamic, PLT cùng GOT của `tiny-dyn-x86_64`. `coff` chứa các section, relocation, hàm và tên chưa định nghĩa của hai đối tượng. `pe` chứa các header, thư mục, import, export, base relocation và các lời gọi IAT của `tiny-x86_64.exe`. `macho` chứa `ledger_main` với các stub, chained fixup, dòng fixup và export của nó, bố cục cũ của `ledger_main_nochain`, tệp dylib, và hai báo cáo strip. `identification` chứa chân lý, bốn phương pháp cùng điểm số, và các chữ ký cùng những vụ đụng độ của chúng, ở `-O0` và `-O2`.

Hình dạng mong đợi:

```json
{
  "elf": {"linkPlan": {"pltSymbols": ["puts", "printf"], "sizes": {".plt": 48, ".got.plt": 40, ".rela.plt": 48, ".rela.dyn": 48}, "...": "..."}, "tiny-dyn-x86_64": {"...": "..."}},
  "coff": {"main-x86_64.obj": {"...": "..."}},
  "pe": {"imports": [{"dll": "msvcrt.dll", "iat": "0x2040", "...": "..."}], "...": "..."},
  "macho": {"ledger_main": {"flags": "0x200085", "fixupRows": ["__DATA_CONST __got 0x100004000 bind libledger/_grade", "..."], "...": "..."}, "strip": {"...": "..."}},
  "identification": {"O2": {"methods": {"functionStarts": {"recall": "5/5"}, "prologueSub": {"recall": "1/5"}, "...": "..."}, "correctNames": 5}}
}
```

Hãy đọc `code/main.py` theo thứ tự này:

1. `ElfFile` đọc header, section, cả hai bảng ký hiệu và relocation, còn `dynamic_entries()`, `jump_slots()`, `plt_entries()` và `plt0()` đọc ảnh đã liên kết.
2. `plan_dynamic_link()` áp dụng Bảng 4.9 và mục 5.2 cho các bản ghi relocation của các đối tượng có thể relocation.
3. `CoffObject` đọc header tệp, bảng section, các ký hiệu 18 byte cùng bản ghi phụ và các relocation 10 byte.
4. `PeImage` đọc stub MS-DOS, chữ ký PE, optional header, thư mục dữ liệu, section và các thư mục import, export, base relocation, còn `iat_calls()` giải mã `ff 15`.
5. `MachoFile` đọc load command, segment, bản ghi `nlist`, bảng ký hiệu gián tiếp, stub, chained fixup, exports trie và relocation của đối tượng.
6. `FunctionFinder` chạy bốn trình tìm điểm bắt đầu và `score()` so sánh từng cái với chân lý.
7. `signatures_from_object()` và `match_signatures()` dựng và áp dụng các chữ ký mang dạng FLIRT.
8. Các hàm `parse_*` đọc văn bản công cụ đã chụp mà các bài kiểm tra so sánh với.

Các lệnh khác: `python3 code/main.py elf FILE`, `coff FILE`, `pe FILE` và `macho FILE` in một báo cáo. `python3 code/main.py plan OBJECT...` in kế hoạch liên kết cho bất kỳ tập đối tượng ELF nào. `python3 code/main.py functions STRIPPED UNSTRIPPED OBJECT...` chấm điểm các công cụ tìm và các chữ ký trên một cặp bản build khác của riêng bạn.

## Cách dùng

Hãy dùng các trình đọc theo thứ tự này trên một chương trình bạn đã build.

1. Đọc các header và gọi tên định dạng cùng loại: đối tượng có thể relocation, tệp thực thi, hay thư viện chia sẻ. Trình đọc từ chối những gì nó không biết, và sự từ chối đó là thông tin.
2. Liệt kê các import cùng nhà cung cấp của chúng: `DT_NEEDED` và `.dynsym`, thư mục import, hoặc bảng import chained và `LC_LOAD_DYLIB`. Mọi lời gọi tới một tên trong danh sách đó đều rời khỏi ảnh.
3. Lần theo một lời gọi bằng tay tới ô của nó. Ghi lại các byte lời gọi, các byte stub hoặc PLT, địa chỉ ô, từ trong tệp, và điều trình nạp ghi vào đó. Nếu từ trong tệp trông như rác, hãy giải mã nó như một fixup trước khi gọi nó là rác.
4. So sánh bảng ký hiệu với các export và các điểm bắt đầu hàm. Những tên trình nạp cần sẽ sống sót qua `strip`. Những tên chỉ trình gỡ lỗi cần thì không. Hãy nói một tên bị mất thuộc nhóm nào.
5. Trong một bản build đã strip, hãy chạy những công cụ tìm mà bạn có thể chạy và chấm điểm chúng so với bản sinh đôi chưa strip trong lúc bạn còn nó. Ưu tiên các bảng mà trình sửa liên kết đã ghi, `LC_FUNCTION_STARTS`, `.pdata` hoặc `.eh_frame`, hơn là các mẫu byte, và dùng đích của lời gọi để lấp chỗ trống.
6. Dựng chữ ký từ chính các đối tượng của bạn và áp dụng chúng. Ghi lại mọi vụ đụng độ và byte đã tách nó. Một tên mà hai chữ ký cùng nhận là một ẩn số cho tới khi phần đuôi hoặc một tên được tham chiếu quyết định nó.

Hãy giữ văn bản công cụ đã chụp cùng với các tệp. Khi bộ công cụ thay đổi, hãy chụp lại, vì một bản liệt kê đã thay đổi là một fixture đã thay đổi.

## Thực hành tương tác

### Lab A: tự tay dựng PLT

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/code
python3 -q
```

Chạy:

```python
from main import *
elf = load_elf("tiny-dyn-x86_64")
[(e.tag_name, e.text) for e in elf.dynamic_entries()]
elf.plt0()
[(e.symbol, hex(e.address), hex(e.slot), hex(e.slot_initial)) for e in elf.plt_entries()]
[hex(w) for w in elf.got_plt_words()]
```

Trước mỗi lời gọi, hãy tính câu trả lời từ các byte trong văn bản ở trên. Sau đó đổi `IMPORTS` trong `build_tiny_dyn_elf.py` thành ba tên, dựng lại, và dự đoán kích thước mới của `.plt`, `.got.plt` và `.rela.plt` trước khi đọc chúng.

### Lab B: một chained fixup

```python
exe = load_macho("ledger_main")
stub = next(s for s in exe.stubs() if s.symbol == "_puts")
stub.lines()
raw = int.from_bytes(exe.read(stub.slot, 8), "little")
hex(raw), raw >> 63, (raw >> 51) & 0xfff, raw & 0xffffff
[(i.index, i.name, i.library) for i in exe.chained_fixups()["imports"]]
```

Hãy giải mã từ bind trên giấy trước: bit bind, trường `next` theo đơn vị bốn byte, số thứ tự. Sau đó đọc từ cách đó tám byte và xác nhận đó là fixup kế tiếp. Rồi đọc từ cuối cùng của chuỗi tại `0x100004058` và giải thích vì sao `next` của nó bằng không.

### Lab C: strip và liên kết lại

Trong thư mục fixtures, hãy liên kết một chương trình mới với tệp dylib đã strip hoàn toàn:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/code/fixtures
clang -target arm64-apple-macos -O1 main.c -L. -lledger.stripped -Wl,-rpath,@executable_path -o /tmp/relinked
nm /tmp/relinked | grep ' U '
dyld_info -exports libledger.stripped.dylib
```

Việc liên kết thành công với một thư viện có `LC_SYMTAB` rỗng, vì trình sửa liên kết đọc exports trie. Sau đó chạy `python3 ../main.py macho libledger.stripped.dylib` và so sánh `symtab`, `exports` và `functionStarts`. Rồi strip bản build tĩnh với `-N` thay vào đó và xem `dyld_info -function_starts` vẫn in ra gì.

### Lab D: vụ đụng độ

```python
from main import *
stripped = load_macho("static-arm64-O2.stripped")
sigs = signatures_from_object(load_macho("ledger-arm64-O2.o"))
[s.pat_line() for s in sigs]
starts = FunctionFinder(stripped).function_starts()
match_signatures(sigs, stripped, starts)
```

Hãy đọc hai bản ghi đụng độ. Sau đó dựng các chữ ký từ `ledger-arm64-O0.o`, khớp chúng với `static-arm64-O0.stripped`, và giải thích từ các dòng `.pat` vì sao không có đụng độ nào ở `-O0`. Rồi rút ngắn `PATTERN_LENGTH` xuống 16 và đếm xem bao nhiêu hàm đụng độ.

## Bài thực hành

Hãy giải mã các bảng bind cũ và thêm công cụ tìm cho PE.

Yêu cầu:

- Giải mã các luồng opcode rebase, bind và lazy bind của `LC_DYLD_INFO_ONLY` trong `ledger_main_nochain` thành các dòng có segment, section, địa chỉ, kiểu và đích, và làm cho chúng bằng 21 dòng trong văn bản `dyld_info -fixups` đã chụp.
- Thêm một program header `PT_GNU_RELRO` và một `DT_FLAGS` với `DF_BIND_NOW` vào `build_tiny_dyn_elf.py`, đưa `.got.plt` vào trong vùng được bao phủ, và làm cho `llvm-objdump -p` hiển thị header mới. Hãy nói trong README của fixtures phần nào của full RELRO mà việc này tái tạo và phần nào chỉ glibc có thể làm.
- Viết một trình đọc `.pdata` cho một ảnh PE32+ và một công cụ tìm hàm dùng địa chỉ bắt đầu trong `RUNTIME_FUNCTION`. Build một đối tượng bằng `clang -target x86_64-pc-windows-msvc -c` không có `-fno-asynchronous-unwind-tables`, đọc relocation `.pdata` của nó, và nêu những hàm nào của nó là hàm lá mà bảng bỏ qua.
- Viết một bài kiểm tra cho mỗi trình đọc, so sánh với văn bản công cụ đã chụp.

Đạt nghĩa là `python3 code/main.py macho ledger_main_nochain` in ra cùng 21 dòng fixup mà `dyld_info` in ra, tệp ELF nhỏ mang một `PT_GNU_RELRO` mà `llvm-objdump` liệt kê, và công cụ tìm `.pdata` đặt tên cho những hàm nó có thể và liệt kê những hàm lá mà nó không thể.

## Sản phẩm của bài học

Bài học này có `outputs/skill-linking-loading-and-stripped-binaries.md`. Hãy dùng nó để biến một chương trình bạn đã build thành danh sách các import cùng nhà cung cấp của chúng, một lời gọi được lần theo tới ô mà trình nạp điền, một phát biểu về những gì `strip` loại bỏ và những gì còn sống sót, và một phép khôi phục điểm bắt đầu cùng tên hàm có chấm điểm trong một bản build đã strip. Nó đòi hỏi bản sinh đôi chưa strip làm chân lý, một bản liệt kê công cụ đã chụp cho mọi khẳng định, và một bản ghi cho mọi vụ đụng độ.

## Kiểm chứng

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries
python3 code/main.py
python3 code/tests/test_main.py
```

Việc kiểm chứng cần chứng minh:

- phần dynamic của `tiny-dyn-x86_64` khớp với `llvm-objdump -p` theo từng thẻ, và `DT_FLAGS_1` mang `DF_1_PIE`
- hai bản ghi `R_X86_64_JUMP_SLOT` khớp với `llvm-objdump -R` và nêu tên `puts` và `exit`
- PLT0 đẩy GOT+8 và nhảy qua GOT+16, mỗi mục đọc ô của nó và đẩy chỉ số của nó, và mỗi ô chứa địa chỉ của `pushq` của riêng nó
- các section và program header của tệp ELF nhỏ khớp với `llvm-objdump -h -p`
- các bản ghi relocation của hai đối tượng ELF khớp với `llvm-objdump -r`
- kế hoạch liên kết tìm được hai ký hiệu PLT, bốn lời gọi trực tiếp, hai relocation tương đối, và kích thước của ảnh nhỏ
- bảng section COFF, 37 bản ghi ký hiệu kèm bản ghi phụ, và các relocation khớp với `llvm-objdump -h -t -r`, và `/16` phân giải thành `.llvm_addrsig`
- ba bản ghi `REL32` của COFF trong `ledger` nằm tại ba độ lệch `PC32` của ELF
- các header PE, `DllCharacteristics` và thư mục dữ liệu khớp với `llvm-objdump -p`
- thư mục import, các mục hint/name và IAT khớp với `llvm-objdump` và `pefile`, và IAT bằng bảng tra cứu trước khi bind
- thư mục export và base relocation `DIR64` giải mã đúng, và con trỏ sau relocation nêu tên chuỗi "linked by hand"
- `ff 15` tại RVA `0x100b` phân giải tới ô IAT của `puts`
- các cờ Mach-O, 19 tên load command và hai thư viện khớp với `otool`
- bảy stub giải mã tới tám ô `__got` và bảng ký hiệu gián tiếp khớp với `otool -Iv`
- header chained fixup khớp với `llvm-objdump --macho --chained-fixups`
- phép duyệt chuỗi tái tạo cả mười hai từ thô của `dyld_info -fixup_chain_details`
- các dòng fixup và bảng import khớp với `dyld_info -fixups` và `-imports`
- exports trie khớp với `dyld_info -exports` cho tệp dylib và bản sao đã strip của nó
- `nm_lines()` bằng `nm -m` cho tệp thực thi và bản sao đã strip của nó
- `strip` loại bỏ `_main`, `_fns` và `_names`, giữ chín tên và một stab `radr://5614542`, và chương trình đã strip in ra cùng đầu ra
- bố cục cũ có `LC_DYLD_INFO_ONLY`, bảy con trỏ lười, và các rebase trỏ vào `__stub_helper`
- relocation của đối tượng arm64 khớp với `llvm-objdump -r`
- `LC_FUNCTION_STARTS` khôi phục năm trên năm ở cả hai mức và bằng với `nm` và `dyld_info -function_starts`
- phép quét `sub sp` tìm được năm trên năm ở `-O0` và một trên năm ở `-O2`, còn phép quét khung `stp` tìm được không cái nào
- các đích `bl` cộng với điểm vào từ `LC_MAIN` khôi phục năm trên năm
- các chữ ký đặt tên cả năm hàm ở cả hai mức và ghi lại vụ đụng độ `grade` được tách bởi byte 44
- CRC16 của "123456789" là `0x6e90`, và tám byte dưới cặp lệnh nạp GOT của `main` là biến thiên
- mọi byte không biến thiên của đối tượng bằng byte đã liên kết
- bản demo và dữ liệu hình vẽ báo cáo cùng các địa chỉ, và module trang web nhúng cùng dữ liệu đó trong ES5

## Các chế độ hỏng hóc trong thực tế

| Hỏng hóc | Công cụ yếu báo gì | Phân tích phải chứng minh điều gì |
|---|---|---|
| Một `bl` hoặc `call` rơi vào một stub | "gọi một hàm không tên tại 0x694" | các byte stub, ô mà nó nạp, và import mà ô đó bind |
| Một từ GOT đọc từ tệp | "con trỏ hỏng 0x8010000000000007" | bit 63 là bind, `next` là 2, số thứ tự 7 là `_puts` từ thư viện 2 |
| `PLT32` trong một đối tượng | "mọi lời gọi đều đi qua PLT" | ký hiệu đã định nghĩa được rút gọn thành khoảng cách trực tiếp, chỉ những ký hiệu chưa định nghĩa mới có mục |
| Partial RELRO bị đọc như full | "GOT là chỉ đọc" | các ô `.got.plt` sau ba ô dự trữ nằm ngoài `PT_GNU_RELRO` nếu không có `-z now` |
| COFF `REL32` đem so với ELF `PC32` | "bản build Windows có relocation khác" | cùng các độ lệch, số `-4` sống trong addend của ELF và trong trường COFF |
| IAT đọc trước khi nạp | "import trỏ tới chuỗi" | IAT bằng bảng tra cứu cho tới khi trình nạp bind, và các chuỗi là các mục hint/name |
| Một tệp dylib đã strip | "không có ký hiệu, không xuất gì" | exports trie và `LC_FUNCTION_STARTS` liệt kê mọi hàm |
| `nm` trên một tệp thực thi đã strip | "một hàm" | `LC_FUNCTION_STARTS` liệt kê năm điểm bắt đầu, dài chín byte |
| Phép quét prologue ở `-O2` | "một hàm" | bốn hàm lá không có khung, đích của lời gọi và bảng điểm bắt đầu tìm ra chúng |
| Hai hàm dùng chung 36 byte | "grade_label là grade" | byte đuôi tại 44 và các độ dài 60 và 72 tách vụ đụng độ |
| Một công cụ chạy trên bản build của máy khác | các con số trong văn bản này | hãy chụp lại mọi bản liệt kê từ fixture của riêng bạn |

## Quy tắc vận hành

Hãy lần theo mọi lời gọi bên ngoài từ điểm gọi tới ô mà trình nạp điền, và giải mã từ trong ô đó theo đúng định dạng định nghĩa trước khi gọi nó là một địa chỉ. Chỉ strip sau khi bạn đã ghi lại những gì trình nạp vẫn cần. Hãy khôi phục điểm bắt đầu hàm từ các bảng mà trình sửa liên kết đã ghi trước khi quét byte, chấm điểm mọi công cụ tìm so với một bản sinh đôi có ký hiệu, và ghi lại mỗi vụ đụng độ chữ ký cùng byte đã tách nó.

## Đọc thêm

- [System V gABI, chương 5: Program Loading and Dynamic Linking](https://www.sco.com/developers/gabi/latest/ch5.dynamic.html)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement: mục 5.2 và Bảng 4.9](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Drepper, "How To Write Shared Libraries", phiên bản 4.1.2](https://akkadia.org/drepper/dsohowto.pdf)
- [Drepper, "ELF Symbol Versioning"](https://akkadia.org/drepper/symbol-versioning)
- [Jelinek, "Little hardening DSOs/executables against exploits", danh sách binutils, 2004-01-06](https://www.sourceware.org/ml/binutils/2004-01/msg00070.html)
- [Taylor, "Linker relro", 2008](https://www.airs.com/blog/archives/189)
- [binutils commit bd7ab16b: PLT32 cho các lời gọi, 2018-02-13](https://gnu.googlesource.com/binutils-gdb/+/bd7ab16b4537788ad53521c45469a1bdae84ad4a) và [LLVM D43383](https://reviews.llvm.org/D43383)
- [GNU Binutils: strip](https://sourceware.org/binutils/docs/binutils/strip.html) và [llvm-objcopy](https://llvm.org/docs/CommandGuide/llvm-objcopy.html)
- [Microsoft, PE Format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [Tài liệu tham khảo chỉ thị CALL, FF /2](https://www.felixcloutier.com/x86/call)
- [Apple, mach-o/loader.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h) và [mach-o/nlist.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/nlist.h)
- [Apple dyld, mach-o/fixup-chains.h](https://github.com/apple-oss-distributions/dyld/blob/main/include/mach-o/fixup-chains.h)
- [Apple ld64, stub_arm64.hpp](https://github.com/apple-oss-distributions/ld64/blob/main/src/ld/passes/stubs/stub_arm64.hpp)
- [Ghi chú phát hành Xcode 13: chained fixup](https://developer.apple.com/documentation/xcode-release-notes/xcode-13-release-notes) và [phiên WWDC22 110362, "Link fast: Improve build and launch times"](https://developer.apple.com/videos/play/wwdc2022/110362/)
- [strip(1)](https://keith.github.io/xcode-man-pages/strip.1.html), [ld(1)](https://keith.github.io/xcode-man-pages/ld.1.html) và [dyld(1)](https://keith.github.io/xcode-man-pages/dyld.1.html)
- [Hex-Rays, IDA F.L.I.R.T. Technology: In-Depth](https://docs.hex-rays.com/core/flirt/concepts/ida-f.l.i.r.t.-technology-in-depth) và [tổng quan Lumina](https://docs.hex-rays.com/add-ons/lumina/overview)
- [Trợ giúp Ghidra Function ID](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/FunctionID/src/main/help/help/topics/FunctionID/FunctionID.html) và [các mẫu điểm bắt đầu hàm AARCH64](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/AARCH64/data/patterns/AARCH64_LE_patterns.xml)
- [Vector 35, WARP](https://github.com/Vector35/warp) và [hướng dẫn WARP của Binary Ninja](https://docs.binary.ninja/guide/warp.html)
- [Sách hướng dẫn BinDiff](https://www.zynamics.com/bindiff/manual/) và [mã nguồn BinDiff](https://github.com/google/bindiff)
- [Diaphora](https://github.com/joxeankoret/diaphora)
- [rizin pat.c, trình phân tích .pat](https://github.com/rizinorg/rizin/blob/dev/librz/sign/pat.c), [radare2 flirt.c](https://github.com/radareorg/radare2/blob/master/libr/anal/flirt.c) và [sách radare2: Zignatures](https://book.rada.re/signatures/zignatures.html)
- [Andriesse và cộng sự, "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse) và [Andriesse, Slowinska, Bos, "Compiler-Agnostic Function Detection in Binaries" (EuroS&P 2017)](https://danielandriesse.com/papers/eurosp-2017.pdf)
- [Bao và cộng sự, ByteWeight (USENIX Security 2014)](https://www.usenix.org/conference/usenixsecurity14/technical-sessions/presentation/bao) và [Shin, Song, Moazzezi, "Recognizing Functions in Binaries with Neural Networks" (USENIX Security 2015)](https://www.usenix.org/conference/usenixsecurity15/technical-sessions/presentation/shin)
- [Lịch sử thay đổi của LIEF](https://lief.re/doc/latest/changelog.html), [pyelftools](https://github.com/eliben/pyelftools) và [pefile](https://github.com/erocarrera/pefile)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/compiler-idioms-and-optimization) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/recovering-data-and-types)
