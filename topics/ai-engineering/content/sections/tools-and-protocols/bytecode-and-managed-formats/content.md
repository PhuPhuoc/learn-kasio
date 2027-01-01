---
schema: 1
id: bytecode-and-managed-formats
legacyId: phase-13-tools-and-protocols/43-bytecode-and-managed-formats
title: "Vượt ngoài mã gốc: Bytecode Python, JVM, .NET và WebAssembly"
order: 43
numLabel: "43"
durationMin: 150
type: Xây dựng
language: Python, Java, C#, văn bản WebAssembly
prereq: Phase 13 · 32 (ELF từ đầu), 33 (disassembly và luồng điều khiển)
summary: Tệp bytecode là một chương trình cộng với các ghi chú của trình biên
  dịch về chương trình đó, và bài học này xây dựng những bộ đọc cho biết mỗi
  loại container giữ lại những ghi chú nào.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/43-bytecode-and-managed-formats/docs/en.md
---

## Mục tiêu học tập

- Đọc phần header `.pyc` 16 byte theo PEP 552 và giải mã (unmarshal) đối tượng code mà không dùng module `marshal`, cho các tệp được ghi bởi bốn phiên bản trình thông dịch.
- Phân tích tệp class của JVM theo JVMS Chương 4: constant pool, các trường, các phương thức, thuộc tính `Code`, và các bảng mà `javac -g` thêm vào.
- Disassemble các opcode JVM trong `Ledger.class` và đối chứng danh sách lệnh với `javap -c` trên bốn bản build của cùng một nguồn.
- Đọc một module WebAssembly theo từng section, giải mã mọi thân hàm, và đối chứng kết quả với `wasm-objdump -d`.
- Duyệt metadata ECMA-335 của một assembly .NET từ data directory của PE đến các dòng `MethodDef` và CIL của từng phương thức, kiểm tra với thư viện đọc mà ILSpy sử dụng.
- Đo, với một hàm trong năm loại container, những tên, kiểu và cấu trúc điều khiển nào mỗi định dạng giữ lại và những gì nó làm mất.

## Vấn đề

Bạn đã xây dựng `ledger.py` và thấy `ledger.cpython-314.pyc` trong `__pycache__`. Bạn hỏi một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* biết tệp chứa gì. Tác nhân chạy một trình dịch ngược. Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* in ra `Unsupported opcode` và một dòng ghi `# WARNING: Decompyle incomplete`. Tác nhân kết luận rằng tệp đã bị làm rối.

Tệp không hề bị làm rối. Hai byte đầu tiên của nó là `2b 0e`, từ nhỏ-endian 3627. Đó là con số mà CPython 3.14 ghi ra, còn bảng opcode của trình dịch ngược dừng ở 3.13. Công cụ đã lỗi thời. Tác nhân không đọc header nên không thể biết sự khác biệt đó.

Bài 33 đã cho thấy mã gốc làm mất những gì: tên tham số, kiểu, và `switch` bị biến thành jump table. Các container bytecode mất ít hơn, và mỗi loại mất một thứ khác nhau. Một tệp pyc giữ mọi tên biến và không giữ kiểu nào. Một tệp class giữ kiểu và chỉ giữ tên cục bộ khi bạn yêu cầu. Một module Wasm giữ cấu trúc điều khiển và bỏ tên trừ khi có custom section mang chúng. Một assembly .NET giữ tên tham số trong một bảng và để tên biến cục bộ cho một tệp riêng. Bạn không thể đánh giá kết quả của trình dịch ngược trên bất kỳ định dạng nào cho đến khi biết container vốn đã có những ghi chú nào.

Bài học này xây dựng bốn bộ đọc trong thư viện chuẩn của Python. Mỗi bộ đọc container từ byte đầu tiên, liệt kê một hàm, và được kiểm tra với công cụ của chính định dạng đó trên các fixture bạn đã xây dựng. Phần cuối đặt `grade` từ `ledger` cạnh nhau trong cả năm loại container.

![Sơ đồ minh họa](assets/re-43-five-containers.png)

## Header pyc là bốn word

PEP 552 định nghĩa header là bốn word 32-bit. Word đầu tiên là magic number. Word thứ hai là một bit field. Bit 0 được bật nghĩa là tệp dùng hash. Bit 1 được bật nghĩa là `check_source`: trình thông dịch băm mã nguồn khi import và so sánh. Khi bit 0 tắt, word ba và word bốn là mtime của mã nguồn và kích thước mã nguồn. Khi bit 0 bật, chúng chứa một SipHash 64-bit của mã nguồn.

Magic number nằm trong `Include/internal/pycore_magic_number.h`. Quy tắc từ bản 3.11 là Python 3.n bắt đầu từ 2900 + 50n, và mỗi thay đổi bytecode trong một chu kỳ phát hành cộng thêm một. Token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* được lưu là số 16-bit theo sau bởi `\r\n`, nên một tệp pyc mở ở chế độ văn bản sẽ đọc sai magic. Các giá trị cuối cùng là 3495 cho 3.11, 3531 cho 3.12, 3571 cho 3.13, 3627 cho 3.14, và 3666 cho 3.15. Python 3.15.0 được phát hành ngày 2026-10-09 và không được cài trên máy đã xây dựng các fixture này, nên số của nó đến từ tệp header chứ không từ một tệp ở đây.

Các fixture chứa hai tệp pyc cho mỗi trình thông dịch. `compile_pyc.py` ghi chúng bằng `py_compile.compile(..., dfile="ledger.py")` để tên tệp được lưu là `ledger.py` chứ không phải đường dẫn của máy build. Mười sáu byte đầu của các tệp 3.14:

```text
checked-hash   2b 0e 0d 0a  03 00 00 00  c7 16 c7 fc c5 1d 81 01
timestamp      2b 0e 0d 0a  00 00 00 00  8d 60 cf 6a  f1 01 00 00
```

Đọc header timestamp từng word một. `03 00 00 00` hoặc `00 00 00 00` là word cờ. `8d 60 cf 6a` là 0x6acf608d = 1791975565, mtime của `ledger.py` khi tệp được build. `f1 01 00 00` là 497, kích thước mã nguồn. Tệp checked-hash mang cờ 3 và tám byte hash thay vào đó. Bốn trình thông dịch đồng ý với nhau ở mọi thứ trong header ngoại trừ magic word:

| Trình thông dịch | Byte magic | Word | Byte tệp | Byte `grade.co_code` | Lệnh `grade` |
|---|---|---|---|---|---|
| 3.11.14 | `a7 0d 0d 0a` | 3495 | 1054 | 80 | 31 |
| 3.12.12 | `cb 0d 0d 0a` | 3531 | 937 | 62 | 26 |
| 3.13.12 | `f3 0d 0d 0a` | 3571 | 943 | 70 | 26 |
| 3.14.6 | `2b 0e 0d 0a` | 3627 | 965 | 96 | 35 |

`read_pyc_header()` trong `code/main.py` trả về các trường này và suy ra tên phiên bản từ word. `importlib.util.MAGIC_NUMBER` cho cùng bốn byte của trình thông dịch đang chạy. `python3 code/main.py compare` biên dịch mã nguồn với mọi `python3.11` đến `python3.15` tìm thấy trên `PATH`. Với mỗi bản, nó in header mà bộ đọc của chúng ta thấy cạnh những dữ kiện mà trình thông dịch đó báo về chính nó.

## Marshal ghi đối tượng code từng trường một

Byte 16 của mọi fixture là `e3`. Đó là `0x80 | ord('c')`: mã kiểu của marshal cho một đối tượng code với `FLAG_REF` được bật, báo cho bộ đọc ghi nhớ đối tượng để dùng cho các tham chiếu `r` về sau. Tài liệu marshal nói rằng định dạng cố ý không được ghi tài liệu và các đối tượng code không tương thích giữa các phiên bản. Cả hai câu đều đúng, và định dạng vẫn đủ nhỏ để đọc. `Python/marshal.c` liệt kê các mã kiểu: `N` None, `i` một int 32-bit, `s` bytes, `z` và `Z` chuỗi ASCII ngắn, `(` và `)` tuple, `c` đối tượng code, `r` tham chiếu ngược. Các container giữ chỗ tham chiếu trước các đối tượng con, nên bộ đọc cũng làm vậy.

`w_complex_object()` ghi một đối tượng code theo thứ tự cố định. Với 3.11 đến 3.15, thứ tự là `argcount`, `posonlyargcount`, `kwonlyargcount`, `stacksize`, `flags` dưới dạng int 32-bit, rồi `code`, `consts`, `names`, `localsplusnames`, `localspluskinds`, `filename`, `name`, `qualname` dưới dạng đối tượng, rồi `firstlineno`, rồi `linetable` và `exceptiontable`. Giải mã đối tượng code module của tệp 3.14 bằng tay từ byte 17:

```text
00 00 00 00   argcount 0
00 00 00 00   posonlyargcount 0
00 00 00 00   kwonlyargcount 0
01 00 00 00   stacksize 1
00 00 00 00   flags 0
f3 22 00 00 00   type 's' with FLAG_REF, 34 bytes of co_code follow
80 00  52 06  74 00  52 01  17 00  74 01 ...
```

Các byte code là hai byte mỗi lệnh: `80 00` là `RESUME 0`, `52 06` là `LOAD_CONST 6`, `74 00` là `STORE_NAME 0`, và `17 00` là `MAKE_FUNCTION`. Danh sách 3.14 trong các fixture in ra cùng năm câu lệnh ở cấp module. Sau `code` là các hằng số, chứa bốn đối tượng code lồng nhau, và sau chúng là `names`: `('LABELS', 'percent_change', 'grade', 'total', 'grade_label')`.

`Unmarshaller` trong `code/main.py` đọc bố cục này và bố cục cũ hơn mà 3.9 và 3.10 dùng, trong đó `nlocals`, `varnames`, `freevars`, và `cellvars` là các trường riêng. Nó dựng một `CodeObject` với cùng tên thuộc tính như đối tượng thật. `varnames` lọc `localsplusnames` theo bit `CO_FAST_LOCAL` của `localspluskinds`. Với `grade` trong cả bốn tệp, nó trả về `('score', 'bucket')`, `firstlineno` 10, và một `linetable` không rỗng. Bài kiểm tra `test_unmarshaller_agrees_with_the_running_interpreter` so mọi trường với `marshal.loads()` trên tệp mà trình thông dịch đang chạy đã ghi. Ba tệp còn lại thì mã của chúng ta đọc được còn `marshal` dưới trình thông dịch này không đọc được.

## Bốn trình thông dịch, bốn bytecode cho grade

Tài liệu dis mang một cảnh báo trong mọi phiên bản: bytecode là chi tiết cài đặt của CPython và không có bảo đảm nào rằng nó giữ nguyên. Các fixture cho thấy điều đó có nghĩa gì với mười một dòng Python. `python3.1N -m dis ledger.py` được ghi lại cho từng trình thông dịch.

Trong 3.11, `grade` bắt đầu như sau:

```text
 11           2 LOAD_FAST                0 (score)
              4 LOAD_CONST               1 (10)
              6 BINARY_OP                2 (//)
             10 STORE_FAST               1 (bucket)
 12          12 LOAD_FAST                1 (bucket)
             14 LOAD_CONST               2 (9)
             16 COMPARE_OP               5 (>=)
             22 POP_JUMP_FORWARD_IF_FALSE     2 (to 28)
```

`BINARY_OP` nằm ở offset 6 và lệnh tiếp theo ở 10. Hai byte giữa chúng là một cache nội tuyến (inline cache) theo PEP 659, trình thông dịch thích nghi chuyên biệt hóa. `COMPARE_OP` ở 16 được theo sau bởi 22, nên nó sở hữu hai cache. Các cache bị ẩn trừ khi bạn truyền `show_caches=True`. 3.12 thay `LOAD_CONST` cộng `RETURN_VALUE` bằng `RETURN_CONST`, đổi tên lệnh nhảy thành `POP_JUMP_IF_FALSE`, và thu `grade` từ 80 xuống 62 byte. 3.13 in các nhãn `L1` đến `L4` thay vì offset và cho CLI `-C` cho cache và `-O` cho offset. 3.14 lại bỏ `RETURN_CONST`, thêm `LOAD_SMALL_INT` và `LOAD_FAST_BORROW`, và chèn `NOT_TAKEN` sau mỗi lệnh nhảy có điều kiện:

```text
 12         20       LOAD_FAST_BORROW         1 (bucket)
            22       LOAD_SMALL_INT           9
            24       COMPARE_OP             188 (bool(>=))
            26       CACHE                    0 (counter: 0)
            28       POP_JUMP_IF_FALSE        3 (to L1)
            30       CACHE                    0 (counter: 0)
            32       NOT_TAKEN
```

Danh sách `-C -O` cho thấy 13 mục `CACHE` bên trong `grade`: năm sau `BINARY_OP`, một sau mỗi `COMPARE_OP`, một sau mỗi `POP_JUMP_IF_FALSE`. Fixture thích nghi cho thấy cache để làm gì. Sau 200 lời gọi, `dis.dis(grade, adaptive=True)` in `RESUME_CHECK` và `COMPARE_OP_INT` ở nơi danh sách thường có `RESUME` và `COMPARE_OP`, còn `total` cho thấy `FOR_ITER_LIST`, `BINARY_OP_ADD_INT`, và `JUMP_BACKWARD_NO_JIT`. Các dạng chuyên biệt sống trong cùng những byte `co_code`. Một tệp pyc không bao giờ chứa chúng, vì việc chuyên biệt hóa xảy ra trong bộ nhớ.

Đây là lý do các trình dịch ngược có giới hạn phiên bản. uncompyle6 3.9.3 nói rằng nó nhận bytecode từ Python 1.0 đến 3.8. decompyle3 3.9.3 đọc 3.7 và 3.8. xdis 6.3.0, trình disassembler đa phiên bản đứng sau cả hai, đọc đến 3.13. pycdc có bảng opcode đến `python_3_13.cpp` trong tệp build của nó, và với opcode không biết nó in `Unsupported opcode` và đánh dấu kết quả là chưa đầy đủ. PyLingual nhận mọi phiên bản đã phát hành từ 3.6 và dùng các trình thông dịch từ 3.8 đến 3.15 để biên dịch lại và kiểm tra chính kết quả của nó. Với một tệp 3.14, ba công cụ đầu từ chối hoặc thất bại, và chỉ hai công cụ cuối áp dụng được. Hãy đọc magic word trước khi chọn công cụ.

## Tệp class giữ một từ điển của chính nó

JVMS Java SE 25, mục 4.1, cho bố cục là một cấu trúc: `magic`, `minor_version`, `major_version`, `constant_pool_count`, constant pool, `access_flags`, `this_class`, `super_class`, các interface, các trường, các phương thức, các thuộc tính. Magic là `0xCAFEBABE`. Một máy ảo Java SE 25 nhận các phiên bản major từ 45 đến 69, và minor 65535 đánh dấu một tệp tính năng xem trước. Mười byte đầu của `Ledger-g.class` là `ca fe ba be 00 00 00 41 00 5e`: major 65 là Java 21, và `0x5e` = 94 là số đếm constant pool. `Ledger-jdk25.class`, được javac 25.0.2 build từ cùng mã nguồn, bắt đầu bằng `ca fe ba be 00 00 00 45`: major 69.

Constant pool là nơi tệp class giữ từ điển của chính nó. Mục `#13` trong bản `-g` là một `Methodref` trỏ tới class `#8` và name-and-type `#14`. Đi theo các chỉ số sẽ ra `Ledger.grade:(I)I`, đúng thứ mà `javap -v` in sau `//`. Descriptor `(I)I` là một tham số `int` và một kết quả `int`. `([I)I` trên `total` nói tham số là một mảng `int`. Mọi phương thức, trường, và class mà mã chạm tới đều có một mục như vậy, và bộ xác minh ở mục 4.10 từ chối tệp nào có các lệnh không khớp với chúng. Lớp `ClassFile` trong `code/main.py` đọc tất cả 17 thẻ constant từ bảng 4.4 và xử lý một `Long` hoặc `Double` như hai slot. Nó báo lỗi với một thẻ lạ và với các byte sau thuộc tính cuối cùng.

Các thuộc tính gắn với class, từng trường, từng phương thức, và chính thuộc tính `Code`. JVMS nói máy ảo phải bỏ qua các thuộc tính nó không biết, đó là lý do các bảng debug có thể được thêm hoặc bỏ mà không thay đổi thân phương thức. Sổ tay javac nói rằng `-g` tạo mọi thông tin debug kể cả biến cục bộ, mặc định chỉ tạo số dòng và tệp nguồn, và `-g:none` không tạo gì cả. Ba bản build đo điều đó:

| Bản build | Byte | Số đếm constant pool | `LineNumberTable` | `LocalVariableTable` | `SourceFile` | Byte code của `grade` |
|---|---|---|---|---|---|---|
| `javac -g` | 1832 | 94 | 7 phương thức | 6 phương thức | có | 50 |
| `javac` | 1581 | 82 | 7 phương thức | không | có | 50 |
| `javac -g:none` | 1404 | 79 | không | không | không | 50 |

50 byte code của `grade` giống hệt nhau trong cả ba tệp, và bài kiểm tra kiểm tra điều đó. Những gì `-g` thêm cho `grade` là một dòng `LocalVariableTable`: bắt đầu 0, độ dài 50, slot 0, tên `score`, descriptor `I`. Không có nó, trình dịch ngược thấy slot 0 kiểu `int` và phải tự bịa một cái tên. `StackMapTable` có mặt trong mọi bản build vì bộ xác minh cần nó, và thuộc tính `BootstrapMethods` có mặt vì `main` nối chuỗi thông qua `invokedynamic`.

## Giải mã tableswitch bằng tay

Chương 6 của JVMS định nghĩa mỗi lệnh là một byte opcode và các toán hạng mà opcode đó nêu tên. Các offset nhánh là giá trị có dấu 16-bit tương đối theo địa chỉ của opcode nhánh, khác với x86-64 nơi độ dịch tương đối theo lệnh tiếp theo. `tableswitch` và `lookupswitch` bắt đầu bằng từ không đến ba byte đệm để các toán hạng 32-bit của chúng bắt đầu ở địa chỉ là bội của bốn.

Các byte của `grade` từ pc 4 trong `Ledger-g.class`:

```text
aa                 tableswitch at pc 4
00 00 00           padding to pc 8
00 00 00 2c        default: 4 + 44 = 48
00 00 00 06        low 6
00 00 00 0a        high 10
00 00 00 2a        case 6:  4 + 42 = 46
00 00 00 28        case 7:  4 + 40 = 44
00 00 00 26        case 8:  4 + 38 = 42
00 00 00 24        case 9:  4 + 36 = 40
00 00 00 24        case 10: 4 + 36 = 40
```

Ba mươi sáu byte, một lệnh, và toàn bộ `switch (score / 10)` với ca chung cho 9 và 10. Bản build mã gốc của cùng `switch` trong bài 33 cần một phép kiểm tra biên, một `lea`, một `movslq`, một `add`, một nhảy gián tiếp, và năm relocation ở một section khác. Ở đây các đích nằm trong lệnh, và cả việc chúng thuộc về nhau cũng vậy.

`disassemble_jvm()` bao quát tất cả 202 opcode đã định nghĩa với độ rộng toán hạng của chúng, tuân theo quy tắc đệm, và hiển thị toán hạng theo cách `javap` làm. `compare_with_javap()` phân tích văn bản `javap -c -p` đã ghi lại, kể cả khối `tableswitch` nhiều dòng, và kiểm tra offset, mnemonic, và toán hạng cho từng lệnh. Cả bốn bản build đồng ý trên 108 trong 108 lệnh. Bài kiểm tra `test_branch_offsets_are_relative_to_the_branch_instruction` kiểm tra `ifne` ở pc 1 nhảy tới 6, `if_icmpge` ở 13 nhảy tới 33, và `goto` ở 30 nhảy ngược về 10.

radare2 6.2.4, được build từ mã nguồn cho các bài học này, đọc cùng tệp đó. `rabin2 -I` báo `arch java`, `lang java 21`, `linenum true`, và `lsyms true`, đó là cách nó đọc phiên bản và hai bảng debug. `pd 14 @ sym.Ledger.grade` in `tableswitch` với các mũi tên tới năm đích của nó. Nó cũng in `Unable to parse code attribute: 2` trên tệp này, đó là một hạn chế mà chính công cụ nói rõ và là lý do giữ `javap` làm chuẩn đối chứng. Các trình dịch ngược cho định dạng này đã chín muồi so với Python. CFR 0.152 dùng giấy phép MIT. Procyon 0.6.0 và Vineflower 1.12.0 dùng Apache-2.0, và Vineflower là một bản fork của Fernflower hỗ trợ Java 21. Bản thân Fernflower nằm trong kho IntelliJ Community. JADX 1.5.6 bao quát định dạng DEX của Android, và JD-GUI có bản phát hành cuối vào năm 2019. Harrand, Soto-Valero, Monperrus, và Baudry đã đo tám trong số chúng vào năm 2020. Công cụ tốt nhất tạo ra kết quả đúng cú pháp cho 84 phần trăm số class và kết quả tương đương ngữ nghĩa cho 78 phần trăm. Trình siêu dịch ngược (meta-decompiler) của họ thu hồi được 37,6 phần trăm số class mà không công cụ đơn lẻ nào xử lý được. Kiểu, tên, và ngăn xếp đã xác minh làm cho định dạng có thể dịch ngược. Chúng không làm cho bất kỳ một trình dịch ngược nào trở nên hoàn chỉnh.

## Một module Wasm là một danh sách các section

Đặc tả lõi định nghĩa một module là phần mở đầu `00 61 73 6d 01 00 00 00`, chuỗi `\0asm` và phiên bản 1, theo sau bởi các section. Mỗi section là một byte id, một kích thước `u32` theo LEB128, và nội dung của nó. Id 1 đến 13 là các section đã biết, mỗi loại nhiều nhất một lần và theo thứ tự. Id 0 là custom section có tên, được phép ở bất kỳ đâu. Mọi số nguyên đều là LEB128, nên `e4 00` là 100 và `80 08` là 1024. `wasm-objdump -h` trên `ledger.wasm` liệt kê bảy section, và `WasmModule` tìm thấy cùng bảy section với cùng offset payload:

| Section | Payload | Số lượng | Nội dung giữ cho ledger |
|---|---|---|---|
| Type | 10 đến 26 | 3 | `(i32) -> nil`, `(i32, i32) -> i32`, `(i32) -> i32` |
| Import | 28 đến 39 | 1 | `env.log` với kiểu 0 |
| Function | 41 đến 46 | 4 | chỉ số kiểu cho từng hàm được định nghĩa |
| Memory | 48 đến 51 | 1 | một page, không có tối đa |
| Export | 53 đến 110 | 5 | `memory` và bốn tên hàm |
| Code | 113 đến 271 | 4 | thân hàm dài 23, 63, 44, và 23 byte |
| Data | 273 đến 290 | 1 | `F\0D\0C\0B\0A\0` tại offset 1024 |

Việc tách giữa section Function và Code tồn tại để trình duyệt có thể bắt đầu biên dịch trước khi toàn bộ tệp đến. Mỗi mục code là một kích thước, một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* khai báo cục bộ, và một biểu thức. Với `grade`, vector cục bộ là `01 7f`: một nhóm gồm một `i32`. Đó là `bucket`, có kiểu và không có tên.

Luồng điều khiển được cấu trúc hóa theo cách xây dựng. Đặc tả nói rằng các nhánh chỉ có thể nhắm tới các cấu trúc `block`, `loop`, hoặc `if` bao quanh. Nhãn được đánh chỉ số theo độ lồng nhau. `br_table` thực hiện một nhánh gián tiếp qua một toán hạng đánh chỉ số vào danh sách nhãn. Giải mã `switch` của `grade` tại offset tệp `0xa3`:

```text
0e                  br_table
0b                  11 labels follow
04 04 04 04 04 04   buckets 0 to 5: label 4, the outermost block, returns 0
03 02 01 00         buckets 6, 7, 8, 9: labels 3, 2, 1, 0
00                  bucket 10: label 0, shared with 9
04                  default label 4
```

Mỗi nhãn là một độ sâu. Nhãn 0 là `block` trong cùng, và mã sau `end` của nó là `i32.const 4` theo sau bởi `br 4` ra khỏi block kết quả. Sáu lệnh `block` trước bảng, mười một nhãn, và năm lệnh `br` sau nó là toàn bộ `switch`, và bộ xác minh từ chối mọi nhánh thoát ra khỏi cấu trúc. `disassemble_wasm()` theo dõi độ sâu để danh sách thụt lề như `wasm-objdump`, bao quát mọi opcode một byte từ `unreachable` đến `i64.extend32_s`, và khớp với `wasm-objdump -d` đã ghi lại trên 77 trong 77 lệnh cho cả hai bản build.

Tên là thứ duy nhất mà một module thuần bỏ đi. `wasm-objdump` vẫn in `<grade>` vì section Export ánh xạ chuỗi đó tới chỉ số hàm 2, và bộ đọc cũng làm vậy. Tên cục bộ không tồn tại ở đâu trong tệp 290 byte. `wat2wasm --debug-names` thêm một custom section tên `name` với các subsection cho tên module, tên hàm, và tên cục bộ. Tệp lớn lên thành 425 byte. Bộ đọc tìm thấy `{0: 'score', 1: 'bucket'}` cho hàm 2 và `{0: 'values', 1: 'count', 2: 'sum', 3: 'i'}` cho hàm 3. `wasm-strip` lại xóa section đó. Kho tool-conventions mô tả thêm hai vật mang khác. DWARF có thể được nhúng dưới dạng các custom section `.debug_*`. Một custom section `sourceMappingURL` có thể trỏ tới một source map có số cột là offset byte trong tệp nhị phân.

Bộ công cụ đã thay đổi trong năm 2026. wabt 1.0.42, phát hành ngày 2026-09-15, đã bỏ `wasm-decompile`, và bản build Homebrew trên máy này có đúng mười một công cụ còn lại. wasm-tools 1.261.0 cung cấp `print`, `objdump`, và `demangle`. Binaryen version_133 cung cấp `wasm-dis`. radare2 6.2.4 cũng đọc module này. `rabin2 -I` của nó nói `arch wasm`. Ký hiệu của nó cho `grade` bắt đầu ở `0x8e`, nơi vector cục bộ bắt đầu, trong khi `wasm-objdump` gắn nhãn hàm ở `0x8b`, nơi trường kích thước của nó bắt đầu. Danh sách của nó dùng các mnemonic cũ hơn `get_local`, `set_local`, và `brtable 11 4 4 ...` với số lượng nhãn được in ra. Các byte giống nhau trong cả ba công cụ và cách viết thì khác, nên một phép so sánh phải nêu tên công cụ mà nó được ghi lại cùng. Nghiên cứu cho bài học này không tìm thấy module xử lý WebAssembly nào trong thư mục bộ xử lý của Ghidra, và danh sách đó không được đọc đầy đủ. Plugin ghidra-wasm-plugin bên thứ ba v2.4.0 nhắm tới Ghidra 12.0. Bản thân đặc tả là một tài liệu đang sống. Trang W3C cho `wasm-core-2` là một Bản nháp Đề xuất Ứng viên ngày 13 tháng 10 năm 2026 có phần tóm tắt mô tả bản phát hành 3.0, và bản nháp của các biên tập viên mang cùng ngày đó.

## Metadata ECMA-335 là cơ sở dữ liệu của chính chương trình

Một assembly .NET là một tệp PE. `LedgerNet.dll` bắt đầu bằng `MZ`, có ba section tên `.text`, `.rsrc`, và `.reloc`, và khai báo máy `0x14c` vì trình biên dịch phát mã trung lập nền tảng. Data directory 14 của optional header, CLR Runtime Header, trỏ tới RVA `0x2008`. ECMA-335 II.25.3.3 định nghĩa 72 byte ở đó:

```text
48 00 00 00   Cb 72
02 00 05 00   MajorRuntimeVersion 2, MinorRuntimeVersion 5
78 21 00 00   MetaData RVA 0x2178
84 07 00 00   MetaData size 1924
01 00 00 00   Flags: COMIMAGE_FLAGS_ILONLY
05 00 00 06   EntryPointToken 0x06000005, MethodDef row 5, which is Main
```

Gốc metadata tại RVA `0x2178` bắt đầu bằng chữ ký `42 53 4a 42`, đọc là `BSJB`, rồi phiên bản 1.1 và chuỗi `v4.0.30319`. Năm stream header theo sau: `#~` ở offset `0x6c`, rồi `#Strings`, `#US`, `#GUID`, và `#Blob`. II.24.2 nói mỗi loại stream xuất hiện nhiều nhất một lần. Stream `#~` bắt đầu bằng một byte `HeapSizes`, ở đây bằng không, nên mọi chỉ số chuỗi, GUID, và blob rộng hai byte, và một mặt nạ `Valid` 64-bit nêu tên các bảng có mặt. Mười bốn bit được bật:

| Bảng | Id | Dòng | Kích thước dòng | Các dòng nói gì |
|---|---|---|---|---|
| Module | 0x00 | 1 | 10 | tên module và GUID của nó |
| TypeRef | 0x01 | 21 | 6 | `System.Object`, `System.Console`, và 19 cái nữa |
| TypeDef | 0x02 | 4 | 14 | `<Module>`, `Ledger`, và hai helper của trình biên dịch |
| Field | 0x04 | 2 | 6 | `Labels` và một bộ khởi tạo mảng tĩnh |
| MethodDef | 0x06 | 6 | 14 | năm phương thức và `.cctor` |
| Param | 0x08 | 5 | 6 | `before`, `after`, `score`, `values`, `score` |
| MemberRef | 0x0a | 16 | 6 | 12 hàm dựng attribute và 4 phương thức mà `Main` gọi |
| CustomAttribute | 0x0c | 12 | 6 | các attribute mà trình biên dịch và SDK thêm vào |
| StandAloneSig | 0x11 | 3 | 2 | ba chữ ký biến cục bộ |
| Assembly, AssemblyRef, ClassLayout, FieldRva, NestedClass | | 1, 2, 1, 1, 1 | | danh tính, tham chiếu, bố cục |

Kích thước dòng không được lưu ở đâu cả. II.22 cho mỗi cột một loại, và II.24.2.6 cho quy tắc kích thước. Một chỉ số heap rộng hai hoặc bốn byte theo `HeapSizes`. Một chỉ số bảng đơn giản rộng hai byte khi bảng đó có ít hơn 65536 dòng. Một chỉ số có mã (coded index) có thể trỏ vào n bảng với b bit tag rộng hai byte khi mọi bảng trong số đó có ít hơn 2^(16-b) dòng. `CliAssembly` tính 14 kích thước dòng từ các quy tắc này và số đếm dòng. Bản dump System.Reflection.Metadata trong các fixture báo cùng kích thước và cùng offset bảng, đó là cách bài kiểm tra chứng minh phép tính.

III.1.9 định nghĩa token: byte cao là bảng, ba byte thấp là dòng đánh số từ 1. `0x06000002` là dòng 2 của `MethodDef`. Dòng đó có RVA `0x2060`, tên `Grade`, và một blob chữ ký `00 01 08 08`: quy ước gọi mặc định, một tham số, trả về `int32`, tham số `int32`. `ParamList` của nó trỏ tới dòng 3 của `Param`, có tên là `score`. Bảng Param là lý do ILSpy có thể in `Grade(int score)` từ một bản build release đã bị lược bỏ. Tại RVA `0x2060`, thân phương thức bắt đầu bằng một fat header:

```text
13 30         flags 0x13: fat, init locals; size 3 dwords
02 00         MaxStack 2
2d 00 00 00   CodeSize 45
01 00 00 11   LocalVarSigTok 0x11000001
```

Dòng 1 của `StandAloneSig` giữ `07 01 08`: `LOCAL_SIG`, một cục bộ, `int32`. Cục bộ đó có kiểu và không có tên. ECMA-335 giữ tên cục bộ trong định dạng trao đổi debug của Partition V, và .NET SDK ghi chúng vào một PDB. Fixture này được build với `DebugType` none, nên không bảng nào và không tệp nào mang tên `bucket`. `PercentChange` có một tiny header thay vào đó: byte đầu `3a` của nó là `0x0e << 2 | 2`, một thân 14 byte không có biến cục bộ và ngăn xếp mặc định là 8.

45 byte code của `Grade` giải mã bằng bảng opcode của Partition III. `switch` là opcode `0x45` theo sau bởi một số đếm `u32` và chừng đó đích `int32` tương đối theo lệnh sau bảng:

```text
IL_0000: 02           ldarg.0
IL_0001: 1f 0a        ldc.i4.s 10
IL_0003: 5b           div
IL_0004: 0a           stloc.0
IL_0005: 06           ldloc.0
IL_0006: 1c           ldc.i4.6
IL_0007: 59           sub
IL_0008: 45 05 00 00 00 08 00 00 00 06 00 00 00 04 00 00 00 02 00 00 00 02 00 00 00
                      switch (IL_0029, IL_0027, IL_0025, IL_0023, IL_0023)
IL_0021: 2b 08        br.s IL_002b
IL_0023: 1a 2a        ldc.i4.4, ret
```

Trình biên dịch đã trừ 6 trước `switch`, nên ca 6 là đích đầu tiên. `disassemble_cil()` hiển thị token thông qua các bảng: `ldsfld Labels`, `call Grade`, `call System.Console::WriteLine`, và `ldstr ' '` từ heap `#US`. Chuẩn đối chứng cho tất cả những điều này là `MetaDump`, một chương trình C# ngắn trong các fixture được xây dựng trên `System.Reflection.Metadata`, thư viện bên trong ILSpy. Nó in số đếm dòng, kích thước và offset của mọi bảng, RVA, chữ ký, tên tham số và byte IL của mọi phương thức, và 226 trường của `System.Reflection.Emit.OpCodes`. `compare_with_metadump()` đồng ý trên cả 246 phép kiểm tra. Bảng runtime có 218 opcode cộng tám placeholder `prefix`. Bảng của bài học có 219 mục vì nó bao gồm `no.` từ III.2.2, thứ mà bảng Emit chưa bao giờ có.

Công cụ cho định dạng này: ILSpy 11.0 (MIT, phát hành 2026-08-12) chạy trên macOS thông qua bản desktop Avalonia của nó. `ilspycmd` 11.1.0.9782 in IL với `-il` và chọn một phương thức theo token với `-m 0x06000002`. dnSpyEx 6.6.0 tiếp nối dnSpy chỉ trên Windows. Trình disassembler IL `ildasm` được phát hành dưới dạng gói NuGet chứ không nằm trong SDK. radare2 6.2.4 cũng đọc metadata: `rabin2 -I` nói `arch cil` và `class PE32`, và `is` liệt kê `Ledger.Grade(int:score):int` với tên tham số và cả hai kiểu lấy từ bảng Param và bảng chữ ký. Nó không có trình disassembler CIL trong bản build này. Fixture này được build với .NET SDK 8.0.205 vì đó là SDK được cài trên máy build. .NET 10 đã là bản hiện hành từ 2025-11-11 và ghi ra cùng các cấu trúc ECMA-335.

## Mỗi container giữ lại gì

Đặt `grade` từ cả năm container vào một bảng. Mỗi dòng đến từ `python3 code/main.py keeps`, chạy các bộ đọc trên các fixture:

| Container | Byte thân hàm | Tên hàm | Tên tham số | Kiểu tham số và trả về | Tên cục bộ | Số dòng | Luồng điều khiển |
|---|---|---|---|---|---|---|---|
| Đối tượng ELF, clang -O0 | 118 | `grade` trong `.symtab` | không | không | không | không, không có section `.debug_*` | 5 nhảy và 1 nhảy gián tiếp qua bảng relocation |
| CPython 3.14 pyc | 96 | `co_qualname` | `score` | không | `bucket` | `co_linetable`, dòng đầu 10 | 4 cặp compare và `POP_JUMP_IF_FALSE` |
| JVM class, `javac -g` | 50 | constant pool | `score` trong `LocalVariableTable` | `(I)I` | không ngoài tham số | `LineNumberTable`, 6 dòng | 1 `tableswitch` |
| WebAssembly | 63 | section Export | chỉ khi có name section | `(i32) -> i32` | chỉ khi có name section | không | 6 block lồng nhau, 1 `br_table`, 4 `br` |
| Assembly .NET | 45 | `MethodDef` | `score` trong `Param` | `static int32(int32)` | không, chỉ có kiểu trong `StandAloneSig` | không nếu không có PDB | 1 `switch`, 1 `br.s` |

Bảng này giải thích các kết quả dịch ngược mà bạn sẽ thấy. Bài 34 đã so `int total(const int *, int)` với `int total(long param_1, uint param_2)` mà Ghidra suy ra từ mã gốc, vì mã gốc không giữ cột nào trong số này. Một tệp pyc giữ mọi tên và không giữ kiểu nào, và luồng điều khiển của nó là các lệnh nhảy có hình dạng thay đổi mỗi bản phát hành, nên các trình dịch ngược Python vỡ theo từng phiên bản và thu hồi được tên miễn phí. Một tệp class giữ kiểu và ngăn xếp đã xác minh, giữ tên khi `-g` bật, và biểu diễn `switch` thành một lệnh. Một module Wasm giữ cấu trúc theo cách xây dựng, nên `wasm2wat` là một vòng tròn hai chiều không mất mát và thứ duy nhất mất là tên. Một assembly .NET giữ mô tả đầy đủ nhất, vì các bảng metadata là chuẩn tắc, và vẫn cần một PDB cho tên của biến cục bộ.

Bảng này cho bạn biết trình dịch ngược đã có gì để làm việc, và trong các kết quả của nó, cái nào chép một dữ kiện được lưu và cái nào suy ra. Một tên tham số trong kết quả ILSpy là một bản chép. Một tên cục bộ trong cùng kết quả là một suy luận trừ khi có PDB. Bài 35 ghi nhận sự khác biệt đó như thẩm quyền của từng khẳng định.

## Xây dựng

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats
python3 code/main.py
```

Kết quả là một báo cáo JSON. Với mỗi tệp pyc, nó cho cả hai header, kích thước tệp và `grade`, số lệnh và tên opcode từ danh sách đã ghi lại, và liệu trình thông dịch đang chạy có đọc được nó không. Với mỗi bản build class, nó cho phiên bản, kích thước, số lượng bảng debug, và sự đồng thuận với `javap`. Với mỗi bản build Wasm, nó cho các section, kiểu, hàm, nội dung name section, và sự đồng thuận với `wasm-objdump`. Với assembly, nó cho CLI header, các stream, số dòng của bảng, các phương thức, và sự đồng thuận với System.Reflection.Metadata. Nó kết thúc bằng bảng keeps và danh sách các trình thông dịch tìm thấy trên `PATH`.

Đọc `code/main.py` theo thứ tự này:

1. `Reader` giữ con trỏ và độ rộng số nguyên. `uleb()` và `sleb()` là các bộ đọc LEB128 mà Wasm và blob heap của .NET cần.
2. `read_pyc_header()`, `Unmarshaller`, và `PycFile` đọc một tệp pyc. `parse_dis_text()` đọc các danh sách `dis` đã ghi lại để phép so sánh đa phiên bản không cần bốn trình thông dịch lúc kiểm thử.
3. `ClassFile` đọc tệp class và `disassemble_jvm()` giải mã code của nó. `parse_javap_code()` và `compare_with_javap()` là phép kiểm tra chuẩn đối chứng.
4. `WasmModule` đọc các section và `disassemble_wasm()` giải mã một biểu thức cùng độ sâu của nó. `compare_with_wasm_objdump()` là phép kiểm tra chuẩn đối chứng.
5. `CliAssembly` duyệt PE, CLI header, gốc metadata, các stream, và các bảng. `TABLE_SCHEMAS` và `CODED_INDEXES` là II.22 và II.24.2.6 dưới dạng dữ liệu. `disassemble_cil()` giải mã một thân hàm và `compare_with_metadump()` kiểm tra nó.
6. `NativeObject` đọc phần ELF vừa đủ để liệt kê ký hiệu hàm và lấy danh sách của bài 33 làm văn bản. `what_each_keeps()` và `figure_data()` dựng phép so sánh.

Có thêm năm lệnh nữa. `python3 code/main.py pyc FILE`, `class FILE`, `wasm FILE`, và `dll FILE` in cấu trúc và danh sách của mọi hàm trong tệp bạn đưa cho chúng. `python3 code/main.py compare` biên dịch `ledger.py` với mọi trình thông dịch trên `PATH` và in những gì mỗi bản đã ghi.

## Sử dụng

Dùng các bộ đọc theo thứ tự này trên một container bạn đã build.

1. Đọc các byte đầu tiên và nêu tên định dạng. Hai byte rồi `0d 0a` là pyc, `ca fe ba be` là tệp class, `00 61 73 6d` là module, `4d 5a` với data directory 14 được đặt là assembly.
2. Đọc header và ghi lại phiên bản nhà sản xuất mà nó nêu. Với pyc đó là magic word, với tệp class là phiên bản major, với assembly là các chuỗi phiên bản runtime và metadata.
3. Kiểm tra mọi trình dịch ngược bạn định chạy với phiên bản đó trước khi chạy. Ghi lại giới hạn và nơi công cụ ghi tài liệu về nó.
4. Chạy bộ đọc và công cụ của chính định dạng trên cùng tệp rồi so sánh từng dòng. Một sự khác nhau là lỗi trong bộ đọc hoặc một thay đổi trong công cụ, và phải hiểu một trong hai trước khi danh sách trở thành bằng chứng.
5. Điền bảng keeps cho hàm bạn quan tâm. Đánh dấu mỗi dữ kiện là được giữ hay bị mất và nêu tên bảng, thuộc tính, hoặc section mà nó đến từ.
6. Chỉ khi đó mới đọc kết quả của trình dịch ngược. Đánh dấu mỗi tên và kiểu trong đó là bản chép của một dữ kiện được giữ hay là một suy luận.

Hãy giữ các tệp văn bản chuẩn đối chứng cùng với các container. Khi một phiên bản trình thông dịch, JDK, SDK, hoặc wabt thay đổi, hãy build lại bằng `build_fixtures.sh` và ghi lại lần nữa, vì một danh sách đã thay đổi là một fixture đã thay đổi.

## Phòng thí nghiệm tương tác

### Lab A: đọc header, rồi đến đối tượng code

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats/code
python3 -q
```

Chạy:

```python
from main import *
pyc = load_pyc("ledger.cpython-311.pyc")
pyc.header.to_dict()
pyc.module.names
pyc.functions()["grade"].varnames
len(pyc.functions()["grade"].code)
```

Ghi lại magic word trước lời gọi đầu tiên. Rồi tải `ledger.cpython-314.pyc` và so sánh hai độ dài `code`. Rồi thử `import marshal; marshal.loads(pyc.data[16:])` trên tệp 3.11 dưới trình thông dịch của bạn và đọc thông báo lỗi.

### Lab B: chuỗi constant pool

```python
cls = load_class("Ledger-g.class")
cls.constant(13)
cls.constant(14)
cls.describe_constant(13)
[row["text"] for row in jvm_listing(cls, "grade")]
```

Lần theo `#13` tới `#8` và `#14`, rồi tới các mục `Utf8`, bằng tay trước khi bạn gọi `describe_constant`. Rồi tải `Ledger-gnone.class` và gọi `cls.method("grade").attribute_names()` trên cả hai. Mảng `Code` giống nhau, các thuộc tính thì không.

### Lab C: độ sâu và nhãn

```python
module = load_wasm("ledger.wasm")
[(row["depth"], row["text"]) for row in wasm_listing(module, "grade")]
module.function_name(2)
load_wasm("ledger-names.wasm").names["locals"][2]
```

Tìm dòng `br_table` và đọc độ sâu của nó. Đếm các dòng `end` sau nó và khớp từng dòng với một số nhãn trong bảng. Rồi mở `ledger.wat` và tìm `block $six` mà nhãn 3 nêu tên.

### Lab D: từ token đến byte

```python
asm = load_assembly("LedgerNet.dll")
asm.method("Grade")
body = asm.method_body(asm.method("Grade")["RVA"])
body.fat, body.max_stack, body.code_size, hex(body.local_signature_token)
asm.token_text(0x11000001)
[row["text"] for row in cil_listing(asm, "GradeLabel")]
```

Tính offset tệp của RVA `0x2060` từ header section `.text` bằng tay và so sánh với `asm.rva_to_offset(0x2060)`. Rồi tra `asm.row(0x08, 3)` và tìm xem tên `score` nằm ở đâu.

## Lab thực hành

Thêm một ngôn ngữ nguồn thứ năm vào phép so sánh, hoặc một dữ kiện thứ sáu vào bảng.

Yêu cầu:

- Viết một hàm có vòng lặp và một biến cục bộ bằng một ngôn ngữ mà bạn có trình biên dịch, ví dụ Kotlin thành tệp class hoặc Rust thành module Wasm. Commit kết quả và danh sách chuẩn đối chứng với lệnh chính xác trong `build_fixtures.sh`.
- Làm cho bộ đọc tương ứng đồng thuận với chuẩn đối chứng trên mọi lệnh. Chỉ thêm opcode khi fixture cần chúng.
- Mở rộng `what_each_keeps()` với container mới, và với thêm một dữ kiện cho mọi container: thân hàm có mang bảng ngoại lệ hay vùng `try` không.
- Thêm container mới vào `figure_data()` và tạo lại `site/figures-re-43.js`.
- Viết một bài kiểm tra thất bại khi một bộ đọc báo một dữ kiện là được giữ mà không nêu bảng, thuộc tính, hoặc section chứa nó.

Thành công nghĩa là `python3 code/main.py keeps` hiển thị dòng mới với bằng chứng cho mọi ô, và mọi phép so sánh chuẩn đối chứng vẫn đồng thuận.

## Sản phẩm của bài học

Bài học này bao gồm `outputs/skill-bytecode-and-managed-formats.md`. Dùng nó để biến một container bytecode thành báo cáo header, một danh sách lệnh đã kiểm tra của một hàm, và một bảng dữ kiện đánh dấu mỗi tên, kiểu, và cấu trúc là được giữ hay bị mất. Nó yêu cầu công cụ của chính định dạng làm chuẩn đối chứng, kiểm tra phiên bản trước mọi trình dịch ngược, và nêu rõ mỗi dữ kiện bị mất đáng lẽ đã sống ở đâu.

## Kiểm tra

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Việc kiểm tra nên chứng minh:

- bốn header pyc mang magic word 3495, 3531, 3571, và 3627, cờ 3, và một hash 8 byte, còn các tệp timestamp mang cờ 0, mtime 1791975565, và kích thước 497
- mọi magic word cho 3.11 và sau đó nằm trong khoảng mà quy tắc `2900 + 50n` cho bản phát hành của nó
- bộ giải mã marshal trả về cùng tên, hằng số, byte code, tên biến, và bảng dòng như `marshal.loads()` trên tệp mà trình thông dịch đang chạy đã ghi
- cả bốn tệp đều giữ tên module, `('score', 'bucket')` cho `grade`, dòng đầu 10, và `ledger.py` là tên tệp
- `grade.co_code` dài 80, 62, 70, và 96 byte qua bốn phiên bản và các danh sách đã ghi lại có 31, 26, 26, và 35 lệnh
- danh sách 3.11 có `POP_JUMP_FORWARD_IF_FALSE`, 3.12 và 3.13 có `RETURN_CONST`, và 3.14 có `LOAD_SMALL_INT`, `LOAD_FAST_BORROW`, và `NOT_TAKEN`
- danh sách `-C -O` của 3.14 cho thấy 13 mục cache trong `grade`, năm trong đó sau `BINARY_OP`, và danh sách thích nghi cho thấy `COMPARE_OP_INT`
- một header không có `0d 0a`, một header bị cắt cụt, và một thân không phải đối tượng code sẽ raise `FormatError`
- danh sách lệnh chỉ tồn tại cho tệp pyc được ghi bởi trình thông dịch đang chạy và khớp với kết quả `dis` đã ghi lại
- các tệp class có major 65 hoặc 69, kích thước 1581, 1832, 1404, và 1581, và số đếm constant pool 82, 94, 79, và 82
- hằng `#13` phân giải thành `Method Ledger.grade:(I)I` và `#47` thành `String F`
- trình disassembler JVM đồng thuận với `javap -c -p` trên 108 trong 108 lệnh trong cả bốn bản build
- `tableswitch` ở pc 4 dài 36 byte với low 6, high 10, default 48, và các đích 46, 44, 42, 40, 40
- ba mức debug thay đổi số lượng thuộc tính và để lại 50 byte code của `grade` giống hệt nhau
- các đích của `ifne`, `if_icmpge`, và `goto` tương đối theo opcode nhánh
- một magic sai, các byte thừa ở cuối, và một opcode không được định nghĩa sẽ raise `FormatError`
- bảy section Wasm có các offset payload mà `wasm-objdump -h` in, và bản build có tên thêm một custom section `name` từ 293 đến 425
- các kiểu, import `env.log`, năm export, và data segment ở 1024 giải mã đúng như viết trong `ledger.wat`
- trình disassembler Wasm đồng thuận với `wasm-objdump -d` trên 77 trong 77 lệnh trong cả hai bản build
- `grade` có 6 block lồng nhau, một `br_table` với nhãn `4 4 4 4 4 4 3 2 1 0 0` và default 4 ở độ sâu 6, và một cục bộ `i32`
- tên hàm đến từ export khi không có name section và tên cục bộ chỉ đến từ nó khi có
- LEB128 `e4 00` là 100, `7f` là -1, `80 08` là 1024, và các kiểu block hiển thị như `wasm-objdump`
- một phần mở đầu sai, phiên bản 2, và một opcode lạ sẽ raise `FormatError`
- assembly là PE32 với máy `0x14c`, CLI header ở RVA `0x2008`, runtime 2.5, `ILONLY`, và điểm vào `0x06000005`
- phiên bản metadata là `v4.0.30319`, năm stream tồn tại, và 14 bảng có số đếm dòng và kích thước dòng như chuẩn đối chứng báo
- bộ đọc .NET đồng thuận với System.Reflection.Metadata trên 246 trong 246 phép kiểm tra
- `Grade` có tham số `score`, chữ ký `static int32(int32)`, một fat header với `MaxStack` 2 và 45 byte code, và một cục bộ `int32` không có tên
- các toán hạng CIL của `switch`, `br.s`, `ldsfld`, `call`, và `ldstr` phân giải qua các bảng và heap
- bảng opcode CIL bao quát mọi opcode runtime và chỉ thêm `no.`
- bảng keeps báo tên tham số trong bốn container và không có trong mã gốc, và có kiểu trong ba container
- mọi dòng chuẩn đối chứng trong bản demo đọc n trong n
- hình tương tác nhúng cùng dữ liệu mà `figure_data()` tạo ra

## Các kiểu lỗi trong sản xuất

| Lỗi | Công cụ yếu báo gì | Phân tích phải chứng minh gì |
|---|---|---|
| Trình dịch ngược cũ hơn trình thông dịch | `Unsupported opcode`, kết quả bị đánh dấu chưa đầy đủ, hoặc khẳng định tệp bị làm rối | Magic word, bản phát hành mà nó nêu, và giới hạn được ghi tài liệu của công cụ |
| Đọc pyc bằng trình thông dịch sai | `marshal.loads` raise lỗi hoặc trả về dữ liệu rác | Bộ giải mã marshal của chúng ta đọc tên, hằng số, và kích thước từ mọi tệp 3.9 đến 3.15, và lệnh đến từ `dis` tương ứng |
| Opcode chuyên biệt hóa bị nhầm là nội dung tệp | `COMPARE_OP_INT` trong một danh sách | Một tệp pyc giữ dạng chưa chuyên biệt hóa, việc chuyên biệt hóa xảy ra trong bộ nhớ sau khi khởi động |
| Tên cục bộ được báo cho một bản build javac mặc định | `var1`, `var2` được trình bày như tên nguồn | `LocalVariableTable` chỉ có với `-g`, 50 byte code giống hệt nhau dù có hay không |
| Đích nhánh lệch bởi độ dài lệnh | Một danh sách JVM mà các lệnh nhảy rơi vào giữa lệnh | Offset tương đối theo opcode nhánh, kiểm tra với `javap` |
| Bỏ qua phần đệm của switch | Một `tableswitch` với default sai và các ca bị dịch | Từ không đến ba byte đệm tới pc chia hết cho 4, 36 byte cho năm ca |
| Cho rằng tên Wasm bị lược bỏ | "no symbols" | Export nêu tên mọi hàm được export, cục bộ cần section `name`, `wasm-strip` chỉ xóa section đó |
| Ba công cụ, ba cách viết | `get_local` với `local.get`, một hàm ở `0x8b` với `0x8e` | Cùng byte, và danh sách mà phép so sánh được ghi lại cùng |
| Đoán kích thước dòng của bảng | Mọi dòng sau bảng đầu tiên bị đọc sai | Kích thước dòng từ `HeapSizes`, số đếm dòng, và độ rộng chỉ số có mã, bằng với của chuẩn đối chứng |
| Mong đợi tên cục bộ trong một assembly release | `V_0` được trình bày như tên nguồn | Cục bộ có kiểu trong `StandAloneSig` và tên chỉ trong một PDB mà `DebugType` none không ghi |
| Bộ đọc đoán một opcode hoặc mã kiểu lạ | Một mnemonic trông hợp lý | `FormatError` kèm offset, và phép so sánh chuẩn đối chứng dừng ở đó |
| Chuẩn đối chứng được ghi lại từ bản build khác | Các bài kiểm tra đạt trên văn bản cũ | `build_fixtures.sh` nêu tên mọi phiên bản công cụ và ghi `versions.txt` và `sha256.txt` |

## Quy tắc vận hành

Đọc header trước và nêu tên nhà sản xuất mà nó trỏ tới. Đọc container bằng một bộ đọc từ chối những gì nó không biết, và kiểm tra danh sách của nó với công cụ của chính định dạng trên cùng tệp. Rồi nói, với mọi tên và kiểu trong kết quả của trình dịch ngược, liệu container đã lưu nó hay công cụ suy ra nó.

## Đọc thêm

- [PEP 552: Deterministic pycs](https://peps.python.org/pep-0552/)
- [CPython `Include/internal/pycore_magic_number.h`](https://github.com/python/cpython/blob/main/Include/internal/pycore_magic_number.h)
- [Python `marshal` module documentation](https://docs.python.org/3/library/marshal.html)
- [CPython `Python/marshal.c`](https://github.com/python/cpython/blob/main/Python/marshal.c)
- [Python 3.14 `dis` module documentation](https://docs.python.org/3.14/library/dis.html)
- [PEP 659: Specializing Adaptive Interpreter](https://peps.python.org/pep-0659/)
- [PEP 626: Precise line numbers for debugging and other tools](https://peps.python.org/pep-0626/)
- [PEP 790: Python 3.15 Release Schedule](https://peps.python.org/pep-0790/)
- [uncompyle6 on PyPI](https://pypi.org/project/uncompyle6/), [decompyle3 on PyPI](https://pypi.org/project/decompyle3/), [xdis on PyPI](https://pypi.org/project/xdis/), [pycdc on GitHub](https://github.com/zrax/pycdc), [PyLingual on GitHub](https://github.com/syssec-utd/pylingual)
- [The Java Virtual Machine Specification, Java SE 25, Chapter 4: The class File Format](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-4.html)
- [The Java Virtual Machine Specification, Java SE 25, Chapter 6: The Java Virtual Machine Instruction Set](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-6.html)
- [javac manual, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javac.html) and [javap manual](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javap.html)
- [CFR](https://www.benf.org/other/cfr/), [Procyon](https://github.com/mstrobel/procyon), [Vineflower](https://github.com/Vineflower/vineflower), [Fernflower in intellij-community](https://github.com/JetBrains/intellij-community/tree/master/plugins/java-decompiler/engine), [JADX](https://github.com/skylot/jadx)
- [Harrand, Soto-Valero, Monperrus, Baudry, "Java Decompiler Diversity and its Application to Meta-decompilation" (JSS 2020)](https://arxiv.org/abs/2005.11315)
- [ECMA-335, Common Language Infrastructure, 6th edition (June 2012)](https://ecma-international.org/publications-and-standards/standards/ecma-335/)
- [PE Format, Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [System.Reflection.Metadata.Ecma335.TableIndex](https://learn.microsoft.com/en-us/dotnet/api/system.reflection.metadata.ecma335.tableindex)
- [ILSpy on GitHub](https://github.com/icsharpcode/ILSpy), [ilspycmd on NuGet](https://www.nuget.org/packages/ilspycmd), [dnSpyEx on GitHub](https://github.com/dnSpyEx/dnSpy)
- [WebAssembly Core Specification: Binary Format, Modules](https://webassembly.github.io/spec/core/binary/modules.html) and [Values](https://webassembly.github.io/spec/core/binary/values.html)
- [WebAssembly Core Specification: Custom Sections (name section)](https://webassembly.github.io/spec/core/appendix/custom.html)
- [WebAssembly tool-conventions: Debugging](https://github.com/WebAssembly/tool-conventions/blob/main/Debugging.md)
- [wabt 1.0.42 release notes](https://github.com/WebAssembly/wabt/releases/tag/1.0.42), [wasm-tools](https://github.com/bytecodealliance/wasm-tools), [Binaryen](https://github.com/WebAssembly/binaryen), [ghidra-wasm-plugin](https://github.com/nneonneo/ghidra-wasm-plugin)
- [radare2 on GitHub](https://github.com/radareorg/radare2), version 6.2.4 built from source for this lesson

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/dynamic-analysis-of-your-own-program) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/binary-diffing-and-symbolic-execution)
