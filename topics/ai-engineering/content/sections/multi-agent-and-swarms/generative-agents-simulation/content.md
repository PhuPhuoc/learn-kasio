---
schema: 1
id: generative-agents-simulation
legacyId: phase-16-multi-agent-and-swarms/17-generative-agents-simulation
title: Tác nhân sinh hành vi và mô phỏng nổi lên
order: 17
numLabel: "17"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 04 (Bốn thành phần), Phase 16 · 13 (Bộ nhớ chung).
summary: Park và cộng sự (UIST 2023, arXiv:2304.03442) dựng Smallville với 25
  tác nhân, mỗi tác nhân có luồng bộ nhớ, phản tư và kế hoạch theo ngày rồi theo
  bước. Isabella được giao một mục tiêu tổ chức tiệc Valentine. Các tác nhân
  khác dần nhận lời mời, điều chỉnh kế hoạch và đến tiệc mà không có điều phối
  viên trung tâm. Bỏ từng thành phần làm giảm độ thuyết phục. Các lỗi quan sát
  gồm vào cửa hàng đã đóng và nhiều tác nhân dùng cùng phòng tắm một người.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/17-generative-agents-simulation/docs/en.md
---

## Vấn đề

Một pipeline có người lập kế hoạch, coder và reviewer hợp việc ngắn có mục tiêu rõ. Nghiên cứu hành vi xã hội, mô phỏng người dùng và game cần tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* phản ứng qua thời gian từ ký ức, ưu tiên và thế giới mở. Smallville là kiến trúc tham chiếu cho cách mô phỏng này.

## Khái niệm

### Ba thành phần

**Luồng bộ nhớ.** Log chỉ nối thêm ghi quan sát, hành động, suy ngẫm và kế hoạch. Mỗi mục có thời gian, loại, mô tả tự nhiên và metadata về độ mới, độ quan trọng tự chấm 1–10 và độ liên quan cosine với truy vấn.

```
[2026-02-14 09:12:03] observation: Isabella Rodriguez asked me if I like jazz
[2026-02-14 09:14:22] reflection:   I enjoy long conversations about music
[2026-02-14 10:05:00] plan:         Attend Isabella's Valentine's Day party tonight
```

Truy xuất dùng `score = w_recency * e^(-decay * age) + w_importance * importance + w_relevance * cos_sim`. Đưa top-k vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.

**Phản tư.** Sau N ký ức hoặc sự kiện quan trọng, tạo tổng hợp bậc cao rồi ghi trở lại như một mục nhớ có thể truy xuất. Đây là cách hình thành nhận định lâu dài.

**Kế hoạch.** Chia từ ngày xuống giờ rồi hành động. Ví dụ đi làm và ăn tối với Klaus, sau đó triển khai từng phần. Khi quan sát trái với kế hoạch, sinh lại đoạn bị ảnh hưởng.

### Ablation về ba thành phần

Park và cộng sự bỏ lần lượt quan sát, phản tư hay kế hoạch. Thiếu quan sát gây hành động theo niềm tin cũ. Thiếu phản tư làm tương tác thiếu kết nối lâu dài. Thiếu kế hoạch khiến tác nhân chỉ phản ứng và mất mục tiêu. Người đánh giá cho điểm thuyết phục cao nhất khi đủ các phần.

### Tiệc Valentine hình thành từ tương tác

Isabella Rodriguez được giao mục tiêu mở tiệc ở Hobbs Cafe ngày 14/2 lúc 17 giờ. 24 tác nhân còn lại không được báo ban đầu.

1. Isabella lập kế hoạch mời.
2. Lời mời trở thành quan sát trong bộ nhớ người nhận.
3. Phản tư ghi nhận Isabella đang tổ chức tiệc.
4. Kế hoạch người nhận thêm đi dự.
5. Họ kể cho hàng xóm khác, lời mời lan dần.
6. Nhiều người tới quán lúc 17 giờ.

Hành vi toàn hệ xuất phát từ lời mời hai bên và cập nhật kế hoạch tại chỗ.

### Các kiểu lỗi đã quan sát

- **Vi phạm chuẩn không gian.** Vào cửa hàng đóng, chen cùng phòng tắm một người hoặc ăn sai chỗ. Môi trường cần biểu diễn các ràng buộc.
- **Bộ nhớ tràn.** Mô phỏng lâu làm truy xuất tốn kém. Tóm tắt và loại mục đã hết thời hạn theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*, decay mục ít quan trọng.
- **Phản tư ảo giác.** Có thể suy ra quan hệ chưa từng ghi. Yêu cầu trỏ ID ký ức gốc và kiểm lúc truy xuất.

### Quy tắc hiện thực

1. Giữ ký ức chỉ nối thêm. Sửa bằng mục mới.
2. Chấm độ quan trọng 1–10 lúc ghi và cache.
3. Xếp top-k từ điểm kết hợp để giữ bối cảnh với chi phí có biên.
4. Phản tư định kỳ, ví dụ khi tổng điểm quan trọng chưa xử lý vượt 150.
5. Chỉ lập lại đoạn kế hoạch bị quan sát mới tác động.

### Ứng dụng sau Smallville

- **Mô phỏng chính sách và thị trường.** Thử phản ứng dân số ảo nhanh, nhưng cần đo sai lệch trước khi suy ra hành vi người thật.
- **NPC game.** Tạo diễn biến chuyện từ tương tác.
- **Benchmark mô phỏng.** Đo độ thuyết phục và nhất quán qua lượt dài thay vì chỉ chấm độ đúng tác vụ.

Có thể đổi kho vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, dùng truy xuất để hỗ trợ phản tư hoặc lập kế hoạch kiểu neurosymbolic trong cùng cấu trúc ba phần.

### Ý nghĩa trong kỹ thuật đa tác nhân

Smallville chứng minh hành vi xã hội phối hợp có thể nổi lên với kiến trúc tương đối nhỏ. Các bản sao dùng mô hình mở giữ cùng hình dạng, dù mô hình nhỏ có thể giảm độ thuyết phục. Bài dùng kiểu này cho hành vi xã hội. Với thực thi có hợp đồng chặt, dùng các mẫu supervisor hoặc vai trò ở đầu phase.

![Từ luồng ký ức đến hành vi của tác nhân](assets/17-generative-agents-simulation.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/generative-agents-simulation/code/main.py) mô phỏng bằng Python chuẩn và policy kịch bản.

- `MemoryStream` lưu chỉ nối thêm, truy xuất theo độ mới, quan trọng và liên quan.
- `reflect(stream)` phản tư trên ký ức gần có điểm quan trọng cao.
- `plan(agent_state)` dựng kế hoạch ngày và giờ.
- Ca năm tác nhân, bên đầu được giao tổ chức tiệc 17 giờ. Lời mời lan qua tick.

```
python3 code/main.py
```

Trace cho biết ai nhận lời mời và cập nhật kế hoạch. Lượt nguồn đã kiểm có 5/5 tác nhân đến HobbsCafe.

## Áp dụng

[`outputs/skill-simulation-designer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/generative-agents-simulation/outputs/skill-simulation-designer.md) giúp thiết kế số tác nhân, schema bộ nhớ, nhịp phản tư, tầm kế hoạch và thước đo.

## Đưa vào dự án

- Chọn kho bền như vector DB hoặc PostgreSQL khi mở rộng.
- Log top-k ký ức dẫn tới mỗi hành động.
- Tính ngân sách theo số tác nhân, số tick và lời gọi mỗi tick. Tách số mục truy xuất khỏi số lần gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* khi ước lượng.
- Tóm tắt và dọn bộ nhớ theo chính sách lưu giữ.
- Kiểm quy tắc không gian và xã hội bằng phép kiểm riêng.

## Bài tập

1. Chạy demo và kiểm ít nhất ba tác nhân đến tiệc. Tăng lên 10 tác nhân rồi chạy lại.
2. Bỏ bước suy ngẫm, quan sát hành vi rồi đối chiếu với thí nghiệm loại bỏ thành phần trong bài báo của Park và cộng sự năm 2023.
3. Thêm mục tiêu cạnh tranh “Klaus nói chuyện nghiên cứu lúc 17 giờ”. Xem nhóm chia đôi hay theo một lịch, và điều gì quyết định.
4. Thêm giới hạn không gian cho Hobbs Cafe, tối đa bốn tác nhân. Hệ xử lý số lượng vượt giới hạn thế nào? Có lặp lại lỗi như ví dụ phòng tắm chỉ dành cho một người không?
5. Đọc mục 6 của Park và cộng sự (arXiv:2304.03442) về thực nghiệm hành vi tự phát. Chọn một hành vi demo thu nhỏ chưa tái hiện được và chỉ ra thành phần kiến trúc cần tăng cường.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Memory stream | Nhật ký tác nhân | Log chỉ nối thêm cho quan sát, hành động, suy ngẫm và kế hoạch |
| Recency | Độ mới | Điểm suy giảm theo tuổi mục |
| Importance | Độ quan trọng | Điểm 1–10 lúc ghi, lưu để dùng lại |
| Relevance | Độ liên quan | Độ tương đồng với truy vấn, thường theo embedding |
| Reflection | Phản tư | Tổng hợp từ các ký ức gần và ghi làm ký ức mới |
| Plan | Kế hoạch ngày, giờ, hành động | Cây kế hoạch có thể sửa theo quan sát |
| Smallville | Sandbox năm 2023 | Mô phỏng 25 tác nhân với hành vi tổ chức tiệc Valentine |
| Believability | Độ thuyết phục | Điểm người chấm cho hành vi có vẻ hợp lý |

## Đọc thêm

- Kiến trúc tham chiếu. [Park et al. — Generative Agents: Interactive Simulacra of Human Behavior](https://arxiv.org/abs/2304.03442)
- Nơi công bố bài báo. [UIST '23 paper page](https://dl.acm.org/doi/10.1145/3586183.3606763)
- Triển khai Python tham chiếu. [Smallville code release](https://github.com/joonspk-research/generative_agents)
- Tiền thân của kiến trúc bộ nhớ có cấu trúc. [Hayes-Roth 1985 — A Blackboard Architecture for Control](https://www.sciencedirect.com/science/article/abs/pii/0004370285900639)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/negotiation-bargaining) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/theory-of-mind-coordination)
