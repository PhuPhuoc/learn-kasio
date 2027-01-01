---
schema: 1
id: capstone-tool-ecosystem
legacyId: phase-13-tools-and-protocols/23-capstone-tool-ecosystem
title: "Capstone: Hệ sinh thái công cụ phi trạng thái"
order: 23
numLabel: "23"
durationMin: 120
type: Build
language: Python (stdlib, mô phỏng trong tiến trình)
prereq: Phase 13 · 01 đến 22, sử dụng phiên bản MCP `2026-07-28`
summary: "Một hệ thống tác nhân trong môi trường sản xuất là tập hợp các ranh
  giới, chứ không phải một đống tính năng. Bài capstone này tách một bản mô
  phỏng trong tiến trình, dễ đọc, ra khỏi những thứ mà một triển khai thực tế
  vẫn cần: các client giao thức, máy chủ ủy quyền, hộp cát và bộ xuất
  telemetry."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/23-capstone-tool-ecosystem/docs/en.md
---

## Mục tiêu học tập

- Ghép lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, kết quả có dạng tác vụ, công việc được ủy thác, tài nguyên UI, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ủy quyền và bản ghi trace thành một luồng duy nhất.
- Mang theo phiên bản giao thức, danh tính client và các năng lực trên mọi yêu cầu MCP thay vì dựa vào phiên kết nối.
- Khám phá máy chủ trước khi dùng và điều khiển các công việc dài thông qua phần mở rộng Tasks chính thức.
- Phân biệt một bản mô phỏng có hình dạng giao thức với một triển khai MCP, A2A, OAuth hay OpenTelemetry.
- Ánh xạ từng ranh giới được mô phỏng tới thành phần sản xuất phải thay thế nó.
- Giữ `AGENTS.md`, một Agent Skill, các runtime adapter, công cụ và chính sách bảo mật đúng vai trò của chúng.
- Giải thích được những khẳng định nào có thể kiểm chứng từ đầu ra cục bộ và những khẳng định nào cần kiểm thử tích hợp trực tiếp.

## Vấn đề

Hãy thiết kế một hệ thống nghiên cứu và báo cáo. Một người dùng yêu cầu các bài báo về giao thức tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*. Hệ thống tìm kiếm trong danh mục bài báo, ủy thác việc tóm tắt, tạo ra một báo cáo, trả về một tài nguyên UI và ghi lại hành trình đi qua hệ thống.

Câu đó che đi nhiều hợp đồng độc lập:

- một schema công cụ hướng tới mô hình;
- một phong bì yêu cầu phi trạng thái và hợp đồng khám phá máy chủ;
- một quyết định của cổng về actor, scope và danh tính công cụ;
- một hợp đồng cho thao tác chạy dài;
- một giao thức ủy thác;
- một cầu nối từ host sang app;
- việc lan truyền và xuất trace;
- một quy trình vận hành có thể tái sử dụng.

`code/main.py` giữ cho các ranh giới đó hiện rõ bằng các hàm và dictionary Python thông thường. Nó không mở transport, không liên hệ arXiv, không thực hiện OAuth, không gọi máy chủ A2A, không render MCP App và không xuất telemetry. Điều này giúp luồng điều khiển dễ quan sát mà không trình bày một bản mô phỏng như một dịch vụ tuân thủ chuẩn.

## Khái niệm

### Kiến trúc đích

```mermaid
flowchart LR
  U[User] --> C[Agent client]
  C --> G[Authorization gateway]
  G --> M[Research MCP server]
  M --> T[Search and report tools]
  M --> R[Resources and prompts]
  M --> Q[Task store]
  M --> A[A2A client]
  A --> W[Writer agent]
  M --> UI[MCP App resource]
  C --> O[Telemetry exporter]
  G --> O
  M --> O
  A --> O
```

Kiến trúc này là một tổ hợp khái niệm của các mẫu giao thức công khai. Nó không phải là một khẳng định về cấu trúc nội bộ riêng tư của bất kỳ sản phẩm nào.

### Trace đích

```mermaid
flowchart TD
  I[agent.invoke_agent] --> SD[server/discover]
  I --> L1[llm.chat]
  I --> S[tools/call: arxiv_search]
  I --> D[A2A SendMessage]
  D --> X[Opaque writer-agent execution]
  I --> G[tools/call: generate_report]
  G --> K[tasks/get polling]
  K --> V[completed Task with final result]
  V --> UI[ui:// report resource]
  I --> L2[llm.chat final synthesis]
```

Trong một triển khai thực tế, mỗi chặng đều lan truyền ngữ cảnh trace. Tên span và các thuộc tính phải tuân theo quy ước ngữ nghĩa OpenTelemetry mà phiên bản instrumentation được chọn hỗ trợ. Chỉ có một định danh trace dùng chung thì không đủ để chứng minh quan hệ cha-con đúng, việc xuất đúng hay việc backend đã nhận được dữ liệu.

### Các bề mặt giao thức hiện tại

Hãy dùng tên phương thức được định nghĩa bởi giao thức hiện tại, không dùng những tên còn nhớ từ một bản nháp cũ:

| Ranh giới | Bề mặt hiện tại | Capstone mô phỏng điều gì |
|---|---|---|
| Khám phá MCP | `server/discover` bắt buộc | Một hàm trực tiếp trả về các phiên bản, năng lực và danh tính máy chủ |
| Ngữ cảnh yêu cầu MCP | Phiên bản, năng lực và danh tính client trong mọi `params._meta` | Metadata yêu cầu mới được truyền vào mọi lời gọi mô phỏng |
| Gọi công cụ MCP | `tools/call` | Điều phối hàm Python trực tiếp |
| Thăm dò tác vụ MCP | `io.modelcontextprotocol/tasks` với `tasks/get` | Một handle đang chạy, sau đó là tác vụ đã hoàn thành mang kết quả cuối cùng |
| Ủy thác A2A | `SendMessage` trong gRPC và JSON-RPC; `POST /message:send` trong HTTP+JSON | Một span lồng nhau duy nhất, không có lời gọi từ xa hay độ trễ nhân tạo |
| MCP App gọi công cụ máy chủ | `app.callServerTool({ name, arguments })` | Một chuỗi HTML không có cầu nối trực tiếp |
| Ủy quyền OAuth | Máy chủ ủy quyền, metadata tài nguyên được bảo vệ, kiểm tra audience và scope | Tra cứu token tĩnh và kiểm tra tư cách thành viên scope |
| OpenTelemetry | SDK, propagator, exporter và collector hoặc backend | Các dictionary span trong bộ nhớ |

Tên giao thức chỉ là lớp đầu tiên. Kiểm thử sản xuất phải thực hiện việc tuần tự hóa, các lỗi xác thực, hủy bỏ, timeout, thử lại và tương thích phiên bản trên đường truyền thật.

### MCP phi trạng thái thay đổi ranh giới tích hợp

Bản sửa đổi `2026-07-28` loại bỏ các phiên giao thức và bắt tay `initialize` / `notifications/initialized`. Nó cũng loại bỏ `Mcp-Session-Id`. Mọi yêu cầu đều mang các trường `_meta` có không gian tên sau:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {
    "extensions": {
      "io.modelcontextprotocol/tasks": {}
    }
  },
  "io.modelcontextprotocol/clientInfo": {
    "name": "capstone-client",
    "version": "1.0.0"
  }
}
```

Máy chủ phải triển khai `server/discover`. Kết quả thông thường dùng `resultType: "complete"`; một handle tác vụ dùng `resultType: "task"`. Mỗi kết quả nên định danh máy chủ trong `_meta.io.modelcontextprotocol/serverInfo`.

Phần mở rộng tác vụ có `tasks/get`, `tasks/update` và `tasks/cancel`. Một công cụ có thể trả về `resultType: "task"` trước; bản thân `tasks/get` trả về `resultType: "complete"`, và `Task` đã hoàn thành chứa kết quả cuối cùng. Các phương thức cũ `tasks/result` và `tasks/list` không còn thuộc phần mở rộng hiện tại. Client phải khai báo `io.modelcontextprotocol/tasks` trong chính yêu cầu có thể nhận được handle tác vụ. Nếu không, máy chủ trả về `-32021` với `requiredCapabilities` có hình dạng của đối tượng năng lực client còn thiếu, bao gồm `extensions.io.modelcontextprotocol/tasks`.

### Lập trường bảo mật

Triển khai dự kiến sử dụng phòng thủ theo chiều sâu:

- ủy quyền OAuth với PKCE khi loại client yêu cầu;
- ràng buộc tài nguyên và audience cho các access token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* được cấp;
- RBAC tại cổng kiểm tra công cụ và scope được yêu cầu;
- thông tin xác thực thượng nguồn được giữ ngoài ngữ cảnh mà mô hình nhìn thấy;
- một manifest mô tả công cụ được ghim hoặc được rà soát;
- một đánh giá Rule of Two cho đầu vào không đáng tin, dữ liệu nhạy cảm và hành động có hậu quả nghiêm trọng;
- một hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* thực thi với các giới hạn filesystem, tiến trình, mạng, thông tin xác thực và tài nguyên được thực thi bên ngoài skill.

Bản demo chỉ triển khai token tĩnh, kiểm tra scope và hash mô tả. Nó hữu ích cho luồng chính sách, không dùng để kiểm chứng bảo mật.

### Skill là quy trình, không phải transport

Một Agent Skill có thể nói cho runtime biết cách thực hiện quy trình nghiên cứu, nên kỳ vọng những hợp đồng công cụ nào, cần lưu bằng chứng gì và khi nào nên dừng. Nó không thể làm cho một máy chủ MCP tồn tại, thiết lập tương thích A2A, cấp scope hay tạo ra một hộp cát.

```mermaid
flowchart TD
  RI[Repository instructions] --> H[Host runtime]
  SK[Agent Skill procedure] --> H
  H --> P[Invocation and permission policy]
  P --> MCP[MCP client adapter]
  P --> A2A[A2A client adapter]
  P --> EX[Sandboxed executor]
```

Hãy phát hành toàn bộ thư mục skill khi quy trình tham chiếu tới các tệp đi kèm. Tạo tác phẳng trong capstone cũ này chỉ là một bản thiết kế khóa học, không phải bằng chứng rằng một host giữ nguyên được một gói di động. Các bài 24 đến 27 xây dựng và kiểm thử vòng đời đầy đủ của gói.

### Metadata tạo tác khóa học là một adapter cục bộ

Danh mục khóa học và trình cài đặt nhận ra các tệp phẳng tên `skill-*.md`, nhưng đó là một quy ước của kho chứ không phải hợp đồng gói Agent Skills di động. Bộ phân tích frontmatter tối giản của chúng chỉ đọc các khóa cấp cao nhất. Vì vậy bài này giữ các trường danh tính di động và các trường danh mục khóa học ở cùng một cấp:

```yaml
---
name: ecosystem-blueprint
description: Produce a full Phase 13 ecosystem architecture for a product need.
version: "1.0.0"
phase: "13"
lesson: "23"
tags: [mcp, capstone, ecosystem, architecture, a2a, otel]
---
```

`name` và `description` là các trường danh tính di động. `version`, `phase`, `lesson` và `tags` là các phần mở rộng danh mục riêng cho khóa học. Bộ phân tích của khóa học yêu cầu `tags` ở dạng danh sách nội tuyến để `--tag capstone` có thể khớp với nó.

Một skill dạng thư mục di động có thể dùng map `metadata` tùy chọn cho dữ liệu mở rộng có giá trị chuỗi. Điều đó không làm cho `metadata` có thể hoán đổi với schema danh mục của kho này. Nếu tệp phẳng này lồng `version` hoặc `tags` dưới `metadata`, bộ phân tích tối giản sẽ bỏ qua những khóa thụt lề đó, danh mục ghi phiên bản rỗng và việc lọc theo tag không tìm thấy tạo tác. Các host trong môi trường sản xuất nên dùng bộ phân tích YAML an toàn và xác thực schema được tài liệu hóa của chính chúng.

### Mô phỏng so với sản xuất

| Lớp | `code/main.py` | Thành phần thay thế trong sản xuất | Bằng chứng cần có |
|---|---|---|---|
| Khám phá | `server_discover()` cùng `TOOLS` tĩnh | `server/discover` rồi tới `tools/list` có nhận biết cache | Bản ghi đường truyền, thứ tự xác định và kiểm tra schema |
| Xác thực | Dictionary khóa theo token | Ủy quyền OAuth và xác thực máy chủ tài nguyên | Kiểm thử issuer, audience, scope, thời hạn và trường hợp thất bại |
| Ủy quyền | Tư cách thành viên scope | Chính sách cổng gắn với actor, công cụ, mục tiêu và tenant | Các ca kiểm thử audit cho phép và từ chối |
| Tìm kiếm | Fixture bài báo tĩnh | API tìm kiếm hoặc máy chủ MCP | Nguồn gốc dữ liệu, xếp hạng và kiểm thử lỗi |
| Tác vụ | Handle cục bộ cộng `tasks/get` ngay lập tức | Kho `io.modelcontextprotocol/tasks` bền vững với `tasks/get`, `tasks/update`, `tasks/cancel` và TTL | Kiểm thử chuyển trạng thái, đầu vào, hủy và khôi phục |
| Ủy thác | Sleep cộng span lồng nhau | Client A2A và Agent Card từ xa | Kiểm thử hợp đồng, timeout, thử lại và tính mờ đục |
| App | Chuỗi HTML và URI | Tài nguyên MCP Apps và cầu nối `App` | Kiểm thử CSP, quyền, lời gọi công cụ và trình duyệt |
| Telemetry | Danh sách trong bộ nhớ | SDK OTel và exporter | Xác nhận collector đã nhận và kiểm tra trace-parent |
| Hộp cát | Không có | Bộ thực thi cô lập do host thực thi | Kiểm thử thoát khỏi hộp cát, egress, bí mật và giới hạn tài nguyên |

Bảng này là ranh giới bàn giao. Một lần chạy cục bộ thành công chỉ xác thực bản mô phỏng.

### Bản đồ Phase 13

| Các bài | Đóng góp |
|---|---|
| 01-05 | Giao diện công cụ, lời gọi, schema, kết quả có cấu trúc và kiểm tra xác định |
| 06-14 | Phong bì yêu cầu MCP phi trạng thái, khám phá, transport, tài nguyên, prompt, phần mở rộng và Apps |
| 15-18 | Phòng thủ chống đầu độc, OAuth, cổng, registry và xác thực sản xuất |
| 19 | Ủy thác thông điệp và tác vụ A2A |
| 20 | Thiết kế trace OpenTelemetry GenAI |
| 21 | Định tuyến nhà cung cấp mô hình |
| 22 | Hợp đồng skill di động và ranh giới runtime |

![Sơ đồ minh họa](assets/t3-capstone-chain.png)

## Xây dựng nó

Chạy harness trong tiến trình:

```bash
cd phases/13-tools-and-protocols/23-capstone-tool-ecosystem
python3 code/main.py
```

Hãy quan sát sáu điều:

1. `server/discover` quảng bá bản sửa đổi `2026-07-28` và phần mở rộng Tasks.
2. Alice có thể đọc và tạo báo cáo, trong khi lời gọi có scope ghi của Bob bị từ chối.
3. Mọi span cục bộ trong một lần chạy orchestrator chia sẻ một định danh trace và ghi lại các định danh span cha.
4. Báo cáo bắt đầu dưới dạng một handle tác vụ. `tasks/get` trả về một tác vụ đã hoàn thành mà kết quả cuối cùng chứa văn bản và một tham chiếu `ui://`.
5. Tác nhân ghi được ủy thác vẫn mờ đục vì orchestrator chỉ ghi lại span ở ranh giới.
6. Không đầu ra nào tuyên bố rằng đã xảy ra kết nối mạng, trao đổi OAuth, xuất collector, render trong trình duyệt hay thực thi trong hộp cát.

Script chạy hai lần, nên nó tạo ra hai trace gốc. Các mục audit chỉ tồn tại trong tiến trình và được đặt lại ở lần chạy tiếp theo.

## Sử dụng nó

Thăng cấp từng lớp một:

1. Thay `server_discover()` và danh sách công cụ tĩnh bằng các lời gọi `server/discover` và `tools/list` thật. Gửi phiên bản, danh tính và năng lực trong mọi yêu cầu.
2. Thay token tĩnh bằng máy chủ ủy quyền và xác thực tài nguyên được bảo vệ.
3. Triển khai phần mở rộng `io.modelcontextprotocol/tasks` và kiểm thử `tasks/get`, `tasks/update`, `tasks/cancel`, timeout, TTL và khôi phục sau khởi động lại. Không thêm `tasks/result` hay `tasks/list`.
4. Thay stub ủy thác bằng một client A2A phân giải Agent Card và gửi thông điệp.
5. Xây App bằng SDK chính thức và gọi công cụ máy chủ qua `app.callServerTool`.
6. Xuất span tới một collector thử nghiệm và khẳng định quan hệ cha-con tại nơi nhận.
7. Chạy việc thực thi công cụ và script bên trong hợp đồng hộp cát của bài 26.
8. Đóng gói quy trình thành một gói thư mục hoàn chỉnh và vượt qua cổng phát hành của bài 27.

Mỗi lần thăng cấp cần một kiểm thử tích hợp đi qua ranh giới mới. Đừng xóa các kiểm thử chính sách cấp thấp hơn khi đường truyền đã trở thành thật.

## Phát hành nó

Bài này tạo ra `outputs/skill-ecosystem-blueprint.md`, một tạo tác khóa học một tệp kiểu cũ. Nó yêu cầu một kiến trúc dài một trang bao quát các nguyên thủy, bảo mật, ủy thác, telemetry, đóng gói và rủi ro vận hành khó nhất. Các trường danh mục cấp cao nhất của nó được các bộ phân tích danh mục và trình cài đặt thật của kho kiểm tra.

Vì nó không phải một gói thư mục, nó không thể mang theo tham chiếu, script, tài nguyên hay fixture eval. Hãy dùng định dạng gói của các bài 22 và 24 đến 27 khi xuất bản một skill tái sử dụng bên ngoài khóa học này.

## Bài tập

1. Chạy `code/main.py`. Tách các sự kiện được đầu ra chứng minh khỏi những khẳng định sản xuất vẫn cần bằng chứng tích hợp.
2. Thêm một backend tĩnh thứ hai và định nghĩa quy tắc xung đột cho hai công cụ cùng tên. Sau đó thay cả hai danh sách bằng các lời gọi `tools/list` thật.
3. Thay stub writer bằng một máy chủ thử nghiệm A2A. Ghi lại Agent Card, yêu cầu thông điệp, đường timeout và tạo tác được trả về.
4. Thêm một kho tác vụ tồn tại qua việc khởi động lại tiến trình. Chứng minh client có thể tiếp tục bằng `tasks/get`, tôn trọng `pollIntervalMs` và đọc kết quả cuối cùng của tác vụ đã hoàn thành mà không cần `tasks/result`.
5. Xây một MCP App tối giản và xác minh `app.callServerTool` trong trình duyệt với CSP hạn chế và quyền tường minh.
6. Xuất các span mô phỏng qua SDK OTel tới một collector cục bộ. Khẳng định việc nhận, định danh trace, quan hệ cha-con và trạng thái lỗi.
7. Viết `AGENTS.md` cho các quy tắc bảo trì toàn kho và một gói skill riêng cho quy trình nghiên cứu tái sử dụng. Giải thích tại sao không tệp nào trong hai tệp cấp quyền công cụ.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Thực ra nó nghĩa là |
|---|---|---|
| Capstone | "Mọi thứ được nối với nhau" | Một tích hợp theo từng giai đoạn, trong đó ranh giới mô phỏng và ranh giới trực tiếp luôn được nêu rõ |
| Mô phỏng có hình dạng giao thức | "Về cơ bản là MCP" | Dữ liệu và lời gọi cục bộ giống một giao thức mà không triển khai hợp đồng đường truyền của nó |
| Phần mở rộng Tasks | "Lời gọi công cụ dài" | Vòng đời `io.modelcontextprotocol/tasks` tùy chọn với danh tính bền vững, thăm dò, đầu vào từ client, kết quả cuối cùng và ngữ nghĩa hủy bỏ |
| Ranh giới mờ đục | "Tác nhân kia xử lý nó" | Bên gọi chỉ thấy giao diện và tạo tác đã khai báo, không thấy suy luận riêng tư hay trạng thái nội bộ |
| Runtime adapter | "Tích hợp skill" | Code của host ánh xạ quy trình di động tới khám phá, gọi, công cụ, chính sách và ngữ cảnh |
| Bằng chứng tích hợp | "Nó đã chạy qua" | Một bản ghi, tạo tác hoặc quan sát phía nơi nhận chứng minh ranh giới thật đã được đi qua |

## Đọc thêm

- [Đặc tả MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) về yêu cầu phi trạng thái, khám phá, công cụ, ủy quyền và hành vi transport.
- [Các thay đổi chính của MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog) về việc loại bỏ phiên, metadata theo từng yêu cầu, MRTR, phần mở rộng và các mục bị loại bỏ.
- [Phần mở rộng MCP Tasks](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks) về `tasks/get`, `tasks/update`, `tasks/cancel` và kết quả cuối cùng mang bởi các tác vụ kết thúc.
- [SDK MCP Apps](https://github.com/modelcontextprotocol/ext-apps/blob/main/docs/overview.md) về `App` và `app.callServerTool`.
- [Giao thức A2A](https://a2a-protocol.org/latest/) về Agent Card, gửi thông điệp, tác vụ, tạo tác và ràng buộc transport.
- [Quy ước ngữ nghĩa OpenTelemetry GenAI](https://opentelemetry.io/docs/specs/semconv/gen-ai/) về quy ước trace và thuộc tính.
- [Đặc tả Agent Skills](https://agentskills.io/specification) về hợp đồng gói di động được lớp quy trình sử dụng.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/skills-and-agent-sdks) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/skill-discovery-and-progressive-disclosure)
