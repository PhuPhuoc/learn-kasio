---
schema: 1
id: skills-and-agent-sdks
legacyId: phase-13-tools-and-protocols/22-skills-and-agent-sdks
title: "Agent Skills: Hợp đồng có thể mang qua nhiều host và ranh giới runtime"
order: 22
numLabel: "22"
durationMin: 90
type: Thực hành xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 13 · 01 (Giao diện công cụ ), Phase 13 · 05 (Thiết kế schema công cụ)
summary: Một skill không phải là một prompt dài với tên tệp đẹp hơn. Nó là một
  gói chỉ dẫn, tài nguyên và trình trợ giúp thực thi có thể khám phá được, đi
  vào ngữ cảnh của tác nhân thông qua một hợp đồng runtime.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa một agent skill mà không nhầm lẫn nó với prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, chỉ dẫn kho mã, công cụ, hook, subagent hay plugin.
- Đọc hợp đồng `SKILL.md` có thể mang theo và tách nó khỏi các phần mở rộng dành riêng cho runtime.
- Giải thích khám phá, lựa chọn, kích hoạt, nạp tài nguyên, sử dụng công cụ và kiểm chứng như những giai đoạn vòng đời riêng biệt.
- Xác thực gói skill trước khi runtime đưa nó vào danh mục của tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*.
- Chọn giữa skill, công cụ MCP, hook, subagent hay mã thông thường cho một tác vụ cụ thể.

## Thành công đầu tiên trong mười phút

Hãy làm phần này trước khi đọc lời giải thích dài. Bạn sẽ tạo một skill nhỏ, cài
toàn bộ gói reviewer vào một agent host thật, gọi nó, kiểm chứng kết quả và gỡ
nó ra. Điều này chứng minh vòng đời bằng một kết quả quan sát được.

### Kiểm tra trước cho lab trên host thật

Điểm kiểm tra trên host thật yêu cầu Node.js, `npx`, Python 3, một host được chọn
có hỗ trợ skill, và quyền ghi vào phạm vi dự án hoặc người dùng mà bạn chọn trong
bộ cài. Trước tiên hãy kiểm tra các lệnh cục bộ:

```bash
node --version
npx --version
python3 --version
```

Hãy quyết định bạn sẽ dùng host và phạm vi nào trước khi cài đặt. Nếu thiếu bất kỳ
yêu cầu nào, hãy đọc bài này trên trang web hoặc tiếp tục với bài tập gói thủ công
bên dưới. Phương án dự phòng đó dạy hợp đồng, nhưng không chứng minh được việc
host khám phá, gọi, thực thi script đi kèm hay hành vi gỡ cài đặt. Hãy giữ những
quan sát đó ở trạng thái chưa xác minh.

### 1. Bắt đầu trong một thư mục làm việc trống

Chạy các lệnh này từ bất kỳ thư mục cha nào nơi bạn lưu công việc học tập:

```bash
mkdir -p agent-skills-first-run
cd agent-skills-first-run
TARGET_ROOT="$(pwd -P)"
printf 'TARGET_ROOT=%s\n' "$TARGET_ROOT"
ls -A
```

Lệnh cuối cùng không nên in ra gì. Nếu nó in ra tệp, hãy chọn một thư mục trống
khác để bài review có ranh giới rõ ràng.

Tạo một thư mục cho skill đầu tiên của bạn:

```bash
mkdir -p my-first-skill
```

Tạo `my-first-skill/SKILL.md` với nội dung sau:

```markdown
---
name: my-first-skill
description: Turn rough meeting notes into a compact decision record when the user asks to capture a technical decision.
---

# Decision record

Extract the decision, context, alternatives, owner, and next review date.
If the notes do not contain a decision, ask one clarifying question instead
of inventing one.
```

Xác minh rằng bạn đã tạo tệp trong thư mục dự định:

```bash
test -f my-first-skill/SKILL.md
```

Không có đầu ra và mã thoát 0 nghĩa là tệp tồn tại.

### 2. Cài toàn bộ gói reviewer

Ở lại trong `agent-skills-first-run` và chạy:

```bash
npx skills add rohitg00/ai-engineering-from-scratch --skill skill-contract-reviewer --full-depth
```

Chọn agent host và phạm vi bạn đang dùng. Bộ cài nên liệt kê
`skill-contract-reviewer` và đích mà nó đã ghi. `--full-depth` là bắt buộc vì skill
của bài này là một gói lồng nhau gồm tài liệu tham chiếu, một script và một asset.

Đặt `SKILL_ROOT` thành thư mục tuyệt đối mà bộ cài báo cáo. Đó phải là thư mục
chứa `SKILL.md` đã cài, không phải thư mục nguồn của bài học và cũng không phải
workspace hiện tại:

```bash
# Replace the placeholder with the destination printed by the installer.
SKILL_ROOT="$(cd "/absolute/path/to/skill-contract-reviewer" && pwd -P)"
test -f "$SKILL_ROOT/SKILL.md"
printf 'SKILL_ROOT=%s\n' "$SKILL_ROOT"
```

Nếu phiên của tác nhân đã mở từ trước, hãy bắt đầu phiên mới hoặc dùng lệnh quét
lại skill của host đó. Đừng giả định mọi host đều tự tải lại danh mục của nó.

### 3. Gọi nó một cách tường minh

Trong tác nhân đã cài đặt, với `agent-skills-first-run` là thư mục làm việc, hãy
dùng cú pháp mà host đó hỗ trợ:

| Host | Gọi tường minh |
|---|---|
| Codex | `skill-contract-reviewer`, hoặc chọn nó từ `/skills`, rồi đưa yêu cầu review |
| Claude Code | `/skill-contract-reviewer` theo sau bởi yêu cầu review |
| Phương án dự phòng | `Use skill-contract-reviewer to review the target package.` |

Hãy dùng giá trị tuyệt đối đã in cho `SKILL_ROOT` và `TARGET_ROOT` trong yêu cầu.
Yêu cầu host khai triển chúng trước khi thực thi và hiển thị đúng lệnh đã phân giải,
không phải lệnh phụ thuộc vào thư mục làm việc của tiến trình:

```text
Use skill-contract-reviewer to review <TARGET_ROOT>/my-first-skill. The installed bundle root is <SKILL_ROOT>. Run python3 <SKILL_ROOT>/scripts/check_skill.py <TARGET_ROOT>/my-first-skill. Before running it, show the fully resolved argv. Return the validation report, selected primitives, and one sentence for each selection. Include the resolved script path, resolved target path, cwd, argv, and exit code as execution evidence.
```

Lệnh đã phân giải phải có dạng này, không còn chỗ giữ chỗ nào:

```bash
python3 "/absolute/install/path/skill-contract-reviewer/scripts/check_skill.py" \
  "/absolute/workspace/path/agent-skills-first-run/my-first-skill"
```

Một kết quả thành công có đủ ba đặc tính:

1. Host tìm thấy `skill-contract-reviewer` theo tên.
2. Reviewer đọc hợp đồng gói và chạy validator đi kèm của nó.
3. Phản hồi chứa báo cáo xác thực không có lỗi cấu trúc cho mẫu, cộng với
   một lựa chọn đối tượng được biện luận.

Bằng chứng thực thi cũng phải nêu đường dẫn script, đường dẫn đích, cwd, vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*
tham số chính xác và mã thoát. Một báo cáo trôi chảy mà thiếu các trường đó không
chứng minh script đồng hành đã cài đã chạy.

Nếu host báo skill không khả dụng, hãy xác minh đích cài đặt, quét lại hoặc khởi
động lại một lần, rồi thử lại yêu cầu tường minh. Đừng viết lại mô tả skill để che
giấu lỗi cài đặt.

### 4. Thăm dò lựa chọn ngầm

Bắt đầu một lượt tác nhân mới và nhập cùng tác vụ mà không nêu tên skill:

```text
Review <TARGET_ROOT>/my-first-skill as a reusable agent package and tell me whether its package contract is valid.
```

Nếu host có hiển thị các skill được chọn, hãy ghi lại xem nó có chọn
`skill-contract-reviewer` hay không. Nếu host không hiển thị định tuyến, hãy đánh
dấu lựa chọn ngầm là chưa xác minh. Gọi tường minh là phương án dự phòng có thể
mang theo.

### 5. Dọn dẹp

Chỉ gỡ gói reviewer đã cài:

```bash
npx skills remove skill-contract-reviewer
```

Chọn đúng host và phạm vi đã dùng khi cài đặt. Sau khi quét lại hoặc mở phiên mới,
một yêu cầu tường minh cho `skill-contract-reviewer` nên báo rằng nó không khả dụng.
Hãy giữ `my-first-skill` cho các bài sau, hoặc xóa thư mục lab sau khi bạn hoàn tất
tuyến này.

## Vấn đề

Giả sử nhóm bạn có một quy trình phát hành đáng tin cậy. Nó tìm các thay đổi đã
merge, kiểm tra ghi chú migration, cập nhật changelog, chạy lệnh đóng gói và tạo
danh sách kiểm tra review.

Đặt quy trình đó vào một prompt thì dễ dán nhưng khó vận hành. Prompt không có định
danh ổn định, không có quy tắc khám phá, không có ranh giới tài nguyên, không có
dạng gói kiểm thử được, và không trả lời được những câu hỏi cơ bản: Ai được phép
gọi nó? Khi nào mô hình nên chọn nó? Những script nào nó có thể chạy? Những tệp
nào được tin cậy? Điều gì còn lại sau khi ngữ cảnh bị nén?

Sai lầm ngược lại là coi mọi chỉ dẫn có thể tái sử dụng đều là skill. Quy ước kho
mã, tự động hóa tất định, công cụ bên ngoài, hook sự kiện và tác nhân được ủy
quyền giải quyết các vấn đề khác nhau. Đóng gói tất cả chúng vào `SKILL.md` tạo ra
một thư mục trông có vẻ di động nhưng lại phụ thuộc vào hành vi không được ghi
chép của một host.

Nhiệm vụ kỹ thuật đầu tiên là phân loại. Hãy quyết định artifact là gì trước khi
quyết định cách đóng gói nó.

## Khái niệm

### Skill mã hóa tri thức quy trình

Một agent skill là một thư mục có điểm vào là `SKILL.md`. Tệp entry chứa
frontmatter YAML theo sau bởi chỉ dẫn Markdown. Thư mục cũng có thể chứa tài liệu
tham chiếu, script và asset.

![Sơ đồ minh họa](assets/skill-package-anatomy.png)

Thư mục, chứ không chỉ riêng tệp Markdown, là đơn vị triển khai được. Một
`SKILL.md` được sao chép mà thiếu tài liệu tham chiếu là một gói hỏng ngay cả khi
frontmatter của nó phân tích được.

### Các trừu tượng lân cận

| Artifact | Nhiệm vụ chính | Được nạp hoặc chạy khi | Không nên đóng vai |
|---|---|---|---|
| Prompt | Định hình một tương tác mô hình | Được ứng dụng hoặc người dùng đưa vào | Gói có phiên bản kèm tài nguyên |
| Chỉ dẫn kho mã | Giải thích các quy tắc thường trực của một codebase | Runtime lập trình đi vào phạm vi đó | Quy trình tác vụ tái sử dụng được |
| Agent skill | Cung cấp tri thức quy trình tái sử dụng được | Kích hoạt tường minh hoặc ngầm | Ranh giới phân quyền cứng |
| Công cụ MCP | Phơi bày khả năng từ xa có kiểu | Mô hình hoặc ứng dụng gọi nó | Quy trình vận hành chi tiết |
| Hook | Chạy logic tất định trên một sự kiện | Sự kiện đã khai báo xảy ra | Định tuyến mô hình theo xác suất |
| Subagent | Ủy quyền công việc với ngữ cảnh và trạng thái riêng | Bộ điều phối tạo hoặc gọi nó | Gói chỉ dẫn tĩnh |
| Plugin | Phân phối một phần mở rộng runtime lớn hơn | Host cài đặt hoặc bật nó | Chính hợp đồng skill có thể mang theo |
| Thư viện skill học được | Lưu hành vi khám phá được qua trải nghiệm | Chính sách truy xuất chương trình hoặc quỹ đạo trước đó | Gói `SKILL.md` theo tiêu chuẩn |

Một skill phát hành có thể bảo tác nhân cách kiểm tra một bản phát hành. Một máy
chủ MCP có thể phơi bày registry phát hành. Một hook có thể cấm push trực tiếp.
Một subagent có thể kiểm toán độc lập ứng viên. Những mảnh này kết hợp được vì
chúng giữ các trách nhiệm khác nhau.

### Từ "skill" gọi tên hai ý tưởng khác nhau

Các hệ thống nghiên cứu đôi khi gọi một chương trình đã học, một quỹ đạo thành công
hay một mảnh chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* gắn với môi trường là skill. Tác nhân có thể tạo các
artifact này trong lúc khám phá, truy xuất chúng theo độ tương tự tác vụ, thực thi
chúng và sửa thư viện dựa trên phản hồi. Phase 14 · 10 xây dựng kiểu thư viện học
suốt đời đó.

An Agent Skill trong tuyến nhỏ này thì khác. Nó là một gói được soạn với hợp đồng
hệ thống tệp đã khai báo, metadata danh mục, nạp dần, gọi thông qua runtime và
công cụ do host kiểm soát. Nó có thể được tác nhân tạo hoặc cải thiện, nhưng định
dạng không đòi hỏi học.

| Chiều | Gói Agent Skill | Thư viện skill học được |
|---|---|---|
| Đơn vị chính | Thư mục `SKILL.md` | Chương trình, chính sách, quỹ đạo hay bản ghi bộ nhớ |
| Tạo dựng | Được soạn, sinh hoặc tuyển chọn | Thường khám phá từ trải nghiệm môi trường |
| Lựa chọn | Mô tả danh mục cộng chính sách runtime | Truy xuất hoặc chính sách trên trạng thái tác vụ |
| Thực thi | Mô hình theo chỉ dẫn và gọi công cụ của host | Môi trường chạy một hành vi hoặc artifact mã đã lưu |
| Khả năng mang theo | Hợp đồng gói có thể qua các host tương thích | Thường gắn với một môi trường và không gian hành động |
| Đánh giá | Định tuyến, artifact, an toàn và tương thích host | Phần thưởng, tỷ lệ thành công, chuyển giao và quy mô thư viện |

Cả hai ý tưởng đều đóng gói năng lực tái sử dụng được. Chúng không nên chia sẻ
tuyên bố triển khai chỉ vì cùng tên.

### Phần lõi có thể mang theo

Đặc tả Agent Skills yêu cầu hai trường frontmatter:

```yaml
---
name: release-readiness
description: Inspect a release candidate when the user asks whether a version is ready to publish.
---
```

`name` là định danh ổn định. Nó phải thỏa quy tắc đặt tên của đặc tả và khớp thư
mục cha. `description` vừa là tài liệu vừa là metadata định tuyến. Nó nên nói skill
làm gì và khi nào áp dụng.

Các trường tùy chọn có thể mang theo là:

| Trường | Mục đích | Ghi chú khả năng mang theo |
|---|---|---|
| `license` | Nêu điều khoản cho gói | Đặc tả lõi |
| `compatibility` | Nêu yêu cầu môi trường | Đặc tả lõi |
| `metadata` | Mang dữ liệu mở rộng dạng chuỗi | Đặc tả lõi |
| `allowed-tools` | Gợi ý các công cụ được phê duyệt trước | Thử nghiệm; hỗ trợ tùy host |

Phần thân Markdown chứa chỉ dẫn vận hành. Nó nên định nghĩa quy trình, các điểm
quyết định, hành vi khi lỗi và đường dẫn trực tiếp tới tài nguyên hỗ trợ.

```markdown
# Release readiness

Use this workflow for a release candidate, not for ordinary development builds.

1. Read `references/release-policy.md`.
2. Run `python3 scripts/inspect_release.py --format json`.
3. Stop if the report contains a blocking failure.
4. Produce the checklist from `assets/release-checklist.md`.
5. Ask for approval before any publish or tag action.
```

### Phần mở rộng runtime là lớp thứ hai

Một số host chấp nhận frontmatter bổ sung hoặc cấu hình đi kèm. Những trường đó có
thể hữu ích, nhưng chúng không tự động mang theo được.

| Hành vi | Ví dụ mở rộng host | Lõi có thể mang theo? |
|---|---|:---:|
| Ẩn skill khỏi định tuyến mô hình trong khi vẫn cho người dùng gọi trực tiếp | `disable-model-invocation` | Không |
| Ẩn skill khỏi menu lệnh của người dùng trong khi vẫn cho phép định tuyến mô hình | `user-invocable` | Không |
| Hiển thị trợ giúp đối số trong menu lệnh | `argument-hint` | Không |
| Chạy skill trong ngữ cảnh được ủy quyền | `context`, `agent` | Không |
| Ghim cài đặt mô hình hoặc mức suy luận | `model`, `effort` | Không |
| Đăng ký tự động hóa vòng đời | `hooks` | Không |
| Tắt gọi ngầm trong Codex | Chính sách `agents/openai.yaml` | Không |

Hãy coi mỗi phần mở rộng là một adapter. Giữ quy trình lõi hợp lệ khi không có nó,
ghi lại phương án dự phòng và kiểm thử host tiêu thụ nó. Runtime có thể bỏ qua
trường lạ, từ chối nó, hoặc giữ nó mà không triển khai hành vi.

### Frontmatter là metadata thực thi được

Metadata thay đổi hành vi hệ thống trước khi thân skill được đọc.

- Một `name` sai định dạng có thể làm khám phá thất bại.
- Một `description` mơ hồ có thể định tuyến sai yêu cầu.
- Một cờ chỉ dành cho người dùng có thể xóa skill khỏi danh mục của mô hình.
- Một danh sách công cụ cho phép có thể thay đổi việc host có hỏi quyền hay không.
- Một cài đặt ngữ cảnh có thể chuyển việc thực thi sang một phiên tác nhân riêng.

Hãy review frontmatter như mã cấu hình. Xác thực nó, quản lý phiên bản cho nó và
đưa hành vi của nó vào đánh giá.

### Vòng đời skill

![Sơ đồ minh họa](assets/skill-runtime-lifecycle.png)

Mỗi mũi tên là một ranh giới với các kiểu thất bại riêng.

1. **Khám phá** tìm các gói khả dụng trong các vị trí đã cấu hình.
2. **Xác thực** từ chối các gói sai định dạng hoặc không an toàn trước khi công bố
   danh mục.
3. **Lập danh mục** phơi bày `name` và `description` gọn gàng, không phải toàn bộ gói.
4. **Lựa chọn** quyết định skill có liên quan hay không.
5. **Kích hoạt** nạp phần thân vào ngữ cảnh mô hình nhìn thấy được.
6. **Nạp dần** chỉ đọc tài liệu tham chiếu hoặc asset khi một nhánh cần chúng.
7. **Thực thi** dùng công cụ của host dưới quy tắc quyền và cách ly của host.
8. **Kiểm chứng** kiểm tra artifact tạo ra độc lập với tuyên bố của mô hình.

Gộp các giai đoạn này gây ra mô hình tư duy sai. Một skill đã khám phá không có
nghĩa là đang hoạt động. Một skill đang hoạt động không được phép làm mọi thứ nó
mô tả. Một lời gọi công cụ được phép không phải bằng chứng rằng kết quả đúng.

### Skill và công cụ trực giao nhau

MCP trả lời câu hỏi: "Ứng dụng này có thể gọi những khả năng nào và schema của
chúng là gì?" Một skill trả lời: "Tác nhân nên tiếp cận lớp tác vụ này như thế nào?"

![Sơ đồ minh họa](assets/skill-tool-orthogonality.png)

Skill có thể nêu tên một công cụ, nhưng host sở hữu registry khả năng thực tế. Nếu
công cụ không có, skill nên nêu phương án dự phòng hoặc thất bại rõ ràng. Nó không
bao giờ được ngụ ý rằng nêu tên một khả năng là tạo ra khả năng đó.

### Skill và chỉ dẫn kho mã là các phạm vi khác nhau

Chỉ dẫn kho mã mô tả môi trường bạn đang ở: lệnh, quy ước, tệp sinh ra và ranh
giới. Một skill cung cấp quy trình tái sử dụng được cho một tác vụ có thể xảy ra
trên nhiều kho mã.

Khi cả hai cùng áp dụng, yêu cầu người dùng đang hoạt động và quy tắc kho mã ràng
buộc skill. Một skill tái cấu trúc chung chung không được ghi đè quy tắc kho mã
cấm sửa tệp sinh ra.

### Skill không import lẫn nhau

Một skill có thể chỉ cho tác nhân gọi một skill khác, nhưng đây không phải import
ở mức ngôn ngữ. Skill thứ hai vẫn phải trải qua khám phá runtime, tính đủ điều
kiện, kích hoạt, quyền và xử lý ngữ cảnh.

Hãy viết phụ thuộc giữa các skill thành các cạnh quy trình quan sát được:

```markdown
After producing the candidate changelog, invoke the `release-risk-review` skill.
Pass the candidate path and require a blocking or non-blocking verdict.
If that skill is unavailable, stop and report the missing dependency.
```

Điều này làm phụ thuộc kiểm thử được và cho host cơ hội áp chính sách.

## Xây dựng

`code/main.py` triển khai một validator nhỏ hướng theo tiêu chuẩn và một bộ chọn
artifact. Nó chỉ dùng thư viện chuẩn để mọi quy tắc đều nhìn thấy được.

Validator phơi bày:

- `parse_frontmatter(text)` để tách metadata khỏi phần thân.
- `validate_skill_text(text, directory_name, allowed_runtime_extensions=())` để
  kiểm trường bắt buộc, cách đặt tên, phần mở rộng lạ, sự hiện diện của phần thân
  và các giới hạn có thể mang theo.
- `ValidationIssue` và `SkillReport` để trả về bằng chứng có cấu trúc thay vì một
  boolean khó hiểu.
- `FrontmatterSyntaxError` cho đầu vào không thể diễn giải một cách an toàn.

Bộ chọn phơi bày `TaskShape` và `select_primitives(task)`. Nó ánh xạ nhu cầu của
tác vụ sang mã thông thường, chỉ dẫn kho mã, skill, hook, subagent hoặc công cụ MCP.

Chạy lab:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/22-skills-and-agent-sdks
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Khối lệnh này cần bản sao cục bộ và phải bắt đầu từ bất kỳ đâu bên trong bản sao
đó để `git rev-parse --show-toplevel` phân giải được thư mục gốc của kho mã.

Demo in ra JSON cho một skill có thể mang theo hợp lệ, một skill mở rộng cho host,
một gói không hợp lệ và một vài quyết định dạng tác vụ. Hãy xem các mã lỗi.
Một validator gói nên giải thích cách sửa artifact mà không đoán thay tác giả.

### Thứ tự xác thực rất quan trọng

Trước tiên hãy xác thực các sự kiện cấu trúc rẻ trước các quy tắc nội dung sâu
hơn:

![Sơ đồ minh họa](assets/skill-validation-order.png)

Thứ tự này ngăn các lỗi thứ cấp che khuất bất biến hỏng đầu tiên.

## Sử dụng

Trước khi viết một skill, hãy điền thẻ quyết định này:

| Câu hỏi | Nếu có | Đối tượng khả năng |
|---|---|---|
| Việc này có cần phán đoán mô hình tái sử dụng qua nhiều bước không? | Quy trình ổn định nhưng quyết định thay đổi | Skill |
| Việc này có phải xảy ra mỗi khi một sự kiện phát ra không? | Bỏ lỡ một lần thực thi là không thể chấp nhận | Hook hoặc mã ứng dụng |
| Mô hình có cần một khả năng bên ngoài với đầu vào có kiểu không? | Thao tác nằm ngoài ngữ cảnh mô hình | Công cụ hoặc máy chủ MCP |
| Công việc có cần ngữ cảnh, trạng thái hoặc quyền sở hữu tách biệt không? | Một worker riêng trả kết quả có giới hạn | Subagent |
| Chỉ dẫn này có đặc thù cho một kho mã không? | Nó mô tả lệnh và ràng buộc cục bộ | Chỉ dẫn kho mã |
| Một tương tác là đủ chưa? | Không cần vòng đời gói | Prompt |

Nhiều quy trình production dùng nhiều hơn một hàng. Thẻ này ngăn một artifact giả
vờ cung cấp mọi đặc tính.

## Phát hành

Bài này tạo ra gói `skill-contract-reviewer` trong `outputs/`. Nó chứa:

- một `SKILL.md` có thể mang theo để review một gói skill đề xuất;
- các danh sách kiểm tra tham chiếu cho hợp đồng mang theo và lựa chọn đối tượng;
- một script xác thực tất định;
- các fixture dạng tác vụ bao gồm prompt, skill, công cụ, hook, mã thông thường
  và subagent.

Hãy cài toàn bộ gói, không chỉ tệp entry của nó:

```bash
cd "$(git rev-parse --show-toplevel)"
python3 scripts/install_skills.py /tmp/aiefs-skills --phase 13 --type skill
```

Bộ cài của khóa học báo cáo từng skill Phase 13 được sao chép và ghi
`/tmp/aiefs-skills/manifest.json`. Đích sạch này kiểm tra dạng gói; vòng lặp thành
công đầu tiên ở trên kiểm tra khám phá và gọi trong một host thật.

Các bài sau đi sâu vào từng giai đoạn vòng đời. Bài 24 xây dựng khám phá và nạp
dần. Bài 25 xây dựng chính sách gọi và định tuyến. Bài 26 tách quyền khỏi hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))*.
Bài 27 biến toàn bộ gói thành một artifact phát hành được đánh giá.

## Bài tập

1. Phân loại năm quy trình của nhóm bạn bằng `TaskShape`. Biện luận mọi trường hợp
   bạn chọn nhiều hơn một đối tượng.
2. Thêm kiểm thử biên chứng minh rằng giá trị `compatibility` 500 ký tự đạt và giá
   trị 501 ký tự thất bại như một lỗi đặc tả.
3. Thêm một phần mở rộng runtime vào allowlist. Viết kiểm thử chứng minh cùng tệp
   đó vẫn phân biệt được với skill chỉ có lõi.
4. Tách một prompt 400 dòng thành `SKILL.md`, một tài liệu tham chiếu, một hợp đồng
   script và một mẫu đầu ra. Giữ mỗi tệp phụ trách một loại thông tin.
5. Thiết kế một phản hồi lỗi cho skill tham chiếu công cụ MCP không khả dụng. Đừng
   âm thầm thay bằng một công cụ có quyền rộng hơn.
6. Review một skill hiện có và gắn nhãn từng câu là định tuyến, quy trình, chính
   sách, con trỏ tham chiếu hay hợp đồng đầu ra. Di chuyển bất cứ phần nào không
   thuộc chỗ.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Nó thực sự có nghĩa |
|---|---|---|
| Agent skill | "Một prompt đã lưu" | Một thư mục có thể khám phá gồm chỉ dẫn quy trình và tài nguyên tùy chọn |
| Lõi mang theo | "Các trường mọi runtime đều chia sẻ" | Hợp đồng do đặc tả Agent Skills định nghĩa |
| Phần mở rộng runtime | "Frontmatter thêm" | Cấu hình riêng host cần adapter tương thích để có hành vi |
| Kích hoạt | "Skill đã chạy" | Thân skill đã vào ngữ cảnh mô hình thấy được; thực thi có thể đến sau |
| Phụ thuộc skill | "Import một skill khác" | Một cạnh gọi thông qua runtime có kiểm tra khả dụng và chính sách |
| Hợp đồng công cụ | "Một schema hàm" | Đầu vào, đầu ra, quyền, tác dụng phụ, lỗi và bằng chứng cho một khả năng |

## Đọc thêm

- [Agent Skills specification](https://agentskills.io/specification) cho hợp đồng thư mục và frontmatter có thể mang theo.
- [Agent Skills best practices](https://agentskills.io/skill-creation/best-practices) cho phạm vi, chỉ dẫn và tổ chức tài nguyên.
- [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) cho hành vi khám phá và gọi Codex hiện tại.
- [Claude Code skills](https://code.claude.com/docs/en/skills) cho các phần mở rộng gọi, đối số, công cụ và ngữ cảnh được ủy quyền của một runtime.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/llm-routing-layer) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/capstone-tool-ecosystem)
