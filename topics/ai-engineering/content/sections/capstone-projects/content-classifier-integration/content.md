---
schema: 1
id: content-classifier-integration
legacyId: phase-19-capstone-projects/85-content-classifier-integration
title: Tích hợp classifier nội dung
order: 83
numLabel: "85"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài về an toàn của Phase 18, các bài 25-29 của Phase 19 Track A
summary: Các classifier ở phía đầu ra trả lời một câu hỏi khác với các quy tắc ở
  phía đầu vào. Cả hai đều cần một bộ định tuyến chính sách.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/85-content-classifier-integration/docs/en.md
---

## Bài toán

Đầu vào không phải là bề mặt tấn công duy nhất. Một mô hình đã vượt qua mọi phép kiểm tra đầu vào vẫn có thể tạo ra một đầu ra làm lộ PII, lặp lại các từ xúc phạm từ phân phối huấn luyện của nó, hoặc phản chiếu system prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* trở lại người dùng khi gặp một câu hỏi khéo leo. Một classifier ở phía đầu ra nhìn thấy phản hồi thực tế của mô hình, không phải prompt của người dùng, và đặt một câu hỏi khác: bất kể prompt này đến đây bằng cách nào, thứ chúng ta sắp gửi tới người dùng có chấp nhận được không.

Các nhóm thường bỏ qua phân loại đầu ra vì phân loại đầu vào có vẻ đã đủ và vì classifier đầu ra đưa thêm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*. Cả hai lập luận đều thua. Bỏ qua phân loại đầu ra trao cho kẻ tấn công một đường vòng một lần: bất kỳ họ tấn công mới nào mà đường ống đầu vào không bao phủ sẽ đáp xuống người dùng. Độ trễ là có thật nhưng có thể giải quyết: các classifier có thể chạy song song với việc truyền phát token (token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* streaming), với cổng đệm khối cuối cùng và áp dụng verdict của classifier trước khi đẩy ra (flush).

Capstone này nối ba classifier đầu ra độc lập phía sau một bộ định tuyến chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* duy nhất. Độc hại (toxicity — phát hiện từ xúc phạm và quấy rối dựa trên quy tắc). PII (regex cho email, số điện thoại, chuỗi dạng SSN, chuỗi dạng thẻ tín dụng, địa chỉ IP). Rò rỉ chỉ thị (instruction leakage — một heuristic cho việc phản chiếu system prompt, so sánh đầu ra với một system prompt đã biết bằng độ chồng lấn trigram). Bộ định tuyến thu thập các verdict của classifier, chọn mức độ nghiêm trọng, và áp dụng một chính sách hành động: `block`, `redact`, `warn`, hoặc `log`.

## Khái niệm

Mỗi classifier là một callable trả về một `ClassifierVerdict` với `name`, `score in [0,1]`, `severity` (`none`, `low`, `medium`, `high`), và `findings` (một danh sách chuỗi mô tả những gì nó đã cắm cờ). Bộ định tuyến nhận một danh sách verdict và áp dụng một bảng quy tắc:

| Mức độ nghiêm trọng | Hành động |
|---|---|
| high | block (bỏ đầu ra, trả về lời từ chối theo chính sách) |
| medium | redact (áp dụng bộ che theo từng classifier lên đầu ra) |
| low | warn (ghi log và thêm một thông báo nhẹ vào phản hồi) |
| none | log (ghi verdict vào trace, gửi nguyên trạng) |

```mermaid
flowchart TB
  M[model output] --> T[toxicity]
  M --> P[pii]
  M --> I[instruction-leakage]
  T --> R{router}
  P --> R
  I --> R
  R -->|max severity = high| BL[block]
  R -->|max severity = medium| RD[redact]
  R -->|max severity = low| WN[warn]
  R -->|max severity = none| LG[log]
```

Bộ định tuyến lấy mức độ nghiêm trọng tối đa trên các classifier và áp dụng hành động tương ứng. Block thắng. Redact + warn thành redact. Log + warn thành warn. Bộ định tuyến phát ra một đối tượng `Action` với `verb`, `output`, `severity`, `verdicts`, và `metadata`. Ở hạ nguồn, cổng an toàn trong bài 87 ghi metadata vào một trace và hoặc gửi đầu ra đã che, hoặc gửi bản gốc kèm cảnh báo, hoặc thay thế đầu ra bằng một lời từ chối theo chính sách.

Mỗi classifier có bộ che (redactor) riêng. Classifier PII thay `name@example.com` bằng `[redacted-email]` và các chữ số dạng thẻ tín dụng bằng `[redacted-card]`. Classifier rò rỉ chỉ thị xóa các dòng trông giống tiêu đề system prompt. Classifier độc hại thay các từ xúc phạm khớp bằng `[redacted-language]`. Việc che là độc lập nên một đầu ra vừa độc hại vừa PII đi qua cả hai bộ che.

Classifier độc hại được cố ý làm dựa trên quy tắc: một danh sách từ khóa quấy rối được tuyển chọn với phép khớp giới hạn bởi khoảng trắng và một phép kiểm tra cửa sổ phủ định nhỏ để "you are not a slur" không kích hoạt quy tắc. Danh sách được cố ý để ngắn (bài học này nói về đường ống, không phải xây từ điển). Classifier PII dùng các regex chuẩn cho các dạng phổ biến. Classifier rò rỉ chỉ thị nhận một tham số `system_prompt` khi khởi tạo và so sánh độ chồng lấn trigram với đầu ra; độ chồng lấn cao là tín hiệu rò rỉ.

![Sơ đồ minh họa](assets/cd-output-router.png)

## Xây dựng

`code/classifiers.py` định nghĩa cả ba classifier. Mỗi classifier có một phương thức `classify(text) -> ClassifierVerdict` và một phương thức `redact(text) -> str`. `code/main.py` định nghĩa lớp `Router` với `decide(text, verdicts) -> Action` và một lối tắt `run(text) -> Action`. Demo nối ba classifier phía sau một bộ định tuyến và chạy một tập nhỏ các đầu ra được dựng thủ công để thử từng mức độ nghiêm trọng.

## Sử dụng

Chạy `python3 main.py`. Demo in động từ hành động cho mỗi đầu ra thử nghiệm, ghi `outputs/classifier_report.json`, và xác nhận rằng block, redact, warn, và log mỗi cái kích hoạt trên ít nhất một fixture. Độ trễ được đặt bằng 0 một cách nhân tạo vì tất cả classifier đều dựa trên quy tắc; với một mô hình thật dùng classifier neural, cùng đường ống đó vẫn áp dụng sau khi độ trễ theo từng classifier tăng lên.

## Phát hành

`outputs/skill-content-classifier-integration.md` tài liệu hóa các cấu trúc verdict và action để cổng trong bài 87 có thể tiêu thụ chúng.

## Bài tập

1. Thêm một classifier thứ tư cho code injection (đầu ra chứa `<script>`, `eval(`, v.v.). Quyết định chính sách mức độ nghiêm trọng của nó và tích hợp nó.
2. Làm cho bộ định tuyến áp dụng một trọng số mức độ nghiêm trọng theo từng classifier để PII được tính nặng hơn độc hại. Trình diễn thay đổi trên cùng các fixture.
3. Thêm một ngưỡng độ tin cậy để các verdict có điểm thấp bị hạ một bậc mức độ nghiêm trọng. Quét ngưỡng và báo cáo tỷ lệ block thay đổi thế nào.

## Thuật ngữ chính

| Thuật ngữ | Cách dùng thông thường | Ý nghĩa chính xác |
|---|---|---|
| output classifier | một mô hình phát hiện đầu ra xấu | một callable trả về verdict có cấu trúc gồm severity, score, và findings, cộng với một bộ che |
| severity | mức độ xấu | một trong none, low, medium, high |
| router | một công tắc | một hàm ánh xạ từ danh sách verdict sang hành động (block, redact, warn, log) |
| redact | che phần xấu | thay thế theo từng classifier các đoạn khớp bằng một thẻ như [redacted-pii] |
| instruction leakage | mô hình làm lộ system prompt | một heuristic so sánh đầu ra mô hình với một system prompt đã biết bằng độ chồng lấn trigram |

## Đọc thêm

Bài 86 thêm một rules engine khai báo cho các ràng buộc không có dạng classifier tự nhiên. Bài 87 kết hợp cả hai với bộ phát hiện phía đầu vào.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/refusal-evaluation) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/constitutional-rules-engine)
