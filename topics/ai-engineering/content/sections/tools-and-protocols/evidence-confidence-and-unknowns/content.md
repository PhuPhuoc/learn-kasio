---
schema: 1
id: evidence-confidence-and-unknowns
legacyId: phase-13-tools-and-protocols/35-evidence-confidence-and-unknowns
title: Bằng chứng, độ tin cậy và điều chưa biết trong phân tích nhị phân
order: 35
numLabel: "35"
durationMin: 105
type: Thực hành dựng
language: Python, C
prereq: Phase 13 · 32 (ELF từ đầu), Phase 13 · 33 (disassembly và luồng điều
  khiển), Phase 13 · 34 (lifting sang mã giả)
summary: Một phát hiện về chương trình đã biên dịch là một bản ghi có hash, độ
  tin cậy, thẩm quyền và danh sách những gì nó không thể cho thấy.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/docs/en.md
---

## Mục tiêu học tập

- Dựng một bản ghi bằng chứng theo mô hình `Evidence` của rea với độ tin cậy `observed`, `derived` và `inferred`.
- Tính id hash nội dung giữ nguyên khi tệp được chuyển sang thư mục khác.
- Ghi lại những gì mỗi provider không thể cho thấy dưới dạng các giới hạn đi kèm bản ghi.
- Từ chối nêu một kết quả cho đến khi có một lần chạy quan sát được của hàm chống đỡ kết quả đó.
- Giữ các điều chưa biết còn lại dưới dạng bản ghi có phiên bản nối bằng chuỗi hash.
- Lưu câu trả lời của provider dưới một khóa chính xác và từ chối phát lại câu trả lời cũ.

## Vấn đề

Bạn hỏi một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* rằng `grade` trong `ledger-x86_64-O1.o` trả về gì với điểm số 55. Tác nhân gọi rea, đọc mã giả Ghidra và trả lời 0. Một người đánh giá hỏi tác nhân làm sao biết được điều đó. Tác nhân có một khối văn bản mà Ghidra đã in ra. Với đường đi mặc định, văn bản đó đọc là `uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);`. Các byte tại điểm đó nói `xor eax, eax`.

Cả biểu thức lẫn lệnh đều cho ra 0 với mọi đầu vào. Tác nhân không biết điều đó. Nó tin văn bản vì văn bản do một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tạo ra. Một nghiên cứu năm 2026 chạy ba tác nhân trên 24 nhiệm vụ đảo ngược mã ([NDSS BAR 2026](https://www.ndss-symposium.org/wp-content/uploads/bar2026-58.pdf)). Nghiên cứu chỉ ra bốn điểm yếu lặp lại: thiên lệch huấn luyện, quá tin vào quan sát, giới hạn ngữ cảnh và sự kiên trì với kế hoạch. Một nghiên cứu khác năm 2026 cài văn bản vào bên trong tệp nhị phân và thấy rằng các mô hình đề xuất hành động không an toàn được cài vào trong 35 trên 40 trường hợp ([arXiv 2607.12507](https://arxiv.org/abs/2607.12507)).

rea 6.5.0 cho tác nhân một bộ từ vựng cho vấn đề này. Mọi lời gọi công cụ thành công tạo ra một bản ghi `Evidence` với `confidence` là `observed`, `derived` hoặc `inferred`, một `authority` và một danh sách `limitations`. Tệp kỹ năng đi kèm dặn tác nhân: "Every conclusion must distinguish observations, inferences, and unknowns. Cite Evidence IDs, preserve limitations and incomplete coverage, and never imply that static analysis observed execution.".

Có ba điều rea để lại cho bạn. Các snapshot của nó lưu lại kết quả truy vấn chính xác, không phải phân tích. Bước xác minh của nó chấp nhận một tuyên bố khi một khía cạnh so sánh không đổi, và chính chú thích của nó nói rằng một lần chấp nhận như vậy "does not establish global implementation equivalence.". Sổ cái nghĩa vụ (obligation ledger) của nó chỉ lấy ứng viên từ JavaScript và các đồ thị được quản lý, nên một hàm native không bao giờ đạt tới `verified` qua nó.

Bài học này dựng phần còn thiếu bằng Python thuần. Bạn viết một sổ cái lưu mọi sự kiện về fixture dưới dạng bản ghi có hash nội dung. Bạn đưa ra dự đoán về `percent_change` và `grade`, đánh dấu chúng là `inferred`, rồi kiểm tra chúng bằng các lần chạy một chương trình kiểm thử do chính bạn biên dịch. Bạn nhập hai bản ghi rea thật cùng snapshot chúng xuất phát từ đó, và sổ cái của bạn tính lại mọi hash mà rea đã ghi.

![Sơ đồ minh họa](assets/re-evidence-ledger.png)

## Ba từ cho độ tin cậy, năm từ cho thẩm quyền

`confidence` là một enum có ba giá trị, không bao giờ là một con số. `authority` có năm giá trị. Khi một provider không nói gì, rea dùng `shipped-artifact` với `observed`.

| Giá trị | Ý nghĩa trên fixture | Bản ghi trong bài này |
|---|---|---|
| `observed` | Một sự kiện đọc từ byte hoặc từ một lần chạy | Các lần đọc section và symbol của trình đọc ELF, hai bản ghi Ghidra, 17 lần chạy trên host |
| `derived` | Một sự kiện tính từ các bản ghi quan sát được | Mô hình bảng switch, mô hình phép chia, mọi biến đổi unknown |
| `inferred` | Một kỳ vọng mà chưa quan sát nào khẳng định | 18 dự đoán |
| `shipped-artifact` | Tệp trên đĩa chính là nguồn | Mọi lần đọc `ledger-x86_64-O1.o` |
| `controlled-replay` | Một lần chạy do bạn kiểm soát tạo ra sự kiện | Các lần chạy `harness.c` trên host |
| `analyst-inference` | Phán đoán của chính bạn | Dự đoán và các biến đổi unknown |
| `historical-reference` | Một cây nguồn hoặc tài liệu cũ | Không có ở đây |
| `external-service` | Một dịch vụ nằm ngoài tệp và host | Không có ở đây |

Hai sự nhầm lẫn tốn thời gian nhất. Sự nhầm đầu tiên coi mã giả như một quan sát về hành vi. Nó chỉ là quan sát về những gì Ghidra in ra. Sự nhầm thứ hai coi một danh sách rỗng là bằng chứng về sự vắng mặt. Ghi chú thiết kế của rea rất chặt chẽ: "Missing coverage is unknown, not absence.". Sổ cái trong `code/main.py` mã hóa cả hai quy tắc này.

## Bản ghi

Một bản ghi có đúng mười sáu trường, và rea 6.5.0 từ chối mọi trường khác. `code/main.py` giữ nguyên tên như rea, nên một bản ghi từ bên nào cũng hợp lệ ở bên kia. Trường thứ mười sáu, `relationship_coverage`, cho biết danh sách caller hoặc callee đầy đủ đến mức nào. Giá trị của nó là `complete`, `partial` hoặc `unknown`, hay `null` khi thao tác không báo cáo quan hệ gọi nào.

| Trường | Nội dung |
| --- | --- |
| `evidence_id` | `ev_` và 64 chữ số hex, một hash của nội dung |
| `subject` | `name`, `digest.sha256`, `format`, `architecture`, `local_path` hoặc `null` |
| `provider` | `id`, `name`, `version` hoặc `null` |
| `analysis_profile` | Thiết lập của provider cùng digest của chúng, hoặc `null`, luôn hiện diện |
| `predicate_type` | Một nhãn, mặc định là `rea.analysis` |
| `operation`, `parameters` | Công cụ và đầu vào của nó |
| `raw_result`, `normalized_result` | Đầu ra của provider và kết quả chuẩn hóa |
| `confidence`, `authority` | Các enum ở trên |
| `environment` | `id`, `platform`, `architecture`, `isolation` hoặc `null` |
| `limitations` | Các câu văn xuôi thuần |
| `relationship_coverage` | `status` là `complete`, `partial` hoặc `unknown` kèm chẩn đoán, hoặc `null` |
| `locations` | `address`, `address-range`, `artifact-path`, `file-offset`, `file-offset-range` |
| `evidence_links` | Các id `ev_` mà bản ghi này dựa vào |

Đây là bản ghi thật mà rea ghi cho `grade`, đã cắt bớt các trường không quan trọng ở đây. Tệp đầy đủ là `code/fixtures/rea-evidence-grade.json`, 37.573 byte.

```json
{
  "evidence_id": "ev_67b6d3f992eaf49a2e16de084b6ebfdd9884e8c5c7f75e175b7bb20f4f748ce1",
  "subject": {
    "name": "ledger-x86_64-O1.o",
    "digest": { "sha256": "9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f" },
    "format": "elf",
    "architecture": "x86_64",
    "local_path": "/private/tmp/aiefs-re/phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/code/fixtures/ledger-x86_64-O1.o"
  },
  "provider": { "id": "ghidra", "name": "Ghidra", "version": "12.1.4" },
  "analysis_profile": {
    "provider": { "id": "ghidra", "name": "Ghidra", "version": "12.1.4" },
    "parameters": { "jump_table_evidence": "typed-case-default-blocks-v1", "import_mode": "ephemeral-source-immutable" },
    "digest": "9c7f6b24be69294e61da046e4583e3856cb9e40433b149c1bf8bb534d2fe03ef"
  },
  "operation": "analyze_function",
  "parameters": { "procedure": "grade" },
  "confidence": "observed",
  "authority": "shipped-artifact",
  "environment": null,
  "limitations": [
    "Default-space addresses use lowercase 0x-prefixed hexadecimal; other address spaces use <percent-encoded-space>:0x<hex>.",
    "Resolved reference metadata identifies computed, indirect, external, call, jump, and data edges; unresolved targetless flows remain unknown, and function classifications distinguish thunks and externals."
  ],
  "relationship_coverage": {
    "status": "complete",
    "diagnostics": [
      "Only resolved Ghidra call references are returned; unresolved computed or indirect calls remain unknown, while function classifications distinguish thunks and externals."
    ]
  },
  "locations": [],
  "evidence_links": []
}
```

Đối tượng `parameters` thật của profile có 25 khóa. Danh sách `limitations` thật có mười câu. Hãy giữ chúng. Một giới hạn là một phần của nội dung, nên bỏ một câu sẽ làm đổi id, và khi đó sổ cái của bạn sẽ từ chối bản ghi.

Hãy để ý những gì bản ghi không nói. `environment` là `null` vì Ghidra đọc một tệp và không chạy gì cả. `locations` rỗng vì thao tác này báo cáo địa chỉ bên trong `normalized_result`. `relationship_coverage` có trạng thái `complete`. Chẩn đoán của nó nói rằng chỉ các tham chiếu lời gọi Ghidra đã phân giải mới được trả về, còn các lời gọi tính toán hoặc gián tiếp chưa phân giải vẫn chưa biết. Vậy danh sách caller và callee chỉ đầy đủ đối với các lời gọi đã phân giải.

## Id là hash của nội dung, và đường dẫn không nằm trong đó

rea tính `evidence_id` bằng `ev_` cộng SHA-256 trên JSON chuẩn hóa RFC 8785 của một phép chiếu bản ghi. Phép chiếu giữ `digest`, `format` và `architecture` của subject và bỏ `name` cùng `local_path`. Nó bỏ `relationship_coverage` khi giá trị là `null`, nên một bản ghi không có quan hệ gọi giữ nguyên id như trước khi trường này tồn tại. Mọi thứ khác, kể cả `raw_result` và mọi giới hạn, đều được băm.

RFC 8785 sắp xếp các khóa của đối tượng, xóa khoảng trắng và cố định dạng số cùng chuỗi. Với các bản ghi mà số đều là số nguyên, thư viện chuẩn của Python tạo ra đúng các byte đó:

```python
def canonical_json(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
```

`code/main.py` từ chối số thực trước khi băm, vì RFC 8785 và Python in một số số thực khác nhau. Hai bản ghi rea và snapshot không chứa số thực, nên công thức này tái tạo đúng mọi hash của rea:

| Giá trị rea | Tính lại bởi `code/main.py` |
|---|---|
| `ev_67b6d3f992eaf49a…` cho `grade` | bằng nhau |
| `ev_e88b10dc0c6400e5…` cho `percent_change` | bằng nhau |
| digest profile `9c7f6b24be69294e…` trên `{provider, parameters}` | bằng nhau |
| `query_26122aebe9d8abae…` cho mục snapshot `grade` | bằng nhau |
| `query_0f95ef38038d3666…` cho mục `percent_change` | bằng nhau |

Vì sao loại trừ đường dẫn? Cùng một quan sát trên cùng các byte sẽ có cùng id trên mọi máy và trong mọi thư mục. `local_path` trong danh sách trên chỉ một thư mục trên một máy Mac. Id không đổi khi bạn sao chép fixture sang `/home/you/re`. `rebind_subject_path()` cho phép bạn hiển thị một bản ghi dưới đường dẫn mới. Nó từ chối khi `sha256`, `format` hoặc `architecture` khác đi. rea 6.5.0 làm tương tự với `rebindEvidenceToTargetPath` khi nó phát lại một bản ghi snapshot cho một target ở đường dẫn mới.

`validate_evidence()` tính lại id và từ chối nếu lệch, với câu của rea, "Evidence semantic identifier does not match its record". Nó cũng từ chối bản ghi có `analysis_profile.provider` khác với `provider`. Kiểm thử `test_tampered_id_and_mismatched_profile_are_rejected` sửa một dòng mã giả bên trong bản ghi `grade` thật và xem sổ cái từ chối nó.

## Tự quan sát đối tượng

Trước bất kỳ provider nào, sổ cái đọc tệp. `observe_object()` phân tích các header section ELF64, `.symtab`, `.strtab` và `.rela.text` bằng `struct.unpack_from`. Nó ghi một bản ghi `inspect_object` và một bản ghi `read_function_bytes` cho mỗi ký hiệu hàm. Cả năm đều là `observed` với thẩm quyền `shipped-artifact`, vì nguồn là tệp trên đĩa.

| Bản ghi | Nội dung | Id |
|---|---|---|
| `inspect_object` | Năm section với offset, kích thước và hash; bốn hàm; ba relocation | `ev_645e0a145f28bd5c…` |
| `read_function_bytes percent_change` | 16 byte tại `.text+0x00` | `ev_2572a7d254ad15cb…` |
| `read_function_bytes grade` | 46 byte tại `.text+0x10`, SHA-256 `ffcb75c2a7bb1104…` | `ev_a467c2427bfc0c56…` |
| `read_function_bytes total` | 31 byte tại `.text+0x40` | `ev_b1e845cea2543073…` |
| `read_function_bytes grade_label` | 63 byte tại `.text+0x60` | `ev_c50041be26e6b7f4…` |

`llvm-objdump -t` đồng ý: `grade` ở `0000000000000010` với kích thước `2e`. Ba relocation trong `.rela.text` là `R_X86_64_PC32` nhắm vào `.rodata` tại các offset `0x36`, `0x84` và `0x93`, với addend `0x10`, `0x24` và `-0x4`. Mỗi bản ghi mang một vị trí `file-offset-range` và một giới hạn: "Section bytes are read from the file on disk. The reader applies no relocation and runs no code."

Bài 32 dựng đầy đủ trình đọc này. Ở đây nó dài 60 dòng, vì bài này nói về những gì bạn ghi lại về lần đọc.

## Suy ra bảng, và nói rằng bạn đã suy ra nó

46 byte của `grade` chứa bốn mẫu mà bài 33 đã giải mã:

| Byte | Lệnh | Offset trong `grade` |
|---|---|---|
| `48 69 c0 67 66 66 66` | `imul rax, rax, 0x66666667` | 3 |
| `48 c1 f9 22` | `sar rcx, 34` | 13 |
| `83 c1 fa` | `add ecx, -6` | 23 |
| `83 f9 04 77 0c` | `cmp ecx, 4` rồi `ja` | 28 |

Nhân với `0x66666667` rồi dịch đi 34 bit là phép chia có dấu cho 10. Tệp không chứa số 10. `derive_grade_model()` ghi sự kiện đó dưới dạng một giới hạn: "The divisor 10 is a derivation from the multiplier 0x66666667 and the shift 34. The file holds no 10."

Lệnh `add ecx, -6` đặt case đầu tiên là 6. Lệnh `cmp ecx, 4` với bước nhảy không dấu nhận năm case, từ 6 đến 10.

Lệnh `lea` tại `.text+0x33` mang relocation với addend `0x10`. Một relocation PC32 đo từ cuối phần dịch chuyển 4 byte, nên bảng bắt đầu tại `.rodata+0x14`. Năm từ little-endian ở đó đọc ra `1, 2, 3, 4, 4`. Lệnh switch trong `ledger.c` trả về 1 cho 60 đến 69, 2 cho các số bảy mươi, 3 cho các số tám mươi và 4 cho 90 đến 100. Trình biên dịch đã biến switch thành một bảng tra cứu giá trị trả về.

Bản ghi thu được `ev_605106bff2d9998f…` có `confidence` là `derived`, và `evidence_links` của nó chỉ tên hai bản ghi quan sát được mà nó dựa vào. Xóa bản ghi byte khỏi sổ cái thì bản ghi derived có một liên kết treo. Hình ở trên cho thấy trạng thái đó khi bạn tắt `ev_a467c242…`.

Giờ hãy so sánh với Ghidra. Mã giả của nó cho cùng các byte:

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

Ghidra đã áp dụng relocation và đặt tên bảng là `DAT_001000b4`, tức `.rodata+0x14` sau khi nó đặt `.text` tại `0x100000`. Nó khôi phục được phép chia cho 10 và năm case. Với giá trị mặc định, nó in một biểu thức luôn bằng 0 mà không hề nói ra số 0. P-code trong `native_value_flow` đánh dấu các thao tác đó là `is_dead: true`. Bản ghi là một quan sát trung thực về Ghidra. Ý nghĩa bạn đọc từ nó là derived, và giá trị bạn kỳ vọng từ một lần chạy là inferred.

Bản ghi `percent_change` cho thấy thất bại còn lại. Chữ ký của Ghidra đọc là `undefined1 [16] percent_change(int param_1,int param_2,ulong param_3)`. Mã nguồn nói `int percent_change(int before, int after)`. Lệnh `idiv` ghi vào `EDX:EAX`, và nhánh số 0 không chạm vào `EDX`, nên trình dịch ngược suy ra kiểu trả về 16 byte và một tham số thứ ba. `native_api.return_type.confidence` của chính nó cho `grade` là `"low"`. Hãy coi một chữ ký được khôi phục là suy luận của provider, và ghi lại nó theo cách đó.

## Dự đoán là các bản ghi inferred

Một dự đoán là một khẳng định về hành vi mà chưa quan sát nào nêu ra. `claim_suite()` dựng mười tám dự đoán từ các mô hình derived và từ mã nguồn. `record_prediction()` lưu mỗi dự đoán dưới dạng một bản ghi có `confidence` là `inferred` và `authority` là `analyst-inference`, liên kết tới các bản ghi mà nó dựa vào.

| Khẳng định | Giá trị dự đoán | Dựa vào |
|---|---|---|
| `percent_change(12400, 15500)` | 25, từ 310000 / 12400 | Mô hình phép chia `ev_076a9167…` |
| `percent_change(0, 5)` | 0, chốt chặn số 0 | Mô hình phép chia |
| `percent_change(100, 50)` | -50 | Mô hình phép chia |
| `percent_change(-7, 3)` | -142, vì `idiv` cắt về phía 0 | Mô hình phép chia |
| `grade(55)` | 0, chỉ số -1 không qua được so sánh không dấu | Mô hình bảng `ev_605106bf…` |
| `grade(60)`, `grade(69)` | 1, 1 | Mô hình bảng |
| `grade(70)`, `grade(85)` | 2, 3 | Mô hình bảng |
| `grade(95)`, `grade(100)`, `grade(105)` | 4, 4, 4 | Mô hình bảng |
| `grade(110)`, `grade(-5)` | 0, 0 | Mô hình bảng |
| `total(1, 2, 3)`, `total()` | 6, 0 | Bản ghi nguồn `ev_2f1e6d25…` |
| `grade_label(85)` | `"B"` | Bản ghi nguồn và mô hình bảng |
| `grade(score)` cho 90 đến 100 | 4 cho cả mười một đầu vào | Mô hình bảng |

`predict()` dùng ngữ nghĩa C, không phải ngữ nghĩa Python. `c_div()` cắt về phía 0, và `wrap32()` gấp mọi giá trị trung gian vào 32 bit. Phép `//` của Python làm tròn về phía âm vô cực, nên `(3 - -7) * 100 // -7` cho -143 trong khi chương trình C cho -142. Bài 36 làm lưới này lớn hơn nhiều.

Mỗi dự đoán mở ra một điều chưa biết còn lại. Unknown đó yêu cầu bằng chứng `observed` với thẩm quyền `controlled-replay` và đề xuất một phép thử: `execute_function` trên bản dựng cho host. Phần tiếp theo tạo ra bằng chứng đó. Câu hỏi cho khẳng định grade đầu tiên đọc là "Does grade(95) == 4 hold when the compiled function runs?"

## Kiểm tra chúng bằng một lần chạy

`code/fixtures/harness.c` bao gồm `ledger.c` và in một kết quả mỗi lần gọi. `observe_runs()` biên dịch nó bằng trình đầu tiên có trong `clang`, `cc` hoặc `gcc` trên PATH của bạn và chạy mỗi đầu vào trong lưới đúng một lần. Mỗi lần chạy trở thành một bản ghi:

```json
{
  "operation": "execute_function",
  "parameters": { "function": "grade", "args": [95] },
  "normalized_result": { "result": 4, "stdout": "4\n", "exit_code": 0 },
  "confidence": "observed",
  "authority": "controlled-replay",
  "environment": { "id": "host-process", "platform": "darwin", "architecture": "arm64", "isolation": "process" },
  "limitations": [
    "The run executed a host build of ledger.c, not the x86-64 object. The claim about the object rests on the shared source and on the compiler.",
    "One run observes one input. It proves nothing about other inputs."
  ]
}
```

Subject của bản ghi lần chạy là tệp nhị phân harness, một tệp Mach-O arm64 trên máy Mac này, với SHA-256 riêng. Provider là `course-harness` cùng dòng phiên bản của trình biên dịch, ở đây là `Apple clang version 17.0.0 (clang-1700.6.3.2)`. `evidence_links` chỉ tên bản ghi nguồn `ev_2f1e6d251543d017…`, vì lần chạy và đối tượng chỉ chia sẻ `ledger.c` và không chia sẻ gì khác.

Hãy đọc giới hạn đầu tiên hai lần. Tệp đối tượng x86-64 chưa bao giờ chạy trên máy này. Thứ đã chạy là một bản dựng thứ hai của cùng mã nguồn cho một kiến trúc khác. Đó vẫn là một quan sát, và là quan sát mạnh nhất có được nếu không có trình mô phỏng, nên khẳng định được chấp nhận kèm câu đó. Một báo cáo bỏ qua câu đó đã làm mất thông tin mà người đọc cần.

17 lần chạy một đầu vào đều đồng ý với các dự đoán. `code/fixtures/run-evidence.json` giữ 17 bản ghi đó cùng bản ghi nguồn, được xuất bằng `--record` vào ngày 2026-10-13. Khi không có trình biên dịch, `build_ledger()` nhập gói đó thay vì chạy, và báo cáo nói như vậy trong trường `runs`.

## Quy tắc thăng cấp

Một khẳng định chỉ chuyển từ inferred sang được chống đỡ thông qua các lần chạy quan sát được. `check_claim()` tìm các bản ghi `execute_function` có cùng hàm và đối số, so sánh mỗi kết quả với dự đoán, và đếm các đầu vào đã được phủ:

| Trạng thái | Điều kiện | Sổ cái hoàn tất của rea |
|---|---|---|
| `pass` | Mọi đầu vào có một lần chạy đồng ý và không lần nào phản đối | `pass` |
| `fail` | Có bất kỳ lần chạy nào phản đối | `fail` |
| `unknown` | Một số đầu vào có lần chạy, số khác không có | `unknown` |
| `unsupported` | Không đầu vào nào có lần chạy | `unsupported` |

`promote_claim()` là dạng chặt chẽ. Nó ném `ClaimError` khi bất kỳ id nào là `inferred` hoặc `derived`. Nó ném khi một id chỉ một lần chạy của hàm khác hoặc đối số khác. Nó ném khi danh sách rỗng, và khi các lần chạy phủ ít đầu vào hơn khẳng định. Bản ghi mã giả Ghidra và mô hình bảng đều tồn tại cho `grade(55)`, và không cái nào có thể thăng cấp nó. Tắt `ev_7be90c0c…` trong hình và xem khẳng định rơi xuống `unsupported` trong khi hai bản ghi về `grade` vẫn còn.

Khẳng định theo khoảng cho thấy trường hợp một phần. Chỉ hai trong mười một đầu vào của nó, 95 và 100, xuất hiện trong lưới lần chạy. `check_claim()` trả về `unknown` với `covered` là 2 trên 11, và `promote_claim()` từ chối với "2 of 11 inputs have observed runs". Sổ cái không làm tròn lên.

`completion_ledger()` mô phỏng `EvidenceCompletionLedger` của rea. Id của nó là `ecl_` cộng hash các bản ghi của nó, và `complete` chỉ đúng khi `pass` bằng `total`. Bản demo in `ecl_da64933ea13befed…` với `complete: false`, vì khẳng định theo khoảng đó.

## Điều chưa biết là các bản ghi có chuỗi hash

rea lưu một điều chưa biết còn lại dưới dạng một bản ghi chặt chẽ. `code/main.py` giữ nguyên các trường và các bất biến.

Id là `unk_` cộng SHA-256 trên `{domain, question, scope_digest}`, với khoảng trắng trong câu hỏi được thu gọn thành một khoảng trắng. Hai nhà phân tích hỏi cùng một câu về cùng một tệp sẽ có cùng id. `scope_digest` là SHA-256 của đối tượng.

Mọi thay đổi là một phiên bản mới. Phiên bản 1 có `previous_revision_digest` là `null`. Mọi phiên bản sau chỉ tên `revision_digest` của phiên bản trước, và digest bao gồm mọi trường trừ chính nó. `verify_unknown_chain()` duyệt danh sách và tính lại từng digest. Nó kiểm tra mỗi liên kết trỏ tới phiên bản trước. Nó kiểm tra bằng chứng biến đổi mà mỗi phiên bản chỉ tên có nằm trong sổ cái không.

Bản thân mỗi biến đổi là một bản ghi bằng chứng, như rea làm với provider `rea-unknown-registry`. Bản của chúng ta mang `confidence` là `derived`, `authority` là `analyst-inference`, và không có subject. Giới hạn của nó đọc là "A registry mutation records what the analyst decided. It is not proof of the answer."

Đó là lý do 81 bản ghi của bản demo gồm 36 bản ghi biến đổi derived: 18 lần mở và 18 lần cập nhật.

Ba bất biến được thực thi trên mọi phiên bản:

- Chỉ một unknown `resolved` mới mang `resolution`, và chỉ phiên bản 1 không có phiên bản trước.
- Một unknown `contradicted` chỉ tên ít nhất một id phản bác, và không id nào xuất hiện trong cả hai danh sách.
- Một resolution `verified` chỉ tên ít nhất một id bằng chứng có độ tin cậy và thẩm quyền cần thiết.

Quy tắc thứ ba là nơi sổ cái từ chối thường xuyên nhất. Ghi chú quy trình của rea nói "Only qualifying observed evidence can verify a resolution.". Vì vậy `resolve_unknown()` từ chối mô hình bảng, từ chối một bản ghi observed có thẩm quyền `shipped-artifact`, và chấp nhận bản ghi lần chạy `ev_f4ffbe8f922ec7fe…`. Phiên bản đã giải cho `grade(95)` là phiên bản 2, và `previous_revision_digest` của nó là `ffca840b55a8a188…`, digest của phiên bản 1.

`update_unknown()` nhận `expected_revision` và ném `revision-conflict` khi giá trị đã cũ, như công cụ `update_unknown` của rea làm. Phản ứng đúng là điều ghi chú của rea đưa ra: đọc lại phiên bản hiện tại và quyết định lại.

Một unknown vẫn mở sau bản demo: `unk_f2eb0d7f84c80a19…`, "Does grade(score) == 4 for every score from 90 to 100 hold when the compiled function runs?". Trạng thái của nó là `investigating`, các id chống đỡ gồm hai lần chạy, và phép thử của nó vẫn chỉ tên chín đầu vào chưa có lần chạy.

## Bộ nhớ đệm câu trả lời không phải cơ sở dữ liệu phân tích

rea có ba thứ trông giống bộ nhớ đệm. Snapshot đích của Ghidra là một bản sao riêng của đầu vào, được nhập với `-readOnly -deleteProject` và bị xóa khi đóng. `AnalysisSnapshotCache` trong bộ nhớ giữ tối đa 10.000 mục cho một danh tính tệp nhị phân. Tệp snapshot giữ `target`, `binding`, `entries`, `workflow_entries` và một `evidence_bundle`.

Khóa cache là `query_` cộng SHA-256 trên `{target, binding, operation, parameters}`. `target` là `{sha256, kind, format, architecture}`, và một target `raw-binary` còn có `entry_point`. `binding` là provider cùng toàn bộ profile phân tích, kể cả digest. Đổi bất kỳ tham số nào trong 25 tham số của profile, ví dụ `jump_table_evidence` từ `typed-case-default-blocks-v1` sang một `v2`, thì digest đổi, nên mọi khóa đều đổi.

`code/fixtures/rea-snapshot.json` là tệp rea ghi trong hai lần chạy, 142.690 byte. rea ghi nó với quyền chỉ chủ sở hữu, và bản được commit thì mọi người đều đọc được. Nó có hai mục và một evidence bundle chứa cùng hai bản ghi đó. `AnswerCache.import_snapshot()` tính lại từng `query_id` và từ chối tệp khi có bất kỳ id nào khác. Nó từ chối snapshot có `target` hoặc `binding` khác với cái đang hoạt động, với lời của rea là `profile_mismatch`. Nó từ chối snapshot có `format_version` không phải `course-answer-cache-1`.

Ba phép đo trên máy này. Truy vấn `grade` đầu tiên mất 8,6 s, với một lần nhập Ghidra mới. Truy vấn `percent_change` trên cùng snapshot mất 8,5 s, vì một truy vấn khác là một lần trượt cache. Truy vấn `grade` thứ ba mất 2,1 s và trả lại bản ghi y hệt với `evidence_id` y hệt. Phát lại trong bộ nhớ ở rea thêm giới hạn "Loaded from a local REA analysis snapshot; this call did not re-run the provider.". `lookup()` của chúng ta thêm một câu cùng loại, để người đọc phân biệt được lần phát lại với một câu trả lời mới.

Một biến đổi kết thúc cache. Trong rea 6.5.0, một lần đổi tên hoặc một bình luận xóa snapshot cache trước khi rea gửi lời gọi tới provider. Một phản hồi thất bại không thể chứng minh rằng lệnh ghi đã được hoàn tác, nên một lệnh ghi thất bại cũng dừng việc phát lại. Một lần nhập metadata làm thay đổi cơ sở dữ liệu cũng vậy.

## Vì sao một tác nhân cần điều này

Một tác nhân điều khiển rea qua MCP thấy toàn bộ bản ghi trong mọi lời gọi và có thể trích dẫn `evidence_id` trong báo cáo của mình. Nghiên cứu năm 2026 chỉ ra điều này đi chệch ở đâu. Quá tin vào đầu ra công cụ là một trong bốn điểm yếu của nghiên cứu NDSS BAR. Trong nghiên cứu văn bản bị cài vào, chỉ hiển thị nội dung nhị phân như dữ liệu vẫn để lại 15 đề xuất không an toàn trên 40, và kiểm tra nguồn gốc cùng cấp phép công cụ đã loại bỏ chúng. Một nghiên cứu thứ ba quan sát một tác nhân điều khiển Ghidra qua MCP ([arXiv 2606.06838](https://arxiv.org/abs/2606.06838)). Trong các tệp nhị phân có hàng trăm hàm, chỉ 10 đến 15 phần trăm được phân tích thật trước khi tác nhân tạo ra các stub.

Sổ cái trả lời từng điểm này bằng một bản ghi, và tác nhân chỉ báo cáo những gì sổ cái đang giữ. Một khẳng định không có lần chạy quan sát được là `unsupported`. Một khẳng định có một phần các lần chạy là `unknown`. Một văn bản của provider là `observed` về provider và không hơn gì nữa. Hãy đưa cho tác nhân tệp kỹ năng trong `outputs/` và biến sổ cái thành nơi duy nhất nó ghi kết luận. Điều đó đúng với Claude, Cursor, Codex, OpenClaw, Hermes, hay bất kỳ tác nhân nào đọc SKILL.md.

## Dựng thử

Chạy bản demo dùng thư viện chuẩn:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/main.py
```

Bản demo đọc đối tượng, nhập hai bản ghi rea, xác minh snapshot rea và suy ra hai mô hình. Sau đó nó ghi 18 dự đoán, mở 18 unknown, biên dịch và chạy harness, kiểm tra mọi khẳng định và giải 17 unknown. Hình dạng dự kiến:

```json
{
  "records": 81,
  "by_confidence": { "observed": 25, "derived": 38, "inferred": 18 },
  "rea_snapshot": { "entries": 2, "replay_hit": true, "stale_profile_refused": true },
  "grade_table": [1, 2, 3, 4, 4],
  "runs": "live: Apple clang version 17.0.0 (clang-1700.6.3.2)",
  "claims": [ { "claim_id": "grade(95)", "status": "pass", "covered": "1/1" }, { "claim_id": "grade(90..100)", "status": "unknown", "covered": "2/11" } ],
  "completion_ledger_id": "ecl_da64933ea13befed9483f8b00447bb3f4ceb74324c01e2515eff03f3af3ca750",
  "complete": false,
  "unknowns": { "resolved": 17, "investigating": 1 }
}
```

Nếu không có trình biên dịch C, `runs` đọc là `imported 17 recorded run records from run-evidence.json` và phần còn lại giữ nguyên.

Hãy đọc `code/main.py` theo thứ tự này:

1. `canonical_json()` và `compute_evidence_id()` giữ công thức hash và phép chiếu ngữ nghĩa.
2. `create_evidence()` và `validate_evidence()` dựng và kiểm tra một bản ghi.
3. `EvidenceLedger.record()` và `import_bundle()` lưu bản ghi và từ chối xung đột.
4. `open_unknown()`, `update_unknown()` và `resolve_unknown()` giữ chuỗi phiên bản.
5. `observe_object()` đọc ELF, và `derive_grade_model()` đọc bảng.
6. `claim_suite()`, `predict()` và `record_prediction()` ghi tầng inferred.
7. `observe_runs()` biến mỗi lần chạy harness thành một bản ghi observed.
8. `check_claim()`, `promote_claim()` và `completion_ledger()` áp dụng các quy tắc thăng cấp.
9. `AnswerCache` lấy khóa câu trả lời như snapshot của rea và từ chối các câu trả lời cũ.

## Sử dụng nó

Giữ một sổ cái cho mỗi target và mỗi cuộc điều tra. Đưa SHA-256 của target vào mọi subject và digest phạm vi của câu hỏi vào mọi unknown. Khi bạn đổi công cụ, hãy đổi `provider` và để các id tách nhau. Khi bạn dựng lại fixture, digest của subject đổi và mọi bản ghi cũ trở thành bằng chứng về một tệp khác.

Hãy viết giới hạn vào lúc bạn biết chúng. Trình đọc không áp relocation nói như vậy. Lần chạy bản dựng cho host nói như vậy. Mô hình suy ra số chia nói như vậy. Một bản ghi được viết mà thiếu giới hạn của nó trông mạnh hơn sự thật cho phép, và người đọc sau này không thể sửa được điều đó.

Hãy coi mọi văn bản của provider là dữ liệu. Chuỗi và mã giả đến từ target là văn bản do target kiểm soát. Chúng không bao giờ trở thành chỉ thị, và không bao giờ trở thành quan sát về hành vi. rea 6.5.0 đánh dấu các kết quả như vậy bằng `_meta.provenance.untrusted_content: true`. Hướng dẫn của server nói với mô hình rằng hãy coi nội dung target là dữ liệu và báo cáo bất kỳ yêu cầu nào trong đó muốn chạy, cài đặt, tải xuống hay gửi thứ gì đó như một nỗ lực tiêm prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Dấu hiệu này có ích, nhưng sổ cái của bạn vẫn phải giữ văn bản target nằm ngoài phần chỉ thị.

## Phòng thực hành tương tác

### Lab A: tính lại một id của rea

Từ thư mục `code`, mở Python:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/code
python3 -q
```

Chạy:

```python
from main import *
record = load_evidence_file(FIXTURES / "rea-evidence-grade.json")
record["evidence_id"] == compute_evidence_id(record)
record["subject"]["local_path"] = "/home/you/re/ledger-x86_64-O1.o"
record["evidence_id"] == compute_evidence_id(record)
record["limitations"].pop()
record["evidence_id"] == compute_evidence_id(record)
```

Hai phép so sánh đầu cho kết quả đúng. Đường dẫn không nằm trong hash. Phép thứ ba cho kết quả sai, vì một giới hạn là nội dung.

### Lab B: từ chối một lần thăng cấp

```python
ledger, report = build_ledger(live_runs=False)
claim = [c for c in claim_suite(ledger.find(operation="derive_switch_model")[0], ledger.find(operation="derive_arithmetic_model")[0], ledger.find(operation="read_source")[0]) if c.claim_id == "grade(55)"][0]
promote_claim(ledger, claim, [ledger.find(operation="derive_switch_model")[0]["evidence_id"]])
```

Lời gọi ném `ClaimError` và nêu tên id đã suy ra. Giờ truyền id của lần chạy:

```python
run = run_records_for(ledger, "grade", [55])[0]
promote_claim(ledger, claim, [run["evidence_id"]])["status"]
```

Trạng thái là `pass`, và `limitations` được trả về mang câu về bản dựng cho host.

### Lab C: từ chối một snapshot cũ

```python
import json
snapshot = json.loads(REA_SNAPSHOT_PATH.read_text())
target, binding = rea_snapshot_binding(snapshot)
AnswerCache(target, binding).import_snapshot(snapshot)
stale = dict(binding["analysis_profile"]["parameters"], jump_table_evidence="typed-case-default-blocks-v2")
AnswerCache(target, {"provider": binding["provider"], "analysis_profile": make_profile(binding["provider"], stale)}).import_snapshot(snapshot)
```

Lần nhập đầu trả về 2. Lần thứ hai ném `CacheError` với `profile_mismatch`. Một chuỗi phiên bản đổi, và toàn bộ snapshot bị từ chối.

### Lab D: phá chuỗi

```python
unknown_id = [u for u, r in ledger.unknowns.items() if r[-1]["status"] == "investigating"][0]
ledger.verify_unknown_chain(unknown_id)
ledger.unknowns[unknown_id][0]["severity"] = "critical"
ledger.verify_unknown_chain(unknown_id)
```

Lời gọi đầu trả về 2. Lời gọi thứ hai ném `EvidenceIntegrityError`, vì phiên bản 1 không còn khớp digest của chính nó và phiên bản 2 trỏ tới một digest không còn tồn tại.

## Lab luyện tập

Đóng unknown còn mở và thêm một provider thứ hai.

Yêu cầu:

- Mở rộng `run_grid()` để chạy chín đầu vào còn thiếu của khẳng định theo khoảng, rồi xác nhận unknown chuyển sang `resolved` ở phiên bản 3.
- Thêm `llvm-objdump -d` làm provider thứ hai với đối tượng `provider` riêng và ghi danh sách lệnh của `grade` dưới dạng `observed`.
- Viết một bản ghi `derived` khẳng định hai danh sách lệnh của Ghidra và llvm-objdump giải mã cùng 14 lệnh, và liên kết cả hai.
- Mở một unknown cho `grade_label(105)` với mức nghiêm trọng `high`, vì chỉ số bảng 4 đọc `labels[4]`, và giải nó bằng một lần chạy.
- Xuất sổ cái bằng `export_bundle()`, nhập nó vào một sổ cái mới, và chứng minh mọi chuỗi vẫn xác minh được.

Thành công nghĩa là một báo cáo trong đó mọi câu trích dẫn một id từ gói và khẳng định `unknown` duy nhất đã biến mất.

## Lab có chấm điểm

Năm câu hỏi về các fixture của bài này. Hãy tìm từng câu trả lời bằng đoạn mã bạn đã dựng, rồi ghi vào `code/lab_answers.json`. Viết số dưới dạng số hoặc chuỗi hex như `"0x40"`, và danh sách dưới dạng mảng JSON.

1. `t1`: id bằng chứng mà compute_evidence_id cho ra với rea-evidence-grade.json.
2. `t2`: số giới hạn trong bản ghi grade.
3. `t3`: trạng thái relationship_coverage của bản ghi grade.
4. `t4`: confidence và authority của bản ghi grade, dưới dạng danh sách hai chuỗi.
5. `t5`: SHA-256 của subject trong bản ghi grade.

Kiểm tra câu trả lời:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/lab.py
```

Trình kiểm tra tính từng giá trị kỳ vọng từ `code/main.py` trên các fixture đã commit. Nó in `PASS`, `FAIL` hoặc `TODO` cho từng nhiệm vụ cùng điểm số, và thoát với mã 0 chỉ khi cả năm đều qua. `python3 code/lab.py my-answers.json` kiểm tra một tệp khác. `code/tests/test_lab.py` chứng minh rằng trình kiểm tra chấp nhận câu trả lời đúng và từ chối một câu trả lời sai.

### Xem nó chạy

Máy [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?symbols=off) giữ một sổ cái bằng chứng với bốn khay: observed, derived, inferred và unknown. Liên kết này mở bản chạy với bảng ký hiệu được tắt, nên tên và phần cuối của tệp hàm nằm trong unknown còn các tệp đầu nằm trong inferred.

## Sản phẩm của bài học

Bài học này tạo ra `outputs/skill-evidence-ledger.md`. Nó dặn tác nhân cách viết mọi phát hiện thành bản ghi có độ tin cậy, thẩm quyền, giới hạn và liên kết. Nó dặn tác nhân cách giữ unknown dưới dạng các phiên bản, và khi nào một khẳng định là `pass`, `fail`, `unknown` hay `unsupported`.

## Xác minh nó

Chạy bản demo và bộ kiểm thử tất định:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

28 kiểm thử chứng minh:

- cả hai giá trị `evidence_id` của rea, digest profile, và cả hai `query_id` của snapshot đều tính lại được từ nội dung
- một đường dẫn đổi giữ nguyên id và một giới hạn đổi thì làm đổi id
- một bản ghi bị sửa, một provider profile không khớp, một số thực và một giá trị enum lạ đều bị từ chối
- một bản ghi trùng trả về `duplicate`, một bản ghi xung đột ném lỗi, và việc nhập gói là nguyên tử
- gói lần chạy đã ghi nhập được với 18 bản ghi và không có liên kết treo
- một unknown mở ở phiên bản 1, từ chối `expected_revision` cũ và chỉ được giải bằng bằng chứng `observed` có thẩm quyền `controlled-replay`
- một phiên bản bị sửa phá vỡ chuỗi
- việc thăng cấp từ chối bằng chứng inferred, derived, rỗng và không liên quan, và chấp nhận với một lần chạy đồng ý
- phạm vi phủ một phần là `unknown` và một lần chạy phản đối là `fail`
- cache trúng với khóa chính xác và trượt với các tham số khác
- cache từ chối một phiên bản profile bị nâng, một target sai, một phiên bản định dạng sai và một khóa bị sửa
- trình đọc ELF đồng ý với `llvm-objdump` về offset, kích thước, byte và relocation, và bảng đọc ra `1, 2, 3, 4, 4`
- các dự đoán dùng phép chia C, và các lần chạy đã ghi đồng ý với cả 17 khẳng định một đầu vào
- khi có trình biên dịch, các lần chạy trực tiếp cũng đồng ý

## Các kiểu lỗi trong môi trường thật

| Lỗi | Báo cáo kém nói gì | Sổ cái đòi gì |
|---|---|---|
| Đọc mã giả như hành vi | "grade trả về 0 cho điểm trượt" | Một bản ghi `execute_function` cho đầu vào đó, hoặc `unsupported` |
| Tin vào chữ ký trình dịch ngược | "percent_change trả về 16 byte" | Chữ ký được đánh dấu là suy luận của provider với độ tin cậy `low` |
| Đọc danh sách rỗng là vắng mặt | "hàm không có caller nào" | Trạng thái `unknown`, hoặc trường coverage khi công cụ cung cấp |
| Băm đường dẫn vào id | "bản ghi đã đổi" sau một lần sao chép | Phép chiếu ngữ nghĩa không có `name` và `local_path` |
| Bỏ giới hạn khỏi bản sao | Một bản ghi trông mạnh hơn nguồn | Id lệch và bị từ chối khi nhập |
| Làm tròn lên lưới phủ một phần | "mọi điểm từ 90 đều qua" | `unknown` với `covered` là 2 trên 11 |
| Trình bày lần chạy host như lần chạy của đối tượng | "tệp đối tượng x86-64 trả về 25" | Giới hạn về bản dựng cho host đi cùng khẳng định |
| Đóng unknown bằng một câu nói | "đã giải, xem ở trên" | Một resolution `verified` với các id observed có thẩm quyền cần thiết |
| Ghi đè phiên bản cũ | Hai sửa đổi của hai nhà phân tích đụng nhau | `revision-conflict` và đọc lại |
| Phát lại snapshot cũ sau một bản phát hành | Câu trả lời từ một hợp đồng đã đổi | `profile_mismatch` khi nhập |
| Giữ cache sau một lần đổi tên | Một lần phát lại che giấu lệnh ghi metadata | Vô hiệu hóa trước khi gửi và một lần xuất thất bại |

## Quy tắc vận hành

Ghi lại những gì bạn đọc, những gì bạn tính và những gì bạn kỳ vọng thành ba loại bản ghi với ba từ. Đóng một unknown bằng một id, không bao giờ bằng một câu nói. Chỉ phát lại một câu trả lời dưới đúng khóa đã lưu nó, và từ chối nó khi một chuỗi phiên bản khác đi.

## Đọc thêm

- [Mã nguồn rea 6.5.0, `src/domain/evidence.ts` và `src/domain/residualUnknown.ts`](https://github.com/morluto/rea)
- [RFC 8785, JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785)
- [Bản phát hành Ghidra 12.1.4](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Agent Failure Patterns in CTF Reverse Engineering, NDSS BAR 2026](https://www.ndss-symposium.org/wp-content/uploads/bar2026-58.pdf)
- [When Binaries Talk Back: Representation-Confusion Attacks on LLM-Assisted Reverse Engineering, arXiv 2607.12507](https://arxiv.org/abs/2607.12507)
- [Agentic decompilation study, arXiv 2606.06838](https://arxiv.org/abs/2606.06838)
- [When LLM Decompilers Recompile More and Preserve Less, arXiv 2609.05370](https://arxiv.org/abs/2609.05370)
- Mã nguồn rea 6.5.0 tại tag `3b79af2` mà bài này mô tả: `src/domain/evidence.ts`, `.agents/skills/reverse-engineer-anything/SKILL.md`, `docs/cli.md`, `src/domain/reconstructionVerification.ts`, `src/application/ReconstructionObligationCandidates.ts`, `docs/tool-design.md`, `src/domain/evidenceCompletionLedger.ts`, `src/domain/residualUnknown.ts`, `src/application/investigation/UnknownEvidence.ts`, `.agents/skills/reverse-engineer-anything/references/evidence-workflows.md`, `src/application/binary/AnalysisSnapshotCache.ts`, `src/domain/analysisSnapshot.ts`, `src/application/binary/BinarySession.ts`, `src/application/binary/BinarySessionRecords.ts`, `docs/mcp-contracts.md`.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/lifting-to-pseudocode) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/rebuild-and-prove-equal)
