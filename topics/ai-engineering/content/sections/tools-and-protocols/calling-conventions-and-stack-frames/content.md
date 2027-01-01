---
schema: 1
id: calling-conventions-and-stack-frames
legacyId: phase-13-tools-and-protocols/38-calling-conventions-and-stack-frames
title: "Quy ước gọi hàm và khung ngăn xếp: System V, Windows x64 và AArch64"
order: 38
numLabel: "38"
durationMin: 140
type: Build
language: Python, C, hợp ngữ x86-64 và AArch64
prereq: Phase 13 · 32 (ELF from scratch), Phase 13 · 33 (dịch ngược và luồng
  điều khiển)
summary: Một bản dịch ngược (disassembly) cho thấy hàm đọc những thanh ghi nào.
  Chỉ có ABI mới nói các thanh ghi đó có ý nghĩa gì, và ABI được chọn bởi phần
  đầu tệp đối tượng (object header), nên bài này đọc phần đầu trước rồi mới kiểm
  tra từng thanh ghi theo quy tắc đã đặt nó vào đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames/docs/en.md
---

## Mục tiêu học tập

- Chọn quy ước gọi hàm từ phần đầu tệp đối tượng: ELF x86-64 là System V psABI, COFF AMD64 là Microsoft x64, ELF AArch64 là AAPCS64, Mach-O arm64 là biến thể của Apple.
- Giải mã prologue của một hàm từng byte một cho mỗi ABI và đặt mọi thanh ghi được lưu, địa chỉ trả về và con trỏ khung ở đúng độ lệch của nó so với con trỏ ngăn xếp lúc vào hàm.
- Suy ra các thanh ghi tham số của một hàm từ những thanh ghi mà nó đọc trước khi ghi, và các ô tham số trên ngăn xếp từ các lệnh nạp phía trên con trỏ ngăn xếp lúc vào hàm.
- Phân biệt các chuỗi thanh ghi độc lập của System V với các ô theo vị trí của Microsoft x64, và phân biệt cả hai với hai bộ đếm NGRN và NSRN của AAPCS64.
- Kiểm tra mọi suy luận đối chiếu với chữ ký trong mã nguồn, quy tắc trong đặc tả, và dữ liệu unwind của chính trình biên dịch trong `.pdata`, `.xdata`, và `.eh_frame`.
- So sánh cách Ghidra, IDA, Binary Ninja, radare2, rizin, và angr đặt tên và khôi phục cùng những sự kiện đó, và ghi lại nơi kết quả của chúng không khớp với mã nguồn.

## Vấn đề

Bạn biên dịch `convention.c` cho Linux x86-64 với `-O2` và hỏi radare2 6.2.4 về các tham số của `eight_args`. Nó trả lời bảy tham số: `rdi`, `rsi`, `rdx`, `r8`, `r9`, `rsp+0x8`, và `rsp+0x10`. Mã nguồn C có tám tham số. Các byte đọc `%rcx` đúng một lần, trong `leaq (%rdx,%rcx), %rax`, và bước khôi phục biến của công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* không đếm một thanh ghi chỉ xuất hiện bên trong một địa chỉ.

Sau đó bạn mở bản dựng Windows của cùng tệp trong rizin 0.9.1. Nó báo quy ước là `amd64` và tìm thấy `r8`, `rcx`, `rdx`, cùng ba ô ngăn xếp. Đối tượng là COFF, nên quy ước là Microsoft x64, tham số thanh ghi thứ tư là `r9`, và có bốn ô ngăn xếp. Hai công cụ Bỏ sót những thanh ghi khác nhau trong cùng mã nguồn.

Một bản danh sách là một chuỗi lệnh. Một quy ước gọi hàm là một hợp đồng nằm ngoài bản danh sách: thanh ghi nào mang tham số, thanh ghi nào bên bị gọi phải giữ nguyên, địa chỉ trả về và các tham số ngăn xếp nằm ở đâu, và bên gọi phải để những gì phía trên con trỏ ngăn xếp. Bốn tài liệu định nghĩa các hợp đồng quan trọng ở đây. System V AMD64 psABI (Phiên bản 1.0, bản dựng ngày 12 tháng 3 năm 2025) mục 3.2.1 đến 3.2.3. Các trang Microsoft x64 calling convention, stack usage, và prolog and epilog (ngày trang từ 2018-12-17 đến 2025-03-19). Arm AAPCS64 bản phát hành 2025Q4 (23 tháng 1 năm 2026) mục 6.1 đến 6.9. Ghi chú nền tảng arm64 của Apple. Bài này đọc những quy tắc đó, áp dụng chúng cho một tệp C được biên dịch theo ba cách, và xây dựng trình phân tích biến một bản danh sách thành một danh sách vị trí tham số, thanh ghi được lưu, và độ lệch khung đã được kiểm tra.

![Sơ đồ minh họa](assets/re-38-three-frames.png)

## Một phần đầu tệp chọn bộ quy tắc

`convention.c` có mười hai hàm: `leaf_add`, `eight_args`, `mixed`, `by_value`, `big_ret`, `sum_varargs`, `keeps`, và năm hàm gọi các hàm `extern` có cùng hình dạng. Các struct dùng `long long`, vì `long` có 4 byte trên đích MSVC và 8 byte trên những đích khác, và một struct thay đổi kích thước sẽ thay đổi quy ước. Apple clang 17.0.0 biên dịch nó bảy lần từ máy này: `-target x86_64-unknown-linux-gnu`, `x86_64-pc-windows-msvc`, và `aarch64-unknown-linux-gnu` ở `-O0` và `-O2`, và `arm64-apple-macos` ở `-O2`. Không có header Linux hay Windows nào được cài, nên tệp tự khai báo những gì nó cần và chỉ include `stdarg.h` và `stddef.h` của riêng clang.

`describe_object()` trong `code/main.py` đọc số magic 4 byte và một trường máy và gọi tên hợp đồng:

| Phần đầu | Trường | Giá trị | Bộ quy tắc |
|---|---|---|---|
| `7f 45 4c 46` ELF | `e_machine` ở độ lệch 0x12 | 62 | System V AMD64 psABI |
| `64 86` COFF | `Machine` ở độ lệch 0 | 0x8664 | Microsoft x64 |
| `7f 45 4c 46` ELF | `e_machine` | 183 | AAPCS64 |
| `cf fa ed fe` Mach-O 64 | `cputype` ở độ lệch 4 | 0x0100000c | AAPCS64 với khác biệt của Apple |

Ba hợp đồng bất đồng ở gần như mọi hàng của bảng sau. Mọi giá trị đều được trích từ tài liệu được nêu tên ở hàng tiêu đề, và mọi giá trị đều được một kiểm thử đối chiếu với các fixture.

| Quy tắc | System V psABI | Microsoft x64 | AAPCS64 |
|---|---|---|---|
| Tham số nguyên | `%rdi %rsi %rdx %rcx %r8 %r9`, thanh ghi trống tiếp theo | `RCX RDX R8 R9`, theo vị trí | `x0` đến `x7`, theo NGRN |
| Tham số dấu phẩy động | `%xmm0` đến `%xmm7`, thanh ghi trống tiếp theo | `XMM0` đến `XMM3`, theo vị trí | `v0` đến `v7`, theo NSRN |
| Kết quả nguyên | `%rax`, rồi `%rdx` | `RAX` | `x0`, rồi `x1` |
| Kết quả dấu phẩy động | `%xmm0`, rồi `%xmm1` | `XMM0` | `v0` |
| Kết quả quá lớn cho thanh ghi | địa chỉ được truyền trong `%rdi` "as if it were the first argument", trả về trong `%rax` | con trỏ trong `RCX`, các tham số dịch sang phải, trả về trong `RAX` | địa chỉ trong `x8`, `x0` đến `x7` không bị đụng tới |
| Được bên bị gọi giữ | `%rbp %rbx %r12` đến `%r15` | `RBX RBP RDI RSI RSP R12` đến `R15`, `XMM6` đến `XMM15` | `r19` đến `r29`, `SP`, 64 bit thấp của `v8` đến `v15` |
| Tham số ngăn xếp đầu tiên khi vào hàm | `8(%rsp)` | `40(%rsp)`, phía trên một vùng lưu bóng (shadow store) 32 byte | `0(sp)` |
| Phía dưới con trỏ ngăn xếp | vùng đỏ (red zone) 128 byte | "considered volatile" | không có red zone (Apple: 128 byte) |
| Căn chỉnh tại lời gọi | `(%rsp + 8)` bội số của 16 khi vào hàm | căn chỉnh 16 byte ngoài prolog và epilog | `SP mod 16 = 0` |
| Dấu hiệu variadic | `%al` chứa cận trên số thanh ghi vector được dùng | số thực được nhân đôi vào thanh ghi nguyên | không có trong thanh ghi; Apple dùng các ô ngăn xếp 8 byte |

## System V: hai chuỗi thanh ghi độc lập và một vùng đỏ

psABI 3.2.3 phân loại mỗi eightbyte của mỗi tham số là INTEGER, SSE, hoặc MEMORY rồi gán thanh ghi từ hai danh sách không tương tác với nhau. "INTEGER" lấy "the next available register of the sequence %rdi, %rsi, %rdx, %rcx, %r8 and %r9". SSE lấy `%xmm0` đến `%xmm7`. "If there are no registers available for any eightbyte of an argument, the whole argument is passed on the stack", còn các tham số bộ nhớ "are pushed on the stack in reversed (right-to-left) order".

`eight_args(a, b, c, d, e, f, g, h)` ở `-O2` dài 27 byte:

```text
      10: 48 01 fe                     	addq	%rdi, %rsi
      13: 48 8d 04 0a                  	leaq	(%rdx,%rcx), %rax
      17: 48 01 f0                     	addq	%rsi, %rax
      1a: 4c 01 c0                     	addq	%r8, %rax
      1d: 4c 01 c8                     	addq	%r9, %rax
      20: 48 03 44 24 08               	addq	0x8(%rsp), %rax
      25: 48 03 44 24 10               	addq	0x10(%rsp), %rax
      2a: c3                           	retq
```

Sáu thanh ghi, rồi hai lệnh nạp ở `8(%rsp)` và `16(%rsp)`. Hình 3.3 của psABI đặt "memory argument eightbyte 0" ở `16(%rbp)` khi `%rbp` là đáy khung, tức `8(%rsp)` khi vào hàm trước bất kỳ lệnh push nào. `g` ở 8, `h` ở 16.

`mixed(int i, double d, long long l, float f)` cho thấy hai danh sách. Các số nguyên lấy `%edi` và `%rsi`, thanh ghi INTEGER thứ nhất và thứ hai. Số double và float lấy `%xmm0` và `%xmm1`, thanh ghi SSE thứ nhất và thứ hai. Lệnh đầu tiên là `cvtsi2sd %edi, %xmm2`, và `%xmm2` là thanh ghi nháp mà hàm ghi trước khi đọc. Một trình phân tích coi đích của `cvtsi2sd` là một lần đọc sẽ bịa ra tham số dấu phẩy động thứ ba. radare2 đã làm đúng như vậy và báo `mixed` là `(double arg1, double arg2, double arg3)` trong `xmm0`, `xmm1`, `xmm2`.

`by_value(struct pair p)` truyền một struct 16 byte như hai eightbyte INTEGER trong `%rdi` và `%rsi`, và trả về nó theo cùng cách: `leaq 0x1(%rdi), %rax; leaq -0x1(%rsi), %rdx; retq`. `big_ret(long long seed)` trả về 32 byte, thuộc lớp MEMORY, và psABI nói "the caller provides space for the return value and passes the address of this storage in %rdi as if it were the first argument". `seed` chuyển sang `%rsi`, và hàm bắt đầu bằng `movq %rdi, %rax` vì "On return %rax will contain the address that has been passed in by the caller in %rdi".

Vùng đỏ là dấu hiệu khác của System V. psABI 3.2.2: "The 128-byte area beyond the location pointed to by %rsp is considered to be reserved and shall not be modified by signal or interrupt handlers." Ở `-O0`, `eight_args` là `pushq %rbp; movq %rsp, %rbp` rồi sáu lệnh lưu vào `-0x8(%rbp)` đến `-0x30(%rbp)` mà không có `subq`. Các lệnh lưu nằm 48 byte dưới con trỏ ngăn xếp. Bản `-O2` của `sum_varargs` cấp 88 byte bằng `subq $0x58, %rsp` rồi ghi vùng lưu thanh ghi ở `-0x58(%rsp)` xuống `-0x80(%rsp)`: 128 byte dưới con trỏ ngăn xếp, tức toàn bộ vùng đỏ. Biên dịch cùng tệp với `-mno-red-zone` thì `leaf_add` có thêm một `pushq %rax` và một `addq $0x8, %rsp` để giữ 8 byte biến cục bộ của nó phía trên con trỏ ngăn xếp.

Các lời gọi variadic thêm một thanh ghi. "%al is used as hidden argument to specify the number of vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* registers used", một cận trên từ 0 đến 8. `call_varargs` đặt nó bằng `xorl %eax, %eax` ở `-O2` và `movb $0x0, %al` ở `-O0`. `sum_varargs` đọc nó trước: `testb %al, %al; je` bỏ qua tám lệnh lưu `movaps %xmmN` khi không có thanh ghi vector nào được dùng.

## Microsoft x64: vị trí, vùng lưu bóng và không có vùng đỏ

Các quy tắc Microsoft dựa vào vị trí. "Integer arguments are passed in registers RCX, RDX, R8, and R9. Floating point arguments are passed in XMM0L, XMM1L, XMM2L, and XMM3L." và "Any floating-point and double-precision arguments in the first four parameters are passed in XMM0 - XMM3, depending on position." Cùng `mixed` đó đến dưới dạng `%ecx`, `%xmm1`, `%r8`, `%xmm3`: ô 0 là int nên `RCX`; ô 1 là double nên `XMM1`; ô 3 là float nên `XMM3`. `XMM0` và `XMM2` để trống.

Bên gọi cũng phải chừa chỗ. "The caller must always allocate sufficient space to store four register parameters, even if the callee doesn't take that many parameters." Các trang gọi đó là shadow store hoặc home addresses, và bốn ô này "effectively owned by the called function". Khi vào hàm `0(%rsp)` là địa chỉ trả về, `8(%rsp)` đến `39(%rsp)` là bốn ô home, và tham số ngăn xếp đầu tiên ở `40(%rsp)`. `eight_args` ở `-O2` đọc `0x28(%rsp)`, `0x30(%rsp)`, `0x38(%rsp)`, `0x40(%rsp)`: 40, 48, 56, 64.

Phía bên gọi cho thấy phép tính. `call8` ở `-O2` là `subq $0x48, %rsp` rồi lưu 5, 6, 7, 8 vào `0x20(%rsp)` đến `0x38(%rsp)` trước `movl $1, %ecx` và những lệnh tương tự. 72 byte là 32 cho shadow store, 32 cho bốn tham số ngăn xếp, và 8 để địa chỉ trả về nằm trên ranh giới 16 byte. `call_varargs` chỉ có tham số thanh ghi mà vẫn cấp `subq $0x28, %rsp`: 32 cho shadow store và 8 để căn chỉnh. `keeps` push ba thanh ghi không biến đổi (24 byte) rồi `subq $0x20, %rsp`, để `ext` tìm thấy shadow store 32 byte của nó phía dưới địa chỉ trả về.

Struct tuân theo quy tắc riêng. "Any argument that doesn't fit in 8 bytes, or isn't 1, 2, 4, or 8 bytes, must be passed by reference." và "16-byte arguments are passed by reference." Do đó `by_value` nhận một con trỏ tới bản sao trong `%rdx`, sau một con trỏ kết quả ẩn trong `%rcx`: "the caller must allocate memory for the return value and pass a pointer to it as the first argument. The remaining arguments are then shifted one argument to the right." `call_pair` tạo bản sao ở `0x20(%rsp)` bằng `movaps`, truyền `leaq 0x20(%rsp), %rdx`, truyền bộ đệm kết quả bằng `leaq 0x38(%rsp), %rcx`, và đọc `.b` trở lại từ `0x40(%rsp)`.

Không có vùng đỏ. "All memory beyond the current address of RSP is considered volatile: The OS, or a debugger, may overwrite this memory during a user debug session, or an interrupt handler." `leaf_add` ở `-O0` cần 8 byte biến cục bộ và lấy chúng bằng `pushq %rax` khi vào hàm và `popq %rcx` trước `retq`, hai lệnh một byte thay cho một `subq` và một `addq`. Trang stack-usage định nghĩa hàm lá được phép làm điều này: "A leaf function is one that does not require a function table entry. It can't make changes to any nonvolatile registers, including RSP".

Các hàm bị gọi variadic lưu thanh ghi của chúng vào vị trí home. "For vararg or unprototyped functions, any floating point values must be duplicated in the corresponding general-purpose register." `sum_varargs` ở `-O2` lưu `%rdx`, `%r8`, `%r9` vào `0x18(%rsp)`, `0x20(%rsp)`, `0x28(%rsp)` sau một `pushq %rax`, tức độ lệch lúc vào hàm là 16, 24, 32: vị trí home của tham số thanh ghi thứ hai, thứ ba, và thứ tư. `va_list` của nó là `leaq 0x18(%rsp), %rax`, vị trí home của `%rdx`, tham số không tên đầu tiên.

## AAPCS64, và những gì Apple thay đổi

AAPCS64 6.8.2 đi qua một danh sách quy tắc với hai bộ đếm. C.9: một tham số nguyên "is copied to the least significant bits in x[NGRN]" và NGRN tăng lên. C.1 làm điều tương tự với tham số dấu phẩy động bằng NSRN. C.12: một hợp phần (composite) có tối đa `8 - NGRN` double-word được "copied into consecutive general-purpose registers". C.13 đặt "The NGRN is set to 8" khi một tham số được đưa lên ngăn xếp, nên không có gì trở lại thanh ghi sau đó. `eight_args` dùng `x0` đến `x7` và không bao giờ đụng tới ngăn xếp. `mixed` là `w0`, `d0`, `x1`, `s1`. `by_value` là `x0` và `x1` cả vào lẫn ra.

6.9 nói một kết quả có thể được truyền trong thanh ghi "is returned in the same registers", ngược lại "The address of the memory block shall be passed as an additional argument to the function in x8". `big_ret` ghi `str x0, [x8]`, `stur q0, [x8, #0x8]`, `str x9, [x8, #0x18]` và không bao giờ ghi `x0`. `call_big` đặt `mov x8, sp`, và `seed` ở lại `x0`, vì 6.9 thêm "there is no requirement for the callee to preserve the value stored in x8" và `x8` không phải một trong các thanh ghi tham số.

6.1.1: "A subroutine invocation must preserve the contents of the registers r19-r29 and SP." 6.4.5.2: tại một giao diện công khai "SP mod 16 = 0". Ngăn xếp là full-descending và "No thread is permitted to access (for reading or for writing) the inactive region" phía dưới nó, nên `leaf_add` ở `-O0` trên Linux phát ra `sub sp, sp, #0x10` cho 8 byte biến cục bộ, nơi System V dùng vùng đỏ.

6.4.6 định nghĩa bản ghi khung (frame record): "a frame record of two 64-bit values on the stack ... The lowest addressed double-word shall point to the previous frame record and the highest addressed double-word shall contain the value passed in LR on entry to the current function." và "The location of the frame record within a stack frame is not specified." clang cho thấy cả hai vị trí trong cùng một tệp này. `keeps` ở `-O2` trên Linux đặt bản ghi ở đáy bằng `stp x29, x30, [sp, #-0x30]!; mov x29, sp`. Cùng hàm đó ở `-O0` đặt nó ở trên cùng bằng `sub sp, sp, #0x20; stp x29, x30, [sp, #0x10]; add x29, sp, #0x10`.

Ghi chú arm64 của Apple giữ nguyên thanh ghi và căn chỉnh nhưng thay đổi khung, vùng đỏ, và các lời gọi variadic. "The frame pointer register (x29) must always address a valid frame record. Some functions, such as leaf functions or tail calls, may opt not to create an entry in this list." Bản dựng Apple của `keeps` lưu `x22, x21, x20, x19` trước rồi đặt bản ghi ở trên cùng: `stp x29, x30, [sp, #0x20]; add x29, sp, #0x20`. "The platforms reserve register x18. Don't use this register." "The ARM64 red zone consists of the 128 bytes immediately below the stack pointer", và clang vẫn phát ra `sub sp, sp, #0x10` cho hàm lá `-O0`, nên trình biên dịch không dùng nó theo mặc định. Tham số variadic được gán "to the appropriate number of 8-byte stack slots" và "the type va_list is an alias for char*". `call_varargs` trên Apple lưu 10, 20, 30 vào `[sp]`, `[sp, #8]`, `[sp, #0x10]` và chỉ truyền `w0`; bản dựng Linux truyền `w1`, `w2`, `w3` và gọi đuôi bằng `b extva`. `sum_varargs` của Apple đọc `add x8, sp, #0x10`, con trỏ ngăn xếp của bên gọi, làm `va_list`; `sum_varargs` của Linux lưu `x1` đến `x7` và `q0` đến `q7` vào một khung 224 byte và khởi tạo các trường cấu trúc `__gr_offs` thành -56 và `__vr_offs` thành -128 bằng một `mov x8, #-0x38; movk x8, #0xff80, lsl #32`.

Ký hiệu cũng khác. Mach-O thêm tiền tố `_` cho mọi ký hiệu C, nên bản danh sách hiển thị `_keeps` và hàm đầu tiên xuất hiện dưới nhãn riêng `ltmp0`. Trình phân tích đổi tên nhãn thông qua bảng ký hiệu.

## Giải mã một prologue bằng tay, ba lần

`keeps(int n)` gọi `ext(i)` trong một vòng lặp và giữ `n`, `i`, và `acc` qua lời gọi, nên mọi ABI đều phải lưu thanh ghi. Hãy đọc những byte đầu tiên của bản dựng `-O2` cho mỗi đích.

System V, 4 byte:

1. `55` là `push r64` với thanh ghi ở ba bit thấp: `50 + 5`, `%rbp`. Độ sâu 8, `%rbp` được lưu ở độ lệch vào hàm -8.
2. `41 56`: `41` là REX với bit `B` được bật, `56` là `50 + 6`. REX.B mở rộng 6 thành 14: `pushq %r14` ở -16.
3. `53` là `50 + 3`: `pushq %rbx` ở -24.

Ba lệnh push là 24 byte. Địa chỉ trả về thêm 8, và 32 là bội số của 16, nên `callq ext` bên trong vòng lặp được căn chỉnh mà không cần `subq`. Không có `movq %rsp, %rbp`, nên bản dựng này không có con trỏ khung. Thân hàm dùng `%rbp` làm thanh ghi được bên bị gọi giữ để chứa `acc` (`xorl %ebp, %ebp`, `addl %eax, %ebp`). Epilog là hình ảnh đối xứng: `5b 41 5e 5d c3`.

Microsoft x64, 7 byte:

1. `56` là `pushq %rsi` ở -8. `57` là `pushq %rdi` ở -16. `53` là `pushq %rbx` ở -24. Cả ba đều không biến đổi ở đây, và `RDI` và `RSI` từng là thanh ghi tham số dưới System V.
2. `48 83 ec 20`: REX.W, opcode `83 /5` với một immediate 8 bit, ModRM `ec` là `11 101 100`: `subq $0x20, %rsp`. Độ sâu 56.

56 cộng địa chỉ trả về là 64, được căn chỉnh. 32 byte đó là shadow store mà `ext` được nợ. Trang epilog chỉ cho phép "an add RSP,constant or lea RSP,constant[FPReg], followed by a series of zero or more 8-byte register pops and a return or a jmp", và các byte là `48 83 c4 20 5b 5f 5e c3`.

AArch64, 16 byte trong bốn từ, little-endian:

1. `a9bd7bfd` là `stp` với pre-index. Bit 31:30 `10` chọn thanh ghi 64 bit, bit 25:23 `011` chọn pre-index, bit 22 là 0 cho lệnh lưu. imm7 ở bit 21:15 là `1111010`, tức -6, nhân với 8: -48. Rt2 ở 14:10 là 30, Rn ở 9:5 là 31 (`sp`), Rt ở 4:0 là 29. `stp x29, x30, [sp, #-0x30]!`: con trỏ ngăn xếp giảm 48, `x29` vào -48 và `x30` vào -40.
2. `f9000bf5` là `str` với độ lệch không dấu 12 bit nhân với 8: imm12 ở 21:10 là 2, Rn là `sp`, Rt là 21. `str x21, [sp, #0x10]`, độ lệch vào hàm -32.
3. `910003fd` là `add` tức thời: imm12 là 0, Rn là `sp`, Rd là 29. `mov x29, sp`: con trỏ khung trỏ tới bản ghi ở -48.
4. `a9024ff4` là `stp` với độ lệch có dấu: imm7 là 4, nhân thành 32. Rt2 là 19, Rt là 20. `stp x20, x19, [sp, #0x20]`: `x20` ở -16, `x19` ở -8.

Khung dài 48 byte: `x29` ở 0, `x30` ở 8, `x21` ở 16, 8 byte đệm ở 24, `x20` ở 32, `x19` ở 40. Từ thấp nhất của bản ghi trỏ tới bản ghi trước, và từ kế tiếp chứa LR, đúng như 6.4.6 yêu cầu. `cmp w0, #0x1` nằm giữa lệnh lưu thứ nhất và thứ hai; bộ lập lịch đã chuyển nó vào prologue, và trình phân tích chấp nhận một lệnh so sánh hoặc một lệnh số học nằm giữa các thao tác ngăn xếp.

## Trình biên dịch đã viết cùng sự kiện hai lần

Phân tích prologue là một lần suy ra. Trình biên dịch phát ra một lần thứ hai cho bộ giải unwind, và hai lần phải khớp nhau.

Trên Windows, lần suy ra thứ hai là `.pdata` và `.xdata`. Dựng đối tượng `-O2` không có `-fno-asynchronous-unwind-tables` thì `llvm-objdump -h` cho thấy `.xdata` kích thước 0x34 byte và `.pdata` kích thước 0x48 byte. 0x48 là 72, sáu mục `RUNTIME_FUNCTION` mỗi mục 12 byte với ba relocation `IMAGE_REL_AMD64_ADDR32NB` mỗi mục. Sáu mục là `sum_varargs`, `keeps`, `call8`, `call_varargs`, `call_pair`, và `call_big`. Sáu hàm còn lại là hàm lá, và trang exception handling nói "If the search doesn't find a function table entry, the code is assumed to be part of a leaf function, and RSP directly addresses the return pointer."

Các byte `.xdata` cho `keeps` là `01 07 04 00 07 32 03 30 02 70 01 60`. `UNWIND_INFO` bắt đầu với Version trong 3 bit và Flags trong 5 bit: phiên bản 1, không cờ. SizeOfProlog là 7, CountOfCodes là 4, FrameRegister và FrameOffset là 0. Mỗi `UNWIND_CODE` là một độ lệch trong prologue và một byte opcode cùng info. `07 32`: ở độ lệch 7, op 2 là `UWOP_ALLOC_SMALL`, info 3 nghĩa là `3 * 8 + 8 = 32` byte. `03 30`: op 0 là `UWOP_PUSH_NONVOL`, thanh ghi 3 là `rbx`. `02 70`: `rdi`. `01 60`: `rsi`. Các mã được lưu theo thứ tự ngược với thứ tự thực thi, và chúng gọi tên đúng ba lệnh push và đúng khoản cấp phát 32 byte như các byte `56 57 53 48 83 ec 20`. Mục `sum_varargs` là `01 01 01 00 01 02 00 00`: một prologue 1 byte với một mã, `UWOP_ALLOC_SMALL` 8 byte. Đó là cách bộ giải unwind nhìn `pushq %rax`: một khoản cấp phát, vì `%rax` là thanh ghi biến đổi và không có gì được lưu.

Trên Linux, lần suy ra thứ hai là `.eh_frame`, mà psABI 4.2.4 định nghĩa và DWARF 5 mục 6.4 mã hóa. `llvm-dwarfdump --eh-frame` trên tệp đối tượng có thể di chuyển (relocatable object) in ra một FDE cho mỗi hàm và giải các relocation `R_X86_64_PC32`, nên các khoảng có thể dùng được. Với `keeps`:

```text
  DW_CFA_def_cfa_offset: +16
  DW_CFA_def_cfa_offset: +24
  DW_CFA_def_cfa_offset: +32
  DW_CFA_offset: RBX -32
  DW_CFA_offset: R14 -24
  DW_CFA_offset: RBP -16
```

CFA là con trỏ ngăn xếp trước lời gọi, cao hơn con trỏ ngăn xếp lúc vào hàm 8, nên `RBP -16` là độ lệch vào hàm -8, `R14 -24` là -16, `RBX -32` là -24, và độ lệch CFA sâu nhất là 32, tức khung 24 byte cộng địa chỉ trả về. FDE AArch64 cho `keeps` nói `DW_CFA_def_cfa: W29 +48` với `W29 -48`, `W30 -40`, `W21 -32`, `W20 -16`, `W19 -8`. Ở đó CFA chính là con trỏ ngăn xếp lúc vào hàm, nên các độ lệch là độ lệch khung không cần chuyển đổi, và CFA được định nghĩa từ `x29` trong khi bản ghi khung còn hiệu lực. `eh_frame_cross_check()` chạy phép so sánh này cho cả 12 FDE của cả hai đối tượng. Một mục cần chú ý: `call8` dưới System V push hai tham số ra (outgoing) giữa thân hàm, nên độ lệch CFA sâu nhất của nó là 32 trong khi khung prologue của nó là 8, và bước kiểm tra so sánh con trỏ ngăn xếp sâu nhất mà thân hàm chạm tới, 24, cộng 8.

## Các công cụ gọi thứ này là gì

Mọi công cụ trong lĩnh vực này đều có một cấu trúc dữ liệu cho quy ước gọi hàm và một bước gán một quy ước cho một hàm. Tên gọi khác nhau và các lỗ hổng khác nhau. Các công cụ đóng được mô tả từ tài liệu của chúng; các công cụ mở được chạy trên các fixture và kết quả của chúng được ghi lại bên cạnh các đối tượng.

**Ghidra 12.1.4 (Apache-2.0).** Các quy tắc nằm trong các tệp đặc tả trình biên dịch, `.cspec`, bên cạnh ngôn ngữ SLEIGH. `x86-64-gcc.cspec` khai báo một `<default_proto>` tên `__stdcall`, "Derived from System V Application Binary Interface AMD64 Architecture Processor Supplement April 2016", với các danh sách `<pentry>` cho `XMM0_Qa` đến `XMM7_Qa` và `RDI, RSI, RDX, RCX, R8, R9`, một mục ngăn xếp ở độ lệch 8, một quy tắc `join_dual_class` cho các kiểu tối đa 16 byte, đầu ra `XMM0_Qa, XMM1_Qa, RAX, RDX`, và `hidden_return` cho phần còn lại. `x86-64-win.cspec` khai báo `__fastcall` với bốn phần tử `<group>` ghép `XMM0_Qa` với `RCX`, `XMM1_Qa` với `RDX`, và cứ thế, tức quy tắc theo vị trí, một mục ngăn xếp ở độ lệch 40, `convert_to_ptr` cho các struct 3, 5, 6, hoặc 7 byte với chú thích "only structs of size 8,16,32,64 bits can be packed to register", `unaffected` liệt kê `RBX RBP RDI RSI RSP R12` đến `R15` và `XMM6` đến `XMM15`, và một `localrange` ngăn xếp 8 đến 39, tức shadow store. `AARCH64.cspec` khai báo `__cdecl` với mục đầu tiên là `x8` với `storage="hiddenret"`, rồi `q0` đến `q7` và `x0` đến `x7`, `convert_to_ptr` cho các struct từ 17 byte trở lên, và `killedbycall` gồm `x8` với chú thích "indirect result location register, which is not reflected in the pentry list". Giai đoạn cuối của decompiler tên là "Establish Function's Prototype"; các bộ phân tích là "Call Convention ID" và "Decompiler Parameter ID"; tùy chọn chương trình "Prototype Evaluation" chọn mô hình mặc định.

**IDA Pro và IDA Free (Hex-Rays, thương mại; bản phát hành hiện tại 9.4, bản dựng 9.4.260714).** Kiểu hàm là một khai báo C được đặt qua SetType, và "IDA will use the type information to comment the disassembly with the information about function arguments." Các vị trí mà không quy ước chuẩn nào tạo ra được viết bằng quy ước riêng của IDA: `int __usercall func@<ebx>(int x, int y@<esi>)` đặt kết quả vào `EBX` và `y` vào `ESI`, và `@<^12.4>` đặt tên một vị trí ngăn xếp theo độ lệch và kích thước. `__userpurge` là giống vậy với việc bên bị gọi dọn ngăn xếp. Cùng trang đó liệt kê `__spoils` cho tập bị ghi đè, `__hidden`, `__return_ptr`, và `__struct_ptr` cho các tham số ẩn mà bài này khôi phục bằng tay. Hành động "Decompile as call" của decompiler chấp nhận một prototype `__usercall` cho một lệnh. IDA Free chỉ hỗ trợ x86 và x86-64.

**Binary Ninja 6.0 "Krypton" (Vector 35, thương mại, có bản Free decompile được x86, x86_64, ARMv7, và AArch64).** Một `Platform` "contains all information related to the execution environment of the binary, mainly the calling conventions used, the operating system, and the architecture", và danh sách gồm `linux-x86_64`, `windows-x86_64`, `linux-aarch64`, và `mac-aarch64`, mỗi cái có một `default_calling_convention`. Một `CallingConvention` có `int_arg_regs`, `float_arg_regs`, `callee_saved_regs`, `caller_saved_regs`, `int_return_reg`, `high_int_return_reg`, `float_return_reg`, và hai cờ mã hóa trực tiếp các khác biệt trong bài này: `arg_regs_share_index`, "When True, the Nth argument consumes the Nth slot of both the integer and float register lists regardless of its type", và `stack_reserved_for_arg_regs`, "the shadow/home space used by the Windows x64 calling convention". `eligible_for_heuristics`, `required_arg_regs`, và `required_clobbered_regs` điều khiển việc phát hiện quy ước theo heuristic. Các kiểu nền tảng là các header C dưới `types/platform/`, một tệp cho mỗi tên nền tảng.

**radare2 6.2.4 (LGPL-3.0, chạy tại đây).** `afcl` liệt kê các quy ước mà plugin kiến trúc biết: `amd64 amd64syscall dlang golang golang_abi0 ms p9 reg swift` cho x86-64 và `arm64 dlang golang p9 reg swift` cho AArch64. `afc` báo quy ước của hàm hiện tại, `afcr` in `cc.amd64.arg0: rdi` đến `arg5: r9` và `ret0: rax`, và các profile là các tệp SDB tên `cc-ARCH-BITS.sdb`. radare2 chọn `amd64` cho đối tượng ELF và `ms` cho đối tượng COFF, đó là sự phân chia đúng. `afv` liệt kê tham số và biến, và `afs` in chữ ký. Trên đối tượng Linux `-O2`, `afv` tìm thấy bảy tham số cho `eight_args` và bỏ sót `rcx`; trên đối tượng Windows, nó tìm thấy `rcx, rdx, r8` và bốn ô ngăn xếp và bỏ sót `r9`. Cả hai thanh ghi bị thiếu chỉ xuất hiện bên trong một lệnh `lea`. Với `mixed`, nó báo `double arg1 @ xmm0, arg2 @ xmm1, arg3 @ xmm2` trên Linux và không có tham số nào trên Windows. Trên AArch64, nó tìm thấy `x0` đến `x7` cho `eight_args`, và với `big_ret` nó liệt kê `x0` và `double arg2 @ d1`, trong khi hàm đọc `x8` và nạp một hằng vào `q1`. Mọi chữ ký `afs` bắt đầu bằng `void`, vì kiểu trả về không được suy ra. Ở `-O0`, khi mọi tham số được lưu vào khung, `afv` tìm thấy cả tám tham số của `eight_args` với `rbp+0x10` và `rbp+0x18` cho cặp trên ngăn xếp.

**rizin 0.9.1 (LGPL-3.0, chạy tại đây) và Cutter 2.5.0.** `afcl` liệt kê `amd64 amd64syscall ms reg swift`. `afc` trả về `amd64` cho đối tượng COFF, nên profile Microsoft tồn tại và đã không được chọn từ định dạng. `afi` liệt kê bảy tham số cho `eight_args` trên Linux, lần nữa không có `rcx`, và trên Windows `r8, rcx, rdx` với ba ô ngăn xếp, không có `r9` và không có ô ở `0x40`. `afv` không tồn tại; lệnh liệt kê là `afvl`. Cutter là giao diện đồ họa phía trên rizin.

**angr 10.0.3 (BSD-2, chạy tại đây).** `CFGFast` tiếp theo là `CompleteCallingConventions(recover_variables=True)` đặt `function.calling_convention` thành `SimCCSystemVAMD64`, `SimCCMicrosoftAMD64`, hoặc `SimCCAArch64`, theo định dạng nhị phân, và `function.prototype` thành một chữ ký. Nó khôi phục cả tám tham số của `eight_args` trên cả ba đích, con trỏ ẩn của `big_ret` trên x86-64 dưới dạng `(BOT*, long long) -> BOT*`, struct truyền theo tham chiếu của `by_value` trên Windows dưới dạng `(BOT*, BOT*) -> BOT*`, và `sum_varargs` variadic của System V dưới dạng `(long long, ...)`. Các lỗ hổng của nó khác với radare2: `mixed` trở lại là `(long long, long long, double, float)` trên System V và AArch64, đúng thanh ghi nhưng sai thứ tự, vì danh sách số nguyên được in trước danh sách số thực; `big_ret` trên AArch64 trở lại là `(long long) -> double`, nên quy ước `x8` bị bỏ sót và các lệnh lưu vector bị đọc như kết quả; và `sum_varargs` trên AArch64 trở lại với 16 tham số, tức toàn bộ vùng lưu thanh ghi.

**Những công cụ khác.** Hopper 6.6.0 là một trình dịch ngược và decompiler thương mại cho macOS và Linux; xử lý quy ước của nó không được chạy hay ghi lại cho bài này. lldb 1703 và gdb hiển thị khung đang sống bằng `frame info` và `register read`, đó là góc nhìn động của bài 42 về cùng các độ lệch đó. Compiler Explorer hiển thị ba bản danh sách cạnh nhau từ mã nguồn, đó là cách nhanh nhất để xác nhận một quy tắc trước khi bạn tìm nó trong các byte.

| Khái niệm | Ghidra | IDA | Binary Ninja | radare2 / rizin | angr | bài này |
|---|---|---|---|---|---|---|
| Đối tượng quy ước | `prototype` trong một `.cspec` | từ khóa quy ước gọi hàm trong kiểu hàm | `CallingConvention` trên một `Platform` | tên `afc`, `cc-ARCH-BITS.sdb` | lớp con `SimCC` | `expected_locations(abi, name)` |
| Mặc định theo đích | `<default_proto>` theo từng cspec | thiết lập trình biên dịch | `Platform.default_calling_convention` | `afc=`, `anal.cc` | theo định dạng | `describe_object()` |
| Thanh ghi tham số | danh sách `<pentry>`, `<group>` cho theo vị trí | `@<reg>` trong `__usercall` | `int_arg_regs`, `float_arg_regs`, `arg_regs_share_index` | `cc.NAME.argN` | `ARG_REGS`, `FP_ARG_REGS` | `INT_ARG_REGS`, `FLOAT_ARG_REGS` |
| Shadow store | `localrange` ngăn xếp 8 đến 39 | ẩn | `stack_reserved_for_arg_regs` | `cc.ms.argn=stack` | `STACKARG_SP_DIFF` | `STACK_ARG_BASE[WIN64] = 40` |
| Con trỏ kết quả ẩn | `hidden_return`, `storage="hiddenret"` | `__return_ptr`, `__hidden` | kiểu trả về quá lớn cho `int_return_reg` | không được mô hình hóa | `BOT*` tham số đầu tiên | `HIDDEN_RETURN_REG` |
| Được bên bị gọi giữ | `<unaffected>` | `__spoils` liệt kê điều ngược lại | `callee_saved_regs` | profile | `CALLEE_CLEANUP` và kiến trúc | `CALLEE_SAVED` |
| Gán quy ước cho một hàm | bộ phân tích "Call Convention ID", "Establish Function's Prototype" | người dùng hoặc thư viện kiểu | phát hiện heuristic với `required_arg_regs` | `afc`, `afva`, `aaft` | `CallingConventionAnalysis` | đọc-trước-ghi cộng với bộ quy tắc |

## Xây dựng nó

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames
python3 code/main.py
```

Đầu ra là một báo cáo JSON. Với mỗi đối tượng trong bảy đối tượng, nó nêu định dạng, máy, và ABI; với mỗi hàm trong mười hai hàm, nó đưa ra các byte prologue, các thanh ghi được lưu cùng độ lệch vào hàm, kích thước khung, con trỏ khung, các thanh ghi tham số, các độ lệch tham số ngăn xếp, các lần spill, thanh ghi trả về hoặc con trỏ ẩn, độ sâu lời gọi, và các thanh ghi cùng lệnh lưu ra của bên gọi. Mỗi hàm kết thúc bằng các kiểm tra của nó: quy tắc, giá trị kỳ vọng từ chữ ký, giá trị quan sát từ các byte, và liệu chúng có khớp nhau. Báo cáo kết thúc bằng hai bước đối chiếu unwind và các bản ghi công cụ. Trên 84 phân tích hàm, 489 kiểm tra chạy và cả 489 đều khớp.

Hình dạng kỳ vọng:

```json
{
  "objects": {
    "convention-x86_64-windows-O2": {
      "format": "COFF", "machine": "AMD64", "abi": "Microsoft x64", "checks": "73/73 agree",
      "functions": {
        "keeps": {
          "prologue": ["56  pushq %rsi", "57  pushq %rdi", "53  pushq %rbx", "48 83 ec 20  subq $0x20, %rsp"],
          "frameBytes": 56,
          "savedRegisters": [{"register": "rsi", "entryOffset": -8}, {"register": "rdi", "entryOffset": -16}, {"register": "rbx", "entryOffset": -24}],
          "parameterRegisters": ["rcx"],
          "returnRegisters": ["rax"],
          "calls": [{"callee": "ext", "depth": 56}],
          "checks": [{"rule": "Microsoft x64: the caller must always allocate ...", "expected": "at least 32 bytes ...", "observed": [56], "agree": true}, "..."]
        }
      }
    }
  },
  "sehCrossCheck": ["..."],
  "ehFrameCrossCheck": {"...": "..."}
}
```

Đọc `code/main.py` theo thứ tự này:

1. `describe_object()` đọc phần đầu ELF, COFF, hoặc Mach-O cùng bảng ký hiệu và trả về ABI và danh sách hàm.
2. `parse_listing()` tách văn bản `llvm-objdump -d -r` thành các hàm, giữ đích relocation của mọi lời gọi và nhảy, và bỏ comment bằng dấu có cú pháp đúng: `#` cho AT&T, `//` và `;` cho AArch64, nơi `#` mở đầu một giá trị tức thời.
3. `effect_x86()` và `effect_arm()` biến một lệnh thành các lần đọc, đọc địa chỉ, ghi, nạp, lưu, và độ thay đổi con trỏ ngăn xếp. Toán hạng AT&T cuối cùng là đích; toán hạng AArch64 đầu tiên là đích trừ trong lệnh lưu, so sánh, và nhảy. `lea` đọc một địa chỉ và không nạp gì. Đích của `mov`, `cvtsi2sd`, `setcc`, và thành ngữ đặt về 0 `xor r, r` chỉ là ghi. Một lời gọi ghi toàn bộ tập thanh ghi biến đổi. Một lệnh lưu pre-indexed di chuyển `sp` trước khi truy cập và một lệnh nạp post-indexed di chuyển nó sau đó.
4. `analyze_function()` đi qua thân hàm một lần đến `ret` đầu tiên hoặc lệnh nhảy đuôi. Nó theo dõi độ sâu của con trỏ ngăn xếp dưới giá trị lúc vào hàm, nên một toán hạng bộ nhớ `disp(%rsp)` nằm ở độ lệch vào hàm `disp - depth` và `disp(%rbp)` nằm ở `frame_pointer + disp`. Nó ghi lại các thanh ghi thuộc lớp tham số được đọc trước khi được ghi, các lệnh nạp tại hoặc trên độ lệch tham số ngăn xếp đầu tiên của ABI, các lệnh lưu thanh ghi tham số vào khung, các truy cập dưới con trỏ ngăn xếp hiện tại, và độ sâu tại mọi lời gọi.
5. `_return_registers()` giữ một thanh ghi kết quả khi truy cập cuối cùng của nó trước lúc thoát là một phép ghi. Một lần đọc với tư cách toán hạng dữ liệu loại bỏ ứng viên; một lần đọc với tư cách đáy địa chỉ thì không, và đó là điều giữ `rax` còn sống trong `big_ret` dưới Microsoft x64, nơi `movq %rcx, %rax` được theo sau bởi các lệnh lưu qua `(%rax)`.
6. `expected_locations()` áp dụng ba bộ quy tắc cho một chữ ký C: hai danh sách System V với các lớp eightbyte, các ô theo vị trí của Microsoft với struct truyền theo tham chiếu, và các bộ đếm AAPCS64 với `x8` cho kết quả trên 16 byte.
7. `run_checks()` so sánh hai bên và thêm các quy tắc khung: thanh ghi được bên bị gọi giữ nếu bị ghi phải được lưu, `(rsp + 8) % 16 == 0` hoặc `sp % 16 == 0` tại mọi lời gọi, 32 byte shadow tại mọi lời gọi Microsoft, không truy cập dưới con trỏ ngăn xếp dưới Microsoft và AAPCS64 và tối đa 128 byte dưới System V, và một epilog đối xứng với prologue với con trỏ ngăn xếp trở về giá trị lúc vào hàm.
8. `seh_cross_check()` và `eh_frame_cross_check()` đọc dữ liệu unwind của các đối tượng được dựng không có `-fno-asynchronous-unwind-tables` và so sánh nó với phân tích prologue.

Có thêm ba lệnh. `python3 code/main.py analyze convention-x86_64-windows-O2 keeps` in ra một hàm. `python3 code/main.py object FILE` in phán quyết về phần đầu tệp. `python3 code/main.py seh` in `UNWIND_INFO` đã giải mã của mọi hàm có một mục như vậy.

## Sử dụng nó

Dùng trình phân tích theo thứ tự này trên một đối tượng mới bạn đã dựng.

1. Chạy `python3 code/main.py object FILE.o` và ghi lại ABI mà nó nêu. Nếu phần đầu tệp và lệnh dựng của bạn không khớp nhau, hãy dừng lại; một trong hai cái đó sai.
2. Ghi lại `llvm-objdump -d -r FILE.o` bên cạnh đối tượng rồi chạy phân tích. Đọc các byte prologue và các thanh ghi được lưu trước tiên, và so kích thước khung với các lệnh push và `sub`.
3. Đọc các thanh ghi tham số và độ lệch ngăn xếp đối chiếu với chữ ký mã nguồn của bạn. Một thanh ghi mà chữ ký không giải thích được là một con trỏ ẩn, một dấu hiệu variadic, hoặc một thanh ghi nháp mà trình phân tích nhầm thành tham số. Trường hợp cuối là lỗi trong bảng effect. Sửa nó bằng một quy tắc tổng quát cho lệnh đó.
4. Đọc các kiểm tra không khớp, nếu có. Mỗi kiểm tra nêu quy tắc mà nó dựa vào, nên điều đầu tiên cần kiểm tra là quy tắc, rồi đến các byte, rồi đến trình phân tích.
5. Khi đối tượng có dữ liệu unwind, hãy chạy bước đối chiếu. Hai lần suy ra khớp nhau là bằng chứng mạnh nhất mà bài này tạo ra.
6. Khi có một công cụ khác được cài, hãy ghi lại kết quả của nó bằng đúng lệnh đó và so sánh. Nơi nó khớp, bạn có ba lần suy ra. Nơi nó khác, bạn có một thanh ghi cụ thể và một lệnh cụ thể để xem xét, và đó là một phát hiện cho bài 35.

## Phòng thí nghiệm tương tác

### Lab A: một lệnh, ba hiệu ứng

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames/code
python3 -q
```

Chạy:

```python
from main import *
effect(Instruction(0, "48 8d 04 0a", "leaq", "(%rdx,%rcx), %rax"), SYSV)
effect(Instruction(0, "f2 0f 2a d7", "cvtsi2sd", "%edi, %xmm2"), SYSV)
effect(Instruction(0, "a9bd7bfd", "stp", "x29, x30, [sp, #-0x30]!"), AAPCS64)
```

Hãy ghi ra các lần đọc, đọc địa chỉ, ghi, và độ thay đổi ngăn xếp mà bạn kỳ vọng trước mỗi lời gọi. Sau đó đổi `[sp, #-0x30]!` thành `[sp], #0x30` với `ldp` và quan sát delta chuyển từ `sp_delta` sang `post_sp_delta`.

### Lab B: khung của keeps

```python
info, listing = load_fixture("convention-aarch64-linux-O2")
keeps = analyze_function("keeps", listing["keeps"], info.abi)
keeps.saved
keeps.frame_pointer
[c.to_dict() for c in frame_cells(keeps)]
```

So sánh các độ lệch với bản giải mã bằng tay ở trên. Sau đó nạp `convention-arm64-macos-O2` và chạy cùng ba dòng; bản ghi chuyển đến -16 và bốn thanh ghi nằm phía dưới nó. Sau đó nạp `convention-x86_64-linux-O2-fp` và đọc `saved` cho `keeps`: con trỏ khung đã trở lại, và cả một `pushq %rax` mà công việc duy nhất của nó là làm cho `(rsp + 8)` thành bội số của 16 tại lời gọi.

### Lab C: đọc-trước-ghi trên mixed

```python
info, listing = load_fixture("convention-x86_64-linux-O2")
mixed = analyze_function("mixed", listing["mixed"], info.abi)
mixed.param_registers
mixed.return_registers
expected_locations(SYSV, "mixed")["parameters"]
expected_locations(WIN64, "mixed")["parameters"]
```

Danh sách System V là `rdi, xmm0, rsi, xmm1` và danh sách Microsoft là `rcx, xmm1, r8, xmm3`. Bây giờ nạp đối tượng Windows và chạy lại ba dòng đầu tiên. Sau đó mở bản ghi radare2 cho đối tượng Linux và tìm `[afv mixed]`: ba số double. Tìm lệnh giải thích cho số thứ ba.

### Lab D: ý kiến thứ hai của bộ giải unwind

```python
for row in seh_cross_check():
    print(row["function"], row["sizeOfProlog"], row["unwindPushes"], row["unwindAllocBytes"], row["agree"])
for row in eh_frame_cross_check("convention-x86_64-linux-O2-eh"):
    print(row["function"], row["cfiSaved"], row["cfiMaxOffset"], row["deepestStack"], row["agree"])
```

Tìm `pushq %rax` của `sum_varargs` trong bảng SEH và giải thích tại sao mã unwind ghi nó như một khoản cấp phát. Sau đó tìm `call8` trong bảng `.eh_frame` và giải thích con số 32.

## Lab Thực hành

Thêm một đích thứ tư và một bộ quy tắc thứ tư.

Yêu cầu:

- Biên dịch `convention.c` với `-target x86_64-apple-macos -O2` và ghi lại bản danh sách của nó. Mở rộng `describe_object()` để đọc `cputype` 0x01000007 của Mach-O và ánh xạ nó tới System V psABI, thứ mà Apple tuân theo trên x86-64, với tiền tố ký hiệu `_`.
- Kiểm tra rằng mọi hàm khớp với các kiểm tra System V. Ghi lại khác biệt duy nhất bạn tìm thấy trong các prologue: Darwin giữ con trỏ khung ở mọi mức tối ưu.
- Thêm một bản dựng Linux x86-64 với `-fstack-protector-strong`. Mở rộng quét prologue để lệnh nạp canary từ `%fs:0x28` và lệnh lưu dưới các biến cục bộ được ghi lại thành một ô `canary`, và lệnh so sánh trước `ret` thành bước kiểm tra bảo vệ epilog.
- Thêm một kiểm thử thất bại khi một lệnh lưu canary bị đếm như một tham số bị spill.
- Vẽ khung của mã kiểu `with_canary` bằng tay trước khi chạy trình phân tích, và giữ bản vẽ bên cạnh kiểm thử.

Thành công nghĩa là `python3 code/main.py` báo cáo đối tượng mới với mọi kiểm tra khớp, và các ô khung của hàm được bảo vệ cho thấy canary nằm giữa các biến cục bộ và các thanh ghi được lưu.

## Sản phẩm của bài học

Bài học này gồm `outputs/skill-calling-conventions-and-stack-frames.md`. Dùng nó để biến một đối tượng bạn đã dựng, bản danh sách của nó, và các chữ ký C thành vị trí tham số, bố cục khung, thanh ghi trả về, và một bước kiểm tra mọi suy luận đối chiếu với quy tắc mà nó dựa vào và với dữ liệu unwind của trình biên dịch. Nó yêu cầu phán quyết ABI của phần đầu tệp trước tiên, cấm đọc đích của `cvtsi2sd` hay `xor r, r` như các lần đọc, và kết thúc bằng sự bất đồng đầu tiên.

## Kiểm tra nó

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Việc xác minh nên chứng minh:

- các phần đầu ELF, COFF, và Mach-O của bảy đối tượng nêu System V, Microsoft x64, AAPCS64, và Apple arm64
- bảng ký hiệu của mọi đối tượng liệt kê cùng mười hai hàm, với tiền tố `_` của Mach-O và nhãn `ltmp0` được giải
- trình phân tích bản danh sách giữ `ext` là đích lời gọi và giữ nguyên các giá trị tức thời AArch64 như `#-0x30`
- `leaq (%rdx,%rcx), %rax` đọc hai thanh ghi địa chỉ và không nạp gì; `xorl %eax, %eax` và `cvtsi2sd` chỉ ghi; một `stp` pre-indexed di chuyển `sp` trước lệnh lưu và một `ldp` post-indexed sau lệnh nạp
- `keeps` ở `-O2` là `55 41 56 53` trên System V với khung 24 byte và không có con trỏ khung, `56 57 53 48 83 ec 20` trên Microsoft x64 với khung 56 byte, và `a9bd7bfd` đầu tiên trên AArch64 với bản ghi ở -48
- bản dựng Apple đặt bản ghi ở -16 phía trên bốn thanh ghi được lưu
- mọi hàm có con trỏ khung ở `-O0` trên Linux và không có ở `-O2`, và `-fno-omit-frame-pointer` mang nó trở lại cùng một lệnh push căn chỉnh
- hàm lá `-O0` dùng 8 byte vùng đỏ dưới System V, `pushq %rax` dưới Microsoft x64, và `sub sp, sp, #0x10` dưới AAPCS64; `-mno-red-zone` loại bỏ việc dùng vùng đỏ
- mọi epilog đối xứng với prologue và con trỏ ngăn xếp trở về lúc vào hàm
- `eight_args` đọc sáu thanh ghi và các ô 8 và 16, bốn thanh ghi và các ô 40 đến 64, hoặc `x0` đến `x7`, ở cả hai mức tối ưu
- `mixed` là `rdi, xmm0, rsi, xmm1` dưới System V và `rcx, xmm1, r8, xmm3` dưới Microsoft x64, với `xmm0` là kết quả ở cả hai
- struct 16 byte đi trong hai thanh ghi dưới System V và AAPCS64 và theo tham chiếu phía sau một con trỏ ẩn dưới Microsoft x64
- struct 32 byte trả về qua `rdi`, `rcx`, hoặc `x8`
- hàm bị gọi variadic đọc `%al`, đưa `rdx, r8, r9` vào vị trí home 16, 24, 32, lưu `x1` đến `x7` và `q0` đến `q7`, hoặc đọc con trỏ ngăn xếp của bên gọi trên Apple
- bên gọi đặt các thanh ghi kỳ vọng, lưu 7 và 8 ở 0 và 8 hoặc 5 đến 8 ở 32 đến 56, đặt `%al` về 0 cho lời gọi variadic, và truyền địa chỉ bộ đệm kết quả trong `rdi`, `rcx`, hoặc `x8`
- cả 489 kiểm tra khớp với các quy tắc của chúng
- sáu mục `UNWIND_INFO` khớp với phân tích prologue và các hàm lá không có mục nào
- 24 FDE khớp với các độ lệch thanh ghi được lưu và con trỏ ngăn xếp sâu nhất
- các bản ghi công cụ ghi lại `amd64` và `ms` của radare2, `amd64` của rizin trên đối tượng COFF, thanh ghi `rcx` bị thiếu, ba số double, và các prototype của angr
- dữ liệu hình được nhúng trong module của trang bằng đầu ra của trình phân tích

## Các chế độ lỗi trong môi trường thật

| Lỗi | Công cụ yếu báo gì | Phân tích phải chứng minh điều gì |
|---|---|---|
| Đối tượng COFF bị đọc như System V | `rdi` và `rsi` là tham số mà hàm không bao giờ đọc | Phần đầu nói 0x8664; quy ước là Microsoft x64 |
| Thanh ghi chỉ được đọc bên trong một `lea` | Bảy tham số cho một hàm tám tham số | Thanh ghi đáy và chỉ mục là các lần đọc |
| Đích `cvtsi2sd` bị đếm là một lần đọc | Một tham số double thứ ba trong `xmm2` | Phép ghi đầu tiên vào `xmm2` là một phép ghi; `mixed` có hai tham số SSE |
| Các ô theo vị trí bị đọc như chuỗi | `xmm0` được nêu là tham số double trên Windows | Ô 1 là `XMM1`, ô 3 là `XMM3` |
| `push rbp` bị coi là con trỏ khung | Một con trỏ khung trong hàm `-O2` dùng `rbp` làm bộ tích lũy | Chỉ `mov %rsp, %rbp` sau lệnh push mới tạo ra một con trỏ khung |
| Vùng đỏ đo từ con trỏ ngăn xếp lúc vào hàm | 216 byte "dưới con trỏ ngăn xếp" | 128 byte dưới con trỏ ngăn xếp hiện tại sau một `sub` 88 byte |
| Shadow store bị coi là biến cục bộ | Tham số ngăn xếp ở 8 đến 32 | Tham số ngăn xếp Microsoft bắt đầu ở 40 |
| `lea` bị coi là lệnh nạp | Một tham số ngăn xếp ở `0x60(%rsp)` trong hàm bị gọi variadic | `lea` tính `overflow_arg_area`; nó không nạp gì |
| Con trỏ ẩn bị đọc như tham số thường | `big_ret(void *, long long)` | Con trỏ được lưu qua nó và sao chép vào `rax`, `rax`, hoặc ở lại trong `x8` |
| CFA sâu nhất bị so với khung prologue | Lệch trên một bên gọi push các tham số ra | So với con trỏ ngăn xếp sâu nhất mà thân hàm chạm tới |
| Quy ước được khẳng định từ ISA | `amd64` cho một đối tượng COFF | Định dạng chọn bộ quy tắc, rồi ISA chọn thanh ghi |
| Prototype được tin từ một công cụ | Ba số double, hoặc mười sáu tham số variadic | Chữ ký mã nguồn hoặc lần suy ra thứ hai phải khớp |

## Quy tắc vận hành

Đọc phần đầu tệp trước lệnh đầu tiên, và nêu tên bộ quy tắc. Đặt mọi thanh ghi được lưu và mọi tham số ở một độ lệch so với con trỏ ngăn xếp lúc vào hàm, và kiểm tra nó đối chiếu với quy tắc đã đặt nó vào đó và với dữ liệu unwind mà trình biên dịch đã viết cho cùng khung. Coi prototype của một công cụ là một lời khẳng định cho đến khi các byte hoặc mã nguồn xác nhận nó.

## Đọc thêm

- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Version 1.0 (sections 3.2.1 to 3.2.3, 4.2.4)](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Microsoft x64 calling convention](https://learn.microsoft.com/en-us/cpp/build/x64-calling-convention)
- [Microsoft x64 stack usage](https://learn.microsoft.com/en-us/cpp/build/stack-usage)
- [Microsoft x64 prolog and epilog](https://learn.microsoft.com/en-us/cpp/build/prolog-and-epilog)
- [Microsoft x64 exception handling: RUNTIME_FUNCTION, UNWIND_INFO, UNWIND_CODE](https://learn.microsoft.com/en-us/cpp/build/exception-handling-x64)
- [Arm Procedure Call Standard for the Arm 64-bit Architecture (AAPCS64), release 2025Q4](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [Apple: Writing ARM64 code for Apple platforms](https://developer.apple.com/documentation/xcode/writing-arm64-code-for-apple-platforms)
- [DWARF Debugging Information Format Version 5, section 6.4 Call Frame Information](https://dwarfstd.org/doc/DWARF5.pdf)
- [Clang driver frame-pointer defaults, `useFramePointerForTargetByDefault` in `CommonArgs.cpp`](https://github.com/llvm/llvm-project/blob/main/clang/lib/Driver/ToolChains/CommonArgs.cpp)
- [Clang command line reference: `-fomit-frame-pointer`, `-momit-leaf-frame-pointer`](https://clang.llvm.org/docs/ClangCommandLineReference.html)
- [Fedora 38 change: frame pointers by default](https://fedoraproject.org/wiki/Changes/fno-omit-frame-pointer)
- [Ubuntu 24.04: performance engineering with frame pointers by default](https://ubuntu.com/blog/ubuntu-performance-engineering-with-frame-pointers-by-default)
- [Ghidra compiler specification: `x86-64-gcc.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/x86/data/languages/x86-64-gcc.cspec)
- [Ghidra compiler specification: `x86-64-win.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/x86/data/languages/x86-64-win.cspec)
- [Ghidra compiler specification: `AARCH64.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/AARCH64/data/languages/AARCH64.cspec)
- [Hex-Rays: SetType and the `__usercall` convention](https://docs.hex-rays.com/ida-actions/settype)
- [Hex-Rays: Decompile as call](https://docs.hex-rays.com/ida-actions/hx_userdefinedcall)
- [Binary Ninja API 6.0: `callingconvention` module](https://api.binary.ninja/binaryninja.callingconvention-module.html)
- [Binary Ninja API 6.0: `platform` module](https://api.binary.ninja/binaryninja.platform-module.html)
- [Binary Ninja user documentation: platform types](https://docs.binary.ninja/guide/types/platformtypes.html)
- [The Official Radare2 Book: calling conventions](https://book.rada.re/analysis/calling_conventions.html)
- [The Official Radare2 Book: code analysis](https://book.rada.re/analysis/code_analysis.html)
- [angr documentation: decompiler analysis passes, including calling convention recovery](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [radare2 6.2.4 release](https://github.com/radareorg/radare2/releases/tag/6.2.4)
- [rizin 0.9.1 release](https://github.com/rizinorg/rizin/releases/tag/v0.9.1)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/the-reverse-engineering-landscape) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/compiler-idioms-and-optimization)
