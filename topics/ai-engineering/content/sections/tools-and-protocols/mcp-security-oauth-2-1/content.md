---
schema: 1
id: mcp-security-oauth-2-1
legacyId: phase-13-tools-and-protocols/16-mcp-security-oauth-2-1
title: Phân quyền MCP với CIMD, ràng buộc issuer, PKCE và nâng phạm vi
order: 16
numLabel: "16"
durationMin: 90
type: Thực hành xây dựng
language: Python
prereq: Bài 09 và 15, Phase 13
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/16-mcp-security-oauth-2-1/docs/en.md
---

## Mục tiêu học tập

- Khám phá máy chủ cấp quyền qua metadata tài nguyên bảo vệ.
- Ưu tiên Client ID Metadata Document (CIMD), dùng Dynamic Client Registration (DCR) cho tương thích và khai đúng `application_type`.
- So `iss` và cô lập thông tin xác thực theo issuer.
- Dùng PKCE, resource indicator, kiểm tra audience và xin scope tăng dần.
- Gửi yêu cầu MCP 2026-07-28 đã phân quyền qua giao thức phi trạng thái.

## Vấn đề

Máy chủ MCP từ xa có thể đọc dữ liệu riêng, ghi sang hệ thống ngoài hoặc kích hoạt công việc tốn phí. Phải xác định issuer, đích của token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, client và URI chuyển hướng, thao tác người dùng đã duyệt và cuộc gọi hiện tại có phù hợp không. Profile 2026-07-28 ưu tiên CIMD, đánh dấu DCR là cơ chế cũ, bắt buộc `application_type` với DCR, kiểm tra issuer theo RFC 9207 và cấm dùng chung credential qua các issuer.

## Khái niệm

### Ba vai trò

Máy khách MCP gọi thay chủ tài nguyên. Máy chủ tài nguyên MCP nhận access token và cung cấp đầu cuối. Máy chủ cấp quyền xác thực chủ tài nguyên, thu đồng ý và phát token. Có thể cùng đơn vị vận hành nhưng giữ vai trò và định danh riêng.

### Phân quyền cho HTTP

OAuth áp dụng kênh HTTP. stdio cục bộ theo ranh giới quyền của tiến trình và hệ điều hành. Streamable HTTP gửi bearer token qua `Authorization` trong mỗi yêu cầu, không đưa token vào URL.

### Khởi đầu từ metadata tài nguyên bảo vệ

```json
{
  "resource": "https://notes.example.com/mcp",
  "authorization_servers": ["https://auth.example.com"],
  "scopes_supported": ["notes:delete", "notes:read", "notes:write"]
}
```

Máy khách đi từ URL tài nguyên đến metadata RFC 9728, chọn issuer công bố rồi lấy metadata OAuth/OIDC của issuer. Giữ đường dẫn khi tạo well-known. Ví dụ `https://notes.example.com/mcp` dùng `https://notes.example.com/.well-known/oauth-protected-resource/mcp`. Kiểm tra issuer theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* tin cậy, không suy ra từ hostname hoặc thân lỗi chưa xác thực.

### Xác thực metadata máy chủ cấp quyền

```json
{
  "issuer": "https://auth.example.com",
  "authorization_endpoint": "https://auth.example.com/authorize",
  "token_endpoint": "https://auth.example.com/token",
  "code_challenge_methods_supported": ["S256"],
  "authorization_response_iss_parameter_supported": true,
  "client_id_metadata_document_supported": true
}
```

Kiểm tra đầu cuối và kiểm soát được công bố, yêu cầu PKCE S256 và ghi chuỗi issuer chính xác để làm khóa đăng ký và lưu token.

### Thứ tự đăng ký

Dùng đăng ký sẵn nếu đã có quan hệ rõ với issuer. Nếu chưa có, ưu tiên CIMD khi issuer hỗ trợ. Sau đó mới cân nhắc DCR tương thích hoặc xin thông tin client.

### Ưu tiên CIMD

```json
{
  "client_id": "https://client.example.com/oauth/metadata.json",
  "client_name": "Notes desktop client",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:8765/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"]
}
```

`client_id` là URL HTTPS có đường dẫn, giá trị bên trong tài liệu phải trùng chính xác. `client_id`, `client_name`, `redirect_uris` bắt buộc. `application_type` trong ví dụ chỉ bắt buộc với DCR. Kiểm soát SSRF khi tải: kiểm tra đích sau DNS và chuyển hướng, chặn loopback, private và link-local, giới hạn byte, thời gian và số redirect, yêu cầu JSON và áp cache HTTP đã kiểm tra. Coi tên hiển thị là dữ liệu không tin cậy. Vẫn cần kiểm tra redirect, chính sách issuer và sự đồng ý.

### Nhánh tương thích DCR

```json
{
  "client_name": "Notes desktop client",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:8765/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"]
}
```

Khai `native` cho desktop, mobile, CLI hoặc loopback. Khai `web` cho ứng dụng trình duyệt lưu trữ từ xa với redirect HTTPS từ xa. Bỏ trường có thể khiến đăng ký OIDC mặc định `web` và từ chối loopback hợp lệ. Chỉ dùng DCR khi chính sách tương thích cho phép, tránh hạ cấp khi CIMD lỗi xác thực.

### Ràng buộc credential theo issuer

```text
issuer_credentials[issuer] = pre_registered_or_dcr_client
tokens[(issuer, resource)] = access_token
```

Khi discovery chuyển sang issuer mới, đánh giá lại độ tin cậy. Không gửi client secret, DCR client ID, registration token, refresh token hay access token của issuer cũ. URL CIMD tự lưu trữ có thể dùng với issuer tin cậy mới, nhưng phản hồi và token phải xác thực và lưu theo issuer mới.

### Authorization code với PKCE

1. Tạo `code_verifier` có entropy cao.
2. Tạo `code_challenge` S256.
3. Gửi `client_id`, `redirect_uri`, `scope`, `code_challenge` và `resource` chính xác.
4. Nhận `code` và `iss` nếu có.
5. So `iss` đúng ký tự với issuer đã ghi trước khi dùng bất kỳ trường phản hồi nào.
6. Đổi code bằng verifier, redirect URI và resource ban đầu.
7. Lưu token theo `(issuer, resource)`.

Chỉ báo `resource` của RFC 8707 có trong cả yêu cầu cấp quyền và đổi token, xác định URI chuẩn của máy chủ MCP.

### So khớp chính xác iss

RFC 9207 ngăn nhầm phản hồi giữa issuer. Không chuẩn hóa hoa thường, dấu gạch cuối, cổng mặc định hoặc mã hóa phần trăm. Nếu lệch, bỏ code và cả chi tiết lỗi tự khai. Máy chủ phát `iss` có thể khai `authorization_response_iss_parameter_supported: true`. Luôn kiểm tra khi có trường `iss`.

### Kiểm tra audience ở máy chủ MCP

```text
token.issuer == configured_authorization_server
token.audience == canonical_mcp_resource
```

Token lỗi, hết hạn, sai issuer hoặc sai audience trả 401. Chỉ nhận token phát cho đích hiện tại.

### Xin phạm vi tối thiểu cần lúc này

```text
WWW-Authenticate: Bearer error="insufficient_scope",
  scope="notes:delete",
  resource_metadata="https://notes.example.com/.well-known/oauth-protected-resource/mcp"
```

Nếu công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* mới cần quyền bổ sung, challenge 403 là nguồn có thẩm quyền. Giải thích quyền mới, xin đồng ý, cấp quyền lại với các scope kết hợp và thử lại bằng ID JSON-RPC mới. Challenge có thể nằm ngoài tập `scopes_supported` đã biết.

### Phân quyền qua giao thức phi trạng thái

```text
POST /mcp
Authorization: Bearer <access-token>
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.delete
```
```json
{
  "jsonrpc": "2.0",
  "id": 12,
  "method": "tools/call",
  "params": {
    "name": "notes.delete",
    "arguments": {"id": "note-7"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "oauth-lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

Token phân quyền cho chủ thể. Metadata chọn hành vi giao thức. Xác thực JSON-RPC và kiểu metadata, so tiêu đề và thân rồi kiểm tra hỗ trợ phiên bản. Lệch trả 400/`-32020`, khớp phiên bản không hỗ trợ trả 400/`-32022` kèm đúng `supported`, `requested`, lạ phương thức trả 404/`-32601`. Lỗi 401 và 403 vẫn dùng bao lỗi JSON-RPC giữ ID gốc, `WWW-Authenticate` nằm ở tiêu đề. Thông báo thiếu ID không có thân JSON-RPC, thành công HTTP 202 thân rỗng. `server/discover` và `tools/list` có mô tả đủ trường, thứ tự ổn định, danh tính, `resultType` và cache. Nếu thấy khác theo chủ thể thì áp quyền và cache riêng.

### Dùng token riêng ở dịch vụ đích

Dùng token có audience đúng cho API hạ nguồn hoặc thiết kế token exchange riêng. Không chuyển nguyên access token dành cho MCP sang API khác.

### Refresh token

Refresh token tùy chọn. Lưu kín theo issuer và tài nguyên. Xoay khi issuer hỗ trợ và phát hiện dùng lại giá trị đã vô hiệu.

```mermaid
flowchart TD
    N0["Scope tối thiểu"]
    N1["Gọi MCP"]
    N2["403 insufficient_scope"]
    N3["Thông báo quyền mới"]
    N4["Đồng ý + PKCE"]
    N5["Đổi token đúng audience"]
    N6["Thử lại"]
    N7["Kết quả khi đủ quyền"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N1 --> N7
```

[Hình PNG · Xin thêm scope theo challenge](/api/media/ai-engineering/sections/tools-and-protocols/assets/16-09.png)

## Xây dựng

`code/main.py` mô phỏng discovery, CIMD, DCR được kiểm soát, kiểu ứng dụng, PKCE, `iss`, token ràng buộc tài nguyên, nâng scope, danh mục và lời gọi phi trạng thái. Mô hình nhận thân và tiêu đề đã phân tích. Adapter đầy đủ ở bài 09 kiểm tra `Content-Type` và `Accept`.

```bash
cd phases/13-tools-and-protocols/16-mcp-security-oauth-2-1
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Đầu ra lần lượt minh họa khám phá, CIMD, đọc thường, hai lần nâng scope riêng và lưu credential theo issuer.

## Sử dụng

Ánh xạ `ResourceServer.protected_resource_metadata` sang RFC 9728, `AuthorizationServer.metadata` sang RFC 8414 hoặc OIDC, `Client.enroll` sang CIMD và nhánh DCR rõ ràng. Tách credential do issuer cấp và lưu token trong `tokens_by_issuer_resource`. Giữ các bước kiểm tra PKCE, issuer, audience và scope khi thay mô phỏng bằng HTTP.

## Đóng gói để dùng lại

Mẫu skill đi kèm giúp thiết kế khám phá, đăng ký, ràng buộc issuer và tài nguyên, PKCE, nâng scope và token hạ nguồn.

## Bài tập

1. Thêm xoay refresh token và từ chối dùng lại token vừa thay.
2. Thêm danh sách issuer cho phép. Khi đổi issuer, chỉ tái sử dụng URL CIMD, từ chối credential và token do issuer cũ cấp.
3. Thêm thời hạn authorization code và xác nhận đổi muộn thất bại.
4. Tạo máy khách web với redirect HTTPS từ xa và so metadata DCR với máy khách native.
5. Thêm tài nguyên thứ hai cùng issuer. Xác nhận token của nó bị từ chối ở tài nguyên thứ nhất.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| CIMD | Tài liệu metadata dùng URL HTTPS chính xác làm client ID |
| DCR | Đăng ký động trong nhánh tương thích |
| `application_type` | `native` hoặc `web` bắt buộc trong DCR hiện hành |
| PKCE | Ràng buộc lần đổi code với verifier phía máy khách |
| Issuer | Danh tính chính xác của máy chủ cấp quyền |
| Audience | Tài nguyên được phép nhận token |
| Resource indicator | `resource` gắn quá trình cấp token với URI đích |
| Step-up | Xin phạm vi bổ sung theo challenge |
| `iss` | Trường issuer dùng để chống nhầm phản hồi |
| Token passthrough | Dùng tiếp token MCP ở dịch vụ khác, bị cấm |

## Đọc thêm

- [MCP 2026-07-28 authorization specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [RFC 9728: OAuth 2.0 Protected Resource Metadata](https://www.rfc-editor.org/rfc/rfc9728)
- [RFC 8707: Resource Indicators for OAuth 2.0](https://www.rfc-editor.org/rfc/rfc8707)
- [RFC 9207: OAuth 2.0 Authorization Server Issuer Identification](https://www.rfc-editor.org/rfc/rfc9207)
- [OAuth Client ID Metadata Document draft](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-security-tool-poisoning) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-gateways-and-registries)
