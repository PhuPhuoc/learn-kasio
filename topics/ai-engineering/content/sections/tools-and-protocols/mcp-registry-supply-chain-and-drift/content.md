---
schema: 1
id: mcp-registry-supply-chain-and-drift
legacyId: phase-13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift
title: "Chuỗi cung ứng MCP Registry: duyệt, drift và rollback"
order: 30
numLabel: "30"
durationMin: 90
type: Thực hành xây dựng
language: Python
prereq: Phase 13 · 17 (gateway và registry), Phase 13 · 18 (xác thực trong production)
summary: Một bản ghi trong registry cho bạn biết nhà xuất bản đã khai báo điều
  gì. Bước duyệt trong môi trường production chứng minh bạn đã tải về thứ gì,
  quan sát thấy gì, phê duyệt điều gì và có thể khôi phục an toàn những gì.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md
---

## Mục tiêu học tập

- Tách biệt công bố trên Registry, provenance của gói, khám phá lúc chạy và phê duyệt cục bộ.
- Xác minh namespace của một MCP server mà không tin vào tên nằm trong chính bản ghi của nó.
- Ghim bằng chứng bất biến về công bố, nguồn thực thi, provenance và mô tả (descriptor) trực tiếp.
- Phát hiện thay đổi trạng thái registry và drift lúc chạy sau khi đã duyệt.
- Khôi phục tuyến (rollback) về phiên bản đã duyệt trước đó mà không viết lại lịch sử.
- Duy trì sổ duyệt chống sửa giả (tamper-evident), giải thích được mọi quyết định.

## Vấn đề

Bạn tìm thấy `com.example/inventory` trong một registry. Mô tả của nó trông có vẻ đúng. Gói của nó tồn tại. Server trả lời `server/discover`.

Đó không phải một sự thật duy nhất. Đó là một chuỗi sự thật đến từ những bên có thẩm quyền khác nhau:

1. Một nhà xuất bản đã được xác thực cho một namespace đã gửi một bản ghi.
2. Một registry gói đã cung cấp một artifact với danh tính và digest cụ thể.
3. Một endpoint đang chạy báo cáo phiên bản giao thức, năng lực, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và thông tin server dùng cho chẩn đoán.
4. Tổ chức của bạn đã quyết định rằng đúng tổ hợp này được phép.

Gộp những sự thật đó thành “nó có trong registry nên tin nó” tạo ra một điểm mù trong chuỗi cung ứng. Một công bố hợp lệ vẫn có thể bị deprecated. Một tag gói có thể trỏ tới artifact bất ngờ nếu bạn không ghim digest của nó. Một server có thể thêm công cụ phá hoại sau khi được xét duyệt. Một lần rollback có thể âm thầm chọn một phiên bản chưa từng được duyệt.

Cách khắc phục là một bộ điều khiển duyệt (admission controller) với bằng chứng ở mọi ranh giới.

## Registry là chỉ mục, không phải hệ thống phê duyệt của bạn

MCP Registry chính thức lưu trữ metadata của server. Bản ghi `server.json` của nó nêu tên một phiên bản server và khai báo một hoặc nhiều gói hay endpoint từ xa. Các quy tắc công bố bổ sung xác thực namespace, kiểm tra quyền sở hữu gói, quy tắc registry hạn chế và một vị trí metadata hạn chế dành cho nhà xuất bản.

Những kiểm soát đó trả lời các câu hỏi về công bố. Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* production của bạn vẫn phải trả lời các câu hỏi về triển khai:

| Ranh giới | Câu hỏi | Bên sở hữu bằng chứng |
|---|---|---|
| Namespace | Nhà xuất bản có được phép dùng tên này không? | Xác thực của registry cùng với đầu vào namespace đã được xác minh của bạn |
| Bản ghi | Nhà xuất bản đã khai báo gì cho phiên bản này? | Digest bất biến của `server.json` |
| Nguồn thực thi | Gói hay endpoint từ xa nào sẽ thực thi? | Các trường nguồn đã khai báo, kết quả xác minh quyền sở hữu, transport và digest tin cậy |
| Runtime | Endpoint đang phơi bày gì lúc này? | `server/discover` và các mô tả công cụ |
| Duyệt | Chính sách của bạn có phê duyệt đúng tổ hợp này không? | Pin cục bộ và mục trong sổ |
| Vận hành | Nó còn an toàn không, và có thể thay bằng gì? | Kiểm tra drift, đồng bộ trạng thái, sức khỏe và tuyến rollback |

Phiên bản schema của Registry và phiên bản giao thức MCP độc lập với nhau. Một bản ghi có thể dùng schema server `2025-12-11` đã công bố trong khi server trực tiếp hỗ trợ MCP `2026-07-28`. Đừng bao giờ suy ra cái này từ cái kia.

![Sơ đồ minh họa](assets/mcp-registry-admission.png)

## Bảy kiểm soát trong một quyết định duyệt

### 1. Xác minh namespace

Tên chính thức trong Registry dùng namespace đã được xác thực. Một tên miền đã kiểm chứng có thể ánh xạ tới tiền tố tên miền đảo ngược. Ví dụ, quyền kiểm soát `example.com` có thể thiết lập `com.example/*`.

Đừng chấp nhận phép kiểm tra tiền tố chuỗi:

```python
server_name.startswith("com.example")
```

Phép kiểm tra đó cũng chấp nhận `com.exampleevil/tool`. Hãy tách tên tại `/`, yêu cầu slug không rỗng và so sánh đoạn namespace một cách chính xác. Quan trọng hơn, hãy truyền namespace đã được xác minh vào bước duyệt từ kết quả xác thực. Đừng lấy niềm tin từ bản ghi không đáng tin.

Namespace dựa trên GitHub và namespace dựa trên tên miền dùng những đường xác thực khác nhau. Hãy chuẩn hóa cả hai đường thành một đầu vào duyệt duy nhất: chuỗi namespace chính xác đã được xác minh.

### 2. Kết hợp provenance

Với một bản ghi gói, khai báo và artifact đã tải về phải khớp nhau trên các trường tường minh:

- loại registry gói
- định danh gói
- phiên bản gói
- kết quả xác minh quyền sở hữu
- digest của artifact đã tải về

Đồng thời hãy kiểm tra transport của gói đã khai báo. Một bản ghi chỉ có endpoint từ xa là hợp lệ và không được bị từ chối vì thiếu gói. Với nguồn từ xa, hãy khớp URL và loại transport đã khai báo với quyền sở hữu endpoint đã được xác minh độc lập cùng digest của bằng chứng kết nối hoặc triển khai đáng tin.

Mã bài học hỗ trợ cả hai loại nguồn và băm nguồn được chọn cùng với nguồn Registry, tên server, phiên bản Registry, digest bản ghi và digest bằng chứng. Digest provenance thu được là một con trỏ gọn tới toàn bộ tập bằng chứng. Nó không thay thế cho việc lưu giữ bằng chứng.

Đừng bao giờ chấp nhận một digest chỉ được cung cấp bởi chính artifact mà bạn đang cố xác minh. Hãy tính nó tại một ranh giới tải về đáng tin, hoặc nhận nó từ một dịch vụ gói mà bạn đã xác minh kết quả kiểm tra.

### 3. Ghim cả quyết định, không chỉ phiên bản

Phiên bản Registry là các định danh công bố duy nhất. Metadata đã công bố là bất biến. Một bản ghi thay đổi yêu cầu một phiên bản mới. Version ngữ nghĩa (semantic versioning) được khuyến nghị, nhưng Registry không bắt buộc và không chấp nhận khoảng phiên bản.

Điều này có nghĩa `^1.4` không phải là pin duyệt. “Mới nhất” cũng vậy. Một pin hữu dụng gồm:

```json
{
  "server": "com.example/inventory",
  "version": "1.0.0",
  "recordDigest": "...",
  "source": {"kind": "package", "registryType": "pypi"},
  "sourceDigest": "...",
  "toolsetDigest": "...",
  "provenanceDigest": "...",
  "registryStatus": "active"
}
```

Ghim nhiều lớp giúp bạn xác định được ranh giới nào đã thay đổi. Digest bản ghi thay đổi dưới cùng một phiên bản Registry là lỗi toàn vẹn của Registry. Digest nguồn thay đổi dưới cùng tọa độ gói hoặc triển khai từ xa là lỗi toàn vẹn của nguồn thực thi. Digest toolset thay đổi là drift lúc chạy.

### 4. Phát hiện drift trực tiếp

Bước duyệt nên quan sát chính server sẽ nhận lưu lượng. Hãy gọi `server/discover`, liệt kê hoặc thu thập các mô tả công cụ được phơi bày qua đường tin cậy của bạn, rồi xác minh:

- `2026-07-28` có trong `supportedVersions`
- mọi năng lực cần thiết cục bộ đều có mặt
- mọi mô tả công cụ có danh tính và bề mặt schema cần thiết
- digest mô tả đã chuẩn hóa khớp với pin đã duyệt ở các lần kiểm tra sau

Giá trị tùy chọn `_meta["io.modelcontextprotocol/serverInfo"]` trong kết quả là thông tin hiển thị, ghi log và gỡ lỗi do chính server tự khai. Hãy ghi nó như bằng chứng chẩn đoán, nhưng tuyệt đối không dùng nó để xác lập namespace, quyền sở hữu gói, quyền sở hữu endpoint, việc duyệt hay bất kỳ quyết định bảo mật nào khác. Một alias trực tiếp `serverInfo` nằm ngoài `_meta` không phải trường của hợp đồng và không nên được nâng thành bằng chứng chẩn đoán.

Chỉ chuẩn hóa những trường mà thứ tự không mang ý nghĩa. Mẫu mã sắp xếp danh sách công cụ theo tên ổn định trước khi băm, nên một thay đổi thứ tự danh sách vô hại không gây drift. Nó không loại bỏ các trường mô tả. Một công cụ mới, schema thay đổi, mô tả thay đổi hoặc chú thích mới đều làm thay đổi pin.

Mẫu mã coi các mô tả sai định dạng và bất kỳ thay đổi digest mô tả nào là drift, cách ly pin, gỡ tuyến đang hoạt động và chặn phiên bản đó làm đích rollback. Một chính sách production có thể cho phép thay đổi biên tập chỉ thông qua một vòng xét duyệt mới, vì mô tả ảnh hưởng tới việc mô hình chọn công cụ. Metadata “trang trí” có thể làm thay đổi hành vi của tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*.

### 5. Trạng thái registry là trạng thái trực tiếp

API Registry gắn một đối tượng `_meta` ở cấp phản hồi bên cạnh mỗi bản ghi server. Các trường do registry quản lý nằm dưới `_meta["io.modelcontextprotocol.registry/official"]`. Hãy truyền đối tượng `_meta` của phản hồi vào bước duyệt và đọc `_meta["io.modelcontextprotocol.registry/official"].status`. Một giá trị trực tiếp `_meta.status` không phải hình dạng wire chính thức. Đừng nhầm metadata phản hồi với `_meta` của chính bản ghi công bố. Trạng thái có thể là:

- `active`: trả về mặc định và đủ điều kiện được duyệt cục bộ
- `deprecated`: vẫn có thể khám phá kèm cảnh báo, nhưng không còn là lựa chọn tự động an toàn
- `deleted`: bị ẩn theo mặc định trong khi bản ghi lịch sử của nó vẫn có qua các chế độ xem bản ghi đã xóa hoặc tăng dần

Hãy đồng bộ trạng thái sau khi duyệt. Nếu một phiên bản đang active trở thành deprecated hoặc deleted, hãy cách ly pin của nó và ngừng định tuyến công việc mới tới nó. Giữ lại bằng chứng. Việc bị xóa khỏi danh sách mặc định không phải là quyền xóa dấu vết kiểm toán của bạn.

Metadata tùy chỉnh do nhà xuất bản cung cấp chỉ thuộc về `_meta.io.modelcontextprotocol.registry/publisher-provided` trong bản ghi công bố. Metadata phản hồi do registry quản lý là tách biệt. Đừng để nhà xuất bản tự đặt trạng thái chính thức của mình.

### 6. Rollback nghĩa là khôi phục tuyến

Một công bố bất biến không bị sửa trong khi rollback. Rollback chọn một pin đã được duyệt trước đó và hiện còn đủ điều kiện, rồi thay đổi tuyến đang hoạt động.

Một đích an toàn phải:

1. Có hồ sơ duyệt đã hoàn tất.
2. Vẫn có trạng thái Registry active theo chính sách của bạn.
3. Không bị cách ly vì bằng chứng runtime hoặc bảo mật.
4. Vẫn phân giải đúng gói đã ghim và tập mô tả trực tiếp.
5. Đạt các kiểm tra sức khỏe hiện hành.

Mẫu mã tập trung vào ba điều kiện đầu. Một bộ đối chiếu (reconciler) thực tế nên tải lại gói và kiểm tra lại endpoint trực tiếp trước khi kích hoạt.

### 7. Ghi tiếp sổ duyệt

Cơ sở dữ liệu duyệt cho biết cái gì đang hoạt động. Sổ duyệt giải thích vì sao.

Mỗi mục trong mẫu mã gồm một số thứ tự, thời gian, sự kiện, server, phiên bản, kết quả, lý do, bằng chứng, hash của mục trước và hash của chính nó. Việc thay đổi một kết quả cũ làm hỏng việc xác minh mục đó và mọi liên kết phía sau.

Cách này giúp phát hiện sửa đổi, chứ không phải biến dữ liệu thành bất khả xâm phạm một cách kỳ diệu. Hãy neo định kỳ phần đầu sổ vào một miền tin cậy riêng, chẳng hạn metadata phát hành được ký hoặc nơi lưu trữ ghi một lần. Hạn chế ai có quyền ghi tiếp. Đừng để token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ủy quyền, thông tin xác thực gói, đối số công cụ và dữ liệu endpoint riêng tư trong bằng chứng.

## Xây dựng

Bộ điều khiển chạy được nằm trong `code/main.py`. Nó chỉ dùng thư viện chuẩn của Python.

Bắt đầu với bản minh họa hữu hạn:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift
python3 code/main.py
```

Bản minh họa thực hiện năm thao tác:

1. Duyệt `1.0.0` với namespace, provenance gói, giao thức, năng lực và công cụ khớp nhau.
2. Duyệt `1.1.0` và đặt nó làm phiên bản active.
3. Quan sát thấy một công cụ xóa bất ngờ lúc chạy.
4. Quan sát trạng thái Registry của `1.1.0` trở thành `deprecated`.
5. Khôi phục tuyến về pin `1.0.0` vẫn còn được duyệt.

Hình dạng kết quả mong đợi:

```json
{
  "admitted": [true, true],
  "driftAllowed": false,
  "rollbackAllowed": true,
  "activeVersion": "1.0.0",
  "ledgerValid": true
}
```

Đọc phần cài đặt theo thứ tự này:

1. `namespace_for_domain()` và `namespace_matches()` thiết lập quyền đặt tên chính xác.
2. `digest()` và `normalized_tools()` tạo bằng chứng xác định.
3. `RegistryAdmissionController.admit()` kết hợp công bố, provenance, runtime và chính sách.
4. `check_live()` so sánh một quan sát mới với pin.
5. `observe_registry_status()` cách ly các phiên bản có trạng thái Registry thay đổi.
6. `rollback()` chỉ kích hoạt một đích đủ điều kiện đã được duyệt trước đó.
7. `AdmissionLedger.verify()` phát hiện thay đổi trong lịch sử đã ghi lại.

## Sử dụng

Đặt bộ điều khiển giữa khám phá và định tuyến:

```text
Registry sync -> artifact verifier -> live discovery -> admission controller -> route table
                                               |                 |
                                               v                 v
                                          evidence store    admission ledger
```

Hãy dùng danh tính riêng cho các công việc này. Một worker đồng bộ Registry cần quyền đọc metadata. Một trình xác minh artifact cần quyền tải gói. Một bộ đối chiếu tuyến cần quyền kích hoạt pin đã được phê duyệt. Không công việc nào cần tất cả thông tin xác thực.

Hãy làm cho trạng thái triển khai tường minh. “Đã phê duyệt” nghĩa là bằng chứng đã qua chính sách. “Đang hoạt động” nghĩa là tuyến hiện đang chọn nó. “Đã cách ly” nghĩa là nó không thể nhận công việc mới. “Đã bị thay thế” nghĩa là một phiên bản đã duyệt khác đang hoạt động. Đừng mã hóa cả bốn ý nghĩa vào một giá trị Boolean.

Hãy chạy bước duyệt trước khi phơi bày server trong `tools/list`. Nếu không, client có thể khám phá một công cụ trong khoảng hở giữa lúc công bố và lúc đánh giá chính sách.

## Lab tương tác

Bạn sẽ xem từng ranh giới thất bại một lần.

### Lab A: trùng tên namespace

Mở một shell Python từ thư mục mã:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/code
python3 -q
```

Sau đó chạy:

```python
from main import namespace_matches
namespace_matches("com.example/inventory", "com.example")
namespace_matches("com.exampleevil/inventory", "com.example")
```

Kết quả đầu là `True`; kết quả sau là `False`. Hãy thay phép so sánh chính xác bằng `startswith` ở cục bộ và quan sát vì sao tên thứ hai vượt qua ranh giới. Khôi phục phép so sánh chính xác trước khi tiếp tục.

### Lab B: drift mô tả

```python
from main import *
times = iter(f"2026-08-21T12:00:{n:02d}+00:00" for n in range(10))
c = RegistryAdmissionController(clock=lambda: next(times))
meta = {OFFICIAL_META_KEY: {"status": "active"}}
c.admit(sample_record("1.0.0"), meta, "com.example", evidence_for("1.0.0"), sample_live("1.0.0"))
c.check_live("com.example/inventory", "1.0.0", sample_live("1.0.0", True))
```

Kiểm tra các lý do và trạng thái tuyến. Gói và bản ghi Registry không đổi. Bề mặt công cụ lúc chạy đã đổi, nên bộ điều khiển đã cách ly và hủy kích hoạt pin. Đây là lý do kiểm soát chuỗi cung ứng phải tiếp tục sau khi cài đặt.

### Lab C: trạng thái và rollback

Duyệt `1.1.0`, đánh dấu nó là deprecated và thử cả hai đích rollback:

```python
c.admit(sample_record("1.1.0"), meta, "com.example", evidence_for("1.1.0"), sample_live("1.1.0"))
c.observe_registry_status("com.example/inventory", "1.1.0", "deprecated")
c.rollback("com.example/inventory", "1.1.0", "unsafe retry")
c.rollback("com.example/inventory", "1.0.0", "restore known release")
c.ledger.verify()
```

Đích đã bị cách ly bị từ chối. Pin đang hoạt động trước đó được chấp nhận. Sổ vẫn hợp lệ.

## Lab thực hành

Mở rộng bộ điều khiển với cổng phê duyệt hai người.

Yêu cầu:

- Lưu các phê duyệt dưới dạng tham chiếu bằng chứng đã ký, không phải tên có thể thay đổi trong pin.
- Yêu cầu hai danh tính người xét duyệt khác nhau đối với một toolset có công cụ mang `destructiveHint: true`.
- Từ chối các danh tính người xét duyệt trùng nhau.
- Giữ lại lần thử duyệt ban đầu trong sổ khi phê duyệt chưa hoàn tất.
- Thêm kiểm thử cho trường hợp không có, một, trùng nhau và hai phê duyệt khác nhau.
- Không ghi log chữ ký, thông tin xác thực hoặc toàn bộ đối số công cụ riêng tư.

Thành công nghĩa là một công cụ phá hoại không thể trở nên hoạt động cho đến khi cả hai danh tính phê duyệt đúng digest của bản ghi, gói và toolset.

## Tệp bàn giao

Bài học này kèm tệp `outputs/skill-mcp-registry-admission.md`. Hãy dùng nó như một runbook phẳng, có thể tái sử dụng khi xem xét một phiên bản Registry mới hoặc điều tra drift. Nó định nghĩa đầu vào, quy tắc từ chối, gói bằng chứng, hòa giải trạng thái và chứng minh rollback mà không phụ thuộc vào tên lớp trong mẫu mã.

## Xác minh

Chạy bản minh họa và bộ kiểm thử xác định:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Việc xác minh nên chứng minh:

- ranh giới namespace chính xác từ chối các tiền tố trông giống nhau
- chỉ trạng thái Registry có namespace chính thức mới có thể khiến một phiên bản đủ điều kiện
- bằng chứng gói và từ xa chưa được xác minh hoặc không khớp bị từ chối
- metadata của nhà xuất bản không thể mạo danh metadata do Registry quản lý
- thứ tự công cụ được chuẩn hóa mà không che giấu thay đổi mô tả
- cấu trúc gói và công cụ sai định dạng bị từ chối an toàn
- `serverInfo` vẫn chỉ là chẩn đoán và không bao giờ cung cấp thẩm quyền duyệt
- drift mô tả cách ly, hủy kích hoạt và chặn rollback về pin đó
- thay đổi trạng thái cách ly các pin đang hoạt động
- rollback không thể chọn một phiên bản đã bị cách ly hoặc chưa biết
- việc sửa đổi sổ duyệt được phát hiện

## Kiểu lỗi ở production

| Lỗi | Vì sao xảy ra | Phản ứng cần có |
|---|---|---|
| Tên trông hợp lệ nhưng namespace chưa từng được xác thực | Chính sách tin vào văn bản của bản ghi | Từ chối cho đến khi một trình xác minh namespace đáng tin cung cấp đúng tiền tố |
| Cùng tọa độ gói trả về byte mới | Upstream có thể thay đổi hoặc phân phối bị xâm phạm | Dừng kích hoạt, giữ lại cả hai digest, điều tra ranh giới tải về |
| “Mới nhất” thay đổi mà không qua xét duyệt | Lựa chọn thả nổi thoát khỏi pin | Chỉ phân giải đúng các phiên bản và digest đã được duyệt |
| Công cụ mới xuất hiện sau khi phê duyệt | Drift lúc chạy hoặc một triển khai khác | Cách ly tuyến và ghi lại một quan sát mô tả mới |
| Phiên bản deprecated vẫn hoạt động | Thiếu hoặc trễ đồng bộ trạng thái | Hòa giải trạng thái theo lịch và trước khi kích hoạt |
| Bản ghi đã xóa biến mất khỏi đồng bộ mặc định | Client chỉ yêu cầu các bản ghi active | Dùng hòa giải tăng dần hoặc nhận biết bản ghi đã xóa và giữ lịch sử cục bộ |
| Đích rollback chưa từng được duyệt | Kiểm soát tuyến và trạng thái phê duyệt bị tách rời | Từ chối rollback và chạy bước duyệt mới cho đích đó |
| Sổ xác minh được ở cục bộ sau khi kẻ tấn công viết lại mọi mục | Chuỗi hash không có neo bên ngoài | Công bố phần đầu sổ được ký tới một miền tin cậy riêng |
| Bằng chứng chứa token bearer hoặc đối số công cụ | Ghi log đã chép lại toàn bộ yêu cầu | Che thông tin khi thu thập và chỉ lưu bằng chứng tối thiểu |

## Quy tắc vận hành

Công bố trả lời câu hỏi “danh tính này có được phép công bố tên này không?”. Duyệt trả lời câu hỏi “chúng ta có thực thi đúng artifact này và phơi bày đúng hành vi này không?”. Hãy tách biệt các quyết định đó, ghim mọi điểm nối và khiến rollback chọn theo bằng chứng thay vì theo trí nhớ.

## Đọc thêm

- [Official Registry server.json requirements](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [Official Registry OpenAPI contract](https://registry.modelcontextprotocol.io/openapi.yaml)
- [MCP 2026-07-28 server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-reliability-cancellation-and-flow-control) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-conformance-versioning-and-operations)
