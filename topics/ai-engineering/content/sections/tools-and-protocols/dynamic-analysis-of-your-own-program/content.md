---
schema: 1
id: dynamic-analysis-of-your-own-program
legacyId: phase-13-tools-and-protocols/42-dynamic-analysis-of-your-own-program
title: "Phân tích động chương trình của chính bạn: Trình gỡ lỗi, bản ghi vết và
  xác nhận các khẳng định tĩnh"
order: 42
numLabel: "42"
durationMin: 130
type: Xây dựng
language: Python, C, hợp ngữ arm64, ngôn ngữ lệnh lldb
prereq: Phase 13 · 33 (gỡ hợp ngữ và luồng điều khiển), Phase 13 · 35 (bằng
  chứng, độ tin cậy và điều chưa biết)
summary: Một điểm dừng (breakpoint) trúng là một quan sát về một lần chạy của
  một bản dựng. Bài học này xây dựng khung điều khiển biến những quan sát đó
  thành các phán quyết `confirmed` (đã xác nhận), `refuted` (đã bác bỏ) và
  `not-observed` (không quan sát được) đối với các khẳng định mà các bài học
  tĩnh đã đưa ra.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program/docs/en.md
---

## Mục tiêu học tập

- Giải thích trình gỡ lỗi cần gì từ hệ điều hành trên Linux (`ptrace`) và trên macOS (cổng tác vụ Mach và cổng ngoại lệ), và vì sao một shell được hộp cát (sandbox) không thể khởi chạy chương trình cần gỡ lỗi.
- Đặt điểm dừng phần mềm theo tên và theo địa chỉ trong bản liệt kê, đặt điểm quan sát phần cứng (watchpoint), và nắm các giới hạn mà bộ xử lý áp đặt cho cả hai.
- Điều khiển lldb ở chế độ hàng loạt (batch *(chú thích: nhóm mẫu xử lý cùng lúc)*) từ Python với một hook dừng ghi lại thanh ghi, bộ nhớ và biến khung ở mọi lần dừng, rồi phân tích bản ghi thành một dòng thời gian.
- Đối chiếu các khẳng định tĩnh từ các bài 32, 33, 34 và 41 với dòng thời gian đó: thanh ghi đối số, độ lệch trường cấu trúc, nhánh điều kiện đã đi theo cạnh nào, và những lời gọi nào đã xảy ra.
- Chạy cùng kế hoạch trên một bản dựng `-O2`, đọc các điểm dừng phân giải được nhưng không bao giờ trúng, và nói rõ điều đó chứng minh được gì và không chứng minh được gì.
- Lưu và nạp tệp core, và nêu những gì một core kiểu stack bỏ sót.
- Lập bảng đối chiếu tập lệnh gdb và lldb, và xếp `strace`, `ltrace`, `bpftrace`, `dtrace` và `rr` vào đúng hệ điều hành cùng phiên bản và giấy phép của chúng.
- Nêu các sự thật về ký mã (code-signing) trên macOS cho phép lldb gỡ lỗi một tệp nhị phân do chính bạn dựng, và hai điều kiện khiến nó từ chối.

## Vấn đề

Bài 41 đã đọc `struct account` từ DWARF và nói `balance` nằm ở độ lệch 4. Bài 33 đã dựng đồ thị luồng điều khiển của `classify` và nói nhánh đầu tiên đi tới khối `return -1` khi số dư âm. Bài 32 nói hai đối số đầu tiên đến trong `x0` và `x1`. Tất cả những câu đó đều được suy ra từ các byte. Không câu nào được quan sát.

Sau đó một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đọc cùng chương trình và báo rằng "main gọi `bump`, `classify` và `sum_balances`". Bảng ký hiệu liệt kê cả ba, nên câu đó trông có vẻ an toàn. Bạn dựng chương trình ở `-O2`, đặt một điểm dừng trên mỗi hàm, và chạy nó. Tiến trình in bốn dòng rồi thoát. Mọi điểm dừng đều báo `hit count = 0`.

Tác nhân không sai về mã nguồn. Nó sai về bản dựng mà nó được hỏi. Trình biên dịch đã nội tuyến (inline) cả ba lời gọi và gộp `sum_balances(rows, 3)` thành hằng số 315. Cách duy nhất để biết điều đó với tệp nhị phân này trên máy này là chạy nó dưới trình gỡ lỗi và quan sát.

Bài học này xây dựng một khung điều khiển thực hiện việc quan sát đó. Nó biên dịch `account.c`, đọc bản liệt kê, lập một phiên lldb, chạy nó, và chấm điểm từng khẳng định tĩnh dựa trên những gì các lần dừng cho thấy. Việc chấm điểm có ba kết quả. `confirmed` nghĩa là một lần dừng cho thấy khẳng định đúng trong lần chạy này. `refuted` nghĩa là một lần dừng cho thấy nó sai. `not-observed` nghĩa là không lần dừng nào kiểm tra được nó, và bản ghi nêu rõ lý do. Bài 35 sau đó lưu mỗi phán quyết thành một bản ghi `observed` với thẩm quyền `controlled-replay`.

![Sơ đồ minh họa](assets/re-42-run-timeline.png)

## Trình gỡ lỗi là ba dịch vụ hệ thống và một bảng

Một trình gỡ lỗi làm bốn việc với một tiến trình mà mình không sở hữu mã. Nó dừng tiến trình, đọc và ghi thanh ghi, đọc và ghi bộ nhớ, và được báo khi tiến trình dừng lần nữa. Nhân hệ điều hành cung cấp từng việc này như một dịch vụ, và các dịch vụ khác nhau theo hệ điều hành.

Trên Linux, dịch vụ đó là `ptrace(2)`. Trang hướng dẫn nói nó "cung cấp phương tiện để một tiến trình (trình theo dõi) quan sát và điều khiển việc thực thi của một tiến trình khác". `PTRACE_TRACEME` cho một tiến trình con khai báo rằng tiến trình cha sẽ theo dõi nó, `PTRACE_ATTACH` bám vào một tiến trình không liên quan, `PTRACE_PEEKDATA` đọc "một từ tại địa chỉ addr trong bộ nhớ của tiến trình bị theo dõi", `PTRACE_GETREGS` đọc các thanh ghi, và `PTRACE_SINGLESTEP` chạy một lệnh. Mô-đun Yama giới hạn việc bám vào: `/proc/sys/kernel/yama/ptrace_scope` ở giá trị mặc định 1 nghĩa là "tiến trình đích phải là hậu duệ của tiến trình gọi", 2 nghĩa là chỉ quản trị viên mới được bám vào, và 3 nghĩa là không ai được phép.

Trên macOS, `ptrace` là một giao diện nhỏ hơn. Trang hướng dẫn của Apple liệt kê `PT_TRACE_ME`, `PT_ATTACHEXC`, `PT_STEP`, `PT_CONTINUE` và `PT_KILL`, và nói rằng với `PT_ATTACHEXC`, "tín hiệu từ tiến trình con đi tới tiến trình cha dưới dạng ngoại lệ Mach". Bộ nhớ và thanh ghi không đi qua `ptrace` chút nào. `debugserver` của lldb gọi `task_for_pid()` để lấy cổng tác vụ Mach cho tiến trình, rồi `task_set_exception_ports()` để các điểm dừng đến dưới dạng thông điệp ngoại lệ. Daemon hệ thống `taskgated` quyết định ai được gọi `task_for_pid`.

Bạn có thể thấy cái giá của thiết kế đó trong một bản ghi mà bài học này lưu giữ. Shell của phiên chạy dưới một hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* Seatbelt. Cùng kế hoạch tạo ra mười một lần dừng bên ngoài hộp cát lại tạo ra đoạn này bên trong nó:

```text
(lldb) run
error: process exited with status -1 (attach failed ((os/kern) invalid address))
```

Tiến trình đã được tạo rồi không thể được nhận nuôi. Lỗi nói về quyền của trình gỡ lỗi, và không nói gì về chương trình. Khung điều khiển ghi nó là một lỗi khởi chạy, với không lần dừng nào và không phán quyết nào.

Còn cái bảng là bảng điểm dừng. Trình gỡ lỗi nhớ nó đã thay byte lệnh nào tại địa chỉ nào, để có thể khôi phục bản gốc khi bạn tiếp tục, và nó đếm số lần trúng cho từng vị trí. `breakpoint list` in bảng đó, và khung điều khiển đọc nó ở cuối mỗi lần chạy.

## Điểm dừng: thay một byte hay một từ

Một điểm dừng phần mềm là một lệnh mà bộ xử lý bẫy khi gặp, được ghi đè lên những byte đầu của lệnh bạn muốn dừng tại đó. Trên x86-64 đó là `INT3`, mã lệnh `CC`, dài một byte, mà trang hướng dẫn Intel mô tả là "nhằm gọi trình xử lý ngoại lệ gỡ lỗi". Trên arm64 đó là `BRK #imm16`, một lệnh dài bốn byte mà ngoại lệ của nó "ghi ngoại lệ vào ESR_ELx, dùng giá trị EC là 0x3C". Trang hướng dẫn Arm nói thêm rằng địa chỉ trả về ưu tiên là chính lệnh `BRK`, đó là lý do một lần dừng báo địa chỉ của lệnh bị thay thế chứ không phải lệnh kế tiếp.

lldb đặt điểm dừng theo tên, theo tệp và dòng, hoặc theo địa chỉ. Theo tên, nó bỏ qua phần mở đầu (prologue):

```text
(lldb) breakpoint set -n bump
Breakpoint 1: where = account-O0`bump + 12 at account.c:13:19, address = 0x00000001000004bc
```

`bump + 12` là lệnh thứ tư. Ba lệnh trước nó là `sub sp, sp, #0x10`, `str x0, [sp, #0x8]` và `str w1, [sp, #0x4]`, phần thiết lập khung mà bảng dòng DWARF gán cho dòng mở đầu của hàm. Tại lần dừng, `x0` và `x1` vẫn giữ các đối số, vì phần mở đầu chỉ sao chép chúng.

Theo địa chỉ, lldb cần biết địa chỉ thuộc mô-đun nào. Một lệnh trần `breakpoint set -a 0x100000504` trước khi tiến trình tồn tại là một địa chỉ nạp không có phân đoạn nào phía sau, và trong một thử nghiệm đầu tiên nó vẫn ở trạng thái `unresolved` suốt cả lần chạy với `hit count = 0`. Dạng mà khung điều khiển dùng thì nêu tên mô-đun:

```text
(lldb) breakpoint set -a 0x100000504 -s account-O0
Breakpoint 4: address = 0x0000000100000504
```

Với `-s`, con số là địa chỉ tệp bên trong `account-O0`, lldb cộng thêm độ trượt nạp (load slide), và sau lần chạy vị trí hiện là `resolved, hit count = 2`. Bản liệt kê của bài 33 cho địa chỉ tệp, nên đây là dạng nối một bản liệt kê tĩnh với một lần dừng động.

### Tự giải mã nhánh

Nhánh điều kiện đầu tiên trong `classify` ở `-O0` là từ `36f800a8` tại `0x1000004f0`, mà `llvm-objdump` in là `tbz w8, #0x1f, 0x100000504`. Hãy giải mã nó từ mã hóa Arm A64 của `TBZ`.

1. Bit 31 là `b5`, bit cao của số bit. Nó là 0.
2. Các bit 30 đến 25 là `011011`, nhóm kiểm tra-và-rẽ nhánh. Bit 24 là 0, chọn `TBZ` chứ không phải `TBNZ`.
3. Các bit 23 đến 19 là `b40`, năm bit thấp của số bit: `11111` = 31. Với `b5` = 0, bit được kiểm tra là 31, bit dấu của một giá trị 32 bit.
4. Các bit 18 đến 5 là `imm14`: `00000000000101` = 5. Độ lệch nhánh là `imm14 * 4` = 20 = `0x14`, nên đích là `0x1000004f0 + 0x14 = 0x100000504`.
5. Các bit 4 đến 0 là `Rt`: `01000` = 8, nên thanh ghi là `w8`.

`w8` đã được nạp một lệnh trước đó bằng `ldr w8, [x8, #0x4]`, tức là `a->balance` tại độ lệch 4. `TBZ` rẽ nhánh khi bit bằng không. Nhánh được đi khi bit dấu xóa, tức `balance >= 0`. Mã nguồn viết `if (a->balance < 0) return -1;`, nên trình biên dịch đảo điều kiện: cạnh được đi bỏ qua khối `return -1`, và đường rơi xuống (fall-through) tại `0x1000004f4` đi vào khối đó. Vì vậy khẳng định tĩnh mà khung điều khiển mang theo là một khẳng định về cạnh kèm vị từ: đi khi `a->balance >= 0`, rơi xuống nếu ngược lại. Việc dịch nhánh thứ hai hoạt động tương tự. `subs w8, w8, #0xc8` tính `balance - 200` và `b.le 0x100000524` được đi khi giá trị đó không vượt quá không, tức `balance <= 200`.

## Điểm quan sát là phần cứng và rất ít

Một điểm quan sát dừng tiến trình khi bộ nhớ tại một địa chỉ được truy cập. Nó không thể là một lệnh bị thay thế, vì bất kỳ lệnh nào ở đâu cũng có thể thực hiện truy cập. Do đó bộ xử lý mang một tập nhỏ các bộ so sánh địa chỉ. Trên x86-64 chúng là các thanh ghi gỡ lỗi: `DR0` đến `DR3` giữ "địa chỉ của tối đa 4 điểm dừng", và `DR7` bật từng cái cùng đặt điều kiện (thực thi, ghi, hoặc đọc-ghi) và độ dài (1, 2, 4 hoặc 8 byte). Trên arm64 các cặp là `DBGWVR<n>_EL1`, "giữ địa chỉ ảo dữ liệu dùng để khớp điểm quan sát", và `DBGWCR<n>_EL1` cho phần điều khiển, và trang hướng dẫn Arm nói "một bản cài đặt có thể có từ 2 đến 64 điểm quan sát".

lldb báo con số nó được cấp:

```text
(lldb) watchpoint set variable a->balance
Watchpoint created: Watchpoint 1: addr = 0x16fdfe00c size = 4 state = enabled type = m
(lldb) watchpoint list
Number of supported hardware watchpoints: 4
```

Bốn điểm trên máy này. Địa chỉ được quan sát `0x16fdfe00c` là `x0 + 4`: con trỏ cấu trúc tại lần dừng `bump` cộng với độ lệch DWARF của `balance`. `size = 4` là kiểu `int`. `type = m` nghĩa là sửa đổi. Khi hết chỗ, lldb từ chối điểm quan sát kế tiếp, và vì một vùng không căn lề hoặc không có kích thước lũy thừa của hai có thể chiếm hai chỗ, số điểm quan sát bạn có thể đặt có thể nhỏ hơn bốn.

Điểm quan sát dữ liệu báo sau khi truy cập xảy ra. Trang hướng dẫn Intel nói "một lệnh ghi bộ nhớ ghi đè dữ liệu gốc trước khi ngoại lệ gỡ lỗi do điểm dừng dữ liệu tạo ra được phát", và lldb giữ giá trị cũ trong bộ đệm của riêng nó để in cả hai:

```text
Watchpoint 1 hit:
old value: 250
new value: 255
* thread #1, queue = 'com.apple.main-thread', stop reason = watchpoint 1
    frame #0: 0x00000001000004d0 account-O0`bump(a=0x000000016fdfe008, by=5) at account.c:14:12
```

Lần dừng ở `0x1000004d0`, lệnh sau `str w8, [x9, #0x4]` tại `0x1000004cc`. Có một điểm lạ đáng biết trước khi bạn phân tích đầu ra. Ngay sau `watchpoint set`, lldb in `Watchpoint 1 hit:` với giá trị cũ trống và `new value: 250`. Đó là lần đọc ban đầu, và khung điều khiển bỏ qua lần trúng không có giá trị cũ.

## Bước, hook dừng và chế độ hàng loạt

Ngữ pháp lệnh của lldb là `<danh từ> <động từ> [-tùy chọn] [đối số]`. Các động từ bước là `thread step-in` (`s`), `thread step-over` (`n`), `thread step-inst` (`si`), `thread step-inst-over` (`ni`), và `thread step-out` (`finish`). `thread until 12` chạy tới một dòng. `thread return <expr>` trả về sớm với một giá trị. Khung điều khiển không bước. Nó dừng tại các địa chỉ đã lên kế hoạch và để một hook dừng thực hiện việc đọc:

```text
target stop-hook add -o "register read x0 x1 pc" -o "memory read -s4 -fx -c24 $x0" -o "frame variable -P 1"
```

`-o` có thể lặp lại, và các lệnh chạy theo thứ tự tại mỗi lần dừng. `register read` nêu tên hai thanh ghi đối số và bộ đếm chương trình. `memory read -s4 -fx -c24 $x0` in 24 từ bốn byte ở dạng thập lục phân từ địa chỉ trong `x0`, tức 96 byte, ba dòng `struct account`. `frame variable -P 1` in các đối số và biến cục bộ và mở rộng con trỏ một cấp, nên `a` hiện năm trường của nó.

Chế độ hàng loạt là `lldb -b`. Trang hướng dẫn nói `--batch` chạy các lệnh từ `-s`, `-S`, `-o` và `-O` rồi thoát, và rằng nếu một lệnh dừng "do tín hiệu hoặc sự cố, trình gỡ lỗi sẽ quay về dấu nhắc tương tác". Khung điều khiển ghi kế hoạch vào một tệp và truyền nó bằng `-s`. Một thiết lập quan trọng: `settings set interpreter.stop-command-source-on-error false`. Không có nó, lệnh `continue` đầu tiên sau khi tiến trình đã thoát sẽ kết thúc toàn bộ tệp, và `breakpoint list` không bao giờ chạy. Có nó, lldb in `error: Process must be launched.` và tiếp tục.

Hai sự thật về dạng đầu ra quyết định cách bộ phân tích hoạt động. Thứ nhất, đầu ra của hook được in khi hook chạy, còn khối `Process N stopped` với dòng `frame #0` của nó được in sau đó. Vì vậy bộ phân tích gom các dòng thanh ghi, bộ nhớ và biến vào một cụm đang chờ rồi gắn cụm đó vào dòng `frame #0` kế tiếp mà nó thấy. Một cụm có bộ đếm chương trình nằm trong `dyld` tại `_dyld_start` là lần dừng đầu vào trước khi chương trình chạy, và không `frame #0` nào nhận nó. Thứ hai, một điểm dừng với `--auto-continue` không báo lần dừng của nó chút nào, và hook dừng không chạy cho nó. Một phiên bản đầu của khung điều khiển này dùng auto-continue và ghi lại không gì cả. Kế hoạch dùng điểm dừng thường và một ngân sách cố định các lệnh `continue` thay thế.

## Kế hoạch đến từ bản liệt kê

`Plan.commands()` dựng tệp lệnh từ văn bản `llvm-objdump -d` của tệp nhị phân nó sẽ chạy. Với `account-O0`:

```text
breakpoint set -n bump
breakpoint set -n classify
breakpoint set -n sum_balances
breakpoint set -a 0x100000504 -s account-O0
breakpoint set -a 0x1000004f4 -s account-O0
breakpoint set -a 0x100000524 -s account-O0
breakpoint set -a 0x100000514 -s account-O0
target stop-hook add -o "register read x0 x1 pc" -o "memory read -s4 -fx -c24 $x0" -o "frame variable -P 1"
run
watchpoint set variable a->balance
watchpoint list
continue
...
breakpoint list
watchpoint list -v
```

Ba điểm dừng theo tên là lối vào các hàm. Bốn điểm dừng theo địa chỉ là đích và đường rơi xuống của mỗi nhánh điều kiện mà `Listing.conditional_branches()` tìm thấy trong `classify`: `tbz` tại `0x1000004f0` và `b.le` tại `0x100000510`. Điểm quan sát được đặt tại lần dừng đầu tiên, mà kế hoạch mong đợi là `bump`. Mười sáu lệnh `continue` theo sau, nhiều hơn bất kỳ lần chạy nào cần, và các lệnh thừa thất bại vô hại sau khi thoát. Ngân sách không phải là kiến thức về chương trình. Nó là một trần.

Các khẳng định được dựng từ cùng đầu vào bởi `claims_for()`:

| Id | Loại | Khẳng định | Nguồn |
|---|---|---|---|
| `arg-registers` | thanh ghi-đối số | tại mọi lối vào, các đối số đầu tiên đến trong `x0` và `x1` | bài 32 và AAPCS64 |
| `field-offsets` | độ lệch-trường | `struct account` dài 32 byte với `kind` tại 0, `balance` tại 4, `code` tại 8, `rate` tại 16, `label` tại 24 | bài 41 và bản kết xuất DWARF |
| `branch-1` | nhánh-được-đi | `tbz` tại `0x1000004f0` đi tới `0x100000504` khi `a->balance >= 0`, ngược lại tới `0x1000004f4` | cạnh của bài 33 và phép dịch của bài 34 |
| `branch-2` | nhánh-được-đi | `b.le` tại `0x100000510` đi tới `0x100000524` khi `a->balance <= 200`, ngược lại tới `0x100000514` | cạnh của bài 33 và phép dịch của bài 34 |
| `calls` | cạnh-gọi | `main` gọi `bump` một lần, `classify` ba lần, `sum_balances` một lần | văn bản mã nguồn và `nm` |
| `store-once` | lưu trữ | `bump` ghi `a->balance` một lần và giá trị mới là giá trị cũ cộng `by` | mã giả của bài 34 |
| `stride` | bước-cấu-trúc | `list[i].balance` nằm tại `list + 32*i + 4` | bài 41 và quy tắc tổng hợp psABI |
| `output` | hành vi | chương trình in `class 0 1 -1` và `sum 315` | số học trong mã nguồn |

Các độ lệch trường đến từ `struct_layout()`, nó đọc `DW_TAG_structure_type` với `DW_AT_byte_size (0x20)` và năm mục `DW_TAG_member` cùng `DW_AT_data_member_location` của chúng từ bản kết xuất dSYM. Kế hoạch không bao giờ tự gõ con số 4. Nó đọc con số đó.

## Lần chạy ở -O0: mười một lần dừng

Lần dừng đầu tiên là điểm dừng `bump`. Hook đã in đoạn này trước khối lần dừng:

```text
      x0 = 0x000000016fdfe008
      x1 = 0x0000000000000005
      pc = 0x00000001000004bc  account-O0`bump + 12 at account.c:13:19
0x16fdfe008: 0x00000073 0x000000fa 0x00000009 0x00000000
0x16fdfe018: 0x00000000 0x3ff40000 0x00000719 0x00000001
0x16fdfe028: 0x0000006c 0xffffffd8 0x00000003 0x00000000
0x16fdfe038: 0x00000000 0x40000000 0x00000721 0x00000001
(account *) a = 0x000000016fdfe008 {
  kind = 's'
  balance = 250
  code = 9
  rate = 1.25
  label = 0x0000000100000719 "savings"
}
(int) by = 5
```

Hãy đọc tám từ của dòng đầu tiên đối chiếu với các độ lệch DWARF. Từ 0 tại độ lệch 0 là `0x73`, tức `'s'`, byte `kind`, theo sau bởi ba byte đệm. Từ 1 tại độ lệch 4 là `0xfa` = 250, `balance`. Từ 2 tại độ lệch 8 là `0x9`, `code`, một `short` ở nửa thấp với hai byte đệm phía trên. Từ 3 tại độ lệch 12 là phần đệm trước `double` được căn lề 8 byte. Các từ 4 và 5 tại độ lệch 16 là `0x3ff4000000000000`, tức mã hóa IEEE-754 của 1.25. Các từ 6 và 7 tại độ lệch 24 là `0x100000719`, con trỏ `label` trỏ vào `__TEXT`. Tám từ tiếp theo bắt đầu bằng `0x6c` = `'l'` và `0xffffffd8` = -40: dòng thứ ba, `loan`, cách đó 32 byte. Mọi con số đều khớp với `frame variable`, nên `_check_layout()` ghi `field-offsets` là `confirmed` tại lần dừng này, và nó làm vậy nữa tại mỗi trong mười một lần dừng nơi `x0` giữ một con trỏ cấu trúc.

`x0` bằng `a` và `x1` bằng `by`, nên `arg-registers` được xác nhận tại lối vào này. Khung điều khiển chỉ so sánh các đối số được khai báo. Tại các lần dừng `classify`, `x1` vẫn đọc được `0x5`, giá trị thừa lại từ `bump`, và `classify` có một đối số, nên không có gì được so sánh với nó. Một thanh ghi không chứa đối số nào là nhiễu, và khẳng định của bài 32 không nói gì về nó.

Lần dừng thứ hai là điểm quan sát, giá trị cũ 250, giá trị mới 255, `by` = 5. Một lần trúng trong cả lần chạy, nên `store-once` được xác nhận. Sau đó là ba lần kích hoạt `classify`, mỗi lần có điểm dừng lối vào và một hoặc hai điểm dừng cạnh:

| Lần dừng | Địa chỉ | Lý do dừng | Nó kiểm tra gì |
|---|---|---|---|
| 2 | `0x1000004e8` | breakpoint 2.1 | lối vào, `a->balance` = 100, `x0` = `a` |
| 3 | `0x100000504` | breakpoint 4.1 | `tbz` được đi, 100 >= 0, `branch-1` được xác nhận |
| 4 | `0x100000524` | breakpoint 6.1 | `b.le` được đi, 100 <= 200, `branch-2` được xác nhận |
| 5 | `0x1000004e8` | breakpoint 2.1 | lối vào, `a->balance` = 255 |
| 6 | `0x100000504` | breakpoint 4.1 | `tbz` được đi, 255 >= 0 |
| 7 | `0x100000514` | breakpoint 7.1 | `b.le` rơi xuống, 255 > 200 |
| 8 | `0x1000004e8` | breakpoint 2.1 | lối vào, `a->balance` = -40 |
| 9 | `0x1000004f4` | breakpoint 5.1 | `tbz` rơi xuống, -40 < 0 |
| 10 | `0x100000544` | breakpoint 3.1 | lối vào `sum_balances`, `x1` = 3 |

`_check_branches()` gom các lần dừng thành từng lần kích hoạt, đọc số dư tại lối vào, và với mỗi điểm dừng cạnh tính đích kế tiếp mà vị từ đã dịch dự đoán. Năm điểm dừng cạnh, năm lần khớp: `branch-1` được xác nhận ba lần, `branch-2` hai lần. Lần dừng 5 cho thấy số dư là 255, đúng giá trị mà điểm quan sát đã thấy được ghi. Lần chạy là một chương trình và bằng chứng khớp nối với nhau.

Tại lần dừng 10, hook đã đọc 24 từ từ `list`. `_check_stride()` lấy từ 1, từ 9 và từ 17, tức các độ lệch 4, 36 và 68: 100, 255 và -40. Nó so sánh từng giá trị với số dư mà `classify` đã thấy tại cùng địa chỉ, cộng chúng lại thành 315, và so sánh tổng với dòng `sum 315` mà chương trình đã in. Sau đó tiến trình thoát với trạng thái 0 và `breakpoint list` cho thấy số lần trúng là 1, 3, 1 cho các tên và 2, 1, 1, 1 cho bốn cạnh. Tất cả tám khẳng định kết thúc là `confirmed`, với 25 bản ghi phía sau chúng, 23 trong số đó gắn với một lần dừng và hai gắn với lần chạy đã hoàn tất.

## Lần chạy ở -O2: không lần dừng nào

Cùng mã nguồn ở `-O2` là một chương trình khác. `llvm-objdump -d` của `main` có bốn lệnh `bl`, tất cả đều tới `printf`. Thay cho các lời gọi nó có `mov w8, #-0x1`, `mov w8, #0x1`, một số không đi qua `xzr`, và `mov w8, #0x13b`, tức 315. Trình biên dịch đã tính mọi kết quả tại thời điểm biên dịch. `nm` vẫn liệt kê `_bump`, `_classify` và `_sum_balances`, vì chúng là hàm bên ngoài và các bản sao ngoài tuyến phải tồn tại để các đối tượng khác gọi. dSYM có mục `DW_TAG_subprogram` cho cả bốn hàm và không có mục `DW_TAG_inlined_subroutine` nào, nên thậm chí thông tin gỡ lỗi cũng không ghi lại việc nội tuyến.

Kế hoạch cho bản dựng này có ba điểm dừng theo tên và không điểm dừng cạnh nào. `classify` ở `-O2` có sáu lệnh, `ldr`, `cmp`, `cset`, `cmp`, `csinv`, `ret`, không có nhánh điều kiện nào. Các khẳng định cạnh từ bản liệt kê `-O0` không có địa chỉ trong tệp nhị phân này, và khung điều khiển không mang chúng sang. Một khẳng định về cạnh thuộc về bản dựng mà bản liệt kê của nó có cạnh đó.

Lần chạy:

```text
(lldb) breakpoint set -n bump
Breakpoint 1: where = account-O2`bump at account.c:13:16, address = 0x0000000100000460
(lldb) run
sizeof 32 align 8
offsets 0 4 8 16 24
class 0 1 -1
sum 315
Process 48444 exited with status = 0 (0x00000000)
(lldb) watchpoint set variable a->balance
error: Command requires a process which is currently stopped.
(lldb) breakpoint list
1: name = 'bump', locations = 1, resolved = 1, hit count = 0
```

Mỗi điểm dừng đều phân giải được. Địa chỉ tồn tại, ký hiệu tồn tại, và lldb đã ghi một `BRK` tại đó. Số lần trúng là không vì không có lần lấy lệnh nào chạm tới địa chỉ đó. Các phán quyết:

| Khẳng định | Phán quyết | Bản ghi |
|---|---|---|
| `calls` | refuted | sau một lần chạy đầy đủ với trạng thái thoát 0, các lần dừng lối vào bump 0, classify 0, sum_balances 0 |
| `output` | confirmed | bốn dòng và trạng thái thoát 0 |
| `arg-registers` | not-observed | không lần dừng nào kiểm tra nó, số lần trúng đều 0 |
| `field-offsets` | not-observed | không lần dừng nào kiểm tra nó |
| `store-once` | not-observed | không lần dừng nào trong bump, nên điểm quan sát chưa bao giờ được đặt |
| `stride` | not-observed | không lần dừng nào trong sum_balances |

Hãy chính xác về điều mà sự bác bỏ nói. Khẳng định là `main` gọi ba hàm trong chương trình này. Với bản dựng này và lần chạy này thì nó không gọi, và khung điều khiển đã kiểm tra rằng lần chạy đã hoàn tất, vì số lần trúng bằng không trước khi thoát sẽ chỉ có nghĩa là lần chạy chưa tới lời gọi. Khẳng định không nói các hàm là mã chết, và lần chạy cũng không nói vậy: chúng được xuất ra và một đối tượng khác có thể gọi chúng. Bốn khẳng định còn lại không được xác nhận cũng không bị bác bỏ. Cấu trúc vẫn có `balance` tại độ lệch 4 trong bản dựng này, và DWARF `-O2` nói vậy, nhưng không lần dừng nào trong lần chạy này đọc bộ nhớ để cho thấy điều đó. `not-observed` giữ sự phân biệt đó, và bài 35 giữ điều chưa biết mở cho tới khi một lần chạy quan sát được nó.

## Core dump

Tệp core là bộ nhớ và thanh ghi của tiến trình được ghi xuống đĩa, để trình gỡ lỗi có thể đọc một chương trình đã dừng sau khi chương trình không còn nữa. Apple `core(5)` nói "một số ít tín hiệu gây kết thúc bất thường của tiến trình cũng gây ghi một bản ghi trạng thái trong bộ nhớ của tiến trình xuống đĩa", vào `/cores/core.pid`, "với điều kiện tiến trình bị kết thúc có quyền ghi trong thư mục, và thư mục tồn tại". Trên máy này `sysctl` báo `kern.coredump: 1` và `kern.corefile: /cores/core.%P`, `/cores` tồn tại với chế độ `drwxrwxr-t root admin`, và `ulimit -c` của shell là 0. Không core nào của nhân được ghi cho tới khi bạn nâng giới hạn với `ulimit -c unlimited`, hoặc toàn hệ thống với `launchctl limit core unlimited`.

lldb ghi một core theo yêu cầu mà không cần sự cố. Tại điểm dừng `bump`:

```text
(lldb) process save-core --style stack account-O0-stack.core
Saving 49152 bytes of data for memory region at 0x16fdf4000

Modified-memory or stack-memory only corefile created.  This corefile may 
not show library/framework/app binaries on a different system, or when 
those binaries have been updated/modified. Copies are not included
in this corefile.  Use --style full to include all process memory.
```

Tệp dài 53.248 byte. Để nạp nó cần tệp nhị phân bên cạnh:

```text
(lldb) target create "./account-O0" --core "account-O0-stack.core"
(lldb) bt
* thread #1, stop reason = ESR_EC_BRK_AARCH64 (fault address: 0x0)
  * frame #0: 0x00000001000004bc account-O0`bump(a=0x000000016fdfe008, by=5) at account.c:13:19
    frame #1: 0x0000000100000640 account-O0`main at account.c:40:5
    frame #2: 0x000000019a949d54 dyld`start + 7184
(lldb) frame variable *a
(account) *a = (kind = 's', balance = 250, code = 9, rate = 1.25, label = "")
(lldb) frame variable a->label
(const char *) a->label = 0x0000000100000719 ""
```

Dấu vết ngược và các trường số nguyên còn nguyên, vì chúng sống trên stack mà core đã lưu. `label` in ra thành chuỗi rỗng với con trỏ còn nguyên. Con trỏ `0x100000719` là đúng; các byte nó trỏ tới là chuỗi `"savings"` trong phân đoạn `__TEXT` của tệp thực thi, và một core kiểu stack không bao gồm phân đoạn đó. Con trỏ là một quan sát. Chuỗi không có sẵn, và lldb không bịa ra nó. `--style full` bao gồm toàn bộ bộ nhớ tiến trình, và một core đầy đủ của chương trình 34 KB này trên máy nghiên cứu dài 2,1 GB, vì tiến trình ánh xạ bộ nhớ đệm dùng chung. Lý do dừng đọc là `ESR_EC_BRK_AARCH64`: core đã ghi lại ngoại lệ `BRK` mà điểm dừng tạo ra.

Trên Linux, nhân ghi core theo `/proc/sys/kernel/core_pattern`, một mẫu với `%p` cho PID, `%e` cho tên lệnh, `%s` cho tín hiệu, và `%t` cho thời gian, và dấu `|` ở đầu dẫn bản kết xuất vào một chương trình. Các bản phân phối systemd dùng đường ống đó cho `systemd-coredump`, và `coredumpctl list`, `info`, `dump` và `debug` truy xuất những gì nó đã lưu. `gdb prog core` và `lldb -c core prog` đều mở được kết quả.

## gdb và lldb song song

Hai trình gỡ lỗi làm cùng công việc với từ ngữ khác nhau. `COMMAND_MAP` trong khung điều khiển có 35 dòng, được in bởi `python3 code/main.py commands`. Những lệnh bài học này dùng:

| Việc | gdb | lldb | bí danh lldb |
|---|---|---|---|
| dừng tại một hàm | `break bump` | `breakpoint set -n bump` | `b bump` |
| dừng tại một địa chỉ trong một mô-đun | `break *0x1000004f0` | `breakpoint set -a 0x1000004f0 -s account-O0` | |
| chạy lệnh tại mọi lần dừng | `define hook-stop` ... `end` | `target stop-hook add -o '...'` | |
| liệt kê điểm dừng cùng số lần trúng | `info breakpoints` | `breakpoint list` | `br l` |
| theo dõi một biến khi bị ghi | `watch a->balance` | `watchpoint set variable a->balance` | `wa s v a->balance` |
| liệt kê điểm quan sát | `info watchpoints` | `watchpoint list -v` | `wa l -v` |
| đọc một thanh ghi | `p $x0` | `register read x0` | |
| đọc bộ nhớ dưới dạng từ | `x/8xw 0x16fdfe008` | `memory read -s4 -fx -c8 0x16fdfe008` | `x -s4 -fx -c8 0x16fdfe008` |
| hiện các đối số | `info args` | `frame variable --no-locals` | |
| bước một lệnh | `stepi` | `thread step-inst` | `si` |
| chạy tới khi hàm trả về | `finish` | `thread step-out` | `finish` |
| ghi tệp core | `gcore core` | `process save-core --style stack core` | |
| mở tệp core | `gdb account-O0 core` | `lldb -c core account-O0` | |

`p` của lldb là bí danh của `dwim-print`, in một biến thường qua đường `frame variable` và quay về `expression` cho mọi thứ khác. `v` là `frame variable`. Hãy ưu tiên `frame variable` trong khung điều khiển: nó đọc các vị trí DWARF và không bao giờ chạy mã trong tiến trình được gỡ lỗi.

Phiên bản và giấy phép tính đến 2026-10-14. lldb mang số phiên bản LLVM, và bản phát hành hiện tại trên llvm.org là LLVM 23.1.3 ngày 2026-10-06, theo Apache License 2.0 với các ngoại lệ LLVM. Homebrew cung cấp nó dưới công thức riêng `lldb`. Command Line Tools trên máy này cung cấp `lldb-1703.0.236.21`, cách đánh số riêng của Apple, với Python 3.9.6 nhúng, và lldb của Apple đã được ký sẵn để gỡ lỗi. GDB 18.1 được phát hành ngày 2026-09-25 theo GPL-3.0-or-later. Ghi chú phát hành của nó liệt kê các thay đổi cho Windows, `.gdb_index`, AArch64 `FPMR` và Python `gdb.Corefile`, và không có mục nào về Darwin. GDB không có hỗ trợ gốc cho tiến trình Apple silicon tính đến 18.1: một loạt 15 bản vá "Initial AArch64-Darwin support" đã được gửi vào tháng 10 năm 2025, và vào tháng 2 năm 2026 một người bảo trì đã vạch ra con đường để đưa nó vào qua chuyển nhượng bản quyền và các bản vá BFD trước. Công thức `gdb` của Homebrew có bản dựng cho arm64 và dựng với một `--target=x86_64-apple-darwin20` giả, và pull request thêm chúng nói "không thể gỡ lỗi tệp nhị phân aarch64-darwin qua GDB". Bất kỳ trình gỡ lỗi không phải của Apple nào trên macOS cũng cần một chứng chỉ tự ký và quyền `com.apple.security.cs.debugger`, nếu không `task_for_pid` thất bại với "(os/kern) failure (0x5)". Vị trí của gdb trong khóa học này là Linux, nơi Debian stable cung cấp gdb 16.3 cho arm64, và nơi `rr` sống.

## Bám vết: chương trình đã yêu cầu nhân làm gì

Một trình gỡ lỗi cho thấy trạng thái chương trình tại một lần dừng. Một trình bám vết (tracer) cho thấy tác dụng của chương trình lên hệ thống mà không dừng nó lâu. Các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* này tùy theo hệ điều hành.

| Công cụ | Hệ điều hành | Phiên bản | Giấy phép | Nó ghi lại gì |
|---|---|---|---|---|
| `strace` | Linux | 7.2, 2026-08-18 | LGPL-2.1-or-later | các lời gọi hệ thống cùng đối số và giá trị trả về |
| `ltrace` | Linux | 0.7.3 bản tarball cuối, ảnh chụp git trong Debian | GPL-2.0 | các lời gọi thư viện động |
| `bpftrace` | Linux | v0.27.0, 2026-09-10 | Apache-2.0 | các đầu dò nhân và người dùng qua eBPF |
| `dtrace` và `dtruss` | macOS | `Sun D 1.19` trong macOS 26.2 | CDDL, từ OpenSolaris của Sun | các đầu dò D; `dtruss` in các lời gọi hệ thống |

`dtruss` nói trong trang hướng dẫn của nó rằng "Vì nó dùng DTrace, chỉ người dùng có quyền root mới chạy được lệnh này". `dtrace(1)` của Apple nói thêm rằng "Với thiết lập System Integrity Protection mặc định, các chương trình D không được phép truy cập giá trị địa chỉ nhân hoặc nội dung bộ nhớ nhân" và rằng các hành động phá hủy không được phép dưới SIP. `sudo dtruss ./account-O0` trên máy này đã không được chạy trong bài học này, vì khung điều khiển chạy không có root, và bài học ghi điều đó là chưa xác minh. Một bản bám vết trả lời một câu hỏi khác với khung điều khiển: "lần chạy này có phát một `write` cho mỗi dòng `printf` không" là câu hỏi của bám vết, "`x1` có giữ 5 tại `bump` không" là câu hỏi của trình gỡ lỗi. Cả hai đều theo từng lần chạy.

## Ghi lại và phát lại

`rr` ghi một lần chạy một lần rồi phát lại nó một cách xác định dưới gdb, với việc thực thi ngược: đặt một điểm quan sát trên giá trị bạn quan tâm và `reverse-cont` chạy ngược tới chỗ ghi. Dự án tự mô tả là "Bạn ghi lại một lỗi một lần, rồi gỡ lỗi bản ghi đó một cách xác định, bao nhiêu lần tùy ý". Bản phát hành hiện tại là 5.9.0 ngày 2025-02-13, theo giấy phép MIT kèm một khối BSD-2-Clause. Nó chỉ chạy trên Linux. Nó cần bộ đếm hiệu năng phần cứng để đếm nhánh, nên nó chạy trên Intel Nehalem trở lên, một số lõi AMD Zen nhất định, và "một số vi kiến trúc AArch64 nhất định (ví dụ ARM Neoverse N1 hoặc dòng Apple Silicon M-series)" dưới Linux. Bên trong máy ảo, các bộ đếm phải được ảo hóa, và wiki của dự án nói "Không có ảo hóa nào khác trên Mac làm được điều đó", nên Docker và Colima trên máy này không chạy được nó. Pernosco là dịch vụ thương mại được xây trên các bản ghi rr.

gdb có một bộ ghi phần mềm riêng. `record full` ghi "một bản ghi nhật ký thực thi tiến trình" với giới hạn mặc định 200.000 lệnh, và `record btrace` dùng bám vết nhánh của Intel và "không ghi dữ liệu". Không cái nào có trong lldb. Trên máy macOS này, bản ghi phiên đã lưu của khung điều khiển chính là bản ghi: cùng kế hoạch trên cùng tệp nhị phân tạo ra cùng các lần dừng theo cùng thứ tự, và các kiểm thử dạng fixture ghim thứ tự đó.

## Một lần chạy chứng minh được gì

Một lần chạy chứng minh một đầu vào trên một bản dựng. Tiêu chuẩn C định nghĩa hành vi không xác định là "hành vi, khi dùng một cấu trúc chương trình không khả di chuyển hoặc sai, hoặc dữ liệu sai, mà tài liệu này không áp đặt yêu cầu nào", nên một chương trình tràn `int` có dấu có thể hợp lệ khi in ra kết quả khác nhau ở `-O0` và `-O2`. Bài 36 đã gặp điều này với các ô tràn `percent_change`. UBSan biến câu hỏi thành một lần dừng: `-fsanitize=signed-integer-overflow -fsanitize-trap=undefined` làm cho việc tràn "thực thi một lệnh bẫy", và nó đến lldb dưới dạng một lần dừng có lý do.

Mã được tối ưu hóa cũng di chuyển thứ bạn muốn quan sát. Trang hướng dẫn GDB nói "trình tối ưu hóa đã sắp xếp lại mã của bạn; trình gỡ lỗi cho bạn thấy thực sự có gì ở đó" và rằng một biến bị tối ưu hóa mất tích là một biến "GDB không bao giờ thấy". GDB in giá trị như vậy là `<optimized out>`, và mã nguồn của nó phân biệt điều đó với `<unavailable>`: optimized out "không thực sự tồn tại trong chương trình", unavailable "tồn tại trong chương trình (ở mức máy), nhưng GDB không có phương tiện để tới nó". lldb in `<variable not available>` khi bộ đếm chương trình nằm ngoài mọi khoảng trong danh sách vị trí DWARF của biến. Một điểm quan sát trên biến cục bộ sống trong thanh ghi không bao giờ trúng, vì thanh ghi không phải bộ nhớ. Lần chạy `-O2` ở trên cho thấy trường hợp cực đoan: toàn bộ hàm đã bị gộp đi, và sự im lặng của một điểm quan sát chưa bao giờ được đặt không chứng minh được gì.

Vì vậy khung điều khiển ghi ba loại bản ghi và không bao giờ ghi loại thứ tư. Một lần dừng đã kiểm tra khẳng định và đồng ý là `confirmed`. Một lần dừng đã kiểm tra nó và không đồng ý là `refuted`. Một khẳng định không lần dừng nào kiểm tra được là `not-observed`, kèm lý do, và số lần trúng của điểm dừng là một phần của lý do đó. Sổ cái của bài 35 chấp nhận hai loại đầu là các bản ghi `observed` với thẩm quyền `controlled-replay`, và giữ loại thứ ba là một điều chưa biết đang mở.

## Chỉ gỡ lỗi các bản dựng của chính bạn trên macOS

Trên Apple silicon, trình liên kết ký giúp bạn. `ld(1)` của Apple nói về `-adhoc_codesign`: "Mặc định cho tệp nhị phân Apple Silicon là được ký ad-hoc." `codesign -dvvv account-O0` trên fixture in ra:

```text
Format=Mach-O thin (arm64)
CodeDirectory v=20400 size=387 flags=0x20002(adhoc,linker-signed) hashes=9+0 location=embedded
Signature=adhoc
TeamIdentifier=not set
```

`0x20002` là `CS_ADHOC` (`0x2`) cộng `CS_LINKER_SIGNED` (`0x20000`), "Được trình liên kết tự động ký" trong tệp tiêu đề ký mã của Apple. `codesign -d --entitlements -` không in gì sau tên tệp thực thi: tệp nhị phân không có quyền nào. lldb đã khởi chạy nó, trúng mọi điểm dừng, đặt một điểm quan sát phần cứng và ghi một core, trong khi `DevToolsSecurity -status` báo "Developer mode hiện đang tắt" và System Integrity Protection đang bật.

Hai quyền kiểm soát ai được gỡ lỗi cái gì, và chúng nằm ở hai phía đối lập. `com.apple.security.cs.debugger` dành cho trình gỡ lỗi: "Một giá trị Boolean cho biết ứng dụng có phải là trình gỡ lỗi và có thể bám vào tiến trình khác hoặc lấy cổng tác vụ hay không". `debugserver` của Apple mang dạng riêng của nó, và `codesign -d --entitlements -` trên bản sao của Command Line Tools liệt kê `com.apple.private.cs.debugger`, `com.apple.private.set-exception-port`, `com.apple.private.thread-set-state` và `com.apple.private.logging.diagnostic`. `com.apple.security.get-task-allow` dành cho tiến trình đích. Xcode chèn nó vào các bản dựng gỡ lỗi, gỡ nó khi xuất khẩu, và việc công chứng từ chối một tệp nhị phân vẫn còn nó. Các kỹ sư của Apple nêu quy tắc cho việc từ chối: cổng tác vụ bị từ chối khi tiến trình đích bật hardened runtime và không có `get-task-allow`. Một bản dựng `clang` thường không bị hardened và không kích hoạt điều kiện nào. Nếu bạn từng ký một fixture bằng `codesign --options runtime`, hãy ký lại nó bằng `codesign -s - -f --entitlements get-task-allow.plist` trước khi gỡ lỗi.

Ba sự thật nữa khép lại mục này. Thứ nhất, bạn có thể thấy hộp thoại "Developer Tools Access cần kiểm soát một tiến trình khác để việc gỡ lỗi tiếp tục" lần đầu trong một phiên đăng nhập; `sudo DevToolsSecurity -enable` bỏ mật khẩu thêm cho các thành viên nhóm `admin` hoặc `_developer`. Thứ hai, bạn không cần tắt SIP để gỡ lỗi mã của chính mình. Apple nói "Bạn không cần tắt SIP để chạy và gỡ lỗi ứng dụng từ Xcode", và thành phần SIP duy nhất chạm tới việc gỡ lỗi là thành phần mà `csrutil enable --without debug` nới lỏng, dành cho tiến trình của người khác. Thứ ba, hộp cát Seatbelt trong phiên này chặn hoàn toàn `task_for_pid`, và fixture `sandbox-O0.lldb.txt` cho thấy kết quả. Một lần chạy không thể bắt đầu là một sự thật về môi trường, và khung điều khiển báo nó như vậy.

Mọi thứ trong bài học này áp dụng cho các chương trình bạn tự biên dịch. Cùng các lệnh đó sẽ chỉ bám vào một tiến trình khác nếu chủ của nó đồng ý, và không có gì ở đây dạy cách thay đổi điều đó.

## Dựng nó

Chạy bản demo:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program
python3 code/main.py
```

Đầu ra là một báo cáo JSON trên các bản ghi phiên đã lưu. Với mỗi bản dựng nó liệt kê các điểm dừng cùng việc phân giải và số lần trúng, số điểm quan sát phần cứng, mọi lần dừng cùng thanh ghi và đối số, trạng thái thoát, đầu ra của chương trình, các lỗi lldb đã in, và các khẳng định cùng phán quyết và các bản ghi bằng chứng phía sau chúng. Nó thêm phần đi vòng core, kết quả API Python, lỗi hộp cát, và những công cụ bên ngoài nào vắng mặt trên máy này.

Dạng mong đợi:

```json
{
  "program": "account.c",
  "variants": {
    "O0": {
      "binary": "account-O0",
      "breakpoints": {"1": {"spec": "name=bump", "address": "0x1000004bc", "resolved": true, "hits": 1}, "...": "..."},
      "hardwareWatchpoints": 4,
      "watchpoints": {"1": {"address": "0x16fdfe00c", "size": 4, "type": "m", "hits": [[250, 255]], "hitCount": 1}},
      "stops": [{"index": 0, "pc": "0x1000004bc", "function": "bump", "kind": "entry", "registers": {"x0": "0x16fdfe008", "x1": "0x5"}, "...": "..."}],
      "exitStatus": 0,
      "claims": [{"id": "arg-registers", "verdict": "confirmed", "confirmed": 5, "refuted": 0, "not-observed": 0, "...": "..."}],
      "evidence": [{"claim": "arg-registers", "verdict": "confirmed", "stop": 0, "observation": "bump: x0 = 0x16fdfe008 and a = 0x000000016fdfe008, x1 = 0x5 and by = 5"}]
    },
    "O2": {"stops": [], "claims": [{"id": "calls", "verdict": "refuted", "...": "..."}], "...": "..."}
  },
  "core": {"savedAt": {"function": "bump", "pc": "0x1000004bc"}, "labelString": "", "...": "..."},
  "types": {"python": "3.9.6", "size": 32, "...": "..."},
  "sandbox": {"stops": 0, "errors": ["process exited with status -1 (attach failed ((os/kern) invalid address))"]},
  "absentTools": ["bpftrace", "gdb", "llvm-objdump", "ltrace", "rr", "strace"]
}
```

Đọc `code/main.py` theo thứ tự này:

1. `Listing` phân tích văn bản `llvm-objdump -d` thành các hàm và lệnh, và `Function.conditional_branches()` tìm các nhánh cùng đích và đường rơi xuống của chúng.
2. `struct_layout()` đọc các mục cấu trúc và thành viên từ văn bản `llvm-dwarfdump`.
3. `lift_condition()` biến một nhánh điều kiện thành một vị từ, bước bài 34 cho `tbz`, `cbz` và các dạng so sánh-và-rẽ nhánh.
4. `Plan.commands()` ghi tệp lệnh lldb từ bản liệt kê, và `Plan.lldb_command()` là lời gọi hàng loạt.
5. `parse_transcript()` đi qua đầu ra theo thứ tự và dựng các bản ghi `Stop` với thanh ghi, bộ nhớ, biến và giá trị điểm quan sát, cộng với bảng điểm dừng và trạng thái thoát.
6. `claims_for()` nêu tám khẳng định, và `evaluate()` chấm điểm chúng theo từng lần dừng với các hàm `_check_*`.
7. `rollup()` rút các bản ghi thành một phán quyết cho mỗi khẳng định, với `refuted` được ưu tiên hơn `confirmed`.
8. `capture()` và `capture_extras()` tạo các fixture, và `live()` lặp lại toàn bộ vòng lặp trên một bản dựng mới khi `clang` và `lldb` có thể chạy.

Có thêm bốn lệnh nữa. `python3 code/main.py plan O0` in tệp lệnh cho một bản dựng. `python3 code/main.py commands` in bảng gdb và lldb. `python3 code/main.py tools` báo những công cụ bên ngoài nào có trên `PATH`. `python3 code/main.py live O0` biên dịch `account.c` vào một thư mục tạm, lập kế hoạch từ bản liệt kê mới, chạy lldb, và chấm điểm các khẳng định dựa trên lần chạy đó. Bên trong hộp cát nó báo lldb không thể khởi chạy tiến trình, kèm lỗi, và thoát với mã 1.

## Dùng nó

Hãy dùng khung điều khiển trên một chương trình của riêng bạn theo thứ tự này.

1. Dựng nó với `-g` và mức tối ưu hóa bạn sẽ phát hành. Giữ tệp nhị phân, dSYM hoặc DWARF của nó, và văn bản `llvm-objdump -d` cùng nhau.
2. Viết các khẳng định trước khi bạn chạy. Mỗi khẳng định nêu một hàm, một thanh ghi hoặc địa chỉ hoặc độ lệch, một giá trị hoặc cạnh mong đợi, và bài học hoặc tài liệu nó đến từ. Một khẳng định bạn viết sau khi thấy lần dừng mô tả lần dừng và không kiểm tra gì.
3. Sinh kế hoạch từ bản liệt kê và đọc nó. Mọi địa chỉ trong nó nên truy được về một dòng trong bản liệt kê. Nếu một điểm dừng không có dòng như vậy, hãy bỏ nó.
4. Chạy một lần ở chế độ hàng loạt và giữ bản ghi phiên cùng dòng lệnh và phiên bản trình gỡ lỗi trong phần đầu của nó. Bản ghi phiên là bằng chứng. Các phán quyết được suy ra từ nó, và bất kỳ ai cũng có thể suy ra lại.
5. Chấm điểm. Đọc mọi bản ghi `not-observed` và lý do của nó trước khi bạn đọc các xác nhận. Các lý do cho bạn biết khẳng định nào cần một đầu vào khác, một bản dựng khác, hoặc một điểm dừng khác.
6. Chạy bản dựng tối ưu hóa với cùng các khẳng định. Hãy mong đợi các điểm dừng phân giải được mà không trúng ở những chỗ trình biên dịch đã nội tuyến, và giữ các khẳng định đó mở.
7. Đưa các bản ghi confirmed và refuted vào sổ cái của bài 35 là `observed`, thẩm quyền `controlled-replay`, một bản ghi cho mỗi lần dừng. Để các bản ghi not-observed là điều chưa biết kèm số lần trúng của điểm dừng.

## Phòng thí nghiệm tương tác

### Lab A: đọc một lần dừng bằng tay

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program/code
python3 -q
```

Chạy:

```python
from main import *
t = load_transcript("session-O0.lldb.txt")
s = t.stops[0]
hex(s.pc), s.function, s.reason, s.registers
[hex(w) for w in s.memory[:8]]
s.struct_pointer().fields
```

Trước dòng thứ hai, hãy viết xuống từ nào bạn mong đợi giữ 250 và hai từ nào giữ 1.25. Rồi chạy `struct.unpack("<d", struct.pack("<II", s.memory[4], s.memory[5]))` và so sánh. Sau đó xem `t.stops[1].watch_hit` và `t.stops[1].pc`, và tìm địa chỉ đó trong `account-O0.objdump.txt`: nó là lệnh sau chỗ lưu.

### Lab B: nhánh và đích kế tiếp của nó

```python
plan = make_plan("O0")
plan.branches()
classify = plan.listing.function("classify")
[lift_condition(classify, b, "a->balance")[0] for b in plan.branches()]
[(hex(s.pc), s.struct_pointer().field_int("balance")) for s in t.stops_in("classify")]
```

Khớp mỗi điểm dừng cạnh với điểm dừng lối vào của nó và quyết định, trước khi bạn xem bằng chứng, vị từ dự đoán đích kế tiếp nào. Rồi chạy `[e.to_dict() for e in evaluate(plan, t, struct_layout(open("fixtures/account-O0.dwarfdump.txt").read(), "account")) if e.claim.startswith("branch")]` và so sánh.

### Lab C: lần chạy không bao giờ dừng

```python
o2 = load_transcript("session-O2.lldb.txt")
len(o2.stops), o2.exit_status, o2.hits()
o2.errors[:3]
make_plan("O2").branches()
rollup(evaluate(make_plan("O2"), o2, struct_layout(open("fixtures/account-O2.dwarfdump.txt").read(), "account")))
```

Giải thích từng `not-observed` bằng lời của chính bạn, rồi mở `account-O2.objdump.txt` và tìm bốn hằng số trong `main` đã thay thế các lời gọi. Sau đó đếm `DW_TAG_inlined_subroutine` trong `account-O2.dwarfdump.txt` bằng `count_tags()`.

### Lab D: phá bằng chứng

```python
text = open("fixtures/session-O0.lldb.txt").read().replace("x1 = 0x0000000000000005", "x1 = 0x0000000000000006", 1)
broken = parse_transcript(text)
[e.to_dict() for e in evaluate(plan, broken, struct_layout(open("fixtures/account-O0.dwarfdump.txt").read(), "account")) if e.claim == "arg-registers"][:2]
```

Một thanh ghi bị sửa biến bản ghi `arg-registers` đầu tiên thành `refuted` và kéo theo cả bản tổng hợp, trong khi bốn mục còn lại vẫn `confirmed`. Rồi xóa dòng `old value: 250` trước lần dừng của điểm quan sát và xem `store-once` rơi xuống `not-observed`. Một bộ chấm điểm không thể bị làm cho thất bại thì không phải là đang chấm điểm.

Nếu lldb có thể khởi chạy một tiến trình trong shell của bạn, hãy kết thúc bằng `python3 main.py live O0` và `python3 main.py live O2`. Các địa chỉ stack sẽ khác fixture. Các phán quyết thì không nên khác.

## Phòng thí nghiệm thực hành

Mở rộng khung điều khiển với một khẳng định về vòng lặp trong `sum_balances`.

Yêu cầu:

- Tìm cạnh quay lại của vòng lặp trong `sum_balances` trong bản liệt kê `-O0` bằng `conditional_branches()` và thêm một điểm dừng tại đầu vòng lặp.
- Thêm một khẳng định rằng đầu vòng lặp thực thi `count + 1` lần với `count` = 3, tức cạnh quay lại của bài 33 cộng với phép kiểm tra thoát.
- Mở rộng hook dừng hoặc kế hoạch để hook đọc ô stack của bộ đếm vòng lặp tại mỗi lần dừng ở đầu vòng lặp, và viết một `_check_loop()` ghi lại dãy giá trị bộ đếm.
- Ghi lại bản ghi phiên với `python3 main.py capture O0` trên một máy mà lldb có thể khởi chạy, và chạy lại bộ kiểm thử. Kiểm thử kế hoạch sẽ thất bại cho tới khi tệp lệnh đã commit khớp kế hoạch mới, và đó chính là mục đích của kiểm thử đó.
- Thêm một kiểm thử sửa một giá trị bộ đếm trong bản ghi phiên và khẳng định rằng khẳng định chuyển thành `refuted`.

Thành công nghĩa là báo cáo cho thấy các lần dừng ở đầu vòng lặp theo thứ tự cùng giá trị bộ đếm của chúng, và lần chạy `-O2` giữ khẳng định mới là `not-observed` với lý do rằng vòng lặp đã bị vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa hoặc gộp đi.

## Sản phẩm bài học

Bài học này bao gồm `outputs/skill-dynamic-analysis-of-your-own-program.md`. Hãy dùng nó để biến một chương trình bạn đã dựng, bản liệt kê của nó, và một danh sách các khẳng định tĩnh thành một bản ghi phiên trình gỡ lỗi đã lưu và một phán quyết cho mỗi khẳng định, cùng lần dừng tạo ra mỗi phán quyết và lý do cho mọi khẳng định còn not-observed. Nó áp dụng cho Claude, Cursor, Codex, OpenClaw, Hermes, hoặc bất kỳ tác nhân nào đọc SKILL.md.

## Xác minh nó

Chạy bản demo và bộ kiểm thử xác định:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Bộ kiểm thử chạy không cần lldb. Nó đọc các bản ghi phiên đã lưu một lần vào `code/fixtures/`. Việc xác minh nên chứng minh:

- bộ phân tích bản liệt kê tìm thấy bốn hàm cùng các khoảng của chúng và hai nhánh điều kiện của `classify` ở `-O0` cùng đích và đường rơi xuống
- phép dịch của `tbz w8, #0x1f` là `a->balance >= 0` và phép dịch của `subs` cộng `b.le` là `a->balance <= 200`
- `main` ở `-O0` gọi `bump`, `classify` ba lần, và `sum_balances`, còn `main` ở `-O2` chỉ gọi `printf`
- các ký hiệu gợi nhớ x86-64 `j<cc>` là có điều kiện còn `jmp` và `callq` thì không
- bản kết xuất DWARF cho ra một cấu trúc 32 byte với các thành viên tại 0, 4, 8, 16 và 24
- DWARF `-O2` có bốn chương trình con và không mục thủ tục con được nội tuyến nào, và `nm` vẫn liệt kê ba hàm
- kế hoạch bằng tệp lệnh đã commit cho cả hai bản dựng, và phần đầu bản ghi phiên ghi lại lệnh lldb đã chạy nó
- bản ghi phiên `-O0` có mười một lần dừng trong các hàm mong đợi, trạng thái thoát 0, và bốn dòng đầu ra
- đầu ra của hook được gắn vào lần dừng theo sau nó, với `x1` = 5, bộ nhớ bắt đầu tại `x0`, và chuỗi nhãn
- bảng điểm dừng mang thông tin phân giải và số lần trúng 1, 3, 1, 2, 1, 1, 1
- điểm quan sát dài 4 byte kiểu modify tại `x0 + 4`, trúng một lần với giá trị cũ 250 và giá trị mới 255, và báo bốn chỗ phần cứng
- bản ghi phiên `-O2` có không lần dừng nào, ba điểm dừng phân giải được với không lần trúng, không điểm quan sát, và một lỗi cho mỗi `continue` thừa
- việc khởi chạy trong hộp cát thất bại trước mọi lần dừng với lỗi bám vào
- phép đi vòng core giữ dấu vết ngược và `balance` = 250 và mất chuỗi phía sau `label`
- API Python đọc năm trường, kích thước 32, và các khoảng hàm mà không cần tiến trình
- một bản ghi phiên x86-64 viết tay phân tích được với `rdi`, `rsi` và `rip`
- mọi khẳng định được xác nhận ở `-O0` với 5, 11, 3, 2, 1, 1, 1, 1 bản ghi
- bằng chứng nhánh nêu giá trị, điều kiện và cạnh
- bằng chứng độ lệch trường giải mã các từ qua bố cục DWARF
- bằng chứng lưu trữ và bước mang giá trị cũ và mới và ba số dư của các dòng
- lần chạy `-O2` bác bỏ các cạnh gọi và để các khẳng định khác not-observed
- một giá trị thanh ghi bị sửa bị bác bỏ, một lần trúng điểm quan sát bị xóa là not-observed, và refuted thắng trong bản tổng hợp
- bảng lệnh có dạng gdb và lldb cho mọi dòng, và bảng phần cứng nêu bốn thanh ghi gỡ lỗi x86
- bản demo liệt kê các công cụ vắng mặt thay vì thất bại, và chế độ live báo tên công cụ thiếu
- dữ liệu hình đến từ cả hai phiên và mô-đun site nhúng cùng dữ liệu

## Các kiểu thất bại trong sản xuất

| Thất bại | Báo cáo yếu nói gì | Khung điều khiển phải chứng minh gì |
|---|---|---|
| Điểm dừng phân giải được với không lần trúng | "hàm chạy" hoặc "hàm là mã chết" | một lần chạy đầy đủ với trạng thái thoát, số lần trúng, và phán quyết `refuted` chỉ cho cạnh gọi |
| Đọc thanh ghi tại sai lần dừng | "`x1` = 5 bên trong `classify`" | chỉ so sánh các đối số được khai báo tại lần dừng lối vào |
| Đọc cấu trúc không có độ lệch | một cột các từ thập lục phân | mỗi từ được ánh xạ tới một `DW_AT_data_member_location` và so sánh với `frame variable` |
| Chấm nhánh từ ký hiệu gợi nhớ | "`tbz` nghĩa là được đi khi âm" | vị từ đã dịch từ mã hóa và lần dừng tại đích kế tiếp |
| Điểm quan sát trên biến cục bộ sống trong thanh ghi | "không có lần ghi nào xảy ra" | điểm quan sát được đặt trên một địa chỉ và đã trúng, hoặc bản ghi là `not-observed` |
| Điểm dừng auto-continue | một bản ghi phiên sạch không có lần dừng | điểm dừng thường, một hook dừng, và một ngân sách continue |
| Điểm dừng địa chỉ không có mô-đun | `unresolved, hit count = 0` | `-s MODULE` để địa chỉ trong bản liệt kê phân giải thành địa chỉ nạp |
| Lỗi lệnh đầu kết thúc chế độ hàng loạt | không `breakpoint list` ở cuối | `interpreter.stop-command-source-on-error false` |
| Core kiểu stack được đọc như toàn bộ bộ nhớ | `label = ""` được báo là giá trị của chương trình | kiểu core, con trỏ, và phân đoạn nó trỏ tới |
| Shell trong hộp cát | "lldb bị hỏng" | `attach failed ((os/kern) invalid address)` được ghi là một sự thật về môi trường |
| Tiến trình đích bị hardened không có `get-task-allow` | "macOS cấm gỡ lỗi" | hai điều kiện từ quy tắc của Apple, và ký lại tệp nhị phân của chính bạn |
| Bản ghi phiên bị bỏ sau khi chấm điểm | phán quyết không có nguồn | tệp bản ghi phiên, dòng lệnh của nó, và phiên bản trình gỡ lỗi |

## Quy tắc vận hành

Lập kế hoạch các lần dừng từ bản liệt kê, chạy một lần ở chế độ hàng loạt, giữ bản ghi phiên, và chấm điểm từng khẳng định tĩnh tại mọi lần dừng có thể kiểm tra nó. Chỉ viết confirmed hoặc refuted từ một lần dừng, viết not-observed cùng số lần trúng và lý do, và không bao giờ để một điểm dừng phân giải được thay thế cho một lần chạy. Chỉ gỡ lỗi các bản dựng bạn đã tạo.

## Đọc thêm

- [Hướng dẫn LLDB: ngữ pháp lệnh, điểm dừng, điểm quan sát, hook dừng](https://lldb.llvm.org/use/tutorial.html)
- [Trang hướng dẫn lldb(1): --batch, --one-line, --source, --core](https://lldb.llvm.org/man/lldb.html)
- [Bảng lệnh GDB sang LLDB](https://lldb.llvm.org/use/map.html)
- [Tham chiếu Python của LLDB: SBTarget, SBFrame, SBValue, và trình thông dịch nhúng](https://lldb.llvm.org/use/python-reference.html)
- [Ghi chú LLDB: bản dựng Python mà lldb liên kết](https://lldb.llvm.org/resources/caveats.html)
- [Bản phát hành LLVM 23.1.3](https://github.com/llvm/llvm-project/releases/tag/llvmorg-23.1.3)
- [Thông báo phát hành GDB 18.1, 2026-09-25](https://sourceware.org/pipermail/gdb-announce/2026/000150.html)
- [Hướng dẫn GDB: Process Record and Replay](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Process-Record-and-Replay.html)
- [Hướng dẫn GDB: Gỡ lỗi mã đã tối ưu hóa](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Optimized-Code.html)
- [Wiki GDB: Quyền trên Darwin, ký mã cho trình gỡ lỗi](https://sourceware.org/gdb/wiki/PermissionsDarwin)
- [gdb-patches: Loạt hỗ trợ AArch64-Darwin đầu tiên, tháng 10 năm 2025](https://sourceware.org/pipermail/gdb-patches/2025-October/222196.html)
- [Pull request công thức gdb của Homebrew thêm bản dựng arm64](https://github.com/Homebrew/homebrew-core/pull/209753)
- [ptrace(2), trang hướng dẫn Linux](https://man7.org/linux/man-pages/man2/ptrace.2.html)
- [lldb debugserver MachTask.mm: task_for_pid và task_set_exception_ports](https://github.com/llvm/llvm-project/blob/main/lldb/tools/debugserver/source/MacOSX/MachTask.mm)
- [Intel SDM Tập 2: INT n, INTO, INT3, INT1](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Intel SDM Tập 3: các thanh ghi gỡ lỗi DR0 đến DR7 (Debug, Branch Profile, TSC, and Resource Monitoring Features)](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Arm A64 ISA: BRK, lệnh điểm dừng](https://developer.arm.com/documentation/ddi0602/latest/Base-Instructions/BRK--Breakpoint-instruction-)
- [Arm A64 ISA: TBZ, kiểm tra bit và rẽ nhánh nếu bằng không](https://developer.arm.com/documentation/ddi0602/latest/Base-Instructions/TBZ--Test-bit-and-branch-if-zero-)
- [Arm Architecture Reference Manual, D2.9 Ngoại lệ điểm quan sát](https://developer.arm.com/documentation/ddi0487/latest/)
- [Apple ld(1): -adhoc_codesign](https://keith.github.io/xcode-man-pages/ld.1.html)
- [Apple ld64 LinkEdit.hpp: CS_LINKER_SIGNED](https://github.com/apple-oss-distributions/ld64/blob/59a99ab60399c5e6c49e6945a9e1049c42b71135/src/ld/LinkEdit.hpp)
- [Apple: Debugging Tool Entitlement, com.apple.security.cs.debugger](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.debugger)
- [Apple: Hardened Runtime](https://developer.apple.com/documentation/security/hardened-runtime)
- [Apple: Giải quyết các vấn đề công chứng phổ biến, quyền get-task-allow](https://developer.apple.com/documentation/security/resolving-common-notarization-issues)
- [Apple: Tắt và bật System Integrity Protection](https://developer.apple.com/documentation/security/disabling-and-enabling-system-integrity-protection)
- [Diễn đàn Apple Developer: debugserver có thể không lấy được cổng tác vụ của tiến trình hardened](https://developer.apple.com/forums/thread/127544)
- [Apple DevToolsSecurity(8)](https://keith.github.io/xcode-man-pages/DevToolsSecurity.8.html)
- [Apple core(5)](https://keith.github.io/xcode-man-pages/core.5.html)
- [Apple Technical Note TN2124: Mac OS X Debugging Magic, core dumps](https://developer.apple.com/library/archive/technotes/tn2124/_index.html)
- [Văn bản trợ giúp `process save-core` của lldb](https://github.com/llvm/llvm-project/pull/143126)
- [core(5), trang hướng dẫn Linux](https://man7.org/linux/man-pages/man5/core.5.html)
- [coredumpctl(1)](https://man7.org/linux/man-pages/man1/coredumpctl.1.html)
- [Apple dtrace(1)](https://keith.github.io/xcode-man-pages/dtrace.1.html)
- [Apple dtruss(1m)](https://keith.github.io/xcode-man-pages/dtruss.1m.html)
- [Các bản phát hành strace](https://github.com/strace/strace/releases)
- [ltrace](https://ltrace.org/)
- [bpftrace CHANGELOG](https://github.com/bpftrace/bpftrace/blob/master/CHANGELOG.md)
- [Dự án rr](https://rr-project.org/)
- [Bản phát hành rr 5.9.0](https://github.com/rr-debugger/rr/releases/tag/5.9.0)
- [Wiki rr: Building And Installing, yêu cầu phần cứng và máy ảo](https://github.com/rr-debugger/rr/wiki/Building-And-Installing)
- [Clang UndefinedBehaviorSanitizer](https://clang.llvm.org/docs/UndefinedBehaviorSanitizer.html)
- [Bản nháp làm việc ISO/IEC 9899:2024 N3220, mục 3.5 hành vi không xác định](https://www.open-std.org/jtc1/sc22/wg14/www/docs/n3220.pdf)
- [DWARF Debugging Information Format Version 5](https://dwarfstd.org/doc/DWARF5.pdf)
- [Procedure Call Standard for the Arm 64-bit Architecture (AAPCS64)](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement](https://gitlab.com/x86-psABIs/x86-64-ABI)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/recovering-data-and-types) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/bytecode-and-managed-formats)
