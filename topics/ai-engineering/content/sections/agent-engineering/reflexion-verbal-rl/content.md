---
schema: 1
id: reflexion-verbal-rl
legacyId: phase-14-agent-engineering/03-reflexion-verbal-rl
title: "Reflexion: học tăng cường bằng ngôn ngữ"
order: 3
numLabel: "03"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 02, Phase 14.
summary: Học tăng cường dựa trên gradient có thể cần hàng nghìn lượt thử và cụm
  GPU để sửa một kiểu lỗi. Reflexion (Shinn và cộng sự, NeurIPS 2023) lưu bản tự
  rút kinh nghiệm bằng ngôn ngữ sau mỗi lượt thất bại vào bộ nhớ tình tiết, rồi
  dùng nó cho lượt sau. Letta sleep-time compute, các ghi nhớ CLAUDE.md và
  pro-workflow learn-rule dùng cơ chế tương tự.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/03-reflexion-verbal-rl/docs/en.md
---

## Mục tiêu học tập

- Nêu ba thành phần Actor, Evaluator và Self-Reflector, cùng vai trò của bộ nhớ tình tiết.
- Viết vòng lặp Reflexion bằng thư viện chuẩn với đánh giá nhị phân, bộ đệm phản tư và các lượt thử mới.
- Chọn phản hồi định lượng, heuristic hay tự đánh giá theo tác vụ.
- Giải thích vì sao ghi lại bài học bằng ngôn ngữ sửa được một số lỗi mà RL dựa gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* cần nhiều lượt hơn.

## Vấn đề

Khi tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thất bại, RL thông thường chạy thêm nhiều thử nghiệm, tính gradient rồi cập nhật trọng số. Quá trình này tốn thời gian và chi phí. Hầu hết tác nhân triển khai không có ngân sách huấn luyện lại cho mỗi lỗi.

Reflexion (arXiv:2303.11366) thử để tác nhân tự phân tích nguyên nhân, lưu phần phân tích thành ngôn ngữ tự nhiên và đưa vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* lần sau. Trọng số không thay đổi. Trong bài báo, phương pháp vượt ReAct và các baseline không fine-tune trên ALFWorld, cải thiện so với ReAct trên HotpotQA và đạt kết quả dẫn đầu vào thời điểm đó ở sinh code HumanEval/MBPP, không cần bước gradient.

## Khái niệm

### Ba thành phần

```
Actor         : generates a trajectory (ReAct-style loop)
Evaluator     : scores the trajectory — binary, heuristic, or self-eval
Self-Reflector: writes a natural-language reflection on the failure
```

Vòng lặp còn có một cấu trúc dữ liệu:

```
Episodic memory: list of prior reflections, prepended to the next trial's prompt
```

Actor tạo quỹ đạo trong một lượt. Evaluator chấm. Khi điểm thấp, Self-Reflector viết chẩn đoán cụ thể, ví dụ chọn nhầm công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* vì đọc nhầm câu hỏi về X thành câu hỏi về Y. Bản phản tư vào bộ nhớ tình tiết. Lượt sau khởi chạy lại và đọc phần ghi nhớ đó.

### Ba kiểu bộ đánh giá

1. **Định lượng:** Tín hiệu ngoài, ví dụ ALFWorld thành công/thất bại hoặc test HumanEval đạt/trượt. Đơn giản, tín hiệu rõ.
2. **Heuristic:** Dùng dấu hiệu đã định như lặp hành động hai lần là mắc kẹt, hay quỹ đạo vượt 50 bước là kém hiệu quả.
3. **Tự đánh giá:** LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chấm quỹ đạo của chính mình khi thiếu ground truth. Tín hiệu yếu hơn, nên kết hợp kiểm chứng dựa trên công cụ như CRITIC (bài 05).

Thiết kế thường phối hợp cả ba: dùng điểm ngoài khi có, tự đánh giá khi thiếu chuẩn và heuristic để giới hạn hành vi.

### Vì sao áp dụng được rộng rãi

Reflexion đặt tên cho một cấu trúc thường gặp ở tác nhân tự sửa lỗi:

- Letta sleep-time compute (bài 08) dùng tác nhân riêng xem lại hội thoại và ghi khối bộ nhớ.
- CLAUDE.md hoặc cơ chế lưu bộ nhớ của Claude Code giữ bài học để đưa vào phiên sau.
- `/learn-rule` của pro-workflow chuyển điều chỉnh thành quy tắc rõ ràng.
- Nút reflection của LangGraph chấm đầu ra rồi định tuyến sang bước sửa khi cần.

Ngôn ngữ tự nhiên mang được thông tin về lỗi và cách sửa giữa các lần chạy.

### Khi nào có tác dụng

Reflexion có ích khi tín hiệu lỗi rõ như test trượt, công cụ báo lỗi hoặc câu trả lời sai, nhóm tác vụ tái hiện được và ngân sách hành động còn đủ để thay đổi quỹ đạo. Cơ chế ít giá trị khi đã thành công ở lượt đầu, lỗi nằm ngoài tác nhân như mạng hay công cụ hỏng, hoặc phản tư diễn giải quá mức một lần lỗi ngẫu nhiên rồi biến thành quy tắc.

Bộ nhớ cũ dần khi lưu nhiều phản tư sai hoặc lỗi thời và chạy lại chậm hơn. Có thể nén định kỳ, đặt TTL hoặc dùng tác nhân dọn bộ nhớ khi rảnh như Letta.

```mermaid
flowchart TD
    N0["Tác vụ"]
    N1["Actor"]
    N2["Quỹ đạo"]
    N3["Evaluator"]
    N4["Đạt"]
    N5["Trả kết quả"]
    N6["Trượt"]
    N7["Self-Reflector"]
    N8["Bộ nhớ tình tiết"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N3 --> N6
    N6 --> N7
    N7 --> N8
    N8 --> N1
```

[Hình PNG · Reflexion qua các lượt thử độc lập](/api/media/ai-engineering/sections/agent-engineering/assets/03-02.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/reflexion-verbal-rl/code/main.py) dùng bài toán tìm ba số có tổng bằng mục tiêu. Actor sinh bộ số, Evaluator kiểm tra tổng và Self-Reflector viết một dòng giải thích lỗi, lưu cho lần sau.

- `Actor` là kịch bản cải thiện khi đọc phản tư.
- `Evaluator.binary()` trả đạt/trượt theo tổng.
- `SelfReflector` viết chẩn đoán một dòng.
- `EpisodicMemory` là danh sách giới hạn với cơ chế TTL.

```
python3 code/main.py
```

Lượt 1 thất bại và lưu phản tư. Lượt 2 đọc phản tư, có cải thiện nhưng vẫn chưa đạt. Lượt 3 thành công. Khi tắt phản tư, baseline lặp lại câu trả lời đầu tiên.

## Sử dụng

LangGraph hỗ trợ mẫu nút phản tư. `/memory` của Claude Code và `/learn-rule` của pro-workflow đưa bộ đệm ra Markdown. Letta chạy Self-Reflector trong thời gian rảnh để giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* của tác nhân chính. OpenAI Agents SDK cho ghép một Guardrail tùy chỉnh chấm quỹ đạo với `Session` bộ nhớ tồn tại qua nhiều lượt.

## Đóng gói để dùng lại

[`outputs/skill-reflexion-buffer.md`](/api/resources/ai-engineering/agent-engineering/reflexion-verbal-rl/outputs/skill-reflexion-buffer.md) tạo và duy trì bộ đệm phản tư, có ghi nhận, TTL và khử lặp. Với một nhóm tác vụ và một lỗi, đầu ra nêu điều chỉnh cụ thể hữu ích cho lượt sau.

## Bài tập

1. Thay đánh giá nhị phân bằng hàm trả khoảng cách tới mục tiêu. Hệ thống hội tụ nhanh hơn không?
2. Đặt TTL phản tư là 10 lượt. Sau mốc đó, dữ liệu cũ có lợi hay cản trở?
3. Thêm heuristic báo mắc kẹt nếu lặp cùng hành động. Self-Reflector phản ứng thế nào?
4. Dùng Actor cố tình bỏ qua phản tư. Cần sửa prompt tối thiểu thế nào để Actor chú ý?
5. Đọc mục 4 của bài Reflexion về ALFWorld. Giải thích cải thiện tỷ lệ thành công 130% ở mức khái niệm và khác biệt quan trọng với ReAct thường.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| Reflexion | Tự sửa | Actor, Evaluator, Self-Reflector và bộ nhớ tình tiết |
| Verbal reinforcement | Học không cần gradient | Gắn phản tư ngôn ngữ tự nhiên vào prompt lượt sau |
| Episodic memory | Ghi chú theo tác vụ | Bộ đệm giới hạn các phản tư về một nhóm tác vụ |
| Scalar evaluator | Tín hiệu thành công | Đạt/trượt hoặc điểm số từ ground truth |
| Heuristic evaluator | Phát hiện theo mẫu | Dấu hiệu định trước như lặp hoặc quá số bước |
| Self-evaluator | LLM tự chấm | Phương án tín hiệu yếu khi thiếu chuẩn, có thể phối hợp tool |
| Memory rot | Phản tư lỗi thời | Dữ liệu cũ tích lũy, giảm bằng nén hoặc TTL |
| Sleep-time reflection | Phản tư bất đồng bộ | Chạy ngoài luồng chính để giữ độ trễ thấp |

## Đọc thêm

- Bài báo nền tảng của Reflexion. [Shinn et al., Reflexion: Language Agents with Verbal Reinforcement Learning (arXiv:2303.11366)](https://arxiv.org/abs/2303.11366)
- Phản tư bất đồng bộ ở production. [Letta, Sleep-time Compute](https://www.letta.com/blog/sleep-time-compute)
- Quản lý bộ đệm tình tiết trong ngữ cảnh. [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Mẫu node phản tư. [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/rewoo-plan-and-execute) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/tree-of-thoughts-lats)
