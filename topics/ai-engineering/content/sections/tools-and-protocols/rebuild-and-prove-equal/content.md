---
schema: 1
id: rebuild-and-prove-equal
legacyId: phase-13-tools-and-protocols/36-rebuild-and-prove-equal
title: "Dựng lại và chứng minh tương đương: Kiểm thử vi phân, so sánh byte, và
  vòng bằng chứng"
order: 36
numLabel: "36"
durationMin: 110
type: Xây dựng
language: Python, C
prereq: Phase 13 · 34 (nâng lên dạng mã giả), Phase 13 · 35 (bằng chứng, độ tin
  cậy, và các ẩn số)
summary: Vượt qua các bài kiểm thử của bạn chỉ chứng minh sự đồng thuận trên các
  bài kiểm thử của bạn, nên muốn tương đương thì cần một lưới đầu vào chạm tới
  mọi biên và các byte khớp nhau sau khi che trường relocation.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/36-rebuild-and-prove-equal/docs/en.md
---

## Mục tiêu học tập

- Viết bản dựng lại từ bản liệt kê lệnh (listing) và ghi rõ bản ghi bằng chứng mà nó lấy từ đó.
- Dựng một lưới đầu vào với một lớp cho mỗi mối nguy: rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* số 0, giá trị âm, phép chia cắt cụt, tràn 32 bit, và bẫy chia.
- Chạy bản gốc và bản dựng lại trong cùng một chương trình và ghi lại mọi ô, kể cả một bẫy.
- Biên dịch lại bản dựng lại với đúng cờ biên dịch của bản gốc rồi so sánh byte của hàm sau khi che các trường relocation.
- Đọc các hằng số mà relocation trỏ tới và so sánh chúng, để một hằng số nguyên văn sai không thể lọt qua.
- Điều khiển máy chủ MCP của rea từ một client stdio nhỏ và ghi lại từng bước cùng id bằng chứng của nó.
- Tạo một bản ghi chứng minh đóng khi lỗi (fail-closed) có id là một hash trên các khẳng định và liên kết bằng chứng của nó.

## Vấn đề

Bạn đã nhờ rea lấy hồ sơ hàm của `percent_change` trong fixture `ledger-x86_64-O1.o` của chúng ta. Ghidra 12.1.4 trả về mã giả, và tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đã viết C sau đây từ đó:

```c
int percent_change(int before, int after) {
    if (before == 0) return 0;
    return (int)(((long)after - before) * 100 / before);
}
```

Bốn bài kiểm thử đều qua: `(100, 150)` cho 50, `(200, 100)` cho -50, `(0, 5)` cho 0, `(50, 100)` cho 100. Tác nhân cũng dựng lại `grade` thành bốn câu lệnh `if` với các ngưỡng 90, 80, 70 và 60. Sáu bài kiểm thử nữa qua. Báo cáo nói "đã xác minh".

Báo cáo đó không trả lời được câu hỏi nào trong số này:

- Bản gốc trả về gì khi `(after - before) * 100` không vừa trong 32 bit?
- Bản gốc trả về gì với điểm số 110?
- Bản dựng lại có biên dịch ra đúng 16 byte như bản gốc không?
- Khi hai hàm đã biên dịch có cùng các byte, các relocation của chúng có trỏ tới cùng hằng số không?
- Bản dựng lại đến từ bản ghi bằng chứng nào, và tác nhân đã đọc bản liệt kê lệnh hay đọc mã giả?
- Bản chứng minh nhận trạng thái gì trên một máy chủ không có trình biên dịch C?

Mọi mục tiêu trong bài này đều là chương trình do chúng ta viết và biên dịch. Các quy tắc về phạm vi và luật từ bài 32 vẫn áp dụng nguyên vẹn.

![Sơ đồ minh họa](assets/re-36-prove-equal.png)

## Bằng chứng nói gì

Vòng lặp tác nhân trong `code/main.py` thực hiện sáu lời gọi tới rea 6.5.0 qua stdio. Lần chạy được ghi lại là `code/fixtures/runs/agent-run.json`. Máy chủ trả lời `initialize` với phiên bản giao thức `2025-11-25`. Ba lời gọi trả về các bản ghi Evidence:

| Bước | Công cụ | Thời gian | Id bằng chứng |
|---|---|---|---|
| 2 | `analyze_function percent_change` | 6.31 s | `ev_e88b10dc0c6400e51bb6f7fdc3eaea8d2c97cc02463f0db3e6afeefc273197cd` |
| 3 | `analyze_function grade` | 0.02 s | `ev_67b6d3f992eaf49a2e16de084b6ebfdd9884e8c5c7f75e175b7bb20f4f748ce1` |
| 4 | `read_bytes 0x1000b4, 20` | 0.00 s | `ev_c26146cfedf4c1ee146d8ff00cfa9a5d3f5335bdd9c97ccf4e1af5f6ea3ed6bc` |

Lời gọi đầu tiên phải chịu chi phí nhập và phân tích tự động của Ghidra. Mỗi bản ghi mang `confidence: "observed"`, `authority: "shipped-artifact"`, và SHA-256 của đối tượng, `9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f`. Ghidra nạp đối tượng di động (relocatable object) với `.text` tại `0x100000`, nên `percent_change` nằm ở `0x100000` và `grade` ở `0x100010`.

Mã giả của `percent_change` là nơi `long` xuất hiện:

```c
undefined1  [16] percent_change(int param_1,int param_2,ulong param_3)
{
  long lVar1;
  undefined1 auVar3 [16];
  if (param_1 != 0) {
    lVar1 = (long)((param_2 - param_1) * 100);
    auVar3._0_8_ = lVar1 / (long)param_1 & 0xffffffff;
    auVar3._8_8_ = lVar1 % (long)param_1 & 0xffffffff;
    return auVar3;
  }
  ...
}
```

Trình dịch ngược thấy `cltd` và `idivl` ghi vào cả `edx` lẫn `eax` nên mô hình hóa một giá trị trả về 16 byte với phép chia 64 bit. Bản liệt kê lệnh trong cùng bản ghi nói một điều đơn giản hơn:

```
0x100000: TEST EDI, EDI
0x100002: JZ 0x0010000d
0x100004: SUB ESI, EDI
0x100006: IMUL EAX, ESI, 0x64
0x100009: CDQ
0x10000a: IDIV EDI
0x10000c: RET
0x10000d: XOR EAX, EAX
0x10000f: RET
```

Mọi phép toán đều rộng 32 bit. `IMUL EAX, ESI, 0x64` nhân trong 32 bit và giữ nửa thấp. `CDQ` mở rộng dấu `eax` sang `edx`, còn `IDIV EDI` chia cặp 64 bit cho một số chia 32 bit. Một bản dựng lại theo sát bản liệt kê lệnh là `100 * (after - before) / before` trong kiểu `int`.

Bản ghi `grade` có hình dạng tương tự. Mã giả nêu một bảng, `*(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4)`, và một biểu thức mặc định không đọc được dựng từ `0x66666667`. Bản liệt kê lệnh biểu diễn phép chia cho 10 dưới dạng `IMUL RAX, RAX, 0x66666667`, `SAR RCX, 0x22`, `SHR RAX, 0x3f`, `ADD ECX, EAX`. Sau đó `ADD ECX, -0x6`, `CMP ECX, 0x4`, và `JA` giữ lại các hàng chục từ 6 tới 10. `XOR EAX, EAX` trước phép so sánh là giá trị mặc định 0. `LEA RCX, [0x1000b4]` và `MOV EAX, dword ptr [RCX + RAX*0x4]` đọc một bảng gồm năm mục 4 byte.

Bước 4 đọc 20 byte đó: `01000000 02000000 03000000 04000000 04000000`. Bảng là `1, 2, 3, 4, 4` cho các hàng chục 6, 7, 8, 9, 10. Đó chính là `switch` trong `ledger.c`, với `case 10` và `case 9` dùng chung giá trị 4.

Cả hai chứng minh trong các trang bằng chứng của chính rea đều bắt đầu từ bản liệt kê lệnh và từ `read_bytes` các hằng số. Mã giả đầu tiên của DX-Ball là `FUN_00406400(void)` không có đầu vào ngăn xếp, và khung nhìn lệnh đã sửa điều đó. Hãy đọc bản liệt kê lệnh trước. Trích dẫn id bản ghi, rồi mới viết C.

## Viết các ứng viên

Thư mục `code/fixtures/candidates/` chứa tám bản dựng lại, mỗi hàm một tệp. Bốn bản theo sát bản liệt kê lệnh hoặc biên dịch ra cùng mã. Bốn bản nghe có lý nhưng sai, hoặc sai theo cách mà một bài kiểm thử viết tay phát hiện ra.

| Tệp | Nguồn | Nó làm gì |
|---|---|---|
| `percent_change_mul_first.c` | `100 * (after - before) / before` | bản liệt kê lệnh viết bằng C |
| `percent_change_split.c` | `(after * 100 - before * 100) / before` | văn bản khác, cùng byte sau khi clang gộp |
| `percent_change_wide.c` | `(int)(((long)after - before) * 100 / before)` | `long` của mã giả, chia trước khi bị tràn |
| `percent_change_div_first.c` | `(after - before) / before * 100` | chia trước nên cách làm tròn khác |
| `grade_switch.c` | `switch (score / 10)` với năm case | mã nguồn gốc |
| `grade_table.c` | `unsigned slot = score / 10 - 6; slot < 5 ? points[slot] : 0` | bản liệt kê lệnh viết bằng C |
| `grade_thresholds.c` | `if (score >= 90) return 4; ...` | không có cận trên cho dải cao nhất |
| `grade_case10_wrong.c` | `case 10: return 3;` | sai một mục trong bảng |

Mỗi tệp biên dịch bằng lệnh của fixture, `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c`. Các đối tượng đã biên dịch được commit cạnh mã nguồn để các bài kiểm thử có thể chạy trên một máy chủ không có clang.

## Nhánh thứ nhất: Thực thi và so sánh

Định nghĩa kiểm thử vi phân của McKeeman năm 1998 cần "hai hay nhiều hệ thống so sánh được" được cung cấp "các ca kiểm thử sinh tự động", và coi một kết quả khác biệt, một lần treo, hay một lần sập là ứng viên lỗi. Ông gọi tên phần khó: "Vấn đề xấu xí nhất trong kiểm thử là đánh giá kết quả của một bài kiểm thử." Ở đây hàm gốc chính là hệ tiên tri (oracle). Chúng ta không cần biết đáp án đúng. Chúng ta cần bản gốc và bản dựng lại không bất đồng ở bất kỳ đâu trên một lưới chạm tới mọi mối nguy.

### Thiết kế lưới

`input_grid()` trong `code/main.py` dựng 92 ô. Với `percent_change`, nó lấy mọi cặp từ mười giá trị `before` và bảy giá trị `after`:

```
before: 0, 1, -1, 3, -3, 7, 100, -100, 2147483647, -2147483648
after:  0, 5, -5, 105, 536870911, 2147483647, -2147483648
```

Với `grade`, nó lấy 22 điểm số: cả hai phía của mỗi biên dải, các số âm, 0, 110, và hai giới hạn của `int`. `classify()` gắn thẻ cho từng ô. Tràn có 32 ô, âm 17, biên 14, thường 12, và rào chắn số 0 có 7. Cắt cụt âm có 5, làm tròn có 2, vượt ra ngoài switch có 2, và bẫy có 1.

Mỗi lớp tồn tại vì một lý do. Các ô rào chắn số 0 kiểm tra nhánh `TEST EDI, EDI`. Các ô âm kiểm tra phép chia cắt cụt: C và `idiv` làm tròn về phía 0, nên `-9 / 10` là 0 còn `-10 / 10` là -1. Các ô làm tròn kiểm tra rằng phép nhân diễn ra trước phép chia, nên `(105 - 100) * 100 / 100` là 5 chứ không phải 0. Các ô tràn làm cho `(after - before) * 100` vượt quá 32 bit. Ô bẫy duy nhất làm cho tích sau khi tràn bằng `INT_MIN` với `before` bằng -1.

Yang, Chen, Eide, và Regehr đã xây dựng Csmith để sinh ra các chương trình không có hành vi không xác định. Một sự bất đồng với hệ tiên tri trên hành vi không xác định là nhiễu và không bao giờ là báo lỗi. Tràn có dấu là hành vi không xác định trong C. Hệ tiên tri của chúng ta là một đối tượng đã biên dịch với một hành vi cố định duy nhất, nên các ô tràn vẫn nằm trong phạm vi xét. Bài học là phải biết ô nào dựa vào tiêu chuẩn và ô nào dựa vào các byte đã biên dịch.

### Trình điều khiển và bẫy

`code/driver.c` đọc mỗi dòng một ô từ stdin và in ra đầu vào, kết quả của bản gốc, và kết quả của bản dựng lại. `build_harness()` biên dịch ứng viên với `-Dpercent_change=cand_percent_change -Dgrade=cand_grade`, nên cả hai phiên bản được liên kết vào cùng một chương trình dưới các tên khác nhau. Trên một máy chủ Linux x86-64, bản gốc chính là đối tượng fixture. Trên bất kỳ máy chủ nào khác, nó là `ledger.c` được biên dịch cục bộ, và báo cáo ghi `original_kind: fixture-source`.

Trình điều khiển cài một trình xử lý `SIGFPE` bằng `sigsetjmp` và `siglongjmp`. Với `before = -1` và `after = 536870911`, hiệu là 536870912 và tích 32 bit bị tràn về -2147483648. Trên x86-64, `idiv` với số bị chia đó và số chia -1 làm dấy lên ngoại lệ lỗi chia. Thương số không vừa trong 32 bit (Intel SDM Tập 2, IDIV). Trình xử lý chuyển điều đó thành giá trị được ghi `trap`.

Trên AArch64, `sdiv` không bẫy và trả về -2147483648 cho cùng các toán hạng. Lần chạy của chúng ta trên một máy Mac arm64 đã ghi lại đúng giá trị đó. Hệ tiên tri phụ thuộc vào kiến trúc, và báo cáo nói rõ kiến trúc nào đã chạy.

### Kết quả

`prove_behaviour(PLAUSIBLE)` dựng bản dựng lại dùng `long` và bản dựng lại dùng ngưỡng. Mười ca ngây thơ đều qua. Lưới thất bại ở 28 ô:

| Hàm | Đầu vào | Lớp | Bản gốc | Bản dựng lại |
|---|---|---|---|---|
| `percent_change` | 3, 2147483647 | tràn | -133 | -1431655899 |
| `percent_change` | 100, 2147483647 | tràn | -101 | 2147483547 |
| `percent_change` | 2147483647, 5 | tràn | 0 | -99 |
| `grade` | 110 | vượt ra ngoài switch | 0 | 4 |
| `grade` | 2147483647 | vượt ra ngoài switch | 0 | 4 |

Toàn bộ 26 lỗi của `percent_change` đều là các ô tràn với `|before| > 1`. Với `before` bằng 1 hoặc -1, thương số 64 bit cắt cụt trở lại đúng giá trị đã tràn, nên các ô đó khớp một cách tình cờ. Bản `grade` dùng ngưỡng thất bại bởi switch gốc không có case nào cho hàng chục từ 11 trở lên, còn `110 / 10` là 11.

`prove_behaviour(EQUAL)` dựng `percent_change_mul_first.c` và `grade_switch.c`. Toàn bộ 92 ô khớp. `percent_change_div_first.c` trượt hai trong bốn ca ngây thơ, đó chính là một ca mà một bài kiểm thử viết tay có phát hiện ra.

`oracle_disagreements()` kiểm tra một điều thứ hai. `percent_change_model()` và `grade_model()` là các mô hình Python của bản liệt kê lệnh, với `wrap32()` cho phép nhân 32 bit và `idiv32()` cho quy tắc kiến trúc. Báo cáo so sánh mô hình với bản gốc quan sát được trên mọi ô. Không có bất đồng nào nghĩa là mô hình và tệp nhị phân khớp nhau trên mọi ô. Mô hình là bằng chứng dẫn xuất còn lần chạy là bằng chứng quan sát. Báo cáo giữ chúng trong các trường riêng.

## Nhánh thứ hai: Biên dịch lại và so sánh

Hành vi trên một lưới là nhánh thứ nhất. Nhánh thứ hai hỏi liệu bản dựng lại, được biên dịch bằng cùng trình biên dịch và cùng cờ, có sinh ra cùng các byte không. Dự án DX-Ball báo cáo "63 byte khớp" cho hàm trợ giúp của nó. Dự án TH04 báo cáo một khớp 2.139 byte. Mỗi dự án đều dùng trình biên dịch của thời kỳ của nó. Bản thân rea không làm được việc này. `compare_functions` của nó so sánh dòng văn bản của nhà cung cấp theo kiểu diff và đính kèm giới hạn "Assembly is opaque provider text; relocation normalization is unavailable."

### Đọc đối tượng

`ElfObject` trong `code/main.py` đọc một đối tượng di động ELF64 bằng `struct.unpack_from`. Nó kiểm tra magic, lớp 64 bit, dữ liệu little-endian, `e_machine` 62, và `e_type` 1. Sau đó nó duyệt các header section, bảng chuỗi, `.symtab`, và mọi section `.rela`. Trong fixture, `percent_change` bắt đầu ở offset 0 của `.text` với kích thước 16 và `grade` ở `0x10` với kích thước 46. `total` bắt đầu ở `0x40` với kích thước 31 và `grade_label` ở `0x60` với kích thước 63.

16 byte của `percent_change` là `85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3`. Hàm này không có relocation. `grade` có một: offset `0x26` bên trong hàm, kiểu `R_X86_64_PC32`, ký hiệu `.rodata`, addend `0x10`. Nó thuộc về lệnh `leaq` dài 7 byte ở offset `0x23`, với bốn byte cuối là trường displacement.

### Che trước, rồi so sánh các bản ghi

Trong một đối tượng RELA, addend nằm trong bản ghi relocation, và bốn byte của trường bằng 0. Ứng viên `grade_switch.o` cũng có 0 ở đó. Một phép so sánh byte thông thường sẽ qua trong khi hai relocation lại trỏ tới hai nơi khác nhau. `mask_relocations()` dù sao cũng đặt trường về 0 ở cả hai phía, nên cùng phương pháp đó còn đúng với đối tượng REL và với Mach-O, nơi trường mang addend.

Sau đó `prove_bytes()` so sánh các bản ghi relocation theo offset, kiểu, và section đích. Bản gốc nói `.rodata+0x10` còn ứng viên nói `.rodata-0x4`. Addend khác nhau bởi đối tượng ứng viên không có bảng `labels.rel` nằm trước bảng switch của nó. Addend khác nghĩa là offset khác, không phải hàm khác.

### Đọc các hằng số mà relocation trỏ tới

Với một trường PC-relative kết thúc lệnh, CPU cộng địa chỉ của lệnh kế tiếp, nên đích là ký hiệu cộng addend cộng 4. Ở bản gốc đó là `.rodata+0x14`, còn ở ứng viên là `.rodata+0x0`. `read_table()` đọc năm mục 4 byte tại đó. Cả hai đều chứa `1, 2, 3, 4, 4`.

Số lượng năm đến từ bản liệt kê lệnh: `CMP ECX, 0x4` kèm `JA` cho phép các chỉ số 0 tới 4, còn `[RCX + RAX*0x4]` đọc 4 byte cho mỗi chỉ số. `CLAIMS` trong `code/main.py` ghi lại hình dạng đó cho `grade` và ghi không có relocation nào cho `percent_change`.

Bước này tồn tại nhờ một lỗi mà dự án TH08 đã ghi lại. Phép so sánh cũ của nó "phát lại địa chỉ đích vào trường relocation của lệnh, rồi so sánh các byte lệnh mà không kiểm tra dữ liệu hằng số thực (floating-literal) tại địa chỉ đó. Do đó nguồn `0.0` có thể trông như khớp chính xác với đích `128.0`." Bản sửa đã kiểm toán 1.548 tham chiếu hằng số thực và sửa thêm mười hai. `grade_case10_wrong.c` là phiên bản của chúng ta cho lỗi đó. 46 byte mã của nó bằng bản gốc, bản ghi relocation của nó có cùng hình dạng, và bảng của nó là `1, 2, 3, 4, 3`. Chỉ có phép kiểm tra hằng số làm nó thất bại.

### Kết quả

| Ứng viên | Kích thước | Byte sau che | Bản ghi relocation | Bảng | Trạng thái |
|---|---|---|---|---|---|
| `percent_change_mul_first` | 16 vs 16 | bằng nhau | không có | không có | pass |
| `percent_change_split` | 16 vs 16 | bằng nhau | không có | không có | pass |
| `percent_change_wide` | 16 vs 26 | kích thước khác | không có | không có | fail |
| `percent_change_div_first` | 16 vs 18 | kích thước khác | không có | không có | fail |
| `grade_switch` | 46 vs 46 | bằng nhau | cùng hình dạng | cả hai đều `1,2,3,4,4` | pass |
| `grade_table` | 46 vs 46 | bằng nhau | cùng hình dạng | cả hai đều `1,2,3,4,4` | pass |
| `grade_thresholds` | 46 vs 39 | kích thước khác | 1 vs 0 | không có | fail |
| `grade_case10_wrong` | 46 vs 46 | bằng nhau | cùng hình dạng | `1,2,3,4,4` vs `1,2,3,4,3` | fail |

Có hai kết quả đáng xem lại. `percent_change_split.c` có văn bản nguồn khác nhưng byte giống hệt, bởi clang coi tràn có dấu là hành vi không xác định và gộp `after * 100 - before * 100` thành một phép nhân. `grade_table.c` cũng khớp từng byte, nên trình biên dịch đã đi tới cùng bảng từ một chỉ số mảng và từ một `switch`. Một khớp byte chứng minh rằng trình biên dịch này, với các cờ này, đã sinh ra cùng mã từ ứng viên. Nó không chứng minh ứng viên chính là văn bản nguồn gốc.

Kích thước là một chẩn đoán chứ không phải tiêu chí chấp nhận. Các trang bằng chứng của rea ghi một ứng viên dài 1.825 byte có đúng độ dài nhưng 467 byte khác biệt. Bản dựng lại `wide` dài 26 byte vì `movslq`, `imulq`, `cqto`, và `idivq` đã thay thế các dạng 32 bit. Bản liệt kê lệnh đã cho chúng ta biết độ rộng trước khi biên dịch bất cứ thứ gì.

## Vòng lặp tác nhân qua rea

Sáu mươi lăm công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* MCP của rea không có lệnh CLI, và `verify_reconstruction` là một trong số đó. `McpStdioClient` trong `code/main.py` là client nhỏ nhất chạm tới được chúng. Nó khởi động `npx -y rea-agents@6.5.0 mcp`, ghi mỗi dòng một yêu cầu JSON-RPC vào stdin, và đọc mỗi dòng một đối tượng JSON từ stdout trên một luồng. Nó gửi `initialize` với phiên bản giao thức `2025-11-25`, rồi `notifications/initialized`, rồi `tools/call`. Hạn chót mặc định cho mỗi lời gọi là 330 s, đúng con số rea cho phép cho một lần khởi động nguội Ghidra.

`agent_loop()` thực hiện sáu lời gọi và ghi lại từng lời gọi:

```json
{
  "step": 2,
  "tool": "analyze_function",
  "arguments": {"procedure": "percent_change"},
  "seconds": 6.31,
  "is_error": false,
  "evidence_id": "ev_e88b10dc0c6400e51bb6f7fdc3eaea8d2c97cc02463f0db3e6afeefc273197cd",
  "confidence": "observed",
  "authority": "shipped-artifact",
  "limitations": ["Resolved reference metadata identifies computed, indirect, external, call, jump, and data edges; unresolved targetless flows remain unknown, and function classifications distinguish thunks and externals.", "..."],
  "result_sha256": "..."
}
```

Các bản ghi Evidence đầy đủ được lưu dưới các id của chúng trong cùng tệp. Mã giả và bản liệt kê lệnh mà bản dựng lại đến từ đó là một phần của fixture. `table_address()` tìm toán hạng `LEA` trong bản liệt kê lệnh của `grade` rồi đưa nó vào `read_bytes`. `open_binary`, `get_evidence_bundle`, và `close_binary` không trả về bản ghi Evidence nào và được ghi với id null.

`run_agent(live=True)` điều khiển rea khi `npx` có trên PATH và `GHIDRA_INSTALL_DIR` trỏ tới một thư mục. Nếu không thì nó phát lại fixture và nói rõ điều đó trên stderr. Các bài kiểm thử đi xa hơn một bước. `code/tests/fake_rea_server.py` là một máy chủ thay thế trả lời mỗi `tools/call` bằng bản ghi đã lưu cho cùng công cụ và đối số. Client và vòng lặp chạy với nó trong mọi lần chạy kiểm thử, không cần cài rea, Ghidra, hay Java.

### Trình xác minh của rea nói được và không nói được gì

`verify_reconstruction` của rea nhận các khẳng định trỏ tới bằng chứng so sánh và trả về pass, fail, hoặc unknown cho từng khẳng định. Giới hạn cố định của nó ghi "Pass means every declared claim passed; it does not establish global implementation equivalence." Một khẳng định về một hàm so sánh văn bản của nhà cung cấp từ `compare_functions`. Một khẳng định về hành vi so sánh hai bản ghi tiến trình đã lưu từ `compare_process_captures`. Khi một bản ghi nguồn có độ bao phủ lời gọi chưa đầy đủ, một khẳng định về các lời gọi là `unknown`. Không có gì trong rea biên dịch một hàm đã dựng lại hay chạy nó trên lưới đầu vào của bạn. Hai nhánh trong bài này là phần mà rea để lại cho bạn.

Sổ nghĩa vụ của rea mong đợi một bản ghi chứng minh với `predicate_type: "rea.reconstruction-proof"`, `operation: "verify_reconstruction_obligations"`, `confidence: "observed"`, và `normalized_result.passed === true`. Không có công cụ công khai nào của rea phát ra bản ghi đó. `build_proof()` trong `code/main.py` tạo ra nó:

```json
{
  "predicate_type": "rea.reconstruction-proof",
  "operation": "verify_reconstruction_obligations",
  "confidence": "observed",
  "authority": "controlled-replay",
  "normalized_result": {
    "passed": true,
    "status": "pass",
    "claims": [
      {"claim_id": "percent_change.behaviour", "kind": "behavioral", "status": "pass", "evidence_ids": ["ev_e88b10dc..."]},
      {"claim_id": "grade.behaviour", "kind": "behavioral", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]},
      {"claim_id": "percent_change.bytes", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_e88b10dc..."]},
      {"claim_id": "grade.bytes", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]},
      {"claim_id": "grade.referenced-constants", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]}
    ]
  },
  "evidence_links": ["ev_e88b10dc...", "ev_67b6d3f9..."],
  "evidence_id": "ev_..."
}
```

Id là `ev_` cộng SHA-256 của bản ghi không có id, trên JSON gọn với khóa đã sắp xếp. `aggregate()` đóng khi lỗi: `fail` thắng, rồi tới `unknown`, và một danh sách khẳng định rỗng là `unknown`. Trên một máy chủ không có trình biên dịch C, hai khẳng định hành vi là `unknown`, nên bản ghi nói `unknown` ngay cả khi cả hai khẳng định byte đều qua. `authority` là `controlled-replay`, bởi chứng minh đến từ khung điều khiển của chính chúng ta chứ không chỉ từ tệp đối tượng.

## Nghiên cứu nói gì

Liu, Raff, và Micinski đã đo tám hệ dịch ngược trong chín cấu hình vào năm 2026. Các ứng viên vượt mọi bài kiểm thử mà bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* bao gồm vẫn phân kỳ trên các đầu vào bị fuzz. Tỷ lệ là 4,9 phần trăm nói chung và lên tới 13 phần trăm với một hệ. Trên 300 hàm thư viện GitHub và 287 hàm dựa trên CVE, mô hình tinh chỉnh mạnh nhất nâng tỷ lệ dựng được của Ghidra từ 75 phần trăm lên 90 phần trăm. Trên cùng các hàm đó, tỷ lệ khớp hành vi giảm từ 74 phần trăm xuống 62 phần trăm. Họ truy được nguyên nhân tới các trường, kiểu, hàm được gọi, và rào chắn được bịa ra thay thế những ẩn số nhìn thấy mà một trình dịch ngược truyền thống để lại.

`percent_change_wide.c` của chúng ta là một trong những kiểu bị bịa ra đó. Mã giả đưa ra một `long`, bản dựng lại giữ nó, và kết quả biên dịch được, qua mười bài kiểm thử, rồi trượt 26 ô tràn. Bản dựng lại `grade` dùng ngưỡng là một rào chắn bị bịa ra. Cả hai sẽ được tính là thực thi lại được theo thước đo LLM4Decompile, vốn biên dịch lại đầu ra và chạy các khẳng định của bộ đánh giá chuẩn. Mã giả C của chính Ghidra qua 20,12 phần trăm các khẳng định đó trên HumanEval-Decompile.

DecompileBench đã đo 23.400 hàm từ 130 chương trình thực. Nó thấy các phương pháp LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thấp hơn các trình dịch ngược công nghiệp 52,2 phần trăm về độ đúng chức năng, trong khi điểm dễ hiểu lại cao hơn.

Ba chứng minh mà lĩnh vực này dùng chính là ba nhánh bạn có thể xây dựng. Phoenix và DREAM biên dịch lại đầu ra và chạy các bài kiểm thử của chương trình gốc. McKeeman và Csmith chạy các đầu vào sinh tự động so với bản gốc với các đầu vào được giữ trong hành vi xác định. Ramos và Engler kiểm tra hai hàm C bằng thực thi ký hiệu có giới hạn, chứng minh tương đương trên mọi đường đã khám phá tới một kích thước đầu vào. Bài này xây dựng hai nhánh đầu. Nhánh thứ ba là bài thực hành trong sổ bằng chứng của bài 35 khi một lưới quá nhỏ để tin cậy.

## Xây dựng nó

Chạy bộ khung điều khiển dùng thư viện chuẩn:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/main.py
```

Có clang trên PATH, bản demo biên dịch cả hai cặp ứng viên và chạy 92 ô cho mỗi cặp. Nó biên dịch lại tám ứng viên, phát lại lần chạy của tác nhân, và tạo bản ghi chứng minh. Không có clang, nó đọc các đối tượng đã commit và báo các khẳng định hành vi là `unknown`.

Hình dạng mong đợi trên một máy Mac arm64:

```json
{
  "host": "aarch64 Darwin",
  "originalKind": "fixture-source",
  "gridCells": 92,
  "plausible": {"naivePassed": true, "gridMismatches": 28, "oracleDisagreements": 0},
  "equal": {"naivePassed": true, "gridMismatches": 0, "oracleDisagreements": 0},
  "legTwo": {
    "percent_change_mul_first": {"status": "pass", "reasons": []},
    "percent_change_wide": {"status": "fail", "reasons": ["size 16 vs 26 bytes"]},
    "grade_case10_wrong": {"status": "fail", "reasons": ["referenced constants differ: [1, 2, 3, 4, 4] vs [1, 2, 3, 4, 3]"]}
  },
  "agentRun": {"mode": "replayed fixture", "server": {"name": "rea", "version": "6.5.0", "protocolVersion": "2025-11-25"}},
  "proof": {"status": "pass", "evidence_id": "ev_..."}
}
```

Đọc `code/main.py` theo thứ tự này:

1. `wrap32()`, `c_div()`, `idiv32()`, và hai hàm `*_model()` nắm giữ ngữ nghĩa số nguyên của bản liệt kê lệnh.
2. `input_grid()` và `classify()` dựng và gắn thẻ 92 ô.
3. `build_harness()` và `execute()` biên dịch một chương trình từ bản gốc, các ứng viên đã đổi tên, và `driver.c`, rồi chạy các ô.
4. `prove_behaviour()` trả về báo cáo nhánh thứ nhất với các điểm không khớp và các bất đồng mô hình.
5. `ElfObject` đọc header, ký hiệu, và bản ghi `.rela`. `mask_relocations()` và `read_table()` chuẩn bị cho phép so sánh.
6. `prove_bytes()` trả về báo cáo nhánh thứ hai với kích thước, các khoảng đã che, hình dạng relocation, và các bảng.
7. `McpStdioClient` và `agent_loop()` điều khiển rea và ghi lại từng bước.
8. `build_proof()` và `aggregate()` tạo bản ghi đóng khi lỗi.

## Dùng nó

Để chứng minh một hàm mới là tương đương, lặp lại các bước này:

1. Lấy `analyze_function` cho hàm và ghi lại id bằng chứng. Đọc bản liệt kê lệnh trước mã giả.
2. Viết ứng viên theo độ rộng phép toán của bản liệt kê lệnh. Giữ nguyên tên hàm của bản gốc.
3. Liệt kê mọi phép nhân, cộng, trừ, và chia trong bản liệt kê lệnh. Thêm các đầu vào lưới làm tràn từng phép toán tại độ rộng của nó.
4. Thêm cả hai phía của mọi hằng số so sánh trong bản liệt kê lệnh. Với `grade`, đó là 6 và 4 sau phép trừ.
5. Thêm mọi số chia có thể gây bẫy trên đích, và ghi lại kiến trúc nào đã chạy lưới.
6. Chạy cả hai nhánh và đọc các lý do trước trạng thái.
7. Giữ bản ghi chứng minh bên cạnh ứng viên. `evidence_links` của nó cho người đọc biết khẳng định dựa trên những bản ghi nào.

Chạy lại cả hai nhánh sau bất kỳ lần cập nhật trình biên dịch nào. Một khớp byte là một phát biểu về một trình biên dịch với một bộ cờ.

## Bài thực hành tương tác

### Bài A: mô hình và lần chạy

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal/code
python3 -q
```

Chạy:

```python
from main import *
percent_change_model(3, INT_MAX)
percent_change_model(-1, 536870911, "x86_64")
percent_change_model(-1, 536870911, "aarch64")
report = prove_behaviour(PLAUSIBLE)
report.naive_passed, len(report.mismatches), report.mismatches[0]
```

Lời gọi đầu cho -133, tích đã tràn chia cho 3. Lời gọi thứ hai cho `'trap'` và lời gọi thứ ba cho -2147483648. Báo cáo cho thấy mười ca ngây thơ qua và 28 ô lưới thất bại. So sánh `report.oracle_disagreements` với một danh sách rỗng.

### Bài B: đọc đối tượng

```python
obj = ElfObject(ORIGINAL_OBJECT)
grade = obj.function("grade")
grade.size, grade.data[0x26:0x2a].hex(), grade.relocations
read_table(obj, grade.relocations[0], 5, 4)
```

Các byte của trường là `00000000`. Relocation nêu `.rodata` với addend `0x10`, và bảng đọc ra `[1, 2, 3, 4, 4]`.

### Bài C: phá một hằng số

```python
report = prove_bytes("grade", CANDIDATES / "grade_case10_wrong.o")
report.masked_equal, report.relocations_match, report.tables_equal, report.reasons()
```

Các byte khớp, các bản ghi khớp, và các bảng không khớp. Giờ sửa `grade_case10_wrong.c` để `case 10` lại trả về 4, biên dịch lại bằng lệnh của fixture, và quan sát trạng thái đổi thành `pass`.

### Bài D: điều khiển rea

Khi đã cài rea 6.5.0 và Ghidra 12.1.4:

```bash
GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec \
JAVA_HOME=/opt/homebrew/opt/openjdk@21 \
python3 code/main.py --live
```

Lời gọi `analyze_function` đầu tiên mất vài giây trong khi Ghidra nhập đối tượng. So sánh các id bằng chứng mới với lần chạy đã commit. Cùng các byte dưới cùng hồ sơ phân tích cho cùng các id, bởi id là một hash nội dung không tính đường dẫn tệp.

## Bài thực hành

Mở rộng cả hai nhánh cho `total` và `grade_label` từ cùng đối tượng.

Yêu cầu:

- Với `total`, đầu vào là một mảng và một số đếm. Dựng các ô với số đếm 0, số đếm âm, một phần tử, và các tổng bị tràn ở 32 bit.
- Với `grade_label`, hàm gọi `grade` nội tuyến và đọc `labels.rel`, một bảng gồm năm offset chuỗi tương đối với các relocation riêng của chúng trong `.rela.rodata`.
- Thêm một mục `CLAIMS` cho `grade_label` với hai relocation và một bảng gồm năm mục 4 byte, rồi so sánh các chuỗi mà các mục trỏ tới.
- Ghi lại những ô mà mô hình và lần chạy bất đồng, nếu có, và giải thích từng ô từ bản liệt kê lệnh.
- Thêm mỗi hàm một khẳng định cho mỗi nhánh vào bản ghi chứng minh và giữ tổng hợp đóng khi lỗi.

Thành công nghĩa là bản ghi chứng minh liệt kê bốn hàm, mọi khẳng định đều mang id bằng chứng, và `grade_label` thất bại khi một chuỗi nhãn khác đi.

## Bài thực hành chấm điểm

Năm câu hỏi về các fixture của bài này. Tìm từng đáp án bằng mã bạn đã xây dựng, rồi viết vào `code/lab_answers.json`. Viết số dưới dạng số hoặc chuỗi hex như `"0x40"`, và danh sách dưới dạng danh sách JSON.

1. `t1`: percent_change_model(3, 105) trên x86_64.
2. `t2`: percent_change_model(0, 5) trên x86_64.
3. `t3`: grade_model(100).
4. `t4`: số ô trong input_grid().
5. `t5`: số ô lưới nơi mô hình x86_64 bẫy.

Kiểm tra đáp án:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/lab.py
```

Trình kiểm tra tính từng giá trị mong đợi từ `code/main.py` trên các fixture đã commit. Nó in `PASS`, `FAIL` hoặc `TODO` cho từng nhiệm vụ cùng điểm số, và chỉ thoát với mã 0 khi cả năm đều qua. `python3 code/lab.py my-answers.json` kiểm tra một tệp khác. `code/tests/test_lab.py` chứng minh rằng trình kiểm tra nhận đáp án đúng và từ chối đáp án sai.

### Xem nó chạy

Máy [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler) kết thúc bằng mã giả và lưu nó dưới dạng suy được: trang không chứng minh nó. Bài này là bước biến khẳng định đó thành một khẳng định đã được kiểm tra.

## Kỹ năng đầu ra

Bài này sinh ra `outputs/skill-rebuild-and-prove-equal.md`. Dùng nó để biến bằng chứng hàm và một bản dựng lại ứng viên thành một chứng minh hai nhánh và một bản ghi chứng minh. Kỹ năng yêu cầu bản liệt kê lệnh trước mã giả, một lưới có đủ mọi lớp mối nguy, che relocation cộng với kiểm tra hằng số, và một tổng hợp đóng khi lỗi.

## Xác minh nó

Chạy bản demo và bộ kiểm thử:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

35 bài kiểm thử chứng minh:

- `c_div()` cắt cụt về phía 0 và `wrap32()` tuân theo bù hai
- mô hình cho -133 với `(3, INT_MAX)`, `trap` cho ô bẫy trên x86-64, và -2147483648 trên AArch64
- lưới có 92 ô và mọi lớp mối nguy, và các ca ngây thơ tránh mọi lớp khó
- trình đọc ELF tìm thấy bốn hàm tại các offset và kích thước đã ghi
- `percent_change` dài 16 byte không có relocation và `grade` có một `R_X86_64_PC32` tại `0x26`
- các byte của trường relocation bằng 0 và việc che không thay đổi gì trong đối tượng RELA này
- cả tám ứng viên đã commit đạt trạng thái mong đợi, với các lý do đã ghi
- `grade_case10_wrong` qua các byte sau che và chỉ thất bại ở phép kiểm tra hằng số
- các lần chạy nhánh thứ nhất đã ghi cho thấy mười ca ngây thơ qua, 28 điểm không khớp, và không có bất đồng mô hình nào
- khi có trình biên dịch, cả hai cặp đều dựng lại và chạy lại với cùng kết quả
- lần chạy tác nhân nhắm vào đối tượng đã commit theo SHA-256, đúng thứ tự, với id `ev_` trên mọi bước Evidence
- bản ghi `read_bytes` bằng bảng mà trình đọc ELF tìm thấy
- client điều khiển máy chủ giả và ghi các id bằng chứng giống lần chạy thật
- một kết quả lỗi từ máy chủ đi vào bản ghi lần chạy
- `aggregate()` đóng khi lỗi và id chứng minh được tính lại từ nội dung của nó

## Các kiểu thất bại trong sản xuất

| Thất bại | Báo cáo yếu nói gì | Khung điều khiển phải chứng minh gì |
|---|---|---|
| Bản dựng lại giữ `long` của trình dịch ngược | "mười bài kiểm thử qua" | 26 ô tràn khác bản gốc |
| Các ngưỡng thay thế một switch | "mọi dải điểm đều qua" | 110 và lớn hơn trả về 0 trong bản gốc |
| Chia trước nhân | "công thức tương đương đại số" | các ô làm tròn khác nhau, các ca ngây thơ thất bại |
| Bỏ qua ô bẫy | "không sập" | x86-64 dấy lên `#DE`, AArch64 trả về `INT_MIN`, báo cáo nêu rõ máy chủ |
| So sánh byte không che | "byte bằng nhau" | các bản ghi relocation nêu các offset khác nhau |
| Che mà không đọc hằng số | "byte bằng nhau sau khi che" | `1,2,3,4,3` khác `1,2,3,4,4` |
| Coi kích thước là tiêu chí chấp nhận | "cùng độ dài" | các byte khác nhau bên trong cùng độ dài |
| Trình biên dịch hoặc cờ khác | "byte khác nhau, bản dựng lại sai" | cùng mã nguồn cho byte khác nhau, nên phép so sánh vô hiệu |
| Coi mô hình là quan sát | "mô hình đồng ý" | lần chạy là quan sát, mô hình là dẫn xuất, các bất đồng được liệt kê |
| Khẳng định không có id bằng chứng | "đã xác minh" | mọi khẳng định liên kết một bản ghi `ev_` của hàm mà nó bao phủ |
| Không có trình biên dịch trên máy chủ CI | "đã qua" | các khẳng định hành vi là `unknown` và tổng hợp là `unknown` |
| Đọc mã giả như mã nguồn | "trình dịch ngược nói long" | bản liệt kê lệnh cho thấy `IMUL EAX`, `CDQ`, `IDIV EDI` |

## Quy tắc vận hành

Viết bản dựng lại từ bản liệt kê lệnh và nêu rõ bản ghi nó đến từ đó. Chạy nó so với bản gốc trên một lưới làm tràn mọi giá trị trung gian và vượt qua mọi hằng số so sánh. Biên dịch lại với các cờ của bản gốc, che các trường relocation, so sánh các bản ghi, và đọc các hằng số mà chúng trỏ tới. Ghi mỗi khẳng định cùng id bằng chứng của nó, và để một khẳng định chưa xác minh cứ ở trạng thái unknown.

## Đọc thêm

- [McKeeman, Differential Testing for Software, Digital Technical Journal 10(1), 1998](https://www.cs.tufts.edu/comp/150FP/archive/bill-mckeeman/DifferentailTesting.pdf)
- [Yang, Chen, Eide, Regehr, Finding and Understanding Bugs in C Compilers, PLDI 2011](https://doi.org/10.1145/1993498.1993532)
- [Ramos, Engler, Practical, Low-Effort Equivalence Verification of Real Code, CAV 2011](https://doi.org/10.1007/978-3-642-22110-1_55)
- [Schwartz, Lee, Woo, Brumley, Native x86 Decompilation Using Semantics-Preserving Structural Analysis, USENIX Security 2013](https://www.usenix.org/conference/usenixsecurity13/technical-sessions/presentation/schwartz)
- [Liu, Raff, Micinski, When LLM Decompilers Recompile More and Preserve Less, arXiv 2609.05370, 2026](https://arxiv.org/abs/2609.05370)
- [Gao et al., DecompileBench, Findings of ACL 2025](https://aclanthology.org/2025.findings-acl.1194/)
- [Tan et al., LLM4Decompile, arXiv 2403.05286, 2024](https://arxiv.org/abs/2403.05286)
- [System V gABI, Chapter 4, Relocation](https://www.sco.com/developers/gabi/latest/ch4.reloc.html)
- [x86-64 psABI repository, relocation types](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2, IDIV](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Arm Architecture Reference Manual for A-profile, DDI 0487, SDIV](https://developer.arm.com/documentation/ddi0487/latest)
- [rea 6.5.0 MCP contracts](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/mcp-contracts.md)
- [rea 6.5.0 reconstruction obligation ledgers](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/reconstruction-obligation-ledgers.md)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/evidence-confidence-and-unknowns) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/the-reverse-engineering-landscape)
