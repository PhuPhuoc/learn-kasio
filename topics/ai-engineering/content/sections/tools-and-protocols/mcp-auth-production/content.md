---
schema: 1
id: mcp-auth-production
legacyId: phase-13-tools-and-protocols/18-mcp-auth-production
title: "Phân quyền MCP trong production: đăng ký và token ràng buộc issuer"
order: 18
numLabel: "18"
durationMin: 90
type: Thực hành xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 13 · 16 (máy trạng thái OAuth 2.1), Phase 13 · 17 (gateway)
summary: "Bài 16 đã xây dựng máy trạng thái OAuth 2.1. Bài này gia cố các ranh
  giới production của nó cho MCP 2026-07-28: ưu tiên Client ID Metadata
  Documents, Dynamic Client Registration (DCR) đã lỗi thời chỉ dùng để tương
  thích, xác thực issuer trong phản hồi authorization, credential client khóa
  theo issuer, làm mới JWKS, và token ghim audience trên mọi yêu cầu phi trạng
  thái. **Ghi chú đặc tả (2026-07-28):** Dynamic Client Registration đã bị lỗi
  thời, thay bằng Client ID Metadata Documents. DCR vẫn là cơ chế tương thích.
  Khi dùng nó, client khai báo đúng `application_type`. Client xác thực giá trị
  RFC 9207 `iss` nếu có và không bao giờ tái sử dụng credential giữa các issuer
  của máy chủ cấp quyền."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/18-mcp-auth-production/docs/en.md
---

## Mục tiêu học tập

- Khám phá máy chủ cấp quyền qua metadata RFC 8414 và xác minh hợp đồng.
- Đăng ký qua Client ID Metadata Document và cô lập DCR đã lỗi thời thành đường dự phòng.
- Xác thực RFC 9207 `iss`, khóa đăng ký theo issuer của máy chủ cấp quyền, và khóa token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* gắn tài nguyên theo cặp issuer + tài nguyên.
- Cache và làm mới khóa JWKS theo lịch để xác minh chữ ký sống sót qua việc luân chuyển khóa.
- Ghim token vào một tài nguyên MCP duy nhất bằng resource indicator RFC 8707 và từ chối việc tái sử dụng kiểu confused deputy.
- Chọn xác thực JWT hay introspection token, định nghĩa độ mới của thu hồi, và thất bại an toàn khi các phụ thuộc danh tính không sẵn có.
- Tách biệt máy chủ cấp quyền, máy chủ tài nguyên và client để mỗi bên chỉ thực thi các kiểm tra của mình.
- Kiểm toán một máy chủ cấp quyền theo danh sách kiểm triển khai và từ chối đăng ký hoặc tái sử dụng token không an toàn.

## Vấn đề

Trình mô phỏng của Bài 16 chạy OAuth 2.1 trong bộ nhớ. Production có ba khoảng hở vận hành mà trình mô phỏng chỉ dùng bộ nhớ không nhìn thấy.

Khoảng hở đầu tiên là đăng ký và cô lập credential. Một tổ chức thực có thể chạy hàng trăm máy chủ MCP và hàng nghìn client MCP. Bản rà soát 2026-07-28 ưu tiên **Client ID Metadata Document**: client dùng một URL HTTPS có đường dẫn mà nó kiểm soát làm định danh, và máy chủ cấp quyền tự kéo metadata về. RFC 7591 dynamic registration chỉ còn là đường tương thích đã lỗi thời. Khi buộc phải dùng DCR, yêu cầu khai báo đúng `application_type`. Client lưu đăng ký theo issuer của máy chủ cấp quyền và lưu access token theo cặp `(issuer, resource)`. Issuer thay đổi nghĩa là phải đăng ký mới, và tài nguyên khác nghĩa là cần một token ghim audience riêng.

Khoảng hở thứ hai là luân chuyển khóa. Xác thực JWT phụ thuộc vào khóa ký của máy chủ cấp quyền, công bố dưới dạng JSON Web Key Set (JWKS). Máy chủ cấp quyền xoay các khóa này theo lịch (thường mỗi giờ, đôi khi nhanh hơn khi xử lý sự cố). Một máy chủ MCP chỉ tải JWKS một lần lúc khởi động sẽ xác thực tốt cho tới cửa sổ luân chuyển — rồi mọi yêu cầu thất bại cho tới khi khởi động lại. Production gắn JWKS như một giá trị được cache với một job làm mới ghi đè cache trước khi khóa cũ hết hạn, kèm một lần tải lại khi cache miss cho trường hợp token ký bằng khóa mới hơn cache đến.

Khoảng hở thứ ba là ràng buộc audience. Bài 16 đã giới thiệu resource indicator RFC 8707. Trong production, indicator đó trở thành một kiểm tra claim cứng trên mọi yêu cầu. Máy chủ MCP so `token.aud` với URL tài nguyên chuẩn của chính nó và từ chối sai lệch bằng HTTP 401. Đây là biện pháp duy nhất chống việc một máy chủ MCP thượng nguồn (hoặc một client độc hại giữ token dành cho một máy chủ) phát lại token đó với máy chủ khác trong cùng mạng tin cậy.

Bài này ánh xạ từng khoảng hở vào một phần cụ thể của bề mặt. Tài liệu metadata là một endpoint HTTP. Làm mới cache JWKS là một job theo lịch cộng một cache khóa-giá trị. Xác thực JWT là một routine mà máy chủ tài nguyên chạy trước khi điều phối bất kỳ công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* nào. Hãy giữ ba vai trò tách biệt và mỗi bên chỉ thực thi các kiểm tra mình sở hữu: máy chủ cấp quyền phát và xoay khóa, máy chủ tài nguyên cache và xác thực, client khám phá và đăng ký.

## Phạm vi: Thực thi production sau Bài 16

[Lesson 16: MCP Security with OAuth 2.1](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-security-oauth-2-1) sở hữu máy trạng thái authorization-code, PKCE, khám phá tài nguyên bảo vệ, resource indicator và quyết định scope. Bài này không định nghĩa một luồng OAuth thứ hai. Nó bắt đầu sau khi các hợp đồng đó đã tồn tại và đặt câu hỏi làm sao một máy chủ tài nguyên đã triển khai tiếp tục thực thi chúng trong lúc xoay khóa, xác thực token mờ (opaque), thu hồi, phụ thuộc lỗi, triển khai và ứng phó sự cố.

Ranh giới production hẹp hơn và mang tính vận hành hơn:

- Đường JWT xác minh issuer được ghim, thuật toán, khóa chữ ký, audience, claim thời gian và scope trên mọi yêu cầu trong khi làm mới JWKS an toàn.
- Đường token mờ gọi endpoint introspection có xác thực của issuer và kiểm trạng thái hoạt động trả về, audience hoặc tài nguyên, thời hạn, subject và scope.
- Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* thu hồi định nghĩa credential phải ngừng hoạt động nhanh đến mức nào và cache nào có thể làm trễ thông tin đó.
- Chính sách lỗi quyết định điều gì xảy ra khi hạ tầng khám phá, JWKS, introspection hoặc thu hồi không sẵn có.
- Bằng chứng ghi lại metadata issuer, bộ khóa hoặc phản hồi introspection, claim token, phiên bản chính sách và lý do từ chối nào đã dẫn tới kết quả mà không lưu token.

Sự phân biệt này giữ các bài học có thể ghép nối. Bài 16 chứng minh luồng. Bài 18 chứng minh rằng một token vẫn đáng tin cậy, hoặc bị từ chối, sau khi tới một đường xử lý yêu cầu MCP thực tế.

## Khái niệm

### RFC 8414 — Metadata máy chủ cấp quyền OAuth

Một tài liệu tại `/.well-known/oauth-authorization-server` mô tả mọi thứ client cần:

```json
{
  "issuer": "https://auth.example.com",
  "authorization_endpoint": "https://auth.example.com/authorize",
  "token_endpoint": "https://auth.example.com/token",
  "jwks_uri": "https://auth.example.com/.well-known/jwks.json",
  "client_id_metadata_document_supported": true,
  "registration_endpoint": "https://auth.example.com/register",
  "authorization_response_iss_parameter_supported": true,
  "response_types_supported": ["code"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "code_challenge_methods_supported": ["S256"],
  "scopes_supported": ["mcp:tools.read", "mcp:tools.invoke"],
  "token_endpoint_auth_methods_supported": ["none", "private_key_jwt"]
}
```

Client được cho một URL tài nguyên MCP sẽ nối chuỗi khám phá: `oauth-protected-resource` theo RFC 9728 (tài liệu của máy chủ tài nguyên) nêu tên issuer, rồi `oauth-authorization-server` (RFC này) nêu mọi endpoint. Client không bao giờ hard-code URL authorization.

Với một định danh tài nguyên có đường dẫn, chèn đoạn well-known trước đường dẫn đó. Ví dụ, `https://mcp.example.com/team/server` phân giải metadata tài nguyên bảo vệ tại `https://mcp.example.com/.well-known/oauth-protected-resource/team/server`. Nối `/.well-known/...` sau đường dẫn tài nguyên là sai.

Hợp đồng bạn xác minh trước khi tin một IdP cho MCP:

- `code_challenge_methods_supported` bao gồm `S256` (PKCE theo RFC 7636). Đặc tả nói rõ: nếu trường này **vắng mặt**, máy chủ cấp quyền không hỗ trợ PKCE và client **PHẢI** từ chối tiếp tục.
- `grant_types_supported` bao gồm `authorization_code` và từ chối `password` và `implicit`.
- Có ít nhất một đường đăng ký: `client_id_metadata_document_supported: true` (CIMD, được ưu tiên), một client đăng ký sẵn, hoặc `registration_endpoint` (tương thích RFC 7591 đã lỗi thời).
- Nếu `authorization_response_iss_parameter_supported` là true, client yêu cầu `iss` RFC 9207 trả về và so nó chính xác với issuer đã ghi lại trước khi chuyển hướng.
- `response_types_supported` đúng bằng `["code"]` cho OAuth 2.1.

Nếu thiếu `S256`, máy chủ MCP từ chối triển khai với IdP này — không có chế độ suy giảm cho PKCE. Nếu *không* có đường đăng ký nào được công bố và bạn không có `client_id` đăng ký sẵn, bạn cũng không thể đăng ký; manifest triển khai sai, không phải code.

### RFC 9728 (nhắc lại) — Metadata tài nguyên bảo vệ

Bài 16 đã nói về RFC 9728. Điểm khác trong production: tài liệu này là nơi duy nhất client nhìn vào để tìm các máy chủ cấp quyền mà *máy chủ MCP này* tin cậy. Một máy chủ MCP có thể chấp nhận token từ nhiều IdP (một cho nhân viên, một cho đối tác). RFC 9728 khai báo tập đó; RFC 8414 mô tả mỗi IdP hỗ trợ gì.

```json
{
  "resource": "https://notes.example.com",
  "authorization_servers": ["https://auth.example.com", "https://partners.example.com"],
  "scopes_supported": ["mcp:tools.invoke"],
  "bearer_methods_supported": ["header"],
  "resource_documentation": "https://notes.example.com/docs"
}
```

### Client ID Metadata Documents (mặc định được khuyến nghị)

CIMD đảo ngược việc đăng ký từ *push* sang *pull*. Thay vì yêu cầu máy chủ cấp quyền cấp một `client_id`, client dùng một URL HTTPS do nó kiểm soát **làm** `client_id`. URL đó phân giải tới một tài liệu metadata JSON; máy chủ cấp quyền kéo nó khi cần trong luồng OAuth. Tin cậy bắt nguồn từ DNS: nếu người vận hành máy chủ tin `app.example.com`, họ tin client được phục vụ từ `https://app.example.com/client.json`. Không có vòng đăng ký, không có không gian tên `client_id` để cạn kiệt, không có trạng thái theo từng máy chủ phải đồng bộ.

Tài liệu metadata client lưu trữ:

```json
{
  "client_id": "https://app.example.com/oauth/client.json",
  "client_name": "Example MCP Client",
  "client_uri": "https://app.example.com",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:7333/callback", "http://localhost:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

Giá trị `client_id` trong tài liệu **PHẢI** bằng URL nơi nó được phục vụ (máy chủ cấp quyền kiểm tra điều này; sai lệch bị từ chối). Máy chủ cấp quyền công bố hỗ trợ bằng `client_id_metadata_document_supported: true` trong metadata RFC 8414 của nó.

Theo hợp đồng CIMD hiện tại, `client_id`, `client_name` và một mảng `redirect_uris` không rỗng là bắt buộc. Định danh client là một URL HTTPS tuyệt đối có đường dẫn. `application_type` có thể được đưa vào, nhưng không phải trường bắt buộc của CIMD. Đừng chép yêu cầu `application_type` của DCR vào đường CIMD được ưu tiên.

Hai sự thật bảo mật mà đặc tả nói thẳng:

- **SSRF.** Máy chủ cấp quyền kéo một URL do kẻ tấn công cung cấp. Nó phải phòng chống server-side request forgery (không kéo tới các endpoint nội bộ/quản trị).
- **Giả mạo localhost.** CIMD một mình không thể ngăn kẻ tấn công cục bộ chiếm URL metadata của một client hợp lệ và gắn bất kỳ redirect `localhost` nào. Máy chủ cấp quyền **PHẢI** hiển thị rõ hostname của redirect URI trong lúc đồng ý và **NÊN** cảnh báo về redirect chỉ dùng `localhost`.

Vì CIMD không cần trạng thái phía máy chủ, không có registrar nào phải dựng lên như DCR đòi hỏi. Phía client chỉ đọc: phục vụ tài liệu metadata của bạn từ một endpoint HTTPS tĩnh và để máy chủ cấp quyền kéo về.

Nếu người vận hành máy chủ cấp quyền đã cấp sẵn một định danh client, hãy dùng đăng ký gắn issuer đó trước khi thử tự động đăng ký. Nếu không, ưu tiên CIMD. Chỉ dùng DCR đã lỗi thời khi issuer không thể dùng đăng ký sẵn lẫn CIMD.

### RFC 7591: đăng ký tương thích đã lỗi thời

DCR đã lỗi thời trong bản rà soát 2026-07-28. Chỉ giữ nó cho các máy chủ cấp quyền không thể dùng CIMD và khi đăng ký sẵn không thực tế. Một client tương thích gửi:

```json
POST /register
Content-Type: application/json

{
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none",
  "scope": "mcp:tools.invoke",
  "client_name": "Cursor",
  "software_id": "com.cursor.cursor",
  "software_version": "0.42.0"
}
```

Máy chủ trả về `client_id` và một `registration_access_token` để cập nhật sau này:

```json
{
  "client_id": "c_3e7f1a",
  "client_id_issued_at": 1769472000,
  "redirect_uris": ["http://127.0.0.1:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "registration_access_token": "regt_b2...",
  "registration_client_uri": "https://auth.example.com/register/c_3e7f1a"
}
```

`application_type` không phải để trang trí. Một desktop client loopback khai `native`; một client do máy chủ lưu trữ khai `web` và dùng redirect URI HTTPS. `token_endpoint_auth_method: none` là mặc định đúng cho một client native công khai. Nó chỉ nhận một `client_id`, còn PKCE cung cấp bằng chứng sở hữu.

Ba cạm bẫy production:

- Endpoint đăng ký phải giới hạn tốc độ theo IP nguồn. Thiếu điều đó, một kẻ tấn công có thể viết script tạo hàng triệu đăng ký giả và làm cạn không gian tên `client_id`. Chạy kiểm tra giới hạn trước khi registrar xử lý yêu cầu.
- `software_statement` (một JWT đã ký bảo chứng cho client) được một số IdP doanh nghiệp yêu cầu. Bản mô phỏng của bài bỏ qua nó; production nối một bước xác minh từ chối đăng ký không ký từ mọi thứ trừ redirect URI localhost.
- `registration_access_token` phải được lưu dưới dạng hash, không lưu dạng rõ. Đánh cắp token này nghĩa là kẻ tấn công có thể viết lại redirect URI của client.

### RFC 8707 (nhắc lại) — Resource Indicator

Bài 16 đã thiết lập hình thức. Quy tắc production: mọi yêu cầu token bao gồm `resource=<canonical-mcp-url>`, và máy chủ MCP xác minh `token.aud` khớp với URL tài nguyên của chính nó trên mọi lời gọi. URI chuẩn là định danh *cụ thể nhất* cho máy chủ: nó dùng scheme và host chữ thường, không fragment, và theo quy ước không có dấu gạch chéo cuối. Thành phần đường dẫn **không** bị loại bỏ theo quy tắc — đặc tả giữ nó khi cần để xác định một máy chủ MCP riêng lẻ. `https://mcp.example.com`, `https://mcp.example.com/mcp`, `https://mcp.example.com:8443`, và `https://mcp.example.com/server/mcp` đều là URI chuẩn hợp lệ. Chọn một URI cho mỗi máy chủ và ghim `aud` đúng vào đó. (Bản mô phỏng của bài này dùng audience dạng host trần như `https://notes.example.com` cho gọn; một triển khai đồng lưu trữ nhiều máy chủ MCP dưới một origin phân biệt chúng bằng đường dẫn.)

### RFC 7636 (nhắc lại) — PKCE

PKCE là bắt buộc trong OAuth 2.1. Luồng authorization-code của bài luôn mang `code_challenge` và `code_verifier`. Máy chủ từ chối mọi yêu cầu token không có verifier hoặc có verifier không băm ra challenge đã lưu.

### Profile phân quyền MCP 2026-07-28

Bản rà soát MCP hiện tại giữ ranh giới máy chủ tài nguyên OAuth trong khi làm cho transport MCP trở nên phi trạng thái. Không có phiên giao thức nào để cache quyết định danh tính. Vì vậy lớp phân quyền xác thực từng yêu cầu một cách độc lập:

- Cài đặt metadata tài nguyên bảo vệ RFC 9728, và cung cấp vị trí của nó hoặc qua header `WWW-Authenticate: Bearer resource_metadata="..."` trên phản hồi 401 **hoặc** qua URI well-known `/.well-known/oauth-protected-resource` (SEP-985 làm header thành tùy chọn với dự phòng well-known). Trường `authorization_servers` của metadata **PHẢI** nêu ít nhất một máy chủ.
- Chỉ chấp nhận token qua `Authorization: Bearer ...` trên **mọi** yêu cầu — không bao giờ trong query string, không bao giờ chỉ xác thực lúc bắt đầu phiên.
- Xác thực `aud`, `iss`, `exp` và các scope cần thiết theo từng yêu cầu. Máy chủ **PHẢI** xác thực rằng token được cấp riêng cho nó (audience); `aud` thiếu hoặc sai lệch bị từ chối, không bao giờ được coi là wildcard.
- Khi 401/403, trả `WWW-Authenticate: Bearer` mang `error=...`, tham số `resource_metadata="<PRM-URL>"` (URL của tài liệu metadata, *không phải* tài nguyên trần), và `scope="..."` khi `insufficient_scope` (403). Lưu ý: tham số là `resource_metadata`, một con trỏ khám phá — không có tham số `resource` trong challenge.
- Khám phá máy chủ cấp quyền chấp nhận **hoặc** metadata OAuth RFC 8414 **hoặc** OpenID Connect Discovery 1.0; client phải thử cả hai hậu tố well-known theo thứ tự ưu tiên.
- Client (không phải máy chủ) phòng chống **mix-up attack**: nó ghi lại `issuer` mong đợi trước khi chuyển hướng và xác thực giá trị `iss` trả về trong phản hồi authorization thực tế (RFC 9207) trước khi đổi code. PKCE một mình không chặn mix-up, vì client đưa `code_verifier` của mình cho bất kỳ token endpoint nào nó bị dẫn tới.
- Một credential client thuộc về một issuer của máy chủ cấp quyền. Nếu khám phá phân giải tới issuer khác, client đăng ký lại thay vì trình `client_id`, registration token hoặc access token cũ.
- CIMD là cơ chế đăng ký được ưu tiên. DCR đã lỗi thời; một yêu cầu DCR tương thích vẫn khai báo đúng `application_type`.

Bản nháp OAuth 2.1 là nền tảng; RFC 8414/7591/8707/9728/9207 + RFC 7636 + CIMD là bề mặt; đặc tả MCP là profile.

### Danh sách kiểm khả năng triển khai

Bảng tính năng của nhà cung cấp nhanh chóng trở nên lỗi thời. Hãy kiểm tra metadata do máy chủ cấp quyền mà bạn sẽ thực sự triển khai trả về. Cổng kiểm là máy móc:

| Kiểm tra | Quyết định bắt buộc |
|---|---|
| Issuer khám phá được | Đúng issuer HTTPS mà chính sách mong đợi |
| PKCE | `S256` được công bố; nếu không thì dừng |
| Đăng ký | Ưu tiên CIMD, chấp nhận đăng ký sẵn, DCR chỉ là tương thích đã lỗi thời |
| Phản hồi authorization | Xác thực RFC 9207 `iss` khi có hoặc khi được công bố |
| Ràng buộc tài nguyên | Yêu cầu token mang `resource`; máy chủ tài nguyên đòi `aud` khớp |
| Lưu trữ credential | Khóa client ID và credential đăng ký theo issuer; khóa access token theo issuer cộng tài nguyên |
| Tương thích DCR | Khai báo `native` hoặc `web`; từ chối redirect URI không khớp kiểu ứng dụng đã khai |

Đừng suy ra hỗ trợ từ tên sản phẩm hay gói giá. Ghi lại tài liệu đã khám phá vào bằng chứng triển khai và thất bại an toàn (fail closed) khi một trường bắt buộc vắng mặt.

### Mẫu làm mới JWKS (xoay ở AS, làm mới ở máy chủ tài nguyên)

Hãy tách hai động từ, vì nhập chúng làm một là một lỗi production thực sự:

- **Xoay (rotate)** là việc *máy chủ cấp quyền* làm: tạo khóa ký mới, công bố nó trong JWKS, nghỉ hưu khóa cũ sau đó. Máy chủ tài nguyên không tham gia và không thể làm việc này — nó không giữ khóa riêng của IdP.
- **Làm mới (refresh)** là việc *máy chủ tài nguyên* làm: `GET` lại JWKS đã công bố vào cache của nó. Đó là hành động JWKS duy nhất mà máy chủ tài nguyên từng thực hiện.

Chế độ hỏng production là cache cũ. Hãy giải quyết bằng một job làm mới theo lịch cộng một cache khóa-giá trị. Máy chủ tài nguyên chạy một job (cron, timer, bất cứ thứ gì runtime bạn có) mà theo khoảng cố định sẽ tải `<issuer>/.well-known/jwks.json` và ghi đè `cache[issuer] = {keys, fetched_at}`. Trình xác thực đọc từ cache đó. Một token có `kid` thiếu trong cache kích hoạt **một** lần làm mới đồng bộ như đường dự phòng, rồi kiểm tra lại. Cách này xử lý hai trường hợp cùng lúc: làm mới theo lịch, và các cửa sổ chồng lấn khóa khi token ký bằng khóa mới toanh đến trước lần làm mới theo lịch kế tiếp.

Đường dự phòng **phải là tải lại, không bao giờ là xoay**. Nếu bạn nối đường cache-miss vào rotate-and-mint, hai thứ hỏng: (1) tạo khóa mới cho ra một `kid` *vẫn* không khớp token, nên tra cứu vẫn thất bại; và (2) kẻ tấn công phun token với giá trị `kid` ngẫu nhiên buộc một chuỗi vô hạn việc tạo khóa — một DoS tự gây. Tải lại là idempotent, nên một `kid` giả tốn nhiều nhất một lần tải thừa.

Dạng cache:

```json
{
  "https://auth.example.com": {
    "keys": [
      {"kid": "k_2026_03", "kty": "RSA", "n": "...", "e": "AQAB", "alg": "RS256", "use": "sig"},
      {"kid": "k_2026_04", "kty": "RSA", "n": "...", "e": "AQAB", "alg": "RS256", "use": "sig"}
    ],
    "fetched_at": 1772668800
  }
}
```

Hai khóa cùng lúc là trạng thái ổn định. Máy chủ cấp quyền xoay bằng cách giới thiệu khóa kế tiếp (`k_2026_04`) trước khi nghỉ hưu khóa trước (`k_2026_03`), nên token phát dưới khóa cũ vẫn hợp lệ cho tới khi hết hạn. Cache giữ hợp của cả hai; trình xác thực chọn theo `kid`.

### Routine xác thực

Máy chủ MCP chạy xác thực trước khi điều phối bất kỳ công cụ nào. Hình dạng `code/main.py` dùng:

```python
result = server.validate(bearer_token, required_scope="mcp:tools.invoke")
if not result["valid"]:
    return {"status": result["status"], "WWW-Authenticate": result["www_authenticate"]}
```

`validate` giải mã JWT, phân giải khóa ký từ cache JWKS (làm mới một lần khi miss), xác minh chữ ký, rồi kiểm `iss` với danh sách cho phép, `aud` với tài nguyên chuẩn của máy chủ này, `exp`, và scope cần thiết — trả một challenge `WWW-Authenticate` tại lỗi đầu tiên. Giữ nó thành một routine duy nhất trên máy chủ tài nguyên nghĩa là mọi điểm vào (mọi lời gọi công cụ, mọi transport) đi qua cùng các kiểm tra; không có đường nào tới được công cụ mà chưa xác thực trước.

### Token mờ dùng introspection, không đoán mò

Không phải mọi access token đều là JWT. Nếu issuer ghi tài liệu về token mờ, máy chủ tài nguyên không thể giải mã nó thành các claim đáng tin cậy. Nó gửi token tới endpoint introspection RFC 7662 của issuer qua một kênh nền có xác thực và yêu cầu `active: true`, bối cảnh issuer mong đợi, đúng audience hoặc tài nguyên MCP, các claim thời gian chưa hết hạn, và các scope mà công cụ cụ thể cần.

Cache introspection theo issuer, một digest token một chiều, và tài nguyên MCP. Không bao giờ dùng token rõ làm nhãn log hoặc cache. Giới hạn một entry cache dương tính bởi giá trị sớm nhất trong: thời hạn token, hướng dẫn cache của issuer, và mục tiêu độ mới thu hồi của triển khai. Giữ cache âm tính đủ ngắn để một token mới phát không bị giữ sai là inactive. Kết quả cho một tài nguyên không thể cấp quyền cho tài nguyên khác ngay cả khi chuỗi token mờ giống hệt nhau.

Đừng chọn chế độ xác thực từ nội dung token do kẻ tấn công kiểm soát. Ghim hành vi JWT hay introspection vào metadata issuer đã xác thực và cấu hình triển khai. Trên đường JWT, ghim các thuật toán được chấp nhận và `jwks_uri` tin cậy; không bao giờ theo một URL khóa hoặc thuật toán được chọn chỉ bởi header token.

### Thu hồi là một hợp đồng độ mới

RFC 7009 cho phép client yêu cầu máy chủ cấp quyền thu hồi một token. Yêu cầu đó không xóa các bản sao đã được mọi máy chủ tài nguyên cache. Hãy định nghĩa độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* thu hồi tối đa chấp nhận được và buộc mọi cache tôn trọng nó.

Triển khai token mờ có thể đạt thu hồi chặt hơn bằng cách introspection mỗi lời gọi rủi ro cao hoặc dùng cache dương tính ngắn. Triển khai JWT tự chứa thường kết hợp vòng đời access token ngắn với thu hồi refresh token, nghỉ hưu khóa cho sự cố toàn issuer, và tùy chọn danh sách từ chối subject, phiên hoặc token-id cho việc từ chối cục bộ khẩn cấp. Một JWT đã ký vẫn hợp lệ về mật mã cho tới hết hạn trừ khi máy chủ tài nguyên có bằng chứng thu hồi bên ngoài hiện thời.

Đăng xuất, vô hiệu hóa tài khoản, rút lại đồng ý và ứng phó sự cố là các trình kích hoạt khác nhau nhưng phải hội tụ về một phát biểu đo được: sau tối đa cửa sổ thu hồi đã khai, mọi bản sao từ chối credential. Hãy kiểm phát biểu đó qua bộ cân bằng tải, không chỉ với một tiến trình đã nóng.

### Lỗi phụ thuộc cần một quyết định đã khai

Không bao giờ tùy biến chính sách sẵn sàng bên trong một trình xử lý ngoại lệ.

| Lỗi | Hành vi production an toàn |
|---|---|
| Làm mới JWKS theo lịch thất bại, `kid` đã biết vẫn còn trong cache có giới hạn còn hợp lệ | Tiếp tục chỉ trong cửa sổ stale-on-error đã khai và phát bằng chứng sức khỏe suy giảm |
| Token có `kid` lạ và lần làm mới được phép duy nhất thất bại | Từ chối; không bao giờ chấp nhận chữ ký không xác minh được |
| Introspection không sẵn có | Thất bại an toàn cho các lời gọi được bảo vệ; không biến lỗi mạng thành `active: true` |
| Metadata tài nguyên bảo vệ hoặc issuer thay đổi bất ngờ | Dừng đăng ký mới và lấy token; chỉ giữ cấu hình đã ghim rõ ràng, chưa hết hạn theo chính sách sự cố có giới hạn |
| Endpoint thu hồi không sẵn có | Báo cáo đăng xuất hoặc thu hồi là chưa hoàn tất, giữ credential cục bộ như không dùng được khi có thể, và không tuyên bố thu hồi toàn cầu đã thành công |
| Nguồn đồng hồ hoặc kiểu claim không hợp lệ | Từ chối thay vì nới skew cho tới khi token lọt qua |

Phân loại lỗi tách biệt với credential không hợp lệ. Sự cố phụ thuộc là lỗi vận hành với chính sách sức khỏe và thử lại. Chữ ký, issuer, audience, thời hạn hoặc scope sai là từ chối phân quyền. Cả hai đều không tới trình xử lý công cụ, và cả hai đều không nên làm rò nội dung token vào bằng chứng kiểm toán.

### Hướng dẫn phát lại audience (giới hạn đặc quyền access token)

Máy chủ A (`notes.example.com`) và Máy chủ B (`tasks.example.com`) cùng đăng ký với một máy chủ cấp quyền. Máy chủ A bị xâm phạm. Kẻ tấn công lấy token notes của người dùng và phát lại với Máy chủ B.

Trình xác thực của Máy chủ B:

1. Giải mã JWT, tải JWKS theo `kid`, xác minh chữ ký.
2. Kiểm `iss` với `authorization_servers` trong metadata tài nguyên bảo vệ của nó. (Đạt — cùng IdP.)
3. Kiểm `aud == "https://tasks.example.com"`. (Thất bại — `aud` của token là `https://notes.example.com`.)
4. Trả 401 với `WWW-Authenticate: Bearer error="invalid_token", error_description="audience mismatch", resource_metadata="https://tasks.example.com/.well-known/oauth-protected-resource"`.

Claim audience là biện pháp duy nhất chống cuộc tấn công này ở lớp giao thức. Bỏ qua nó vì lý do hiệu năng là lỗi production phổ biến nhất; trình xác thực phải chạy trên mọi yêu cầu, không chỉ lúc bắt đầu phiên. Đặc tả gọi đây là **giới hạn đặc quyền access token (access-token privilege restriction)**: một máy chủ MCP `PHẢI` từ chối bất kỳ token nào không nêu tên nó trong audience.

> **Ghi chú đặt tên.** Đặc tả dành thuật ngữ *confused deputy* cho một vấn đề liên quan nhưng khác biệt: một máy chủ MCP hành động như **proxy** OAuth tới một API bên thứ ba, dùng client ID tĩnh, chuyển tiếp một token mà không có đồng ý của người dùng cho từng client. Ràng buộc audience sửa lỗi phát lại ở trên; cách sửa confused deputy là đồng ý theo từng client **cộng với** không bao giờ chuyển token đến qua cho các API thượng nguồn (máy chủ MCP `PHẢI` lấy token thượng nguồn riêng của chính nó).

### Tấn công mix-up (phòng thủ phía client mà máy chủ không thể cung cấp)

Một client nói chuyện với nhiều máy chủ cấp quyền trong vòng đời của nó. Một AS độc hại có thể cố khiến client đổi authorization code của một AS trung thực tại token endpoint của kẻ tấn công. Ràng buộc audience không giúp gì ở đây — cuộc tấn công xảy ra trước khi token nào tồn tại. Phòng thủ nằm ở client (RFC 9207):

1. Trước khi chuyển hướng, client ghi lại `issuer` mong đợi từ metadata AS đã xác thực.
2. Khi nhận phản hồi authorization, client so tham số `iss` trả về với issuer đã ghi đó (so chuỗi đơn giản, không chuẩn hóa) trước khi gửi code đi bất cứ đâu.
3. Sai lệch (hoặc `iss` vắng mặt khi AS đã công bố `authorization_response_iss_parameter_supported`) → từ chối, và thậm chí không hiển thị các trường `error`.

PKCE một mình không chặn mix-up, vì client đưa `code_verifier` của mình cho bất kỳ token endpoint nào nó bị dẫn tới. Đó là lý do đặc tả ghi issuer theo từng yêu cầu bên cạnh PKCE verifier và `state`.

### Các chế độ hỏng

- **JWKS cũ.** Trình xác thực từ chối token hợp lệ sau khi AS xoay khóa. Cách sửa là mẫu cron-refresh + cache-miss-refetch ở trên. Không bao giờ cache JWKS mà không có job làm mới.
- **Xoay làm đường dự phòng.** Nối đường cache-miss vào rotate-and-mint thay vì tải lại là một lỗi thực sự: nó không bao giờ tạo ra `kid` thiếu, và biến các giá trị `kid` do kẻ tấn công kiểm soát thành DoS tạo khóa. Đường dự phòng phải là `refresh-jwks` idempotent.
- **Thiếu claim `aud`.** Một số IdP mặc định bỏ `aud` trừ khi có `resource` trong yêu cầu token. Trình xác thực phải từ chối token thiếu `aud`, không coi việc vắng mặt là wildcard.
- **Mix-up do thiếu kiểm `iss`.** Một client không xác thực tham số `iss` RFC 9207 trong phản hồi authorization với issuer đã ghi trước khi chuyển hướng có thể bị dẫn tới đổi code của một AS trung thực tại token endpoint của kẻ tấn công. Đây là lỗi phía client; máy chủ tài nguyên không thể bù đắp.
- **Cuộc đua nâng scope.** Hai luồng step-up đồng thời cho cùng một người dùng có thể đều thành công và tạo hai access token với scope khác nhau. Trình xác thực phải dùng token được trình trên yêu cầu, không tra cứu "scope hiện tại của người dùng" — điều đó tạo cửa sổ TOCTOU.
- **Đánh cắp registration token.** Một `registration_access_token` bị lộ cho phép kẻ tấn công viết lại redirect URI. Hãy băm chúng khi lưu trữ; yêu cầu client trình bản rõ trong mỗi lần cập nhật; xoay khi nghi ngờ.
- **Không ghim `iss`.** Một trình xác thực chấp nhận mọi `iss` cho phép kẻ tấn công dựng máy chủ cấp quyền riêng, đăng ký một client cho audience mục tiêu, và phát token. Danh sách `authorization_servers` trong metadata tài nguyên bảo vệ là danh sách cho phép; hãy thực thi nó.
- **Va chạm cache credential hoặc token.** Một client chỉ khóa đăng ký theo tài nguyên có thể trình danh tính của máy chủ cấp quyền này cho máy chủ khác. Một client chỉ khóa access token theo issuer có thể phát lại token ở audience sai. Khóa đăng ký theo issuer đã xác thực, khóa access token theo `(issuer, resource)`, và đăng ký lại mỗi khi issuer thay đổi.

![Sơ đồ minh họa](assets/t3-jwks-rotate.png)

## Sử dụng

`code/main.py` dẫn qua toàn bộ luồng production bằng Python thư viện chuẩn với ba vai trò: `AuthorizationServer`, `ResourceServer`, và `Client`. Luồng:

Từ gốc kho lưu trữ, chạy:

```bash
cd phases/13-tools-and-protocols/18-mcp-auth-production
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Lệnh đầu tiên in bản ghi đăng ký ràng buộc issuer và xác thực token. Lệnh thứ hai báo cáo mười tám kiểm tra đạt. Không lệnh nào mở trình lắng nghe mạng hay ghi credential.

1. Máy chủ cấp quyền công bố metadata RFC 8414 tại `/.well-known/oauth-authorization-server`.
2. Client MCP gọi endpoint metadata và kiểm các tùy chọn đăng ký của nó (`client_id_metadata_document_supported` cho CIMD, `registration_endpoint` cho DCR) và hỗ trợ PKCE `S256`.
3. Client kiểm tra đăng ký sẵn gắn issuer, nếu không thì đăng ký bằng Client ID Metadata Document HTTPS của nó. DCR đã lỗi thời vẫn là một phương thức tương thích có thể kiểm thử riêng.
4. Client ghi lại issuer đã xác thực, tạo challenge S256, nhận một authorization code dùng một lần kèm `iss`, xác thực issuer trả về đó, và đổi code với verifier gốc cùng resource indicator RFC 8707.
5. Client MCP gọi một công cụ trên máy chủ MCP với `Authorization: Bearer ...`.
6. Máy chủ MCP chạy `validate`, phân giải khóa ký từ cache JWKS.
7. IdP xoay một khóa; lần làm mới theo lịch kéo lại JWKS vào cache.
8. Lời gọi kế tiếp xác thực với các khóa đã làm mới mà không cần khởi động lại, và token trước vẫn xác thực trong cửa sổ chồng lấn.
9. Một lần thử phát lại audience với tài nguyên MCP khác nhận 401 với `audience mismatch` và một con trỏ `resource_metadata`.

JWT ở đây dùng HS256 với một secret chia sẻ (để bài chỉ chạy trên thư viện chuẩn). Production dùng RS256 hoặc EdDSA với mẫu JWKS ở trên; logic xác thực ngoài ra giống hệt. Vì IdP và máy chủ tài nguyên sống trong cùng một tiến trình, `refresh_jwks` đọc trực tiếp danh sách khóa của máy chủ cấp quyền; qua mạng nó là một HTTP `GET` tới `jwks_uri`.

## Đóng gói để dùng lại

Bài này tạo ra `outputs/skill-mcp-auth.md`. Cho một cấu hình máy chủ MCP và một tập khả năng IdP, skill xuất ra bề mặt xác thực cần dựng — metadata tài nguyên bảo vệ, đường đăng ký cần dùng (CIMD, đăng ký sẵn, hay DCR dự phòng), lịch làm mới JWKS, ánh xạ scope, và các quy tắc từ chối cần áp dụng khi IdP không hỗ trợ đầy đủ profile RFC.

## Bài tập

1. Chạy `code/main.py`. Theo dõi luồng. Lưu ý cách IdP xoay khóa ở bước 6 của đầu ra script (bước 7 của luồng trên), `refresh_jwks` theo lịch kéo lại tập đã công bố, và cả token cũ (cửa sổ chồng lấn) lẫn token mới đều xác thực mà không cần khởi động lại.

2. Thêm một IdP mới vào danh sách `authorization_servers` của metadata tài nguyên bảo vệ. Phát một token được IdP mới ký và xác nhận trình xác thực chấp nhận nó. Phát một token được IdP không có trong danh sách ký và xác nhận trình xác thực từ chối với `WWW-Authenticate: Bearer error="invalid_token", error_description="iss not allowed"`.

3. Thêm một kiểm tra giới hạn tốc độ vào `register_client` chạy trước khi registrar chấp nhận yêu cầu. Dùng token bucket theo từng IP nguồn giữ trong một dict nhỏ khóa theo IP.

4. Đọc RFC 7591 và xác định hai trường mà trình xử lý `/register` của bài không xác thực. Thêm phần xác thực. (Gợi ý: `software_statement` và scheme URI của `redirect_uris`.)

5. Thêm một máy chủ cấp quyền thứ hai. Xác nhận client lưu một đăng ký riêng khóa theo issuer và từ chối tái sử dụng token hoặc `client_id` của issuer đầu.

6. Chứng minh cách sửa DoS. Gửi trình xác thực một token với `kid` ngẫu nhiên và xác nhận `refresh_jwks` chạy nhiều nhất một lần và số khóa của máy chủ cấp quyền không tăng. Sau đó cố ý nối lại đường dự phòng thành rotate-and-mint và quan sát số khóa leo lên theo mỗi token giả — khôi phục lại tải lại sau đó.

7. Thực hành DCR đã lỗi thời với cả client `native` lẫn `web`. Xác nhận một client web có redirect URI HTTP và một client native không có redirect loopback khớp chính xác bị từ chối.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Thực chất nó nghĩa là |
|------|----------------|------------------------|
| ASM | "Tài liệu metadata OAuth" | JSON RFC 8414 `/.well-known/oauth-authorization-server` |
| CIMD | "URL metadata client" | Client ID Metadata Document: một URL HTTPS dùng làm `client_id`; AS kéo JSON về. Cơ chế đăng ký được ưu tiên trong MCP 2026-07-28 |
| DCR | "Tự đăng ký client" | RFC 7591 `POST /register`; đã lỗi thời cho MCP hiện tại và chỉ giữ để tương thích |
| JWKS | "Khóa công khai để xác thực JWT" | JSON Web Key Set, tải từ `jwks_uri`, đánh chỉ mục theo `kid` |
| Xoay vs làm mới | "Cập nhật khóa" | *Xoay* = AS tạo/nghỉ hưu khóa ký; *làm mới* = máy chủ tài nguyên tải lại tập đã công bố. Máy chủ tài nguyên chỉ luôn làm mới |
| Resource indicator | "Tham số audience" | Tham số `resource` RFC 8707 ghim token vào một máy chủ |
| Claim `aud` | "Audience" | Claim JWT mà trình xác thực so với URL tài nguyên chuẩn |
| Phát lại audience | "Phát lại token" | Token phát cho Máy chủ A được trình cho Máy chủ B; phòng thủ bằng xác thực audience (đặc tả: giới hạn đặc quyền access token) |
| Confused deputy | "Lạm dụng token proxy" | Một proxy MCP với client ID tĩnh chuyển tiếp token mà không có đồng ý theo từng client; khác với phát lại audience |
| Tấn công mix-up | "Sai token endpoint" | Client bị dẫn tới đổi code của một AS trung thực tại endpoint của kẻ tấn công; phòng thủ phía client bằng RFC 9207 `iss` |
| Danh sách cho phép `iss` | "Máy chủ cấp quyền tin cậy" | Tập nêu trong `authorization_servers` của metadata tài nguyên bảo vệ |
| `resource_metadata` | "Nơi tìm tài liệu PRM" | Tham số `WWW-Authenticate` nêu URL metadata RFC 9728 trên 401/403 |
| Client công khai | "Client native hoặc trình duyệt" | Client OAuth không có `client_secret`; PKCE bù đắp |
| `WWW-Authenticate` | "Header phản hồi 401/403" | Mang các chỉ thị `Bearer error=...` dẫn dắt khôi phục phía client |

## Đọc thêm

- [MCP authorization specification (2026-07-28)](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) - profile phân quyền MCP hiện tại
- [MCP 2026-07-28 changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog) - CIMD, xác thực issuer, DCR lỗi thời, và thay đổi credential khóa theo issuer
- [OAuth Client ID Metadata Document (draft-ietf-oauth-client-id-metadata-document-00)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-00) — CIMD
- [RFC 8414 — OAuth 2.0 Authorization Server Metadata](https://datatracker.ietf.org/doc/html/rfc8414) — hợp đồng khám phá
- [RFC 7591 — OAuth 2.0 Dynamic Client Registration Protocol](https://datatracker.ietf.org/doc/html/rfc7591) — DCR (đường dự phòng)
- [RFC 7636 — Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636) — bằng chứng sở hữu của client công khai
- [RFC 8707 — Resource Indicators for OAuth 2.0](https://datatracker.ietf.org/doc/html/rfc8707) — ghim audience
- [RFC 9728 — OAuth 2.0 Protected Resource Metadata](https://datatracker.ietf.org/doc/html/rfc9728) — khám phá máy chủ tài nguyên
- [RFC 9207 — OAuth 2.0 Authorization Server Issuer Identification](https://datatracker.ietf.org/doc/html/rfc9207) — tham số `iss` phòng chống tấn công mix-up
- [RFC 7662: OAuth 2.0 Token Introspection](https://datatracker.ietf.org/doc/html/rfc7662)
- [RFC 7009: OAuth 2.0 Token Revocation](https://datatracker.ietf.org/doc/html/rfc7009)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-gateways-and-registries) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/a2a-protocol)
