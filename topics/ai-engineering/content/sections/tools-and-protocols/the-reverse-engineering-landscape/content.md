---
schema: 1
id: the-reverse-engineering-landscape
legacyId: phase-13-tools-and-protocols/37-the-reverse-engineering-landscape
title: "Bối cảnh kỹ thuật đảo ngược: Lịch sử, các họ công cụ và cách một trình
  dịch ngược được xây dựng"
order: 37
numLabel: "37"
durationMin: 150
type: Xây dựng
language: Python, C, hợp ngữ x86-64, Java (một script Ghidra)
prereq: Phase 13 · 32 (ELF từ đầu), Phase 13 · 33 (phân tích mã máy và luồng
  điều khiển), Phase 13 · 34 (nâng lên pseudocode)
summary: Năm công cụ cùng đọc một đối tượng và đưa ra bốn địa chỉ, ba số khối
  lệnh và hai câu trả lời cho một lệnh rẽ nhánh, và bài học này xây dựng khung
  kiểm chứng cho thấy đâu là đâu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/37-the-reverse-engineering-landscape/docs/en.md
---

## Mục tiêu học tập

- Đặt các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* chính của nghề lên một dòng thời gian có ghi ngày tháng từ năm 1973 đến năm 2026 và gọi tên họ mà mỗi công cụ thuộc về.
- Gọi tên tám giai đoạn của một trình dịch ngược và thuật ngữ mà Ghidra, Binary Ninja, Hex-Rays, radare2, rizin và angr dùng cho từng giai đoạn.
- Nâng một chỉ thị lên ESIL, RzIL, P-code và VEX và giải thích loại nào ghi cờ ngay lập tức, loại nào lưu một thunk.
- Quy đổi địa chỉ của năm công cụ về một offset `.text` duy nhất và chứng minh phép quy đổi đó trên một hàm.
- Xây dựng một khung so sánh đọc các đầu ra công cụ đã lưu lại và báo cáo mức độ khớp nhau về điểm bắt đầu chỉ thị, khối lệnh, cạnh và điểm bắt đầu hàm.
- Từ bằng chứng đã lưu lại, gọi tên chỗ mỗi công cụ tự phát minh ra mã, bỏ sót mã hoặc dừng lại tại một lệnh nhảy gián tiếp.

## Vấn đề

Bạn yêu cầu một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* tóm tắt điều mà ba công cụ kỹ thuật đảo ngược nói về `grade` trong `ledger-x86_64-O1.o`. Tác nhân chạy từng công cụ, đọc ba bản liệt kê và báo cáo rằng hàm nằm tại `0x08000050` trong một công cụ, `0x400010` trong công cụ khác và `0x100010` trong công cụ thứ ba. Nó kết luận rằng các công cụ không thống nhất về vị trí của hàm.

Các công cụ đồng ý với nhau. Đối tượng là một tệp có thể di chuyển được (relocatable) và không có địa chỉ nạp, nên mỗi công cụ tự chọn một địa chỉ nạp. Trừ địa chỉ mà từng công cụ gán cho `.text` đi, mọi câu trả lời đều là `0x10`. Tác nhân đã so sánh các địa chỉ thô vì không có gì nói cho nó biết địa chỉ đó mang ý nghĩa gì trong từng công cụ.

Sau đó, cùng tác nhân ấy đọc `grade` trong bản dựng `-O0` và báo cáo 3, 8, 8 và 9 khối cơ bản từ bốn công cụ. Cả bốn con số đều có thật. Một công cụ dừng tại `jmp rax`. Hai công cụ đọc bảng nhảy thông qua các relocation của nó. Một công cụ tách một khối tại lệnh nhảy để đặt một nhãn. Một số lượng khối lệnh mà không có lý do đằng sau thì là một con số không kèm khẳng định.

Bài học này là tấm bản đồ bạn cần trước khi tin vào bất kỳ con số nào trong số đó. Các bài 32 đến 36 đã xây dựng một bộ giải mã, một bộ nâng IR, một bản ghi bằng chứng và một quy trình dựng lại. Nửa sau của lộ trình đặt chúng bên cạnh những công cụ người ta dùng. Để làm được điều đó, bạn cần lịch sử của nghề, các họ mà công cụ thuộc vào, quy trình mà mọi trình dịch ngược đều chạy, và một khung so sánh đầu ra của các công cụ trên những đối tượng bạn tự biên dịch.

![Sơ đồ minh họa](assets/re-37-field-map.png)

## Năm mươi ba năm qua các mốc thời gian

Nghề này già hơn phần lớn các công cụ trong chính nó. Mỗi mốc ngày dưới đây đều có một nguồn gốc sơ cấp trong phần Đọc thêm.

### 1973 đến 1991: trình gỡ lỗi trước, rồi đến trình phân tích mã máy

Những luận án tiến sĩ đầu tiên về dịch ngược có từ năm 1973. Hollander tại Stanford và Housel tại Purdue viết chúng, và ngày nay cả hai được biết đến qua các trích dẫn. Các công cụ thực tế của thời kỳ này là trình gỡ lỗi. Maranzano và Bourne viết hướng dẫn `adb` tại Bell Labs năm 1977, và trình gỡ lỗi này được phát hành cùng UNIX V7 năm 1979. `DEBUG` của Tim Paterson, với một trình phân tích mã máy 8086, được phát hành trong PC-DOS 1.00 vào tháng 8 năm 1981. GDB của Richard Stallman được đưa vào phân phối năm 1986. SoftICE đặt trình gỡ lỗi nhân dưới DOS vào năm 1987.

Tiếp theo là các trình phân tích mã máy theo lô. Sourcer của V Communications năm 1988 chạy nhiều lượt trên một chương trình DOS và ghi ra một bản liệt kê có chú thích. GNU binutils bắt đầu bằng các bản chụp chưa đánh số vào năm 1988, và `objdump` mang dòng bản quyền năm 1990. Ilfak Guilfanov viết dòng đầu tiên của IDA vào tháng 1 năm 1991 và phát hành IDA 0.1 dưới dạng shareware vào ngày 20 tháng 5 năm 1991.

### 1991 đến 2009: trình phân tích mã máy tương tác và những trình dịch ngược đầu tiên

Cristina Cifuentes hoàn thành "Reverse Compilation Techniques" tại QUT vào tháng 7 năm 1994. Trình dịch ngược của bà, `dcc`, chuyển các chương trình DOS i80286 thành C, và bài báo năm 1995 của bà với Gough đặt ra các giai đoạn mà mọi trình dịch ngược về sau đều giữ lại. REC tiếp nối vào năm 1997 và Boomerang vào năm 2002, là trình dịch ngược mã nguồn mở đầu tiên, theo giấy phép BSD.

IDA trở thành sản phẩm thương mại tại DataRescue năm 1996, có SDK plugin vào năm 1999 và chuyển sang Hex-Rays, được thành lập năm 2005. Hex-Rays Decompiler 1.0 ra mắt ngày 17 tháng 9 năm 2007. Cùng năm đó Mike Van Emmerik nộp luận án "Static Single Assignment for Decompilation", luận án đặt SSA vào trung tâm của luồng dữ liệu trong trình dịch ngược. "Structural Comparison of Executable Objects" của Halvar Flake (2004) khởi đầu họ công cụ so khác, và BinDiff được bán từ tháng 8 năm 2004.

radare bắt đầu vào tháng 2 năm 2006 như một trình soạn thảo hex phục vụ điều tra số với offset 64-bit. radare2, bản viết lại theo mô-đun dưới LGPL-3.0, có bản phát hành đầu tiên vào ngày 7 tháng 3 năm 2009.

### 2009 đến 2019: các khung phân tích và biểu diễn trung gian

LLDB được công bố như một dự án con của LLVM vào ngày 8 tháng 6 năm 2010. BAP, Nền tảng Phân tích Nhị phân với ngôn ngữ trung gian BIL, xuất hiện tại CAV 2011. Google mua lại zynamics, nhà sản xuất BinDiff, vào ngày 1 tháng 3 năm 2011. Hopper xuất hiện trên Mac App Store vào khoảng cuối năm 2011. Matt Godbolt khởi động Compiler Explorer năm 2012 để một lập trình viên C++ có thể xem mã máy mà trình biên dịch tạo ra.

angr có dòng mã đầu tiên vào tháng 8 năm 2013. Bài báo Phoenix (Schwartz, Lee, Woo, Brumley, USENIX Security 2013) trình diễn việc cấu trúc hóa bảo toàn ngữ nghĩa với 40 câu lệnh `goto` trên 8.676 hàm. DREAM (Yakdan và các tác giả khác, NDSS 2015) loại bỏ các câu lệnh `goto` bằng cấu trúc hóa độc lập với mẫu. Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* 35 được thành lập ngày 14 tháng 1 năm 2015, và Binary Ninja được bán vào ngày 23 tháng 7 năm 2016 với Low Level IL và một API Python. angr được phát hành công khai năm 2015 và đứng thứ ba tại DARPA Cyber Grand Challenge vào tháng 8 năm 2016. BinDiff trở thành miễn phí vào tháng 3 năm 2016. Cutter 1.0 mang đến cho radare2 một giao diện Qt vào tháng 12 năm 2017. Năm 2018, Guilfanov trình bày "Decompiler internals: microcode" tại Recon, mô tả công khai đầu tiên về IR của Hex-Rays.

### 2019 đến 2026: trình dịch ngược mã nguồn mở và bước chuyển sang nghiên cứu

Ghidra 9.0 được NSA phát hành tại Hội nghị RSA vào ngày 5 tháng 3 năm 2019 theo Apache-2.0, với toàn bộ mã nguồn trên GitHub một tháng sau đó. angr 8.19.2.4 bổ sung một trình dịch ngược sơ bộ cùng năm. Binary Ninja 2.0 phát hành trình dịch ngược High Level IL vào ngày 20 tháng 5 năm 2020. Rizin được công bố là một bản fork của radare2 vào ngày 8 tháng 12 năm 2020, và nhóm Cutter chuyển sang dùng nó. IDA Freeware 7.6 bổ sung trình dịch ngược x64 trên đám mây vào tháng 5 năm 2021.

BinDiff 8 được mở mã nguồn theo Apache-2.0 vào ngày 25 tháng 9 năm 2023. SAILR (Basque và các tác giả khác, USENIX Security 2024) trở thành bộ cấu trúc hóa mặc định của angr và lập luận rằng chỉ nên loại bỏ những câu lệnh `goto` thừa, vì Linux 6.1 có 3.754 câu lệnh như vậy trong mã nguồn của nó. Binary Ninja 4.0 bổ sung bản Free vào tháng 2 năm 2024, và IDA 9.0 bổ sung `idalib` để dùng không cần giao diện. Các bài báo về trình dịch ngược học máy chạy từ SLaDe (2023) qua LLM4Decompile (2024) đến DecompileBench (2025) và hai nghiên cứu năm 2026 về khả năng đọc hiểu khi có tác nhân hỗ trợ và về những trình dịch ngược dịch lại nhiều hơn nhưng giữ ít hơn.

Các phiên bản mà bài học này chạy là những phiên bản hiện hành vào ngày 14 tháng 10 năm 2026: Ghidra 12.1.4 (21 tháng 9 năm 2026), radare2 6.2.4 (5 tháng 10 năm 2026), rizin 0.9.1 (29 tháng 6 năm 2026) và angr 10.0.3 (10 tháng 10 năm 2026). Binary Ninja 6.0 "Krypton" (3 tháng 9 năm 2026) và IDA 9.4 (13 tháng 7 năm 2026) là hai công cụ đóng hiện hành. Bài học này không chạy chúng.

## Các họ công cụ

Một công cụ thuộc vào một họ theo thứ nó tạo ra. Các họ chồng lấn nhau trong cùng một chương trình, và chính chỗ chồng lấn là nơi phần lớn sự nhầm lẫn bắt đầu.

### Trình phân tích mã máy

Quét tuyến tính giải mã từ byte đầu tiên của một đoạn mã đến byte cuối cùng. `objdump -d` và `llvm-objdump -d` của GNU hoạt động theo cách này, và cả hai đều không dựng đồ thị luồng điều khiển. `objdump` của GNU coi các ký hiệu là ranh giới chỉ thị và quét giữa chúng. binutils 2.47 (26 tháng 7 năm 2026) dùng GPL-3.0-or-later. LLVM 23.1.3 dùng Apache-2.0 với ngoại lệ LLVM. Command Line Tools của Apple phát hành `llvm-objdump` dưới tên "Apple LLVM version 17.0.0", và đó là bản mà bài học này đã ghi lại.

Một trình phân tích mã máy tương tác chạy duyệt đệ quy bắt đầu từ các điểm vào đã biết, bổ sung các heuristic cho điểm bắt đầu hàm và lưu một cơ sở dữ liệu. IDA Pro (mô-đun bộ xử lý, hàng đợi phân tích tự động, chữ ký FLIRT), Ghidra (`Disassembler` cộng với các bộ phân tích Auto Analysis), Binary Ninja (duyệt đệ quy, rồi quét tuyến tính trên các vùng chưa biết), Hopper, radare2 và rizin (`aa`, `aaa`, `af`), với Cutter và iaito làm giao diện, đều thuộc họ này. Andriesse và các tác giả khác (USENIX Security 2016) đã đo chín công cụ trong số đó trên các tệp nhị phân do trình biên dịch tạo ra. Độ chính xác của chỉ thị gần 100 phần trăm, và nguyên thủy khó là điểm bắt đầu hàm, với tỷ lệ âm tính giả từ 20 phần trăm trở lên.

### Trình dịch ngược

Các trình dịch ngược thương mại: Hex-Rays Decompiler (mười hai họ kiến trúc đích từ x86 đến RISC-V), HLIL của Binary Ninja với cách hiển thị Pseudo C, và chế độ xem pseudo-code của Hopper. Các trình dịch ngược mã nguồn mở: trình dịch ngược của Ghidra, một engine C++ theo Apache-2.0 mà r2ghidra và rz-ghidra dùng lại dưới dạng plugin và pypcode dùng lại như một bộ nâng IR; trình dịch ngược của angr trên AIL với cấu trúc hóa SAILR theo BSD-2-Clause; r2dec và jsdec viết bằng JavaScript; Boomerang và `dcc` như các ví dụ lịch sử. radare2 cũng có `pdc` tích hợp, "pseudo disassembler output in C-like syntax". rizin không có trình dịch ngược tích hợp. Lệnh `pdc` không tồn tại trong rizin 0.9.1, và `pdg` cần plugin rz-ghidra.

### Trình gỡ lỗi

GDB (1986) với các giao diện GEF và pwndbg, LLDB (2010), WinDbg với Time Travel Debugging (2017), OllyDbg (đứng yên từ năm 2014), x64dbg (GPL-3.0, 2014), Ghidra Debugger với các bộ kết nối Python, trình gỡ lỗi của Binary Ninja, và các trình gỡ lỗi tích hợp của radare2 và rizin. Bài 42 dùng hai trong số chúng trên các bản dựng của chính bạn.

### Các khung phân tích tệp nhị phân

angr (VEX IR, thực thi tượng trưng, `CFGFast` và `CFGEmulated`, trình dịch ngược), BAP (BIL, OCaml), Dyninst, Jakstab và ByteWeight là những khung mà Andriesse đã gọi tên. Ghidra là một thư viện thông qua PyGhidra, Binary Ninja thông qua `import binaryninja`, và IDA thông qua `idalib`.

### Các thư viện định dạng và engine

LIEF 1.0.0 (12 tháng 7 năm 2026, Apache-2.0) phân tích ELF, PE, Mach-O, COFF và các định dạng Android. CLE, "CLE Loads Everything", là trình nạp của angr. Capstone 5.0.9 (28 tháng 5 năm 2026, BSD-3-Clause) giải mã; Keystone 0.9.2 (GPL-2.0) hợp dịch; Unicorn 2.1.4 (GPL-2.0) mô phỏng. radare2 6.2.4 đi kèm Capstone 5, còn rizin 0.9.1 nhúng Capstone, Zydis và tree-sitter.

### Công cụ so khác và trình xem phía trình biên dịch

BinDiff 8 (Apache-2.0) với plugin BinExport 12 cho IDA Pro, Binary Ninja và Ghidra; Diaphora 3.4.3 (11 tháng 10 năm 2026, AGPL-3.0) dưới dạng plugin IDA; `radiff2` và `rz-diff`. Compiler Explorer (BSD-2-Clause) cho thấy mã máy mà trình biên dịch phát ra cho một đoạn mã nguồn, đó là chiều thuận của mọi thứ khác trong danh sách này. Bài 44 dùng họ công cụ so khác.

### Phiên bản, giấy phép và những gì bài học này đã chạy

| Công cụ | Phiên bản đọc ngày 2026-10-14 | Giấy phép | Điểm vào không giao diện | Đã chạy ở đây |
|---|---|---|---|---|
| Ghidra | 12.1.4 | Apache-2.0 | `analyzeHeadless`, `pyghidra.start()` | có, trên cả bốn đối tượng |
| radare2 | 6.2.4 | LGPL-3.0 | `r2 -qc '<cmds>' file`, `rabin2` | có |
| rizin | 0.9.1 | LGPL-3.0 | `rizin -qc '<cmds>' file`, `rz-bin` | có |
| angr | 10.0.3 | BSD-2-Clause | `angr.Project` trong Python | có |
| llvm-objdump | Apple LLVM 17.0.0 | Apache-2.0 với ngoại lệ LLVM | `llvm-objdump -d -r` | có |
| Binary Ninja | 6.0 "Krypton" | thương mại; bản Free cho mục đích phi thương mại | `binaryninja.load()` với giấy phép Commercial, Ultimate hoặc headless | không, chỉ theo tài liệu |
| IDA Pro | 9.4 | thuê bao thương mại; IDA Free cho x86 và x86-64 phi thương mại | `idat`, `ida -A -S`, `idalib` | không, chỉ theo tài liệu |
| Hopper | 6.6.0 | thương mại, mua đứt | không có tài liệu | không, chỉ theo tài liệu |
| Cutter | 2.5.0 | GPL-3.0 | giao diện trên rizin | không |

Bản Free của Binary Ninja chỉ dịch ngược x86, x86-64, ARMv7 và AArch64 và không có API. IDA Free không có IDAPython, không có SDK và không có `idalib`, còn trình dịch ngược của nó chạy trên đám mây. Mọi phát biểu về hai công cụ này trong bài học đều đến từ tài liệu và ghi chú phát hành của chúng, và hình vẽ đánh dấu chúng là chưa chạy.

## Quy trình của trình dịch ngược, từng giai đoạn

Cifuentes đặt tên các pha vào năm 1994: phân tích cú pháp, phân tích ngữ nghĩa, sinh mã trung gian, dựng đồ thị luồng điều khiển, phân tích luồng dữ liệu, phân tích luồng điều khiển và sinh mã. Bà chia chúng thành phần đầu phụ thuộc máy, phần giữa độc lập với máy và ngôn ngữ, và phần cuối phụ thuộc ngôn ngữ. Mọi trình dịch ngược từ đó đến nay đều giữ hình dạng đó và đặt lại tên các phần. Bảng dưới đây đưa ra tám giai đoạn mà bài học này dùng và tên mà mỗi công cụ đặt cho chúng. Hình vẽ cho thấy cùng bảng đó với các cột công cụ có thể chọn được.

| Giai đoạn | Ghidra | Binary Ninja | Hex-Rays / IDA | radare2 | rizin | angr |
|---|---|---|---|---|---|---|
| Trình nạp | `ElfLoader`, `MachoLoader`, `PeLoader`; `.ldefs` chọn ngôn ngữ | `BinaryView`, `BinaryViewType` | mô-đun nạp (`LDSC`) | RBin (`rabin2`) | RzBin (`rz-bin`) | CLE (`cle.Loader`, `main_object`) |
| Phân tích mã máy | `Disassembler`; SLEIGH `.slaspec` biên dịch thành `.sla`; các bộ phân tích "Disassemble Entry Points", "Function Start Search" | plugin kiến trúc; duyệt đệ quy, rồi các pha quét tuyến tính | mô-đun bộ xử lý (`ana.cpp`, `emu.cpp`, `out.cpp`); hàng đợi phân tích tự động; FLIRT | plugin RArch đến `RAnalOp`; `aa`, `aaa`, `af` | plugin RzAnalysis; `aa`, `aaa`, `af` | các khối Capstone; tìm điểm bắt đầu hàm bằng `CFGFast` |
| Khôi phục CFG | "Generate Basic Blocks and the CFG"; `BlockGraph`; "Decompiler Switch Analysis" | `Function`, `BasicBlock`; pha "Control Flow Graph (CFG) Analysis" | `mbl_graph_t`, sẵn sàng tại `MMAT_LOCOPT` | `afb`, `agf`, `aab` | `afb`, `agf`, `aab` (Nucleus) | `CFGFast`, `CFGEmulated`; `kb.functions`; IRSB |
| Nâng IR | "Generate Raw P-code"; Varnode trong `ram`, `register`, `const`, `unique` | Lifted IL, LLIL, Mapped MLIL, MLIL | microcode (`minsn_t`, `mop_t`); `MMAT_GENERATED` | ESIL (`asm.esil`, `ae`) | RzIL (`aoi`, `aez`) | VEX (`pyvex.lift`, IRSB), rồi AIL |
| SSA | `Heritage`, `ActionHeritage`; `MULTIEQUAL`, `INDIRECT` | LLIL SSA, MLIL SSA, HLIL SSA; `HLIL_VAR_PHI` | không có SSA được đặt tên; luồng dữ liệu use-def trong `MMAT_GLBOPT1` đến `3` | không có; ESIL được xây để mô phỏng | không có; RzIL được xây để mô phỏng | `_stage_transform_to_ssa_level0` và `level1`; `SeqNodeDephication` |
| Luồng dữ liệu và kiểu | `ActionDeadCode`, `ActionInferTypes`, kho `Rule`; nguyên mẫu từ `.cspec` | lan truyền hằng MLIL, biến và kiểu; `analyzeReturns` | "Transform microcode"; `MMAT_CALLS`, `MMAT_GLBOPT`, `MMAT_LVARS`; TIL | `afv`, `afc`, `aaft`; mô phỏng ESIL | `afv`, `afc`, `aft` | `CallingConventionAnalysis`, `VariableRecoveryFast`, `Typehoon` |
| Cấu trúc hóa | `CollapseStructure`; `BlockIf`, `BlockWhileDo`, `BlockSwitch`, `BlockGoto` | `HLIL_IF`, `HLIL_WHILE`, `HLIL_SWITCH`; AST tại `root` | "Generate ctree"; phân tích cấu trúc; vùng goto | `pdc`; `pdd` (r2dec); `pdg` (r2ghidra) | `pdg` (rz-ghidra); jsdec | `RegionIdentifier`; `RecursiveStructurer` với `SAILRStructurer` |
| Phát ra | "Emit Final C Tokens"; `PrintC`, `ActionNameVars`, `ActionSetCasts` | hiển thị HLIL; Pseudo C, Pseudo Rust, Pseudo Python | "Beautify ctree; Print ctree"; `cfunc_t` | văn bản của `pdc`, `pdd`, `pdg` | văn bản `pdg` | `CStructuredCodeGenerator`; `codegen.text` |

### Trình nạp

Trình nạp phân tích container, ánh xạ các đoạn và đọc ký hiệu cùng relocation. Trong một đối tượng có thể di chuyển được, chưa có gì có địa chỉ, nên trình nạp tự chọn một địa chỉ. radare2 và rizin ánh xạ tệp tại `0x08000000`, đặt `.text` tại `0x08000040` vì đoạn bắt đầu tại offset tệp `0x40`. CLE đặt `.text` tại `0x400000`. `ElfLoader` của Ghidra đặt nó tại `0x100000`. `llvm-objdump` in các offset đoạn và hoàn toàn không in địa chỉ gốc.

Các trình nạp cũng khác nhau về relocation. Ghidra xử lý chúng khi nhập, còn CLE áp dụng chúng. radare2 in một gợi ý khi mở đối tượng: relocation chưa được áp dụng, và `bin.relocs.apply=true` thay đổi điều đó. Việc trình nạp làm gì với relocation quyết định những gì mọi giai đoạn sau có thể thấy, và bạn sẽ gặp ảnh hưởng của nó trong bảng nhảy `-O0` dưới đây.

### Phân tích mã máy

Bài 33 đã xây dựng cả hai phương pháp. Mọi công cụ trong bảng trừ `llvm-objdump` đều chạy duyệt đệ quy rồi bổ sung việc tìm điểm bắt đầu hàm. Tài liệu của Binary Ninja gọi tên các pha theo thứ tự: Duyệt đệ quy, Phân tích đích gọi, Phân tích CFG dưới dạng "linear disassembly of the unknown regions", và Phân tích lệnh gọi đuôi. Ghidra chạy các bộ phân tích của nó theo độ ưu tiên, với "Disassemble Entry Points" và "Function Start Search" sớm. IDA giữ các hàng đợi phân tích tự động, mỗi hàng có độ ưu tiên, và các chữ ký FLIRT cho mã thư viện. `CFGFast` của angr ghi nhận bốn nguồn điểm bắt đầu hàm: ký hiệu, quét prologue, đích gọi và quét hoàn toàn các byte còn lại. Nguồn cuối cùng là nơi angr phát minh ra hàm tại phần đệm.

### Khôi phục CFG

Mỗi công cụ cắt khối theo cách bài 33 đã làm, với một khác biệt mà bạn sẽ đo được. angr kết thúc một khối tại `call`, vì IRSB của nó là một khối một lối vào, nhiều lối ra và lệnh gọi là một lối ra. Ghidra, radare2 và rizin chạy xuyên qua lệnh gọi. Trên `grade_label` ở `-O0`, hàm gọi `grade`, angr báo cáo 2 khối và ba công cụ còn lại báo cáo 1. Các chỉ thị là như nhau.

### Nâng IR

Binary Ninja định nghĩa việc nâng là "translating from a lower level language to an intermediate language considered higher". Các IR khác nhau ở mục đích của chúng. P-code và VEX được xây để phân tích và dịch ngược. ESIL và RzIL được xây để mô phỏng, và không cái nào có giai đoạn SSA. Microcode của Hex-Rays bắt đầu là mã giống RISC với 72 opcode và đi qua các mức trưởng thành từ `MMAT_GENERATED` đến `MMAT_LVARS`. Binary Ninja nâng lên Lifted IL, rồi gộp các cờ vào điều kiện trong LLIL, và MLIL "translates registers and memory accesses into variables". Phần tiếp theo đặt bốn trong số các IR này cạnh nhau trên một chỉ thị.

### SSA

Luận án của Van Emmerik liệt kê những gì SSA đem lại cho một trình dịch ngược: lan truyền biểu thức, nhận diện tham số và giá trị trả về mà không giả định một ABI, phân tích bảo toàn, phân tích kiểu như một bài toán luồng dữ liệu thưa, và phân tích các lệnh nhảy cùng lệnh gọi gián tiếp. Ghidra gọi việc dựng SSA của nó là `Heritage` và bổ sung hai thao tác chỉ tồn tại trong đồ thị, `MULTIEQUAL` cho phi và `INDIRECT` cho tác dụng phụ. Binary Ninja phơi ra một dạng SSA ở mọi mức IL. angr có hai giai đoạn SSA bên trong `Clinic`. Hex-Rays không đặt tên cho một dạng SSA và dùng luồng dữ liệu use-def trong các lượt tối ưu toàn cục của nó. ESIL và RzIL không có SSA.

### Luồng dữ liệu và kiểu

Vòng đơn giản hóa chính của Ghidra chạy "Eliminate Dead Code", "Propagate Local Types" và "Perform Term Rewriting" cho đến khi không còn gì thay đổi, với việc viết lại do một kho đối tượng `Rule` đảm nhận. Hex-Rays biến đổi microcode, phát hiện tham số lệnh gọi tại `MMAT_CALLS` và cấp phát biến cục bộ tại `MMAT_LVARS`. angr chạy `CallingConventionAnalysis`, `VariableRecoveryFast` và `Typehoon`, một bản cài đặt suy luận kiểu đa hình của Noonan, Loginov và Cok. Bài 41 nói về giai đoạn này.

### Cấu trúc hóa

`CollapseStructure` của Ghidra tìm các đồ thị con khớp với một cấu trúc, gộp chúng thành một nút, và khi bị kẹt thì xóa một cạnh và đánh dấu nó là phi cấu trúc. Hex-Rays rút CFG về `if`, `while`, `do` và `switch` và để phần còn lại thành các vùng goto. angr nhận diện các vùng một lối vào, một lối ra và cấu trúc hóa chúng bằng `SAILRStructurer` theo mặc định, với `PhoenixStructurer` và `DreamStructurer` là các lựa chọn thay thế. Bài 34 đã viết một bộ cấu trúc hóa bằng tay.

### Phát ra

Ghidra phát ra token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* C thông qua `PrintC` với một trình in đẹp Oppen sau `ActionNameVars` và `ActionSetCasts`. Hex-Rays làm đẹp và in ctree. Binary Ninja hiển thị HLIL dưới dạng Pseudo C, Pseudo Rust hoặc Pseudo Python. angr trả về `codegen.text`. radare2 in `pdc`, `pdd` hoặc `pdg`.

## Một chỉ thị trong bốn IR

Lấy `48 83 ec 10`, tức `subq $0x10, %rsp`. Hãy giải mã nó trên giấy bằng các quy tắc từ bài 33.

1. `48` là REX với `W = 1`. Toán hạng có 64 bit.
2. `83` là opcode số học nhóm 1 với immediate 8-bit. Trường reg của ModRM chọn phép toán.
3. `ec` là ModRM `11 101 100`. `mod = 11` là dạng thanh ghi. `reg = 101` là `/5`, tức `sub`. `r/m = 100` là `%rsp`.
4. `10` là immediate, 16.

Bốn bộ nâng IR đã được đưa bốn byte đó. Các fixture giữ lệnh chính xác và toàn bộ văn bản.

ESIL từ radare2 6.2.4 là một chuỗi 30 token phân tách bằng dấu phẩy:

```text
16,0x8000000000000000,-,!,16,rsp,-=,63,$o,^,of,:=,63,$s,sf,:=,$z,zf,:=,$p,pf,:=,64,$b,cf,:=,4,$b,af,:=
```

Đây là một máy ngăn xếp. `16,rsp,-=` trừ tại chỗ. Sau đó mỗi cờ được ghi bằng một toán tử nội bộ: `$o` tràn, `$s` dấu, `$z` khác không, `$p` chẵn lẻ, `$b` mượn.

RzIL từ rizin 0.9.1 là một biểu thức S với 14 hiệu ứng `set`:

```text
(seq (set op1 (var rsp)) (set op2 (bv 64 0x10)) (set sub (- (var op1) (var op2))) (set rsp (var sub))
     (set _result (var sub)) (set pf (! (lsb (let _val (cast 8 false (var _result)) ...))))
     (set zf (is_zero (var _result))) (set sf (msb (var _result))) ... (set cf (|| ...)) (set of (|| ...)) (set af (|| ...)))
```

Mỗi cờ là một biểu thức boolean trên bitvector. Chỉ riêng cờ chẵn lẻ đã là một `let` bốn mức.

P-code từ đặc tả SLEIGH `x86:LE:64:default` thông qua pypcode 4.0.1 là chín thao tác sau `IMARK`:

```text
CF = RSP < 0x10
OF = sborrow(RSP, 0x10)
RSP = RSP - 0x10
SF = RSP s< 0x0
ZF = RSP == 0x0
unique[58300:8] = RSP & 0xff
unique[58400:1] = popcount(unique[58300:8])
unique[58500:1] = unique[58400:1] & 0x1
PF = unique[58500:1] == 0x0
```

Các phép chuyển thanh ghi với biến tạm trong không gian `unique`. Các cờ được tính ngay tại chỉ thị, một cách háo hức, và `CF` cùng `OF` được tính trước khi phép trừ ghi đè `RSP`.

VEX từ pyvex 10.0.3 là bảy câu lệnh sau `IMark`:

```text
t2 = GET:I64(offset=48)
t0 = Sub64(t2,0x0000000000000010)
PUT(offset=144) = 0x0000000000000008
PUT(offset=152) = t2
PUT(offset=160) = 0x0000000000000010
PUT(offset=168) = 0x0000000000000000
PUT(offset=48) = t0
```

Không có cờ nào xuất hiện. VEX gọi tên thanh ghi theo offset của chúng trong trạng thái khách, và offset 48 là `rsp`. Các offset 144 đến 168 là `cc_op`, `cc_dep1`, `cc_dep2` và `cc_ndep`. Bộ nâng lưu mã thao tác 8, tức phép trừ 64-bit, và hai toán hạng. Một nhánh phía sau đọc một cờ sẽ tính nó từ thunk. Đó là lý do `pcode.writesFlags` là true còn `vex.computesFlags` là false trong báo cáo của khung kiểm chứng, và vì sao VEX là ngắn nhất trong bốn loại.

Cùng bốn bộ nâng đó trên `48 63 c7`, tức `movslq %edi, %rax`, chỉ thị đầu tiên của `grade` ở `-O1`, cho ra 5 token ESIL (`32,edi,~,rax,=`), 1 `set` RzIL, 1 thao tác P-code (`RAX = sext(EDI)`) và 4 câu lệnh VEX. Không bộ nâng nào ghi cờ vì chỉ thị không có cờ. Bản liệt kê của chính Ghidra cho chỉ thị đó, được ghi lại qua script headless, in cùng thao tác dưới dạng `(register, 0x0, 8) INT_SEXT (register, 0x38, 4)`: offset thanh ghi 0 là `RAX`, offset `0x38` là `RDI`, và kích thước là 8 và 4 byte.

`83 f9 04`, tức `cmpl $0x4, %ecx`, từ phép kiểm tra biên trong `grade`, cho ra 30 token ESIL, 13 hiệu ứng `set` RzIL, 10 thao tác P-code và 7 câu lệnh VEX với `cc_op` là 7, tức phép trừ 32-bit. Không có gì ghi `%ecx`. Hai độ rộng phép trừ bạn sẽ gặp trong VEX là 7 cho 32 bit và 8 cho 64 bit, và bộ dịch bạn xây sẽ mang bảng đó.

## Bốn cơ sở địa chỉ cho một hàm

Trước khi khung kiểm chứng có thể so sánh bất cứ thứ gì, nó phải tự thống nhất với chính mình về vị trí của một hàm. Hãy làm phép tính một lần bằng tay cho `grade` trong `ledger-x86_64-O1.o`.

| Công cụ | Địa chỉ của `.text` | Địa chỉ của `grade` | Offset |
|---|---|---|---|
| `llvm-objdump` | `0x0` | `0x10` | `0x10 - 0x0 = 0x10` |
| radare2, rizin | `0x08000040` | `0x08000050` | `0x08000050 - 0x08000040 = 0x10` |
| angr | `0x400000` | `0x400010` | `0x400010 - 0x400000 = 0x10` |
| Ghidra | `0x100000` | `0x100010` | `0x100010 - 0x100000 = 0x10` |

Bảng ký hiệu nói `grade` nằm tại `.text + 0x10` với kích thước 46. Mọi công cụ đều đồng ý khi bỏ địa chỉ gốc đi. Khung kiểm chứng đọc địa chỉ gốc từ từng bản ghi: `iSj` trong radare2 và rizin, mục đoạn `.text` trong bản ghi angr, khối bộ nhớ `.text` trong bản ghi Ghidra, và số không cho lượt quét. Bài kiểm thử `test_every_tool_places_grade_at_offset_0x10_from_its_own_base` cố định sự thật đó.

## Nơi các công cụ đồng ý và nơi chúng tách nhau

Khung kiểm chứng trong `code/main.py` đọc các bản ghi, quy đổi mọi địa chỉ và so sánh. Dưới đây là các con số nó báo cáo, và các bài kiểm thử khẳng định từng con số trong đó.

### Trường hợp đồng ý: ledger ở -O1

Bốn hàm, 56 chỉ thị trong lượt quét, 54 nằm trong các ký hiệu và 2 nằm trong phần đệm. Mọi công cụ đều báo cáo cùng các điểm bắt đầu chỉ thị trong mỗi hàm: 9, 14, 13 và 18. Bốn bộ dựng đồ thị báo cáo 3, 3, 5 và 4 khối cùng 2, 3, 5 và 4 cạnh, và các tập cạnh giống hệt nhau, từng cặp một, trên radare2, rizin, angr và Ghidra. Năm khối và năm cạnh của `total` chính là những gì bài 33 đã vẽ bằng tay.

Khác biệt duy nhất nằm ở phần đệm. 3 byte giữa các hàm (`66 90` sau `grade`, `90` sau `total`) được giải mã bởi lượt quét, vốn không có lý do để dừng, và bởi angr, vốn tạo ra `sub_40003e` và `sub_40005f` không có ký hiệu. radare2, rizin và Ghidra không nhận byte nào trong số đó.

### Trường hợp vector hóa: ledger ở -O2

`total` có 41 chỉ thị trong 10 khối với 13 cạnh, trong cả bốn bộ dựng đồ thị. Vòng lặp SSE2 và vòng lặp phần dư vô hướng từ bài 33 được cắt giống nhau ở mọi công cụ. angr lại bổ sung hai hàm tại phần đệm.

### Bảng nhảy: grade ở -O0

Ở đây các công cụ tách nhau, và sự tách nhau chính là bài học.

| Công cụ | Khối | Cạnh | Bản ghi nói gì |
|---|---|---|---|
| radare2 | 3 | 2 | khối tại `0x62` không có thành phần kế tiếp; các byte `0x76` đến `0x9a` không bao giờ được tới; thiếu 8 điểm bắt đầu chỉ thị |
| rizin | 8 | 11 | khối tại `0x62` mang một `switch_op` với 5 trường hợp và 4 đích phân biệt |
| angr | 8 | 7 | các khối trường hợp tồn tại, và phép chuyển tại `0x62` đi tới một nút đích không thể giải quyết |
| Ghidra | 9 | 12 | nhãn `switchD` tại `0x74` tách khối; bốn luồng `COMPUTED_JUMP` tới `0x76`, `0x7f`, `0x88`, `0x91` |

Cả bốn đã giải mã cùng 33 chỉ thị khi chúng tới được chúng. radare2 dừng tại `jmp rax` và để lại 36 byte không được nhận, và khung kiểm chứng gọi vùng đó là mã bị bỏ sót. rizin và Ghidra tìm ra bốn đích phân biệt mà bài 33 đã đọc từ năm relocation trong `.rela.rodata`. angr liệt kê các khối trường hợp bên trong `grade` và vẫn không có cạnh nào từ khối nhảy tới chúng; bản ghi của nó ghi phép chuyển tại `0x62` là dẫn tới một nút đích không thể giải quyết, và trình dịch ngược của nó in ra một `goto` được tính toán. Ghidra có nhiều hơn rizin một khối và một cạnh cho cùng luồng điều khiển vì phân tích switch của nó đặt một nhãn trên `jmp rax` và mô hình khối bắt đầu một khối mới tại một nhãn.

Đồ thị của bài 33 có 8 khối và 11 cạnh. rizin khớp chính xác với nó. Mục đích là để thấy rằng 9 và 11 cùng 7 và 2 không phải là bốn phép đo mã tìm được. Chúng là bốn câu trả lời cho câu hỏi một công cụ theo một lệnh nhảy gián tiếp đi được bao xa và nơi nó chọn cắt.

### Dữ liệu nằm trong mã: sweep-trap

`lookup` có 24 byte với 4 byte bảng `31 c0 90 48` tại `0x10`. Lượt quét báo cáo 8 điểm bắt đầu chỉ thị trong vùng đó. Khung kiểm chứng liệt kê các khác biệt so với đa số: các điểm bắt đầu thừa tại `0x10`, `0x12` và `0x13`, và thiếu một điểm bắt đầu tại `0x14`. Đó là `addq $0x1, %rax` từ bài 33 bị đặt sớm một byte. radare2, rizin và Ghidra báo cáo 6 điểm bắt đầu, 2 khối, 1 cạnh, và để `0x10` đến `0x14` không được nhận. angr báo cáo cùng 2 khối và 1 cạnh cho `lookup` rồi phát minh ra `sub_400010` trên các byte bảng: 2 chỉ thị trong một khối 4 byte kết thúc tại `0x14`, nơi khối thứ hai của `lookup` bắt đầu, nên byte REX tại `0x13` không thuộc chỉ thị nào. Phát hiện cuối cùng của khung kiểm chứng cho đối tượng này là không bộ dựng đồ thị nào giải mã `0x10` đến `0x14`, nên những byte đó nằm bên trong một hàm và là dữ liệu.

### Phát minh và bỏ sót, theo công cụ

Trên bốn đối tượng, khung kiểm chứng gọi tên 9 hàm mà angr phát minh ra không có ký hiệu, mỗi hàm nằm ở phần đệm hoặc ở bảng bẫy. Nó gọi tên một vùng mà radare2 bỏ sót, 36 byte trường hợp của `grade` ở `-O0`. Nó gọi tên 9 vùng mà lượt quét tuyến tính giải mã còn không bộ dựng đồ thị nào coi là mã: tám khoảng đệm cộng với bảng bẫy. Nó không gọi tên hàm nào bị bỏ sót trong bất kỳ công cụ nào.

## Ba trình dịch ngược trên grade

Ba trong số các công cụ được ghi lại phát ra văn bản giống C cho `grade` ở `-O1`. Mã nguồn là `switch (score / 10)` với năm trường hợp, được biên dịch thành một phép kiểm tra biên và một bảng giá trị trả về.

Ghidra 12.1.4:

```c
uint grade(int param_1)
{
  uint uVar1;
  uint uVar2;

  uVar2 = param_1 / 10 - 6;
  uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);
  if (uVar2 < 5) {
    uVar1 = *(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4);
  }
  return uVar1;
}
```

angr 10.0.3:

```c
extern unsigned int g_4000b4[4];

unsigned int grade(int a0)
{
    unsigned int v1;  // ecx
    unsigned int v2;  // eax

    v1 = (unsigned int)((long long)(a0 * 1717986919) >> 0x22) + (unsigned int)(a0 * 1717986919 >> 63) - 6;
    v2 = 0;
    if (v1 <= 4)
        v2 = g_4000b4[v1];
    return v2;
}
```

radare2 6.2.4, `pdc`:

```c
void sym.grade (int64_t arg1) {
    rax = edi
    rax = rax * 0x66666667
    rcx = rax
    rcx >>= 0x22
    rax >>>= 0x3f
    ecx += eax
    ecx += 0xfffffffa
    eax = 0
    v = ecx - 4
    if (((unsigned) v) <= 0) {
        eax = ecx
        rcx = rip
        eax = dword [rcx + rax*4]
    }
    return
}
```

Hãy đọc ba kết quả đó đối chiếu với quy trình. Việc viết lại biểu thức của Ghidra đã gộp phép nhân với `0x66666667` và phép dịch 34 trở lại thành `param_1 / 10`, chính là thành ngữ của bài 34. angr nâng cùng các byte đó và để phép số học lại dưới dạng `a0 * 1717986919 >> 0x22`. `pdc` của radare2 là mô phỏng ESIL cộng với cú pháp giả: tên thanh ghi, không biến, không kiểu, và phép kiểm tra biên được in là `<= 0` sau một phép trừ không dấu. Ghidra định kiểu cho phép nạp bảng thông qua `DAT_001000b4`; angr khai báo `g_4000b4[4]`, bốn phần tử trong khi mã nguồn có năm. Cả Ghidra lẫn angr đều không khôi phục được phép liệt kê trường hợp, vì ở `-O1` không còn switch nào trong các byte. Ở `-O0`, nơi bảng nhảy tồn tại, Ghidra in ra `switch(param_1 / 10)` với các trường hợp 6 đến 10 và một mặc định, còn angr in ra một `goto` được tính toán.

rizin không có trình dịch ngược của riêng mình, và bản ghi ghi nhận rằng `pdc` không tồn tại ở đó. HLIL của Binary Ninja và ctree của Hex-Rays là hai đầu ra mà bài học này không thể ghi lại.

## Xây dựng nó

Chạy bản minh họa:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape
python3 code/main.py
```

Đầu ra là một báo cáo JSON. Nó mở đầu bằng các phiên bản công cụ được ghi lại vào lúc thu thập và các công cụ có trên máy bạn, vốn có thể đều không có. Sau đó, với từng đối tượng trong bốn đối tượng, nó đưa ra phạm vi ký hiệu, các khoảng đệm, địa chỉ gốc mà từng công cụ dùng, các điểm bắt đầu hàm mà từng công cụ tìm thấy hoặc phát minh ra, và với mỗi hàm là mức khớp về điểm bắt đầu chỉ thị, số khối, số cạnh và những cạnh mà từng công cụ thiếu. Nó kết thúc bằng bảng kế toán byte theo từng công cụ, các ghi chú của chính công cụ, danh sách phát hiện bằng câu văn thường, và phần IR: đầu ra của bộ dịch cho ba chỉ thị đặt cạnh số đếm đo được trên các phép nâng đã ghi lại.

Hình dạng mong đợi:

```json
{
  "captureTools": {"llvm-objdump": "Apple LLVM version 17.0.0", "radare2": "radare2 6.2.4 ...", "rizin": "rizin 0.9.1 ...", "angr": "10.0.3", "ghidra": "12.1.4"},
  "localTools": {"radare2": "absent", "...": "..."},
  "fixtures": {
    "ledger-x86_64-O0.o": {
      "bases": {"llvm-objdump": "0x0", "radare2": "0x8000040", "angr": "0x400000", "ghidra": "0x100000", "...": "..."},
      "functions": {"grade": {"blocks": {"radare2": 3, "rizin": 8, "angr": 8, "ghidra": 9}, "edges": {"radare2": 2, "rizin": 11, "angr": 7, "ghidra": 12}, "...": "..."}},
      "findings": ["radare2 never reaches bytes 0x76-0x9a inside grade that the other graph builders decode", "..."]
    }
  },
  "ir": {"translator": [{"text": "subq $0x10, %rsp", "flags": {"pcodeLike": "eager", "vexLike": "thunk"}, "...": "..."}], "observed": {"...": "..."}}
}
```

Hãy đọc `code/main.py` theo thứ tự này:

1. `read_text_symbols()` đọc các tiêu đề đoạn và các ký hiệu `STT_FUNC` của `.text`. Bảng ký hiệu là chân lý duy nhất mà khung kiểm chứng có, và `TextSection.gaps()` suy ra phần đệm từ nó.
2. `parse_objdump()`, `parse_r2_family()`, `parse_angr()` và `parse_ghidra()` mỗi hàm biến một bản ghi thành một `ToolView`: một địa chỉ gốc, các chỉ thị dưới dạng offset đến độ dài, và một `FunctionView` cho mỗi hàm với các khối, cạnh và bất kỳ văn bản đã dịch ngược nào. Mỗi bộ phân tích chỉ biết từ vựng của một công cụ và không biết gì khác.
3. `majority()` và `ranges()` là hai hàm trợ giúp mà mọi phép so sánh dùng.
4. `function_report()` so sánh các điểm bắt đầu chỉ thị với đa số của các bộ dựng đồ thị, rồi số khối, rồi các tập cạnh, và liệt kê những gì từng công cụ thiếu.
5. `byte_report()` kế toán từng byte thành mã bên trong một ký hiệu, phần đệm, không được nhận, được phát minh hoặc bị bỏ sót, và gọi tên các byte nằm trong ký hiệu mà không bộ dựng đồ thị nào giải mã.
6. `findings()` biến chúng thành câu văn, còn `compare()` lắp ghép một báo cáo cho mỗi đối tượng.
7. `decode_small()`, `to_pcode_like()` và `to_vex_like()` là bộ dịch: ba cách mã hóa ở dạng thanh ghi, một kiểu háo hức, một kiểu thunk.
8. `observed_ir()` đo các phép nâng đã ghi lại, và `figure_data()` lắp ghép dòng thời gian, bảng giai đoạn và bằng chứng mà hình vẽ hiển thị.

Có thêm ba lệnh. `python3 code/main.py compare FIXTURE.o` in báo cáo của một đối tượng. `python3 code/main.py ir 4883ec10` in hai dạng của bộ dịch cho một chỉ thị. `python3 code/main.py figure-data` in dữ liệu được nhúng trong hình vẽ.

Các bản ghi được tạo một lần bởi `code/fixtures/capture_tools.py`, script ghi lại mọi lệnh và phiên bản trong `captures.json`. Khung kiểm chứng và các bài kiểm thử không bao giờ khởi động một công cụ. Nếu bạn có các công cụ, hãy chạy script thu thập để làm mới các tệp, và đọc README của fixture để biết môi trường nó cần.

## Sử dụng nó

Hãy dùng khung kiểm chứng trên một đối tượng mới theo thứ tự sau.

1. Tự dựng đối tượng và giữ lại lệnh biên dịch. Đọc bảng ký hiệu của nó trước khi mở bất kỳ công cụ nào để biết có bao nhiêu hàm và phần đệm nằm ở đâu.
2. Thu thập từng công cụ một lần ở chế độ không giao diện. Lưu đầu ra thô và lệnh chính xác bên cạnh đối tượng. Một sự bất đồng mà bạn không thể đọc lại thì không phải là một phát hiện.
3. Kiểm tra địa chỉ gốc. Chọn một hàm và xác nhận mọi công cụ đặt nó tại cùng offset sau khi bạn trừ đi địa chỉ `.text` của chúng. Nếu một công cụ không làm vậy, hãy dừng lại và tìm hiểu công cụ đó đã nạp gì.
4. So sánh điểm bắt đầu chỉ thị trước. Nếu các bộ dựng đồ thị bất đồng ở đây, phần còn lại của phép so sánh nói về việc giải mã chứ không phải phân tích.
5. So sánh khối và cạnh, và đọc ghi chú của từng công cụ trước khi phán xét một số đếm. Một `switch_op`, một `COMPUTED_JUMP` hoặc một nút đích không thể giải quyết giải thích phần lớn khác biệt.
6. Kế toán từng byte. Phần đệm mà một công cụ nhận là một heuristic đang hoạt động. Byte ký hiệu mà một công cụ để lại là một lượt đi bộ đã dừng. Byte ký hiệu mà không bộ dựng đồ thị nào nhận là dữ liệu.
7. Ghi lại những công cụ bạn không chạy. Mô tả từ tài liệu hữu ích và là một loại bằng chứng khác với bản ghi.

## Phòng thí nghiệm tương tác

### Lab A: một hàm, bốn địa chỉ gốc

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape/code
python3 -q
```

Chạy:

```python
from main import *
views = load_views("ledger-x86_64-O1.o")
{tool: hex(view.base) for tool, view in views.items()}
{tool: hex(view.functions["grade"].start + view.base) for tool, view in views.items()}
```

Hãy viết bốn địa chỉ thô xuống trước khi chạy dòng thứ hai và kiểm tra chúng với bảng trong bài học. Sau đó thay `grade` bằng `grade_label` và tính bằng tay xem nó nằm ở đâu trong Ghidra.

### Lab B: bảng nhảy từ bốn phía

```python
report = compare("ledger-x86_64-O0.o")
report["functions"]["grade"]["blocks"]
report["functions"]["grade"]["edgesMissingPerTool"]["radare2"]
report["notes"]["rizin"]
report["notes"]["ghidra"]
report["bytes"]["radare2"]["misses"]
```

Đếm các cạnh mà radare2 thiếu và khớp từng cạnh với một dòng trong bản liệt kê `-O0` từ bài 33. Sau đó đọc ghi chú của Ghidra và tìm nhãn `switchD` trong bản ghi Ghidra.

### Lab C: cờ háo hức đối nghịch với thunk

```python
translate("48 83 ec 10")["pcodeLike"]
translate("48 83 ec 10")["vexLike"]
translate("83 f9 04")["vexLike"]
{row["name"]: (row["pcode"]["ops"], row["vex"]["statements"]) for row in observed_ir()["instructions"]}
```

Tìm hằng `cc_op` trong cả hai đầu ra và giải thích vì sao cái này là 8 còn cái kia là 7. Sau đó thử `translate("48 01 c8")` và đọc `TranslateError`.

### Lab D: cái bẫy dưới năm công cụ

```python
report = compare("sweep-trap.o")
report["functions"]["lookup"]["instructionStarts"]
report["bytes"]["dataInsideSymbols"]
report["functionStarts"]["angr"]
```

Hãy giải mã các byte `31 c0 90 48 83 c0 01` trên giấy theo cách một lượt quét làm, rồi theo cách một lượt duyệt đệ quy làm sau `jmp`. Khớp hai bản liệt kê của bạn với các điểm bắt đầu thừa và thiếu mà khung kiểm chứng báo cáo.

## Bài thực hành

Hãy thêm bản ghi thứ năm và mở rộng khung kiểm chứng.

Yêu cầu:

- Chọn một công cụ mà bài học này không ghi lại và bạn có thể chạy trên máy mình: `objdump` của GNU, LIEF với Capstone, một phiên Binary Ninja Free được xuất bằng tay, hoặc Ghidra với một bộ bộ phân tích khác. Ghi lại đầu ra của nó trên cả bốn đối tượng với lệnh và phiên bản chính xác trong `captures.json`.
- Viết một bộ phân tích biến bản ghi thành một `ToolView` với địa chỉ gốc của công cụ, các chỉ thị, các hàm, các khối ở nơi công cụ có chúng, và các cạnh ở nơi công cụ có chúng.
- Thêm công cụ vào `TOOLS` và, nếu nó dựng đồ thị, vào `DESCENT_TOOLS`. Chạy bản minh họa và đọc những gì đã thay đổi trong các tập đa số.
- Viết một bài kiểm thử khẳng định số khối của công cụ trên `ledger-x86_64-O1.o` và một bài kiểm thử khẳng định cách nó xử lý bảng bẫy.
- Viết một đoạn cho bài học nói, bằng chính từ ngữ của công cụ, nó gọi trình nạp, trình phân tích mã máy và CFG là gì.

Thành công có nghĩa là `python3 code/main.py` báo cáo công cụ mới trong `captureTools`, mọi hàm trong `ledger-x86_64-O1.o` vẫn giữ `allDescentToolsAgree` là true, và các phát hiện cho `sweep-trap.o` nói rõ công cụ mới đã làm gì với các byte `0x10` đến `0x14`.

## Sản phẩm của bài học

Bài học này bao gồm `outputs/skill-the-reverse-engineering-landscape.md`. Dùng nó để chạy nhiều công cụ trên một đối tượng bạn đã tự dựng, quy đổi địa chỉ của chúng về một địa chỉ gốc, và báo cáo theo từng hàm nơi chúng đồng ý về điểm bắt đầu chỉ thị, khối và cạnh, cùng những byte mà từng công cụ phát minh hoặc bỏ sót. Nó yêu cầu các bản ghi kèm lệnh và phiên bản được ghi lại, một bảng ký hiệu đọc từ tệp, và một phát biểu cho biết công cụ nào chỉ được mô tả từ tài liệu.

## Kiểm tra nó

Chạy bản minh họa và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Việc kiểm tra phải chứng minh:

- trình đọc ELF tìm thấy bốn ký hiệu hàm trong `ledger-x86_64-O1.o` với kích thước 16, 46, 31 và 63, cùng hai khoảng đệm
- các bản ghi lượt quét chứa 86, 56, 84 và 11 chỉ thị cho bốn đối tượng
- radare2 và rizin báo cáo cùng các chỉ thị, khối và cạnh trên `ledger-x86_64-O1.o`, và chỉ radare2 có văn bản `pdc`
- angr đánh dấu `sub_40003e` và `sub_40005f` là các hàm không có ký hiệu
- các khối của Ghidra cho `total` là năm khối của bài 33 và các luồng lệnh gọi của nó không phải cạnh đồ thị
- mọi công cụ đặt `grade` tại offset `0x10` sau khi bỏ địa chỉ gốc của chúng
- mọi công cụ đồng ý về mọi điểm bắt đầu chỉ thị trong mọi hàm của `ledger-x86_64-O1.o`
- bốn bộ dựng đồ thị báo cáo 3, 3, 5, 4 khối và 2, 3, 5, 4 cạnh ở đó, với các tập cạnh giống hệt nhau
- `total` ở `-O2` có 10 khối và 13 cạnh trong mọi bộ dựng đồ thị
- `grade` ở `-O0` có 3, 8, 8 và 9 khối cùng 2, 11, 7 và 12 cạnh trong radare2, rizin, angr và Ghidra, với lý do trong ghi chú của từng công cụ
- `grade_label` ở `-O0` là một khối ở mọi nơi trừ angr, công cụ kết thúc một khối tại lệnh gọi
- angr phát minh ra một hàm cho mỗi khoảng đệm cộng với một hàm trên bảng bẫy, và không công cụ nào khác phát minh hoặc bỏ sót một hàm
- lượt quét thêm các điểm bắt đầu `0x10`, `0x12`, `0x13` và mất `0x14` trên bẫy, và không bộ dựng đồ thị nào giải mã `0x10` đến `0x14`
- các phát hiện gọi tên vùng bị bỏ sót trong radare2 và mọi hàm được phát minh trong angr
- manifest ghi lại một phiên bản và một lệnh cho cả 21 tệp bản ghi
- ba công cụ dịch ngược `grade`, và chỉ Ghidra gộp thành ngữ phép chia
- bộ dịch ghi CF, OF, SF, ZF, PF một cách háo hức trong một kiểu và một thunk `cc_op` trong kiểu kia, không ghi thanh ghi nào cho `cmp`, và không ghi cờ nào cho `movslq`
- bộ dịch từ chối các dạng bộ nhớ, opcode khác, bit REX thừa và độ dài sai
- số `cc_op` 8 và 7 của bộ dịch bằng các số trong VEX đã ghi lại
- các phép nâng đã ghi lại cho 9, 1, 10 thao tác P-code và 7, 4, 7 câu lệnh VEX cho ba chỉ thị
- dòng thời gian chạy từ 1973 đến 2026 theo thứ tự, quy trình có tám giai đoạn và sáu công cụ với một thuật ngữ trong mọi ô, và hai công cụ đóng được đánh dấu là chưa chạy
- hình vẽ tương tác nhúng cùng dữ liệu mà khung kiểm chứng tạo ra

## Các kiểu thất bại khi triển khai trong thực tế

| Thất bại | Báo cáo yếu nói gì | Khung kiểm chứng phải chứng minh gì |
|---|---|---|
| Địa chỉ thô từ các công cụ khác nhau | "các công cụ không thống nhất về vị trí của grade" | một offset sau khi bỏ mỗi địa chỉ gốc, được kiểm tra trên một hàm |
| Số khối được dùng như thước đo mã tìm được | "Ghidra tìm được nhiều mã nhất" | cùng các điểm bắt đầu chỉ thị, với khối thừa được giải thích bằng một nhãn |
| Một công cụ làm chuẩn | "objdump cho thấy các byte bảng là chỉ thị" | lượt quét là quét tuyến tính; ba bộ dựng đồ thị để các byte đó không được nhận |
| Hàm ở phần đệm được coi là phát hiện | "angr tìm thêm được bảy hàm" | mỗi hàm nằm trong một khoảng đệm hoặc trên dữ liệu, và không hàm nào có ký hiệu |
| Lượt đi bộ đã dừng được báo cáo là mã chết | "bốn khối trường hợp không thể tới được" | 36 byte bị một công cụ bỏ sót và được ba công cụ khác tới |
| So sánh số cạnh mà không đọc ghi chú | "rizin và Ghidra không thống nhất về grade" | cùng bốn đích được tính toán, thêm một lần tách tại một nhãn |
| Phép số học của trình dịch ngược được đọc như chương trình | "hàm nhân với 1717986919" | thành ngữ từ bài 34, được một công cụ gộp và bị công cụ khác để lại |
| Một công cụ đóng được mô tả như thể đã chạy | "Binary Ninja báo cáo năm khối" | hình vẽ và bảng đánh dấu nó là chỉ theo tài liệu |
| Bản ghi không kèm lệnh | "chúng tôi đã chạy radare2" | manifest có phiên bản, lệnh và ngày cho mọi tệp |
| Một IR không có cờ bị đọc như một phép nâng mất mát | "VEX đã làm rơi các cờ" | thunk trong `cc_op`, `cc_dep1`, `cc_dep2`, được đánh giá tại nhánh |

## Quy tắc vận hành

Hãy thu thập mỗi công cụ một lần cùng lệnh và phiên bản của nó, quy đổi mọi địa chỉ về một địa chỉ gốc, và so sánh điểm bắt đầu chỉ thị trước khối rồi mới đến cạnh. Hãy kế toán từng byte thành được nhận, phần đệm, dữ liệu hoặc bị bỏ sót. Đọc ghi chú của chính công cụ trước khi phán xét số đếm của nó, và hãy nói rõ công cụ nào bạn chỉ đọc về chúng.

## Đọc thêm

- [Cifuentes, "Reverse Compilation Techniques", PhD thesis, QUT (1994)](https://eprints.qut.edu.au/36820/)
- [Cifuentes and Gough, "Decompilation of Binary Programs", Software: Practice and Experience (1995)](https://doi.org/10.1002/spe.4380250706)
- [Van Emmerik, "Static Single Assignment for Decompilation", PhD thesis, University of Queensland (2007)](https://espace.library.uq.edu.au/view/UQ:158682)
- [Schwartz, Lee, Woo, Brumley, "Native x86 Decompilation Using Semantics-Preserving Structural Analysis and Iterative Control-Flow Structuring" (USENIX Security 2013)](https://www.usenix.org/conference/usenixsecurity13/technical-sessions/presentation/schwartz)
- [Yakdan et al., "No More Gotos" (NDSS 2015)](https://www.ndss-symposium.org/ndss2015/ndss-2015-programme/no-more-gotos-decompilation-using-pattern-independent-control-flow-structuring-and-semantics/)
- [Basque et al., "Ahoy SAILR! There is No Need to DREAM of C" (USENIX Security 2024)](https://www.usenix.org/conference/usenixsecurity24/presentation/basque)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse)
- [Flake, "Structural Comparison of Executable Objects" (DIMVA 2004)](https://dl.gi.de/items/7f573931-cb51-49ef-a12c-0452a9fb0ea4)
- [Maranzano and Bourne, "A Tutorial Introduction to ADB", Bell Labs (1977)](http://squoze.net/UNIX/v7/files/doc/18_adb.pdf)
- [Stallman, KTH lecture on GDB entering distribution (30 October 1986)](https://www.gnu.org/philosophy/stallman-kth.html)
- [Hex-Rays, "IDA: celebrating 30 years of binary analysis innovation"](https://hex-rays.com/blog/ida-celebrating-30-years-of-binary-analysis-innovation)
- [Guilfanov, "Decompiler internals: microcode", Recon Brussels 2018 (slides)](https://www.recon.cx/2018/brussels/resources/slides/RECON-BRX-2018-Decompiler-internals-microcode.pdf)
- [Hex-Rays, microcode view and maturity levels](https://docs.hex-rays.com/core/decompiler/how-tos/microcode-view)
- [Hex-Rays, IDA 9.4 release notes](https://docs.hex-rays.com/release-notes/9_4)
- [Hex-Rays, IDA Free](https://hex-rays.com/ida-free)
- [Ghidra releases (12.1.4)](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Ghidra P-code reference](https://github.com/NationalSecurityAgency/ghidra/blob/master/GhidraDocs/languages/html/pcoderef.html)
- [Ghidra decompiler source, main work flow and Action classes](https://github.com/NationalSecurityAgency/ghidra/tree/master/Ghidra/Features/Decompiler/src/decompile/cpp)
- [Ghidra analyzeHeadless README](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/RuntimeScripts/support/analyzeHeadlessREADME.md)
- [Binary Ninja, BNIL overview](https://docs.binary.ninja/dev/bnil-overview.html)
- [Binary Ninja, "Architecture Agnostic Function Detection in Binaries" (2017)](https://binary.ninja/2017/11/06/architecture-agnostic-function-detection-in-binaries.html)
- [Binary Ninja, batch processing and headless licences](https://docs.binary.ninja/dev/batch.html)
- [Binary Ninja 6.0 "Krypton" release post](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html)
- [Binary Ninja Free](https://binary.ninja/free/)
- [radare2 book, ESIL](https://book.rada.re/emulation/esil.html)
- [radare2 book, decompilers](https://book.rada.re/arch/decompile.html)
- [radare2 releases (6.2.4)](https://github.com/radareorg/radare2/releases)
- [rizin, RzIL design notes](https://github.com/rizinorg/rizin/blob/dev/doc/rzil.md)
- [rizin releases (0.9.1)](https://github.com/rizinorg/rizin/releases)
- [Announcing Rizin (8 December 2020)](https://rizin.re/posts/announcing-rizin/)
- [Cutter releases (2.5.0)](https://github.com/rizinorg/cutter/releases)
- [angr documentation, CFG recovery](https://docs.angr.io/en/latest/analyses/cfg.html)
- [angr documentation, the decompiler and its analysis passes](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [angr documentation, intermediate representation (VEX)](https://docs.angr.io/en/latest/advanced-topics/ir.html)
- [angr on PyPI (10.0.3)](https://pypi.org/project/angr/)
- [pypcode on PyPI](https://pypi.org/project/pypcode/)
- [llvm-objdump command guide](https://llvm.org/docs/CommandGuide/llvm-objdump.html)
- [GNU objdump manual](https://sourceware.org/binutils/docs/binutils/objdump.html)
- [LIEF documentation](https://lief.re/doc/stable/index.html)
- [Capstone releases](https://github.com/capstone-engine/capstone/releases)
- [BinDiff releases (v8, open source)](https://github.com/google/bindiff/releases/tag/v8)
- [Diaphora](https://github.com/joxeankoret/diaphora)
- [Hopper Disassembler downloads](https://www.hopperapp.com/download.html)
- [Compiler Explorer](https://github.com/compiler-explorer/compiler-explorer)
- [LLDB announced as an LLVM subproject (2010)](https://blog.llvm.org/2010/06/new-lldb-debugger.html)
- [Boomerang decompiler](https://boomerang.sourceforge.net/)
- [Tan et al., "LLM4Decompile" (EMNLP 2024)](https://aclanthology.org/2024.emnlp-main.203/)
- [Gao et al., "DecompileBench" (Findings of ACL 2025)](https://aclanthology.org/2025.findings-acl.1194/)
- [Liu, Raff, Micinski, "When LLM Decompilers Recompile More and Preserve Less" (2026)](https://arxiv.org/abs/2609.05370)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/rebuild-and-prove-equal) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/calling-conventions-and-stack-frames)
