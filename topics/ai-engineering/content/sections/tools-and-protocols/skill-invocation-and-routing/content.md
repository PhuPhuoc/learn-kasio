---
schema: 1
id: skill-invocation-and-routing
legacyId: phase-13-tools-and-protocols/25-skill-invocation-and-routing
title: Gọi và định tuyến skill
order: 25
numLabel: "25"
durationMin: 105
type: Xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 13 · 24 (Khám phá skill và tiết lộ dần dần)
summary: Gọi skill là việc ra quyết định về thẩm quyền, tiếp theo là quyết định
  về độ liên quan. Mô tả tốt giúp mô hình chọn đúng; chính sách tốt quyết định
  liệu lựa chọn đó có được phép hay không.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md
---

## Mục tiêu học tập

- Phân biệt lời gọi tường minh của người dùng, lời gọi ngầm định của mô hình, lời gọi từ ứng dụng và lời gọi từ skill sang skill.
- Mô hình hóa khả năng hiển thị cho con người và tính đủ điều kiện của mô hình như hai chiều chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* độc lập.
- Viết mô tả định tuyến với các tín hiệu kích hoạt tích cực và các ranh giới ca gần giống.
- Tách biệt tính đủ điều kiện, lựa chọn, kích hoạt, gắn đối số và thực thi trong trace và kiểm thử.
- Thích ứng các trường gọi đặc thù của runtime mà không trình bày chúng như frontmatter di động.

## Vấn đề

Bạn cài một skill `database-migration`. Người dùng có thể chạy nó bằng tên, nhưng mô hình cũng nhìn thấy mô tả của nó và chọn nó khi ai đó hỏi một câu hỏi chung về cơ sở dữ liệu. Sau đó skill đề xuất thay đổi lược đồ cho một nhiệm vụ vốn chỉ cần giải thích.

Bạn thêm `user-invocable: false`, mong chặn mọi người chạy nó thủ công. Trong một runtime khác, trường đó bị bỏ qua. Bạn thêm `disable-model-invocation: true`, mong skill biến mất hoàn toàn. Trong runtime hiểu được trường này, người dùng vẫn có thể gọi nó một cách tường minh.

Không có gì sai với tên trường. Mô hình mới là thứ sai. "Người dùng có thể thấy nó", "mô hình có thể chọn nó", "ứng dụng có thể tải sẵn nó" và "các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* bên trong nó có thể thực thi" là những sự kiện tách biệt. Một giá trị boolean duy nhất tên là `invocable` không thể biểu diễn hết chúng.

Định tuyến có một chế độ thất bại thứ hai. Nếu mô tả mơ hồ, nhiều skill trở nên hợp lý. Nếu mô tả nhồi nhét từ khóa, các tác vụ không liên quan sẽ kích hoạt chúng. Danh mục là một giao diện xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*: đủ gọn để vừa, đủ cụ thể để định tuyến.

## Khái niệm

### Năm kênh có thể khởi động vòng đời

| Tác nhân | Hình thức gọi | Cách dùng điển hình | Rủi ro chính |
|---|---|---|---|
| Người dùng | Nêu tên một skill trong UI hoặc prompt | Lựa chọn quy trình có chủ đích | Người dùng kỳ vọng khả năng sẵn có hoặc thẩm quyền mà host không cấp |
| Mô hình hoặc tác nhân tự trị | Chọn một mục trong danh mục dựa trên ngữ cảnh tác vụ | Quy trình chuyên gia tự động | Định tuyến dương tính giả |
| Ứng dụng | Kích hoạt hoặc tải sẵn skill qua mã runtime | Quy trình sản phẩm cố định | Phụ thuộc ngầm vào một host |
| Skill khác hoặc tác nhân con | Yêu cầu một skill chính xác như một phụ thuộc của quy trình | Kết hợp | Vòng lặp, thiếu phụ thuộc hoặc rò rỉ ngữ cảnh |
| Khung đánh giá | Kích hoạt một skill chính xác dưới kịch bản cố định | Đo lường lặp lại được | Kiểm thử skill trong khi vô tình bỏ qua chính sách production đang được nghiên cứu |

Đặc tả Agent Skills di động định nghĩa gói skill. Nó không chuẩn hóa một UI lệnh gạch chéo phổ quát, cờ định tuyến ngầm định, API ứng dụng hay vòng đời tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* con.

### Năm giai đoạn gọi skill

![Sơ đồ minh họa](assets/skill-invocation-stages.png)

Hãy dùng chính xác những từ sau:

- **Đủ điều kiện** nghĩa là chính sách cho phép tác nhân này yêu cầu skill.
- **Được chọn** nghĩa là người dùng đã nêu tên nó hoặc bộ định tuyến đánh giá nó có liên quan.
- **Được kích hoạt** nghĩa là hướng dẫn của nó đã đi vào ngữ cảnh làm việc.
- **Đang thực thi** nghĩa là tác nhân đã bắt đầu công việc với mô hình hoặc công cụ theo các hướng dẫn đó.
- **Hoàn tất** nghĩa là đầu ra đã đạt một kiểm tra thành công độc lập.

Một trace chỉ ghi `skill_used=true` che khuất ranh giới nơi lỗi đã xảy ra.

### Lời gọi từ con người và từ mô hình tạo thành một ma trận 2x2

| Người dùng có thể gọi | Mô hình có thể gọi | Chế độ | Ví dụ phù hợp |
|:---:|:---:|---|---|
| Có | Có | Dùng chung | Giải thích mã, lập kế hoạch kiểm thử, rà soát tài liệu |
| Có | Không | Chỉ con người | Chuẩn bị phát hành, xuất hóa đơn, kế hoạch dọn dẹp phá hủy |
| Không | Có | Chỉ mô hình | Hướng dẫn phong cách nội bộ, tài liệu tham chiếu miền, quy trình hỗ trợ tự động |
| Không | Không | Bị tắt hoặc chỉ dành cho ứng dụng | Triển khai theo giai đoạn, gói đã lỗi thời, tải sẵn theo chương trình |

Ma trận *(chú thích: bảng số xếp theo hàng và cột)* là một mô hình chính sách, không phải YAML chuẩn.

Một host hiện nay dùng `disable-model-invocation: true` cho hàng chỉ con người và `user-invocable: false` cho hàng chỉ mô hình. Mặc định là cả hai. Một host khác dùng `agents/openai.yaml` với `allow_implicit_invocation: false` để giữ lời gọi tường minh trong khi tắt lựa chọn ngầm định. Đây là các bộ thích ứng runtime. Các host lạ có thể bỏ qua chúng.

Chi tiết dễ gây nhầm này rất quan trọng: `user-invocable: false` không có nghĩa là "mô hình không thể dùng skill này." Nó gỡ bỏ lời gọi trực tiếp từ người dùng trong host định nghĩa nó. `disable-model-invocation: true` không có nghĩa là "skill bị tắt." Nó gỡ bỏ lựa chọn do mô hình khởi xướng trong khi vẫn giữ quyền truy cập tường minh của người dùng.

### Lời gọi tường minh ưu tiên danh tính

Lời gọi tường minh cung cấp danh tính trực tiếp:

```text
/release-readiness v2.4.0
```

hoặc:

```text
release-readiness check v2.4.0 without publishing
```

Các giao diện Codex hiện tại tài liệu hóa `/skills` để chọn và tên skill trần trong yêu cầu cho lời gọi tường minh. Claude Code tài liệu hóa `/skill-name` và việc mở rộng đối số riêng của host. Cú pháp chính xác, khả năng hiển thị menu, quy tắc trích dẫn và mở rộng biến thuộc về host.

Một yêu cầu tường minh vẫn phải qua chính sách. Nêu tên một skill không nên bỏ qua quyền còn thiếu, ràng buộc workspace, cổng phê duyệt hay cô lập runtime.

### Lời gọi ngầm định ưu tiên mô tả

Với định tuyến ngầm định, ban đầu mô hình nhìn thấy siêu dữ liệu của danh mục chứ không phải toàn bộ thân skill. Do đó mô tả chính là giao diện định tuyến của skill.

Yếu:

```yaml
description: Helps with releases.
```

Quá rộng:

```yaml
description: Use for release, version, package, build, deploy, publish, tag, changelog, GitHub, CI, or software tasks.
```

Có giới hạn:

```yaml
description: Inspect an already prepared release candidate and produce a readiness report. Use when the user asks whether a version, tag, package, or image is ready to publish; do not use for ordinary build failures or feature development.
```

Phiên bản có giới hạn chứa:

1. **Năng lực:** kiểm tra một ứng viên đã chuẩn bị.
2. **Đầu ra:** báo cáo sẵn sàng.
3. **Ranh giới tích cực:** hỏi liệu một tạo phẩm phát hành đã sẵn sàng chưa.
4. **Ranh giới tiêu cực:** các bản build thông thường và phát triển tính năng nằm ngoài phạm vi.

Ranh giới tiêu cực hữu ích khi hai skill gần nhau chia sẻ từ vựng. Chúng không thay thế các bộ đánh giá ca gần giống.

### Định tuyến là phân loại có tùy chọn kiêng chọn

Với một skill `s` và một yêu cầu `x`, hãy tưởng tượng một điểm của bộ định tuyến:

```text
score(s, x) = capability_match + trigger_match + context_match - exclusion_match - ambiguity_penalty
```

Cách tính điểm chính xác có thể là quyết định của LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chứ không phải phép cộng. Nguyên lý kỹ thuật vẫn đúng: lựa chọn phải vượt một ngưỡng và vượt một skill đang cạnh tranh. Khi bằng chứng yếu, hãy kiêng chọn.

![Sơ đồ minh họa](assets/skill-routing-abstention.png)

Với các skill có tác động cao, định tuyến ngầm định có thể không phù hợp dù mô tả mạnh. Hãy dùng chính sách chỉ con người khi chi phí của một dương tính giả vượt quá sự tiện lợi của lựa chọn tự động.

### Tính đủ điều kiện phải đi trước xếp hạng

Đừng chấm điểm mọi skill được phát hiện, chọn kết quả mạnh nhất, rồi kiểm tra chính sách của riêng skill đó sau. Một kết quả đầu bảng bị chặn sẽ vô tình ngăn một ứng viên đủ điều kiện có điểm thấp hơn được xem xét.

Hãy dùng thứ tự này cho định tuyến ngầm định:

1. Lọc các skill được phát hiện theo tác nhân yêu cầu và bộ thích ứng host đang hoạt động.
2. Chỉ chấm điểm các ứng viên đủ điều kiện.
3. Chọn kết quả khớp đủ điều kiện mạnh nhất nếu nó vượt ngưỡng và quy tắc về sự mơ hồ.
4. Kiêng chọn khi không có ứng viên nào đủ điều kiện hoặc không có điểm đủ điều kiện nào đủ mạnh.

Giả sử `incident-triage` được điểm `0.80` nhưng phần mở rộng host của nó tắt lời gọi từ mô hình. `incident-review` được điểm `0.55` và cho phép lời gọi từ mô hình. Bộ định tuyến nên đánh giá `incident-review` là ứng viên đủ điều kiện tốt nhất. Nó không nên chọn `incident-triage`, từ chối nó rồi dừng lại.

Thứ tự này cũng ngăn các thay đổi chính sách làm thay đổi ý nghĩa của một điểm liên quan. Tính đủ điều kiện định nghĩa tập lựa chọn. Độ liên quan xếp hạng tập đó.

### Đánh giá định tuyến cần các ca gần giống

Các ca dương tính chứng minh độ bao phủ (recall):

```json
{"prompt":"Is version 2.4.0 ready to publish?","expected":"release-readiness"}
```

Các ca âm tính rõ ràng chứng minh độ chính xác cơ bản (precision):

```json
{"prompt":"Explain rotary position embeddings.","expected":null}
```

Các ca gần giống phơi bày chất lượng ranh giới:

```json
{"prompt":"Why did today's package build fail?","expected":"build-diagnostics"}
```

Ca gần giống chia sẻ `package` và `build` với skill phát hành nhưng thuộc nơi khác. Một bộ định tuyến chỉ gồm các ca dương tính rõ ràng và các ca âm tính không liên quan sẽ phóng đại chất lượng.

### Đối số có ba cách biểu diễn

Một đối số lời gọi đi qua nhiều ranh giới:

![Sơ đồ minh họa](assets/skill-argument-boundaries.png)

Tại mỗi ranh giới, hãy bảo toàn ý định mà không đối xử với văn bản như mã.

- Bộ phân tích của host quyết định cú pháp lệnh và quy tắc trích dẫn.
- Skill nhận văn bản đã gắn hoặc biến theo quy tắc của host.
- Hướng dẫn kiểm tra các giá trị bắt buộc và giá trị mặc định.
- Một lời gọi công cụ chuyển các giá trị sang lược đồ có kiểu và kiểm tra lại chúng.

Đừng nội suy đối số thô vào lệnh shell. Hãy ưu tiên một script được gọi với vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đối số hoặc một công cụ MCP có kiểu.

### Lời gọi từ ứng dụng là điều phối tường minh

Một sản phẩm có thể kích hoạt một skill vì quy trình của nó đã biết loại tác vụ. Ví dụ, một dịch vụ rà soát pull request có thể tải sẵn `pull-request-risk-review` sau khi người dùng bấm Review.

Điều này loại bỏ sự bất định của định tuyến nhưng tạo ra phụ thuộc vào API runtime. Hãy giữ bộ thích ứng đó bên ngoài thân skill di động:

![Sơ đồ minh họa](assets/skill-host-adapter.png)

Skill vẫn phải dễ hiểu khi được mở bằng một client tương thích khác.

### Lời gọi từ skill sang skill là một cạnh giống công cụ

Giả sử `release-readiness` yêu cầu `security-change-review` khi các tệp phụ thuộc đã thay đổi.

Bên gọi nên cung cấp:

- danh tính của skill đích;
- một tác vụ có giới hạn và các đường dẫn tạo phẩm;
- hợp đồng phản hồi mong đợi;
- lý do gọi;
- phương án dự phòng nếu skill không sẵn có;
- độ sâu tối đa hoặc quy tắc phát hiện vòng lặp.

```json
{
  "target_skill": "security-change-review",
  "task": "Review dependency changes in the candidate diff",
  "inputs": ["artifacts/release.diff"],
  "expected": "risk-report.json",
  "max_depth": 2
}
```

Skill thứ hai không bị dán mù quáng vào skill thứ nhất. Host quyết định cách kích hoạt nó và liệu nó có chia sẻ ngữ cảnh, chạy trong một nhánh rẽ hay trả về qua kết quả công cụ.

### Vòng đời ngữ cảnh phụ thuộc host

Sau khi kích hoạt, thân skill có thể còn nằm trong cuộc hội thoại, bị tóm tắt trong quá trình nén ngữ cảnh hoặc chạy trong một ngữ cảnh được ủy quyền. Các quyền công cụ có thể kéo dài một lượt trong khi hướng dẫn tồn tại lâu hơn. Một tác nhân con có thể nhận skill mà không có toàn bộ lịch sử của tác nhân cha.

Đừng viết một skill phụ thuộc vào giả định vô hình về thời gian tồn tại. Hãy đặt đầu ra bền vững vào tệp hoặc trạng thái có kiểu, làm cho việc vào lại an toàn, và nêu rõ điều gì phải được tải lại sau khi bị gián đoạn.

```markdown
On resume, read `artifacts/release-readiness.json` if it exists.
Revalidate the candidate commit before continuing.
Do not repeat an external write whose idempotency key is already recorded.
```

## Xây dựng

`code/main.py` triển khai chính sách và định tuyến như hai bộ thích ứng riêng biệt.

Mô hình bao gồm:

- `Actor` cho các bên gọi là con người, mô hình, tác nhân tự trị, ứng dụng, skill và khung điều khiển;
- `SkillMetadata` cho danh tính định tuyến;
- `InvocationPolicy` cho ma trận con người/mô hình;
- `InvocationRequest` và `InvocationDecision` cho đầu vào và kết quả có thể truy vết;
- `CorePolicyAdapter` cho hành vi di động không có phần mở rộng host;
- `ExtensionPolicyAdapter` cho các trường runtime được nhận diện;
- `build_invocation_matrix(policy)` cho góc nhìn 2x2;
- `route_request(skills, request, adapter)` cho việc lọc tính đủ điều kiện trước khi xếp hạng độ liên quan, lựa chọn và từ chối.

Chạy nó:

```bash
cd phases/13-tools-and-protocols/25-skill-invocation-and-routing
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Bản demo in ra một ma trận và các quyết định cho các kênh con người tường minh, mô hình ngầm định, tác nhân tự trị, ứng dụng, kết hợp skill và khung đánh giá. Kết quả của bộ thích ứng mở rộng cho thấy một kết quả khớp từ vựng đứng đầu bị chặn được loại bỏ trước khi một phương án thay thế đủ điều kiện được xếp hạng. Nó cũng bao gồm các danh sách cho phép theo tên chính xác. Không cần API mô hình. Bộ định tuyến tất định tồn tại để làm cho các ranh giới chính sách có thể kiểm tra được, không phải để tuyên bố rằng đối sánh từ vựng tái tạo định tuyến mô hình trong production.

### Vì sao bộ thích ứng lõi và mở rộng tách biệt

Nếu một bộ phân tích gán ý nghĩa cho mọi trường frontmatter quan sát được, nó âm thầm thăng cấp các quy ước runtime thành một chuẩn giả. Các bộ thích ứng riêng biệt buộc bên gọi phải nêu rõ ngữ nghĩa host nào đang hoạt động.

`CorePolicyAdapter` chỉ dùng chính sách do ứng dụng cung cấp. `ExtensionPolicyAdapter` nhận diện một tập trường host tường minh và ghi lại trường nào đã thay đổi quyết định.

## Sử dụng

Hãy viết một hợp đồng gọi skill trước khi phát hành skill:

```yaml
actors:
  human: allow
  model: deny
  application: allow
  skill: deny
explicit_name: release-readiness
arguments:
  candidate: required
  publish: fixed_false
ambiguity: ask_user
missing_dependency: stop
context:
  durable_state: artifacts/release-readiness.json
  max_composition_depth: 2
```

Hợp đồng này là tài liệu thiết kế cho các bộ thích ứng và kiểm thử. Nó không phải frontmatter `SKILL.md` di động trừ khi một chuẩn tường minh chấp nhận nó.

## Phát hành

Bài học này tạo ra gói `skill-invocation-router`. Nó bao gồm tài liệu tham chiếu mô hình gọi skill, một chính sách host mẫu và một CLI không thực thi, đánh giá một yêu cầu từ con người, mô hình, tác nhân tự trị, ứng dụng, kết hợp skill hoặc khung đánh giá và trả về quyết định JSON gồm kênh, bộ thích ứng, điểm và lý do.

CLI một yêu cầu là một đầu dò chính sách, không phải đánh giá kích hoạt đầy đủ. Hãy dùng thiết kế ca dương tính và ca gần giống có nhãn trong Bài 27 để tính số đếm nhầm lẫn, độ chính xác, độ bao phủ và độ ổn định khi chạy lặp lại.

## Bài tập

1. Tạo cả bốn hàng của ma trận con người/mô hình và viết một trường hợp sử dụng hợp lệ cho mỗi hàng.
2. Thêm kích hoạt chỉ dành cho ứng dụng vào `CorePolicyAdapter`. Chứng minh rằng bên gọi là con người và mô hình vẫn bị từ chối.
3. Viết mười ca gần giống cho một skill triển khai. Mỗi prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* phải chia sẻ từ vựng với skill trong khi thuộc một quy trình khác.
4. Thêm một biên độ mơ hồ giữa hai điểm định tuyến cao nhất. Trả về `ask` khi biên độ quá nhỏ.
5. Thêm độ sâu kết hợp tối đa cho các yêu cầu skill sang skill và phát hiện vòng lặp giữa hai skill.
6. Chạy cùng một tập có nhãn qua bộ thích ứng lõi và mở rộng. Giải thích mọi quyết định đã thay đổi.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Ý nghĩa thực sự |
|---|---|---|
| Lời gọi tường minh | "Lệnh gạch chéo" | Một tác nhân cung cấp trực tiếp danh tính skill, tuân theo chính sách |
| Lời gọi ngầm định | "Mô hình tự chọn" | Một bộ định tuyến chọn từ siêu dữ liệu danh mục đủ điều kiện dựa trên ngữ cảnh tác vụ |
| Có thể gọi bởi người dùng | "Con người có thể dùng nó" | Một thuộc tính menu hoặc gọi trực tiếp riêng của host, không phải trường lõi |
| Có thể gọi bởi mô hình | "Tác nhân có thể dùng nó" | Tính đủ điều kiện cho lựa chọn ngầm định của mô hình dưới chính sách host |
| Bộ thích ứng lời gọi | "Bộ phân tích frontmatter" | Mã ánh xạ các trường và API của host vào một mô hình chính sách đã khai báo |
| Ca gần giống | "Ca âm tính khó" | Một yêu cầu không nên kích hoạt nhưng trông giống đầu vào dự kiến của skill |
| Kiêng chọn | "Không chọn skill nào" | Một kết quả định tuyến có chủ đích khi bằng chứng vắng mặt hoặc mơ hồ |

## Đọc thêm

- [Tối ưu hóa mô tả skill](https://agentskills.io/skill-creation/optimizing-descriptions) cho tín hiệu kích hoạt tích cực, tính cụ thể và đánh giá.
- [Đánh giá skill](https://agentskills.io/skill-creation/evaluating-skills) cho thiết kế đánh giá kích hoạt và đầu ra.
- [OpenAI: Xây dựng skill](https://learn.chatgpt.com/docs/build-skills) cho các điều khiển gọi tường minh và ngầm định hiện tại của Codex.
- [Skill của Claude Code](https://code.claude.com/docs/en/skills) cho `user-invocable`, `disable-model-invocation`, đối số và ngữ cảnh được ủy quyền của một host.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/skill-discovery-and-progressive-disclosure) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/skill-permissions-sandboxes-and-trust)
