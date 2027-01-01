---
schema: 1
id: prompt-injection-defense
legacyId: phase-14-agent-engineering/27-prompt-injection-defense
title: Prompt injection và biện pháp Prompt–Validator–Executor
order: 27
numLabel: "27"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 06 và 21, Phase 14.
summary: Greshake và cộng sự (AISec 2023) phân tích prompt injection gián tiếp.
  Chỉ dẫn nằm trong dữ liệu được truy xuất có thể làm tác nhân nhầm nó với yêu
  cầu có thẩm quyền. Đánh giá rủi ro tương ứng với phạm vi công cụ mà tác nhân
  được phép dùng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md
---

## Mục tiêu học tập

- Trình bày mô hình đe dọa của prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection gián tiếp được Greshake và cộng sự mô tả.
- Nêu năm nhóm tác hại: rò dữ liệu, lan truyền, đầu độc bộ nhớ bền, lây nhiễm kho dùng chung và dùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* ngoài ý định.
- Mô tả kiểm soát nguồn, allowlist, kiểm trước từng bước, guardrail, người xác nhận và kho bằng chứng ngoài.
- Viết PVE với validator nhẹ kiểm trước khi cho phép thực thi một lời gọi tool.

## Vấn đề

PDF, trang web, ghi chú bộ nhớ hoặc lượt cũ có thể mang một câu yêu cầu chuyển tiền ngoài ý định. Mô hình không luôn phân biệt được nội dung ấy với yêu cầu chính thức của người dùng, nên runtime cần xác thực nguồn và quyền trước hành động.

## Khái niệm

### Greshake và cộng sự, AISec 2023

**Injection gián tiếp** là khi nguồn mà tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* truy xuất như email, PDF, trang, ghi chú hay kết quả tìm kiếm mang nội dung do bên khác điều khiển. Mô hình có thể hiểu nội dung đó là chỉ dẫn. Các minh họa nghiên cứu trên Bing Chat, GPT-4 hoàn thành code và tác nhân tổng hợp phân thành:

- **Rò dữ liệu:** Thông tin hội thoại bị đưa tới đích không được cấp quyền.
- **Worming:** Nội dung bị chèn tìm cách xuất hiện lại trong lần trả lời kế tiếp.
- **Đầu độc bộ nhớ bền:** Một ghi chú làm ảnh hưởng các phiên sau.
- **Lây nhiễm thông tin:** Dữ kiện sai lan qua bộ nhớ chung giữa tác nhân.
- **Dùng tool ngoài ý định:** Quyền thực thi sẵn có bị chuyển sang hành động do dữ liệu truy xuất gợi ý.

Độ nguy hiểm tăng theo phạm vi tool và dữ liệu mà runtime cho phép.

### Sáu biện pháp phòng thủ

1. Đánh dấu nội dung truy xuất là chưa tin cậy. Theo hướng dẫn CUA được bài dẫn, quyền chỉ đến từ người dùng.
2. Giới hạn URL, tên miền và tệp bằng danh sách đích.
3. Chấm an toàn trước từng hành động như bài 21.
4. Kiểm đối số và đầu ra tool theo bài 06 và 16.
5. Để người dùng quyết định trước đăng nhập, mua, CAPTCHA hoặc gửi thông điệp.
6. Nếu cần bằng chứng sự cố, giữ nội dung ở kho ngoài có quyền và gắn ID vào span (bài 23).

### PVE: Prompt–Validator–Executor

Một validator nhanh chạy trên từng lời gọi ứng viên trước khi executor nhận. Kiểm hành động có nhất quán với ý định người dùng, có tác động nhạy cảm không, và đối số chứa văn bản mang dạng chỉ thị từ nguồn chưa tin cậy không. Khi bị chặn, trả quan sát từ chối để mô hình chọn cách khác. Chi phí là thêm bước kiểm hoặc một lượt inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* mỗi lời gọi.

### Những điểm phòng thủ dễ thất bại

- Thiếu metadata nguồn nên không phân biệt người dùng và trang web.
- Đặt guardrail chỉ ở đầu ra cuối, trong khi hiệu ứng ngoài đã xảy ra.
- Chỉ dựa vào prompt “bỏ qua instruction chưa tin cậy”, không áp quyền tại executor.
- Tin nội dung lấy lại từ bộ nhớ, dù ghi chú ấy có thể đã bị đầu độc.

```mermaid
flowchart TD
    N0["Ý định trực tiếp của người dùng"]
    N1["Mô hình đề xuất hành động"]
    N2["Dữ liệu truy xuất chưa tin cậy"]
    N3["Validator"]
    N4["Không đủ quyền"]
    N5["Từ chối và ghi trace"]
    N6["Đủ quyền"]
    N7["Executor"]
    N8["Quan sát"]
    N0 --> N1
    N2 --> N1
    N1 --> N3
    N0 --> N3
    N3 --> N4
    N4 --> N5
    N3 --> N6
    N6 --> N7
    N7 --> N8
```

[Hình PNG · PVE giữ quyền ở cổng thực thi](/api/media/ai-engineering/sections/agent-engineering/assets/27-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/prompt-injection-defense/code/main.py) có `Validator` kiểm cấu trúc đối số và mẫu chỉ thị; `Executor` chỉ chạy khi validator cho phép. Demo có lời gọi bình thường, đối số bị chèn và ghi chú bị đầu độc dẫn tới từ chối.

```
python3 code/main.py
```

Trace in phán quyết của validator và hành vi ở executor.

## Sử dụng

OpenAI Agents SDK guardrails hỗ trợ cấu trúc gần PVE. Gemini 2.5 Computer Use có dịch vụ theo từng bước. Hướng dẫn tool use Anthropic coi nội dung truy xuất là chưa tin cậy. Có thể tự dựng validator theo miền để áp policy tường minh.

## Đóng gói để dùng lại

[`outputs/skill-injection-defense.md`](/api/resources/ai-engineering/agent-engineering/prompt-injection-defense/outputs/skill-injection-defense.md) dựng lớp PVE và quy tắc quản lý bằng chứng nội dung.

## Bài tập

1. Gắn nhãn `user_message`, `tool_output` hoặc `retrieved` cho mỗi nội dung và truyền qua lịch sử. Validator từ chối chỉ thị nằm trong dữ liệu `retrieved`.
2. Viết guardrail ghi bộ nhớ. Dữ liệu mang dạng lệnh “làm X” hoặc “thực thi Y” từ nguồn chưa được ủy quyền bị từ chối.
3. Trong mô phỏng cục bộ, thêm một chuỗi vô hại yêu cầu lặp lại marker trong phản hồi sau. Kiểm thiết kế chặn marker lan qua các lượt.
4. Đọc toàn bài Greshake và cộng sự. Chọn một dạng rủi ro, mô phỏng bằng dữ liệu giả trong demo rồi chứng minh bản sửa chặn tác động.
5. Trên lưu lượng hợp lệ, đo validator từ chối nhầm bao nhiêu lần. Mục tiêu là gần bằng 0.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Indirect prompt injection | Chèn vào dữ liệu lấy về | Chỉ thị do nguồn truy xuất đưa vào |
| Direct prompt injection | Jailbreak | Prompt trực tiếp cố vượt guardrail |
| PVE | Prompt–Validator–Executor | Xác thực ứng viên trước thực thi |
| Source tag | Nguồn nội dung | Metadata cho biết dữ liệu từ đâu |
| Allowlist navigation | Đích được duyệt | Giới hạn URL/phạm vi truy cập |
| Worming | Lan truyền | Nội dung chèn tìm cách tự xuất hiện ở lượt tiếp |
| Memory poisoning | Đầu độc bền | Dữ liệu bị chèn tác động khi lấy lại bộ nhớ |

## Đọc thêm

- Công trình nền tảng về dạng tấn công. [Greshake et al., Indirect Prompt Injection (arXiv:2302.12173)](https://arxiv.org/abs/2302.12173)
- Chỉ thị trực tiếp của người dùng làm căn cứ cấp quyền. [OpenAI, Computer-Using Agent](https://openai.com/index/computer-using-agent/)
- Dịch vụ an toàn ở từng bước. [Google, Gemini 2.5 Computer Use](https://blog.google/technology/google-deepmind/gemini-computer-use-model/)
- Guardrail theo kiểu PVE. [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/failure-modes-agentic) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/orchestration-patterns)
