---
schema: 1
id: agent-workbench-capstone
legacyId: phase-14-agent-engineering/42-agent-workbench-capstone
title: "Đồ án tổng kết: Đóng gói Agent Workbench tái sử dụng"
order: 42
numLabel: "42"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 31–41.
summary: Mười một bài về workbench được gói thành thư mục có thể chép vào repo
  để agent bắt đầu làm việc với nền tảng đã chuẩn bị. Đồ án tạo artifact bạn có
  thể mang sang dự án khác.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/42-agent-workbench-capstone/docs/en.md
---

## Mục tiêu học tập

- Đóng gói bảy bề mặt workbench vào một thư mục có thể đưa vào repo.
- Cố định schema, script và mẫu để repo mới bắt đầu từ cấu hình tốt đã biết.
- Thêm một script cài đặt lũy đẳng.
- Quyết định thành phần nào thuộc gói và giải thích từng lựa chọn.
- Thực hiện một thay đổi repo có agent hỗ trợ, kèm bằng chứng reviewer có thể tái lập.

## Vấn đề

Khi workbench nằm rải rác trong Google Doc, lịch sử chat và vài script ít ai nhớ rõ, nhóm dễ phải dựng lại mỗi quý. Gói có phiên bản gom các bề mặt, schema, script và trình cài một lệnh.

Kết thúc bài, bạn có `outputs/agent-workbench-pack/` và `bin/install.sh` để đưa gói vào repo đích.

## Khái niệm

```mermaid
flowchart TD
    N0["Gói workbench"]
    N1["AGENTS.md và docs"]
    N2["Schemas"]
    N3["Scripts"]
    N4["bin/install.sh"]
    N5["Repo đích"]
    N6["Bảy thành phần được nối"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N0 --> N4
    N4 --> N5
    N5 --> N6
```

[Hình PNG · Cài gói workbench lên repo đích](/api/media/ai-engineering/sections/agent-engineering/assets/42-00.png)

### Cấu trúc gói

Cây thư mục thiết kế của `outputs/agent-workbench-pack/`.

| Vị trí | Tệp |
|---|---|
| Thư mục gốc của gói | `AGENTS.md`, `README.md` |
| docs/ | `agent-rules.md`, `reliability-policy.md`, `handoff-protocol.md`, `reviewer-rubric.md` |
| schemas/ | `agent_state.schema.json`, `task_board.schema.json`, `scope_contract.schema.json` |
| scripts/ | `init_agent.py`, `run_with_feedback.py`, `verify_agent.py`, `generate_handoff.py` |
| bin/ | `install.sh` |

[Xem gói mẫu trong ZIP](/api/resources/ai-engineering/agent-engineering/agent-workbench-capstone/outputs/agent-workbench-pack/README.md).

### Thành phần thuộc gói và thuộc repo đích

Gói gồm schema của các bề mặt để làm hợp đồng, bốn script để chạy workbench và bốn tài liệu quy tắc cùng rubric. Tác vụ cụ thể nằm ở bảng công việc của repo đích. Lệnh gọi SDK nhà cung cấp nằm ở lớp tích hợp. Tài liệu onboarding hiện có của nhóm đặt cạnh gói.

### Trình cài đặt

`bin/install.sh` hoặc `bin/install.py` thực hiện bốn bước.

1. Từ chối cài đè gói hiện có khi thiếu `--force`.
2. Chép gói vào repo đích.
3. Nối tích hợp CI nếu có `.github/workflows/`.
4. In các bước tiếp theo gồm điền bảng công việc, đặt lệnh nghiệm thu và chạy script khởi tạo.

### Quản lý phiên bản

Gói có tệp `VERSION`. Thay schema hoặc script cần migration thì tăng phiên bản major. Thay đổi chỉ ở tài liệu thì tăng patch. `agent_state.json` của repo đích ghi phiên bản gói dùng khi khởi tạo.

```mermaid
flowchart TD
    N0["Phiên bản gói"]
    N1["Cài vào repo"]
    N2["Khởi tạo và kiểm state"]
    N3["Task có phạm vi"]
    N4["Xác minh"]
    N5["Review và bàn giao"]
    N6["Bị chặn"]
    N7["Điều chỉnh"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N4 --> N6
    N6 --> N7
```

[Hình PNG · Gói được cài, kiểm và bàn giao trong repo đích](/api/media/ai-engineering/sections/agent-engineering/assets/42-02.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/agent-workbench-capstone/code/main.py) dựng gói trong `outputs/agent-workbench-pack/` cạnh bài, dùng schema và script của các bài trước cùng tài liệu bạn đã soạn.

```
python3 code/main.py
```

Script chép và cố định các bề mặt, ghi README, in cây thư mục và thoát mã 0. Chạy lại có tính lũy đẳng.

## Mẫu triển khai thực tế

**Dùng `VERSION` làm hợp đồng.** Major cần migration trạng thái, minor cần chạy lại trình kiểm, patch dành cho tài liệu. Mỗi lần cài, installer ghi `.workbench-version` vào repo đích. `lint_pack.py` chặn phát hành nếu lock ở đích lệch với `VERSION`. Cách làm tương tự quản lý thay đổi dài hạn trong hệ sinh thái npm, Cargo và `pyproject.toml`.

**Một nguồn để phân phối cho nhiều công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*.** Lệnh `nx ai-setup` dựng `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`, `.github/copilot-instructions.md` và máy chủ MCP từ một cấu hình. Gói có thể phát sinh symlink, chẳng hạn `ln -s AGENTS.md CLAUDE.md`, để nhiều công cụ dùng chung nội dung và giữ các bản phân phối nhất quán.

**Gỡ cài đặt có kiểm trạng thái.** `uninstall.sh` gỡ schema, script, tài liệu và `AGENTS.md`, với `--keep-agents-md` để giữ tệp hướng dẫn. Bảo toàn `agent_state.json`, `task_board.json` và `outputs/` của người dùng. Dừng nếu tệp trạng thái có thay đổi chưa commit.

**Phân phối theo kiểu SkillKit.** `skillkit install agent-workbench-pack` dùng một nguồn để cài vào 32 agent theo mô tả của bài. Repo gói là nguồn chính. SkillKit là kênh phân phối, cùng bảy bề mặt trên các nhà cung cấp.

## Áp dụng

- **Thư mục chép vào repo.** `cp -r outputs/agent-workbench-pack /path/to/repo`.
- **Repo mẫu công khai.** Fork rồi tùy chỉnh và dùng `VERSION` để theo dõi sai lệch.
- **Skill SkillKit.** Tích hợp với sản phẩm agent để cài bằng một lệnh.

Một gói có thể dùng làm cơ sở cho nhiều lần cài.

## Đưa vào dự án

[`outputs/skill-workbench-pack.md`](/api/resources/ai-engineering/agent-engineering/agent-workbench-capstone/outputs/skill-workbench-pack.md) sinh gói theo dự án, điều chỉnh quy tắc từ lịch sử nhóm, chọn glob phạm vi hợp repo và thêm một chiều rubric theo lĩnh vực.

## Bài tập

1. Chọn tài liệu tùy chọn thứ năm nên đưa vào gói chuẩn. Giải thích lựa chọn.
2. Viết lại trình cài bằng Python với cờ `--dry-run`. So sánh mức thuận tiện với Bash.
3. Thêm `bin/uninstall.sh` gỡ an toàn và dừng nếu trạng thái có lịch sử đáng kể. Định nghĩa thế nào là đáng kể.
4. Thêm `lint_pack.py` báo trượt khi gói lệch `VERSION`. Gắn vào CI của repo gói.
5. Viết runbook chuyển từ workbench tự dựng sang gói này. Xếp thứ tự thao tác để giảm downtime.

## Thực hành nghề nghiệp: Chứng minh một thay đổi trong repo

Demo đóng gói xác nhận trình dựng chạy và tạo tệp. Khả năng agent hoàn thành một tác vụ mới, độ mạnh của phép kiểm và hành vi khi triển khai đều cần bằng chứng riêng.

Chọn việc nhỏ trong repo bạn sở hữu hoặc có quyền sửa. Dùng một agent lập trình đang có quyền truy cập. Sửa lỗi, thêm tính năng có giới hạn hoặc cải thiện vận hành đều phù hợp. Dành một phiên riêng ngoài lab đóng gói. Chép mẫu bằng chứng ở cuối bài vào thư mục `learning-artifacts/` của mình. Giữ mẫu và gói đã commit làm tài liệu tham khảo.

### 1. Định khung tác vụ và mức tự chủ

Dùng khung tác vụ bài 43 và kế hoạch bằng chứng bài 44. Ghi revision xuất phát, mục tiêu có thể quan sát, phần ngoài mục tiêu, đường dẫn được phép và bằng chứng nghiệm thu. Nêu người dùng hoặc người vận hành thực sự cần hành vi.

Chọn chế độ làm theo hướng dẫn, triển khai có checkpoint hay tự chủ trong phạm vi. Giải thích theo độ bất định, hậu quả và khả năng quay lui. Refactor cục bộ nhỏ có thể cần ít checkpoint hơn thay đổi kiểm soát truy cập.

Đặt giới hạn thời gian thực và token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* hoặc chi phí nếu công cụ cung cấp. Ghi rõ số đo không có. Xác định điều kiện dừng khi lỗi lặp, cần quyền mới, hết ngân sách hoặc có quyết định chưa rõ trong hợp đồng. Nêu ai có thể giải quyết.

### 2. Chuẩn bị môi trường nhỏ nhất đủ dùng

Lấy phần triển khai, caller, test và hướng dẫn cục bộ có liên quan. Ghi vì sao mỗi nguồn thuộc ngữ cảnh và bằng chứng hiện tại nào có thể thay thế ghi chú cũ. Chọn phần repo cần thiết trước.

Quyết định cụ thể với từng phần mở rộng liên quan. Skill cung cấp quy trình lặp lại, MCP cung cấp quyền truy cập, hook chạy phép kiểm tất định và plugin đóng gói năng lực. Giữ phần thực sự cần với quyền tối thiểu.

Ghi chi phí ngữ cảnh hoặc bảo trì của một đề xuất bị loại. Kiểm lại một bộ nhớ hoặc hướng dẫn cũ. Nếu bằng chứng ủng hộ, bỏ hoặc thay trong môi trường học do bạn quản lý, rồi chạy lại phép kiểm liên quan để xác nhận các ràng buộc cần thiết vẫn được thực thi.

### 3. Ghi mốc ban đầu và triển khai

Trước khi sửa, chạy phép kiểm hiện có gần nhất với hành vi yêu cầu. Giữ lệnh, revision, kết quả và vị trí bằng chứng. Với tính năng chưa tồn tại, ghi phản hồi hiện thấy hoặc thao tác hiện chưa được hỗ trợ.

Để agent triển khai trong hợp đồng. Duy trì log can thiệp ghi lý do khi sửa hướng, thay quyền hoặc đổi kế hoạch. Có thể ủy quyền. Nếu cần worker khác, áp dụng hợp đồng sở hữu và tích hợp ở bài 45 trước.

### 4. Thử thách bằng chứng

Chọn phép kiểm quan sát trực tiếp bề mặt đã đổi. Với UI, build lại và kiểm hành trình được phục vụ ở các kích thước phù hợp. Với API, xem request và response đã serialize. Với CLI, chạy artifact đã build và kiểm đầu ra cùng mã thoát. Giải thích giới hạn từng phép kiểm đã chọn.

Viết kỳ vọng từ hợp đồng, độc lập với cách agent cài đặt. Trong bản sao có thể bỏ, chèn một kết quả sai cụ thể, chẳng hạn nhận giá trị không hợp lệ hoặc bỏ trường response bắt buộc. Chạy cùng phép nghiệm thu. Nó phải trượt vì đúng sai lệch đó.

Nếu vẫn xanh, siết assertion hoặc cách quan sát rồi thử lại. Khôi phục phiên bản đúng và chạy thành công. Lưu cả hai bằng chứng. Lỗi cú pháp hoặc môi trường test hỏng chỉ chứng minh test chưa chạy đúng cách.

Review toàn bộ diff, kể cả test, theo mục tiêu và đường dẫn cho phép. Nhờ đồng nghiệp hoặc một phiên reviewer riêng chất vấn bằng chứng yếu nhất với quyền chỉ đọc. Người thực hiện vẫn sở hữu kết luận. Bằng chứng thực thi phải đến từ kết quả quan sát được.

### 5. Diễn tập vận hành và phục hồi

Chạy artifact đã đổi trong môi trường cục bộ có thể bỏ hoặc staging. Ghi cho mỗi quan sát nhãn `local`, `staging` hoặc `live` cùng revision hay định danh artifact chính xác. Bằng chứng local hỗ trợ tuyên bố ở local. Bài này cho phép hoàn thành bằng diễn tập cục bộ.

Chọn một tín hiệu lỗi liên quan, ngưỡng, cửa sổ quan sát và người phụ trách. Mô tả cách phản ứng khi vượt ngưỡng. Kích hoạt tín hiệu an toàn trong diễn tập và giữ log, metric hoặc response quan sát được.

Diễn tập rollback về artifact tốt đã biết và xác nhận hành vi trước đó được khôi phục. Tính đến dữ liệu bền vững khi liên quan vì đổi binary có thể chưa hoàn tác thay đổi dữ liệu. Ghi bước phục hồi nào chưa kiểm được.

### 6. Cải thiện lần chạy sau và bàn giao

So kết quả với mốc ban đầu về thời gian, số liệu mức sử dụng có sẵn và can thiệp của con người. Một tác vụ cho bằng chứng về chính tác vụ đó. Kết luận tổng quát cần thêm nghiên cứu.

Theo bài 46, biến một lần chỉnh hướng đã quan sát thành test, ranh giới quyền hẹp hơn, tự động hóa hoặc ví dụ rõ hơn. Chạy lại phép kiểm bị ảnh hưởng. Bỏ thay đổi tạm rồi ghi nhánh cuối, tệp thay đổi, rủi ro còn mở và bước kế tiếp.

### Rubric review thủ công

Reviewer xem tệp bằng chứng và tái lập ít nhất phép nghiệm thu yếu nhất. Với mỗi hàng, dùng `demonstrated`, `needs revision` hoặc `unverified`, kèm vị trí bằng chứng và lý do. Mẫu điền đủ và script đóng gói xanh chỉ xác nhận các phần tương ứng.

| Chiều | Bằng chứng cần chất vấn |
|---|---|
| Tác vụ và tự chủ | Hành vi ban đầu, mục tiêu có biên, lý do cấp quyền, ngân sách và điều kiện dừng dùng được |
| Ngữ cảnh và môi trường | Nguồn liên quan, quyền công cụ có lý do và quyết định bỏ hướng dẫn đã kiểm lại |
| Xác minh | Hành vi trước và sau, cùng một kết quả cố tình sai bị phép kiểm đó bác bỏ |
| Review và vận hành | Diff được xem, phản biện độc lập, quan sát có nhãn và phục hồi đã diễn tập |
| Cải tiến và bàn giao | Một cải tiến đã kiểm, giới hạn trung thực, trạng thái cuối sạch và bước kế tái lập được |

Xử lý `needs revision` trước khi nhận hoàn tất. Ghi `unverified` khi thiếu bằng chứng và thu hẹp tuyên bố tương ứng. Hồ sơ minh họa phán đoán kỹ thuật của bạn trong tác vụ có biên.

## Artifact bàn giao

Giữ gói tái sử dụng và bản [career-agent-evidence.md](/api/resources/ai-engineering/agent-engineering/agent-workbench-capstone/outputs/career-agent-evidence.md) đã điền của bạn. Mẫu nối khung tác vụ, kế hoạch thực thi, bằng chứng runtime, review, diễn tập phục hồi và bàn giao thành một hồ sơ review được.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Workbench pack | Bộ khởi động | Thư mục có phiên bản và đủ bảy bề mặt |
| Installer | Script cài đặt | `bin/install.sh` chép và thiết lập gói theo cách lũy đẳng |
| Pack version | `VERSION` | Major cho thay đổi schema hoặc script cần migration, patch cho tài liệu |
| Drop-in pack | Chép và chạy | Gói hoạt động ngày đầu với cấu hình chuẩn |
| Forkable template | GitHub template | Repo công khai có thể nhân bản qua “Use this template” |

## Đọc thêm

- Các bề mặt được đóng chung trong gói. [bài 31](/topics/ai-engineering/sections/agent-engineering/lessons/agent-workbench-why-models-fail) đến [bài 41](/topics/ai-engineering/sections/agent-engineering/lessons/workbench-for-real-repos)
- Cài một skill trên 32 agent theo tài liệu nguồn. [SkillKit](https://github.com/rohitg00/skillkit)
- Sinh cho sáu công cụ từ một nguồn. [Nx Blog, Teach Your AI Agent How to Work in a Monorepo](https://nx.dev/blog/nx-ai-agent-skills)
- Đặc tả mà router của gói phải tuân theo. [agents.md — the open spec](https://agents.md/)
- Triển khai tham chiếu tương đương một gói. [HKUDS/OpenHarness](https://github.com/HKUDS/OpenHarness)
- Tiêu chí chất lượng tài liệu của gói. [Augment Code, A good AGENTS.md is a model upgrade](https://www.augmentcode.com/blog/how-to-write-good-agents-dot-md-files)
- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- Phát triển theo eval sử dụng cổng xác minh của gói. [bài 30](/topics/ai-engineering/sections/agent-engineering/lessons/eval-driven-agent-development)
- Benchmark trước và sau để so hiệu quả. [bài 41](/topics/ai-engineering/sections/agent-engineering/lessons/workbench-for-real-repos)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/workbench-for-real-repos) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/frame-the-task-before-code)
