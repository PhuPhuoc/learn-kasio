---
schema: 1
id: compiler-idioms-and-optimization
legacyId: phase-13-tools-and-protocols/39-compiler-idioms-and-optimization
title: "Mẫu lệnh của trình biên dịch: Tối ưu hóa làm gì với mã của bạn và cách
  đọc lại nó"
order: 39
numLabel: "39"
durationMin: 150
type: Thực hành xây dựng
language: Python, C, hợp ngữ x86-64, hợp ngữ AArch64
prereq: Phase 13 · 33 (dịch ngược và luồng điều khiển), Phase 13 · 34 (nâng lên
  mã giả), Phase 13 · 38 (quy ước gọi)
summary: Trình biên dịch tối ưu thay thế các cấu trúc mã nguồn bằng những dạng
  lệnh rẻ hơn. Mỗi dạng đều có một phép dẫn xuất, và bài này xây dựng bộ nhận
  dạng chạy ngược phép dẫn xuất rồi đối chiếu với mã nguồn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/docs/en.md
---

## Mục tiêu học tập

- Dẫn xuất số ma thuật và số bit dịch cho phép chia cho bất kỳ hằng số nào với biên Granlund-Montgomery, và khôi phục số chia từ các hằng số mà clang phát ra.
- Gọi tên năm cách LLVM hạ một `switch` và đọc số mục, vị trí bảng cùng các mục từ tệp đối tượng.
- Đọc một vòng lặp đã vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa dưới dạng các làn, bộ tích lũy, số phần tử mỗi vòng, mặt nạ số lần lặp, phép rút gọn và vòng lặp phần dư.
- Nhận ra lời gọi đuôi, hàm được gọi đã nội tuyến, phép chọn không nhánh, và những vòng lặp đã biến thành `memset` hoặc `memcpy`.
- Báo cáo mọi mẫu lệnh kèm các lệnh làm chứng và dạng mã nguồn đã giải mã, trên x86-64 và AArch64, từ `-O0` đến `-O3`.
- So sánh kết quả với những gì Ghidra, angr, radare2, rizin và lldb hiển thị cho cùng các byte đó.

## Vấn đề

Bạn biên dịch `idioms.c` ở `-O2` và hỏi một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* xem `div7u` làm gì. Tác nhân đọc `imulq $0x24924925, %rax, %rax` và trả lời rằng hàm nhân với 613566757, dịch bit rồi cộng. Mọi từ đều đúng. Hàm tính `x / 7`.

Cùng tệp đối tượng đó còn chứa một `switch` bảy nhánh mà không có bước nhảy nào cả, một `switch` năm nhánh là bảng nhảy, một `switch` hai nhánh là `sete` cộng `cmovne`, và một vòng lặp trên `n` số nguyên chạy tám số nguyên mỗi vòng trong hai thanh ghi `xmm` rồi hoàn tất phần còn lại trong một vòng lặp thứ hai. Ở `-O0`, cùng mã nguồn đó sinh ra `divl`, bảng nhảy bảy mục và một vòng lặp vô hướng. Ở `-O1`, switch bảy nhánh biến thành bảng giá trị và vòng lặp vector chưa xuất hiện.

Những hình dạng này là mẫu lệnh (idiom). Trình biên dịch phát ra mỗi dạng từ một quy tắc bạn có thể đọc trong mã nguồn của nó, và mỗi dạng có thể giải mã ngược về cấu trúc đã sinh ra nó. Phép giải mã là số học, và số học thì kiểm chứng được. Bài 34 đã chứng minh một trong số đó, phép nhân với `0x66666667`. Bài này xây dựng bộ nhận dạng cho tất cả các mẫu, chạy nó trên 18 bản build mã của chúng ta, và xác minh toàn bộ 373 báo cáo đối chiếu với mã nguồn C.

![Sơ đồ minh họa](assets/re-39-idioms-by-level.png)

## Mẫu lệnh là một hình dạng có phép dẫn xuất

Một mẫu lệnh là một chuỗi lệnh mà trình biên dịch phát ra cho một cấu trúc mã nguồn. Ba điều làm nó có thể nhận ra được. Nó có hình dạng cố định, các toán hạng mang hằng số mà phép dẫn xuất dự đoán, và hình dạng này khác với những gì lập trình viên sẽ tự viết tay.

Bộ nhận dạng trong `code/main.py` làm việc trên văn bản của `llvm-objdump -d -r`, thứ mà bài 33 đã xác lập là chuẩn xác định ranh giới lệnh. Nó phân tích từng hàm thành các lệnh với địa chỉ, byte, mã gợi nhớ, toán hạng, và dòng relocation theo sau. Nó chỉ đọc tệp đối tượng cho hai thứ: các byte của `.rodata`, nơi chứa bảng giá trị, và các mục `.rela.rodata`, nơi chứa đích của bảng nhảy trước khi liên kết.

Mọi phát hiện là một bản ghi `Idiom` với `kind`, một dạng `source` đã giải mã, danh sách địa chỉ `evidence`, từ điển `detail`, và cờ `verified`. Cờ này đến từ mã nguồn C. `parse_source()` đọc `idioms.c`, tìm từng hàm, và trích ra các số chia sau `/` và `%`, các số nhân sau `*`, các nhánh và giá trị của `switch`, các toán tử `? :`, các vòng lặp `for`, và các hàm được gọi. Một mẫu chia được xác minh khi số chia của nó nằm trong danh sách phép chia của hàm. Một bảng tra được xác minh khi các mục của nó khớp với giá trị các nhánh, sai khác tối đa một hệ số không đổi. Một lời gọi đuôi được xác minh khi hàm được gọi có xuất hiện trong mã nguồn. Báo cáo demo kết thúc bằng danh sách `unverified`, và bộ kiểm thử khẳng định danh sách đó rỗng cho cả 18 bản build.

Việc giải mã cần tên gọi. Bộ nhận dạng chạy một trình đánh giá ký hiệu nhỏ trên các khối cơ bản của từng hàm, theo thứ tự trong listing, với tên tham số từ mã nguồn nằm trong các thanh ghi đối số của quy ước System V và AAPCS64 ở bài 38. Các ô ngăn xếp được theo dõi bằng văn bản toán hạng của chúng để mã `-O0` đọc xuyên qua các lần tràn stack. Tại mỗi lối vào khối, trạng thái của các khối trước được gộp lại, và khi chúng khác nhau thì một cái tên do mẫu lệnh trước đó gán sẽ thắng một hằng số. Đó là cách `cmovll %edx, %eax` trong `digest` đọc ngược thành `sum % 10 < 5 ? sum % 10 : 5`: mẫu vòng lặp đặt tên bộ tích lũy là `sum`, mẫu phép chia đặt tên thương của nó là `sum / 10`, và mẫu modulo đặt tên kết quả của nó là `sum % 10`. Mã nguồn viết `rem > 5 ? 5 : rem`. Cả hai biểu thức đều cho giá trị nhỏ hơn giữa `rem` và 5, và chúng trùng nhau tại `rem == 5`.

## Chia cho hằng số

Granlund và Montgomery, "Division by Invariant Integers using Multiplication" (PLDI 1994), thay `n / d` bằng một phép nhân và một phép dịch bit. Chọn số bit dịch `s` và số nhân `m = ceil(2^s / d)`. Khi đó `floor(n * m / 2^s)` bằng `floor(n / d)` với mọi `n` trong miền khi sai số `e = m * d - 2^s` đủ nhỏ. Với `n` không dấu 32 bit, biên là `e <= 2^(s - 32)`. Với `n` có dấu và `|n| < 2^31`, biên là `e <= 2^(s - 31)`, và một phép chỉnh dấu cộng thêm 1 khi `n` âm, bởi vì phép làm tròn xuống đi sai hướng với thương âm.

`magic_numbers(d, bits, signed)` trong `main.py` tìm `s` tăng dần từ 32 và trả về cặp đầu tiên thỏa biên. Phép tìm kiếm đó tái tạo mọi hằng số clang phát ra trong các fixture.

### Chia không dấu cho 10 bằng tay

`2^35 / 10 = 3435973836.8`. Phần trần là `3435973837 = 0xCCCCCCCD`. Sai số là `0xCCCCCCCD * 10 - 2^35 = 2`, và biên tại `s = 35` là `2^3 = 8`. Tại `s = 34`, sai số sẽ là 6 so với biên 4, nên 35 là số bit dịch nhỏ nhất. Kiểm với `n = 123`: `123 * 3435973837 = 422624781951`, và `422624781951 >> 35 = 12`.

clang phát ra đúng như thế cho `div10u` ở `-O2` trên x86-64:

```text
       0: 89 f9                        	movl	%edi, %ecx
       2: b8 cd cc cc cc               	movl	$0xcccccccd, %eax
       7: 48 0f af c1                  	imulq	%rcx, %rax
       b: 48 c1 e8 23                  	shrq	$0x23, %rax
```

`0x23` là 35. Lệnh `movl %edi, %ecx` mở rộng không dấu đối số 32 bit thành thanh ghi 64 bit, đó là dạng không dấu. Bộ nhận dạng đọc số nhân từ `movl $imm` cấp dữ liệu cho `imulq` hai toán hạng, đọc số bit dịch, và gọi `divisor_from_magic(0xCCCCCCCD, 35)`. Hàm đó thử `2^35 // m = 10` và 11, và chấp nhận 10 vì `magic_numbers(10)` trả lại đúng số nhân và số bit dịch đó.

Trên AArch64, cùng hàm đó là `mov w8, #0xcccd; movk w8, #0xcccc, lsl #16; umull x8, w0, w8; lsr x0, x8, #35`. Hằng số đến trong hai nửa 16 bit, phép nhân là `umull`, và số bit dịch được viết dạng thập phân. Bộ nhận dạng ghép hai nửa lại và báo cùng số chia.

### Chia không dấu cho 7 bằng tay, với hiệu chỉnh cộng

`2^35 / 7 = 4908534052.57`. Phần trần là `4908534053 = 0x124924925`, cần 33 bit. Sai số là 3 so với biên 8, nên số bit dịch là 35, và không có số bit dịch nhỏ hơn nào đạt. Một phép nhân 32 bit không chứa được số nhân, nên trình biên dịch nhân với 32 bit thấp `0x24924925` rồi cộng lại số bị chia trong một chuỗi cố định:

```text
      32: 48 69 c0 25 49 92 24         	imulq	$0x24924925, %rax, %rax
      39: 48 c1 e8 20                  	shrq	$0x20, %rax
      3d: 29 c7                        	subl	%eax, %edi
      3f: d1 ef                        	shrl	%edi
      41: 01 f8                        	addl	%edi, %eax
      43: c1 e8 02                     	shrl	$0x2, %eax
```

Hãy đọc nó là `t = (n * 0x24924925) >> 32`, rồi `q = (((n - t) >> 1) + t) >> 2`. Tổng số bit dịch là `32 + 1 + 2 = 35`. Với `n = 100`: `t = 14`, `(100 - 14) >> 1 = 43`, `43 + 14 = 57`, `57 >> 2 = 14`. Bộ nhận dạng phát hiện đuôi `sub`, `shr`, `add`, `shr` sau một phép dịch 32 bit, cộng lại `2^32` vào số nhân, và khôi phục 7. `evaluate_division()` chạy đúng chuỗi này và bài kiểm thử đối chiếu nó với `n // 7` trên các giá trị biên 32 bit. Dạng AArch64 là `sub w9, w0, w8; add w8, w8, w9, lsr #1; lsr w0, w8, #2`, ngắn hơn một lệnh vì phép cộng có dịch là một lệnh duy nhất.

### Chia có dấu cho 3 bằng tay

`2^32 / 3 = 1431655765.33`, phần trần `1431655766 = 0x55555556`, sai số 2, và biên có dấu tại `s = 32` là `2^1 = 2`. Biên thỏa vừa đúng không dư, nên số bit dịch là 32 và clang dùng `shrq $0x20`. Với `n = -7`: tích là `-10021590362`, phép dịch số học 32 bit cho `-3`, bit dấu được đặt, nên phép chỉnh cộng thêm 1 và kết quả là `-2`, chính là `-7 / 3` trong C. Các fixture có dấu `div10s` và `div3s` đều mang phép chỉnh dưới dạng `shrq $0x3f` trên một bản sao của tích, theo sau là `addl`.

### Những gì hằng số không nói lên

Chỉ riêng số nhân không nêu tên số chia nào. `0x66666667` với số bit dịch 34 là 10. Cùng số nhân đó với số bit dịch 33 là 5, như bài 34 đã chỉ ra. Vì vậy bộ nhận dạng luôn ghép số nhân với tổng số bit dịch, và trường `clangMatchesAlgorithm` ghi lại rằng cặp này đúng là cặp mà phép tìm kiếm sinh ra. Các lũy thừa của hai không bao giờ dùng phép nhân. `magic_numbers()` từ chối chúng, vì trình biên dịch phát ra một phép dịch kèm độ lệch dấu thay thế, và `mod8s` ở mục sau cho thấy hình dạng đó.

### Mẫu lệnh thuộc về bộ chọn lệnh

Ở `-O0`, `div10u` là `movl $0xa, %ecx; xorl %edx, %edx; divl %ecx`. `div10s` là `cltd; idivl %ecx`. Trong cùng tệp đối tượng, `digest` chia tổng vòng lặp của nó cho 10 bằng `imulq $0x66666667`. Một cờ giải thích sự khác biệt. Fixture `idioms-x86_64-nofastisel-O0.o` được build với `-O0 -mllvm -fast-isel=false`, và trong đó mọi phép chia đều là phép nhân, kể cả `div10u` với `movl $0xcccccccd, %ecx; imulq %rcx, %rax; shrq $0x23`. Phép chia bằng phần cứng là lựa chọn của bộ chọn lệnh nhanh ở `-O0`. Phép nhân là cách hạ của SelectionDAG, đúng thứ mà `UnsignedDivisionByConstantInfo` và `SignedDivisionByConstantInfo` của LLVM sinh ra. Khối `digest` chứa phép chia cũng chứa một `switch`, và khối đó được giao cho SelectionDAG. Bộ nhận dạng báo cả hai dạng, `hardware idivl` và `magic multiply`, và hình vẽ cho thấy hàm `-O0` pha trộn cả hai.

## Modulo đi theo thương

`x % d` là `x - (x / d) * d`. Trình biên dịch tính thương bằng mẫu lệnh ở trên, nhân ngược lại rồi trừ. Trên x86-64, phép nhân ngược với 10 là `addl %ecx, %ecx; leal (%rcx,%rcx,4), %ecx`, tức `2 * q * 5`. Trên AArch64 nó là một lệnh, `msub w0, w8, w9, w0`, tính `w0 - w8 * w9` với `w9 = 10`. Bộ nhận dạng theo thanh ghi thương qua các lệnh sao chép, theo dõi hệ số tích lũy qua `add`, `lea`, `shl` và `imul`, và chấp nhận một lệnh `sub` khi hệ số bằng số chia.

Khi cùng thương đó còn cấp cho một biểu thức khác, cả hai mẫu lệnh vẫn ở lại trong báo cáo. Ở `-O1`, trình biên dịch tính `sum / 10` một lần trong `digest` và dùng nó cho chỉ số `switch` lẫn cho modulo. Trên x86-64 nó thậm chí kết hợp thương hai lần, `leal (%rax,%rsi), %edi` cho modulo và `addl %esi, %eax` cho switch. Bộ nhận dạng báo một phép chia và một modulo rồi đánh dấu thương là dùng chung. Một báo cáo làm mất phép chia ở đây sẽ khiến chỉ số `switch` không đọc được.

Modulo có dấu cho một lũy thừa của hai có hình dạng riêng, vì thương không bao giờ được tính:

```text
      92: 8d 48 07                     	leal	0x7(%rax), %ecx
      95: 85 ff                        	testl	%edi, %edi
      97: 0f 49 cf                     	cmovnsl	%edi, %ecx
      9a: 83 e1 f8                     	andl	$-0x8, %ecx
      9d: 29 c8                        	subl	%ecx, %eax
```

Với `x` âm, mã lệch thêm 7 trước khi áp mặt nạ, để phép cắt bỏ làm tròn về phía không như C yêu cầu. Giá trị sau mặt nạ là `x` được làm tròn tới bội của 8, và phép trừ để lại `x % 8`. AArch64 làm điều này bằng `negs w8, w0; and w9, w0, #0x7; and w8, w8, #0x7; csneg w0, w9, w8, mi`: áp mặt nạ cho cả `x` và `-x`, rồi chọn và đổi dấu theo dấu của số ban đầu. Ghidra đặt tên quy tắc của nó cho trường hợp này là `RuleSignMod2nOpt`, với mô tả ngắn "Convert INT_SREM forms: `(V + (sign >> (64-n)) & (2^n-1)) - (sign >> (64-n)) => V s% 2^n`".

Ở `-O0`, AArch64 viết modulo dưới dạng `sdiv w9, w8, w10; mul w9, w9, w10; subs w0, w8, w9`. Bộ nhận dạng cũng chấp nhận dạng đó và báo `hardware sdiv + mul + subs`.

## Năm cách hạ một switch

LLVM quyết định hình dạng của một `switch` ở hai nơi. `SimplifyCFG::simplifySwitchLookup` chạy ở `-O1` trở lên và biến một switch mà mọi nhánh đều trả về hằng số thành bảng giá trị, khi có ít nhất ba nhánh và đích có thể dựng bảng tra. Các loại bảng của nó là `SingleValueKind`, `LinearMapKind`, `BitMapKind` và `ArrayKind`. Pipeline `-O0` không bao giờ chạy bước này. Những switch còn lại đến `SwitchLowering::findJumpTables` trong bước chọn lệnh, bước này dựng bảng nhảy khi cụm có ít nhất `min-jump-table-entries` mục, mặc định là 4, và đủ dày đặc: `NumCases * 100 >= Range * MinDensity` với `jump-table-density` là 10 cho hàm thường và 40 dưới `-Os`. Phần còn lại biến thành tìm kiếm nhị phân trên các hằng số của nhánh, với `splitWorkItem` chọn điểm chia. Các fixture chứa mỗi hàm cho một kết quả.

| Hàm | Mã nguồn | `-O0` x86-64 | `-O2` x86-64 | `-O2` AArch64 |
|---|---|---|---|---|
| `linear_switch` | các nhánh 0 đến 6 trả về 10 đến 70 | bảng nhảy, 7 mục | ánh xạ tuyến tính `10*k + 10`, mặc định -1 | `madd` và `csinv` |
| `table_switch` | các nhánh 0 đến 6 trả về 10 đến 60 rồi 71 | bảng nhảy, 7 mục | bảng tra tại `.rodata+0x28` | bảng tra tại `.rodata+0x0` |
| `call_switch` | các nhánh 0 đến 4 gọi một trong năm con trỏ | bảng nhảy, 5 mục | bảng nhảy, 5 mục | cây so sánh, điểm chia 1 |
| `sparse_switch` | các nhánh 1, 100, 10000, 1000000, 100000000 | chuỗi so sánh | cây so sánh, điểm chia 9999 | cây so sánh, điểm chia 9999 |
| `two_cases` | các nhánh 3 và 4 trả về 7 và 9 | chuỗi so sánh | chuỗi chọn `k != 3 ? (k == 4)*9 : 7` | hai `csel` |

### Bảng tra, đọc từ tệp đối tượng

`table_switch` ở `-O2`:

```text
      d0: b8 ff ff ff ff               	movl	$0xffffffff, %eax
      d5: 83 ff 06                     	cmpl	$0x6, %edi
      d8: 77 0c                        	ja	0xe6 <table_switch+0x16>
      da: 89 f8                        	movl	%edi, %eax
      dc: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		00000000000000df:  R_X86_64_PC32	.rodata+0x24
      e3: 8b 04 81                     	movl	(%rcx,%rax,4), %eax
      e6: c3                           	retq
```

Phép kiểm biên `cmpl $6; ja` nghĩa là có 7 mục hợp lệ. Addend của relocation `0x24` cộng thêm 4 byte của trường RIP-relative đặt bảng tại `.rodata+0x28`, đúng quy tắc bài 33 đã dẫn xuất. Các byte ở đó là `0a 00 00 00 14 00 00 00 ...`, nên các mục là `[10, 20, 30, 40, 50, 60, 71]`, và chúng bằng các giá trị nhánh trong mã nguồn. Trình hợp dịch đặt tên bảng này là `.Lswitch.table.table_switch` trong tệp `.s`, với chú thích `@switch.table.table_switch`. Trong tệp đối tượng chỉ còn lại relocation và các byte. Không có bước nhảy nào, nên đồ thị luồng điều khiển có ba khối.

Dạng AArch64 dựng địa chỉ bảng bằng `adrp x8` và `add x8, x8, #0x0`, mỗi lệnh mang relocation riêng tới `.rodata`, rồi nạp bằng `ldr w0, [x8, w0, uxtw #2]`. Bộ nhận dạng đọc addend từ relocation của `add`.

### Ánh xạ tuyến tính, không cần bảng nào cả

`linear_switch` trả về `10 * (k + 1)` với `k` từ 0 đến 6. `simplifySwitchLookup` phát hiện quan hệ affine và phát ra phép tính:

```text
      b0: 83 ff 07                     	cmpl	$0x7, %edi
      b3: 8d 04 bf                     	leal	(%rdi,%rdi,4), %eax
      b6: 8d 4c 00 0a                  	leal	0xa(%rax,%rax), %ecx
      ba: b8 ff ff ff ff               	movl	$0xffffffff, %eax
      bf: 0f 42 c1                     	cmovbl	%ecx, %eax
```

Trình đánh giá đọc `leal (%rdi,%rdi,4)` là `5*k`, `leal 0xa(%rax,%rax)` là `10*k + 10`, và `cmovb` sau `cmpl $7` là `k < 7 ? 10*k + 10 : -1`. Bộ nhận dạng sau đó kiểm công thức với mọi nhánh trong mã nguồn và đánh dấu mẫu lệnh đã xác minh. AArch64 đạt cùng biểu thức bằng `madd w8, w0, w8, w9` và `csinv w0, w8, wzr, lo`, trong đó `csinv` với `wzr` cho ra `-1` trên nhánh mặc định.

### Bảng nhảy, đọc từ relocation

`call_switch` ở `-O2` có hình dạng mà bài 33 đã khôi phục trong `grade` ở `-O0`: `cmpl $4; ja`, một `leaq` tới `.rodata-0x4`, một `movslq` của mục 4 byte, `addq`, và `jmpq *%rax`. Năm mục là các relocation trong `.rela.rodata`, và `target = addend - 4k` cho `0x10c, 0x107, 0x10e, 0x110, 0x109`, năm khối riêng biệt mà mỗi khối nhảy đuôi qua một con trỏ hàm. Fixture `dispatch` mở rộng điều này thành 16 nhánh: 16 mục relocation trên x86-64, và trên AArch64 là một bảng nén gồm 16 byte đơn được đọc bằng `ldrb w11, [x9, x8]`, nhân với 4 bằng `add x10, x10, x11, lsl #2`, và dựa trên một `adr` của khối nhánh đầu tiên. Bộ nhận dạng giải mã `[0x24, 0x74, 0x54, ...]` từ bảng byte và báo `compressed: true`.

### Cùng một switch ở bốn mức

`digest` có một switch trên `sum / 10` với các nhánh 6 đến 10 và giá trị 1, 2, 4, 8, 8, rồi nhân kết quả với 16. Trên x86-64, nó là bảng nhảy ở `-O0`, bảng tra ở `-O1` với các mục `[16, 32, 64, 128, 128]`, và bảng nhảy trở lại ở `-O2` và `-O3` với bốn khối nhánh lưu `0x10`, `0x20`, `0x40`, `0x80`. Từ `-O1` trở lên, phép nhân với 16 đã chuyển vào bên trong các nhánh. Ở `-O0`, các nhánh lưu 1, 2, 4 và 8, còn phép nhân vẫn nằm sau switch. Với bảng tra `-O1`, bộ nhận dạng so các mục với giá trị trong mã nguồn, tìm thấy một tỉ số không đổi, và báo `foldedFactor: 16`. Trên AArch64, dạng `-O2` là một cây so sánh với điểm chia tại 8, các phép thử bằng cho 6, 7 và 8, và một phép thử khoảng `sub w9, w9, #9; cmp w9, #2; b.hs` bao các nhánh 9 và 10 trong hai lệnh. Bộ nhận dạng báo `rangeTests: [[9, 10]]`.

Hai cờ dịch chuyển các ranh giới này. `-fno-jump-tables` biến `table_switch`, `call_switch` và switch của `digest` thành cây so sánh trên x86-64, với điểm chia 2 và 4 cho hàm bảy nhánh. Trên AArch64, `-mllvm -min-jump-table-entries=4` vẫn để `call_switch` là cây so sánh, nên trên đích đó số mục không phải đầu vào quyết định cho một switch năm nhánh gọi gián tiếp. Fixture `idioms-arm64-jt4-O2.o` ghi lại lần chạy đó.

GCC đặt cả hai quyết định trong `tree-switch-conversion.cc`, với các lớp `jump_table_cluster`, `bit_test_cluster`, `switch_decision_tree` và `switch_conversion`. `-ftree-switch-conversion` bật ở `-O2`, `-fjump-tables` và `-fbit-tests` bật ở `-O1`, và ngưỡng bảng nhảy đến từ `case-values-threshold`, mặc định là giá trị của máy. Không có GCC nào được cài trên máy này, nên những cái tên đó đến từ mã nguồn và tài liệu GCC, còn Compiler Explorer là nơi bạn kiểm chúng.

## Vòng lặp: vector hóa, mở rộng hay thay thế

Bộ vector hóa vòng lặp của LLVM bật ở `-O2`, `-O3` và `-Os`, tắt ở `-O0` và `-O1`, một quy tắc có từ LLVM 3.4 vào tháng 1 năm 2014. `sum_n` ở `-O2` cho thấy từng phần của hình dạng:

```text
     1f6: 83 fe 07                     	cmpl	$0x7, %esi
     1f9: 77 09                        	ja	0x204 <sum_n+0x14>
     206: 81 e2 f8 ff ff 7f            	andl	$0x7ffffff8, %edx
     230: f3 0f 6f 14 37               	movdqu	(%rdi,%rsi), %xmm2
     235: 66 0f fe c2                  	paddd	%xmm2, %xmm0
     239: f3 0f 6f 54 37 10            	movdqu	0x10(%rdi,%rsi), %xmm2
     23f: 66 0f fe ca                  	paddd	%xmm2, %xmm1
     243: 48 83 c6 20                  	addq	$0x20, %rsi
     24a: 75 e4                        	jne	0x230 <sum_n+0x40>
     24c: 66 0f fe c8                  	paddd	%xmm0, %xmm1
     250: 66 0f 70 c1 ee               	pshufd	$0xee, %xmm1, %xmm0
     262: 66 0f 7e c8                  	movd	%xmm1, %eax
     270: 03 04 97                     	addl	(%rdi,%rdx,4), %eax
     279: 75 f5                        	jne	0x270 <sum_n+0x80>
```

Chốt kiểm `cmpl $7; ja` đưa các số lần lặp nhỏ hơn 8 sang vòng lặp vô hướng. Mặt nạ `andl $0x7ffffff8` làm tròn số lần lặp xuống bội của 8. Thân vòng lặp nạp 32 byte mỗi vòng vào hai bộ tích lũy `xmm`, mỗi thanh ghi bốn làn 32 bit, nên hệ số vector hóa là 4 và hệ số xen kẽ là 2. Sau vòng lặp, `paddd`, hai `pshufd`, hai `paddd` nữa và `movd` rút gọn tám làn thành một số nguyên. Vòng lặp tại `0x270` là phần dư vô hướng cho 0 đến 7 phần tử cuối cùng. Bộ nhận dạng tìm vòng lặp từ cạnh quay lại, thấy các thanh ghi SIMD, đọc số làn từ `paddd`, đếm các bộ tích lũy riêng biệt, chia bước `0x20` cho 4, và báo `4 lanes x 2 accumulators = 8 elements per iteration`, cùng các trường mặt nạ, chốt kiểm, phép rút gọn và vòng lặp phần dư. AArch64 làm tương tự với `ldp q2, q3`, hai `add v.4s`, `addv s0, v0.4s`, và `fmov w8, s0`.

Số lần lặp cố định loại bỏ vòng lặp. `sum4` là một `movdqu`, phép rút gọn, và `movd`, không có cạnh quay lại. `poly8` không thể vector hóa, vì mỗi lần lặp phụ thuộc vào bộ tích lũy trước đó, nên trình biên dịch mở rộng vòng lặp tám lần: tám phép nạp tại các độ lệch 0 đến `0x1c` từ `%rdi`, mỗi phép tiếp theo là một lần dịch 5 bit và một phép trừ tính `acc * 31`. Bộ nhận dạng đếm các phép nạp tại các độ lệch liên tiếp từ một cơ sở và báo `loop unrolled by 8, no back edge`. Trên AArch64, cùng các phép nạp đó đến dưới dạng bốn cặp `ldp`.

Tắt bộ vector hóa bằng `-fno-vectorize -fno-slp-vectorize` thì `sum_n` trở thành vòng lặp vô hướng mở rộng tám lần, với tám `addl k(%rdi,%rdx,4), %eax` và `addq $8`, cộng thêm một vòng lặp phần dư. `sum4` trở thành bốn phép cộng. Bộ nhận dạng báo `unrolled loop` với `copies: 8` và `indexStep: 8` cho hàm đầu tiên, và `copies: 4` cho hàm thứ hai.

Bài 33 tìm thấy hai cạnh quay lại trong `total` ở `-O2` và gọi đó là hai vòng lặp. Bài này đặt tên cho chúng: một thân vector và một phần dư vô hướng của cùng một vòng lặp nguồn. Một cạnh quay lại chỉ là vòng lặp khi đích của nó có thể quay lại chính nó. `is_loop()` kiểm điều đó, vì `digest` trên AArch64 chứa các nhánh lùi về một khối mặc định dùng chung mà không phải vòng lặp, và phiên bản đầu của bộ nhận dạng đếm chúng như vòng lặp vector.

### Vòng lặp biến thành lời gọi thư viện

`LoopIdiomRecognize` biến một vòng lặp lưu số 0 vào từng byte thành lời gọi `memset`, từ `-O1` trở lên. `fill` ở `-O2` là `testl %esi, %esi; jle; movl %esi, %edx; xorl %esi, %esi; jmp memset@PLT`. Lời gọi là bước nhảy đuôi với relocation `R_X86_64_PLT32 memset-0x4`, và `retq` của hàm chỉ nằm trên đường rỗng. Bộ nhận dạng báo `store loop recognized as memset(...)` và xác minh nó với vòng lặp trong mã nguồn, bởi vì mã nguồn không hề nhắc tới `memset`.

`copy16` gọi `memcpy` với hằng số 16, và backend x86 mở rộng lời gọi này nội tuyến thành `movups (%rsi), %xmm0; movups %xmm0, (%rdi)`, trong giới hạn 8 phép lưu cho mỗi `memcpy`. Ở `-O0`, cùng lời gọi đó là hai cặp `movq` 8 byte. Với `-fno-builtin`, lời gọi vẫn là lời gọi, `jmp memcpy@PLT` với `movl $0x10, %edx`, và `fill` giữ vòng lặp của nó, mà bộ vector hóa sau đó biến thành một vòng lặp hai phép lưu `movups` 16 byte mỗi vòng. Bộ nhận dạng báo `vectorized store loop: 2 x 16-byte stores = 32 bytes per iteration` cho bản build đó.

## Những lời gọi biến mất hoặc thành bước nhảy

`tail_caller` trả về `tail_target(x + 1)`. Ở `-O0`, nó là `addl $0x1, %edi; callq tail_target@PLT; addq $0x10, %rsp; popq %rbp; retq`. Ở `-O2`, nó là `incl %edi; jmp tail_target@PLT` và không gì khác. Khung của hàm gọi biến mất và hàm được gọi quay về hàm gọi của hàm gọi. Trên AArch64, bước nhảy là `b tail_target` với `R_AARCH64_JUMP26`. Bộ nhận dạng coi một `jmp` hoặc `b` mang relocation gọi là lời gọi đuôi. Phép duyệt đệ quy của bài 33 phải coi nó là điểm thoát của hàm, vì đích nằm ngoài hàm.

`twice_sum` gọi `leaf_add`. Ở `-O0`, lời gọi hiện diện, `callq leaf_add@PLT`. Từ `-O1`, thân của `leaf_add`, `leal (%rdi,%rsi), %eax`, xuất hiện bên trong `twice_sum` và không còn lời gọi nào. Ở `-O0`, clang đánh dấu mọi hàm là `optnone` và `noinline` rồi chỉ chạy bộ nội tuyến luôn bật. Bộ nhận dạng biết từ mã nguồn rằng `twice_sum` gọi `leaf_add`, không tìm thấy lời gọi hay bước nhảy đuôi nào tới nó, rồi tìm hình dạng thân của hàm được gọi trong hàm gọi: mã gợi nhớ và các toán hạng nguồn sau khi bỏ đích đến, nên `add w8, w1, w0` trong hàm gọi AArch64 khớp với `add w0, w1, w0` trong hàm được gọi. Một kết quả khớp là bằng chứng.

`dispatch` kết hợp cả hai: một bảng nhảy 16 mục mà mọi nhánh đều là `movl %esi, %edi; jmp fN@PLT`. Bộ nhận dạng báo một switch và 16 lời gọi đuôi, tất cả đều được xác minh với 16 lời gọi trong mã nguồn.

## Những nhánh đã thành phép chuyển dữ liệu

`clamp_max` là `movl %esi, %eax; cmpl %esi, %edi; cmovgl %edi, %eax`. Trình đánh giá đặt tên `%edi` là `a` và `%esi` là `b`, ghi lại phép so sánh, và đọc `cmovg` là `a > b ? a : b`, chính là văn bản nguồn. `abs_int` là `movl %edi, %eax; negl %eax; cmovsl %edi, %eax` và đọc thành `-x < 0 ? x : -x`; AArch64 viết nó là `cmp w0, #0; cneg w0, w0, mi` và đọc thành `x < 0 ? -x : x`. `is_pos` là `xorl %eax, %eax; testl %edi, %edi; setg %al`, đọc thành `(x > 0)`. Đây là `-fif-conversion` theo cách gọi của GCC và chọn `cmov` theo cách gọi của LLVM. Lượt `X86CmovConversion` của LLVM có thể biến một `cmov` trở lại thành các nhánh khi nó thấy có lợi, đó là lý do cùng một mã nguồn có thể cho thấy một trong hai hình dạng trong vòng lặp.

Ở `-O0`, không có dạng nào trong số này tồn tại. `clamp_max` là một phép so sánh, một `jle`, hai phép lưu vào cùng một ô, và một phép nạp. Bộ nhận dạng không báo gì cho nó ở `-O0` và báo `branchless select` từ `-O1`, một trong những sự thật mà hình vẽ đưa ra rõ ràng.

`mul9` là một lệnh `leal (%rdi,%rdi,8), %eax`, và bộ nhận dạng báo `strength reduction` với `x * 9`, bởi vì mã nguồn nhân với 9. Nó chỉ làm vậy khi mã nguồn có hệ số đó; một `lea` dùng để nhân chỉ số bảng không phải là phép nhân.

## Hai tính năng gia cố trông giống mẫu lệnh

Bảo vệ ngăn xếp là một tính năng của trình biên dịch, và nó để lại một hình dạng mà nếu không sẽ bị tác nhân đọc như logic chương trình. `canary.c` biên dịch với `-fstack-protector-strong` cho x86-64 Linux cho ra:

```text
       7: 64 48 8b 04 25 28 00 00 00   	movq	%fs:0x28, %rax
      10: 48 89 44 24 40               	movq	%rax, 0x40(%rsp)
      26: 64 48 8b 0c 25 28 00 00 00   	movq	%fs:0x28, %rcx
      2f: 48 3b 4c 24 40               	cmpq	0x40(%rsp), %rcx
      34: 75 05                        	jne	0x3b <with_canary+0x3b>
      3b: e8 00 00 00 00               	callq	0x40 <plain_leaf>
		000000000000003c:  R_X86_64_PLT32	__stack_chk_fail-0x4
```

`%fs:0x28` là `stack_guard` trong `tcbhead_t` của glibc, tại độ lệch byte 40, và `getIRStackGuard` của LLVM nêu tên ô đó cho glibc, bionic và Fuchsia. Phần mở đầu chép bản sao bảo vệ lên trên bộ đệm, phần kết so sánh, và đường thất bại gọi `__stack_chk_fail`. Trên AArch64 Linux, bản sao bảo vệ đến từ biến toàn cục `__stack_chk_guard` qua GOT bằng `adrp` và `ldr`, và đường thất bại là `bl __stack_chk_fail`. Bộ nhận dạng báo nguồn của bản sao bảo vệ, ô lưu, phép so sánh, và lời gọi thất bại. `plain_leaf`, không có mảng, không có canary dưới `strong`, vốn bảo vệ các hàm có mảng, `alloca`, hoặc biến cục bộ bị lấy địa chỉ. Ghi chú nghiên cứu cũng ghi lại dạng MSVC dưới `/GS`, một cookie trộn với `%rsp` và được kiểm bởi `__security_check_cookie`; không có trình liên kết MSVC nào trên máy này, nên hình dạng đó chỉ được mô tả từ đầu ra hợp ngữ của trình biên dịch.

`-fcf-protection=full` đặt `endbr64`, các byte `f3 0f 1e fa`, làm lệnh đầu tiên của mọi hàm. Nó là điểm đáp cho các nhánh gián tiếp trên bộ xử lý có thực thi luồng điều khiển, và thực thi như `nop` ở nơi khác. Các mẫu điểm đầu hàm x86-64 của Ghidra bao gồm các biến thể có tiền tố `endbr64` của `push rbp; mov rbp, rsp` vì lý do này. Bộ nhận dạng báo nó là `cet landing pad`, để một hàm bắt đầu bằng bốn byte lạ không bị nhầm với dữ liệu.

## Những gì các bộ dịch ngược gấp lại

Mọi bộ dịch ngược ở bài 37 đều thực hiện một số phép dẫn xuất này như các quy tắc viết lại. Bộ dịch ngược của Ghidra nêu tên chúng trong `ruleaction.cc`. `RuleDivOpt` là "Convert INT_MULT and shift forms into INT_DIV or INT_SDIV", với các dạng `sub( (zext(V)*c), d) >> e => V / (2^n/(c-1)) where n = d*8 + e` và biến thể có dấu dùng `sext` và `s>>`. `RuleModOpt` là "Simplify expressions that optimize INT_REM and INT_SREM". `RuleDivTermAdd` xử lý phép chỉnh cộng, `RuleSignDiv2` biến `(V + -1*(V s>> 31)) s>> 1` thành `V s/ 2`, và `RulePositiveDiv` biến phép chia có dấu của các giá trị có bit dấu rõ ràng thành phép chia không dấu. Bài 37 đã chạy thử Ghidra 12.1.4 trên `grade` của bài 33 ở `-O1`, và đầu ra đọc là `uVar2 = param_1 / 10 - 6;`. Phép chia được gấp.

Đầu vào của các quy tắc đó có thể thấy mà không cần Java. pypcode 4.0.1 trong môi trường ảo nâng mã bằng đúng đặc tả SLEIGH mà Ghidra dùng, và `code/fixtures/idioms-x86_64-O2.lifts.json` giữ P-code thô cho `div10s`: 112 mục cho bảy lệnh, trong đó 7 mục là dấu `IMARK` mở đầu mỗi lệnh, bao gồm `RAX = RAX * unique[95a00:8]` sau `unique[95a00:8] = sext(0x66666667)`, `RCX = RCX >> unique[d1a00:4]`, và `RAX = RAX s>> unique[c5c00:4]`. Lệnh `shrq` mang 41 thao tác và `sarq` mang 40 thao tác, và phần lớn chúng tính các cờ. `RuleDivOpt` khớp phép nhân và hai phép dịch trong chuỗi này, và loại bỏ mã chết xóa các cờ không ai đọc.

angr 10.0.3 chạy trên tệp đối tượng `-O2` của chúng ta, và `idioms-x86_64-O2.angr.json` giữ đầu ra bộ dịch ngược của nó cho 20 hàm. Nó gấp dạng không dấu: `div10u` là `return a0 / 10;`. Nó không gấp dạng có dấu: `div10s` là `v1 = a0 * 1717986919; return ((long long)(v1) >> 0x22) + (v1 >> 63);` và `mod10s` là `a0 - (...) * 2 * 5`. Với `div7u`, nó in `(a0 / 7 + ((a0 * 6 / 7 & 0xffffffff) >> 1 & 0xffffffff) & 0xffffffff) >> 2`, trong đó các số hạng hiệu chỉnh còn lại dưới dạng số học. Nó gấp `mul9` thành `a0 * 9`, `linear_switch` thành `(a0 < 7 ? a0 * 10 + 10 : 0xffffffff)`, `clamp_max` thành `((int)a1 < (int)a0 ? a0 : a1)`, `is_pos` thành `a0 > 0`, và `fill` thành `return memset(a0, 0, a1);`. Nó in `table_switch` dưới dạng phép nạp `*(int *)(4 * a0 + 4195400)` mà không có các giá trị, `sum_n` với các intrinsic `_mm_add_epi32` và `_mm_shuffle_epi32`, và `tail_caller` là `tail_target(); return;` mất đối số. Trong `digest`, bảng nhảy biến thành `goto *((void *)(...))` với phép tính bảng được viết ra đầy đủ.

radare2 6.2.4 và rizin 0.9.1, được build từ mã nguồn vào bộ đệm nghiên cứu, được chạy trên cùng tệp đối tượng. `pdc` của radare2 in `div10s` là `rax = rax * 0x66666667; rcx >>>= 0x3f; rax >>= 0x22; eax += ecx`, mã giả cấp thanh ghi không gấp, và `table_switch` là `eax = dword [rcx + rax*4]` với một chú thích `RELOC 32 .rodata` trên `lea`. rizin không có bộ dịch ngược tích hợp; `aoi` của nó in RzIL của `imul` dưới dạng tích 128 bit. lldb-1703.0.236.21 nạp tệp ELF và `disassemble -n div10s` của nó in ra đúng bảy lệnh như `llvm-objdump`, vì cả hai dùng bộ dịch ngược của LLVM. Capstone 5.0.7 giải mã cùng các byte và báo các nhóm như `ret` và `mode64`; nó là bộ giải mã, và một mẫu lệnh không bao giờ nằm trong đầu ra của bộ giải mã. IDA Pro và Binary Ninja không được chạy ở đây. Tài liệu của chúng mô tả các giai đoạn nơi việc viết lại như vậy xảy ra, tối ưu vi mã và các lượt MLIL sang HLIL, và bài này không đưa ra khẳng định nào về việc chúng gấp những mẫu lệnh nào.

Compiler Explorer là công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* cho chiều xuôi. Dán `idioms.c`, chọn một mục trình biên dịch như "x86-64 clang 18.1.0" hoặc "ARM64 GCC 14.2.0", và đặt các cờ. Dịch vụ liệt kê khoảng 1.050 mục trình biên dịch C và có một API: `GET /api/compilers/c` trả về các mã định danh và `POST /api/compiler/<id>/compile` trả về hợp ngữ dạng JSON. Bài viết của Matt Godbolt trên ACM Queue năm 2019 dạo qua các mẫu lệnh chia, đếm dân số, điều kiện chuỗi và tính tổng bằng công cụ này. Hãy dùng nó cho đầu ra GCC, thứ máy này không thể sinh ra, và so các ngưỡng bảng nhảy cùng mặc định vector hóa `-O2` của GCC 12 với đầu ra clang trong các fixture.

## Xây dựng

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization
python3 code/main.py
```

Đầu ra là một báo cáo JSON. Với mỗi bản build trong 18 bản, nó liệt kê mọi hàm và các mẫu lệnh của hàm, với loại, dạng mã nguồn, địa chỉ bằng chứng, xác minh và các trường chi tiết. Nó kết thúc bằng ma trận *(chú thích: bảng số xếp theo hàng và cột)* loại cho từng bản build, phép so sánh `-O2` với `-O3` cho cả hai kiến trúc, và danh sách `unverified`.

Hình dạng mong đợi:

```json
{
  "builds": {
    "idioms-x86_64-O2": {
      "arch": "x86_64", "level": "O2", "flags": "x86_64",
      "functions": {
        "div7u": [{"kind": "division", "source": "x / 7", "evidence": ["0x30", "0x32", "0x39", "0x3d", "0x3f", "0x41", "0x43"], "verified": true, "form": "magic multiply with add fix-up", "magic": "0x24924925", "effectiveMagic": "0x124924925", "shift": 35, "...": "..."}],
        "table_switch": [{"kind": "switch", "source": "switch (k) as lookup table", "table": ".rodata+0x28", "entries": 7, "values": [10, 20, 30, 40, 50, 60, 71], "...": "..."}],
        "sum_n": [{"kind": "vector loop", "lanes": 4, "accumulators": 2, "elementsPerIteration": 8, "...": "..."}]
      }
    }
  },
  "kindMatrix": {"idioms-x86_64-O2": {"division": 5, "modulo": 3, "switch": 6, "vector loop": 3, "...": "..."}},
  "sameCodeAtO2AndO3": {"x86_64": {"identical": true}, "arm64": {"identical": false, "differences": ["..."]}},
  "unverified": []
}
```

Đọc `code/main.py` theo thứ tự này:

1. `parse_listing()` biến văn bản `llvm-objdump -d -r` thành các hàm, lệnh và relocation gắn kèm cho cả hai kiến trúc.
2. `ElfFile` đọc các section, ký hiệu và mục `.rela.*`, còn `words()` đọc các mục của bảng.
3. `magic_numbers()`, `divisor_from_magic()` và `evaluate_division()` là phép dẫn xuất Granlund-Montgomery theo chiều xuôi, chiều ngược và dưới dạng chuỗi lệnh.
4. `parse_source()` trích từ tệp C những cấu trúc cần cho việc xác minh.
5. `Evaluator` là lượt ký hiệu từng khối, đặt tên cho các thanh ghi và ô ngăn xếp.
6. `find_divisions()` và `find_modulos()` khớp các dạng nhân, dịch bit, hiệu chỉnh, nhân ngược và lũy thừa của hai.
7. `find_switches()` phân loại bảng nhảy, bảng tra, ánh xạ tuyến tính, chuỗi chọn, cây so sánh và chuỗi so sánh.
8. `find_vector_loops()`, `find_unrolled_loops()`, `find_tail_calls()`, `find_inlined_calls()`, `find_selects()`, `find_memory_builtins()`, `find_stack_protector()`, `find_cet()` và `find_strength_reduction()` bao phần còn lại.
9. `analyze_function()` chạy chúng theo thứ tự, đưa tên kết quả của từng mẫu lệnh vào lượt đánh giá tiếp theo.

Còn ba lệnh nữa. `python3 code/main.py scan FILE.objdump.txt [FUNCTION]` chạy bộ nhận dạng trên một listing, với tệp đối tượng và tệp C khớp nằm bên cạnh. `python3 code/main.py magic DIVISOR [signed]` in ra số nhân, số bit dịch, sai số, và liệu đẳng thức có đúng trên các giá trị biên không. `python3 code/main.py figure-data` in ra dữ liệu mà hình vẽ nhúng.

## Sử dụng

Hãy dùng bộ nhận dạng theo thứ tự này trên một tệp đối tượng mới bạn build.

1. Ghi lại `llvm-objdump -d -r` từ tệp đối tượng và giữ lệnh biên dịch chính xác bên cạnh nó. Bộ nhận dạng đọc kiến trúc từ phần đầu listing.
2. Chạy `scan` trên listing và đọc các mục `unverified` trước tiên. Mỗi mục hoặc là một cấu trúc mà bộ phân tích mã nguồn không thấy, hoặc là một hình dạng mà bộ nhận dạng đọc sai, và cả hai đều đáng xem tại các địa chỉ bằng chứng.
3. Với mọi phép chia, đọc trường `algorithm`. Khi `clangMatchesAlgorithm` là true, trình biên dịch chọn số bit dịch hợp lệ nhỏ nhất. Khi nó là false, trình biên dịch có một lý do bạn chưa biết; hãy ghi các hằng số xuống.
4. Với mọi switch, so sánh `lowering` qua các mức bạn đã build. Một bảng biến thành cây, hoặc một cây biến thành bảng, đánh dấu một ngưỡng bạn có thể nêu tên từ mã nguồn LLVM.
5. Với mọi vòng lặp, đọc `elementsPerIteration` và `scalarRemainderLoop`, rồi xác nhận rằng hai cạnh quay lại mà bài 33 báo là một vòng lặp nguồn.
6. Chạy một bộ dịch ngược trên cùng tệp đối tượng, trích văn bản của nó bên cạnh từng mẫu lệnh, và ghi lại những mẫu nào nó đã gấp. Bản ghi đó là đường cơ sở cho bài 45.

## Lab tương tác

### Lab A: dẫn xuất một số ma thuật, rồi tìm nó

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/code
python3 -q
```

Chạy:

```python
from main import *
magic_numbers(10), magic_numbers(10, signed=True)
magic_numbers(7), magic_numbers(7, signed=True)
divisor_from_magic(0x66666667, 34, signed=True), divisor_from_magic(0x66666667, 33, signed=True)
```

Hãy tính `ceil(2^35 / 10)` trên giấy trước lời gọi đầu tiên. Sau đó thêm hàm `unsigned div13(unsigned x) { return x / 13; }` vào một bản sao của `idioms.c`, build nó ở `-O2` bằng lệnh trong `build_fixtures.sh`, và kiểm hằng số trong listing với `magic_numbers(13)`.

### Lab B: bảng và cây

```python
listing = load_listing("idioms-x86_64-O2.objdump.txt")
elf = load_elf("idioms-x86_64-O2.o")
sources = load_source("idioms.c")
[i.to_dict() for i in analyze_function(listing, "table_switch", elf, sources)]
[i.to_dict() for i in analyze_function(listing, "sparse_switch", elf, sources)]
elf.words(".rodata", 0x28, 7)
```

Đổi `71` trở lại thành `70` trong một bản sao của `table_switch`, build lại ở `-O2`, và xem bảng tra biến thành ánh xạ tuyến tính. Rồi đổi một giá trị nhánh thành 1000 và xem nó vẫn là bảng `ArrayKind`.

### Lab C: vòng lặp ở ba cấu hình

```python
for name in ("idioms-x86_64-O1", "idioms-x86_64-O2", "idioms-x86_64-novec-O2"):
    print(name, [i.source for i in analyze_function(load_listing(name + ".objdump.txt"), "sum_n", load_elf(name + ".o"), sources)])
```

Vẽ bằng tay đồ thị luồng điều khiển của `sum_n` ở `-O2`, đánh dấu chốt kiểm, mặt nạ, thân vector, phép rút gọn và vòng lặp phần dư, rồi so với các trường `detail`.

### Lab D: thương dùng chung

```python
for name in ("idioms-x86_64-O1", "idioms-arm64-O1"):
    print([(i.kind, i.source, i.detail.get("sharedQuotient")) for i in analyze_function(load_listing(name + ".objdump.txt"), "digest", load_elf(name + ".o"), sources)])
```

Đọc listing `-O1` của `digest` và tìm hai lệnh kết hợp thương với phép chỉnh dấu của nó trên x86-64. Rồi giải thích vì sao bản build AArch64 chỉ cần một lệnh.

## Lab thực hành

Thêm các thủ thuật bit vào fixture và mở rộng bộ nhận dạng.

Yêu cầu:

- Viết các hàm `popcount`, `ctz` và `rotl` bằng intrinsic của GCC và một phép quay dịch-hoặc, build chúng ở `-O2` có và không có `-mpopcnt -mbmi`, và lưu các tệp đối tượng cùng listing của chúng.
- Nhận ra chuỗi đếm dân số `0x55555555`, `0x33333333`, `0x0f0f0f0f`, `0x01010101` mà `TargetLowering::expandCTPOP` phát ra, và báo nó là `popcount` với bốn hằng số làm bằng chứng.
- Nhận ra `rep bsfl` là mã hóa của `tzcnt` hoặc `bsf` và `roll %cl` là phép quay, rồi giải mã cả hai về intrinsic.
- Thêm các loại mới vào xác minh của `parse_source()`, để một mẫu `popcount` chỉ được xác minh khi mã nguồn gọi `__builtin_popcount`.
- Thêm một bài kiểm thử cho mỗi mẫu lệnh, đọc các hằng số từ listing của fixture.

Thành công nghĩa là `python3 code/main.py` báo ba loại mới với `verified: true` trong cả hai bản build, và bộ kiểm thử vẫn báo danh sách `unverified` rỗng.

## Sản phẩm của bài

Bài này bao gồm `outputs/skill-compiler-idioms-and-optimization.md`. Dùng nó để biến một listing, một tệp đối tượng và mã nguồn của chúng thành một báo cáo mẫu lệnh đã xác minh cùng phần so sánh bộ dịch ngược. Nó yêu cầu địa chỉ bằng chứng cho mọi khẳng định, phép dẫn xuất số ma thuật cho mọi phép chia, loại hạ và nguồn mục cho mọi switch, và một dòng trích từ bộ dịch ngược cho mọi mẫu lệnh.

## Xác minh

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Việc xác minh nên chứng minh:

- bộ phân tích listing đọc 25 hàm từ tệp đối tượng `-O2`, giữ các byte, và gắn `R_X86_64_PC32 .rodata+0x24` vào `leaq` trong `table_switch`
- bộ đọc ELF trả về `[10, 20, 30, 40, 50, 60, 71]` từ `.rodata+0x28` và mười relocation trong `.rela.rodata`
- `magic_numbers` trả về `0xcccccccd` với số bit dịch 35, `0x66666667` với 34, `0x124924925` với 35 và dạng cộng, `0x55555556` với 32, và `0xaaaaaaab` với 33
- đẳng thức đúng trên các giá trị biên 32 bit cho mọi số chia từ 2 đến 64 không phải lũy thừa của hai, cả có dấu lẫn không dấu
- `divisor_from_magic` khôi phục 10, 5, 7 và 3 từ các cặp của chúng và từ chối một cặp sai
- chuỗi hiệu chỉnh cộng tính đúng `n // 7`
- bốn phép chia x86-64 báo đúng số nhân, số bit dịch, số chia và dạng, và bốn phép chia AArch64 giải mã `mov` và `movk`
- `-O0` dùng `divl` và `idivl`, `-O0 -fast-isel=false` dùng phép nhân, và `digest` ở `-O0` pha trộn cả hai
- modulo được nhận ra dưới dạng nhân ngược, `msub`, lũy thừa của hai, `sdiv` cộng `mul` cộng `subs`, và `idivl` phần cứng
- thương dùng chung giữ lại cả phép chia lẫn modulo ở `-O1`
- năm cách hạ được phân loại ở `-O2` trên cả hai kiến trúc, với công thức, giá trị, đích, điểm chia và biểu thức chọn
- switch `-O0` là bảng nhảy trên x86-64 và chuỗi so sánh trên AArch64
- switch của `digest` là bảng nhảy, rồi bảng tra với hệ số gộp 16, rồi bảng nhảy với bốn đích riêng biệt trên x86-64, và cây so sánh với phép thử khoảng 9 đến 10 trên AArch64
- `-fno-jump-tables` sinh ra cây so sánh, và `dispatch` 16 nhánh đọc đích từ relocation trên x86-64 và từ bảng byte nén trên AArch64
- vòng lặp vector báo 4 làn, 2 bộ tích lũy, 8 phần tử mỗi vòng, mặt nạ, chốt kiểm, phép rút gọn và vòng lặp phần dư
- vòng lặp số lần cố định được vector hóa hoàn toàn hoặc mở rộng hoàn toàn, và `-fno-vectorize` mở rộng tám lần
- `-O1` không vector hóa, `-O2` và `-O3` giống nhau trên x86-64, và trên AArch64 chúng chỉ khác ở `call_switch`, nơi `-O3` có 17 lệnh và `-O2` có 18 lệnh
- `-fno-builtin` biến vòng lặp lưu thành vòng lặp lưu đã vector hóa và giữ `memcpy` là lời gọi
- lời gọi đuôi, phép thay bằng `memset`, phép sao chép 16 byte nội tuyến và phép sao chép hai lệnh ở `-O0` đều được nhận ra
- hàm được gọi nội tuyến được tìm thấy từ `-O1` nhờ hình dạng thân của nó
- các phép chọn giải mã thành `a > b ? a : b`, `-x < 0 ? x : -x`, `(x > 0)` và `sum % 10 < 5 ? sum % 10 : 5`
- bảo vệ ngăn xếp báo `%fs:0x28`, ô lưu và `__stack_chk_fail`, và `endbr64` được báo trên mọi hàm của bản build CET
- bộ phân tích mã nguồn đọc các tham số con trỏ hàm, các nhánh switch, các lời gọi và tên bộ tích lũy
- mọi mẫu lệnh trong mọi bản build đều được xác minh và các ma trận loại khớp nhau
- hình vẽ tương tác nhúng cùng dữ liệu mà phân tích sinh ra

## Các kiểu lỗi thực tế

| Lỗi | Công cụ yếu báo cáo gì | Phân tích phải chứng minh gì |
|---|---|---|
| Nhân với một hằng số lẻ lớn | "nhân với 1717986919" | Hằng số là `ceil(2^s / d)` cho một `d` nào đó, sai số thỏa biên, và số bit dịch là giá trị hợp lệ nhỏ nhất |
| Hiệu chỉnh cộng sau phép dịch 32 bit | Năm lệnh số học | Số nhân rộng 33 bit và đuôi là dạng cộng của cùng phương pháp |
| Cùng số nhân, khác số bit dịch | Cùng số chia | Số bit dịch chọn số chia: 34 là 10, 33 là 5 |
| Modulo có dấu cho lũy thừa của hai | "cộng 7, áp mặt nạ, trừ" | Độ lệch làm tròn về phía không và kết quả là `x % 8` |
| Phép nạp có chỉ số từ `.rodata` | "một bảng nhảy" | Một bảng tra giá trị, với các mục đọc từ các byte tại addend cộng 4 |
| Phép tính affine và một `cmov` | "tính 10k + 10" | Một switch được hạ thành ánh xạ tuyến tính, xác minh với mọi nhánh trong mã nguồn |
| Chuỗi so sánh với các lần chia có thứ tự | "một chuỗi if" | Một tìm kiếm nhị phân trên các hằng số của nhánh với các điểm chia được nêu tên |
| Nhánh lùi về một khối mặc định | "một vòng lặp" | Đích rời vùng bằng một bước nhảy không điều kiện; đó là đuôi dùng chung |
| Hai cạnh quay lại trong một hàm | "hai vòng lặp" | Một vòng lặp nguồn: thân vector và phần dư vô hướng của nó |
| `jmp memset@PLT` không có `ret` | "hàm không có lệnh trả về" | Một lời gọi đuôi trả về qua hàm được gọi, thay cho vòng lặp lưu |
| Hàm được gọi vắng mặt trong đồ thị lời gọi | "không bao giờ được gọi" | Đã nội tuyến: hình dạng thân của hàm được gọi xuất hiện trong hàm gọi |
| Nạp và so sánh `%fs:0x28` | "đọc dữ liệu cục bộ luồng" | Canary bảo vệ ngăn xếp, với đường thất bại dẫn tới `__stack_chk_fail` |
| Bốn byte lạ ở đầu hàm | "dữ liệu trước hàm" | `endbr64`, điểm đáp CET |
| Bộ dịch ngược hiện số học thô | "công cụ sai" | Công cụ không áp một phép gấp; phép dẫn xuất cho dạng nguồn và đầu ra được trích ghi lại khoảng cách đó |

## Quy tắc vận hành

Khớp hình dạng, chạy phép dẫn xuất ngược, và viết các hằng số chứng minh nó. Báo mọi mẫu lệnh cùng địa chỉ bằng chứng và dạng mã nguồn đã giải mã, xác minh từng mẫu với mã nguồn bạn đã biên dịch, và trích lại những gì mỗi bộ dịch ngược in ra cho cùng các byte đó.

## Đọc thêm

- [Granlund, Montgomery, "Division by Invariant Integers using Multiplication" (PLDI 1994)](https://gmplib.org/~tege/divcnst-pldi94.pdf)
- [Warren, Hacker's Delight, 2nd edition, Chapter 10: Integer Division By Constants](https://www.informit.com/store/hackers-delight-9780321842688)
- [Lemire, Kaser, Kurz, "Faster Remainder by Direct Computation" (2019)](https://arxiv.org/abs/1902.01961)
- [libdivide, header-only division by runtime constants](https://github.com/ridiculousfish/libdivide)
- [LLVM `DivisionByConstantInfo.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Support/DivisionByConstantInfo.cpp)
- [LLVM `SwitchLoweringUtils.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/SwitchLoweringUtils.cpp) and [`TargetLoweringBase.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/TargetLoweringBase.cpp)
- [LLVM `SimplifyCFG.cpp`, `simplifySwitchLookup`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Transforms/Utils/SimplifyCFG.cpp)
- [LLVM Auto-Vectorization documentation](https://llvm.org/docs/Vectorizers.html) and [LLVM 3.4 release notes](https://releases.llvm.org/3.4/docs/ReleaseNotes.html)
- [LLVM `LoopIdiomRecognize.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Transforms/Scalar/LoopIdiomRecognize.cpp)
- [LLVM `X86CmovConversion.cpp`](https://github.com/llvm/llvm-project/blob/release/20.x/llvm/lib/Target/X86/X86CmovConversion.cpp)
- [LLVM `StackProtector.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/StackProtector.cpp) and [`X86ISelLoweringCall.cpp`, `getIRStackGuard`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Target/X86/X86ISelLoweringCall.cpp)
- [glibc `sysdeps/x86_64/nptl/tls.h`, `tcbhead_t`](https://sourceware.org/git/?p=glibc.git;a=blob;f=sysdeps/x86_64/nptl/tls.h)
- [GCC `tree-switch-conversion.cc`](https://github.com/gcc-mirror/gcc/blob/master/gcc/tree-switch-conversion.cc), [GCC Optimize Options](https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html), and [GCC 12 release notes](https://gcc.gnu.org/gcc-12/changes.html)
- [Ghidra decompiler `ruleaction.cc`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/decompile/cpp/ruleaction.cc)
- [angr decompiler documentation](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [radare2 book: decompilers](https://book.rada.re/arch/decompile.html)
- [Compiler Explorer API](https://github.com/compiler-explorer/compiler-explorer/blob/main/docs/API.md)
- [Godbolt, "Optimizations in C++ Compilers: A practical journey", ACM Queue 17(5), 2019](https://queue.acm.org/detail.cfm?id=3372264)
- [Microsoft, `/GS` (Buffer Security Check)](https://learn.microsoft.com/en-us/cpp/build/reference/gs-buffer-security-check)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/calling-conventions-and-stack-frames) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/linking-loading-and-stripped-binaries)
