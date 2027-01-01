---
schema: 1
id: theory-of-mind-coordination
legacyId: phase-16-multi-agent-and-swarms/18-theory-of-mind-coordination
title: Theory of Mind và phối hợp nổi lên
order: 18
numLabel: "18"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 07 (Tranh luận), Phase 16 · 17 (Tác nhân sinh hành vi).
summary: Li và cộng sự (arXiv:2310.10701) ghi nhận tác nhân có thể suy luận niềm
  tin bậc cao trong trò chơi hợp tác bằng văn bản. Hiệu quả giảm khi phải giữ
  danh tính và niềm tin qua nhiều lượt. Riedl (arXiv:2510.05174) dùng phép đo ở
  cấp quần thể. Prompt yêu cầu mô hình hóa niềm tin của bên khác cho tín hiệu
  phân vai và bổ trợ mục tiêu rõ hơn. Hiệu quả phụ thuộc prompt và năng lực mô
  hình.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/18-theory-of-mind-coordination/docs/en.md
---

## Vấn đề

Tác nhân có thể chia việc, dự đoán nhau hoặc tránh làm trùng. Một demo có lời nhắc “hãy phối hợp” chưa đủ để chứng minh hành vi nổi lên. Theo Riedl, cần so với điều kiện đối chứng để tách tín hiệu phối hợp khỏi prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và thiên lệch chọn mẫu. Bài dựng tác nhân có trạng thái ToM đơn giản và đo ảnh hưởng trong nhiệm vụ hợp tác.

## Khái niệm

### Theory of Mind nghĩa là gì

Trong tâm lý học phát triển, khả năng phân biệt điều mình biết với điều người khác tin được dùng để minh họa nhiều mức. Với tác nhân LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*:

- **Bậc 0.** Hành động từ quan sát của mình.
- **Bậc 1.** Theo dõi niềm tin của bên khác, ví dụ Alice tin X.
- **Bậc 2.** Theo dõi niềm tin về niềm tin, ví dụ Alice tin Bob cho rằng X.

Li và cộng sự ghi nhận bậc một và hai trong trò chơi hợp tác, kém dần khi lượt chạy dài và giao tiếp không tin cậy.

### Kiểm tra Sally–Anne

Sally cất viên bi ở giỏ A rồi ra ngoài. Anne chuyển bi sang giỏ B. Khi Sally quay lại, cô ấy sẽ tìm ở đâu? Suy luận ToM bậc một chọn A vì Sally chưa quan sát việc chuyển. Mô hình thời GPT-4 thường xử lý được dạng nêu thẳng, dễ sai hơn khi câu chuyện dài, nhiều đổi chỗ hoặc câu hỏi gián tiếp.

### Phép đo phối hợp của Riedl

Riedl dùng N tác nhân với mục tiêu chung và nhiều điều kiện prompt. Đo ba mặt:

1. **Phân vai gắn danh tính.** Vai trò của cùng một tác nhân có ổn định theo thời gian?
2. **Bổ trợ theo mục tiêu.** Các bên chọn phần việc khác nhau hay trùng nhau?
3. **Hiệp lực bậc cao.** Nhóm đạt kết quả mà các nhóm con không đạt, theo phép đo thống kê.

Điều kiện prompt ToM cho tín hiệu ở cả ba phép đo trong thiết lập báo cáo. Mô hình năng lực vừa gần mốc ngẫu nhiên khi thiếu prompt. Mô hình lớn có thể phối hợp một phần mà không cần prompt rõ, với hiệu ứng nhỏ hơn.

### Ảo giác về phối hợp

Prompt đã mô tả sẵn cách chia việc có thể làm kết quả trông như tự tổ chức. Quan sát viên dễ chú ý mẫu họ mong đợi và có thể chọn riêng lượt thành công. Dùng đối chứng, số đo và log các ca thất bại khi tuyên bố phối hợp nổi lên.

### Tác nhân ToM tối thiểu

```
agent state:
  own_beliefs:    {facts the agent believes}
  other_models:   {other_agent_id -> {beliefs_the_agent_attributes_to_them}}
  actions_last_N: [history of others' actions]

observation update:
  - update own_beliefs from direct observation
  - update other_models[agent_id] from their action + prior beliefs
action selection:
  - enumerate candidate actions
  - for each, predict what each other agent will do next given their modeled beliefs
  - pick action that maximizes joint outcome under those predictions
```

`other_models` lưu niềm tin gán cho tác nhân khác. Bậc một lưu một lớp. Bậc hai mở thêm điều tác nhân i nghĩ tác nhân j đang tin. Tác nhân cập nhật mô hình từ quan sát hành động và chọn việc đem lại kết quả chung tốt theo dự báo.

### Vì sao tác vụ dài làm khó

Giới hạn ngữ cảnh làm mất liên kết ai tin gì. Ảo giác thêm niềm tin chưa có căn cứ. Hệ có thể tích lũy lỗi “tôi nghĩ họ nghĩ X”. Giảm rủi ro bằng trạng thái có cấu trúc `{agent_id: belief_list}` trong prompt, giảm số lần suy luận lồng mỗi lượt, hoặc lưu trạng thái ngoài LLM và chỉ nạp mục có liên quan.

### Giới hạn khi đưa vào hệ thực

- **Có đối kháng.** Mô hình niềm tin có thể bị kéo lệch khi bên kia phát tín hiệu sai. Dùng bằng chứng độc lập và giới hạn quyền.
- **Nhóm không đồng nhất.** Mô hình niềm tin hợp với một đối tác có thể không khớp bên khác.
- **Việc cần sự thật.** Đối chiếu dữ kiện trực tiếp khi có nguồn chuẩn.

### Phối hợp đo được

1. **Bổ trợ theo thời gian.** Các bên bao phủ phần việc khác nhau ra sao?
2. **Dự đoán đúng.** A ở lượt T+1 có chọn dựa trên dự đoán đúng về hành động của B ở T+2?
3. **Sửa cập nhật.** Sau khi hiểu sai B ở T, A có chỉnh lại trước T+2?

Log theo lượt giúp kiểm cả ba tín hiệu.

![Bậc ToM và cách kiểm tra phối hợp](assets/18-theory-of-mind-coordination.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/theory-of-mind-coordination/code/main.py) tạo `ToMAgent` với niềm tin của mình và của bên khác. Ba agent thu ba token ở ba hộp, chỉ quan sát hành động. So `zeroth_order` với `first_order` trên 200 ca, đo tỷ lệ hoàn tất, trùng việc và lượt làm.

```
python3 code/main.py
```

Bản gốc dự kiến hoàn tất khoảng 60% so 95%. Demo nguồn đã kiểm cho cả hai 200/200 trong giới hạn 10 lượt. Với tín hiệu sở thích trước lượt đầu trong ca bậc một, số trùng trung bình từ 0,96 xuống 0 và lượt từ 1,85 xuống 1,00. Kết quả cho thấy khác biệt ở thời gian và việc làm trùng trong mô phỏng này.

## Áp dụng

[`outputs/skill-tom-auditor.md`](/api/resources/ai-engineering/multi-agent-and-swarms/theory-of-mind-coordination/outputs/skill-tom-auditor.md) kiểm tuyên bố phối hợp nổi lên qua prompt đối chứng, ý nghĩa thống kê và mức bổ trợ đo được.

## Đưa vào dự án

- So với đối chứng bỏ prompt phối hợp.
- Đặt trước thước đo và dùng kiểm định thích hợp, ví dụ ngưỡng `p < 0.05` trong thiết kế được nêu.
- Đo độ trùng hành động qua từng lượt cùng tỷ lệ thành công.
- Log trạng thái ToM khi phối hợp thất bại.
- Báo năng lực mô hình và ca hiệu ứng biến mất với mô hình nhỏ.

## Bài tập

1. Chạy demo, ghi số trùng trung bình và lượt hoàn tất. Tăng lên năm tác nhân và năm hộp rồi xem chênh lệch còn không.
2. Cài ToM bậc hai, với A mô hình hóa điều B nghĩ về C. Xác định nhóm bài cải thiện so với bậc một.
3. Mô phỏng ảo giác trong trạng thái ToM bằng cách đảo ngẫu nhiên một niềm tin mỗi lượt. Đo mức suy giảm của ToM bậc một.
4. Đọc Li và cộng sự (arXiv:2310.10701). Tái tạo phép thử suy giảm dài hạn bằng cách tăng thời lượng từ 10 lên 30 lượt, rồi đo hiệu quả ToM bậc một.
5. Đọc Riedl năm 2025 (arXiv:2510.05174). Tính thống kê hiệp lực bậc cao trên log mô phỏng và kiểm tra tín hiệu khi bỏ điều kiện prompt ToM.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Theory of Mind | Mô hình hóa niềm tin của bên khác | Mức suy luận từ bậc 0, bậc 1 tới bậc 2 trở lên |
| Sally–Anne test | Kiểm tra niềm tin sai | Xác định bên khác sẽ tìm theo thông tin nào |
| First-order ToM | A tin X | Mô hình hóa một lớp niềm tin |
| Second-order ToM | A tin B tin X | Mô hình hóa đệ quy thêm một lớp |
| Identity-linked differentiation | Phân vai ổn định | Vai trò gắn với danh tính theo thời gian |
| Goal-directed complementarity | Bổ trợ theo mục tiêu | Các bên chọn phần việc khác để cùng hoàn thành |
| Higher-order synergy | Hiệp lực bậc cao | Phép đo đóng góp của toàn nhóm vượt các nhóm con |
| Coordination illusion | Ảo giác phối hợp | Có vẻ phối hợp qua prompt mà chưa có tín hiệu đo được |

## Đọc thêm

- ToM tự phát trong trò chơi hợp tác và giới hạn dài hạn. [Li et al. — Theory of Mind for Multi-Agent Collaboration via Large Language Models](https://arxiv.org/abs/2310.10701)
- Đo ở quy mô quần thể với prompt ToM là điều kiện quyết định. [Riedl — Emergent Coordination in Multi-Agent Language Models](https://arxiv.org/abs/2510.05174)
- Nguồn gốc khái niệm ToM năm 1978. [Premack & Woodruff — Does the chimpanzee have a theory of mind?](https://doi.org/10.1017/S0140525X00076512)
- [Baron-Cohen, Leslie, Frith — Does the autistic child have a theory of mind?](https://doi.org/10.1016/0010-0277(85)90022-8)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/generative-agents-simulation) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/swarm-optimization-pso-aco)
