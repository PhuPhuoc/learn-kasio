---
schema: 1
id: lifting-to-pseudocode
legacyId: phase-13-tools-and-protocols/34-lifting-to-pseudocode
title: "Nâng lên mã giả: IR, SSA và cấu trúc hóa từ đầu"
order: 34
numLabel: "34"
durationMin: 150
type: Xây dựng
language: Python, C
prereq: Phase 13 · 32 (ELF từ đầu), Phase 13 · 33 (dịch ngược và luồng điều khiển)
summary: Kết quả của trình dịch ngược là một khẳng định kèm theo một dẫn xuất bị
  che giấu. Khi bạn tự xây dựng dẫn xuất đó, mỗi dòng của kết quả trở thành thứ
  bạn có thể kiểm chứng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md
---

## Mục tiêu học tập

- Nâng các lệnh x86-64 đã giải mã lên một IR nhỏ với cờ, tải, lưu, nhánh, gọi hàm và trả về được thể hiện tường minh.
- Biến các khe khung (frame slot) thành biến cục bộ và các thanh ghi đối số System V thành tham số.
- Xây dựng SSA tối giản với các hàm phi trên biên miền thống trị (dominance frontier), rồi thế, đơn giản hóa và loại bỏ mã chết.
- Khôi phục `if`, `if` có `else`, `while` và `do while` từ đồ thị luồng điều khiển bằng hậu thống trị (post-dominator) và cạnh quay ngược (back edge).
- Giải thích phép nhân với `0x66666667` như phép chia cho 10 và chứng minh đồng nhất thức đó.
- Đọc mã giả Ghidra cho cùng các hàm, từng dòng một, và gọi tên lệnh hoặc phỏng đoán đứng sau mỗi khác biệt.

## Vấn đề

Bạn đã nhờ rea lấy mã giả của `percent_change` trong `ledger-x86_64-O1.o`. Ghidra 12.1.4 trả lời trong khoảng mười giây:

```c
undefined1  [16] percent_change(int param_1,int param_2,ulong param_3)

{
  long lVar1;
  undefined1 auVar2 [16];
  undefined1 auVar3 [16];
  
  if (param_1 != 0) {
    lVar1 = (long)((param_2 - param_1) * 100);
    auVar3._0_8_ = lVar1 / (long)param_1 & 0xffffffff;
    auVar3._8_8_ = lVar1 % (long)param_1 & 0xffffffff;
    return auVar3;
  }
  auVar2._8_8_ = 0;
  auVar2._0_8_ = param_3;
  return auVar2 << 0x40;
}
```

Mã nguồn chỉ dài bốn dòng. Nó nhận hai giá trị `int` và trả về một `int`. Ghidra báo một giá trị trả về dài 16 byte và một tham số thứ ba mà mã nguồn không có. Mười sáu byte mã máy là đúng, và Ghidra đã giải mã chính xác từng byte. Chữ ký hàm là một phỏng đoán, và không có chữ nào trong đoạn văn bản đánh dấu nó là phỏng đoán.

rea trả văn bản này dưới dạng kết quả `procedure_pseudo_code` và gắn một hạn chế vào bản ghi. Hạn chế ghi rằng "Mã giả là kết quả của trình dịch ngược Ghidra, không phải mã nguồn gốc và không tương đương văn bản với kết quả của Hopper". Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* `compare_functions` so sánh mã giả như các dòng văn bản. Bản ghi chiều đo của chính nó nói rằng "Hợp ngữ là văn bản nhà cung cấp không minh bạch" và việc chuẩn hóa relocation không có sẵn. rea không thể nhìn vào bên trong văn bản, và một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* chỉ đọc văn bản cũng không thể.

Bản ghi DX-Ball của rea cho thấy cái giá. Kết quả dịch ngược đầu tiên là `FUN_00406400(void)` gọi `__ftol()`. Khung nhìn lệnh cho thấy một đầu vào ngăn xếp và một biểu thức x87. Tác nhân chỉ tiếp tục vì hai khung nhìn mâu thuẫn nhau.

Bài học này xây dựng dẫn xuất mà trình dịch ngược che giấu. Bạn bắt đầu từ 56 lệnh mà bài 33 đã giải mã, nâng chúng lên IR, đổi tên vào SSA, đơn giản hóa và cấu trúc hóa. Sau đó bạn đặt mã giả của mình cạnh mã giả Ghidra cho `percent_change`, `grade` và `total`, rồi giải thích từng khác biệt. Các kiểm thử biên dịch đầu ra của bạn bằng clang và chạy nó đối chiếu với mã nguồn trên một lưới đầu vào.

![Sơ đồ minh họa](assets/lifting-stages-percent-change.png)

## Fixture và oracle

`code/fixtures/ledger.c` là fixture dùng chung của phần này của khóa học:

```c
int percent_change(int before, int after) {
    if (before == 0) return 0;
    return (after - before) * 100 / before;
}

int grade(int score) {
    switch (score / 10) {
    case 10:
    case 9: return 4;
    case 8: return 3;
    case 7: return 2;
    case 6: return 1;
    default: return 0;
    }
}

int total(const int *values, int count) {
    int sum = 0;
    for (int i = 0; i < count; i++) sum += values[i];
    return sum;
}
```

`grade_label` cũng nằm trong tệp và trong tệp đối tượng, và bản demo cũng nâng nó lên. Ba hàm ở trên là những hàm được kiểm thử trong bài này.

Tệp đối tượng được biên dịch bằng `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c ledger.c`. Tệp đối tượng `-O0` nằm bên cạnh cho phần khe ngăn xếp. `code/fixtures/README.md` liệt kê cả hai lệnh, mã SHA-256 của từng tệp đối tượng và lệnh rea đã tạo ra các fixture Ghidra. Bản dựng tái lập được từng byte trên bộ công cụ đã ghim phiên bản.

Oracle cho bộ giải mã là `llvm-objdump -d -r`. Văn bản của nó cho cả hai tệp đối tượng được lưu vào kho ở `ledger-x86_64-O1.objdump.txt` và `ledger-x86_64-O0.objdump.txt`. Một kiểm thử phân tích các tệp đó và so sánh từng lệnh theo địa chỉ, theo byte và theo văn bản AT&T. Nó bao phủ toàn bộ 56 lệnh ở `-O1` và từng lệnh ở `-O0`. Khi `llvm-objdump` được cài tại đường dẫn đã ghim, kiểm thử thứ hai chạy nó trực tiếp và so sánh lại.

Đây là `percent_change` như oracle in ra:

```text
0000000000000000 <percent_change>:
       0: 85 ff                        	testl	%edi, %edi
       2: 74 09                        	je	0xd <percent_change+0xd>
       4: 29 fe                        	subl	%edi, %esi
       6: 6b c6 64                     	imull	$0x64, %esi, %eax
       9: 99                           	cltd
       a: f7 ff                        	idivl	%edi
       c: c3                           	retq
       d: 31 c0                        	xorl	%eax, %eax
       f: c3                           	retq
```

## Giai đoạn 1: Từ byte tới lệnh

Bài 33 đã xây dựng bộ giải mã. Bài này giữ một bản sao nhỏ để mã chạy độc lập. Bản sao bao phủ đúng các opcode mà clang phát ra cho `ledger.c` ở `-O0` và `-O1`. Với mọi thứ khác, nó ném `DecodeError` kèm địa chỉ và byte opcode.

Bộ giải mã tuân theo thứ tự byte trong Intel SDM, Tập 2, mục 2.1. Prefix đến trước, rồi opcode, rồi ModR/M, rồi SIB, rồi displacement, rồi immediate. Mục 2.2.1 bổ sung prefix REX, một byte từ `0x40` đến `0x4F`, phải nằm ngay trước opcode. REX.W chọn toán hạng 64-bit, REX.R mở rộng trường `reg`, REX.X mở rộng chỉ mục SIB, và REX.B mở rộng `r/m` hoặc base SIB. Mục 2.1.3 định nghĩa ba trường ModR/M là `mod`, `reg` và `r/m`, cùng ba trường SIB là `scale`, `index` và `base`. Ở chế độ 64-bit, `mod = 00` với `r/m = 101` nghĩa là displacement 32-bit so với lệnh kế tiếp (mục 2.2.1.6).

| Byte opcode | Dạng | Ví dụ trong fixture |
|---|---|---|
| `01 29 31 39 85 89` | `op Ev, Gv` | `29 fe` `subl %edi, %esi` |
| `03 2b 3b 8b 8d` | `op Gv, Ev` | `03 04 97` `addl (%rdi,%rdx,4), %eax` |
| `63` với REX.W | `movsxd Gv, Ev` | `48 63 c7` `movslq %edi, %rax` |
| `69` và `6b` | `imul Gv, Ev, imm` | `48 69 c0 67 66 66 66` |
| `83 /0 /5 /7` | `add sub cmp Ev, imm8` | `83 c1 fa` `addl $-0x6, %ecx` |
| `c1 /5 /7` | `shr sar Ev, imm8` | `48 c1 f9 22` `sarq $0x22, %rcx` |
| `f7 /7` | `idiv Ev` | `f7 ff` `idivl %edi` |
| `ff /0 /4` | `inc Ev`, `jmp Ev` | `48 ff c2` `incq %rdx` |
| `70` đến `7f`, `eb`, `e8` | `jcc rel8`, `jmp rel8`, `call rel32` | `74 09` `je 0xd` |
| `99`, `c3`, `90`, `0f 1f` | `cltd`, `retq`, `nop` | `66 0f 1f 44 00 00` `nopw (%rax,%rax)` |

Lệnh `leaq (%rip), %rcx` tại `grade+0x23` dài bảy byte với displacement bằng không. Tệp đối tượng mang một relocation `R_X86_64_PC32.rodata+0x10` tại offset `0x36`, chính là trường displacement. Bộ nâng giải relocation này ở giai đoạn 3.

## Giai đoạn 2: Khối và thống trị

Khối cơ bản (basic block) là một chuỗi câu lệnh có một lối vào ở đầu và một lối ra ở cuối. Đó là định nghĩa của Allen (1970), và mọi bài báo về trình dịch ngược đều dùng lại nó. `build_blocks()` thu thập các điểm bắt đầu: điểm vào hàm, mọi đích nhảy bên trong hàm, và mọi địa chỉ ngay sau một lệnh nhảy hoặc trả về. Mỗi khối lấy các khối kế tiếp từ lệnh cuối của nó. Một nhánh có điều kiện có hai khối kế tiếp, còn `jmp` có một. `ret` không có khối kế tiếp, và một khối kết thúc bằng lệnh thường sẽ rơi xuống điểm bắt đầu kế tiếp.

`total` ở `-O1` có năm khối:

| Khối | Các lệnh | Khối kế tiếp |
|---|---|---|
| `0x40` | `testl %esi, %esi` rồi `jle 0x5c` | `0x5c`, `0x44` |
| `0x44` | `movl %esi, %ecx`, `xorl %edx, %edx`, `xorl %eax, %eax`, `nopw` | `0x50` |
| `0x50` | `addl (%rdi,%rdx,4), %eax`, `incq %rdx`, `cmpq %rdx, %rcx`, `jne 0x50` | `0x50`, `0x5b` |
| `0x5b` | `retq` | lối ra |
| `0x5c` | `xorl %eax, %eax` rồi `retq` | lối ra |

`immediate_dominators()` là thuật toán lặp của Cooper, Harvey và Kennedy (2001). Nó duyệt các khối theo thứ tự sau duyệt ngược (reverse postorder) và lấy giao các bộ thống trị của những khối tiền nhiệm đã xử lý cho đến khi không còn thay đổi. Trên các đồ thị nhỏ như thế này, nó hoàn tất trong hai lượt. Với `total`, nó nói rằng `0x44` thống trị `0x50`. Nó cũng nói rằng `0x50` thống trị chính nó qua cạnh quay ngược, và đó là cách giai đoạn 8 tìm ra vòng lặp.

Hàm này chạy thêm hai lần nữa. `dominance_frontiers()` dùng nó cho SSA ở giai đoạn 5. `post_dominators()` chạy nó trên đồ thị đảo với một nút lối ra ảo để tìm các điểm nối ở giai đoạn 8.

## Giai đoạn 3: Nâng lên một IR nhỏ

IR có sáu loại câu lệnh: `Assign`, `Store`, `Branch`, `Jump`, `IndirectJump` và `Return`. Biểu thức gồm hằng số, biến, phép toán nhị phân có độ rộng, ép kiểu (`sext`, `zext`, `trunc`) và các phép tải (load). Có thêm năm dạng chỉ tồn tại để bị đơn giản hóa về sau: `Flags`, `Cond`, `Concat`, `SignFill` và `Symbolic`.

Các thanh ghi là biến được đặt tên theo họ 64-bit của chúng. Một lệnh ghi vào `%eax` là một `Assign` cho `rax` với độ rộng 32, và một lệnh đọc `%eax` là đọc `rax` ở độ rộng 32. Ở chế độ 64-bit, một lệnh ghi 32-bit mở rộng bằng không vào toàn bộ thanh ghi, nên một lần đọc 64-bit về sau của cùng giá trị là một `zext`. Bộ nâng không biết định nghĩa đang đạt tới (reaching definition), nên nó ghi lại độ rộng khi đọc và để SSA chèn ép kiểu ở giai đoạn 5.

| Lệnh | Câu lệnh IR |
|---|---|
| `subl %edi, %esi` | `flags = cmp(esi, edi)` rồi `esi = esi - edi` |
| `testl %edi, %edi` | `flags = test(edi, edi)` |
| `je 0xd` | `if je(flags) goto 0xd else goto 0x4` |
| `xorl %eax, %eax` | `eax = 0` |
| `cltd` | `edx = signfill(eax)` |
| `idivl %edi` | `dividend = edx:eax`, `eax = dividend / edi`, `edx = dividend % edi` |
| `movslq %edi, %rax` | `rax = sext64(edi)` |
| `sarq $0x22, %rcx` | `rcx = rcx >>s 34` |
| `shrq $0x3f, %rax` | `rax = rax >>u 63` |
| `addl (%rdi,%rdx,4), %eax` | `flags = add(eax, load32(rdi + rdx * 4))` rồi `eax = eax + load32(rdi + rdx * 4)` |
| `leaq (%rip), %rcx` với relocation của nó | `rcx = &.rodata+0x14` |
| `pushq %rbp`, `movq %rsp, %rbp`, `subq $0x10, %rsp`, `popq %rbp` | không có gì, chỉ là thao tác khung |
| `retq` | `return rax` |

### Cờ là một biến

Mọi lệnh thiết lập mã điều kiện đều ghi vào một biến tên là `flags`, và mọi lệnh nhảy có điều kiện đều đọc nó. `cmp a, b` ghi `cmp(a, b)`, `test a, b` ghi `test(a, b)`, và `sub` ghi cùng dạng `cmp` như một tác dụng phụ. `jcc` trở thành `Branch(Cond(cc, flags), target, fallthrough)`. Mã điều kiện quyết định toán tử so sánh khi hai bên gặp nhau ở giai đoạn 6:

| Mã | Sau `cmp(a, b)` | Sau `test(a, a)` |
|---|---|---|
| `je` | `a == b` | `a == 0` |
| `jne` | `a != b` | `a != 0` |
| `jl`, `jge`, `jle`, `jg` | `<`, `>=`, `<=`, `>` có dấu | so sánh có dấu với 0 |
| `jb`, `jae`, `jbe`, `ja` | `<`, `>=`, `<=`, `>` không dấu | so sánh không dấu với 0 |

`xorl %eax, %eax` được nâng thẳng thành `eax = 0`. Các cờ mà nó thiết lập được ghi dưới dạng cờ kiểu `add` mà không lệnh nhảy nào trong fixture đọc. Idiom `xor` quan trọng ở `grade`, nơi Ghidra đã làm mất nó.

### cltd và idiv

`cltd` điền bit dấu của `%eax` vào `%edx`. `idivl %edi` chia cặp 64-bit `%edx:%eax` cho `%edi`, đặt thương vào `%eax` và phần dư vào `%edx`. Bộ nâng ghi cặp này vào một biến tạm tên là `dividend` trước. Câu lệnh phần dư sau đó đọc `%eax` cũ chứ không đọc thương vừa tính. Trong SSA, nửa cao thể hiện dưới dạng `signfill` của nửa thấp. Bộ đơn giản hóa rút cặp về nửa thấp, và phép chia trở thành một phép `/` 32-bit.

### Khe ngăn xếp ở -O0

Ở `-O0`, clang giữ mọi biến cục bộ trong khung. `percent_change` lưu `%edi` vào `-0x8(%rbp)` và `%esi` vào `-0xc(%rbp)`, rồi đọc lại chúng ở mọi lần dùng. Bộ nâng theo dõi `pushq %rbp` đi sau bởi `movq %rsp, %rbp`. Sau đoạn mở đầu đó, một toán hạng bộ nhớ có base là `%rbp`, không có chỉ mục và có displacement trở thành biến tên `local_<hex>`. `-0x8(%rbp)` là `local_8`, `-0xc(%rbp)` là `local_c`.

Bản thân các lệnh khung không sinh ra IR, và `subq` cùng `addq` trên `%rsp` cũng vậy. Mọi toán hạng bộ nhớ khác vẫn là `Load` hoặc `Store`.

### Relocation

`leaq (%rip), %rcx` trong `grade` có displacement bằng không trong tệp. Relocation tại offset `0x36` ghi `R_X86_64_PC32.rodata+0x10`. Trình liên kết sẽ ghi `S + A - P` vào trường này. `S` là địa chỉ của `.rodata`, `A` là addend `0x10`, và `P` là địa chỉ của trường. Lệnh sau đó tính `next_ip + disp = (P + 4) + S + A - P = S + A + 4`.

Bộ nâng thực hiện cùng phép tính số học đó mà không cần trình liên kết. Offset đích là addend cộng với khoảng cách từ trường đến cuối lệnh, `0x10 + 4 = 0x14`. IR ghi `rcx = &.rodata+0x14`, và bảng ở đó chứa năm giá trị `int` là `1, 2, 3, 4, 4`.

## Giai đoạn 4: Tham số từ quy ước gọi hàm

System V AMD64 psABI, mục 3.2.3, truyền các đối số loại INTEGER qua `%rdi`, `%rsi`, `%rdx`, `%rcx`, `%r8`, `%r9`, theo thứ tự đó. Kết quả trả về trong `%rax` và sau đó là `%rdx`. Mục 3.2.1 nói rằng `%rbp`, `%rbx` và `%r12` đến `%r15` thuộc về bên gọi và phải được giữ nguyên. Mọi thanh ghi khác thuộc về bên được gọi.

`collect_params()` áp dụng một quy tắc: một thanh ghi đối số được đọc trước mọi lần ghi trong hàm là một tham số. Thanh ghi cao nhất như vậy cố định số lượng tham số, nên một hàm đọc `%rsi` mà không bao giờ đọc `%rdi` vẫn có hai tham số. `percent_change` đọc `%edi` và `%esi`, nên nó có `param_1` và `param_2`. `grade` chỉ đọc `%edi`. `total` đọc `%rdi` như một địa chỉ cơ sở 64-bit và `%esi` như một bộ đếm 32-bit.

Giờ thì `param_3` của Ghidra đã có lời giải thích. `idivl` ghi `%rdx`, và psABI cho phép giá trị trả về INTEGER 128-bit nằm trong `%rax:%rdx`. Trong một tệp đối tượng không có bên gọi để nói giá trị trả về rộng bao nhiêu. Ghidra giữ cả hai thanh ghi làm giá trị trả về.

Trên đường đi qua nhánh không, `xorl %eax, %eax` chỉ ghi `%eax`. Ghidra đọc `%rdx` ở đó như một đầu vào của hàm, và đầu vào đó trở thành `param_3`. Các lệnh là đúng. Chữ ký là một phỏng đoán về những phần mà các lệnh để ngỏ.

## Giai đoạn 5: SSA, mỗi định nghĩa một tên

Sau khi nâng, `grade` ghi vào `rax` bốn lần và `rcx` ba lần. Cytron, Ferrante, Rosen, Wegman và Zadeck (1991) định nghĩa dạng gán đơn tĩnh (static single assignment). Mỗi biến được gán đúng một lần, và các hàm phi tại điểm nối chọn giữa những định nghĩa đạt tới đó. Việc xây dựng của họ có hai bước. Mục 5.1 đặt các hàm phi bằng biên miền thống trị, và mục 5.2 đổi tên mọi định nghĩa và mọi lần dùng bằng một lượt duyệt trên cây thống trị. `insert_phis()` và `rename()` theo hai mục đó.

Danh sách SSA của `total` cho thấy việc xây dựng tạo ra gì:

```text
block 0x44 -> 0x50
  ecx_1 = esi_0
  edx_1 = 0
  eax_1 = 0
block 0x50 -> 0x50, 0x5b
  eax_2 = phi(0x44: eax_1, 0x50: eax_3)
  rdx_2 = phi(0x44: edx_1, 0x50: rdx_3)
  flags_2 = phi(0x44: flags_1, 0x50: flags_5)
  flags_3 = add(eax_2, load32(rdi_0 + rdx_2 * 4))
  eax_3 = eax_2 + load32(rdi_0 + rdx_2 * 4)
  flags_4 = inc(rdx_2, 1)
  rdx_3 = rdx_2 + 1
  flags_5 = cmp(zext64(ecx_1), rdx_3)
  if jne(flags_5) goto 0x50 else goto 0x5b
```

Phiên bản 0 của một thanh ghi là giá trị của nó khi vào hàm. `esi_0` và `rdi_0` là các tham số. Đầu vòng lặp `0x50` có hai khối tiền nhiệm, khối thiết lập và chính nó, nên mọi biến có định nghĩa trong vòng lặp đều nhận một phi ở đó. Phi `flags_2` chết ngay khi vừa sinh ra. SSA tối giản đặt nó vì `flags` có định nghĩa ở cả hai khối tiền nhiệm, và giai đoạn 6 loại bỏ nó vì không có gì đọc nó.

Bước đổi tên cũng sửa độ rộng. `edx_1 = 0` là một định nghĩa 32-bit còn `rdx_3 = rdx_2 + 1` là 64-bit, nên phi `rdx_2` lấy độ rộng lớn hơn. Lần đọc `%rcx` trong `cmpq %rdx, %rcx` là 64-bit trong khi định nghĩa `ecx_1 = esi_0` là 32-bit, nên lần dùng trở thành `zext64(ecx_1)`. Mọi ép kiểu trong mã giả cuối cùng đều đến từ quy tắc này.

Phần "lite" nằm ở cách thoát khỏi SSA. `coalesce_webs()` gộp mỗi phi với các đối số của nó thành một biến, gọi là web, và cho web đó một tên. Cách này hiệu quả với những dạng mà trình biên dịch phát ra cho các hàm này. Nó có thể hỏng trên các phép sao chép song song, nơi hai phi tại một điểm nối trao đổi giá trị cho nhau, và bài học không xử lý trường hợp đó. Mục 7 của Cytron mô tả cách thoát tổng quát thông qua tô màu.

## Giai đoạn 6: Đơn giản hóa, thế biểu thức, loại bỏ mã chết

`optimize()` lặp ba lượt cho đến khi không còn thay đổi. Bộ đơn giản hóa viết lại biểu thức từ dưới lên theo các quy tắc sau:

| Trước | Sau |
|---|---|
| `Cond(je, cmp(a, b))` | `a == b`, và tương tự cho chín mã còn lại |
| `Cond(jle, test(a, a))` | `a <= 0` |
| `x + (-6)` | `x - 6` |
| `trunc32(zext64(x))` với `x` là 32-bit | `x` |
| `trunc32(a + b)` trên toán hạng 64-bit | `trunc32(a) + trunc32(b)` |
| `(signfill(x): x) / d` | `x / d` ở độ rộng 32 |
| `load32(base + idx * 4)` | `base[idx]` |
| `trunc32(p >>s 34) + trunc32(p >>u 63)` với `p = sext64(x) * 0x66666667` | `x / 10` |

Phép thế tiến (forward substitution) đưa một định nghĩa vào chỗ dùng duy nhất của nó. Quy tắc có ba điều kiện. Chỗ dùng nằm trong cùng khối. Chỗ dùng là một câu lệnh chứ không phải phi. Khi định nghĩa chứa một phép tải, không có phép lưu hay lời gọi nào nằm giữa định nghĩa và chỗ dùng. Hằng số hoặc địa chỉ vùng được thế ở mọi nơi trừ khi vào phi, vì đối số của phi phải giữ dạng biến cho web.

Việc loại bỏ mã chết xóa một phép gán hoặc một phi mà đích của nó không có chỗ dùng và biểu thức của nó không chứa lời gọi nào. Thứ tự các lượt rất quan trọng. Trong `percent_change`, phần dư `edx_2 = dividend_1 % edi_0` là chết, nên nó bị loại trước. Việc đó để lại `edx_1 = signfill(eax_1)` với một chỗ dùng, nên nó được thế vào `dividend_1 = edx_1:eax_1`.

Quy tắc cặp sau đó rút `signfill(eax_1):eax_1` về `eax_1`, và phép chia trở thành `eax_1 / edi_0`. Giờ `eax_1 = esi_1 * 100` có một chỗ dùng, và `esi_1 = esi_0 - edi_0` cũng có một chỗ dùng, nên cả hai được đưa vào câu lệnh return. Các định nghĩa `flags` đã được thế vào điều kiện nhánh và biến mất. Bốn lệnh trở thành một dòng:

```c
return (param_2 - param_1) * 100 / param_1;
```

### Phép nhân 0x66666667

`grade` chia điểm số cho 10, và clang không phát ra `idiv`. Nó phát ra `imulq $0x66666667, %rax, %rax`, rồi `sarq $0x22, %rcx` trên một bản sao, rồi `shrq $0x3f, %rax`, rồi cộng hai kết quả. Granlund và Montgomery, "Division by Invariant Integers using Multiplication" (PLDI 1994), mô tả phương pháp này. Trình biên dịch chọn một hệ số nhân `m` và một độ dịch `s`. Với mọi `x` trong miền, `(x * m) >> s` phải bằng `x / d`.

Ở đây `m = 0x66666667 = 1717986919` và `s = 34`. Phép tính số học khớp: `2^34 / 10 = 1717986918.4`, và làm tròn lên được `1717986919`. Sai số là `m * 10 - 2^34 = 6`. Để đồng nhất thức đúng với mọi `x` 32-bit, sai số nhân `2^31` phải nhỏ hơn `2^34`, nên sai số phải nhiều nhất là 8. Sáu không lớn hơn tám, nên `(x * m) >> 34` bằng `floor(x / 10)` với mọi `int` không âm.

Với `x` âm, phép làm tròn xuống đi ra xa số không trong khi C làm tròn về phía số không. `shrq $0x3f` tách bit dấu của tích, là 1 đúng khi `x` âm. Cộng nó vào sẽ sửa phép làm tròn.

`magic_divisor(m, s)` kiểm tra một cặp ứng viên. Nó tính `d` là thương nguyên của `2^s` chia cho `m` và thử `d` cùng `d + 1`. Nó chấp nhận một `d` chỉ khi `m` bằng phần trần của `2^s / d` và biên sai số thỏa. Cùng hệ số nhân đó với `s = 33` cho `d = 5`, cũng đúng, vì `0x66666667` cũng là phần trần của `2^33 / 5`. Một kiểm thử đối chiếu đồng nhất thức với `c_div(x, 10)` trên 2.406 giá trị, gồm cả hai đầu của miền `int`.

Khi bật nhận dạng, `grade` đọc thành `ecx_1 = param_1 / 10 - 6;`. Khi tắt nhận dạng, bản demo in dạng thô:

```c
rax_1 = (long)param_1 * 0x66666667;
ecx_1 = (int)(rax_1 >> 34) + (int)((unsigned long)rax_1 >> 63) - 6;
```

Cả hai đều biên dịch được và đều tính ra cùng giá trị. Hãy giữ công tắc này. Khi bạn đọc mã từ một trình biên dịch mà mình chưa nghiên cứu, dạng thô mới là dạng trung thực.

## Giai đoạn 7: Kiểu từ cách dùng

Mã máy có độ rộng và không có kiểu. `infer_types()` biến ba loại bằng chứng thành kiểu C. Một web mà mọi định nghĩa của nó rộng 32 bit là `int`, còn web 64-bit là `long`. Một web là địa chỉ cơ sở của phép truy cập phần tử `base[idx]` với phần tử 4 byte là `int *`. Kiểu con trỏ lan theo các phép sao chép và phi, nên `local_8 = param_1` ở `-O0` khiến cả hai đều là `int *`. Kiểu trả về là độ rộng của giá trị trong các câu lệnh `return`.

Kết quả cho `total` là `int total(int *param_1, int param_2)`. Ghidra viết `int total(long param_1,uint param_2)`. Cả hai đều nhất quán với các lệnh. Bộ nâng dùng phép tải có hệ số tỉ lệ làm bằng chứng con trỏ. Ghidra giữ độ rộng thanh ghi và viết phép truy cập dưới dạng `*(int *)(param_1 + uVar2 * 4)`. Không bên nào thấy được `const`, và không bên nào phân biệt được `int *` với `unsigned *`.

Lee, Avgerinos và Brumley (TIE, NDSS 2011) mô tả việc khôi phục kiểu như bài toán giải ràng buộc trên một dàn (lattice). Kết quả là một cận trên và một cận dưới thay vì một phỏng đoán duy nhất. Noonan, Loginov và Cok (Retypd, PLDI 2016) bổ sung tính đa hình và đệ quy. Họ báo cáo độ phủ 98 phần trăm trên các chú thích con trỏ `const` nhờ những idiom mà trình biên dịch để lại. Bài này dùng hai quy tắc rẻ nhất từ hướng nghiên cứu đó và nêu rõ những gì chúng không thấy được.

Phép toán không dấu được giữ trong biểu thức chứ không trong kiểu của biến. `ja` sau `cmpl $0x4, %ecx` in ra là `(unsigned int)ecx_1 > 4`, và `shrq` in ra là `(unsigned long)rax_1 >> 63`. Các biến vẫn có dấu để người đọc thấy giá trị thanh ghi và đúng một chỗ mà lệnh xử lý nó như không dấu.

## Giai đoạn 8: Cấu trúc hóa từ đồ thị

Cifuentes (1994), chương 6, so khớp các vùng của đồ thị với các dạng của ngôn ngữ bậc cao. Vòng lặp đến trước (6.6.1), rồi nhánh hai chiều (6.6.2), rồi nhánh n chiều (6.6.3). Yakdan, Eschweiler, Gerhards-Padilla và Smith (NDSS 2015) đi con đường khác. Họ suy ra điều kiện mà mỗi nút thực thi và dựng cấu trúc từ những điều kiện đó, không dùng dạng cố định. Động lực của họ là một phép đo. Hex-Rays trên một mẫu sinh ra 1.571 câu lệnh `goto` trong 49.514 dòng, tức một câu mỗi 32 dòng, còn phương pháp cấu trúc hóa của họ sinh ra không câu nào trên 1.530 hàm coreutils.

`structure()` là một thành viên nhỏ của họ thứ nhất. Nó cần hai dữ kiện từ giai đoạn 2. Hậu thống trị trực tiếp (immediate post-dominator) của một khối kết thúc bằng `Branch` là điểm nối của nhánh. Cạnh quay ngược là một cạnh tới khối thống trị nguồn của nó. Vòng lặp tự nhiên là tập các khối đến được nguồn của cạnh quay ngược mà không đi qua đầu vòng lặp.

Với một `Branch` có điểm nối `j`:

- Nếu `j` là đích nhảy, phát ra `if (!cond) { vùng fallthrough }` và tiếp tục tại `j`.
- Nếu `j` là đường rơi xuống (fallthrough), phát ra `if (cond) { vùng target }` và tiếp tục tại `j`.
- Nếu `j` là lối ra của hàm, cả hai nhánh đều trả về. Phát nhánh nhỏ hơn dưới dạng `if (cond) {... }` và nhánh kia sau nó, không có `else`. Đây là kiểu trả về sớm trong `percent_change` và `total`.
- Nếu không thuộc các trường hợp trên, phát ra `if (cond) { target } else { fallthrough }` và tiếp tục tại `j`. Đây là `percent_change` ở `-O0`, nơi cả hai nhánh đều lưu `local_4` và gặp nhau ở đoạn kết thúc.

Với một đầu vòng lặp:

- Nếu đầu vòng lặp kết thúc bằng `Branch` với một khối kế tiếp nằm ngoài vòng lặp, phát ra `while (cond) { body }`. `total` ở `-O0` có dạng này: đầu vòng lặp so sánh `local_14` với `local_c` và thoát ra khi `jge`.
- Nếu đầu vòng lặp cũng là khối có cạnh quay ngược, hoặc khối chốt (latch) thoát ra thay vì quay lại, phát ra `do { body } while (cond);`. `total` ở `-O1` có dạng này: khối `0x50` cộng, tăng, so sánh và nhảy về chính nó.

Một `IndirectJump` kết thúc một khối không có khối kế tiếp. `grade` ở `-O0` là một bảng nhảy thực sự, `jmpq *%rax` qua năm offset tương đối tại `.rodata+0x0`, và bài 33 giải các đích đó. Ở đây bộ nâng in một ghi chú thay thế. Bốn khối tại `0x76`, `0x7f`, `0x88` và `0x91` chỉ đến được qua phép nhảy gián tiếp nên không được nâng. Bài lab thực hành sẽ thêm `switch`.

### -O1 đã làm gì với switch

Ở `-O1`, clang không giữ bảng nhảy cho `grade`. Nó tính `score / 10 - 6` và so sánh kết quả với 4 như một số không dấu. Rồi nó tải giá trị trả về từ một bảng năm mục kiểu `int` tại `.rodata+0x14`. Phép so sánh không dấu là một lệnh bao phủ cả `score / 10 < 6` lẫn `score / 10 > 10`. Một hiệu âm là một giá trị không dấu lớn, nên nó trượt cùng phép kiểm tra.

Bảng chứa `1, 2, 3, 4, 4` cho các thương từ 6 đến 10. Câu lệnh `switch` với năm câu `return` trở thành một `if` và một lần đọc mảng. Bộ nâng phát ra đúng như vậy, và đặt tên bảng là `lookup_14` theo offset vùng của nó.

Độ dài của bảng là một suy đoán theo kinh nghiệm. `table_values()` đọc từ đầu bảng đến offset `.rodata` kế tiếp mà bất kỳ relocation nào trong `.text` tham chiếu tới, hoặc đến cuối vùng. Trong tệp đối tượng này, offset được tham chiếu kế tiếp là `0x28`, bảng của `grade_label`, nên `lookup_14` có `(0x28 - 0x14) / 4 = 5` mục. Phép so sánh không dấu với 4 cũng khớp. Ghidra cũng không biết độ dài. Nó viết `*(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4)`, một địa chỉ byte cộng với offset, và để năm giá trị đó cho người đọc tự tra.

## Đặt cạnh Ghidra

Bản demo in từng cặp. Văn bản Ghidra đến từ `code/fixtures/ghidra/*.json`, các bản ghi Evidence mà rea trả về ngày 2026-10-14. Lệnh là `npx -y rea-agents@6.5.0 decompile ledger-x86_64-O1.o <function> --provider ghidra --format json`. Mỗi bản ghi mang `confidence: observed` và `authority: shipped-artifact`. Văn bản là quan sát được. Các khẳng định bên trong văn bản là dẫn xuất, và các bản ghi không nói khẳng định nào trong số đó là dẫn xuất.

### percent_change

```text
lifter                                         | ghidra
-----------------------------------------------+-----------------------------------------------
int percent_change(int param_1, int param_2)   | undefined1  [16] percent_change(int param_1,int param_2,ulong param_3)
{                                              | {
  if (param_1 == 0) {                          |   long lVar1;
    return 0;                                  |   undefined1 auVar2 [16];
  }                                            |   undefined1 auVar3 [16];
  return (param_2 - param_1) * 100 / param_1;  |   if (param_1 != 0) {
}                                              |     lVar1 = (long)((param_2 - param_1) * 100);
                                               |     auVar3._0_8_ = lVar1 / (long)param_1 & 0xffffffff;
                                               |     auVar3._8_8_ = lVar1 % (long)param_1 & 0xffffffff;
                                               |     return auVar3;
                                               |   }
                                               |   auVar2._8_8_ = 0;
                                               |   auVar2._0_8_ = param_3;
                                               |   return auVar2 << 0x40;
                                               | }
```

| Khác biệt | Lệnh hoặc phỏng đoán |
|---|---|
| Kiểu trả về `undefined1 [16]` so với `int` | Phỏng đoán. `idivl` ghi `%rax` và `%rdx`, và không có bên gọi nào cố định độ rộng trả về. Cả hai thanh ghi đều được giữ. |
| `param_3` | Phỏng đoán đi theo từ điều trên. Trên đường đi qua nhánh không, chỉ `%eax` được ghi, nên `%rdx` được đọc như một đầu vào. |
| `lVar1 / (long)param_1 & 0xffffffff` so với `/ param_1` | Lệnh. `cltd` cộng với `idivl` là phép chia 64-bit của một giá trị 32-bit đã mở rộng dấu, bị cắt về 32 bit. Cả hai văn bản mô tả điều đó. Bản của chúng ta rút cặp này bằng quy tắc `signfill`. |
| `lVar1 % (long)param_1` được giữ | Đi theo kiểu trả về. Phần dư trong `%rdx` là chết trong phân tích của chúng ta và còn sống trong phân tích của Ghidra. |
| `if (param_1 != 0)` với trường hợp bằng không nằm sau | Thứ tự lệnh. `je 0xd` nhảy tới nhánh trả về giá trị không. Ghidra đặt nhánh tính toán lên trước, chúng ta đặt nhánh nhỏ hơn lên trước. Cả hai đều đúng. |
| `return auVar2 << 0x40` | Phỏng đoán. Một giá trị 16 byte với `param_3` ở nửa thấp, được dịch vào nửa cao, là cách trình dịch ngược biểu diễn `%rax = 0` khi `%rdx` chưa biết. |

Phiên bản đã sửa trong `code/fixtures/ghidra/ledger-x86_64-O1.ghidra-repaired.c` chỉ sửa hàm này, và kiểm thử so nó với mã nguồn trên 81 cặp đầu vào.

### grade

```text
lifter                                         | ghidra
-----------------------------------------------+-----------------------------------------------
static const int lookup_14[5] = {1, 2, 3, 4, 4}; | uint grade(int param_1)
int grade(int param_1)                         | {
{                                              |   uint uVar1;
  int eax_1;                                   |   uint uVar2;
  int ecx_1;                                   |   
                                               |   uVar2 = param_1 / 10 - 6;
  ecx_1 = param_1 / 10 - 6;                    |   uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);
  eax_1 = 0;                                   |   if (uVar2 < 5) {
  if ((unsigned int)ecx_1 <= 4) {              |     uVar1 = *(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4);
    eax_1 = lookup_14[(unsigned long)(unsigned int)ecx_1]; |   }
  }                                            |   return uVar1;
  return eax_1;                                | }
}                                              |
```

| Khác biệt | Lệnh hoặc phỏng đoán |
|---|---|
| `param_1 / 10 - 6` ở cả hai | Lệnh. Cả hai đều nhận ra idiom `0x66666667`. |
| `uVar1 = -(param_1 >> 0x1f) ^ (uint)(... >> 0x3f)` so với `eax_1 = 0` | Lệnh `xorl %eax, %eax` tại `grade+0x1a`. Thanh ghi bằng không. Ghidra biểu diễn phép `xor` thành bit dấu của `param_1` xor với bit dấu của tích, hai cách viết của cùng một bit, và không triệt tiêu chúng. Giá trị là 0 với mọi `int`, và kiểm thử chứng minh điều đó trên 141 điểm số. Một người đọc tin vào văn bản sẽ tưởng rằng giá trị mặc định phụ thuộc vào điểm số. |
| `uVar2 < 5` so với `(unsigned int)ecx_1 <= 4` | Lệnh `cmpl $0x4, %ecx` rồi `ja`. Cùng một điều kiện. Ghidra gán kiểu `uint` cho `uVar2`, chúng ta ép kiểu tại chỗ dùng. |
| `*(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4)` so với `lookup_14[...]` | Lệnh cộng với relocation. Ghidra tải tệp đối tượng với `.rodata` tại `0x001000a0`, nên `0x001000b4` là `.rodata + 0x14`. Nó áp dụng relocation và giữ một địa chỉ byte. Chúng ta đặt tên bảng và đọc năm giá trị của nó. |
| Kiểu trả về `uint` so với `int` | Phỏng đoán ở cả hai phía. Các lệnh chỉ nói 32 bit. |

### total

```text
lifter                                         | ghidra
-----------------------------------------------+-----------------------------------------------
int total(int *param_1, int param_2)           | int total(long param_1,uint param_2)
{                                              | {
  int eax_1;                                   |   int iVar1;
  int ecx_1;                                   |   ulong uVar2;
  long rdx_1;                                  |   
                                               |   if (0 < (int)param_2) {
  if (param_2 <= 0) {                          |     uVar2 = 0;
    return 0;                                  |     iVar1 = 0;
  }                                            |     do {
  ecx_1 = param_2;                             |       iVar1 = iVar1 + *(int *)(param_1 + uVar2 * 4);
  rdx_1 = 0;                                   |       uVar2 = uVar2 + 1;
  eax_1 = 0;                                   |     } while (param_2 != uVar2);
  do {                                         |     return iVar1;
    eax_1 = eax_1 + param_1[rdx_1];            |   }
    rdx_1 = rdx_1 + 1;                         |   return 0;
  } while ((unsigned long)(unsigned int)ecx_1 != rdx_1); | }
  return eax_1;                                |
}                                              |
```

| Khác biệt | Lệnh hoặc phỏng đoán |
|---|---|
| `int *param_1` so với `long param_1` | Suy luận ở phía chúng ta từ `addl (%rdi,%rdx,4), %eax`. Ghidra giữ nguyên độ rộng. |
| `uint param_2` và `(int)param_2` so với `int param_2` | Ghidra chọn kiểu không dấu vì `cmpq %rdx, %rcx` so sánh bộ đếm đã mở rộng bằng không. Chúng ta giữ `int` và ép kiểu tại phép so sánh. |
| `do { } while` ở cả hai | Lệnh `jne 0x50` từ khối nhảy về chính nó. Trình biên dịch đã xoay vòng lặp. Tệp đối tượng `-O0` giữ nguyên `while`. |
| `ecx_1 = param_2` được giữ so với `param_2 != uVar2` | Quy tắc thế của chúng ta chỉ ở trong một khối. Phép sao chép `movl %esi, %ecx` nằm trong khối thiết lập còn phép so sánh nằm trong vòng lặp, nên biến được giữ lại. Ghidra đã lan truyền nó. |
| `(unsigned long)(unsigned int)ecx_1` | Lệnh. `movl %esi, %ecx` mở rộng bằng không, và phép so sánh 64-bit đọc toàn bộ thanh ghi. |

Kiểm thử hành vi biên dịch văn bản Ghidra cho `grade` và `total` mà không sửa gì. Nó thêm hai dòng `typedef` và một định nghĩa cho `DAT_001000b4` từ hai mươi byte tại `.rodata+0x14`. Cả hai hàm khớp với mã nguồn trên toàn lưới đầu vào.

## Nghiên cứu nói gì về việc đọc mã giả

LLM4Decompile (EMNLP 2024) đo riêng Ghidra đạt 20,12 phần trăm khả năng thực thi lại trên HumanEval-Decompile. Khoảng một trong năm hàm biên dịch lại được và vượt qua các khẳng định đi kèm bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)*. Tinh chỉnh đầu ra của Ghidra bằng mô hình 6,7B của họ nâng con số đó lên 52,74 phần trăm. DecompileBench (Findings of ACL 2025) chạy sáu trình dịch ngược công nghiệp và sáu phương pháp LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trên 23.400 hàm từ 130 chương trình. Đầu ra của LLM đọc dễ hơn và có độ đúng chức năng thấp hơn 52,2 phần trăm.

Liu, Raff và Micinski (arXiv 2609.05370, tháng 9 năm 2026) giải thích khoảng cách này. Họ dùng 300 hàm thư viện từ GitHub và 287 hàm gắn với CVE. Mô hình tinh chỉnh mạnh nhất nâng tỷ lệ biên dịch được của Ghidra từ 75 lên 90 phần trăm trong khi tỷ lệ khớp hành vi giảm từ 74 xuống 62 phần trăm. Các ứng viên vượt qua mọi kiểm thử trong bộ đánh giá chuẩn vẫn lệch nhau trên các đầu vào được fuzz. Điều đó xảy ra ở 4,9 phần trăm trường hợp trên tám hệ thống, và lên tới 13 phần trăm với một hệ thống. Có tới một phần mười các lỗ hổng đã công bố biến mất khỏi mã đã tinh chỉnh.

Nguyên nhân họ truy ra rất đơn giản. Các trường, kiểu, hàm được gọi và rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* bị bịa ra đã thay thế những ẩn số hiển nhiên mà trình dịch ngược để lại trong văn bản.

Đó là lý do bộ nâng in `(unsigned long)(unsigned int)ecx_1` thay vì một cái tên đẹp hơn. Nó in một ghi chú thay cho `switch` với phép nhảy chưa giải quyết, và `lookup_14` thay cho một nhãn mà mô hình sẽ bịa ra. Mỗi dòng đều có một dẫn xuất bạn có thể đọc trong `code/main.py`. `undefined1 [16]` của Ghidra xấu xí và trung thực. Còn `int percent_change(int, int)` sạch sẽ của một mô hình tinh chỉnh thì đúng vì lý do sai. Mô hình đó cũng sẽ sinh ra một chữ ký sạch sẽ nhưng sai trên hàm kế tiếp.

## Xây dựng

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode
python3 code/main.py
```

Bản demo giải mã cả bốn hàm của tệp đối tượng `-O1` và so sánh từng lệnh với văn bản `llvm-objdump` đã lưu. Với `percent_change`, `grade` và `total`, nó in IR trước SSA, danh sách SSA có các hàm phi, và mã giả đặt cạnh văn bản Ghidra. Rồi nó in `grade` với chế độ nhận dạng phép chia tắt, các phiên bản `-O0` của `percent_change`, `total` và `grade_label`, và một bản tóm tắt:

```json
{
  "functions": ["grade", "grade_label", "percent_change", "total"],
  "instructions": 56,
  "blocks": {"percent_change": 3, "grade": 3, "total": 5, "grade_label": 4},
  "phis": {"percent_change": 0, "grade": 1, "total": 2, "grade_label": 1},
  "objdumpDifferences": 0
}
```

Hãy đọc `code/main.py` theo thứ tự này:

1. `read_object()` đọc các header vùng, bảng ký hiệu và các vùng `.rela` của một tệp đối tượng liên kết lại được ELF64.
2. `decode_one()` và `render_att()` giải mã một lệnh và in nó theo cách `llvm-objdump` làm.
3. `build_blocks()`, `immediate_dominators()` và `dominance_frontiers()` xây dựng các dữ kiện đồ thị.
4. `lift_insn()` biến một lệnh thành các câu lệnh IR và giải relocation.
5. `insert_phis()` và `rename()` xây dựng SSA và chèn ép kiểu độ rộng.
6. `make_simplifier()`, `substitute_once()` và `remove_dead_code()` chạy bên trong `optimize()`.
7. `collect_params()`, `coalesce_webs()` và `infer_types()` đặt tên và gán kiểu cho các web.
8. `structure()` cùng `post_dominators()` và `natural_loops()` phát ra thân hàm C.
9. `lift_function()` nối các giai đoạn lại với nhau và `lift_all()` nâng cả một tệp đối tượng với chữ ký các hàm được gọi.

## Sử dụng

Để nâng một hàm từ tệp đối tượng của riêng bạn, hãy biên dịch nó bằng `clang -target x86_64-unknown-linux-gnu -c` rồi gọi `lift_all(read_object(path))`. Khi bộ giải mã ném `DecodeError`, hãy đọc byte opcode từ thông báo và tìm nó trong bảng opcode của SDM. Rồi thêm một mục vào các bảng ở đầu tệp. Khi bộ nâng ném lỗi ở một mnemonic, hãy thêm một quy tắc vào `lift_insn()`. Khi bộ cấu trúc hóa phát ra một `goto`, hãy in đồ thị bằng `IrPrinter` và quyết định quy tắc dạng nào còn thiếu. Mỗi lần bổ sung đều nhỏ và mỗi lần đều được kiểm tra đối chiếu với `llvm-objdump` hoặc clang bằng các kiểm thử hiện có.

Khi có cài Ghidra, hãy chạy rea trên cùng hàm và đặt hai văn bản cạnh nhau. Hãy điền bảng khác biệt trước khi tin vào bất kỳ văn bản nào. Một khác biệt có lệnh đứng sau là một lựa chọn trình bày. Một khác biệt không có lệnh đứng sau là một phỏng đoán, và phỏng đoán có thể nằm ở cả hai phía.

## Lab tương tác

### Lab A: một hàm qua năm giai đoạn

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode/code
python3 -q
```

Chạy:

```python
from main import *
obj = read_object(FIXTURES / "ledger-x86_64-O1.o")
lifted = lift_function(obj, "percent_change")
for insn in lifted.decoded: print(f"0x{insn.address:x}: {insn.raw.hex(' ')}  {insn.att()}")
print(lifted.ir_text)
print(lifted.ssa_text)
print(lifted.pseudocode)
```

Hãy theo `%esi` từ `subl %edi, %esi` tới `esi_1 = esi_0 - edi_0` tới `(param_2 - param_1)`. Byte `fe` là ModR/M của `subl`, với `mod = 11`, `reg = edi` và `r/m = esi`.

### Lab B: idiom phép chia

```python
print(lift_function(obj, "grade", recognize_division=False).pseudocode)
print(magic_divisor(0x66666667, 34), magic_divisor(0x66666667, 33), magic_divisor(0x66666667, 31))
```

Dòng đầu in phép nhân và các phép dịch thô. Dòng thứ hai in `10 5 None`. Hãy tìm hiểu tại sao cùng hệ số nhân đó chia cho 5 với một độ dịch ít hơn, và tại sao độ dịch 31 không thỏa biên sai số.

### Lab C: một tệp đối tượng mới làm bộ giải mã dừng lại

Biên dịch fixture ở `-O2` và nâng nó lên:

```bash
clang -target x86_64-unknown-linux-gnu -O2 -fno-asynchronous-unwind-tables -c fixtures/ledger.c -o "$TMPDIR/ledger-O2.o"
python3 -c 'from main import *; from pathlib import Path; import os; lift_all(read_object(Path(os.environ["TMPDIR"]) / "ledger-O2.o"))'
```

Bộ giải mã dừng tại `0x56` với thông báo `opcode 81 is outside the fixture subset`. Opcode `81` là dạng nhóm 1 với immediate 32-bit. Lệnh là `andl $0x7ffffff8, %edx`, và clang đã dùng nó trong vòng lặp được vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa của `total`. Hãy thêm nó cạnh `0x83` trong `decode_one()`, chạy lại, và ghi lại opcode nào làm bạn dừng tiếp theo. Tập con lớn dần từng mục một, và mỗi mục đều được kiểm tra đối chiếu với `llvm-objdump`.

### Lab D: giá trị mặc định của Ghidra trong grade

```python
print(ghidra_pseudocode("grade"))
for score in (-25, 0, 59, 60, 100, 115):
    sign = -(score >> 31)
    product_sign = ((score * 0x66666667) & ((1 << 64) - 1)) >> 63
    print(score, sign ^ product_sign)
```

Mỗi dòng in ra 0. Biểu thức `uVar1` của Ghidra là đúng mà khó đọc, còn lệnh `xorl %eax, %eax` nói điều đó trong hai byte.

## Lab thực hành

Thêm khôi phục `switch` cho `grade` ở `-O0`.

Yêu cầu:

- Đọc năm relocation trong `.rela.rodata` của `ledger-x86_64-O0.o`, mỗi cái là `R_X86_64_PC32.text+offset`, và tính năm đích case từ bảng tại `.rodata+0x0`.
- Thêm một kết thúc `Switch` vào IR với biểu thức chỉ mục, danh sách đích và đích mặc định lấy từ lệnh `ja` trước phép tải bảng.
- Cho khối switch một khối kế tiếp cho mỗi đích để các bộ thống trị, hậu thống trị và SSA tiếp tục hoạt động.
- Phát ra `switch (local_10) { case 0:... }` với một `case` cho mỗi đích và đoạn kết thúc dùng chung sau điểm nối.
- Giữ ghi chú cho mọi phép nhảy gián tiếp mà bạn không xác định được biên của bảng.
- Biên dịch kết quả bằng clang và so nó với mã nguồn trên lưới điểm số trong các kiểm thử.

Thành công có nghĩa là `grade` ở `-O0` và `grade` ở `-O1` tạo ra cùng đầu ra trên toàn lưới, với một `switch` và không có `goto`.

## Lab có chấm điểm

Năm câu hỏi về các fixture của bài học này. Hãy tìm câu trả lời cho từng câu bằng mã bạn đã xây dựng, rồi ghi vào `code/lab_answers.json`. Ghi số dưới dạng số hoặc chuỗi hex như `"0x40"`, và danh sách dưới dạng mảng JSON.

1. `t1`: số tham số mà quy ước gọi hàm cấp cho percent_change ở -O1.
2. `t2`: số hàm phi trong dạng SSA của total ở -O1.
3. `t3`: số chia mà magic_divisor tìm được cho 0x66666667 với độ dịch 34.
4. `t4`: câu lệnh cuối cùng của mã giả percent_change ở -O1, dưới dạng một dòng văn bản.
5. `t5`: kiểu C được khôi phục của param_1 trong total ở -O1.

Kiểm tra câu trả lời của bạn:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode
python3 code/lab.py
```

Bộ kiểm tra tính từng giá trị mong đợi từ `code/main.py` trên các fixture đã lưu. Nó in `PASS`, `FAIL` hoặc `TODO` cho từng bài và một điểm số, và nó thoát với mã 0 chỉ khi cả năm bài đều đạt. `python3 code/lab.py my-answers.json` kiểm tra một tệp khác. `code/tests/test_lab.py` chứng minh rằng bộ kiểm tra chấp nhận đáp án đúng và bác bỏ đáp án sai.

### Xem nó chạy

Cỗ máy [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?opt=O0) chạy bài học này dưới dạng nút nâng, chốt kiểu, đồ gá cấu trúc hóa và máy in, cùng IR, SSA và mã giả mà `code/main.py` in ra. Liên kết này mở tệp đối tượng `-O0`: ba khe ngăn xếp trở thành biến cục bộ và đồ gá đóng cả hai hàm kẹp cho if/else.

## Sản phẩm

Bài học này tạo ra `outputs/skill-lifting-to-pseudocode.md`. Hãy dùng nó để nâng một hàm với dẫn xuất cho từng dòng và để điền bảng khác biệt đối chiếu với văn bản của một trình dịch ngược. Sản phẩm yêu cầu phần dịch ngược tham chiếu, các relocation, quy ước gọi hàm, kiểm tra biên dịch, so sánh hành vi và một phán quyết cho mọi dòng khác biệt.

## Kiểm chứng

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/34-lifting-to-pseudocode
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Bộ kiểm thử có 25 kiểm thử. Việc kiểm chứng chứng minh:

- bộ giải mã khớp với văn bản `llvm-objdump` đã lưu trên từng lệnh của cả hai tệp đối tượng, và khớp với `llvm-objdump` trực tiếp khi nó được cài
- REX, ModR/M, SIB và offset trường displacement của `leaq (%rip), %rcx` được giải mã đúng như SDM mô tả
- một opcode nằm ngoài tập con ném `DecodeError` thay vì phỏng đoán
- bộ đọc ELF liệt kê bốn hàm và ba relocation trong `.text`
- `total` có năm khối, `0x44` thống trị `0x50`, và `0x50` là đầu vòng lặp với chính nó là thân
- `%rdi` và `%rsi` trở thành `param_1` và `param_2`, và `param_1` trong `total` là `int *`
- `test` và `cmp` với `je`, `jle`, `ja` và `jge` trở thành `==`, `<=`, `>` không dấu và `<`
- SSA đặt hai hàm phi còn sống tại đầu vòng lặp của `total` và không đặt hàm nào trong `percent_change`
- mã giả của `percent_change`, `grade` và `total` bằng văn bản mong đợi
- `grade` đọc thành `param_1 / 10 - 6` khi bật nhận dạng và thành phép nhân thô khi tắt nhận dạng
- `0x66666667` với độ dịch 34 chia cho 10, với độ dịch 33 chia cho 5, và đồng nhất thức đúng trên lưới
- các khe ngăn xếp ở `-O0` trở thành `local_4`, `local_8`, `local_c`, và con trỏ khung không bao giờ xuất hiện
- bảng tại `.rodata+0x14` đọc thành `1, 2, 3, 4, 4` qua relocation
- phép nhảy gián tiếp trong `grade` ở `-O0` được báo cáo cùng bốn khối chưa nâng
- các fixture Ghidra chứa giá trị trả về 16 byte, `param_3`, phép `xor` chưa đơn giản hóa và `long param_1`
- sáu đơn vị được phát ra biên dịch được bằng `clang -std=c11 -Wall -Werror` cho `x86_64-unknown-linux-gnu`
- các hàm đã nâng, văn bản Ghidra đã sửa và mã nguồn in ra cùng 232 dòng trên lưới đầu vào

## Các chế độ hỏng trong thực tế

| Hỏng | Cách đọc yếu báo cáo | Dẫn xuất phải cho thấy |
|---|---|---|
| Trình dịch ngược mở rộng giá trị trả về | "trả về một cấu trúc 16 byte" | `idivl` ghi `%rdx`, và không có bên gọi nào cố định độ rộng |
| Trình dịch ngược thêm một tham số | "nhận ba đối số" | Thanh ghi chỉ bị đọc trên một đường vì độ rộng trả về đã bị phỏng đoán |
| Idiom không được nhận dạng | "nhân với một hằng số ma thuật" | Hệ số nhân là phần trần của `2^s / d` và biên sai số thỏa |
| Idiom được nhận dạng nhưng làm mất phép `xor` | "giá trị mặc định phụ thuộc vào đầu vào" | `xorl %eax, %eax` ghi số không, hai cách viết của một bit triệt tiêu nhau |
| Con trỏ bị gán kiểu số nguyên | "nhận một long" | Một phép tải 4 byte có hệ số tỉ lệ từ thanh ghi là bằng chứng con trỏ |
| Độ dài bảng chưa biết | "đọc vượt quá bảng" | Offset được tham chiếu kế tiếp hoặc cuối vùng chặn biên, và phép kiểm tra phạm vi khớp |
| Dạng vòng lặp bị hiểu sai | "vòng lặp while" | Đầu vòng lặp không có lối thoát, khối chốt nhảy về, nên là `do while` |
| Phép nhảy gián tiếp bị phỏng đoán | "switch với năm case" | Các đích đến từ `.rela.rodata`, hoặc phép nhảy được báo cáo là chưa giải quyết |
| Thế biểu thức xuyên qua một phép lưu | "một biểu thức" | Một giá trị đã tải bị dời qua một phép lưu hoặc lời gọi sẽ đổi nghĩa |
| Mô hình tinh chỉnh sửa văn bản | "biên dịch được và trông đúng" | Tỷ lệ biên dịch lên, độ khớp hành vi xuống, rào chắn bịa ra thay thế ẩn số hiển nhiên |
| Bộ giải mã phỏng đoán opcode lạ | "phần dịch ngược trông ổn" | `DecodeError` kèm địa chỉ và byte, rồi một mục bảng được kiểm tra đối chiếu `llvm-objdump` |

## Nguyên tắc vận hành

Hãy xem mã giả như một dẫn xuất mà bạn chưa nhìn thấy. Hãy tái tạo nó từ các lệnh bằng một bộ nâng mà bạn có thể đọc. Đặt hai văn bản cạnh nhau, và ghi lại lệnh hoặc phỏng đoán đứng sau mỗi dòng khác nhau. Hãy biên dịch cả hai và chạy cả hai đối chiếu với mã nguồn khi bạn có mã nguồn. Một dòng không có lệnh đứng sau vẫn chỉ là phỏng đoán, dù nó đọc gọn gàng đến đâu.

## Đọc thêm

- [Intel SDM Tập 2, chương 2, Instruction Format](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [System V AMD64 psABI, mục 3.2, Function Calling Sequence](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Cytron và cộng sự, Efficiently Computing Static Single Assignment Form and the Control Dependence Graph, TOPLAS 1991](https://doi.org/10.1145/115372.115320)
- [Cooper, Harvey, Kennedy, A Simple, Fast Dominance Algorithm, 2001](https://www.cs.tufts.edu/~nr/cs257/archive/keith-cooper/dom14.pdf)
- [Cifuentes, Reverse Compilation Techniques, luận án tiến sĩ, QUT 1994](https://eprints.qut.edu.au/36820/)
- [Yakdan và cộng sự, No More Gotos, NDSS 2015](https://www.ndss-symposium.org/ndss2015/ndss-2015-programme/no-more-gotos-decompilation-using-pattern-independent-control-flow-structuring-and-semantics/)
- [Granlund, Montgomery, Division by Invariant Integers using Multiplication, PLDI 1994](https://doi.org/10.1145/178243.178249)
- [Lee, Avgerinos, Brumley, TIE, NDSS 2011](https://www.ndss-symposium.org/ndss2011/tie-principled-reverse-engineering-of-types-in-binary-programs/)
- [Noonan, Loginov, Cok, Polymorphic Type Inference for Machine Code, PLDI 2016](https://arxiv.org/abs/1603.05495)
- [LLM4Decompile, EMNLP 2024](https://arxiv.org/abs/2403.05286)
- [DecompileBench, Findings of ACL 2025](https://aclanthology.org/2025.findings-acl.1194/)
- [Liu, Raff, Micinski, When LLM Decompilers Recompile More and Preserve Less, 2026](https://arxiv.org/abs/2609.05370)
- [Ghi chú nhà cung cấp Ghidra của rea 6.5.0](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/ghidra-provider.md)
- Mã nguồn rea 6.5.0 tại thẻ `3b79af2` mà bài này mô tả: `src/domain/functionComparisonDimensions.ts`, `website/evidence/dx-ball-sound-pan.md`.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/disassembly-and-control-flow) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/evidence-confidence-and-unknowns)
