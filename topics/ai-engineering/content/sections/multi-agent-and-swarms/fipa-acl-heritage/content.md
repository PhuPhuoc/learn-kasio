---
schema: 1
id: fipa-acl-heritage
legacyId: phase-16-multi-agent-and-swarms/02-fipa-acl-heritage
title: Di sản FIPA-ACL và hành vi ngôn ngữ
order: 2
numLabel: "02"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Phase 16 · 01 (Khi nào nên dùng nhiều tác nhân ).
summary: Trước MCP và A2A đã có FIPA-ACL. Năm 2000, Foundation for Intelligent
  Physical Agents phê chuẩn ngôn ngữ giao tiếp tác nhân với khoảng hai mươi hành
  vi giao tiếp, hai cấp ngôn ngữ nội dung và các giao thức như contract net,
  subscribe/notify, request-when. FIPA trở thành ủy ban tiêu chuẩn của IEEE
  Computer Society năm 2005. Chi phí chuẩn hóa ontology khiến FIPA khó theo nhịp
  web. Hệ đa tác nhân LLM dùng lại nhiều ý tưởng với hợp đồng JSON và nội dung
  ngôn ngữ tự nhiên. Hiểu nguồn gốc giúp nhận ra phần mới, phần được thiết kế
  lại và các lỗi có thể lặp lại.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/02-fipa-acl-heritage/docs/en.md
---

## Vấn đề

Năm 2026 có MCP cho công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, A2A cho tác nhân, ACP với yêu cầu audit doanh nghiệp, ANP cho niềm tin phi tập trung, NLIP cho nội dung tự nhiên, cùng CA-MCP và nhiều đề xuất nghiên cứu.

Nhiều lựa chọn đã được nghiên cứu từ lâu. Austin (1962) và Searle (1969) xem phát ngôn có thể là hành động. KQML (1993) đưa ý tưởng lên giao thức truyền tin. FIPA-ACL chuẩn hóa các hành vi giao tiếp, ngôn ngữ SL0/SL1 và giao thức contract net, subscribe/notify. JADE và JACK là các nền tảng Java tiêu biểu. Khoảng năm 2010, chi phí ontology và sự phổ biến của web làm nỗ lực suy giảm.

Các thiết kế như MCP `tools/call`, vòng đời A2A Task và kho ngữ cảnh CA-MCP có họ hàng với những lựa chọn đó. Cú pháp JSON và ngữ nghĩa linh hoạt làm triển khai dễ hơn, đồng thời đưa trở lại một số lỗi cũ.

## Khái niệm

### Hành vi ngôn ngữ

Austin nhận thấy những phát ngôn như “tôi hứa”, “tôi yêu cầu” và “tôi tuyên bố” tự thực hiện một hành động. Searle phân thành khẳng định, chỉ thị, cam kết, biểu cảm và tuyên bố. KQML của Finin và cộng sự chuyển ý tưởng thành tin có hành vi giao tiếp (*performative*) và nội dung, tức hành động và điều nó nói tới. FIPA-ACL chuẩn hóa thêm khoảng hai mươi hành vi.

### Một phần danh mục hành vi giao tiếp FIPA

| Performative | Ý định |
|---|---|
| `inform` | Báo P đúng |
| `request` | Yêu cầu làm X |
| `query-if` | Hỏi P có đúng không |
| `query-ref` | Hỏi giá trị X |
| `propose` | Đề xuất làm X |
| `accept-proposal` | Nhận đề xuất |
| `reject-proposal` | Từ chối đề xuất |
| `agree` | Đồng ý làm X |
| `refuse` | Từ chối làm X |
| `confirm` | Xác nhận P đúng |
| `disconfirm` | Phủ nhận P |
| `not-understood` | Báo không phân tích được tin |
| `cfp` | Mời gửi đề xuất về X |
| `subscribe` | Yêu cầu báo khi X thay đổi |
| `cancel` | Hủy X đang thực hiện |
| `failure` | Báo đã thử X nhưng thất bại |

Bài gốc dẫn `fipa00037.pdf` cho cấu trúc ACL. Khi đọc đặc tả, đối chiếu cả thư viện hành vi giao tiếp. Điểm thực hành là các hệ LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thường cần lại những hành vi cơ bản này.

### Thông điệp FIPA-ACL điển hình

```
(inform
  :sender       agent1@platform
  :receiver     agent2@platform
  :content      "((price IBM 83))"
  :language     SL0
  :ontology     finance
  :protocol     fipa-request
  :conversation-id   conv-42
  :reply-with   msg-17
)
```

Bảy trường mô tả bao thông điệp trong ví dụ và `content` mang payload. Các hệ JSON cũng cần thông tin tương ứng để hỗ trợ thử lại, theo luồng trao đổi và diễn giải nội dung.

### Hai nền tảng trước đây

**JADE** (Java Agent DEvelopment framework, hoạt động từ 1999 đến những năm 2020) là runtime tương thích FIPA được dùng rộng rãi. Tác nhân mở rộng lớp cơ sở, trao đổi ACL, chạy trong container và phối hợp bằng behavior. Thư viện có contract net, subscribe/notify, request-when và propose/accept.

**JACK** của Agent Oriented Software là sản phẩm thương mại, tập trung vào suy luận BDI (niềm tin, mong muốn, ý định) trên thông điệp FIPA. Hình thức chặt hơn và mức phổ biến thấp hơn theo bài. Hai nền tảng giảm vai trò khi web chiếm các ca dùng. MCP và A2A đưa các phần chức năng tương ứng vào hệ sinh thái web hiện đại.

### Vì sao FIPA suy giảm

- **Chi phí ontology.** Phân tích `content` cần ontology chung và việc thống nhất có thể mất nhiều năm. Web triển khai nhanh qua HTTP và JSON.
- **Ngữ nghĩa hình thức ít dùng.** SL định nghĩa điều kiện chân trị, còn nhiều hệ production chọn văn bản tự do.
- **Phụ thuộc công cụ.** JADE gắn với Java, JACK là thương mại. Nhóm đa ngôn ngữ cần lựa chọn dễ ghép hơn.
- **Hạ tầng Internet phổ biến.** REST, JSON-RPC rồi gRPC thay nhiều cách vận chuyển tin ACL.

### Các giao thức LLM mang lại phiên bản nhẹ hơn

So `request` trong FIPA với `tools/call` trong MCP.

```
(request                                {
  :sender  agent1                         "jsonrpc": "2.0",
  :receiver tool-server                   "method":  "tools/call",
  :content "(lookup stock IBM)"           "params":  {"name":"lookup_stock",
  :ontology finance                                   "arguments":{"symbol":"IBM"}},
  :conversation-id c42                    "id": 42
)                                        }
```

Hai bên mang ý định, nội dung và mã đối chiếu. MCP còn xác định bên gọi và máy chủ qua kết nối, thay vì lặp trường người gửi và nhận trong payload mẫu.

Khảo sát Liu và cộng sự năm 2025 (arXiv:2505.02279) liên hệ MCP với hành vi dùng công cụ, A2A với hội thoại ngang hàng, ACP với lưu dấu audit và ANP với danh tính phi tập trung.

### Đánh đổi giữa đặc tả hình thức và triển khai web

FIPA có ngữ nghĩa hình thức, ví dụ `inform` biểu thị niềm tin của bên gửi theo đặc tả, danh mục nhất quán cho các hành vi như `cancel` và mẫu tương tác đã nghiên cứu tính đúng.

Các đặc tả mới ưu tiên JSON tương thích công cụ hiện đại, văn bản LLM hiểu được khi chưa có ontology viết tay, transport như HTTP, SSE và WebSocket, cùng khám phá khả năng bằng Agent Card của A2A hoặc cơ chế khám phá của MCP. Bản gốc nêu `server/discover` như ví dụ. Với bản MCP cụ thể, đối chiếu danh sách phương thức khám phá trong đặc tả đang dùng.

Bỏ bớt yêu cầu ngữ nghĩa làm việc tích hợp dễ hơn và chuyển thêm gánh nặng diễn giải sang ứng dụng.

### Giao thức tương tác nên tái sử dụng

FIPA có khoảng 15 mẫu. Ba mẫu dễ chuyển sang hệ LLM:

1. **Contract Net.** Manager gửi `cfp`, bên nhận gửi `propose`, manager chấp nhận hoặc từ chối. Đây là mẫu thị trường cấp việc (bài 16).
2. **Subscribe/Notify.** Bên đăng ký gửi `subscribe`, bên phát gửi `inform` khi chủ đề đổi. Có thể hiện thực bằng event bus.
3. **Request-When.** Yêu cầu làm X khi Y đúng. Tương ứng tác vụ trì hoãn có điều kiện trước trong engine bền vững (bài 22).

Các mẫu ánh xạ vào hàng đợi, HTTP kèm polling hoặc SSE.

### Điều gì hỏng khi bỏ ontology

Tác nhân tự suy nghĩa từ văn bản. Hai bên có thể dùng cùng từ `customer` cho hai khái niệm khác nhau. Tác nhân nhận hành động theo cách hiểu sai dù payload qua kiểm schema. Nếu ontology thể hiện khác biệt đó, parser có thể từ chối tin.

Có thể giảm lỗi bằng JSON Schema trên nội dung, artifact có kiểu của A2A để tránh sai phương thức dữ liệu và trường performative tường minh để cố định ý định của bao.

### Ánh xạ đặc tả mới với di sản hành vi ngôn ngữ

| Đặc tả | Tương ứng FIPA | Thành phần giữ | Phần hình thức giảm |
|---|---|---|---|
| MCP `tools/call` | `request` | Ý định và mã đối chiếu | Ngữ nghĩa hình thức và ontology |
| MCP `resources/read` | `query-ref` | Ý định và mã đối chiếu | Ngữ nghĩa hình thức |
| Vòng đời A2A Task | Contract net và request-when | Bất đồng bộ và trạng thái | Bảo đảm đầy đủ hình thức |
| Sự kiện A2A stream | Subscribe/notify | Đẩy bất đồng bộ | Đăng ký theo vị từ có kiểu |
| Ngữ cảnh CA-MCP | Blackboard của Hayes-Roth (1985) | Bộ nhớ chung nhiều bên ghi | Mô hình nhất quán logic |
| NLIP | Nội dung tự nhiên | Thuận với LLM | Schema nội dung chặt |

Mẫu chung là giữ cấu trúc giao tiếp và dựa vào LLM nhiều hơn khi giải nghĩa nội dung.

![Contract Net · tìm tác nhân nhận việc](assets/02-fipa-acl-heritage.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/fipa-acl-heritage/code/main.py) dùng Python chuẩn để mô phỏng chuyển đổi FIPA-ACL. Nó mã hóa năm thông điệp dạng MCP hoặc A2A sang bao ACL, giải mã về cách biểu diễn mới và chạy contract net nhỏ với một manager cùng ba bên đấu giá. Các hành vi dùng gồm `cfp`, `propose`, `accept-proposal` và `reject-proposal`.

```
python3 code/main.py
```

Đầu ra cho JSON và FIPA-ACL cạnh nhau, rồi trace một vòng đấu giá. So thành phần giao thức nào được giữ qua hai cách biểu diễn.

## Áp dụng

[`outputs/skill-fipa-mapper.md`](/api/resources/ai-engineering/multi-agent-and-swarms/fipa-acl-heritage/outputs/skill-fipa-mapper.md) giúp đọc một đặc tả và tạo ánh xạ FIPA-ACL để thấy cơ chế trao đổi mới và cơ chế cũ đổi cú pháp.

## Đưa vào dự án

Dùng năm câu hỏi để review trước khi triển khai giao thức.

- Hành vi giao tiếp cơ bản của từng thông điệp là gì?
- Mã nào nối yêu cầu với phản hồi và lệnh hủy?
- Ngôn ngữ nội dung được khai báo như thế nào, chẳng hạn JSON-RPC, văn bản hoặc artifact có kiểu?
- Giao thức tương tác đã được thiết kế riêng hay ứng dụng phải xây lại contract net?
- Hệ xử lý thế nào khi hai tác nhân hiểu nội dung khác nhau?

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/fipa-acl-heritage/code/main.py). Quan sát chuyển đổi hai chiều. Xác định performative tương ứng `tools/call`, `resources/read` và tạo A2A Task.
2. Mở rộng demo Contract Net bằng hành vi `cancel` để manager rút tác vụ giữa vòng nhận giá. Lệnh hủy xử lý tình huống lỗi nào mà chỉ thử lại chưa giải quyết được?
3. Đọc mục 4.1–4.3 của [FIPA ACL Message Structure](http://www.fipa.org/specs/fipa00037/). Chọn một hành vi giao tiếp chưa nêu trong bài và mô tả cách biểu diễn tương ứng trong JSON-RPC.
4. Đọc Liu và cộng sự, arXiv:2505.02279. Liệt kê nhóm performative MCP, A2A, ACP và ANP giữ hoặc bỏ.
5. Thiết kế JSON Schema tối thiểu cho `content` của `request` trong hệ của bạn. So lợi ích và chi phí với nội dung ngôn ngữ tự nhiên.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Speech act | Hành vi ngôn ngữ | Phát ngôn thực hiện hành động theo Austin và Searle |
| FIPA | Foundation for Intelligent Physical Agents | Nhóm chuẩn hóa ACL năm 2000, thuộc IEEE Computer Society từ 2005 |
| ACL | Agent Communication Language | Bao thông điệp gồm hành vi, nội dung và metadata |
| Performative | Động từ giao tiếp | Lớp ý định, ví dụ `inform`, `request`, `propose` hay `cfp` |
| KQML | Tiền thân của FIPA | Knowledge Query and Manipulation Language (1993) |
| Ontology | Từ vựng chung có hình thức | Định nghĩa các khái niệm mà ngôn ngữ nội dung nói tới |
| SL0 / SL1 | Ngôn ngữ nội dung FIPA | Hai cấp Semantic Language |
| Contract Net | Thị trường tác vụ | Manager mời, bên đấu giá đề xuất, manager chọn |
| Interaction protocol | Mẫu tương tác | Chuỗi performative được đặc tả, như request-when hoặc subscribe/notify |

## Đọc thêm

- Khảo sát năm 2025 nối các đặc tả hiện đại với di sản FIPA. [Liu et al. — A Survey of Agent Interoperability Protocols: MCP, ACP, A2A, ANP](https://arxiv.org/html/2505.02279v1)
- Định dạng phong bì thông điệp được phê chuẩn năm 2000. [FIPA ACL Message Structure Specification (fipa00037)](http://www.fipa.org/specs/fipa00037/)
- Danh mục hành vi giao tiếp. [FIPA Communicative Act Library Specification (fipa00037)](http://www.fipa.org/specs/fipa00037/)
- Đặc tả MCP với cách gọi công cụ không giữ phiên ở mốc bản gốc dẫn, tương ứng request và query-ref. [MCP specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)
- Giao tiếp ngang hàng với mô hình giao việc và đăng ký nhận sự kiện. [A2A specification](https://a2a-protocol.org/latest/specification/)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/why-multi-agent) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/communication-protocols)
