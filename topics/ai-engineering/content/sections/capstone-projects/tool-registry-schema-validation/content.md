---
schema: 1
id: tool-registry-schema-validation
legacyId: phase-19-capstone-projects/21-tool-registry-schema-validation
title: Sổ đăng ký công cụ với xác thực schema
order: 19
numLabel: "21"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 13 bài 01-07, Phase 14 bài 01
summary: Một công cụ mà tác nhân không thể xác thực là một công cụ mà tác nhân
  không thể gọi. Hãy xây dựng sổ đăng ký và bộ kiểm tra schema trước khi xây
  dựng công cụ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/21-tool-registry-schema-validation/docs/en.md
---

## Mục tiêu học tập
- Giữ một sổ đăng ký có kiểu ánh xạ tên công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* → schema → handler để bộ điều phối có thể hỏi một lần và tin dùng về sau.
- Cài đặt một tập con JSON Schema 2020-12 bao phủ các từ khóa mà chín mươi phần trăm lời gọi công cụ thực tế sử dụng.
- Trả về các đường dẫn lỗi có hình dạng json-pointer chính xác để mô hình có thể tự sửa trong một vòng khứ hồi.
- Từ chối việc đăng ký lại nếu không có ghi đè tường minh, vì các lần ghi đè âm thầm là cách danh mục công cụ trong sản xuất bị trôi dạt.
- Giữ bộ xác thực thuần túy (không I/O, không thời gian, không biến toàn cục) để nó có thể chạy lại trên một nhật ký phát lại.

![Sơ đồ minh họa](assets/cf-registry-validate.png)

## Vì sao sổ đăng ký đến trước công cụ

Một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* lập trình năm 2026 có nhiều công cụ được đăng ký hơn mức mô hình có thể chứa trong một cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)*. Một khung điều khiển không tầm thường sẽ đăng ký hai trăm công cụ và đưa ra từ mười đến bốn mươi công cụ ở bất kỳ lượt nào. Sổ đăng ký là nguồn sự thật cho "những công cụ nào tồn tại", "tham số của chúng có hình dạng gì" và "handler nào tôi gọi". Một khi ba câu trả lời đó được chốt cứng, phần còn lại của khung điều khiển có thể ngừng đoán mò.

Sai lầm chúng ta đang tránh là tung ra handler mà không có schema, hoặc tung ra schema mà không có xác thực. Cả hai đều phổ biến. Cả hai đều biến lớp kế tiếp (bộ điều phối ở bài học hai mươi ba) thành một trò đoán, nơi chế độ thất bại duy nhất là một stack trace từ handler.

## Một bản ghi công cụ trông như thế nào

```text
ToolRecord
  name        : str          (unique, lowercase alphanumeric and underscore segments separated by dots, e.g., snake_case.segment.case)
  description : str          (one line, shown to the model)
  schema      : dict         (JSON Schema 2020-12 subset)
  handler     : Callable     (async or sync, returns Any)
  idempotent  : bool         (dispatcher uses this for retry decisions)
  timeout_ms  : int          (override per-tool dispatcher default)
```

Schema là trường duy nhất mà bộ xác thực chạm vào. Handler là thứ không trong suốt đối với nó. Chúng ta cố ý tách chúng ra. Schema là dữ liệu. Handler là mã. Trộn chúng với nhau sẽ dụ bạn đặt logic xác thực bên trong handler, đó chính là lỗi chúng ta đang ngăn chặn.

## Tập con JSON Schema 2020-12

Đặc tả đầy đủ 2020-12 là một bài báo dài. Chúng ta cần tám từ khóa.

```text
type           string / number / integer / boolean / object / array / null
properties     map of property name -> schema
required       list of property names
enum           list of allowed primitive values
minLength      integer, applies to strings
maxLength      integer, applies to strings
pattern        ECMA-262-compatible regex, applies to strings
items          schema applied to every array element
```

Thế là đủ để bao phủ những gì một API công cụ thực sự cần. Các từ khóa chúng ta không thêm (oneOf, anyOf, allOf, $ref, điều kiện) thì hợp lệ trong schema sản xuất nhưng biến bộ xác thực thành một bộ duyệt cây có chu trình. Chúng ta đang xây một sổ đăng ký, không phải một cỗ máy JSON Schema.

## Đường dẫn lỗi kiểu json pointer

Khi xác thực thất bại, bộ xác thực trả về một danh sách lỗi. Mỗi lỗi mang một đường dẫn json-pointer vào đầu vào. Pointer là một chuỗi tên thuộc tính và chỉ số mảng có tiền tố dấu gạch chéo.

```text
{"a": {"b": [1, 2, "x"]}}
                    ^
                    /a/b/2
```

Mô hình đọc đường dẫn lỗi tốt hơn đọc các câu văn. Nếu một schema yêu cầu `args.user.email` mà mô hình truyền vào một số nguyên, lỗi phải là `/user/email` với `expected_type: string`. Mô hình sửa điều đó ở lời gọi tiếp theo mà không cần thêm một vòng ngôn ngữ tự nhiên.

## Đăng ký và ghi đè

`register(name, schema, handler, **opts)` từ chối việc đăng ký lại theo mặc định. Bên gọi phải truyền `override=True` để thay thế. Đây là vệ sinh vận hành. Hai phần của mã nguồn âm thầm đăng ký cùng một tên công cụ là kiểu lỗi mất một tuần mới tìm ra trong môi trường sản xuất.

Sổ đăng ký phơi ra ba phương thức đọc. `get(name)` trả về bản ghi hoặc ném lỗi. `validate(name, args)` trả về một `Ok` hoặc một danh sách lỗi. `names()` trả về các tên công cụ theo thứ tự đăng ký.

## Bộ xác thực là gì và không là gì

Nó là một lượt duy nhất qua cây schema, đệ quy. Nó thuần túy. Nó không gọi handler. Nó không ép kiểu (một chuỗi `"42"` không vượt qua schema number). Nó không âm thầm cắt bớt.

Nó không phải ranh giới bảo mật. Một handler độc hại vẫn có thể hành xử sai sau khi xác thực vượt qua. Bộ điều phối ở bài học hai mươi ba thêm các lớp timeout và hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))*. Sổ đăng ký thêm hình dạng.

## Hình dạng

```mermaid
flowchart TD
    code[your code]
    reg[ToolRegistry<br/>name<br/>schema<br/>handler<br/>timeout]
    out[Ok or list of errors]
    code -->|register name, schema, handler| reg
    reg -->|validate args| out
```

## Cách đọc mã

`code/main.py` định nghĩa `ToolRegistry`, `ToolRecord`, `ValidationError` và tám hàm xác thực. Bộ xác thực điều phối dựa trên `schema["type"]` (hoặc coi một schema có `enum` như kiểm tra enum không có kiểu). Mỗi hàm xác thực theo kiểu trả về hoặc một danh sách rỗng hoặc một danh sách `ValidationError`. Bộ duyệt cấp cao nhất nối các lỗi lại và thêm tiền tố đoạn đường dẫn khi nó đi xuống.

`code/tests/test_registry.py` bao phủ việc đăng ký, ghi đè, xác thực thành công, xác thực thất bại kèm đường dẫn và mọi từ khóa trong tập con.

## Đi xa hơn

Hai phần mở rộng bạn sẽ muốn sau khi bài học này hoàn tất là phân giải `$ref` dựa vào một khối định nghĩa cục bộ, và `additionalProperties: false` cho hình dạng chặt chẽ. Cả hai đều nhỏ. Cả hai đều phổ biến khi danh mục công cụ vượt quá năm mươi công cụ. Chúng tôi để chúng ra ngoài bài học để giữ tệp trong phạm vi một lần đọc.

Bài học tiếp theo (hai mươi hai) xây dựng phần vận chuyển stdio JSON-RPC đưa sổ đăng ký này ra cho một client mô hình. Bài sau nữa (hai mươi ba) bọc cả hai sau một bộ điều phối có timeout và thử lại.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/agent-harness-loop-contract) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/jsonrpc-stdio-transport)
