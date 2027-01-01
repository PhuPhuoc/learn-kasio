---
schema: 1
id: the-tool-interface
legacyId: phase-13-tools-and-protocols/01-the-tool-interface
title: Giao diện công cụ — Vì sao tác nhân cần đầu vào/đầu ra có cấu trúc
order: 1
numLabel: "01"
durationMin: 45
type: Học
language: Python (thư viện chuẩn, không dùng LLM )
prereq: Phase 11 (các API sinh phản hồi của LLM)
summary: "Mô hình ngôn ngữ sinh token. Chương trình thực hiện hành động. Khoảng
  cách giữa hai điều đó chính là giao diện công cụ: một hợp đồng cho phép mô
  hình yêu cầu hành động và host thực thi hành động đó. Mọi chồng công nghệ năm
  2026 — function calling trên OpenAI, Anthropic và Gemini; `tools/call` của
  MCP; các phần tác vụ của A2A — đều là những cách mã hóa khác nhau của cùng một
  vòng lặp bốn bước. Bài này gọi tên vòng lặp đó và cho thấy cơ chế tối thiểu để
  chạy nó."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/01-the-tool-interface/docs/en.md
---

## Mục tiêu học tập

- Giải thích vì sao một LLM chỉ sinh được văn bản thì tự nó không thể thực hiện hành động trên thế giới thực.
- Vẽ vòng lặp gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* bốn bước (mô tả → quyết định → thực thi → quan sát) và chỉ ra bên nào chịu trách nhiệm cho từng bước.
- Viết định nghĩa công cụ thành bốn phần: tên, mô tả, đầu vào JSON Schema và hàm thực thi tất định.
- Phân biệt công cụ thuần và công cụ có tác dụng phụ, và giải thích vì sao ranh giới này quan trọng đối với an toàn.

## Bài toán

Một LLM phát ra phân phối xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* cho token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* tiếp theo. Đó là toàn bộ bề mặt đầu ra của nó. Nếu bạn hỏi một chat model "thời tiết ở Bengaluru lúc này thế nào", nó có thể viết một câu nghe hợp lý, nhưng nó không thể gọi vào một API thời tiết. Câu đó có thể đúng do tình cờ, hoặc đã cũ ba ngày.

Thu hẹp khoảng cách này là mục đích của giao diện công cụ. Chương trình host — runtime tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* của bạn, Claude Desktop, ChatGPT, Cursor hay một script tự viết — công bố danh sách các công cụ có thể gọi cho mô hình. Khi mô hình quyết định cần một hành động, nó phát ra một payload có cấu trúc gồm tên công cụ và đối số. Host phân tích payload đó, chạy công cụ thật sự, rồi đưa kết quả trở lại. Vòng lặp tiếp tục cho đến khi mô hình quyết định không cần gọi thêm.

Phiên bản đầu tiên của hợp đồng này ra mắt vào tháng 6 năm 2023 với tên tham số "functions" của OpenAI. Anthropic tiếp nối bằng các khối `tool_use` trong Claude 2.1. Gemini thêm `functionDeclarations` vào vài tháng sau. Mọi nhà cung cấp giờ đều có cùng một hình dạng: đầu vào là danh sách công cụ có kiểu JSON Schema, đầu ra là lời gọi công cụ dạng payload JSON. Model Context Protocol (tháng 11 năm 2024) khái quát hóa hợp đồng này để một kho công cụ phục vụ mọi mô hình. A2A (tháng 4 năm 2026, v1.0) xếp cùng nguyên thủy đó lên trên để ủy quyền giữa các tác nhân.

Vòng lặp bốn bước là bất biến nằm dưới tất cả những thứ trên. Mọi nội dung khác trong Phase 13 là sự mở rộng từ đó.

## Khái niệm

### Bước một: mô tả

Host khai báo từng công cụ cho mô hình bằng ba trường. Phần thứ tư — hàm thực thi — nằm phía host và không bao giờ đến tay mô hình.

- **Tên.** Một định danh ổn định, máy đọc được. `get_weather`, chứ không phải "thứ thời tiết".
- **Mô tả.** Một đoạn ngắn bằng ngôn ngữ tự nhiên. "Dùng khi người dùng hỏi về điều kiện thời tiết hiện tại ở một thành phố cụ thể. Không dùng cho dữ liệu lịch sử."
- **Lược đồ đầu vào.** Một đối tượng JSON Schema (bản nháp 2020-12) mô tả các đối số của công cụ.

Mô hình nhận danh sách này. Các nhà cung cấp hiện đại thường tuần tự hóa những khai báo này vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hệ thống bằng một mẫu riêng của nhà cung cấp, nên với tư cách người gọi, bạn chỉ cần làm việc với dạng có cấu trúc.

### Bước hai: quyết định

Dựa trên thông điệp của người dùng và các công cụ khả dụng, mô hình chọn một trong ba hành vi.

1. **Trả lời trực tiếp** bằng văn bản. Không gọi công cụ.
2. **Gọi một hoặc nhiều công cụ.** Phát ra các đối tượng lời gọi có cấu trúc. Với `parallel_tool_calls: true` (mặc định bật trên OpenAI và Gemini, tùy chọn bật trên Anthropic), mô hình có thể phát nhiều lời gọi trong một lượt.
3. **Từ chối.** Đầu ra có cấu trúc ở chế độ strict (strict-mode structured outputs) có thể tạo ra một khối `refusal` có kiểu thay vì một lời gọi.

Payload của lời gọi công cụ có ba trường ổn định: `id` của lời gọi, `name` của công cụ và đối tượng `arguments` dạng JSON. ID tồn tại để host khớp kết quả sau này với đúng lời gọi đó, điều này quan trọng khi các lời gọi song song trả về không theo thứ tự.

### Bước ba: thực thi

Host nhận lời gọi, kiểm tra đối số với schema đã khai báo, rồi chạy hàm thực thi. Đối số không hợp lệ nghĩa là mô hình đã bịa một trường hoặc dùng sai kiểu — một kiểu lỗi rất phổ biến ở các mô hình yếu. Các host production xử lý đối số không hợp lệ theo một trong ba cách: thất bại nhanh và đưa lỗi ra cho mô hình, sửa JSON bằng bộ phân tích ràng buộc, hoặc thử lại mô hình với lỗi kiểm tra được đưa vào prompt.

Bản thân hàm thực thi là code bình thường. Python, TypeScript, một lệnh shell, một truy vấn cơ sở dữ liệu. Nó tạo ra một kết quả, thường là chuỗi nhưng có thể là bất kỳ giá trị JSON nào hoặc một khối nội dung có cấu trúc (văn bản, ảnh hoặc tham chiếu tài nguyên trong MCP). Kết quả phải tuần tự hóa được.

### Bước bốn: quan sát

Host gắn kết quả công cụ vào cuộc hội thoại (dưới dạng thông điệp vai trò `tool` với `id` khớp) và gọi lại mô hình. Giờ mô hình đã có đầu ra của công cụ trong ngữ cảnh và có thể đưa ra câu trả lời cuối hoặc yêu cầu thêm lời gọi. Quá trình tiếp tục cho đến khi mô hình ngừng phát lời gọi hoặc host chạm giới hạn an toàn về số lần lặp.

### Ranh giới tin cậy

Công cụ có hai loại khác biệt về mặt an toàn.

- **Thuần.** Chỉ đọc, tất định, không có tác dụng phụ. `get_weather`, `search_docs`, `get_current_time`. An toàn để gọi phỏng đoán.
- **Có hệ quả.** Làm thay đổi trạng thái, tiêu tiền, đụng tới dữ liệu người dùng. `send_email`, `delete_file`, `execute_trade`. Phải được kiểm soát.

"Quy tắc hai yếu tố" (Rule of Two) của Meta năm 2026 về bảo mật tác nhân nói rằng một lượt chỉ có thể kết hợp tối đa hai trong ba thứ: đầu vào không đáng tin cậy, dữ liệu nhạy cảm, hành động có hệ quả. Giao diện công cụ là nơi bạn thực thi quy tắc đó — bằng cách từ chối lời gọi, yêu cầu người dùng xác nhận, hoặc nâng phạm vi quyền. Xem Phase 13 · 15 cho chương bảo mật đầy đủ và Phase 14 · 09 cho các chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* phân quyền ở cấp tác nhân.

### Vòng lặp nằm ở đâu

| Bối cảnh | Ai mô tả | Ai quyết định | Ai thực thi |
|---------|---------------|-------------|--------------|
| Function calling đơn lượt (OpenAI/Anthropic/Gemini) | Nhà phát triển ứng dụng | LLM | Nhà phát triển ứng dụng |
| MCP | Server MCP | LLM qua client MCP | Server MCP |
| A2A | Bên công bố Agent Card | Tác nhân gọi | Tác nhân được gọi |
| Trình duyệt web (tác nhân function-calling) | Tiện ích trình duyệt / WebMCP | LLM | Runtime trình duyệt |

Ở mọi nơi đều là cùng bốn bước. Tên các cột thay đổi; cấu trúc thì không.

### Vì sao không chỉ nhắc mô hình xuất JSON?

"Nhờ mô hình trả lời bằng JSON" là mẫu hình thời trước function calling. Nó thất bại khoảng 5 đến 15 phần trăm số lần trên các mô hình tiên tiến và nhiều hơn hẳn trên các mô hình nhỏ hơn. Các kiểu thất bại gồm thiếu dấu ngoặc nhọn, dấu phẩy thừa, trường bị bịa và sai kiểu. Khi đó bạn cần một lượt sửa JSON, một lần thử lại hoặc một bộ giải mã có ràng buộc.

Function calling gốc tốt hơn vì ba lý do. Thứ nhất, nhà cung cấp huấn luyện mô hình từ đầu đến cuối theo đúng hình dạng lời gọi, nên tỷ lệ JSON hợp lệ tăng lên 98 đến 99 phần trăm ở chế độ strict. Thứ hai, payload lời gọi nằm trong khe giao thức riêng, không nằm trong văn bản tự do — nên một lời gọi công cụ không bao giờ lọt vào câu trả lời người dùng nhìn thấy. Thứ ba, nhà cung cấp thực thi việc tuân thủ schema bằng giải mã có ràng buộc (chế độ strict của OpenAI, `tool_use` của Anthropic, `responseSchema` của Gemini). Đầu ra được đảm bảo hợp lệ.

Phase 13 · 02 đi qua ba API của ba nhà cung cấp song song. Phase 13 · 04 đi sâu vào đầu ra có cấu trúc.

### Cầu dao bảo vệ

Vòng lặp dừng khi mô hình ngừng phát lời gọi hoặc host chạm số lượt tối đa. Các host production đặt giới hạn này từ 5 đến 20 lượt. Vượt quá đó, gần như chắc chắn bạn đang ở trong một vòng lặp mà mô hình không thể tự thoát. Claude Code mặc định 20; OpenAI Assistants là 10; chế độ tác nhân của Cursor là 25.

Phương án thay thế — vòng lặp không giới hạn — cứ mỗi sáu tháng lại xuất hiện dưới dạng các bài phân tích sau sự cố kiểu "tác nhân tiêu 400 đô tiền gọi API chỉ trong một đêm". Đừng phát hành mà không có giới hạn.

Phase 14 · 12 đi sâu vào phục hồi lỗi và tự chữa lành; Phase 17 đề cập giới hạn tần suất trong production.

### Phase 13 tiếp tục như thế nào

- Bài 02 đến 05 mài giũa bề mặt gọi công cụ ở cấp nhà cung cấp.
- Bài 06 đến 14 khái quát hóa vòng lặp thành MCP.
- Bài 15 đến 18 phòng thủ vòng lặp trước server độc hại, người dùng đối kháng và các bề mặt xác thực từ xa không được xác thực.
- Bài 19 đến 22 mở rộng mẫu hình này sang phối hợp giữa các tác nhân, quan sát, định tuyến và đóng gói.
- Bài 23 phát hành một hệ sinh thái hoàn chỉnh dùng mọi nguyên thủy.

Mọi bài còn lại đều là sự mở rộng của vòng lặp bốn bước này. Hãy giữ nó trong tâm trí như một bất biến.

![Sơ đồ minh họa](assets/tp-tool-loop.png)

## Áp dụng thử

`code/main.py` chạy vòng lặp bốn bước mà không cần LLM. Một hàm "bộ quyết định" giả lập mô hình bằng cách so khớp mẫu trên thông điệp người dùng; còn hàm thực thi, bộ kiểm tra schema và khung bước quan sát là thật. Chạy nó để thấy toàn bộ vũ đạo yêu cầu/phản hồi với trạng thái trung gian in ra được, rồi thay bộ quyết định giả bằng bất kỳ nhà cung cấp thật nào ở bài sau.

Những điểm cần xem:

- Kho đăng ký công cụ giữ bốn trường cho mỗi công cụ: tên, mô tả, schema và tham chiếu tới hàm thực thi. Chỉ ba trường đầu được gửi cho mô hình.
- Bộ kiểm tra là một tập con tối thiểu của JSON Schema (kiểu, required, enum, min/max), viết chỉ bằng thư viện chuẩn. Phase 13 · 04 cung cấp bản đầy đủ hơn.
- Vòng lặp giới hạn số lần lặp ở năm. Các tác nhân production cần đúng loại cầu dao này.

## Đóng gói thành quả

Bài này tạo ra `outputs/skill-tool-interface-reviewer.md`. Khi đưa một bản nháp định nghĩa công cụ (tên + mô tả + schema + khung hàm thực thi), skill này kiểm tra nó về độ phù hợp với vòng lặp: tên có ổn định cho máy không, mô tả có đủ thành một bản hướng dẫn sử dụng không, schema có dùng JSON Schema 2020-12 đúng không, và phân loại thuần so với có hệ quả có được nêu rõ không.

## Bài tập

1. Thêm công cụ thứ tư vào `code/main.py` có tên `get_stock_price(ticker)`. Viết mô tả của nó là "Dùng khi người dùng hỏi giá cổ phiếu hiện tại theo mã. Không dùng cho giá lịch sử hoặc tóm tắt thị trường." Chạy khung thử nghiệm và xác nhận bộ quyết định giả định tuyến các truy vấn có nhắc đến mã cổ phiếu tới công cụ mới.

2. Phá bộ kiểm tra schema. Truyền một lời gọi mà đối tượng `arguments` thiếu một trường bắt buộc, và xác nhận host từ chối nó trước khi thực thi. Sau đó truyền một lời gọi có thêm trường lạ. Quyết định: host nên từ chối hay bỏ qua? Biện luận lựa chọn của bạn bằng một lập luận an toàn.

3. Phân loại từng công cụ trong khung thử nghiệm là thuần hay có hệ quả. Thêm cờ `consequential: true` vào các mục trong kho đăng ký cần cờ đó, và sửa vòng lặp để in một dòng "sẽ xác nhận với người dùng" mỗi khi chọn công cụ có hệ quả. Đây chính là hình dạng của cổng xác nhận mà mọi host production cần có.

4. Vẽ vòng lặp bốn bước ra giấy với bảng cột theo nhà cung cấp ở trên được điền cho client ưa thích của bạn (Claude Desktop, Cursor, ChatGPT hoặc một chồng công nghệ tự viết). Đối chiếu với biến thể dành riêng cho MCP ở Phase 13 · 06.

5. Đọc hướng dẫn function calling của OpenAI từ đầu đến cuối. Tìm trường duy nhất nằm trong yêu cầu nhưng không có trong vòng lặp bốn bước như trình bày ở đây. Giải thích nó thêm gì và vì sao nó chỉ tiện lợi chứ không thiết yếu.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Nó thực sự nghĩa là gì |
|------|----------------|------------------------|
| Tool | "Thứ mô hình có thể gọi" | Bộ ba tên + đầu vào có kiểu JSON Schema + hàm thực thi |
| Function calling | "Dùng công cụ kiểu gốc" | Hỗ trợ API ở cấp nhà cung cấp để phát lời gọi công cụ có cấu trúc thay vì văn xuôi |
| Tool call | "Yêu cầu hành động của mô hình" | Payload JSON gồm `id`, `name`, `arguments` do mô hình phát ra |
| Tool result | "Thứ công cụ trả về" | Đầu ra của hàm thực thi, được bọc trong thông điệp vai trò `tool` với id khớp |
| Parallel tool calls | "Nhiều lời gọi cùng lúc" | Nhiều đối tượng lời gọi trong một lượt của mô hình, độc lập và sắp xếp được theo id |
| Strict mode | "JSON được đảm bảo" | Giải mã có ràng buộc buộc đầu ra của mô hình phải hợp lệ với schema đã khai báo |
| Pure tool | "Công cụ chỉ đọc" | Không có tác dụng phụ; an toàn để chạy lại |
| Consequential tool | "Công cụ hành động" | Làm thay đổi trạng thái bên ngoài; cần cổng kiểm soát, kiểm toán hoặc người dùng xác nhận |
| Four-step loop | "Chu trình gọi công cụ" | mô tả → quyết định → thực thi → quan sát |
| Host | "Runtime tác nhân" | Chương trình giữ kho đăng ký công cụ, gọi mô hình và chạy hàm thực thi |

## Đọc thêm

- [OpenAI — Function calling guide](https://platform.openai.com/docs/guides/function-calling) — tài liệu tham chiếu chuẩn cho khai báo công cụ và hình dạng lời gọi kiểu OpenAI
- [Anthropic — Tool use overview](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview) — định dạng khối `tool_use` / `tool_result` của Claude
- [Google — Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling) — `functionDeclarations` và ngữ nghĩa gọi song song trong Gemini
- [Model Context Protocol — Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) — bản khái quát hóa phi trạng thái, không phụ thuộc nhà cung cấp hiện tại của giao diện công cụ
- [JSON Schema — 2020-12 release notes](https://json-schema.org/draft/2020-12/release-notes) — bản biến thể schema mà mọi API công cụ hiện đại đều nói

---

[Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/function-calling-deep-dive)
