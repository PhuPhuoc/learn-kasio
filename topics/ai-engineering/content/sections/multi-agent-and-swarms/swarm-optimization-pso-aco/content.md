---
schema: 1
id: swarm-optimization-pso-aco
legacyId: phase-16-multi-agent-and-swarms/19-swarm-optimization-pso-aco
title: Tối ưu bầy đàn cho LLM — PSO và ACO
order: 19
numLabel: "19"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 09 (Swarm), Phase 16 · 14 (Đồng thuận và BFT).
summary: LMPSO (arXiv:2504.09247) dùng prompt làm vận tốc hạt và dùng LLM sinh
  ứng viên tiếp theo, phù hợp đầu ra có cấu trúc như biểu thức hoặc chương
  trình. Model Swarms (arXiv:2410.11163) xem mỗi mô hình chuyên gia là hạt trong
  không gian tham số. Bài dẫn mức tăng trung bình 13,3% so với 12 baseline trên
  chín tập dữ liệu với 200 mẫu. SwarmPrompt (ICAART 2025) ghép PSO và Grey Wolf
  để tối ưu prompt. AMRO-S (arXiv:2603.12933) dùng vệt pheromone để định tuyến,
  báo tăng tốc 4,7 lần, cho biết tín hiệu định tuyến và cập nhật bất đồng bộ sau
  cổng chất lượng. Bài mô phỏng hai thuật toán trên tham số sinh và định tuyến
  tác nhân.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/19-swarm-optimization-pso-aco/docs/en.md
---

## Vấn đề

Giả sử prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* đạt 62% ở eval. Chỉnh tay khó mở rộng. RL cần tín hiệu phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* và đủ rollout. Chuỗi prompt rời rạc khó đưa trực tiếp vào phép vi phân.

PSO tìm trong không gian liên tục, còn ACO tối ưu đường đi dựa trên phản hồi từ quần thể. Chúng chỉ cần hàm chấm ứng viên. Với định tuyến, ACO dùng vệt ghi agent nào làm tốt ở loại việc nào. Vệt giảm theo thời gian để hệ còn khám phá đường khác.

## Khái niệm

### Ôn PSO của Kennedy và Eberhart (1995)

Mỗi hạt có vị trí `x_i` và vận tốc `v_i` trong không gian liên tục. Mỗi vòng cập nhật như sau.

```
v_i <- w * v_i + c1 * r1 * (p_best_i - x_i) + c2 * r2 * (g_best - x_i)
x_i <- x_i + v_i
evaluate fitness(x_i)
update p_best_i if improved
update g_best if global best
```

`p_best` là vị trí tốt nhất của hạt, `g_best` là tốt nhất của bầy. `w, c1, c2` là hệ số quán tính, kinh nghiệm riêng và ảnh hưởng chung. `r1, r2` là hệ số ngẫu nhiên.

### PSO trên đầu ra LLM với LMPSO

Mỗi hạt là đầu ra ứng viên. Vận tốc được diễn tả bằng prompt sửa ứng viên theo nghiệm tốt của hạt và bầy. LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* sinh đầu ra mới. Chỉ dẫn “thực hiện thay đổi nhỏ” có thể đóng vai quán tính.

Phù hợp khi đầu ra phân tích được, cách đo tự động như chạy test hoặc kiểm biểu thức, và quần thể khoảng 10–30 để hạn chế lượt gọi. Chấm bằng con người mỗi vòng có thể làm chi phí quá cao.

### Model Swarms

Model Swarms tối ưu ở lớp tham số mô hình. Hạt là các chuyên gia và cập nhật phi gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* hướng về kết quả tốt hơn. Bài dẫn mức tăng trung bình 13,3% qua 12 baseline, chín tập và 200 mẫu. Các mô hình chuyên gia có thể chia sẻ nền tham số, giúp tìm trong vùng như adapter hoặc delta LoRA thay vì toàn không gian trọng số.

### Ôn ACO của Dorigo

Kiến mô phỏng đi trên đồ thị. Xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* chọn cạnh phụ thuộc cường độ pheromone. Đường hoàn thành có chất lượng cao nhận thêm pheromone, và giá trị suy giảm theo thời gian.

### AMRO-S — ACO cho định tuyến

Mỗi loại việc có các tuyến tới những tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* khác nhau. Tăng pheromone cho tuyến tạo kết quả đạt. Bài báo được dẫn về ba điểm:

- Trọng số từng tuyến là tín hiệu định tuyến người vận hành có thể xem.
- Chỉ cập nhật sau khi qua kiểm chất lượng và có thể cập nhật bất đồng bộ, tách đường suy luận khỏi học.
- Tăng tốc 4,7 lần trên benchmark định tuyến được nghiên cứu.

Nếu thưởng theo tốc độ đơn thuần, tác nhân trả nhanh nhưng sai có thể được chọn ngày càng nhiều. Cổng chất lượng kiểm trước khi tăng trọng số.

### Khi dùng PSO hoặc ACO

**PSO.** Chọn khi bài toán liên tục hoặc ánh xạ sang tham số như embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* prompt, trọng số LoRA hoặc tham số sinh số, với phép chấm tự động rẻ và quần thể nhỏ.

**ACO.** Hợp định tuyến hoặc chọn đường khi loại tác vụ lặp lại và cần lý do chọn tuyến quan sát được.

Chi phí cao nếu mỗi đánh giá cần người duyệt. Với không gian tổ hợp rời rạc mà PSO đang dùng không biểu diễn tốt, có thể thử giải thuật di truyền. Khi cần quyết định thời gian thực rất chặt, heuristic một lượt có thể rẻ hơn vòng hội tụ.

### Vai trò của hàm đánh giá

Gradient cần tín hiệu khả vi. Đầu ra LLM và tuyến rời rạc khó vi phân trực tiếp. Router học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)* hoặc tinh chỉnh kiểu DPO có thể làm được nhưng cần huấn luyện. PSO và ACO chỉ đòi hàm điểm, nên áp dụng được nếu chấm ứng viên hoặc tuyến đáng tin.

### Giới hạn thực hành

- **Ngân sách.** N hạt × T vòng × chi phí mỗi eval. Với 0,02 USD/lần, 20 hạt qua 50 vòng tốn khoảng 20 USD theo ví dụ.
- **Khám phá và khai thác.** Decay nhanh dễ quên đường tốt, decay chậm dễ bám nghiệm sớm. Quán tính PSO cũng tác động mức khám phá.
- **Trôi phân phối.** Sau khi landscape fitness đổi, nghiệm và vệt cũ có thể lỗi thời. Theo dõi điểm tốt nhất.

![Tìm kiếm theo bầy và định tuyến bằng pheromone](assets/19-swarm-optimization-pso-aco.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/swarm-optimization-pso-aco/code/main.py) dùng PSO trên hai tham số số của prompt, với hàm điểm mô phỏng thay LLM. Chạy 30 vòng rồi in `g_best`. Phần ACO dùng ba tác nhân, bốn loại việc và ma trận pheromone để so với định tuyến ngẫu nhiên.

```
python3 code/main.py
```

Bản gốc nêu 100 tác vụ và kỳ vọng tăng chất lượng 30–40%. Demo nguồn đã kiểm chạy 200 tác vụ và báo 0,651 so với 0,498, tăng 30,7%. Phép đo này in chất lượng và vệt cuối. Tăng tốc 4,7 lần thuộc nghiên cứu AMRO-S, không phải số đo thời gian của demo.

## Áp dụng

[`outputs/skill-swarm-optimizer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/swarm-optimization-pso-aco/outputs/skill-swarm-optimizer.md) giúp chọn PSO, ACO, giải thuật di truyền hay bộ tối ưu gradient.

## Đưa vào dự án

Bắt đầu 10–20 hạt, 20–50 vòng. Log `g_best` hoặc pheromone mỗi vòng. Chỉ học từ tuyến đã qua cổng chất lượng. Khi phân phối đổi, reset thông tin cũ hoặc tạm tăng decay. Đo chi phí mỗi vòng và so với mức tăng chất lượng.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/swarm-optimization-pso-aco/code/main.py) và quan sát đường hội tụ LMPSO. Thử với 5, 10, 20 và 50 hạt. Quy mô nào bắt đầu cho thấy thời gian hội tụ ít cải thiện?
2. Thiết kế thí nghiệm trôi đột ngột bằng cách đổi hàm điểm sau vòng 30. Đo tốc độ PSO thích nghi và xem việc đặt lại `p_best` có giúp ích không.
3. Chỉnh cổng chất lượng AMRO-S để chỉ ghi pheromone khi điểm lớn hơn 0,7. So với bản bỏ cổng trong mô phỏng.
4. Đọc LMPSO (arXiv:2504.09247). Ánh xạ «vận tốc dưới dạng prompt» trong nghiên cứu sang vận tốc số của demo. Tính chất nào được giữ và phần nào bị giản lược?
5. Đọc AMRO-S (arXiv:2603.12933). Triển khai đường suy luận nhanh tách khỏi cập nhật pheromone bất đồng bộ. Độ trễ thay đổi thế nào dưới tải kéo dài?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| PSO | Tối ưu bầy hạt | Bộ tối ưu quần thể phi gradient của Kennedy–Eberhart |
| ACO | Tối ưu đàn kiến | Tìm đường qua vệt pheromone theo mẫu Dorigo |
| LMPSO | PSO sinh bằng LLM | Vận tốc là prompt, LLM sinh ứng viên |
| Model Swarms | PSO trên tham số chuyên gia | Cập nhật trong không gian con tham số |
| AMRO-S | ACO định tuyến tác nhân | Ma trận trọng số theo loại tác vụ và agent |
| p_best / g_best | Nghiệm tốt cá thể và bầy | Nghiệm tốt đã tìm được tới hiện tại |
| Pheromone | Bộ nhớ định tuyến | Trọng số cạnh suy giảm và được củng cố từ chất lượng |
| Quality-gated update | Cập nhật qua cổng chất lượng | Chỉ tăng vệt từ lần chạy đạt |
| Catastrophic drift | Trôi phân phối mạnh | Hàm điểm đổi khiến thông tin cũ không còn phù hợp |

## Đọc thêm

- Bài báo PSO năm 1995. [Kennedy & Eberhart — Particle Swarm Optimization](https://ieeexplore.ieee.org/document/488968)
- Nền tảng ACO từ năm 1992. [Dorigo — Ant Colony Optimization](https://www.aco-metaheuristic.org/about.html)
- PSO cho đầu ra LLM có cấu trúc. [LMPSO — Language Model Particle Swarm Optimization](https://arxiv.org/abs/2504.09247)
- PSO trên không gian con của trọng số mô hình. [Model Swarms — gradient-free LLM expert optimization](https://arxiv.org/abs/2410.11163)
- Định tuyến bằng pheromone với cổng kiểm chất lượng. [AMRO-S — ant-colony multi-agent routing](https://arxiv.org/abs/2603.12933)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/theory-of-mind-coordination) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/marl-maddpg-qmix-mappo)
