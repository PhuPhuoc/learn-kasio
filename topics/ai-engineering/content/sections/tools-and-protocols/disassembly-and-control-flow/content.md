---
schema: 1
id: disassembly-and-control-flow
legacyId: phase-13-tools-and-protocols/33-disassembly-and-control-flow
title: "Dịch ngược và luồng điều khiển: Từ byte đến đồ thị kiểm chứng được"
order: 33
numLabel: "33"
durationMin: 150
type: Build
language: Python, C, hợp ngữ x86-64
prereq: Phase 13 · 32 (ELF từ đầu)
summary: Danh sách dịch ngược (disassembly listing) là một tuyên bố về việc byte
  nào là lệnh, và bài này xây dựng bộ giải mã cùng đồ thị để kiểm chứng tuyên bố
  đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md
---

## Mục tiêu học tập

- Giải mã tập con lệnh x86-64 trong các fixture ledger từ các quy tắc ở Intel SDM Tập 2, Chương 2.
- Chứng minh bộ giải mã khớp với `llvm-objdump -d` trên mọi lệnh của mọi bản build fixture.
- Chạy quét tuyến tính và duyệt đệ quy trên cùng một dãy byte, rồi giải thích mỗi phương pháp sai ở đâu.
- Cắt lệnh thành khối cơ bản và xây dựng đồ thị luồng điều khiển với các cạnh có kiểu.
- Tính dominator tức thời bằng thuật toán lặp của Cooper, Harvey và Kennedy, rồi tìm vòng lặp từ các cạnh ngược (back edge).
- Khôi phục đích của một lệnh nhảy gián tiếp từ các mục relocation trỏ tới bảng của nó.

## Vấn đề

Bạn biên dịch `ledger.c` ở `-O0` và hỏi một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* xem `grade` làm gì. Tác nhân gọi một trình dịch ngược, đọc danh sách, và trả lời rằng hàm kết thúc bằng `jmpq *%rax` với đích không xác định. Sau đó nó viết mã giả với một câu `return 0` duy nhất.

Bạn mở cùng tệp object đó trong `llvm-objdump -d` và thấy bốn khối sau lệnh nhảy lần lượt lưu 4, 3, 2 và 1. Danh sách vốn đã có chúng từ đầu. Không có gì trong danh sách nói cách thực thi đi tới chúng, nên công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* coi chúng là mã chết.

Một danh sách chỉ trả lời đúng một câu hỏi: byte nào tạo thành lệnh nào. Nó không nói lệnh nào chạy, theo thứ tự nào, hay từ đâu. Để trả lời những câu đó bạn cần thêm ba cấu trúc: các byte mà luồng điều khiển có thể chạm tới, các khối cơ bản, và các cạnh giữa chúng.

rea 6.5.0 không có trình dịch ngược riêng. Với phân tích sâu, README của nó yêu cầu bạn mang theo Ghidra, Hopper hoặc IDA. Với khảo sát ngoại tuyến, rea cũng có thể gọi GNU objdump hoặc Rizin mà bạn tự cài. Đồ thị gọi của nó dừng lại ở các đích chưa được phân giải: "Callers/callees contain only resolved functions.... Targetless computed flow remains unknown.". Bài này xây dựng phần tạo ra những dữ kiện đó, để bạn có thể phán xét chúng khi một công cụ báo cáo.

![Sơ đồ minh họa](assets/re-33-sweep-vs-descent.png)

## Định dạng lệnh có một quy tắc cho mỗi trường

Intel SDM Tập 2, Hình 2-1 đưa ra thứ tự byte của mọi lệnh. Đầu tiên là các tiền tố (prefix) tùy chọn, rồi một đến ba byte opcode, rồi một byte ModRM tùy chọn và một byte SIB tùy chọn. Tiếp theo là độ lệch (displacement) 0, 1, 2 hoặc 4 byte, rồi giá trị tức thời (immediate) 0, 1, 2 hoặc 4 byte. Toàn bộ lệnh dài tối đa 15 byte (SDM 2.3.11). AMD APM Tập 3, Chương 1, Mục 1.1 đến 1.7 mô tả cùng định dạng đó trong ít trang hơn và là một cách đối chiếu tốt.

Mỗi trường quyết định ý nghĩa của trường tiếp theo. Do đó bộ giải mã là một chuỗi các quyết định nhỏ, và mỗi quyết định có một câu trong sách hướng dẫn đứng sau.

### Tiền tố (prefix) chia thành bốn nhóm

SDM 2.1.1 liệt kê các tiền tố legacy. Nhóm 1 gồm `F0` lock và các tiền tố lặp `F2` và `F3`. Nhóm 2 gồm sáu ghi đè segment (`2E` là `%cs`) và các gợi ý nhánh. Nhóm 3 là `66`, ghi đè kích thước toán hạng. Nhóm 4 là `67`, ghi đè kích thước địa chỉ.

Sách hướng dẫn nói có thể dùng một tiền tố từ mỗi nhóm. Trình biên dịch phát ra nhiều hơn. Phần đệm căn thẳng hàng trong `ledger-x86_64-O0.o` tại offset `0xf2` đọc là `66 66 66 66 66 2e 0f 1f 84 00 00 00 00 00`, năm bản `66` liên tiếp. `llvm-objdump` in nó là `nopw %cs:(%rax,%rax)` và bộ giải mã bạn xây cũng vậy. Bộ giải mã thu thập mọi byte tiền tố nó gặp và hỏi sau rằng những tiền tố nào có ảnh hưởng.

`66` có việc thứ hai. Với lệnh SSE nó là tiền tố bắt buộc chọn opcode, nên `66 0f ef c0` là `pxor %xmm0, %xmm0` chứ không phải một lệnh 16-bit nào cả. `F3 0f 6f` là `movdqu`. Bộ giải mã trước tiên tra cặp tiền tố bắt buộc và byte opcode thứ hai. Chỉ khi cặp đó không có mục nào thì `66` mới mang nghĩa toán hạng 16-bit.

### REX thêm bốn bit và phải nằm ngay cạnh opcode

SDM 2.2.1 định nghĩa REX là một byte từ `40` đến `4F` với dạng `0100WRXB`. `W` chọn toán hạng 64-bit. `R` mở rộng trường reg của ModRM. `X` mở rộng trường index của SIB. `B` mở rộng trường r/m của ModRM, trường base của SIB, hoặc thanh ghi trong byte opcode (Bảng 2-4). REX phải nằm ngay trước opcode hoặc các byte escape, và một REX theo sau bởi tiền tố legacy sẽ bị bỏ qua.

Trong `48 89 e5` byte `48` là REX với `W` được bật. Opcode `89` là `MOV r/m, r`, và ModRM `e5` chọn `%rsp` vào `%rbp`. Bỏ REX đi thì cùng các byte đó là `movl %esp, %ebp`.

REX cũng đổi tên các thanh ghi byte. Khi có bất kỳ REX nào, các mã 4 đến 7 chọn `%spl`, `%bpl`, `%sil` và `%dil` thay vì `%ah`, `%ch`, `%dh` và `%bh`. Vì lý do đó bộ giải mã giữ hai bảng.

### Opcode nằm trong hai bảng mã

Opcode một byte là trường hợp phổ biến. `0F` thoát sang bảng hai byte, còn `0F 38` hoặc `0F 3A` thoát sang các bảng ba byte mà các fixture không dùng (SDM 2.1.2). Một số opcode dùng trường reg của ModRM làm ba bit opcode nữa, viết `/digit` trong sách hướng dẫn. `83 /7` là `cmp` với giá trị tức thời 8-bit, `83 /5` là `sub`, và `FF /4` là `jmp` gián tiếp.

Bộ giải mã trong `code/main.py` bao phủ các opcode trong bốn object fixture cùng vài opcode lân cận. Danh sách gồm tám dạng số học, `mov`, `lea`, `movslq`, `movzbl`, `imul`, các phép dịch bit, `test` và `idiv`. Tiếp theo là `push`, `pop`, `call`, `ret`, mười sáu lệnh nhảy có điều kiện, `nop` nhiều byte, và năm opcode SSE2. Bất kỳ opcode nào khác đều gây `DecodeError` kèm địa chỉ và lý do. Một bộ giải mã đoán mò còn tệ hơn một bộ dừng lại.

### ModRM và SIB chọn toán hạng

SDM 2.1.3 chia ModRM thành `mod` (bit 7:6), `reg` (5:3) và `r/m` (2:0). `mod = 11` nghĩa là r/m là một thanh ghi. `mod = 00`, `01` và `10` nghĩa là bộ nhớ không có độ lệch, độ lệch 8-bit, hoặc độ lệch 32-bit. `r/m = 100` nghĩa là có một byte SIB theo sau. SIB chia thành `scale` (7:6), `index` (5:3) và `base` (2:0), và index `100` nghĩa là không có thanh ghi index.

Hai hàng đặc biệt trong Bảng 2-2 quan trọng ở chế độ 64-bit. `mod = 00` với `r/m = 101` không phải `(%rbp)`. Nó là độ lệch 32-bit tương đối so với lệnh kế tiếp (SDM 2.2.1.6). `mod = 00` với base của SIB là `101` là độ lệch 32-bit không có thanh ghi base.

Lấy `8d 44 08 fa` từ `grade` ở `-O0`. Opcode `8D` là `lea`. ModRM `44` là `01 000 100`: độ lệch 8-bit, reg `%eax`, và có SIB theo sau. SIB `08` là `00 001 000`: scale 1, index `%rcx`, base `%rax`. Byte độ lệch `fa` là -6. Văn bản AT&T là `leal -0x6(%rax,%rcx), %eax`, tính ra `score / 10 - 6`, chỉ số của switch.

### Độ lệch (displacement) là nơi trình liên kết ghi vào

`48 8d 0d 00 00 00 00` là `leaq (%rip), %rcx`. Bốn byte không là trường độ lệch của toán hạng tương đối RIP. Trong một tệp object có thể di dời chúng là chỗ giữ chỗ. Mục trong `.rela.text` tại offset `0x69` ghi `R_X86_64_PC32.rodata-0x4`. psABI (Bảng 4.9) định nghĩa `R_X86_64_PC32` là `S + A - P`: địa chỉ ký hiệu cộng addend trừ địa chỉ của trường.

Bộ xử lý cộng trường đó với địa chỉ của lệnh kế tiếp, nên đích cuối cùng là `S + A + (end - P)`. Với lệnh `lea` này trường nằm ở bốn byte cuối, nên `end - P` là 4 và đích là `.rodata + (-4) + 4 =.rodata + 0x0`. Addend -4 bù trước cho bốn byte đó. Mọi toán hạng tương đối RIP trong các fixture đều mang -4 này bên trong addend, nên `.rodata+0x10` trên lệnh `lea` ở `-O1` nghĩa là `.rodata+0x14`.

Bộ giải mã ghi lại offset của trường độ lệch bên trong mỗi lệnh. `resolve_reference()` tra offset đó trong bảng relocation và báo nơi toán hạng sẽ trỏ tới sau khi liên kết. Chính hàm đó biến `leaq (%rip), %rcx` thành "bảng tại `.rodata+0x0`".

### Giá trị tức thời tối đa 32 bit, với một ngoại lệ

SDM 2.2.1.5 nói giá trị tức thời ở chế độ 64-bit có tối đa 32 bit và được mở rộng dấu. Ngoại lệ là `MOV r64, imm64` (`B8+r` với `REX.W`), mà cú pháp AT&T gọi là `movabsq`. Bộ giải mã đọc giá trị tức thời 8-bit có dấu với phép số học (`83 c1 fa` là `addl $-0x6, %ecx`) và không dấu với số đếm dịch bit và bộ chọn shuffle (`pshufd $0xee`). Sự phân chia đó khớp với thứ `llvm-objdump` in ra.

Các nhánh gần, `push` và `pop` mặc định dùng toán hạng 64-bit và bỏ qua `66` (SDM 2.2.1.7). Đó là lý do bộ giải mã gọi chúng là `pushq`, `popq`, `callq` và `retq` mà không đọc tiền tố kích thước toán hạng.

## Giải mã một lệnh bằng tay

Trước khi tin vào mã, hãy giải mã `48 69 c0 67 66 66 66` từ `grade` trên giấy.

1. `48` nằm trong `40` đến `4F`, nên là REX với `W = 1`. Kích thước toán hạng là 64 bit.
2. `69` là `IMUL r, r/m, imm32`.
3. `c0` là ModRM `11 000 000`: dạng thanh ghi, reg `%rax`, r/m `%rax`.
4. Bốn byte kế tiếp là giá trị tức thời, little-endian: `0x66666667`.
5. Thứ tự AT&T là giá trị tức thời, nguồn, đích: `imulq $0x66666667, %rax, %rax`.

Đó là bảy byte, và `llvm-objdump` in ra cùng văn bản. Hằng số đó là nghịch đảo cho phép clang chia cho 10 bằng một phép nhân, cùng với `sarq $0x22` theo sau, dịch đi 34 bit. Bạn sẽ gặp lại cặp đó ở bài 34, nơi bộ nâng lệnh (lifter) biến nó trở lại `score / 10`.

Bộ giải mã thực hiện năm bước này trong `Decoder.decode()`, `_State.modrm()` và `_State.finish()`. Hãy đọc chúng theo thứ tự đó và đối chiếu từng nhánh với mục SDM được nêu trong docstring của nó.

## Quét tuyến tính (linear sweep)

Schwarz, Debray và Andrews mô tả quét tuyến tính ở Mục 3.1 của "Disassembly of Executable Code Revisited" (WCRE 2002). Bắt đầu ở byte đầu của section mã, giải mã một lệnh, đi tiếp ở byte sau nó, và dừng ở cuối. `objdump` làm việc theo cách này, `llvm-objdump` cũng vậy.

```python
def linear_sweep(code: bytes, start: int = 0, end: int | None = None) -> SweepResult:
    position = start
    while position < end:
        try:
            instruction = decode(code[:end], position)
        except DecodeError:
            undecodable.append((position, code[position]))
            position += 1
            continue
        instructions.append(instruction)
        position = instruction.end
```

Phương pháp này có một chế độ lỗi, và Hình 1 của bài báo cho thấy nó. Các byte vốn là dữ liệu bị giải mã thành lệnh, rồi bộ giải mã bỏ lỡ ranh giới lệnh thật trong một lúc. Trên x86 bộ giải mã thường đồng bộ lại trong vài byte, và đó là điều khiến lỗi khó thấy. Việc phát hiện chỉ xảy ra khi gặp opcode không hợp lệ, và kết luận của bài báo là các thuật toán này "fail silently".

Quét tuyến tính cũng là nhà tiên tri (oracle) cho bài này. Bộ giải mã phải khớp với `llvm-objdump -d` trên mọi lệnh của mọi fixture, và `llvm-objdump` bản thân nó cũng là một quét tuyến tính. Văn bản được lưu lại nằm trong `code/fixtures/*.objdump.txt`. Bài kiểm tra phân tích mỗi dòng thành địa chỉ, byte và văn bản, bỏ các chú thích sau `#`, rồi so sánh. Bốn object chứa 86, 56, 84 và 11 lệnh, tổng cộng 237 lệnh, và bộ giải mã khớp với tất cả.

## Duyệt đệ quy (recursive descent)

Mục 3.2 của cùng bài báo gọi phương pháp thứ hai là duyệt đệ quy (recursive traversal). Bắt đầu ở một điểm vào đã biết và giải mã cho tới một lệnh chuyển điều khiển. Với nhảy trực tiếp, đi tiếp ở đích. Với nhánh có điều kiện, đi tiếp ở cả đích và lệnh kế tiếp, và với lời gọi, đi tiếp sau nó, vì hàm được gọi sẽ trả về. Với lệnh trả về, dừng lại. Giữ một tập địa chỉ đã thăm để lượt duyệt kết thúc.

```python
if instruction.flow == "branch":
    worklist.append(instruction.target)
    address = instruction.end
elif instruction.flow == "indirect-jump":
    table = resolver(instruction, instructions) if resolver else None
    if table is None:
        unresolved.append(instruction)
        break
```

Chế độ lỗi thì ngược lại. Một lệnh nhảy gián tiếp không có đích trong các byte của nó. Lượt duyệt dừng ở đó, và mọi khối chỉ chạm tới được qua lệnh nhảy đó vẫn chưa biết. Hình 2 của bài báo cho thấy một nguy hiểm thứ hai: một tập đích suy ra từ relocation lại trỏ vào giữa một lệnh. Lượt duyệt trong `main.py` ghi trường hợp đó là xung đột và dừng nhánh đó, để sự chồng lấn hiện ra thay vì bị giải mã hai lần trong im lặng.

Andriesse và cộng sự đã đo chín trình dịch ngược trên 981 tệp nhị phân do trình biên dịch tạo ra (USENIX Security 2016). Dữ liệu nội tuyến và mã chồng lấn hiếm hơn trong output trình biên dịch thực tế so với giả định trong tài liệu, và thao tác khó là khôi phục ranh giới hàm. Hãy nhớ cả hai phát hiện đó. Cái bẫy ở mục tiếp theo hiếm gặp trong output trình biên dịch. Lệnh nhảy gián tiếp trong `grade` thì phổ biến.

## Một fixture mà quét tuyến tính sai còn duyệt đệ quy đúng

`code/fixtures/sweep-trap.s` là 24 byte hợp ngữ viết tay với một bảng bốn byte nằm bên trong thân hàm. Hàm đánh chỉ mục bảng bằng `movzbl (%rcx,%rax), %eax` và nhảy qua nó.

```asm
lookup:
        movslq  %edi, %rax
        leaq    .Ltable(%rip), %rcx
        movzbl  (%rcx,%rax), %eax
        jmp     .Ldone
.Ltable:
        .byte   0x31, 0xc0, 0x90, 0x48
.Ldone:
        addl    $1, %eax
        retq
```

Biên dịch nó bằng `clang -target x86_64-unknown-linux-gnu -c sweep-trap.s`. Bốn byte của bảng được chọn sao cho chúng giải mã ra những lệnh trông hợp lý. `31 c0` là `xorl %eax, %eax`. `90` là `nop`. `48` là tiền tố REX, nên quét tuyến tính ghép nó với ba byte của `addl $1, %eax` thật và in ra `addq $0x1, %rax`. Output `llvm-objdump` đã lưu cho thấy đúng như vậy:

```text
       e: eb 04                        	jmp	0x14 <lookup+0x14>
      10: 31 c0                        	xorl	%eax, %eax
      12: 90                           	nop
      13: 48 83 c0 01                  	addq	$0x1, %rax
      17: c3                           	retq
```

Không có gì trong danh sách này trông thấy hỏng. Mọi byte đều giải mã được, mọi gợi nhớ (mnemonic) đều có thật, và `retq` có mặt. Danh sách vẫn sai theo ba cách. Lệnh nhảy ở `0xe` nhắm tới `0x14`, và không lệnh nào trong danh sách bắt đầu ở `0x14`. Lệnh thực sự chạy ở `0x14` là `addl` 32-bit, còn danh sách cho thấy `addq` 64-bit sớm hơn một byte. Bốn byte của bảng xuất hiện như mã.

Duyệt đệ quy từ ký hiệu `lookup` giải mã sáu lệnh, đi theo lệnh nhảy tới `0x14`, và báo `addl $0x1, %eax`. Nó không nhận byte nào trong bốn byte bảng và không nhận byte nào trong tám byte đệm trước `plus_one`. `trap_report()` trong `main.py` in ra so sánh:

```json
"linearSweep": {
  "instructions": 9,
  "atJumpTarget": {"starts": "0x13", "text": "addq\t$0x1, %rax", "startsAtTarget": false},
  "claimedDataBytes": 4,
  "claimedPaddingBytes": 8
},
"recursiveDescent": {
  "instructions": 6,
  "atJumpTarget": "addl\t$0x1, %eax",
  "claimedDataBytes": 0,
  "claimedPaddingBytes": 0
}
```

Bài kiểm tra `test_sweep_and_objdump_share_the_same_mistake` khẳng định rằng `llvm-objdump` đã in `addq $0x1, %rax` ở `0x13`. Nhà tiên tri là một quét tuyến tính và thừa hưởng điểm mù của nó. Khớp với nhà tiên tri kiểm tra bộ giải mã, còn duyệt đệ quy kiểm tra lệnh nào thực sự chạy.

## Khối cơ bản (basic block)

Allen định nghĩa khối cơ bản trong "Control Flow Analysis" (1970). Đó là một dãy lệnh chỉ được vào ở lệnh đầu tiên và chỉ rời ra ở lệnh cuối cùng. Yakdan và cộng sự phát biểu lại nó cho việc dịch ngược ở Mục II.A.2 của "No More Gotos" (NDSS 2015), với nút đầu (header node) là điểm vào của hàm.

Việc xây dựng là một lượt quét hai lần trên các lệnh đã giải mã, sắp theo địa chỉ. Lượt đầu thu thập các leader. Một leader là điểm vào, đích nhánh hoặc nhảy, đích bảng, hoặc lệnh sau bất kỳ lệnh chuyển điều khiển nào. Lượt thứ hai bắt đầu một khối mới tại mọi leader và tại mọi khoảng hở trong dãy địa chỉ.

```python
for instruction in self.instructions:
    if instruction.address in leaders or current is None or current.end != instruction.address:
        current = Block(instruction.address, [])
        self.blocks[instruction.address] = current
    current.instructions.append(instruction)
```

Các cạnh suy ra từ lệnh cuối của mỗi khối. Lệnh trả về không có nút kế tiếp. Lệnh nhảy có một, gắn nhãn `jump`. Nhánh có điều kiện có hai, gắn nhãn `taken` và `fallthrough`. Một lệnh thường ở cuối khối rơi xuống khối kế tiếp (fallthrough), điều xảy ra khi lệnh kế tiếp là đích nhánh. Lệnh nhảy gián tiếp có các đích trong bảng của nó, gắn nhãn `table`, hoặc không có đích nào, và khối bị ghi vào `unresolved`.

Hai dữ kiện nữa cũng lộ ra từ cùng lượt quét. Một khối mà điểm vào không chạm tới được là không thể chạm tới (unreachable), và quét trên `grade` ở `-O0` tạo ra năm khối như vậy. Một khối có địa chỉ bắt đầu rơi vào giữa một lệnh của danh sách phương pháp khác là trường hợp chồng lấn từ cái bẫy.

## Đồ thị luồng điều khiển của total

`total` ở `-O1` dài 31 byte và gồm 13 lệnh:

```text
      40: 85 f6                        	testl	%esi, %esi
      42: 7e 18                        	jle	0x5c <total+0x1c>
      44: 89 f1                        	movl	%esi, %ecx
      46: 31 d2                        	xorl	%edx, %edx
      48: 31 c0                        	xorl	%eax, %eax
      4a: 66 0f 1f 44 00 00            	nopw	(%rax,%rax)
      50: 03 04 97                     	addl	(%rdi,%rdx,4), %eax
      53: 48 ff c2                     	incq	%rdx
      56: 48 39 d1                     	cmpq	%rdx, %rcx
      59: 75 f5                        	jne	0x50 <total+0x10>
      5b: c3                           	retq
      5c: 31 c0                        	xorl	%eax, %eax
      5e: c3                           	retq
```

Các leader là `0x40` (điểm vào), `0x44` (sau `jle`), `0x50` (đích của `jne`), `0x5b` (sau `jne`), và `0x5c` (đích của `jle`). Năm khối, năm cạnh:

| Từ | Đến | Kiểu | Lý do |
|---|---|---|---|
| `0x40` | `0x44` | fallthrough | `jle` không được nhảy, số đếm dương |
| `0x40` | `0x5c` | taken | số đếm bằng 0 hoặc âm, trả về 0 |
| `0x44` | `0x50` | fallthrough | `nopw` là đệm căn thẳng hàng bên trong khối, thực thi đi xuyên qua nó |
| `0x50` | `0x50` | taken | `jne 0x50`, vòng lặp |
| `0x50` | `0x5b` | fallthrough | thoát vòng lặp, trả về tổng |

Lệnh `nopw` sáu byte ở `0x4a` là đệm để đỉnh vòng lặp ở `0x50` nằm trên biên 16 byte. Nó chạm tới được, nên thuộc khối `0x44`. Lệnh `nop` một byte ở `0x5f` sau `retq` cuối cùng cũng là đệm, và không có gì chạm tới nó. Lượt quét trên hàm tạo thêm khối thứ sáu cho nó, và `unreachable()` liệt kê nó.

Ở `-O2` cùng hàm dài 140 byte với hai vòng lặp. Thân SSE2 ở `0x80` cộng tám giá trị mỗi lượt bằng `paddd`, và phần dư vô hướng chạy ở `0xc0`. CFG có hai cạnh ngược, `0x80 -> 0x80` và `0xc0 -> 0xc0`, và bộ kiểm thử kiểm tra cả hai.

## Dominator với thuật toán lặp

Một khối `d` chi phối (dominate) khối `b` khi mọi đường từ điểm vào tới `b` đều đi qua `d`. Dominator tức thời của `b` là dominator của `b` gần `b` nhất. Khái niệm này có từ Prosser (1959) qua Allen (1970), và đó là cấu trúc mà bài 34 cần để đặt `if` và `while` cho đúng chỗ.

Cooper, Harvey và Kennedy viết "A Simple, Fast Dominance Algorithm" (2001). Họ lập luận rằng dạng thức data-flow, chạy theo thứ tự hậu duyệt đảo (reverse postorder) với biểu diễn gọn, thắng Lengauer-Tarjan (1979) trên các đồ thị dưới khoảng một nghìn nút. Bài báo của họ nói mục đích là "not to present a new algorithm". Nó cho thấy các thuật toán đơn giản có thể thắng trong thực tế và là công cụ giảng dạy tốt. Một CFG của hàm gần như không bao giờ có một nghìn nút.

```python
def intersect(first: int, second: int) -> int:
    while first != second:
        while number[first] > number[second]:
            first = idom[first]
        while number[second] > number[first]:
            second = idom[second]
    return first

changed = True
while changed:
    changed = False
    for start in order[1:]:
        processed = [p for p in self.predecessors(start) if p in idom]
        candidate = processed[0]
        for other in processed[1:]:
            candidate = intersect(other, candidate)
        if idom.get(start) != candidate:
            idom[start] = candidate
            changed = True
```

`number` giữ vị trí hậu duyệt đảo của mỗi khối, với điểm vào ở 0. `intersect` leo hai ngón tay lên cây dominator hiện tại cho tới khi chúng gặp nhau. Bài báo viết phép so sánh bằng số hậu duyệt và `<`. Đoạn mã này dùng số hậu duyệt đảo, nên phép so sánh là `>`. Mọi thứ còn lại theo mã giả của bài báo.

Với `total` ở `-O1`, kết quả là `idom(0x44) = 0x40`, `idom(0x50) = 0x44`, `idom(0x5b) = 0x50`, và `idom(0x5c) = 0x40`. Cạnh `0x50 -> 0x50` là cạnh ngược vì đích của nó chi phối nguồn của nó, và một cạnh ngược đánh dấu một vòng lặp (Allen 1970). `back_edges()` trả về nó. Bài kiểm tra `test_dominators_on_a_hand_built_diamond_with_a_loop` chạy cùng đoạn mã trên một dãy 16 byte có điểm hội tụ, để `intersect` thấy hai khối tiền thân.

## Bảng nhảy của grade ở mức -O0

Ở `-O0` clang biên dịch `switch` trong `grade` thành cách diễn đạt bảng nhảy độc lập vị trí:

```text
      5d: 83 e8 04                     	subl	$0x4, %eax
      60: 77 38                        	ja	0x9a <grade+0x6a>
      62: 48 8b 45 f0                  	movq	-0x10(%rbp), %rax
      66: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		0000000000000069:  R_X86_64_PC32	.rodata-0x4
      6d: 48 63 04 81                  	movslq	(%rcx,%rax,4), %rax
      71: 48 01 c8                     	addq	%rcx, %rax
      74: ff e0                        	jmpq	*%rax
```

Hãy đọc nó thành bốn dữ kiện. `subl $0x4` theo sau bởi `ja` là một phép kiểm tra biên: các chỉ số lớn hơn 4 đi tới trường hợp mặc định ở `0x9a`, nên bảng có năm mục. `leaq` với relocation của nó đặt địa chỉ bảng vào `%rcx`, và mục trước cho thấy địa chỉ đó là `.rodata+0x0`. `movslq` nạp một mục có dấu 32-bit được nhân tỉ lệ 4. `addq` cộng thêm base của bảng, nên mỗi mục là khoảng cách từ bảng tới khối case của nó.

Trong tệp object mọi byte của bảng đều bằng không. Các đích chỉ tồn tại dưới dạng relocation trong `.rela.rodata`:

```text
RELOCATION RECORDS FOR [.rodata]:
OFFSET           TYPE                     VALUE
0000000000000000 R_X86_64_PC32            .text+0x91
0000000000000004 R_X86_64_PC32            .text+0x8c
0000000000000008 R_X86_64_PC32            .text+0x87
000000000000000c R_X86_64_PC32            .text+0x82
0000000000000010 R_X86_64_PC32            .text+0x86
```

Áp dụng `S + A - P` cho mục `k` tại offset `4k`. Giá trị được lưu là `.text + A - (.rodata + 4k)`, và đoạn mã cộng `.rodata + 0` vào nó, nên đích là `.text + A - 4k`. Mục 0 là `0x91 - 0 = 0x91`, mục 1 là `0x8c - 4 = 0x88`, và mục 2 là `0x87 - 8 = 0x7f`. Mục 3 và 4 là `0x82 - 12 = 0x76` và `0x86 - 16 = 0x76`. Các case 6, 7, 8, 9 và 10 của `score / 10` đi tới những khối lưu 1, 2, 3, 4 và 4. Điều đó khớp với mã nguồn C từng dòng, kể cả case dùng chung cho 9 và 10.

`recover_table()` thực hiện phép số học này. `jump_table_resolver()` khớp cách diễn đạt đó theo chiều ngược từ `jmpq`. Nó tìm `addq` đã tạo ra thanh ghi, `movslq` đã nạp nó, `leaq` đã tạo base, và lệnh `ja` chặn biên. Lượt duyệt sau đó đẩy bốn đích khác biệt vào hàng đợi và đi tiếp. Một tệp thực thi đã liên kết có các giá trị cuối trong bảng và không có relocation. Cùng hàm đó sau đó đọc các mục có dấu 32-bit và cộng địa chỉ bảng, còn `evidence` ghi lại đường nào đã tạo ra các đích.

Các con số cho `grade` ở `-O0`, từ `python3 code/main.py cfg code/fixtures/ledger-x86_64-O0.o grade`:

| Phương pháp | Số lệnh | Khối | Cạnh | Byte | Điều gì sai |
|---|---|---|---|---|---|
| quét tuyến tính | 34 | 9 | 7 | 118 byte mã + 10 byte đệm | 5 khối không chạm tới được, không có cạnh nào vào bốn khối case, đệm bị giải mã thành `nopw` |
| duyệt đệ quy | 25 | 3 | 2 | 82 byte mã | 36 byte mã không bao giờ được chạm tới, `jmpq *%rax` ở `0x74` chưa phân giải |
| duyệt đệ quy có bảng | 33 | 8 | 11 | 118 byte mã | không có |

Với bảng, cây dominator là đầy đủ. `idom` của mỗi khối case là `0x62`, khối chứa lệnh nhảy. `idom` của `0xa1` là điểm vào `0x30`, vì đường mặc định từ `0x9a` tới `0xa1` mà không đi qua `0x62`.

## Trình tối ưu đã làm gì với grade ở mức -O1

Bạn sẽ thấy `grade` được mô tả là một switch biên dịch thành bảng nhảy. Các byte nói một điều cụ thể hơn. Ở `-O1` và `-O2` hoàn toàn không có lệnh nhảy gián tiếp nào trong `grade`:

```text
      2c: 83 f9 04                     	cmpl	$0x4, %ecx
      2f: 77 0c                        	ja	0x3d <grade+0x2d>
      31: 89 c8                        	movl	%ecx, %eax
      33: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		0000000000000036:  R_X86_64_PC32	.rodata+0x10
      3a: 8b 04 81                     	movl	(%rcx,%rax,4), %eax
      3d: c3                           	retq
```

Addend relocation `0x10` cộng với 4 thông thường đặt bảng tại `.rodata+0x14`. Lệnh nạp là `movl` thường, và các byte ở đó là `01 00 00 00 02 00 00 00 03 00 00 00 04 00 00 00 04 00 00 00`. Trình biên dịch thay năm khối case bằng một bảng năm giá trị trả về. Có một relocation, một bảng, và một phép kiểm tra biên. Luồng điều khiển là ba khối và ba cạnh với một nhánh có điều kiện. `find_value_tables()` báo nó là `value-table` với các mục `[1, 2, 3, 4, 4]` và `evidence: "bytes"`.

`grade_label` ở `-O2` đi xa hơn một bước. Mảng `labels` gồm năm con trỏ chuỗi trở thành một bảng năm offset 32-bit tại `.rodata+0x0`. Mỗi mục mang một relocation `R_X86_64_PC32` trỏ tới section chuỗi, và hàm cộng địa chỉ bảng vào mục nó nạp. `recover_table()` đọc năm relocation đó và trả về các offset `0, 2, 4, 6, 8` trong `.rodata.str1.1`, nơi chứa `F`, `D`, `C`, `B` và `A`. Cùng phép số học khôi phục bảng nhảy cũng khôi phục bảng dữ liệu tương đối, vì cả hai đều là `S + A - P` tại một offset đã biết.

Bài học từ hai bản build là hãy gọi tên đúng điều các byte cho thấy. Một bảng nhảy thay đổi đồ thị luồng điều khiển. Một bảng giá trị thay đổi một lệnh nạp. Gọi cả hai là "the switch" che mất khác biệt mà bài 34 phải dựng lại.

## rea và Ghidra cho bạn những gì ở đây

rea 6.5.0 với provider Ghidra 12.1.4 trả về văn bản Listing của một hàm từ `procedure_assembly` thành một chuỗi. `inspect_native_instruction` trả về byte, độ dài, văn bản bộ giải mã, token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* toán hạng, tham chiếu có kiểu và luồng của một lệnh, với giá trị trả về được phân loại từ p-code. `xrefs` trả về các địa chỉ nguồn duy nhất đã sắp xếp từ `ReferenceManager.getReferencesTo` của Ghidra. `analyze_function` mang theo CFG và `body` của hàm. `procedure_info` cho body dưới dạng các khoảng đóng, và cảnh báo rằng "Gaps and shared tails must not be treated as owned bytes".

Mỗi dữ kiện đó đều là lượt duyệt đệ quy của Ghidra cộng với các bộ phân tích của nó, được tuần tự hóa. Hồ sơ phân tích rea ghim các phiên bản hợp đồng cho `instruction_flow_evidence`, `function_references` và `jump_table_evidence`. Do đó một kết quả chỉ ra các quy tắc đã tạo ra nó. Điều nó không làm được là cho thấy cách nó tính ra. Khi Ghidra không tìm thấy bảng, luồng là "unknown", và các khối case bị thiếu khỏi callers, callees và CFG.

Giờ bạn đã có công việc. Hãy chạy `python3 code/main.py cfg` trên cùng object và so sánh điểm bắt đầu khối, số cạnh, và bảng được khôi phục với thứ provider trả về. Nơi chúng đồng ý, bạn có hai cách suy ra độc lập. Nơi chúng khác nhau, bạn có một địa chỉ cụ thể để xem xét, và đó là thứ mà bài 35 ghi lại như một ẩn số.

Một ghi chú về bộ giải mã như một chương trình. Capstone 6.0.0-Alpha10 (2026-07-21) sửa các lỗi đọc và ghi ngoài biên theo CVE-2026-55893 và CVE-2026-55894, và 5.0.9 (2026-05-28) đưa bản vá CVE về các bản trước. Một bộ giải mã đọc những byte mà nó không viết ra. Giới hạn 15 byte, phép kiểm tra cắt ngắn trong `_Cursor.byte()`, và việc từ chối đoán một opcode lạ bảo vệ `main.py` khỏi dữ liệu mà nó không được xây để xử lý.

## Xây dựng nó

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/main.py
```

Output là một báo cáo JSON. Với mỗi object fixture nó cho biết sự khớp với nhà tiên tri. Với mỗi hàm nó cho số lệnh, số khối và số cạnh theo ba phương pháp. Nó cũng liệt kê các khối không chạm tới được, lệnh nhảy gián tiếp chưa phân giải, cạnh ngược, dominator tức thời, và mọi bảng. Nó kết thúc bằng so sánh cái bẫy.

Hình dạng mong đợi:

```json
{
  "fixtures": {
    "ledger-x86_64-O0.o": {
      "oracle": "86/86 instructions agree with llvm-objdump",
      "functions": {
        "grade": {
          "range": "0x30-0xa6",
          "paddingBytes": 10,
          "linearSweep": {"instructions": 34, "blocks": 9, "edges": 7, "unreachableBlocks": ["0x76", "0x7f", "0x88", "0x91", "0xa6"], "...": "..."},
          "recursiveDescent": {"instructions": 25, "blocks": 3, "edges": 2, "unresolvedIndirectJumps": ["0x74"], "...": "..."},
          "recursiveDescentWithTables": {"instructions": 33, "blocks": 8, "edges": 11, "...": "..."},
          "tables": [{"kind": "jump-table", "table": ".rodata+0x0", "count": 5, "entries": ["0x91", "0x88", "0x7f", "0x76", "0x76"], "evidence": "relocation", "...": "..."}]
        }
      }
    }
  },
  "sweepTrap": {"...": "..."}
}
```

Hãy đọc `code/main.py` theo thứ tự này:

1. `ElfObject` đọc các header section, ký hiệu và các mục `.rela.*`, còn `symbolize()` đặt tên cho một địa chỉ theo cách `llvm-objdump` làm.
2. `Decoder.decode()` đọc tiền tố và REX, rồi phân phát theo bảng opcode một byte hoặc hai byte.
3. `_State.modrm()` đọc ModRM, SIB và độ lệch, và ghi offset của trường độ lệch.
4. `resolve_reference()` áp dụng `S + A - P` cho relocation trên một trường độ lệch hoặc giá trị tức thời.
5. `linear_sweep()` và `recursive_descent()` là hai phương pháp, mỗi phương pháp ghi lại lỗi của mình.
6. `recover_table()` và `jump_table_resolver()` đọc một bảng qua relocation hoặc qua các byte của nó.
7. `ControlFlowGraph` xây dựng leader, khối và cạnh có kiểu, còn `dominators()` là thuật toán lặp.
8. `analyze_function()` chạy mọi phương pháp trên một hàm và `compare_with_oracle()` kiểm tra bộ giải mã.

Có thêm hai lệnh nữa. `python3 code/main.py disasm FILE.o` in một danh sách kèm đích relocation sau mỗi lệnh có nó. `python3 code/main.py cfg FILE.o FUNCTION` in phân tích của một hàm.

## Sử dụng nó

Dùng ba phương pháp theo thứ tự này trên một object mới.

1. Chạy so sánh với nhà tiên tri trước. Một bộ giải mã không khớp với `llvm-objdump` trên một lệnh thường có lỗi, và mọi cấu trúc sau đó đều thừa hưởng lỗi đó.
2. Chạy duyệt đệ quy từ mọi ký hiệu hàm và đọc `unresolved`. Mỗi mục là một lệnh nhảy hoặc lời gọi gián tiếp mà bạn chưa có đích.
3. Với mỗi lệnh nhảy chưa phân giải, tìm cách diễn đạt bảng và relocation trỏ tới nó. Nếu cách diễn đạt không khớp, đọc các byte trước lệnh nhảy và ghi lại điều bạn thấy. Ghi chú đó là ẩn số đầu tiên trong bài 35.
4. So sánh quét tuyến tính và duyệt đệ quy theo từng byte. Các byte mà chỉ quét tuyến tính nhận là phần đệm hoặc dữ liệu. Các byte mà cả hai đều không nhận là không thể chạm tới hoặc thuộc một hàm bạn chưa tìm ra.
5. Xây dựng CFG từ duyệt đệ quy có bảng đã khôi phục và đọc các cạnh ngược. Mỗi cạnh là một vòng lặp mà bài 34 sẽ biến thành `while` hoặc `for`.

Hãy giữ các tệp văn bản nhà tiên tri cùng với các object. Khi bạn chuyển sang phiên bản trình biên dịch mới, hãy chụp lại chúng, vì một danh sách thay đổi là một fixture thay đổi.

## Phòng thí nghiệm tương tác

### Lab A: giải mã trên giấy rồi kiểm tra

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow/code
python3 -q
```

Chạy:

```python
from main import *
decode(bytes.fromhex("48 8d 0d 00 00 00 00"), 0).text
decode(bytes.fromhex("8d 44 08 fa"), 0).text
decode(bytes.fromhex("66 66 66 66 66 2e 0f 1f 84 00 00 00 00 00"), 0).length
```

Hãy viết ra điều bạn mong đợi trước mỗi lời gọi. Sau đó bỏ `48` khỏi lời gọi đầu tiên và xem kích thước toán hạng đổi. Rồi thử `decode(bytes.fromhex("0f 0a"), 0)` và đọc `DecodeError`.

### Lab B: relocation trên một lệnh lea

```python
elf = load_fixture("ledger-x86_64-O0.o")
code = elf.section(".text").data
lea = decode(code, 0x66)
lea.displacement_offset
resolve_reference(elf, lea)
```

Tham chiếu nói `.rodata+0x0`. Đổi địa chỉ thành `0x116` trong `grade_label` và đọc tham chiếu vào `.data`. Rồi giải mã `callq` ở `0x10e` và phân giải nó. Trường giá trị tức thời mang `R_X86_64_PLT32 grade-0x4`, và đích được phân giải là `0x30`, tức `grade`.

### Lab C: xem hai phương pháp bất đồng

```python
trap = load_fixture("sweep-trap.o")
text = trap.section(".text").data
[i.text for i in linear_sweep(text, 0, 0x20).instructions]
[i.text for i in recursive_descent(text, [0], 0x20).sorted_instructions()]
```

Đếm số lệnh trong mỗi danh sách và tìm lệnh bắt đầu ở `0x13`. Rồi đổi byte cuối của bảng trong `sweep-trap.s` từ `0x48` thành `0xe8`, build lại, và chạy cả hai lần nữa. Quét tuyến tính giờ nuốt `addl` và `retq` vào một `callq` có đích ngoài section. Hàm trông như không có lệnh trả về nào.

### Lab D: dominator bằng tay

```python
analysis = analyze_function(load_fixture("ledger-x86_64-O1.o"), "total")
analysis.cfg.edges
analysis.cfg.reverse_postorder()
analysis.cfg.dominators()
analysis.cfg.back_edges()
```

Vẽ năm khối trên giấy và tính dominator trước khi xem kết quả. Rồi chạy cùng bốn dòng đó trên `grade` ở `-O0` và giải thích vì sao `idom(0xa1)` là `0x30` chứ không phải `0x62`.

## Bài thực hành

Thêm một vị trí lời gọi gián tiếp vào các fixture và mở rộng phân tích.

Yêu cầu:

- Viết một hàm C gọi qua một con trỏ hàm được chọn từ một mảng nhỏ. Build nó ở `-O0` và `-O1` và commit các object cùng văn bản `llvm-objdump` của chúng.
- Làm bộ giải mã khớp với nhà tiên tri trên cả hai object. Chỉ thêm opcode khi một lệnh trong fixture cần chúng.
- Mở rộng `recursive_descent()` để một lời gọi gián tiếp ghi vị trí gọi vào `calls` với `None` là đích và đi tiếp sau nó.
- Viết một bộ phân giải đọc mảng con trỏ hàm qua các relocation của nó và báo các callee có thể.
- Thêm tập callee vào báo cáo hàm với tên `indirectCalls` cùng kiểu bằng chứng cho mỗi đích.
- Viết một bài kiểm tra thất bại khi bộ phân giải trả về một đích không phải là ký hiệu hàm.

Thành công nghĩa là `python3 code/main.py cfg` nêu tên mọi callee có thể cùng relocation chứng minh nó, và so sánh với nhà tiên tri vẫn qua trên mọi object.

## Bài kiểm tra chấm điểm

Năm câu hỏi về các fixture của bài này. Tìm từng câu trả lời bằng đoạn mã bạn đã xây, rồi viết vào `code/lab_answers.json`. Viết số dưới dạng số hoặc chuỗi hex như `"0x40"`, và danh sách dưới dạng danh sách JSON.

1. `t1`: số lệnh mà duyệt đệ quy giải mã trong grade ở -O1.
2. `t2`: số khối cơ bản trong total ở -O1.
3. `t3`: địa chỉ của đỉnh vòng lặp trong total ở -O1, dưới dạng hex.
4. `t4`: trong sweep-trap.o, địa chỉ nơi lệnh quét tuyến tính bao phủ 0x14 bắt đầu, dưới dạng hex.
5. `t5`: các mục trong bảng nhảy của grade ở -O0.

Kiểm tra câu trả lời của bạn:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/lab.py
```

Trình kiểm tra tính từng giá trị mong đợi từ `code/main.py` trên các fixture đã commit. Nó in `PASS`, `FAIL` hoặc `TODO` cho mỗi bài và một điểm số, và chỉ thoát với mã 0 khi cả năm đều qua. `python3 code/lab.py my-answers.json` kiểm tra một tệp khác. `code/tests/test_lab.py` chứng minh rằng trình kiểm tra chấp nhận câu trả lời đúng và từ chối câu trả lời sai.

### Xem nó chạy

Cỗ máy [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?program=trap&sweep=linear) chạy bài này như giường giải mã và bảng khối của nó. Liên kết này mở `sweep-trap.o` với quét tuyến tính: giường cho thấy bốn byte dữ liệu bị giải mã thành mã, và một ghim đánh dấu đích nhảy ở `0x14` bên trong `addq` ở `0x13`. Chuyển bộ giải mã sang duyệt đệ quy để thấy lệnh nhảy bỏ qua dữ liệu.

## Sản phẩm của bài học

Bài này đi kèm `outputs/skill-disassembly-and-control-flow.md`. Dùng nó để biến một object và tên hàm thành một danh sách đã kiểm chứng, các khối, cạnh có kiểu, dominator, và mọi lệnh chuyển điều khiển chưa phân giải. Nó đòi hỏi so sánh với nhà tiên tri, cả hai phương pháp dịch ngược, đối chiếu byte, bằng chứng relocation cho mọi bảng được khôi phục, và một phát biểu về điều còn ẩn số.

## Kiểm chứng

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/main.py
python3 code/tests/test_main.py
```

Việc kiểm chứng nên chứng minh:

- bộ giải mã khớp với `llvm-objdump -d` trên toàn bộ 237 lệnh của bốn object fixture
- REX.W chọn toán hạng 64-bit và REX.R cùng REX.B mở rộng các trường thanh ghi
- ModRM và SIB hiển thị toán hạng bộ nhớ AT&T, kể cả scale, index và độ lệch có dấu
- độ lệch tương đối RIP được ghi lại cùng offset trường của nó bên trong lệnh
- tiền tố legacy lặp lại và ghi đè segment giải mã giống nhà tiên tri
- tiền tố bắt buộc `66` chọn opcode SSE và giữ thanh ghi 32-bit
- giá trị tức thời 8-bit được mở rộng dấu cho phép số học và không dấu cho số đếm dịch bit
- một lệnh dài hơn 15 byte, một lệnh bị cắt ngắn, và một opcode lạ đều gây `DecodeError`
- `R_X86_64_PC32` trên `lea` phân giải tới bảng và `R_X86_64_PLT32` trên `call` phân giải tới callee
- quét tuyến tính giải mã bảng của cái bẫy thành mã và không có lệnh nào ở đích nhảy
- duyệt đệ quy không bao giờ nhận bảng hay phần đệm và đọc `addl $0x1, %eax` ở đích
- `llvm-objdump` mắc cùng lỗi như quét tuyến tính trên cái bẫy
- một mục nằm bên trong một lệnh được ghi là xung đột
- một lệnh nhảy gián tiếp chưa phân giải dừng duyệt đệ quy và được liệt kê
- `total` ở `-O1` có năm khối, năm cạnh có kiểu, một cạnh ngược, và các dominator tức thời mong đợi
- một hình thoi dựng tay có vòng lặp cho ra các dominator mà thuật toán định nghĩa
- `total` ở `-O2` có hai vòng lặp
- `grade` ở `-O0` tạo ra bảng nhảy năm mục từ `.rela.rodata` với các đích `0x91, 0x88, 0x7f, 0x76, 0x76`
- không có bảng, `grade` ở `-O0` có ba khối và một lệnh nhảy chưa phân giải
- `grade` ở `-O1` và `-O2` là bảng giá trị `[1, 2, 3, 4, 4]` không có lệnh nhảy gián tiếp
- `grade_label` ở `-O2` đọc bảng chuỗi tương đối qua năm relocation
- hình tương tác nhúng cùng dữ liệu mà phân tích tạo ra

## Các chế độ lỗi trong thực tế

| Lỗi | Công cụ yếu báo gì | Phân tích phải chứng minh gì |
|---|---|---|
| Dữ liệu bên trong `.text` | Một danh sách trông hợp lý với mọi byte được giải mã | Duyệt đệ quy không nhận byte dữ liệu nào và đích nhảy bắt đầu một lệnh |
| Phần đệm sau lệnh trả về cuối | Một lệnh `nopw` ở cuối hàm | Các byte đó không thể chạm tới từ điểm vào |
| Lệnh nhảy gián tiếp qua bảng | "jmp rax" và bốn khối chết | Địa chỉ bảng từ relocation của `lea`, số mục từ phép kiểm tra biên, các đích từ `.rela.rodata` |
| Switch biến thành bảng giá trị | "một bảng nhảy có relocation" | Một lệnh nạp `movl` từ `.rodata+0x14`, ba khối, không có chuyển điều khiển gián tiếp |
| Lời gọi với độ lệch bằng không | `callq 0x113`, lệnh kế tiếp | `R_X86_64_PLT32 grade-0x4` phân giải tới `0x30` |
| Bộ giải mã đoán một opcode lạ | Một gợi nhớ trông có vẻ đúng | `DecodeError` kèm địa chỉ, và quét tuyến tính ghi lại byte đó |
| Lệnh dài hơn 15 byte | Một "lệnh" rất dài | Con trỏ (cursor) ném lỗi trước khi đọc byte thứ 16 |
| Nhánh vào giữa một lệnh | Hai danh sách chồng lấn | Một bản ghi xung đột kèm cả hai địa chỉ |
| Vòng lặp bị báo là mã thẳng hàng | Không có `while` trong mã giả | Một cạnh ngược có đích chi phối nguồn |
| Nhà tiên tri chụp từ một trình biên dịch khác | Kiểm thử qua trên văn bản cũ | README của fixture nêu rõ trình biên dịch và lệnh chính xác |

## Nguyên tắc vận hành

Giải mã đối chiếu với một nhà tiên tri, duyệt luồng điều khiển từ các điểm vào đã biết, và hạch toán mọi byte thành được nhận, đệm, dữ liệu, hoặc không thể chạm tới. Khôi phục mỗi đích gián tiếp từ một relocation hoặc một bảng bạn chỉ ra được. Ghi phần còn lại là ẩn số, kèm địa chỉ.

## Đọc thêm

- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2, Chapter 2: Instruction Format](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [AMD64 Architecture Programmer's Manual Volume 3, Chapter 1: Instruction Encoding](https://docs.amd.com/v/u/en-US/24594_3.38_APM_Vol3_PUB)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Table 4.9: Relocation Types](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Schwarz, Debray, Andrews, "Disassembly of Executable Code Revisited" (WCRE 2002)](https://www2.cs.arizona.edu/~debray/Publications/disasm.pdf)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse)
- [Allen, "Control Flow Analysis" (1970)](https://doi.org/10.1145/800028.808479)
- [Cooper, Harvey, Kennedy, "A Simple, Fast Dominance Algorithm" (2001)](https://www.cs.tufts.edu/~nr/cs257/archive/keith-cooper/dom14.pdf)
- [Lengauer, Tarjan, "A fast algorithm for finding dominators in a flowgraph" (1979)](https://doi.org/10.1145/357062.357071)
- [Capstone 6.0.0-Alpha10 release notes](https://github.com/capstone-engine/capstone/releases/tag/6.0.0-Alpha10)
- Mã nguồn rea 6.5.0 tại tag `3b79af2` mà bài này mô tả: `README.md`, `docs/ghidra-provider.md`, `docs/ghidra-dos.md`, `docs/reverse-engineering-tools.md`, `bridge/ghidra/ReaGhidraBridge.java`, `src/contracts/officialToolContracts.ts`, `src/ghidra/GhidraAnalysisProfile.ts`.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/program-anatomy-elf-from-scratch) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/lifting-to-pseudocode)
