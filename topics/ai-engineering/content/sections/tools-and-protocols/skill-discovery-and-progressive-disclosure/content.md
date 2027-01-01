---
schema: 1
id: skill-discovery-and-progressive-disclosure
legacyId: phase-13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure
title: Khám phá skill và tiết lộ dần dần
order: 24
numLabel: "24"
durationMin: 105
type: Build
language: Python (stdlib)
prereq: "Phase 13 · 22 (Agent Skills: Hợp đồng di động và ranh giới runtime)"
summary: Một skill trở nên hữu ích trước khi phần thân của nó được nạp. Tên và
  mô tả của nó giành được một chỗ trong danh mục; các tệp sâu hơn chỉ được đưa
  vào ngữ cảnh khi tác vụ thực sự chạm tới chúng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/docs/en.md
---

## Mục tiêu học tập

- Xây một pipeline khám phá trên filesystem, tách scope, xác thực, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* xung đột và phát hành danh mục.
- Giải thích ba mức tiết lộ: metadata danh mục, hướng dẫn đang hoạt động và tài nguyên riêng cho từng tác vụ.
- Thiết kế các tham chiếu sao cho tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* có thể đến trực tiếp chi tiết cần thiết mà không nạp toàn bộ gói.
- Dự trù không gian danh mục độc lập với ngữ cảnh của skill đang hoạt động.
- Từ chối việc đi vòng đường dẫn (path traversal) và thoát qua symlink khi một skill đọc tài nguyên của chính nó.

## Vấn đề

Tác nhân của bạn có 200 skill đã cài đặt. Nạp mọi `SKILL.md`, tệp tham chiếu, script và mẫu ngay khi bắt đầu phiên sẽ chôn vùi tác vụ hiện tại dưới những quy trình không liên quan. Còn nạp không gì cả sẽ buộc người dùng phải nhớ chính xác đường dẫn trên filesystem.

Thỏa hiệp thường thấy là một danh mục: cho mô hình thấy danh tính và mô tả định tuyến ngắn gọn cho mỗi skill đủ điều kiện, rồi chỉ nạp toàn bộ phần thân sau khi được chọn. Điều đó tạo ra hai bài toán kỹ thuật mới.

Thứ nhất, khám phá không chỉ là tìm kiếm tệp đệ quy. Skill có thể nằm ở các scope project, user, administrator, plugin hoặc built-in. Hai gói có thể trùng tên. Một symlink có thể trỏ ra ngoài gốc đáng tin cậy. Một gói sai định dạng có thể chiếm chỗ trong danh mục hoặc trở nên không thể gọi được.

Thứ hai, tiết lộ dần dần có thể biến thành sự rối rắm dần dần. Nếu `SKILL.md` ghi "đọc hướng dẫn liên quan" mà gói chứa mười hai hướng dẫn, mô hình sẽ phải đoán. Nếu mỗi hướng dẫn lại trỏ tới ba tệp nữa, việc nạp trở thành một cuộc duyệt đồ thị không có giới hạn.

Một runtime tốt làm cho việc khám phá mang tính xác định và việc tiết lộ có chủ đích.

## Khái niệm

### Khám phá là một pipeline biên dịch

Hãy xem filesystem là đầu vào mã nguồn. Đừng phát hành đường dẫn thô trực tiếp cho mô hình.

![Sơ đồ minh họa](assets/skill-discovery-pipeline.png)

Mỗi giai đoạn nên tạo ra dữ liệu có cấu trúc và lỗi có cấu trúc. Một bản ghi khám phá nên trả lời:

- Những gốc nào đã được tìm kiếm?
- Những ứng viên nào đã được tìm thấy?
- Những ứng viên nào bị loại, và vì sao?
- Gói nào thắng trong một xung đột?
- Mục danh mục nào bị rút ngắn hoặc bỏ khỏi danh mục vì ngân sách?

Không có bằng chứng đó, câu "mô hình không dùng skill của tôi" gần như không thể chẩn đoán.

### Scope là chính sách runtime

Đặc tả di động định nghĩa một gói skill, không định nghĩa một đường dẫn cài đặt hay thứ tự ưu tiên duy nhất cho mọi nơi. Host tự quyết định nơi nó tìm kiếm.

Một runtime tổng quát có thể dùng các scope sau:

| Scope | Ví dụ gốc | Quyền sở hữu dự kiến |
|---|---|---|
| Workspace | `<repo>/.agents/skills/` | Người duy trì dự án |
| User | `<user-data>/skills/` | Một nhà phát triển |
| Administrator | `<system>/skills/` | Chính sách máy hoặc tổ chức |
| Plugin | Một gói plugin đã ký | Nhà phát hành và trình cài đặt plugin |
| Built-in | Gói runtime | Nhà cung cấp runtime |

Tính đến tháng 8 năm 2026, Codex tài liệu hóa việc khám phá project từ `$CWD/.agents/skills` qua các thư mục tổ tiên tới gốc kho, cộng thêm các vị trí user, administrator và built-in. Nó hỗ trợ các thư mục skill dạng symlink. Các tên trùng nhau có thể cùng xuất hiện thay vì được gộp. Đó là hành vi của Codex, không phải yêu cầu của `SKILL.md`; hãy xác minh [tài liệu skill hiện tại của Codex](https://learn.chatgpt.com/docs/build-skills) khi viết một adapter.

Đừng tự suy ra thứ tự ưu tiên từ tên thư mục. Hãy khai báo nó như chính sách và kiểm thử. Bài thực hành dùng một hạng nguyên tường minh cho mỗi `Scope` để cùng một tập ứng viên luôn được phân giải theo cùng một cách.

### Xung đột cần danh tính vượt ra ngoài `name`

Hai gói cùng tên `release-readiness` có thể đều hợp lệ. Một gói có thể là bản ghi đè của workspace, gói kia là mặc định của user. Vì vậy một mục danh mục cần ít nhất:

```json
{
  "name": "release-readiness",
  "description": "Inspect a release candidate for this repository.",
  "scope": "workspace",
  "source": "/repo/.agents/skills/release-readiness",
  "selected": true
}
```

Các chính sách xung đột phổ biến gồm:

| Chính sách | Lợi ích | Rủi ro |
|---|---|---|
| Giữ mọi ứng viên | Không che giấu gì | Mô hình thấy các tên gây nhầm lẫn |
| Scope có thứ tự ưu tiên cao nhất thắng | Gọi đơn giản | Một gói cục bộ có thể che khuất gói đáng tin cậy |
| Từ chối bản trùng | Không có sự che khuất âm thầm | Các bản ghi đè hợp lệ ngừng hoạt động |
| Định danh tên theo nguồn | Danh tính rõ ràng | Tên hướng người dùng trở nên dài hơn |

Hãy chọn một chính sách cho host. Giữ lại các ứng viên bị loại hoặc bị che khuất trong chẩn đoán ngay cả khi chúng không có trong danh mục mô hình thấy.

### Ba mức tiết lộ

Đặc tả Agent Skills mô tả việc nạp theo giai đoạn. Điểm mấu chốt là mỗi mức có một mục đích khác nhau.

![Sơ đồ minh họa](assets/skill-disclosure-levels.png)

#### Mức 1: metadata danh mục

Mô hình cần đủ thông tin để phân biệt skill này với các skill lân cận. Đặc tả ước tính khoảng 100 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho mỗi mục danh mục, nhưng việc tuần tự hóa và tách token thực tế thuộc về host.

Một mô tả hữu ích có hai mệnh đề:

```yaml
description: Validate a release candidate and produce a readiness report. Use when the user asks whether a version, tag, or package is ready to publish.
```

Mệnh đề đầu nêu năng lực. Mệnh đề thứ hai nêu ranh giới kích hoạt. Bài 25 đánh giá ranh giới này bằng các prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tích cực và gần chạm.

#### Mức 2: hướng dẫn đang hoạt động

Sau khi kích hoạt, phần thân nên hoạt động như một bản đồ và một quy trình. Đặc tả khuyến nghị giữ `SKILL.md` dưới 500 dòng. Đó là một tín hiệu thiết kế, không phải mục tiêu để lấp đầy.

Phần thân nên chứa:

- ranh giới tác vụ;
- luồng công việc mặc định;
- các điều kiện rẽ nhánh;
- tham chiếu trực tiếp tới các tệp sâu hơn;
- hợp đồng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và script;
- hành vi khi thất bại và khi dừng;
- đầu ra kỳ vọng và cách xác minh nó.

Đừng dời luồng công việc cốt lõi sang một tệp tham chiếu chỉ để làm tệp mục ngắn lại. Việc kích hoạt phải cung cấp cho mô hình đủ ngữ cảnh để bắt đầu đúng cách.

#### Mức 3: tài nguyên hỗ trợ

Các tham chiếu cung cấp văn xuôi hoặc dữ liệu. Các script cung cấp tính toán xác định. Các asset được sao chép, điền hoặc chuyển đổi thành đầu phẩm thay vì được xem như hướng dẫn.

| Thư mục | Mô hình có đọc không? | Mô hình có thực thi không? | Nội dung điển hình |
|---|:---:|:---:|---|
| `references/` | Có, khi cần | Không | schema, chính sách, hướng dẫn miền |
| `scripts/` | Có thể xem qua | Qua một công cụ được phép | trình kiểm tra, trình chuyển đổi, trình thu thập |
| `assets/` | Chỉ khi hữu ích | Không | mẫu, fixture, hình ảnh, tệp khởi đầu |

Những tên này là quy ước, không phải năng lực kỳ diệu. Host vẫn cần quyền truy cập tệp và một công cụ thực thi.

### Tham chiếu theo nhánh tốt hơn đổ theo chủ đề

Hãy viết tệp mục như một bản đồ quyết định:

```markdown
## Choose the path

- For a Python package, read `references/python-release.md`.
- For a container image, read `references/container-release.md`.
- For a documentation-only release, read `references/docs-release.md`.
- If the release combines artifact types, read only the guides for those artifacts.
```

Điều này gán cho mỗi tham chiếu một điều kiện nạp có thể quan sát được. "Đọc `references/` để biết thêm" thì không làm được vậy.

Hãy giữ đồ thị tham chiếu nông. Hướng dẫn chính thức khuyến nghị liên kết trực tiếp từ `SKILL.md` và tránh các chuỗi sâu. Một bước nhảy giúp việc tiếp cận có thể kiểm thử và giảm khả năng một ràng buộc cần thiết không bao giờ vào được ngữ cảnh.

![Sơ đồ minh họa](assets/skill-reference-map.png)

### Ngân sách danh mục và ngữ cảnh hoạt động là hai ngân sách khác nhau

Gọi `c_i` là chi phí danh mục đã tuần tự hóa của skill `i`, `B_c` là ngân sách danh mục, `b_j` là chi phí phần thân đang hoạt động, và `r_k` là các tài nguyên thực sự được nạp.

```text
catalog_cost = sum(c_i for every published skill)
active_cost = sum(b_j for every activated skill) + sum(r_k for every disclosed resource)
```

Giảm ngân sách này không tự động giảm ngân sách kia. Mô tả ngắn có thể tiết kiệm chỗ trong danh mục trong khi một phần thân 900 dòng khi được kích hoạt vẫn áp đảo tác vụ. Tách phần thân thành các tham chiếu chỉ giảm chi phí hoạt động khi runtime và hướng dẫn thực sự tránh nạp những nhánh không liên quan.

Codex hiện cấp ngân sách ban đầu cho danh sách skill bằng 2 phần trăm cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* khi kích thước cửa sổ ngữ cảnh đã biết. Giá trị 8.000 ký tự chỉ là dự phòng khi kích thước đó chưa biết; nó không phải một giới hạn thứ hai kết hợp với quy tắc 2 phần trăm. Khi danh mục vượt ngân sách áp dụng, các mô tả có thể bị rút ngắn hoặc bỏ đi. Hãy coi các con số đó là chính sách hiện tại của Codex, không phải thuộc tính của chuẩn Agent Skills.

### Đường dẫn tài nguyên là một ranh giới tin cậy

Một skill chỉ nên đọc các tệp bên trong gói của nó. Kiểm tra tiền tố chuỗi theo nghĩa đen là không đủ:

```text
references/../../../../.ssh/config
references/external-link -> /private/company-secrets
```

Hãy phân giải gốc gói và ứng viên theo ngữ nghĩa của filesystem, từ chối đầu vào tuyệt đối, và kiểm tra rằng ứng viên đã phân giải vẫn nằm dưới gốc đã phân giải. Quyết định xem có cho phép symlink hay không trước khi khám phá. Nếu cho phép, hãy kiểm tra mục tiêu đã phân giải mỗi lần.

![Sơ đồ minh họa](assets/skill-resource-containment.png)

Ràng buộc đường dẫn không thiết lập được sự tin cậy về nội dung. Một tham chiếu hợp lệ trong gói vẫn có thể chứa hướng dẫn độc hại. Bài 26 xử lý mối đe dọa đó.

### Việc nạp phải có thể quan sát được

Hãy ghi lại các sự kiện tiết lộ mà không ghi lại bí mật:

```json
{
  "event": "skill.resource.loaded",
  "skill": "release-readiness",
  "resource": "references/python-release.md",
  "reason": "candidate contains pyproject.toml",
  "bytes": 2840
}
```

Lý do biến một lựa chọn ngữ cảnh thành bằng chứng có thể rà soát. Nó cũng giúp nhận ra những hướng dẫn khiến tác nhân nạp mọi tệp "để phòng hờ".

## Xây dựng nó

`code/main.py` xây một engine khám phá và tiết lộ mang tính xác định.

Bề mặt khám phá gồm:

- `Scope` cho metadata nguồn và thứ tự ưu tiên;
- `SkillCandidate` cho một ứng viên filesystem chưa được xác thực;
- `discover_scope(scope)` để liệt kê các thư mục skill con trực tiếp;
- `resolve_collisions(candidates, precedence)` để áp dụng một chính sách đã khai báo;
- `CatalogEntry` và `build_catalog(...)` để phát hành metadata có giới hạn;
- `CatalogBudget` để tính vào các mục đã tuần tự hóa mà không giả vờ rằng ký tự là token phổ dụng.

Bề mặt tiết lộ gồm:

- `load_skill_body(entry, ...)` cho việc kích hoạt Mức 2;
- `validate_reference(skill_dir, reference)` cho ràng buộc đường dẫn;
- `load_reference(...)` cho các lần đọc Mức 3 có giới hạn.

Chạy bài thực hành:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Khối này yêu cầu một bản sao cục bộ và phân giải gốc kho từ bất kỳ thư mục làm việc nào bên trong bản sao đó.

Bản demo tạo các scope project và user tạm thời, chèn một xung đột, xây một danh mục dưới ngân sách cố ý rất nhỏ, kích hoạt một skill, và thử cả một lần đọc tham chiếu hợp lệ lẫn một lần thoát bằng path traversal. Không có tệp vĩnh viễn nào được cài đặt.

### Tại sao khám phá chỉ nông

`discover_scope` kiểm tra các thư mục con trực tiếp xem có `SKILL.md` hay không. Nó không đệ quy coi mọi `SKILL.md` lồng nhau như một gói riêng. Điều này giữ nguyên ranh giới gói và tránh vô tình phát hành các ví dụ hay fixture bên trong một skill đã cài.

### Tại sao bài thực hành không phân tích YAML tùy ý

Bài thực hành chỉ hỗ trợ frontmatter vô hướng cần thiết cho danh mục của nó. Một runtime sản xuất nên dùng bộ phân tích YAML an toàn với schema tường minh, giới hạn kích thước và tắt việc tạo đối tượng tùy chỉnh. "Chỉ dùng stdlib" là một ràng buộc giảng dạy, không phải giấy phép để âm thầm bịa ra một phương ngữ YAML không đầy đủ.

## Sử dụng nó

Hãy áp dụng danh sách kiểm tra này cho bất kỳ adapter khám phá nào:

1. Liệt kê mọi gốc đã cấu hình và ai có thể ghi vào đó.
2. Nêu rõ có cho phép gói dạng symlink hay không.
3. Xác thực tên gói, tên thư mục, metadata bắt buộc và kích thước phần thân mục.
4. Bảo toàn nguồn và scope trong danh tính nội bộ.
5. Khai báo và kiểm thử hành vi khi trùng tên.
6. Đo chính xác danh mục đã tuần tự hóa được gửi tới mô hình.
7. Ghi lại lý do một phần thân hoặc tài nguyên được nạp.
8. Giữ các lần đọc tài nguyên bên trong gốc gói đã phân giải.
9. Báo lỗi rõ ràng khi một tệp được tham chiếu bị thiếu.
10. Xây dựng lại danh mục khi việc cài đặt hoặc chính sách thay đổi.

## Phát hành nó

Bài này tạo ra gói `skill-catalog-builder`. Nó quét các gốc có thứ tự tường minh, từ chối các tệp mục dạng symlink và tên không khớp thư mục, phân giải xung đột giữa các scope, từ chối bản trùng cùng thứ tự ưu tiên, và đưa metadata đã chọn vào các ngân sách mục, mô tả và ký tự đã tuần tự hóa đã khai báo.

Báo cáo JSON của nó chứa các mục được chọn, ứng viên bị che khuất, mục bị bỏ, lỗi xác thực, thứ tự ưu tiên và mức dùng ngân sách. Việc nạp phần thân và tham chiếu vẫn là các thao tác runtime riêng biệt, nên trình xây danh mục không thực thi script hay đưa toàn bộ gói vào ngữ cảnh.

## Bài tập

1. Thêm scope plugin và đặt nó giữa thứ tự ưu tiên của user và built-in. Chứng minh kết quả xung đột bằng một kiểm thử.
2. Đổi chính sách xung đột từ thứ tự ưu tiên cao nhất sang tên có định danh. Giữ cả hai mục trong danh mục.
3. Thêm giới hạn kích thước byte cho `load_reference`. Kiểm thử một tệp đúng bằng giới hạn và một tệp lớn hơn đúng một byte.
4. Tạo hai mô tả nghe gần như giống hệt nhau. Viết lại chúng sao cho ranh giới kích hoạt không chồng lên nhau.
5. Thêm một manifest chứa hash cho mọi tham chiếu và script. Phát hiện một tài nguyên bị sửa đổi trước khi nạp nó.
6. Gắn instrumentation cho bản demo để báo cáo số byte của Mức 1, Mức 2 và Mức 3 riêng biệt.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Thực ra nó nghĩa là |
|---|---|---|
| Khám phá skill | "Tìm mọi SKILL.md" | Tìm trong các scope đã cấu hình, xác thực gói, gắn nguồn gốc và áp dụng chính sách |
| Danh mục skill | "Danh sách skill đã cài" | Metadata định tuyến ngắn gọn mà mô hình thấy cho các gói đủ điều kiện |
| Chính sách xung đột | "Bản trùng nào thắng" | Một quy tắc đã khai báo cho các ứng viên cùng tên từ nguồn khác nhau |
| Tiết lộ dần dần | "Nạp lười" | Việc đưa ngữ cảnh vào theo giai đoạn, từ danh mục đến phần thân đến tài nguyên theo nhánh |
| Đồ thị tham chiếu | "Các tệp được skill liên kết" | Cấu trúc tài nguyên có thể tiếp cận và các điều kiện nạp của nó |
| Ràng buộc đường dẫn | "Ở lại trong thư mục" | Xác minh mục tiêu tài nguyên đã phân giải vẫn nằm trong gốc gói đã phân giải |

## Đọc thêm

- [Đặc tả Agent Skills](https://agentskills.io/specification) về hình dạng gói và các mức tiết lộ dần dần.
- [Tối ưu mô tả skill](https://agentskills.io/skill-creation/optimizing-descriptions) về metadata định tuyến danh mục.
- [Thực hành tốt nhất cho Agent Skills](https://agentskills.io/skill-creation/best-practices) về tham chiếu trực tiếp và kích thước tệp mục.
- [OpenAI: Xây dựng skill](https://learn.chatgpt.com/docs/build-skills) về các scope khám phá và giới hạn danh mục hiện tại của Codex.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/capstone-tool-ecosystem) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/skill-invocation-and-routing)
