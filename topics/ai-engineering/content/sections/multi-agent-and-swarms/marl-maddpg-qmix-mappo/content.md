---
schema: 1
id: marl-maddpg-qmix-mappo
legacyId: phase-16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo
title: Học tăng cường đa tác nhân — MADDPG, QMIX và MAPPO
order: 20
numLabel: "20"
durationMin: 90
type: Tìm hiểu
language: Python (thư viện chuẩn, small NumPy-free implementations)
prereq: Phase 09 (Học tăng cường ), Phase 16 · 09 (Swarm).
summary: MARL cung cấp các mẫu huấn luyện đội tác nhân. MADDPG (Lowe và cộng sự,
  NeurIPS 2017) dùng huấn luyện tập trung, thực thi phi tập trung, tức CTDE.
  Critic dùng thông tin nhiều tác nhân khi học, actor chỉ cần quan sát cục bộ
  khi chạy. QMIX (Rashid và cộng sự, ICML 2018) trộn các giá trị Q đơn điệu để
  tính hành động tối ưu cục bộ. MAPPO (Yu và cộng sự, NeurIPS 2022) dùng PPO với
  hàm giá trị tập trung và được bài xem là baseline thực dụng cho MARL hợp tác.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/20-marl-maddpg-qmix-mappo/docs/en.md
---

## Vấn đề

Một đội LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* có thể cần học khi nào nhường lượt, khi nào hành động hay gọi peer nào. Trong RL độc lập, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* khác đổi làm môi trường của mỗi bên phi dừng. Điều khiển tập trung mọi tác nhân khó mở rộng và có thể vi phạm điều kiện quan sát lúc chạy. CTDE dùng thông tin chung khi huấn luyện và đưa policy cục bộ ra thực thi.

## Khái niệm

### Các môi trường tham chiếu

- **Particle World.** Vật lý 2D đơn giản với nhiệm vụ hợp tác và cạnh tranh, môi trường gốc của MADDPG.
- **SMAC.** Vi tác chiến StarCraft có quan sát một phần, hành động rời rạc và trạng thái cho mixer trong QMIX.
- **Google Research Football, Hanabi và MPE.** Các benchmark được dùng so MAPPO.

Chọn thuật toán theo không gian hành động, kiểu quan sát và mục tiêu hợp tác.

### MADDPG (2017) — Mẫu CTDE

Actor của tác nhân i dùng `mu_i(o_i)`. Critic riêng `Q_i(x, a_1, ..., a_n)` thấy thông tin chung và mọi hành động trong huấn luyện. Policy gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* của actor nhận tín hiệu đánh giá từ critic.

```
actor update:    grad_theta_i J = E[grad_theta mu_i(o_i) * grad_a_i Q_i(x, a_1..n) at a_i=mu_i(o_i)]
critic update:   TD on Q_i(x, a_1..n) given next-state joint estimate
```

Khi triển khai, chỉ actor xử lý `o_i`. Critic tăng kích thước đầu vào theo N, nên bài gợi ý cần xấp xỉ khi tăng quá khoảng mười tác nhân.

### QMIX (2018) — Phân rã giá trị

Với nhóm hợp tác, `Q_tot` là hàm trộn đơn điệu của Q từng tác nhân.

```math
Q_{\text{tot}}(\tau, a) = f\big(Q_1(\tau_1, a_1), \ldots, Q_n(\tau_n, a_n)\big), \quad \frac{\partial f}{\partial Q_i} \ge 0
```

Tính đơn điệu bảo đảm chọn một `argmax_{a_i} Q_i` riêng cho mỗi tác nhân tạo được tổ hợp tối đa hóa giá trị chung theo biểu diễn. Mixer chỉ cần trong huấn luyện. SMAC hợp mẫu này vì có quan sát cục bộ và phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* chung.

Một số bài toán có cấu trúc thưởng đòi hy sinh lợi ích cục bộ khó biểu diễn dưới ràng buộc đơn điệu. QTRAN và QPLEX mở rộng khả năng biểu diễn.

### MAPPO (2022) — PPO với hàm giá trị tập trung

Tác nhân giữ policy cục bộ, còn hàm giá trị dùng chung hoặc riêng mỗi tác nhân được cấp trạng thái đầy đủ khi học. Yu và cộng sự so với MADDPG, QMIX và các biến thể, thấy MAPPO ngang hoặc tốt hơn trong nhiều thiết lập Particle World, SMAC, bóng đá và Hanabi, với ít tinh chỉnh và ổn định qua seed. Bài dùng MAPPO làm baseline hợp tác trước khi thử phương pháp phức tạp hơn.

### Ứng dụng vào hệ tác nhân LLM

1. **Huấn luyện bộ định tuyến.** Tác nhân điều phối chọn worker xử lý. Khi có tín hiệu thưởng đạt, dùng thông tin chung để học phân công.
2. **Vai trò hình thành.** Có thể học chính sách bổ trợ trong mô phỏng. Phân rã kiểu QMIX là một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* phối hợp nếu hợp cấu trúc thưởng.
3. **Dùng công cụ chung.** CTDE có thể phối hợp ngân sách, công cụ và quyền, rồi giới hạn từng actor ở quan sát cục bộ.

Theo bài, nhiều hệ production vẫn dùng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. MARL phù hợp hơn khi có nhiều dữ liệu tương tác, phần thưởng rõ và hạ tầng huấn luyện.

### CTDE là mẫu thiết kế cả khi chưa huấn luyện

Khi thiết kế, dùng thông tin toàn đội để xác định giao diện. Khi chạy, cấp mỗi tác nhân đúng `o_i`. Thiết kế này buộc biểu diễn trạng thái riêng tường minh và dự kiến điều kiện quan sát một phần.

### Bài toán phi dừng

Khi nhiều policy cùng học, môi trường nhìn từ một tác nhân thay đổi. MADDPG cho critic thấy hành động chung để giảm mơ hồ. QMIX học `Q_tot` trong không gian hành động chung. MAPPO dùng baseline giá trị tập trung để giảm phương sai. Các cơ chế này giúp ổn định việc học, và kết quả còn phụ thuộc dữ liệu cùng sự thay đổi policy.

Trong đội LLM, một agent hoạt động khác sau khi agent upstream đổi prompt. Có thể cập nhật prompt để xử lý nhanh, hoặc đo và huấn luyện theo CTDE khi có dữ liệu.

### Phạm vi của demo

Phase 09 bao quát huấn luyện mạng. Bài này dùng policy kịch bản để minh họa CTDE, phân rã giá trị và baseline giá trị chung mà không cập nhật gradient. PyMARL, MARLlib và RLlib multi-agent là các bước đọc tiếp tùy triển khai.

![CTDE · huấn luyện tập trung, chạy phân tán](assets/20-marl-maddpg-qmix-mappo.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/marl-maddpg-qmix-mappo/code/main.py) mô phỏng các mẫu trong lưới 4×4 hai tác nhân. `IndependentAgents` là baseline chỉ xử lý riêng. `MADDPGStyle`, `QMIXStyle` và `MAPPOStyle` minh họa phối hợp từ giá trị chung, mixer đơn điệu hoặc baseline tập trung.

```
python3 code/main.py
```

Mô tả gốc nêu một viên thưởng và mốc khoảng sáu so với 3,5 bước. Demo nguồn thực tế dùng hai viên, cho trung bình 3,21 bước với baseline và 2,73 bước với mỗi biến thể phối hợp. Các biến thể minh họa policy chứ không huấn luyện phương pháp đầy đủ.

## Áp dụng

[`outputs/skill-marl-picker.md`](/api/resources/ai-engineering/multi-agent-and-swarms/marl-maddpg-qmix-mappo/outputs/skill-marl-picker.md) chọn thuật toán theo hợp tác, cạnh tranh, độ đồng nhất, kiểu hành động, quy mô và tín hiệu thưởng.

## Đưa vào dự án

- Thử tái lập baseline MAPPO trước khi tăng độ phức tạp.
- Log quan sát và hành động theo tác nhân.
- Tách đường huấn luyện và thực thi, chỉ cấp `o_i` ở runtime.
- Kiểm đối kháng khi thiết kế phần thưởng. Tác nhân có thể tìm cách tăng điểm ngoài mục tiêu phối hợp.
- Với tác nhân LLM, đo policy prompt trước. Chỉ đầu tư huấn luyện khi có dữ liệu, thưởng và hạ tầng.

## Bài tập

1. Chạy demo, đo chênh bước tới đích của baseline và MAPPO-style. Tăng lưới lên 6×6 rồi đo.
2. Tạo biến thể cạnh tranh, hai tác nhân và một viên thưởng chỉ người đầu tiên nhận. Chọn mẫu phù hợp, xét MADDPG.
3. Đọc mục 3 MADDPG (arXiv:1706.02275). Tự viết mã giả biểu diễn đúng các ký hiệu và quy tắc cập nhật critic.
4. Đọc MAPPO (arXiv:2103.01955). Liệt kê ba lý do được tác giả đưa ra khi PPO với giá trị tập trung có kết quả tốt trước MARL off-policy.
5. Dùng CTDE để thiết kế nhóm researcher, summarizer và coder. Liệt kê thông tin chung có lúc thiết kế hoặc học nhưng không cấp lúc chạy.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| MARL | RL đa tác nhân | Học tăng cường cho nhiều tác nhân tương tác |
| CTDE | Huấn luyện tập trung, thực thi phi tập trung | Học bằng thông tin chung, chạy bằng policy cục bộ |
| MADDPG | DDPG đa tác nhân | Critic từng bên dùng quan sát và hành động chung |
| QMIX | Phân rã giá trị | Trộn đơn điệu các Q riêng trong tác vụ hợp tác |
| MAPPO | PPO đa tác nhân | PPO dùng hàm giá trị tập trung |
| Value decomposition | Phân rã giá trị liên hợp | Biểu diễn Q chung từ giá trị các tác nhân |
| Non-stationarity | Môi trường phi dừng | Môi trường mỗi tác nhân đổi khi bên khác học |
| On-policy / off-policy | Học từ hành vi hiện tại hoặc dữ liệu khác | MAPPO dùng PPO on-policy, DDPG và Q-learning off-policy |
| SMAC | StarCraft Multi-Agent Challenge | Benchmark vi tác chiến hợp tác |

## Đọc thêm

- MADDPG, NeurIPS 2017. [Lowe et al. — Multi-Agent Actor-Critic for Mixed Cooperative-Competitive Environments](https://arxiv.org/abs/1706.02275)
- QMIX, ICML 2018. [Rashid et al. — QMIX: Monotonic Value Function Factorisation for Deep Multi-Agent Reinforcement Learning](https://arxiv.org/abs/1803.11485)
- MAPPO, NeurIPS 2022. [Yu et al. — The Surprising Effectiveness of PPO in Cooperative Multi-Agent Games](https://arxiv.org/abs/2103.01955)
- Diễn giải dễ đọc về kết quả MAPPO. [BAIR blog post on MAPPO](https://bair.berkeley.edu/blog/2021/07/14/mappo/)
- StarCraft Multi-Agent Challenge. [SMAC repository](https://github.com/oxwhirl/smac)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/swarm-optimization-pso-aco) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/agent-economies)
