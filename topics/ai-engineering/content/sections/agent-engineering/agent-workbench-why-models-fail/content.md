---
schema: 1
id: agent-workbench-why-models-fail
legacyId: phase-14-agent-engineering/31-agent-workbench-why-models-fail
title: "Kỹ thuật Agent Workbench: vì sao mô hình mạnh vẫn thất bại"
order: 31
numLabel: "31"
durationMin: 45
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 26, Phase 14.
summary: Tác nhân đáng tin cậy cần workbench gồm chỉ dẫn, trạng thái, phạm vi,
  phản hồi, xác minh, review và bàn giao. Ngay cả mô hình mạnh cũng có thể đưa
  ra thay đổi chưa an toàn để phát hành nếu thiếu các phần này.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/31-agent-workbench-why-models-fail/docs/en.md
---

## Mục tiêu học tập

- Phân biệt năng lực của mô hình với độ tin cậy thực thi.
- Nêu bảy thành phần workbench ảnh hưởng việc phát hành.
- So lần chạy chỉ có prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* với lần chạy dùng workbench cho một tác vụ repo nhỏ.
- Viết báo cáo gắn thành phần bị thiếu với triệu chứng.

## Vấn đề

Bạn giao cho một mô hình mạnh việc xác thực đầu vào trong repo thật. Nó mở bốn tệp, viết code có vẻ hợp lý, báo thành công và dừng. Hai test trượt. Một tệp thứ ba không liên quan cũng bị sửa. Không có ghi chép về giả định, thử nghiệm ban đầu hoặc việc còn lại.

Mô hình hiểu Python nhưng chưa hiểu điều kiện hoàn thành, khu vực được ghi, bộ test có thẩm quyền hay cách phiên sau tiếp tục. Đây là lỗi thiết kế môi trường làm việc. Các thành phần cần để chuyển một lần sinh thành quy trình đáng tin và có thể tiếp tục chưa được cung cấp.

## Khái niệm

Workbench là môi trường bọc quanh mô hình trong lúc làm tác vụ. Bảy thành phần:

| Thành phần | Nội dung | Hậu quả khi thiếu |
|---|---|---|
| Chỉ dẫn | Quy tắc khởi động, việc cấm, định nghĩa hoàn thành | Agent đoán tiêu chí phát hành |
| Trạng thái | Task hiện tại, tệp đã chạm, blocker, bước kế | Phiên nào cũng bắt đầu lại |
| Phạm vi | Tệp được phép/cấm và tiêu chí nghiệm thu | Sửa lan sang code không liên quan |
| Phản hồi | Kết quả lệnh thật trở lại vòng lặp | Agent báo thành công dù gặp 400 |
| Xác minh | Test, lint, smoke run và kiểm scope | Đổi code chỉ dựa “trông ổn” |
| Review | Lượt kiểm độc lập theo vai trò | Người xây tự chấm bài mình |
| Bàn giao | Đổi gì, vì sao, còn gì | Phiên sau phải khám phá lại |

Có thể đổi model và giữ workbench. Độ tin cậy phụ thuộc việc duy trì các thành phần này.

```mermaid
flowchart TD
    N0["Task"]
    N1["Hợp đồng phạm vi"]
    N2["Bộ nhớ repo"]
    N3["Vòng tác nhân"]
    N4["Phản hồi runtime"]
    N5["Cổng xác minh"]
    N6["Reviewer"]
    N7["Bàn giao"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N7 --> N2
```

[Hình PNG · Vòng workbench khép lại ở trạng thái của repo](/api/media/ai-engineering/sections/agent-engineering/assets/31-00.png)

Vòng lặp khép lại trên file state. Repo là nơi giữ hồ sơ có thẩm quyền qua các phiên.

### Workbench và kỹ thuật prompt

Prompt nói mục tiêu của lượt hiện tại. Workbench hướng dẫn cách làm qua nhiều lượt và nhiều phiên. Các lỗi thường gán cho prompt như làm quá phạm vi hay tuyên bố đã xong có thể bắt nguồn từ thiếu cấu trúc thực thi.

### Workbench và framework

Framework như LangGraph, AutoGen hay Agents SDK cung cấp runtime. Workbench cung cấp môi trường làm việc cụ thể của tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* bên trong runtime đó. Tuyến bài này dựng môi trường thứ hai.

### Suy ra từ các thành phần hệ thống cơ sở

Các tài liệu về harness của Addy Osmani, OpenAI, Anthropic, LangChain, Martin Fowler, MongoDB, HumanLayer, Augment Code, Thoughtworks và cộng đồng dùng các phạm vi khác nhau. Bảy thành phần là lớp giao diện dành cho tác nhân. Bên dưới là các cơ chế quen thuộc trong hệ phân tán. Một lần chạy tác nhân là tính toán trải qua thời gian, tiến trình và máy.

| Thành phần | Khái niệm | Biểu hiện với tác nhân |
|---|---|---|
| Function | Handler có kiểu, thuần khi phù hợp, sở hữu đầu vào/ra | Tool call, kiểm quy tắc, verifier, gọi model |
| Worker | Tiến trình có vòng đời giữ một hay nhiều hàm | Builder, reviewer, verifier, MCP server |
| Trigger | Sự kiện kích hoạt hàm | Agent tick, HTTP, queue, cron, thay file, hook |
| Runtime | Nơi thực thi và đặt timeout/tài nguyên | Tiến trình Claude Code, LangGraph, container |
| HTTP/RPC | Giao thức giữa caller và worker | Tool call, MCP, model API |
| Queue | Bộ đệm bền có retry, lũy đẳng và backpressure | Task board, feedback log, inbox review |
| Session persistence | State giữ qua crash, restart và đổi model | `agent_state.json`, checkpoint, KV, repo |
| Authorization policy | Ai được gọi hàm gì với phạm vi nào | Tệp cho phép/cấm, cổng duyệt, năng lực MCP |

Ánh xạ bảy thành phần:

- **Chỉ dẫn:** Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* và metadata của hàm. Checker là function, `AGENTS.md` gắn policy lúc khởi động.
- **Trạng thái:** Session persistence, được truy theo khóa ở mỗi bước. Có thể là tệp, KV hoặc DB.
- **Phạm vi:** Quyền theo task. Glob cho phép/cấm đóng vai ACL. Phê duyệt bổ sung quyền một cách có kiểm soát.
- **Phản hồi:** Ghi mọi lần gọi shell vào nhật ký bền vững để đọc lại.
- **Xác minh:** Function xác định chạy khi đóng task và giữ trạng thái chưa đạt nếu thiếu bằng chứng.
- **Review:** Worker riêng chỉ đọc artifact builder, có quyền ghi báo cáo review.
- **Bàn giao:** Trigger cuối phiên phát bản ghi bền. Trigger đầu phiên kế đọc nó.

Agent loop tiêu thụ sự kiện như tin người dùng, kết quả tool và timer, gọi model/tool, ghi state và feedback rồi kích hoạt verify, review, handoff. Hình dạng tương tự bộ xử lý job.

### Quy các mẫu đang dùng về các thành phần cơ sở

| Mẫu từ nhà cung cấp hoặc cộng đồng | Cơ chế bên dưới |
|---|---|
| Ralph Loop đưa ý định gốc vào ngữ cảnh mới nếu agent dừng sớm | Trigger đưa lại task vào queue, persistence giữ mục tiêu |
| Plan / Execute / Verify (PEV) | Ba worker nối bằng state và hàng đợi |
| Tách harness–compute trong Agents SDK, tháng 4/2026 | Tách control plane và data plane |
| Open Agent Passport, tháng 3/2026, ký và kiểm mỗi tool call | Worker kiểm authorization trước khi chạy, kèm nhật ký đã ký |
| Guides và Sensors của Birgitta Böckeler/Thoughtworks | Policy, verifier và trace |
| Nén dần năm giai đoạn theo phân tích Claude Code | Worker quản lý state chạy định kỳ để giữ ngân sách |
| Hooks/middleware của LangChain và Claude Code | Trigger và hàm bọc đường gọi runtime |
| Skill Markdown nạp dần của Anthropic và Flue | Registry nạp metadata đúng lúc |
| Tác nhân sandbox trong Codex, Sandcastle hay Vercel Sandbox | Runtime thực thi có tệp, mạng và vòng đời cách ly |
| MCP server | Worker cung cấp hàm qua RPC, có ranh giới năng lực |

Tên gọi giúp tìm tài liệu. Khi thiết kế hệ thống, vẫn cần quyết định rõ worker, hàng đợi, quyền, state và trigger tương ứng.

### Số liệu được bài gốc dẫn

- **Terminal Bench 2.0:** Theo bài LangChain, giữ model và thay harness đã đưa một coding agent từ ngoài top 30 lên hạng năm.
- **Vercel:** Theo MongoDB, loại 80% tool, tỷ lệ đạt tăng từ 80% lên 100%.
- **Harvey:** Theo MongoDB, độ chính xác agent pháp lý tăng hơn gấp đôi nhờ tối ưu harness.
- **Dự án doanh nghiệp:** Bản tiền ấn phẩm tháng 3/2026 bài dẫn ghi 88% dự án agent chưa vào production và lỗi thường tập trung ở runtime.
- **Benchmark năm 2025:** Một so sánh ba framework mở nêu khoảng 50% hoàn thành. WebAgent dài ngữ cảnh giảm từ 40–50% xuống dưới 10%, chủ yếu do lặp vô hạn và mất mục tiêu.

Đây là số đo trong từng thiết lập. Model có thể tích hợp dần năng lực từng do harness hỗ trợ. Vận hành hiện tại vẫn cần các cơ chế hệ thống bao quanh lời gọi mô hình.

### Phạm vi các bài viết của nhà cung cấp

- LangChain mô tả prompt, tool, hook, sandbox, điều phối, bộ nhớ, skill, subagent và một loop đơn giản. Bài phân tích ở đây bổ sung queue, đơn vị triển khai worker, ngữ nghĩa trigger, persistence riêng và quyền.
- Addy Osmani đưa khung `Agent = Model + Harness` và feedback ratchet. Để triển khai, cần cụ thể hóa thành các phần hệ thống.
- Anthropic và OpenAI mô tả sâu trong runtime của họ. Việc tách harness–compute ở tháng 4/2026 nêu ranh giới control plane/data plane.
- Sách Agentic Engineering của Jaymin West coi harness là cấu hình và nhấn biên bảo mật chính, tương ứng lớp chính sách cấp quyền.
- Thảo luận Hacker News tháng 4/2026 đề nghị harness đứng ngoài sandbox để xác thực quyền theo ngữ cảnh và người dùng. Đây là tách chính sách khỏi vùng thực thi.

Có thể quy prompt/rule về policy và function, scaffold về runtime, guardrail về quyền và xác minh, hook về trigger, memory về persistence, Ralph Loop về đưa lại hàng đợi, subagent về worker, sandbox về compute plane. Workbench là giao diện dùng với tác nhân. Harness thực thi được là các cơ chế đó nối đúng với nhau.

```mermaid
flowchart TD
    N0["Chỉ dẫn"]
    N1["Vòng tác nhân"]
    N2["Phạm vi"]
    N3["Bộ nhớ repo"]
    N4["Phản hồi runtime"]
    N5["Xác minh"]
    N6["Review"]
    N7["Bàn giao"]
    N0 --> N1
    N2 --> N1
    N3 --> N1
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N7 --> N3
```

[Hình PNG · Bảy thành phần nối tác vụ với bằng chứng](/api/media/ai-engineering/sections/agent-engineering/assets/31-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/agent-workbench-why-models-fail/code/main.py) chạy cùng tác vụ nhỏ hai lần, lần đầu chỉ prompt, lần sau có đủ bảy thành phần. Tác vụ thêm kiểm input cho handler kiểu FastAPI một tệp và viết test đạt. Script đếm các thành phần vắng ở lần lỗi rồi in báo cáo.

```
python3 code/main.py
```

Kết quả gồm log đối chiếu, `failure_modes.json` của lần chỉ prompt và phán quyết một dòng cho lần có workbench. Agent là stub theo quy tắc để cô lập tác động thiết kế. Các bài kế tiếp dựng từng phần có thể dùng lại.

## Sử dụng

- Claude Code, Codex, Cursor có chỉ dẫn trong `AGENTS.md` hoặc `CLAUDE.md`, slash command hỗ trợ phạm vi và hook có thể kiểm chứng.
- LangGraph hoặc OpenAI Agents SDK có checkpoint, session store và handoff.
- CI trong repo dùng test, lint, type-check để verify, PR template để bàn giao và CODEOWNERS cho review.

Mục tiêu của workbench là đưa các phần này thành cơ chế tường minh.

## Đóng gói để dùng lại

[`outputs/skill-workbench-audit.md`](/api/resources/ai-engineering/agent-engineering/agent-workbench-why-models-fail/outputs/skill-workbench-audit.md) chấm một repo theo bảy thành phần, báo thiếu, có một phần hoặc khỏe để xác định bước cần sửa.

## Bài tập

1. Chọn repo có tác nhân. Chấm mỗi phần 0 (thiếu) đến 2 (khỏe) và nêu phần yếu nhất.
2. Cho lần chỉ prompt của `main.py` báo “thành công” giả. Xác minh gate sẽ chặn.
3. Thêm một thành phần thứ tám cho sản phẩm. Giải thích vì sao không trùng bảy phần.
4. Chạy stub bịa thêm lượt ghi tệp. Phần nào bắt trước?
5. Ánh xạ năm lỗi bài 26 lên bảy thành phần. Mỗi phần hấp thụ lỗi nào?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Workbench | Thiết lập làm việc | Cơ chế bao quanh model để làm việc ổn định |
| Surface | Bề mặt | Đầu vào/ra có tên và máy đọc được |
| System of record | Hồ sơ chính | Tệp được dùng khi không còn lịch sử chat |
| Definition of done | Nghiệm thu | Checklist khách quan có bằng chứng |
| Workbench audit | Kiểm sẵn sàng | Chấm bảy thành phần trước khi bắt đầu |

## Đọc thêm

Đọc mỗi bài như một điểm tham chiếu. Quy khái niệm về function, worker, trigger, runtime, HTTP/RPC, queue, persistence hoặc policy trước khi lựa chọn.

**Cách mô tả của nhà cung cấp**

- Công thức `Agent = Model + Harness` và vòng cải tiến, phần hạ tầng được đề cập ngắn. [Addy Osmani, Agent Harness Engineering](https://addyosmani.com/blog/agent-harness-engineering/)
- Prompt, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, hook, điều phối, sandbox, bộ nhớ, skill, tác nhân con và runtime. Hàng đợi, triển khai và cấp quyền chưa được đề cập. [LangChain, The Anatomy of an Agent Harness](https://blog.langchain.com/the-anatomy-of-an-agent-harness/)
- Góc nhìn của nhóm Codex về các bề mặt quanh runtime. [OpenAI, Harness engineering: leveraging Codex in an agent-first world](https://openai.com/index/harness-engineering/)
- Rút vòng agent thành vòng `while` qua các lời gọi hàm. [OpenAI, Unrolling the Codex agent loop](https://openai.com/index/unrolling-the-codex-agent-loop/)
- Bề mặt tác vụ dài hạn trong một runtime cụ thể. [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Ghi chú thiết kế áp dụng. [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- Bề mặt cấu hình runtime. [LangChain Deep Agents harness capabilities](https://docs.langchain.com/oss/python/deepagents/harness)

**Góc nhìn từ người triển khai**

- Hướng dẫn feedforward và cảm biến feedback theo góc nhìn điều khiển. [Martin Fowler / Birgitta Böckeler, Harness engineering for coding agent users](https://martinfowler.com/articles/harness-engineering.html)
- Xem xét ảnh hưởng của cấu hình lên vấn đề thường quy cho mô hình. [HumanLayer, Skill Issue: Harness Engineering for Coding Agents](https://www.humanlayer.dev/blog/skill-issue-harness-engineering-for-coding-agents)
- Số liệu Vercel 80% lên 100%, Harvey gấp đôi độ chính xác, Terminal Bench từ ngoài top 30 vào top 5. [MongoDB, The Agent Harness: Why the LLM Is the Smallest Part of Your Agent System](https://www.mongodb.com/company/blog/technical/agent-harness-why-llm-is-smallest-part-of-your-agent-system)
- Trình bày từ ràng buộc. [Augment Code, Harness Engineering for AI Coding Agents](https://www.augmentcode.com/guides/harness-engineering-ai-coding-agents)
- Nhấn mạnh vấn đề ở runtime. [Sequoia podcast, Harrison Chase on Context Engineering Long-Horizon Agents](https://sequoiacap.com/podcast/context-engineering-our-way-to-long-horizon-agents-langchains-harrison-chase/)

**Sách, bài báo và triển khai tham chiếu**

- Phân tích chuyên sâu, xem harness là ranh giới bảo mật chính. [Jaymin West, Agentic Engineering — Chapter 6: Harnesses](https://www.jayminwest.com/agentic-engineering-book/6-harnesses)
- Cách nhìn theo điều khiển, thẩm quyền hành động và runtime. [preprints.org, Harness Engineering for Language Agents (March 2026)](https://www.preprints.org/manuscript/202603.1756)
- Danh mục ngữ cảnh, eval, quan sát và điều phối. [walkinglabs/awesome-harness-engineering](https://github.com/walkinglabs/awesome-harness-engineering)
- Danh mục công cụ, eval, bộ nhớ, MCP và quyền. [ai-boost/awesome-harness-engineering](https://github.com/ai-boost/awesome-harness-engineering)
- Harness mở tích hợp agent cá nhân. [HKUDS/OpenHarness](https://github.com/HKUDS/OpenHarness)

**Thảo luận Hacker News về các điểm bất đồng**

- [HN: Effective harnesses for long-running agents](https://news.ycombinator.com/item?id=46081704)
- [HN: Improving 15 LLMs at Coding in One Afternoon. Only the Harness Changed](https://news.ycombinator.com/item?id=46988596)
- Tách lớp cấp quyền khỏi sandbox. [HN: The agent harness belongs outside the sandbox](https://news.ycombinator.com/item?id=47990675)

**Bài liên quan trong giáo trình**

- Quy ước OpenTelemetry GenAI cho lớp quan sát dùng trong mô hình cảm biến. [bài 23](/topics/ai-engineering/sections/agent-engineering/lessons/otel-genai-conventions)
- Danh mục lỗi bảy bề mặt được thiết kế để xử lý. [bài 26](/topics/ai-engineering/sections/agent-engineering/lessons/failure-modes-agentic)
- Phòng vệ prompt injection thuộc lớp chính sách quyền. [bài 27](/topics/ai-engineering/sections/agent-engineering/lessons/prompt-injection-defense)
- Runtime production dựa trên hàng đợi, sự kiện và cron. [bài 29](/topics/ai-engineering/sections/agent-engineering/lessons/production-runtimes)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/eval-driven-agent-development) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/minimal-agent-workbench)
