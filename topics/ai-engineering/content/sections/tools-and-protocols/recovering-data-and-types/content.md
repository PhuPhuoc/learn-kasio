---
schema: 1
id: recovering-data-and-types
legacyId: phase-13-tools-and-protocols/41-recovering-data-and-types
title: "Khôi phục dữ liệu và kiểu: Struct, mảng, đối tượng C++ và DWARF"
order: 41
numLabel: "41"
durationMin: 140
type: Xây dựng
language: Python, C, C++, hợp ngữ x86-64
prereq: Phase 13 · 33 (dịch ngược và luồng điều khiển), Phase 13 · 34 (nâng lên mã giả)
summary: Một trình dịch ngược in ra `a->balance` khi có bảng kiểu và `*(int
  *)(param_1 + 4)` khi không có. Bài học này dựng bảng kiểu từ các lần truy cập
  bộ nhớ, đọc bảng kiểu thật từ DWARF 5, và chỉ ra nơi hai bên trùng khớp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/41-recovering-data-and-types/docs/en.md
---

## Mục tiêu học tập

- Đọc một truy cập thành viên struct như thanh ghi cơ sở cộng displacement, và một truy cập mảng như cơ sở cộng chỉ số nhân stride, theo các quy tắc địa chỉ hóa của Intel SDM.
- Áp dụng quy tắc căn lề System V bằng tay cho `struct account` và giải thích từng byte đệm.
- Xây dựng một pass khôi phục kiểu biến các truy cập trong listing thành độ lệch trường, độ rộng, loại, stride và kích thước, kèm bằng chứng cho từng thứ.
- Viết bộ đọc DWARF 5 cho `.debug_info`, `.debug_abbrev`, `.debug_str_offsets`, và `.debug_addr` của một tệp đối tượng relocatable, rồi đối chiếu với `llvm-dwarfdump`.
- So sánh bố cục khôi phục được với bố cục DWARF và gọi tên từng khác biệt: thiếu bằng chứng, truy cập bị gộp, hay loại kiểu không thể chứng minh.
- Đọc một vtable C++ theo Itanium, typeinfo của nó, và các tên mangled từ các relocation, rồi phân giải một lời gọi ảo về một slot.

## Vấn đề

Bạn biên dịch `account.c` không có `-g` và hỏi một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* xem `bump` làm gì. Tác nhân gửi tệp đối tượng cho Ghidra 12.1.4 và nhận lại:

```c
void bump(long param_1,int param_2)
{
  *(int *)(param_1 + 4) = param_2 + *(int *)(param_1 + 4);
  return;
}
```

Cùng mã nguồn đó biên dịch với `-g` cho ra kết quả này từ cùng trình dịch ngược:

```c
int bump(account *a,int by)
{
  a->balance = by + a->balance;
  return a->balance;
}
```

Các chỉ thị giống hệt nhau trong cả hai tệp đối tượng. Khác biệt nằm ở bảng kiểu. Có bảng, trình dịch ngược biết rằng tham số đầu tiên trỏ tới một cấu trúc 32 byte, trường tại độ lệch 4 là `int` 4 byte tên `balance`. Không có bảng, trình dịch ngược chỉ biết rằng có thứ gì đó rộng 8 byte đến trong `%rdi` và 4 byte tại `+4` được đọc và ghi.

Mọi thứ trong bảng đó đều có nguồn gốc. Độ lệch 4 đến từ byte displacement của `addl 0x4(%rax), %ecx`. Độ rộng 4 đến từ hậu tố `l`. Tên đến từ một mục `DW_TAG_member` trong `.debug_info`. Bài học này dựng cả hai nửa: một pass khôi phục những gì các chỉ thị chứng minh được, và một bộ đọc giải mã những gì trình biên dịch đã ghi lại. Khoảng cách giữa hai bên chính là cái giá của một tên kiểu.

![Sơ đồ minh họa](assets/re-41-struct-recovery.png)

## Truy cập thành viên là một displacement

Intel SDM Tập 1, mục 3.7.5, định nghĩa địa chỉ hiệu dụng là `Offset = Base + (Index * Scale) + Displacement`, với scale là 1, 2, 4, hoặc 8 và displacement là 8, 16, hoặc 32 bit. Mục 3.7.5.1 bổ sung dạng 64-bit `RIP + Displacement`. Một truy cập thành viên struct dùng dạng thứ nhất không có index: thanh ghi cơ sở giữ địa chỉ của đối tượng và displacement là độ lệch thành viên. Một truy cập mảng thêm hạng index, và scale hoặc một phép nhân riêng mang kích thước phần tử.

Lấy `bump` ở `-O0`. Listing từ `llvm-objdump -d -r` đọc như sau:

```text
       4: 48 89 7d f8                  	movq	%rdi, -0x8(%rbp)
       e: 48 8b 45 f8                  	movq	-0x8(%rbp), %rax
      12: 03 48 04                     	addl	0x4(%rax), %ecx
      15: 89 48 04                     	movl	%ecx, 0x4(%rax)
```

Giải mã `03 48 04` bằng các quy tắc từ bài 33. `03` là `ADD r32, r/m32`. ModRM `48` là `01 001 000`: `mod = 01` nghĩa là toán hạng bộ nhớ với displacement 8 bit, `reg = 001` là `%ecx`, `r/m = 000` là `%rax`. Byte displacement là `04`. Chỉ thị đọc 4 byte tại `%rax + 4` và cộng chúng vào `%ecx`. Hậu tố `l` mà `llvm-objdump` in ra là kích thước toán hạng, nên trường rộng 4 byte. `%rax` đến từ slot khung tại `-0x8(%rbp)`, và slot đó nhận `%rdi`, tham số nguyên đầu tiên theo quy ước gọi System V. Ba sự kiện suy ra được: tham số đầu tiên là một con trỏ, đối tượng mà nó trỏ tới có một trường 4 byte tại độ lệch 4, và `bump` đọc và ghi trường đó.

Không có gì trong các byte này nói lên `int`, `balance`, hay `struct account`. Không có gì nói đối tượng lớn bao nhiêu. 28 byte còn lại của struct vô hình với `bump`.

## Quy tắc bố cục System V

psABI x86-64, mục 3.1.2, đưa ra ba quy tắc cho aggregate. "Structure và union nhận căn lề của thành phần được căn lề chặt nhất. Mỗi thành viên được gán vào độ lệch khả dụng thấp nhất phù hợp với căn lề tương ứng. Kích thước của bất kỳ đối tượng nào luôn là bội của căn lề của đối tượng đó." Hình 3.1 của cùng tài liệu cho kích thước và căn lề vô hướng: `char` 1 và 1, `short` 2 và 2, `int` 4 và 4, `double` 8 và 8, mọi con trỏ 8 và 8.

Áp dụng các quy tắc cho struct trong `account.c`:

```c
struct account {
    char kind;
    int balance;
    short code;
    double rate;
    const char *label;
};
```

| Thành viên | Kích thước | Căn lề | Độ lệch thấp nhất phù hợp | Đệm phía trước |
|---|---|---|---|---|
| `kind` | 1 | 1 | 0 | 0 |
| `balance` | 4 | 4 | 4 | 3 (byte 1 đến 3) |
| `code` | 2 | 2 | 8 | 0 |
| `rate` | 8 | 8 | 16 | 6 (byte 10 đến 15) |
| `label` | 8 | 8 | 24 | 0 |

Thành viên cuối kết thúc tại 32. Căn lề chặt nhất là 8, và 32 là bội của 8, nên kích thước là 32 không có đệm cuối. Chín byte trong 32 byte là đệm, và psABI nói "Nội dung của bất kỳ phần đệm nào là không xác định".

Thứ tự các thành viên quyết định kích thước. Cùng năm thành viên đó xếp theo `double, pointer, int, short, char` chiếm các độ lệch 0, 8, 16, 20, 22 và kết thúc tại 23, làm tròn lên 24. `sysv_layout()` trong `code/main.py` áp dụng ba quy tắc này và tạo ra cả hai kết quả. Module `ctypes` của Python áp dụng cùng các quy tắc đó thông qua quy ước của trình biên dịch trên máy chủ, và `ctypes.sizeof`, `ctypes.alignment`, cùng `.offset` của từng trường cho 32, 8, và `0, 4, 8, 16, 24` cho cùng struct này. Chính chương trình in ra bản sao thứ ba khi bạn build và chạy nó trên máy này:

```text
sizeof 32 align 8
kind 0 balance 4 code 8 rate 16 label 24
sum 315 tag -3 projected 318.75 label_length 7
```

Bản build native đó là arm64. Arm AAPCS64 phát biểu cùng các quy tắc aggregate trong mục 5.10.1, và tài liệu arm64 của Apple giữ nguyên kích thước năm kiểu vô hướng này, nên các con số khớp giữa hai đích. Các tệp đối tượng x86-64 của bài học được biên dịch với `-target x86_64-unknown-linux-gnu` để bộ đọc ELF từ bài 33 và bộ đọc DWARF bên dưới hoạt động trên chúng.

## Đọc phần còn lại của struct bằng tay

`bump` thấy một trường. Bốn hàm còn lại trong `account.c` thấy phần còn lại, và mỗi hàm cho thấy một dạng chỉ thị khác. Mọi địa chỉ bên dưới lấy từ `account-x86_64-O0-g.objdump.txt`.

`sum_balances` đánh chỉ mục một mảng struct:

```text
      51: 48 8b 45 f8                  	movq	-0x8(%rbp), %rax
      55: 48 63 4d ec                  	movslq	-0x14(%rbp), %rcx
      59: 48 c1 e1 05                  	shlq	$0x5, %rcx
      5d: 48 01 c8                     	addq	%rcx, %rax
      60: 8b 40 04                     	movl	0x4(%rax), %eax
```

`%rax` là `list`, `%rcx` là `i` được mở rộng dấu lên 64 bit, và `shlq $0x5` nhân nó với 32. Sau `addq`, `%rax` là `list + 32 * i`, và lệnh nạp đọc 4 byte tại độ lệch 4 của phần tử `i`. Số lần dịch là nơi duy nhất trong tệp đối tượng này kích thước của struct xuất hiện như một con số. Vòng lặp chứa các chỉ thị này chạy từ `0x49` đến `jmp 0x49` tại `0x72`.

`tag` đọc hai trường hẹp:

```text
      8c: 0f be 00                     	movsbl	(%rax), %eax
      98: 0f bf 48 08                  	movswl	0x8(%rax), %ecx
```

`movsbl` nạp một byte tại độ lệch 0 và mở rộng dấu nó, nên trường tại 0 là số nguyên có dấu 1 byte. `movswl` nạp hai byte tại độ lệch 8 với mở rộng dấu, nên trường tại 8 là số nguyên có dấu 2 byte. Ở `-O1`, lần truy cập đầu tiên trở thành `cmpb $0x6c, (%rdi)`, vẫn cho biết 1 byte tại độ lệch 0 và không nói gì về dấu.

`projected` đọc một số thực:

```text
      cc: f2 0f 2a 40 04               	cvtsi2sdl	0x4(%rax), %xmm0
      d5: f2 0f 59 40 10               	mulsd	0x10(%rax), %xmm0
```

`cvtsi2sdl` chuyển một số nguyên có dấu 32 bit từ bộ nhớ thành số thực double, xác nhận rằng độ lệch 4 chứa số nguyên có dấu 4 byte. `mulsd` nhân với một số double từ bộ nhớ, nên độ lệch 16 chứa giá trị số thực 8 byte.

`label_length` đọc một con trỏ rồi đi theo nó:

```text
      f3: 48 8b 40 18                  	movq	0x18(%rax), %rax
      f7: 48 63 4d f4                  	movslq	-0xc(%rbp), %rcx
      fb: 80 3c 08 00                  	cmpb	$0x0, (%rax,%rcx)
```

`movq` đọc 8 byte tại độ lệch 24. Riêng nó chỉ là số nguyên 8 byte hoặc con trỏ. `cmpb` dùng giá trị đã nạp làm cơ sở cho một toán hạng bộ nhớ. Một giá trị được dùng làm địa chỉ là con trỏ. `cmpb` đọc 1 byte tại chỉ số `%rcx` từ đó, và ở `-O1` con trỏ được tăng tiến với `leaq 0x1(%rcx), %rcx` bên trong vòng lặp, nên các phần tử được trỏ tới cách nhau 1 byte.

Ghép năm hàm lại, struct là `{ i8 at 0, i32 at 4, i16 at 8, f64 at 16, pointer at 24 }` với stride 32. Các khoảng trống tại 1 đến 3 và 10 đến 15 đúng là phần đệm mà quy tắc psABI dự đoán. Những gì các chỉ thị không nói: tên các thành viên, rằng con trỏ là `const char *`, kiểu khai báo của byte có dấu tại 0 mà mã nguồn viết là `char`, và rằng năm hàm nhận cùng một kiểu. Khẳng định cuối đến từ `main`, hàm truyền một đối tượng khung cho cả năm hàm. Ở `-O0` các điểm gọi làm điều đó hiện rõ: `leaq -0x70(%rbp), %rdi` theo sau bởi `addq $0x20, %rdi` trước `callq bump`, và `addq $0x40, %rdi` trước `callq tag`. Các độ lệch 0, `0x20`, và `0x40` là ba phần tử của một mảng, và lệnh `memcpy` 0x60 byte lấp đầy nó là 96 byte, tức ba phần tử 32 byte.

## Pass

`trace_function()` trong `code/main.py` duyệt các chỉ thị của một hàm theo thứ tự địa chỉ và giữ một trạng thái trừu tượng nhỏ. Một holder là thanh ghi 64 bit hoặc một slot khung như `-0x8(%rbp)`. Mỗi holder có một trong ba giá trị. Một `Pointer` là gốc cộng độ lệch hằng cộng một tập các stride, trong đó một stride ghi nhận rằng một bội chưa biết của bấy nhiêu byte đã được cộng vào. Một `Index` là số nguyên chưa biết giá trị, là bội của một scale. Bất kỳ thứ gì khác là không có gì.

Trạng thái bắt đầu với sáu thanh ghi tham số System V giữ `Pointer("param0", 0)` tới `Pointer("param5", 0)`. Sau đó mỗi chỉ thị áp dụng một quy tắc:

- Một `movq` giữa thanh ghi 64 bit và slot khung sao chép giá trị. Một ghi 32 bit hoặc hẹp hơn vào thanh ghi làm nó thành một `Index` với scale 1.
- Một `leaq` với cơ sở là con trỏ tạo ra con trỏ đã cộng displacement, và với thanh ghi index nó cộng `scale * index_scale` vào các stride. Một `leaq` có cơ sở là `%rbp` hoặc `%rsp` định danh một đối tượng khung, đó là cách `main` truyền `rows`.
- `shlq $n` trên một `Index` nhân scale của nó với `2^n`, và `imulq $k` nhân với `k`.
- `addq` của một con trỏ và một index giữ con trỏ và cộng scale của index vào các stride. `addq $k` vào một con trỏ di chuyển độ lệch của nó và cũng được ghi lại là một lần tăng của thanh ghi đó.
- Một lời gọi làm mọi thanh ghi caller-saved thành chưa biết, và các thanh ghi tham số đang giữ con trỏ được ghi lại là một điểm gọi.
- Bất kỳ toán hạng bộ nhớ nào có thanh ghi cơ sở đang giữ một con trỏ trở thành một `Access` với gốc và độ lệch của con trỏ, độ rộng và loại từ mnemonic, và một cờ store.

Độ rộng và loại đến chỉ từ mnemonic. `access_width()` ánh xạ các hậu tố `b`, `w`, `l`, và `q` thành 1, 2, 4, và 8 byte, `movsbl` và `movswl` thành lệnh nạp hẹp có dấu, `movzbl` thành không dấu, các chỉ thị SSE scalar `sd` và `ss` thành số thực 8 byte và 4 byte, `cvtsi2sdl` thành nguồn số nguyên có dấu 4 byte, và họ `movaps` 16 byte thành vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. `leaq` và các dạng `nop` không phải truy cập.

```python
if memory.base in FRAME_REGISTERS:
    return Pointer(f"frame({memory.base}{format_signed(memory.displacement) if memory.displacement else ''})", 0)
base = env.get(memory.base)
if not isinstance(base, Pointer):
    return Unknown
strides = set(base.strides)
if memory.index is not None:
    index_value = env.get(memory.index)
    strides.add((index_value.scale if isinstance(index_value, Index) else 1) * memory.scale)
return Pointer(base.root, base.offset + memory.displacement, frozenset(strides), base.origin)
```

Một lần nạp 8 byte qua một con trỏ tạo ra một con trỏ mới với gốc là tên của trường mà nó đến từ, chẳng hạn `param0->0x18`. Khi giá trị đó sau này được dùng làm cơ sở, hoặc tăng tiến với `leaq`, trường nguồn của nó được đánh dấu là con trỏ đã chứng minh. Đó là quy tắc biến độ lệch 24 từ "8 byte" thành "con trỏ".

### Bốn loại bằng chứng stride

`infer_layout()` gộp các truy cập của mọi hàm witness và thu thập stride từ bốn nguồn, mỗi nguồn kèm chỉ thị đã tạo ra nó.

| Loại | Nguồn gốc | Bản build cho thấy |
|---|---|---|
| `scale` | một `Index` có scale lớn hơn 1 chạm tới một con trỏ, từ `shlq $0x5` hoặc `imulq` | `-O0`, `shlq $0x5, %rcx` tại `0x59` |
| `loop-step` | một lần tăng 64 bit của thanh ghi cơ sở hoặc index bên trong một vòng lặp cũng chứa lần truy cập | `-O1`, `addq $0x20, %rdx` tại `0x24` |
| `offset-delta` | các truy cập cùng độ rộng qua một thanh ghi cơ sở bên trong một vòng lặp, tại các độ lệch cách nhau một hằng số | `-O2`, tám lần nạp cách nhau 32 |
| `call-site` | các độ lệch tại đó một đối tượng khung được truyền cho các hàm witness | `-O0`, `main` truyền `rows`, `rows+0x20`, `rows+0x40` |

Một vòng lặp là một `jmp` lùi hoặc nhánh có điều kiện lùi, và một lần tăng chỉ được tính khi phạm vi vòng lặp chứa cả lần tăng và lần truy cập. Quy tắc đó loại trừ `addl $0x1, %eax` tăng `i` ở `-O0`, vì nó là phép cộng 32 bit và vì lần truy cập không đi qua `%eax`. Stride cuối cùng là ước chung lớn nhất của mọi giá trị tìm được. Kích thước là stride khi stride ít nhất lớn bằng điểm cuối của trường cuối cùng.

### Vòng lặp vector hóa ở -O2

Ở `-O2`, clang vector hóa `sum_balances`. Thân vòng lặp từ `0x50` đến `0xaa` đọc tám phần tử mỗi lượt:

```text
      3b: 48 8d 87 e4 00 00 00         	leaq	0xe4(%rdi), %rax
      50: 66 0f 6e 50 80               	movd	-0x80(%rax), %xmm2
      55: 66 0f 6e 98 60 ff ff ff      	movd	-0xa0(%rax), %xmm3
      61: 66 0f 6e 90 40 ff ff ff      	movd	-0xc0(%rax), %xmm2
      69: 66 0f 6e a0 20 ff ff ff      	movd	-0xe0(%rax), %xmm4
      7d: 66 0f 6e 10                  	movd	(%rax), %xmm2
      81: 66 0f 6e 58 e0               	movd	-0x20(%rax), %xmm3
      8a: 66 0f 6e 50 c0               	movd	-0x40(%rax), %xmm2
      8f: 66 0f 6e 60 a0               	movd	-0x60(%rax), %xmm4
      a0: 48 05 00 01 00 00            	addq	$0x100, %rax
      aa: 75 a4                        	jne	0x50 <sum_balances+0x40>
```

`%rax` bắt đầu tại `list + 0xe4`. Tám displacement đặt các lần nạp tại các độ lệch `0x04, 0x24, 0x44, 0x64, 0x84, 0xa4, 0xc4, 0xe4` từ `list`, tức `4, 36, 68, 100, 132, 164, 196, 228`. Lần tăng là `0x100`, tức 256. Một pass ghi lại độ lệch ngay khi thấy sẽ báo tám trường và một struct ít nhất 232 byte. Listing thì đúng, còn kết luận thì sai.

`fold_unrolled()` áp dụng một quy tắc. Bên trong một vòng lặp, lấy các truy cập cùng độ rộng qua một thanh ghi cơ sở. Các độ lệch của chúng cách nhau `d`, ở đây là 32. Nếu bước vòng lặp là `k * d` và có đúng `k` độ lệch phân biệt, vòng lặp đã được triển khai `k` lần, và mọi truy cập là cùng một truy cập phần tử tại độ lệch `(offset - lowest) mod d`. Ở đây `256 = 8 * 32` với tám độ lệch, nên cả tám lần nạp gộp về độ lệch 4, và bằng chứng stride ghi `offset-delta 32`, `unrolled 32`, và `loop-step 256`. Vòng lặp phần dư vô hướng tại `0xe0` thêm `scale 32` từ `shlq $0x5, %rdx` và `loop-step 32` từ `addq $0x20, %rdx`. Ước chung lớn nhất của cả năm giá trị là 32.

Hình có một nút tắt việc gộp. Khi tắt, bản build `-O2` cho thấy bảy trường vượt qua byte 32 và không có kích thước. Đó là trạng thái mà một người đọc thấy khi tin vào displacement mà không xét vòng lặp.

## DWARF 5 từ các byte

Bản build `-g` của `account.c` mang tám section debug. `.debug_info` là 493 byte, `.debug_abbrev` 179, `.debug_str` 230, `.debug_str_offsets` 124, `.debug_addr` 112, `.debug_line` 312, `.debug_line_str` 12, và `.debug_frame` 264. Phần giới thiệu của chuẩn DWARF 5 liệt kê `.debug_str_offsets`, `.debug_addr`, và `.debug_line_str` là mới trong Phiên bản 5. Bộ đọc trong `code/main.py` cần năm section đầu.

### Header đơn vị

Mục 7.5.1.1 của chuẩn cho header đơn vị biên dịch đầy đủ: `unit_length`, `version`, `unit_type`, `address_size`, và `debug_abbrev_offset`. Mười hai byte đầu của `.debug_info` là:

```text
e9 01 00 00   unit_length = 0x1e9 = 489
05 00         version = 5
01            unit_type = DW_UT_compile
08            address_size = 8
00 00 00 00   debug_abbrev_offset = 0
```

Byte `unit_type` là mới trong Phiên bản 5, và chuẩn nói vậy trong cùng mục. Độ dài tính các byte sau chính nó, nên đơn vị tiếp theo sẽ bắt đầu tại `4 + 489 = 493`, cuối section. `llvm-dwarfdump --debug-info` in cùng năm giá trị trên dòng `Compile Unit:` của nó, và bài kiểm tra đầu tiên phân tích dòng đó rồi so sánh.

### Các viết tắt

Mục 2.1 nói mỗi mục thông tin debug "gồm một tag định danh và một dãy thuộc tính". Bản thân mục chỉ lưu một mã viết tắt. Mã đó chọn một khai báo trong `.debug_abbrev` (mục 7.5.3) ghi rõ tag, cho biết có mục con theo sau hay không, và liệt kê từng thuộc tính với form của nó. Tệp đối tượng này có 14 khai báo. Hai khai báo quan trọng ở đây:

```text
[12] DW_TAG_structure_type  DW_CHILDREN_yes
     DW_AT_name              DW_FORM_strx1
     DW_AT_byte_size         DW_FORM_data1
     DW_AT_decl_file         DW_FORM_data1
     DW_AT_decl_line         DW_FORM_data1
[13] DW_TAG_member           DW_CHILDREN_no
     DW_AT_name              DW_FORM_strx1
     DW_AT_type              DW_FORM_ref4
     DW_AT_decl_file         DW_FORM_data1
     DW_AT_decl_line         DW_FORM_data1
     DW_AT_data_member_location  DW_FORM_data1
```

`parse_abbreviations()` đọc mã ULEB128, tag ULEB128, một byte children, rồi các cặp thuộc tính và form cho đến cặp `0, 0`. Mục 7.5.6 cho mã hóa form: `data1` là một byte, `ref4` là độ lệch 4 byte tương đối so với đơn vị, `strx1` là chỉ số 1 byte vào bảng độ lệch chuỗi, `sec_offset` và `data4` là 4 byte, `addrx` là chỉ số ULEB128 vào bảng địa chỉ, `exprloc` là độ dài ULEB128 và bấy nhiêu byte, còn `flag_present` không có byte nào cả.

### Giải mã thành viên balance bằng tay

Mục cấu trúc cho `account` bắt đầu tại độ lệch `0x195` với các byte `0c 15 20 00 03`. Mã viết tắt là 12, cấu trúc. `DW_AT_name` là chỉ số chuỗi `0x15`, `DW_AT_byte_size` là `0x20` = 32, `DW_AT_decl_file` là 0, và `DW_AT_decl_line` là 3, tức dòng của `struct account {` trong mã nguồn.

Mục thành viên thứ hai bắt đầu tại `0x1a3` với các byte `0d 10 88 01 00 00 00 05 04`:

1. `0d` là viết tắt 13, một thành viên.
2. `10` là `DW_AT_name` dưới dạng `strx1`: chỉ số chuỗi 16.
3. `88 01 00 00` là `DW_AT_type` dưới dạng `ref4`: độ lệch `0x188` từ đầu đơn vị, tức mục `DW_TAG_base_type` tên `int`.
4. `00` là `DW_AT_decl_file` và `05` là `DW_AT_decl_line`: dòng 5 của `account.c`.
5. `04` là `DW_AT_data_member_location`: độ lệch 4.

Mục 5.7.6 nói một mục thành viên "có thể có thuộc tính DW_AT_data_member_location hoặc thuộc tính DW_AT_data_bit_offset" và rằng một hằng số nguyên "là độ lệch tính bằng byte từ đầu thực thể chứa nó". Byte đó chính là con số giống displacement trong `addl 0x4(%rax), %ecx`, và `compare_layouts()` là hàm đặt hai bên cạnh nhau.

### Chuỗi và địa chỉ đi qua hai bảng

Chỉ số chuỗi 16 không phải một độ lệch vào `.debug_str`. Bộ đọc lấy `DW_AT_str_offsets_base` từ mục đơn vị, là 8, và đọc mục 4 byte tại `8 + 4 * 16` trong `.debug_str_offsets`. Mục đó chứa độ lệch của `"balance"` trong `.debug_str`. Cách gián tiếp tương tự áp dụng cho địa chỉ. Mục cho `sum_balances` bắt đầu với các byte `07 07`: viết tắt 7, một subprogram, rồi `DW_AT_low_pc` dưới dạng chỉ số `addrx` 7. Mục 8 byte tại `8 + 8 * 7` trong `.debug_addr` là `0x30`, địa chỉ của hàm trong `.text`. Sáu mục đầu của bảng đó là địa chỉ của sáu chuỗi literal.

Trong một tệp đối tượng relocatable, cả hai bảng đều không giữ giá trị cuối cùng. Mọi mục trong `.debug_str_offsets` đều bằng không trong tệp, và `.rela.debug_str_offsets` giữ 29 relocation `R_X86_64_32` trỏ vào `.debug_str` với độ lệch thật nằm trong addend. `.debug_addr` có 13 relocation `R_X86_64_64` trỏ vào `.text` và `.rodata.str1.1`. `.debug_info` có bốn relocation riêng: độ lệch viết tắt, `DW_AT_str_offsets_base` dưới dạng `.debug_str_offsets+0x8`, `DW_AT_stmt_list`, và `DW_AT_addr_base` dưới dạng `.debug_addr+0x8`. `ElfObject.relocated()` áp dụng `S + A` cho các loại 32 bit và 64 bit trước khi bộ đọc phân tích một section. Một ký hiệu section có giá trị 0 trong tệp đối tượng, nên trường nhận addend. `llvm-dwarfdump` thực hiện cùng cách phân giải đó, nên đầu ra của nó hiển thị tên và địa chỉ với mọi chỉ số đã được phân giải.

### Kiểu, hàm và vị trí

`DwarfInfo.type_name()` đi theo các tham chiếu `DW_AT_type`. Thành viên `label` trỏ tới một `DW_TAG_pointer_type`, trỏ tới một `DW_TAG_const_type`, trỏ tới kiểu cơ sở `char`, nên tên ghép thành `const char *`. `type_size()` trả về `DW_AT_byte_size` cho kiểu cơ sở và cấu trúc, 8 cho con trỏ, và số lượng nhân kích thước phần tử cho mảng. `type_kind()` rút gọn `DW_AT_encoding` của một kiểu cơ sở thành `int` có dấu hoặc `float`, và một kiểu con trỏ thành `pointer`, đó là từ vựng mà phần so sánh dùng.

`DwarfInfo.functions()` đọc sáu mục `DW_TAG_subprogram`. `bump` chạy từ `0x0` đến `0x21`, tức `DW_AT_low_pc` cộng độ dài `DW_AT_high_pc`. Cơ sở khung của nó là `DW_OP_reg6 RBP`, và tham số `a` của nó có biểu thức vị trí `91 78`: `DW_OP_fbreg` với giá trị SLEB128 `0x78`, tức -8. Đó là slot khung `-0x8(%rbp)` mà listing đã lưu `%rdi` vào tại địa chỉ `0x4`. Thông tin debug và các chỉ thị mô tả cùng một slot từ hai phía.

## So sánh hai bố cục

`compare_layouts()` duyệt các thành viên DWARF và tìm một trường được suy ra tại cùng độ lệch. Một thành viên không có trường là `no-evidence`. Một trường khác kích thước là `size-mismatch`. Một thành viên con trỏ mà trường của nó chưa từng bị giải tham chiếu là `pointer-unproven`. Một loại kiểu không khớp, như số thực ở nơi các chỉ thị dùng số học nguyên, là `kind-mismatch`. Các trường suy ra bắt đầu bên trong một thành viên hoặc bên trong phần đệm là `unexpected`. Kích thước so sánh stride với `DW_AT_byte_size`.

Các con số cho ba bản build, từ `python3 code/main.py`:

| Bản build | Truy cập qua tham số đầu tiên | Trường | Bằng chứng stride | Thành viên khớp | Kích thước |
|---|---|---|---|---|---|
| `-O0` | 11 | 5 | `scale 32`, `call-site 32`, `call-site 64` | 5 trên 5 | 32, khớp |
| `-O1` | 9 | 5 | `loop-step 32` | 5 trên 5 | 32, khớp |
| `-O2` | 17 | 5 sau khi gộp, 12 trước khi gộp | `offset-delta 32`, `unrolled 32`, `loop-step 256`, `scale 32`, `loop-step 32` | 5 trên 5 | 32, khớp |

Các khoảng trống suy ra được là byte 1 đến 3 và 10 đến 15 trong mọi bản build, và đó đúng là các byte đệm của bố cục DWARF. Mọi trường suy ra nằm tại bội của kích thước chính nó, điều mà quy tắc psABI yêu cầu, và `natural_alignment_ok()` ghi nhận điều đó.

Thêm các hàm lần lượt và bức tranh thay đổi. Chỉ với `bump`, bố cục là một trường tại độ lệch 4, kích thước chưa biết, và cận dưới là 8. `sum_balances` thêm stride. `tag` thêm độ lệch 0 và 8. `projected` thêm số thực tại 16. `label_length` thêm con trỏ tại 24 và chứng minh nó là con trỏ. `main` thêm các điểm gọi ở `-O0` và không thêm gì ở `-O1` và `-O2`, vì trình biên dịch đã nội tuyến mọi lời gọi. Hình đi qua thứ tự này cho từng bản build.

Ba điều vẫn nằm ngoài tầm với. Các tên không có trong chỉ thị. Bổ từ `const` không có trong chỉ thị. Kiểu mà `label` trỏ tới chỉ được suy ra là "các phần tử cách nhau 1 byte" từ `leaq 0x1(%rcx), %rcx` trong vòng lặp chuỗi, phù hợp với `char`, với `unsigned char`, và với `_Bool`. Ở `-O1`, dấu của byte tại độ lệch 0 là chưa biết, vì `cmpb $0x6c, (%rdi)` so sánh mà không mở rộng. Pass báo `int8` ở đó và `i8` ở `-O0`, nơi `movsbl` mở rộng dấu. Đây là những sự kiện mà bài 35 ghi lại là chưa biết.

## Đối tượng C++

`shapes.cpp` định nghĩa `Shape` với một hàm hủy ảo, một `area()` ảo thuần túy, và một `name()` ảo, cùng `Rect` kế thừa từ `Shape` và thêm hai thành viên `int`. ABI C++ Itanium chi phối cách clang bố trí chúng trên Linux x86-64.

### Tên mangled

Mục 5.1.2 của ABI nói "một tên được mangled bằng cách thêm tiền tố `_Z` vào một mã hóa của tên đó". Tệp đối tượng có 19 ký hiệu như vậy. `_ZNK4Rect4areaEv` đọc là `_Z`, rồi `N` cho tên lồng nhau, `K` cho hàm thành viên const, `4Rect` và `4area` là các tên nguồn có tiền tố độ dài, `E` để đóng tên lồng nhau, và `v` cho danh sách tham số rỗng. `llvm-cxxfilt` in ra `Rect::area() const`. `_Z8describeRK5Shapei` là `describe(Shape const&, int)`: `R` là tham chiếu, `K` là const, `5Shape` là lớp, `i` là `int`. Các tên đặc biệt trong mục 5.1.4 là `_ZTV` cho vtable, `_ZTI` cho typeinfo, và `_ZTS` cho chuỗi tên typeinfo. Hàm dựng và hàm hủy là `C1`, `C2`, `D0`, `D1`, và `D2`, nên `_ZN4RectD0Ev` và `_ZN4RectD2Ev` đều in ra là `Rect::~Rect()`: hàm hủy xóa và hàm hủy đối tượng cơ sở dùng chung một tên nguồn.

`Demangler` trong `code/main.py` bao phủ tập con đó cộng với các mã kiểu builtin của mục 5.1.5.2 và các thay thế `S_` của mục 5.1.10. Bài kiểm tra chạy nó trên cả 19 tên và so sánh với đầu ra `llvm-cxxfilt --no-strip-underscore` đã ghi lại. Cờ đó quan trọng trên macOS, nơi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* mặc định bỏ một dấu gạch dưới đầu và sau đó không nhận ra `Z8describe...`.

### Vtable từ các relocation

Mục 2.5.2 của ABI liệt kê các thành phần của bảng ảo theo thứ tự: các độ lệch gọi ảo, các độ lệch cơ sở ảo, độ lệch tới đỉnh, con trỏ typeinfo, và rồi các con trỏ hàm ảo. Điểm địa chỉ, giá trị mà vptr của một đối tượng giữ, là địa chỉ của con trỏ hàm đầu tiên (mục 2.6.2). `Rect` không có cơ sở ảo, nên bảng của nó là độ lệch tới đỉnh, typeinfo, và các hàm.

Ký hiệu `_ZTV4Rect` dài 0x30 byte, sáu slot 8 byte. Trong tệp đối tượng mỗi byte đều bằng không. Nội dung nằm trong `.rela.data.rel.ro._ZTV4Rect`:

```text
0000000000000008 R_X86_64_64              _ZTI4Rect
0000000000000010 R_X86_64_64              _ZN4RectD2Ev
0000000000000018 R_X86_64_64              _ZN4RectD0Ev
0000000000000020 R_X86_64_64              _ZNK4Rect4areaEv
0000000000000028 R_X86_64_64              _ZNK4Rect4nameEv
```

Slot 0 giữ độ lệch tới đỉnh, là 0 và không cần relocation. Slot 1 là typeinfo. Điểm địa chỉ nằm tại `+16`. Từ đó, slot 0 là hàm hủy đối tượng đầy đủ, slot 1 là hàm hủy xóa, slot 2 là `area`, slot 3 là `name`. `read_vtable()` đọc kích thước ký hiệu, các relocation trong phạm vi của nó, và số không tại độ lệch 0. Bảng của `Shape` có cùng hình dạng với `__cxa_pure_virtual` ở slot 2, đó là hàm runtime mà một lời gọi ảo thuần túy chạm tới.

### RTTI

Mục 2.9.4 mô tả `std::type_info` là một vptr theo sau bởi một con trỏ tới tên kiểu mangled, và liệt kê các lớp dẫn xuất. `_ZTI4Rect` có ba relocation: `_ZTVN10__cxxabiv120__si_class_type_infoE+0x10`, `_ZTS4Rect`, và `_ZTI5Shape`. Cái đầu là vtable của `__si_class_type_info`, lớp mà ABI dùng cho một kiểu có một cơ sở công khai không ảo duy nhất tại độ lệch không, và `+0x10` là điểm địa chỉ của vtable đó. Cái thứ hai trỏ tới chuỗi `4Rect`, là tên kiểu mangled, và `name()` trên một `type_info` trả về đúng chuỗi đó. Cái thứ ba là cơ sở. `_ZTI5Shape` dùng `__class_type_info` và không có con trỏ cơ sở. `read_typeinfo()` trả về ba sự kiện này.

### Lời gọi ảo

`describe` ở `-O0` thực hiện một lời gọi ảo:

```text
       f: 48 8b 7d f8                  	movq	-0x8(%rbp), %rdi
      13: 48 8b 07                     	movq	(%rdi), %rax
      16: ff 50 10                     	callq	*0x10(%rax)
```

`movq` đầu tiên nạp con trỏ đối tượng. Cái thứ hai đọc 8 byte tại độ lệch 0 của đối tượng, đó là vptr, vì ABI đặt nó đầu tiên trong lớp có hàm ảo. `callq` đi qua `0x10` vượt quá vptr, và `0x10 / 8` là slot 2. `find_virtual_calls()` khớp mẫu này và báo cả hai ứng viên: `Rect::area() const` từ `_ZTV4Rect` và `__cxa_pure_virtual` từ `_ZTV5Shape`. Cái nào chạy tùy vào đối tượng, đó là lý do lời gọi là gián tiếp.

DWARF ghi lại cùng slot đó. Các mục `DW_TAG_subprogram` cho `area` trong cả hai lớp mang `DW_AT_vtable_elem_location (DW_OP_constu 0x2)`, `name` mang slot 3, và các hàm hủy mang slot 0. `Rect` là một `DW_TAG_structure_type` 16 byte với một mục `DW_TAG_inheritance` cho `Shape` tại độ lệch 0 và các thành viên `w` tại 8 và `h` tại 12. `Shape` là 8 byte với một thành viên nhân tạo `_vptr$Shape`. Hai cách suy ra độc lập cho slot 2 của `area`: bảng relocation và các mục debug.

Ở `-O1`, tệp đối tượng không có vtable nào cả. `main` dựng `Rect` như một biến cục bộ, nên trình biên dịch phân giải `r.name()` và `describe(r, 2)` tại thời điểm biên dịch và nội tuyến chúng. Không có gì lấy địa chỉ của bảng, nên bảng không được phát ra. `describe` vẫn chứa `movq (%rdi), %rax` và `callq *0x10(%rax)`, vì tham số của nó có thể là bất kỳ `Shape` nào. Một vtable bị thiếu là sự kiện về một tệp đối tượng, và bài kiểm tra `test_the_optimised_object_keeps_the_call_pattern_but_drops_the_vtables` kiểm tra cả hai nửa.

ABI của Microsoft khác ở mọi chi tiết này. Các tên trang trí bắt đầu bằng `?` và mã hóa quy ước gọi, nên `void test(void)` biên dịch như C++ `__cdecl` là `?test@@ZAXXZ`. Bộ định vị RTTI nằm tại `vfptr[-1]` như một `_RTTICompleteObjectLocator`, và các ký hiệu là `??_7` cho vftable và `??_R4` cho bộ định vị. Tài liệu của chính Microsoft nói "không có chuẩn nào cho tên C++ giữa các nhà cung cấp trình biên dịch". Các fixture của bài học này chỉ dùng Itanium.

## Các công cụ trình bày kiểu khôi phục được như thế nào

Mỗi dòng bên dưới có nêu một đầu ra đều được tạo trên máy này và ghi lại vào `code/fixtures/tools/`. Các dòng cho công cụ không được cài đặt ở đây mô tả tài liệu của chúng và nói rõ điều đó.

| Công cụ | Phiên bản, giấy phép | Nơi kiểu được lưu | Trên các fixture của chúng ta |
|---|---|---|---|
| Ghidra | 12.1.4, 2026-09-21, Apache-2.0 | Data Type Manager với kiểu có sẵn, do người dùng định nghĩa, và kiểu dẫn xuất; kho `.gdt`; các kiểu được chương trình dùng được chép vào đó | Có DWARF: `/DWARF/account.c/account size=32 align=8` và `a->balance = by + a->balance;`. Không có: `*(int *)(param_1 + 4)` với `long param_1`, `tag(char *param_1)`, và `*(char **)(param_1 + 0x18)` |
| IDA Pro | 9.4, 2026-07-13, thương mại; IDA Free phi thương mại với trình dịch ngược đám mây chỉ cho x86 | Cửa sổ Local Types, thư viện kiểu `.til`, nhập DWARF và PDB vào thư mục `dwarf` hoặc `pdb` | Chưa cài đặt. Chỉ tài liệu |
| Binary Ninja | 6.0, 2026-09-03, thương mại với bản Free | Chỉnh sửa kiểu, nhập và xuất header, kho kiểu, thông tin debug từ DWARF và PDB, thư viện kiểu, kiểu nền tảng | Chưa cài đặt. Chỉ tài liệu |
| radare2 | 6.2.4, 2026-10-05, LGPLv3 | `ts`, `tsc`, `afvd` | `ts` và `tsc account` không in gì cho tệp đối tượng relocatable với `bin.dbginfo=true`; `pdf` hiển thị `mov dword [rax + 4], ecx` với chú thích dòng nguồn từ DWARF |
| rizin | 0.9.1, 2026-06-29, lõi LGPL | `ts`, `tsc`, `afvd` | `tsc account` in `struct account { char kind; int balance; short code; double rate; const char *label; };` từ DWARF; bản build không có `-g` chỉ liệt kê các kiểu header đi kèm của nó |
| lldb | lldb-1703.0.236.21 | `image lookup -t` | `byte-size = 32` và toàn bộ văn bản `compiler_type` từ tệp đối tượng ELF |
| gdb | không được cài đặt ở đây | `ptype /o` in "độ lệch và kích thước của các trường trong struct" với các lỗ được đánh dấu | Chỉ tài liệu |
| pyelftools | 0.33, phạm vi công cộng | API Python trên `.debug_info` | Một script 43 dòng in cùng năm thành viên và `unit version 5` |
| llvm-dwarfdump | Apple LLVM 17.0.0 | `--debug-info`, `--debug-abbrev`, `--debug-str-offsets` | Chuẩn chuẩn đối chiếu cho mọi bài kiểm tra bộ đọc |

Đầu ra của Ghidra không có DWARF cho thấy cùng hai quy tắc đang hoạt động. Trình dịch ngược của nó gán `char *` cho tham số của `tag` vì hàm so sánh một byte qua nó, và `char **` cho trường tại `0x18` vì `label_length` giải tham chiếu giá trị đã nạp và so sánh các byte. Đó chính là hai quy tắc mà pass trong bài học này áp dụng: độ rộng từ chỉ thị, con trỏ từ lần giải tham chiếu. Tài liệu trình dịch ngược của Ghidra nói rằng các varnode p-code "không nhất thiết có kiểu dữ liệu gắn với chúng" và rằng trình dịch ngược "cuối cùng gán một kiểu dữ liệu chính thức" bằng lan truyền. Tùy chọn "Infer constant pointers" mở rộng cùng sự lan truyền đó cho các hằng số. Ghidra 12.1 bổ sung khôi phục bitfield cho trình dịch ngược, thứ mà các fixture của bài học này không thực hành.

Bảng làm bằng tay là nửa còn lại của câu chuyện. Data Type Manager của Ghidra, Local Types của IDA, kho kiểu của Binary Ninja, và `td` của rizin đều cho phép bạn gõ struct từ bố cục khôi phục được và xem trình dịch ngược hiển thị lại. Pass cho bạn biết cần gõ gì và những trường nào bạn đang đoán.

rea 6.5.0 với nhà cung cấp Ghidra của nó trả lại văn bản trình dịch ngược dưới dạng một bản ghi. Mọi thứ trong dòng Ghidra đều áp dụng cho nó, và bản ghi mang tên kiểu mà không mang bằng chứng đã tạo ra chúng. Chạy `python3 code/main.py infer` trên cùng listing cho bạn bằng chứng đó.

## Nghiên cứu suy luận kiểu

Pass ở đây là nửa tạo ràng buộc của một hệ thống suy luận kiểu, giới hạn trong một struct chạm tới từ một tham số. Lĩnh vực đã đi xa hơn.

- TIE (Lee, Avgerinos, Brumley, NDSS 2011) đặt tái dựng kiểu như việc tạo ràng buộc và giải trên một IR nhị phân, đo tính thận trọng và độ chính xác, và so sánh với một trình dịch ngược thương mại trên 87 chương trình coreutils.
- Retypd (Noonan, Loginov, Cok, PLDI 2016) thêm subtyping, đa hình, và kiểu đệ quy, và báo cáo tái dựng được các chú thích `const` của con trỏ với độ phủ 98%. Có một bản cài đặt mã nguồn mở dưới tên GrammaTech.
- OSPREY (Zhang và cộng sự, IEEE S&P 2021) xem mỗi vị trí bộ nhớ là một biến ngẫu nhiên và suy ra các kiểu có khả năng cao nhất.
- DIRTY (Chen và cộng sự, USENIX Security 2022) và ReSym (Xie và cộng sự, CCS 2024) hậu xử lý đầu ra trình dịch ngược bằng các mô hình đã học, và ReSym báo cáo độ chính xác 72.9% trên toàn bộ bố cục struct.
- RecStruct (Chen và cộng sự, USENIX Security 2026) khôi phục struct lồng nhau không cần trình dịch ngược, với thực thi tượng trưng không nhạy cảm luồng và union-find trên các slot ngăn xếp.

Struct trên ngăn xếp là thứ đầu tiên mà pass của bài học này bỏ qua. Ở `-O1`, `main` giữ `rows` trên ngăn xếp và mã đã nội tuyến đọc `0x24(%rsp)`, `0x40(%rsp)`, `0x48(%rsp)`, `0x30(%rsp)`, và `0x38(%rsp)`. Các độ lệch đó modulo 32 là 4, 0, 8, 16, và 24: cùng struct đó, không có tham số nào để gieo hạt. Phòng thực hành yêu cầu bạn khôi phục nó.

## Xây dựng

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types
python3 code/main.py
```

Đầu ra là một báo cáo JSON với năm phần. `dwarf` giữ header đơn vị, các cấu trúc, và các hàm của tệp đối tượng `-O0`. `oracles` giữ bố cục theo quy tắc psABI, bố cục `ctypes`, bố cục DWARF, lần chạy native, và một cờ `agree`. `builds` giữ các truy cập, bố cục suy ra, và phần so sánh cho từng tệp trong ba tệp đối tượng. `cxx` giữ các tên đã demangle, cả hai vtable, cả hai bản ghi typeinfo, lời gọi ảo, và các slot DWARF. `tools` liệt kê các đầu ra công cụ đã ghi lại.

Hình dạng mong đợi:

```json
{
  "dwarf": {"unit": {"unitLength": 489, "version": 5, "unitType": "DW_UT_compile", "addressSize": 8, "abbrevOffset": 0}, "...": "..."},
  "oracles": {"agree": true, "psabiRules": {"size": 32, "align": 8, "...": "..."}, "...": "..."},
  "builds": {
    "O0": {"layout": {"stride": 32, "size": 32, "gaps": [1, 2, 3, 10, 11, 12, 13, 14, 15], "...": "..."}, "comparison": {"matches": 5, "members": 5, "...": "..."}},
    "O1": {"...": "..."},
    "O2": {"...": "..."}
  },
  "cxx": {"virtualCalls": [{"slot": 2, "candidates": {"Shape": "__cxa_pure_virtual", "Rect": "_ZNK4Rect4areaEv"}, "...": "..."}], "...": "..."}
}
```

Đọc `code/main.py` theo thứ tự này:

1. `ElfObject` đọc section, ký hiệu, và relocation, và `relocated()` áp dụng `S + A` cho một section debug.
2. `parse_abbreviations()` và `DwarfInfo._parse_unit()` đọc header, bảng viết tắt, và các mục, rồi phân giải `strx` và `addrx` qua hai bảng.
3. `DwarfInfo.struct_layouts()` và `functions()` chuyển các mục thành bản ghi `StructLayout` và `FunctionInfo`, với `type_name()`, `type_size()`, và `type_kind()`.
4. `parse_listing()`, `parse_memory()`, và `access_width()` đọc văn bản `llvm-objdump`.
5. `trace_function()` là máy trạng thái trừu tượng, và `fold_unrolled()` và `infer_layout()` chuyển các truy cập thành một bố cục.
6. `compare_layouts()` tạo ra các dòng trạng thái, và `sysv_layout()` và `ctypes_layout()` là hai chuẩn đối chiếu khác.
7. `Demangler`, `read_vtable()`, `read_typeinfo()`, và `find_virtual_calls()` bao phủ tệp đối tượng C++.

Có thêm bốn lệnh. `python3 code/main.py dwarf FILE.o` in cấu trúc và hàm của bất kỳ tệp đối tượng relocatable DWARF 5 nào. `python3 code/main.py infer LISTING.txt [FILE.o]` chạy pass trên một listing và, khi có tệp đối tượng, so sánh với DWARF của nó. `python3 code/main.py demangle NAME...` và `python3 code/main.py vtable FILE.o` bao phủ nửa C++.

## Sử dụng

Trên một tệp đối tượng mới bạn tự build:

1. Ghi lại `llvm-objdump -d -r` của tệp đối tượng và giữ nó cạnh tệp đối tượng. Pass đọc văn bản đó.
2. Chạy `python3 code/main.py infer` trên listing. Đọc dòng witnesses trước: nó gọi tên các hàm có tham số đầu tiên được dùng làm cơ sở bộ nhớ. Nếu một hàm vắng mặt, tham số của nó chưa từng tới toán hạng bộ nhớ, hoặc tới theo một đường mà pass không theo dõi.
3. Đọc từng trường cùng số lần truy cập. Một lần truy cập là một witness. Ghi lại một trường có một witness duy nhất là được suy ra.
4. Đọc bằng chứng stride. Một mục `call-site` hoặc `scale` là mạnh. Một mục `loop-step` duy nhất không có loại nào khác là yếu, vì một vòng lặp chưa gộp báo bước của nhiều phần tử. Nếu `unrolled` xuất hiện, hãy kiểm tra phép gộp bằng tay.
5. Nếu có bản build `-g`, chạy phần so sánh và đọc mọi dòng không phải `match`. Một dòng `no-evidence` gọi tên một thành viên không hàm nào chạm tới. Một dòng `unexpected` gọi tên một truy cập mà pass không thể đặt vào đâu.
6. Gõ bố cục vào trình quản lý kiểu của công cụ bạn dùng như một struct, và ghi lại những trường, tên, và loại nào là phỏng đoán.

Hãy giữ ba chuẩn đối chiếu trong tầm tay. Khi các quy tắc, `ctypes`, và DWARF không đồng ý về một bố cục bạn viết, bạn đã tìm thấy một struct packed, một bit-field, hoặc một đích với quy tắc khác.

## Phòng thí nghiệm tương tác

### Lab A: giải mã mục thành viên

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types/code
python3 -q
```

Chạy:

```python
from main import *
elf = load_object("account-x86_64-O0-g.o")
dwarf = DwarfInfo(elf)
dwarf.header()
elf.section(".debug_info").data[0x1a3:0x1ac].hex(" ")
dwarf.dies[0x1a3].attributes
dwarf.type_name(dwarf.type_of(dwarf.dies[0x1a3]))
```

Giải mã chín byte trên giấy với viết tắt 13 trước khi nhìn vào dictionary. Sau đó đọc section thô chưa có relocation, `elf.section(".debug_str_offsets").data[8:16].hex()`, và bản đã relocation, `elf.relocated(".debug_str_offsets")[8:16].hex()`, và giải thích khác biệt.

### Lab B: theo dõi một hàm

```python
listing = load_listing("account-x86_64-O0-g.objdump.txt")
trace = trace_function("label_length", listing["label_length"])
[(hex(a.address), a.root, a.offset, a.width, a.kind) for a in trace.accesses]
trace.pointer_uses
trace_function("sum_balances", listing["sum_balances"]).loops
```

Hãy viết ra trước khi chạy: truy cập nào chứng minh độ lệch 24 là con trỏ. Rồi chạy các dòng đó trên listing `-O1` và tìm `leaq 0x1(%rcx), %rcx` trong `trace.increments`.

### Lab C: gộp vòng lặp đã vector hóa

```python
o2 = load_listing("account-x86_64-O2-g.objdump.txt")
trace = trace_function("sum_balances", o2["sum_balances"])
sorted({a.offset for a in trace.accesses})
folded, evidence = fold_unrolled(trace, trace.accesses)
sorted({a.offset for a in folded}), [(e.kind, e.value, e.text) for e in evidence]
```

Sau đó chạy `analyze_build("O2", fold=False)["comparison"]` và đếm các dòng `unexpected`. Đổi quy tắc gộp để nó yêu cầu bước vòng lặp đúng bằng `k * d` với `k` ít nhất là 2, và xác nhận rằng vòng lặp `-O1`, với một lần truy cập và bước 32, được để yên.

### Lab D: vtable và các tên

```python
shapes = load_object("shapes-x86_64-O0-g.o")
read_vtable(shapes, "_ZTV4Rect")
read_typeinfo(shapes, "_ZTI4Rect")
demangle("_ZNK4Rect4areaEv"), demangle("_Z8describeRK5Shapei")
find_virtual_calls(load_listing("shapes-x86_64-O0-g.objdump.txt"), [read_vtable(shapes, "_ZTV5Shape"), read_vtable(shapes, "_ZTV4Rect")])
```

Tính slot từ `callq *0x10(%rax)` trên giấy, rồi xác nhận với `DwarfInfo(shapes).struct("Rect").virtual_methods`. Sau đó nạp `shapes-x86_64-O1-g.o` và thử `read_vtable` trên nó. Đọc `ElfError` và giải thích vì sao ký hiệu vắng mặt.

## Phòng thực hành

Khôi phục struct trên ngăn xếp trong `main` ở `-O1`.

Yêu cầu:

- Mở rộng `trace_function()` để một vùng slot khung có thể là gốc. Gieo nó từ các lệnh store `movaps` lấp đầy `0x0(%rsp)` tới `0x5f(%rsp)` từ `.data.rel.ro`, đó là bộ khởi tạo 96 byte của `rows`.
- Quy các truy cập đã nội tuyến `0x24(%rsp)`, `0x40(%rsp)`, `0x48(%rsp)`, `0x30(%rsp)`, và `0x38(%rsp)` về gốc đó và báo độ lệch của chúng modulo một stride ứng viên.
- Suy ra stride 32 từ vòng lặp tại `0x120` đến `0x12c`, nơi `%r14` bắt đầu tại 4 và tăng tiến theo 0x20 cho đến 0x64, và chỉ ra rằng biên vòng lặp 0x64 là ba phần tử cộng độ lệch trường.
- So sánh kết quả với bố cục DWARF và đạt năm điểm khớp, đồng thời ghi lại những loại kiểu nào vẫn chưa được chứng minh.
- Thêm một bài kiểm tra thất bại khi gốc khung bị quy cho một tham số.

Thành công nghĩa là `python3 code/main.py infer` trên listing `-O1` liệt kê `main` như một witness với gốc khung, và phần so sánh cho thấy năm điểm khớp chỉ từ `main`.

## Sản phẩm bài học

Bài học này bao gồm `outputs/skill-recovering-data-and-types.md`. Dùng nó để biến một listing và một bản build debug tùy chọn thành một bố cục struct kèm bằng chứng cho từng trường, một stride cùng các nguồn của nó, một phần so sánh với DWARF, và một danh sách những gì vẫn chưa biết. Nó yêu cầu bảng truy cập, bằng chứng stride, việc kiểm tra phép gộp, chuẩn đối chiếu DWARF khi có, và một phát biểu về các tên và bổ từ mà không chỉ thị nào cung cấp được.

## Kiểm chứng

Chạy bản demo và bộ kiểm tra xác định:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Việc kiểm chứng nên chứng minh:

- header đơn vị, 14 viết tắt, và năm độ lệch thành viên khớp với `llvm-dwarfdump`
- tên đến qua bảng `.debug_str_offsets` đã relocation và `str_offsets_base` cùng `addr_base` của đơn vị là 8
- sáu hàm mang các phạm vi, `DW_OP_reg6 RBP`, và các vị trí `DW_OP_fbreg` mà bản dump hiển thị, và các địa chỉ thấp của chúng bằng điểm bắt đầu hàm trong listing
- một tệp đối tượng không có `.debug_info` báo lỗi, và các bộ giải mã LEB128 xử lý `0x78` là -8
- `pyelftools` và `lldb` in cùng bố cục như bộ đọc
- các quy tắc psABI, `ctypes`, DWARF, và lần chạy native cho các độ lệch `0, 4, 8, 16, 24` và kích thước 32, và struct sắp xếp lại là 24 byte
- bộ phân tích listing đọc 13 chỉ thị trong `bump`, gắn `R_X86_64_PLT32 bump-0x4` vào lời gọi tại `0x194`, và tìm thấy nhảy lùi tại `0x72`
- toán hạng bộ nhớ, độ rộng, loại, và dấu được giải mã từ văn bản AT&T và mnemonic
- `bump` ở `-O0` đọc lại con trỏ của nó từ slot khung và thực hiện ba lần truy cập tại độ lệch 4
- stride đến từ `shlq $0x5` ở `-O0`, từ `addq $0x20, %rdx` ở `-O1`, và từ tám lần nạp được gộp bởi bước 256 ở `-O2`
- `label_length` chứng minh con trỏ tại độ lệch 24 bằng cách giải tham chiếu nó
- `main` truyền một đối tượng khung tại các độ lệch 0, `0x20`, và `0x40` ở `-O0` và không gọi gì ngoài `printf` ở `-O1`
- mọi bản build khớp năm trên năm thành viên với kích thước 32 và các khoảng trống bằng phần đệm DWARF
- không gộp, bản build `-O2` báo bảy trường vượt qua byte 32 và không có kích thước
- bộ demangler tái tạo cả 19 chuỗi `llvm-cxxfilt`
- cả hai vtable, cả hai bản ghi typeinfo, và lời gọi ảo tại `0x16` phân giải về slot 2, và DWARF đồng ý
- tệp đối tượng C++ `-O1` giữ mẫu lời gọi và không có vtable
- các bản ghi Ghidra, rizin, và radare2 cho thấy struct khi có DWARF và các độ lệch thô khi không có
- hình tương tác nhúng cùng dữ liệu mà phần phân tích tạo ra

## Các kiểu thất bại trong sản xuất

| Thất bại | Công cụ yếu báo gì | Phân tích phải chứng minh gì |
|---|---|---|
| Vòng lặp chưa gộp | Tám trường cách nhau 32 byte và một struct 232 byte | Bước vòng lặp 256 bằng 8 lần delta độ lệch 32, nên là một trường tại độ lệch 4 |
| Stride đọc từ một lần tăng | `sizeof` 256 từ `addq $0x100` | Ước chung lớn nhất của mọi nguồn stride, cùng `addq $0x20` của phần đuôi vô hướng |
| Trường 8 byte bị gọi là con trỏ | `void *` tại độ lệch 24 | Một truy cập sau dùng giá trị đã nạp làm cơ sở, hoặc loại kiểu vẫn là `int64` |
| Con trỏ bị gọi là số nguyên | `long` tại độ lệch 24 | Lần giải tham chiếu tại `0xfb`, được ghi là bằng chứng con trỏ |
| So sánh hẹp | `char` kèm dấu | `cmpb` không mang dấu; chỉ `movsbl` hoặc `movzbl` mới mang dấu |
| Năm hàm bị cho là dùng chung một kiểu | Một struct không có bằng chứng bí danh | Các điểm gọi trong `main` truyền một đối tượng khung, hoặc một khẳng định tường minh của người phân tích |
| Đọc chuỗi từ `.debug_str` bằng chỉ số | Tên rác từ một tệp đối tượng relocatable | `str_offsets_base` cộng mục `.debug_str_offsets` đã relocation |
| Đọc địa chỉ như con số | `low_pc` bằng 0 cho mọi hàm | `addrx` qua bảng `.debug_addr` đã relocation |
| Tệp đối tượng DWARF 4 | Bộ đọc phân tích sai header | Kiểm tra phiên bản ở trường header thứ hai; phiên bản 4 không có byte `unit_type` |
| Vtable bị thiếu | "lớp không có hàm ảo" | Tệp đối tượng `-O1` đã nội tuyến mọi lời gọi; tệp đối tượng `-O0` có bảng và các relocation của nó |
| Đọc slot vtable từ cơ sở sai | Số slot lệch hai | Điểm địa chỉ là 16 byte sau ký hiệu, sau độ lệch tới đỉnh và typeinfo |
| Tên mangled bị bỏ tiền tố | `Z8describeRK5Shapei` để nguyên | `--no-strip-underscore` trên macOS, hoặc một bộ demangler kiểm tra `_Z` |
| Struct được gõ kiểu từ phỏng đoán của một công cụ | `char *param_1` được lấy làm kiểu trường | Độ rộng và lần giải tham chiếu, được viết thành bằng chứng, và tên được đánh dấu là phỏng đoán |

## Quy tắc vận hành

Khôi phục một trường từ một lần truy cập và một stride từ một vòng lặp, và gắn chỉ thị vào từng thứ. Gộp các vòng lặp chưa gộp trước khi tin một độ lệch vượt quá stride. Đọc DWARF qua các viết tắt và các bảng đã relocation của nó, không bao giờ qua chỉ số vào một section chuỗi. So sánh từng trường và viết mọi thành viên không có bằng chứng, mọi con trỏ chưa được chứng minh, và mọi tên là chưa biết. Trong một tệp đối tượng C++, đọc vtable từ các relocation của nó và slot từ lời gọi, rồi dùng DWARF để xác nhận slot bạn đã đọc.

## Đọc thêm

- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, section 3.1.2: Data Representation](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Procedure Call Standard for the Arm 64-bit Architecture (AAPCS64), section 5.10: Composite Types](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [Writing ARM64 code for Apple platforms](https://developer.apple.com/documentation/xcode/writing-arm64-code-for-apple-platforms)
- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 1, section 3.7.5: Specifying an Offset](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [DWARF Debugging Information Format Version 5, sections 2.1, 5.7.6, 7.5.1.1, 7.5.3, 7.5.6](https://dwarfstd.org/doc/DWARF5.pdf)
- [Itanium C++ ABI, sections 2.5 (Virtual Table Layout), 2.9 (Run-Time Type Information), 5.1 (External Names)](https://itanium-cxx-abi.github.io/cxx-abi/abi.html)
- [Microsoft Learn: Decorated names](https://learn.microsoft.com/en-us/cpp/build/reference/decorated-names?view=msvc-170) and [Name Decoration](https://learn.microsoft.com/en-us/cpp/error-messages/tool-errors/name-decoration?view=msvc-170)
- [llvm-dwarfdump command guide](https://llvm.org/docs/CommandGuide/llvm-dwarfdump.html) and [llvm-cxxfilt command guide](https://llvm.org/docs/CommandGuide/llvm-cxxfilt.html)
- [Python ctypes: Structure layout, sizeof, alignment](https://docs.python.org/3/library/ctypes.html)
- [Ghidra Data Type Manager](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Base/src/main/help/help/topics/DataTypeManagerPlugin/data_type_manager_description.htm), [Decompiler Concepts](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/main/help/help/topics/DecompilePlugin/DecompilerConcepts.html), [Decompiler Options](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/main/help/help/topics/DecompilePlugin/DecompilerOptions.html), and [Ghidra 12.1.4 release](https://github.com/NationalSecurityAgency/ghidra/releases/tag/Ghidra_12.1.4_build)
- [IDA 9.1 user guide: Types](https://docs.hex-rays.com/9.1/user-guide/types), [IDA 9.4 release post](https://hex-rays.com/blog/ida-9.4-release-a-new-dyld-shared-cache-swift-analysis-new-teams-add-on-and-more-), and [IDA Free](https://hex-rays.com/ida-free)
- [Binary Ninja user guide: Types](https://docs.binary.ninja/guide/types/) and [Binary Ninja 6.0 Krypton](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html)
- [radare2 6.2.4 release](https://github.com/radareorg/radare2/releases/tag/6.2.4) and [rizin v0.9.1 release](https://github.com/rizinorg/rizin/releases/tag/v0.9.1)
- [GDB manual: Examining the Symbol Table, ptype /o](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Symbols.html)
- [pyelftools on PyPI](https://pypi.org/project/pyelftools/)
- [Lee, Avgerinos, Brumley, "TIE: Principled Reverse Engineering of Types in Binary Programs" (NDSS 2011)](https://www.ndss-symposium.org/ndss2011/tie-principled-reverse-engineering-of-types-in-binary-programs/)
- [Noonan, Loginov, Cok, "Polymorphic Type Inference for Machine Code" (PLDI 2016)](https://arxiv.org/abs/1603.05495) and [the retypd repository](https://github.com/GrammaTech/retypd)
- [Zhang et al., "OSPREY: Recovery of Variable and Data Structure via Probabilistic Analysis for Stripped Binary" (IEEE S&P 2021)](https://ieeexplore.ieee.org/document/9519451/)
- [Chen et al., "Augmenting Decompiler Output with Learned Variable Names and Types" (USENIX Security 2022)](https://www.usenix.org/conference/usenixsecurity22/presentation/chen-qibin)
- [Xie et al., "ReSym: Harnessing LLMs to Recover Variable and Data Structure Symbols from Stripped Binaries" (CCS 2024)](https://dl.acm.org/doi/10.1145/3658644.3670340)
- [Chen et al., "RecStruct" (USENIX Security 2026)](https://www.usenix.org/conference/usenixsecurity26/presentation/chen-yuxin)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/linking-loading-and-stripped-binaries) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/dynamic-analysis-of-your-own-program)
