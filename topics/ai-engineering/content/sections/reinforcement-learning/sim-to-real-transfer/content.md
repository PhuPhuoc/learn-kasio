---
schema: 1
id: sim-to-real-transfer
legacyId: phase-09-reinforcement-learning/11-sim-to-real-transfer
title: Chuyển chính sách từ mô phỏng sang thực tế
order: 11
numLabel: "11"
durationMin: 45
type: Lý thuyết và thực hành
language: Python
prereq: Phase 09 · Bài 08 (PPO), Phase 02 · Bài 10 (Bias /Variance)
summary: Chính sách chạy được trong mô phỏng có thể hỏng trên phần cứng vì hai
  môi trường khác nhau. Ba hướng chính để thu hẹp khoảng cách này là ngẫu nhiên
  hóa miền, thích nghi miền và nhận dạng hệ thống.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/11-sim-to-real-transfer/docs/en.md
---

## Bài toán

Huấn luyện robot thật chậm, tốn kém và có thể hư phần cứng. Robot hai chân có thể cần hàng triệu episode để học đi. Mô phỏng cho phép reset, tái lập và chạy song song. Nhưng ổ trục có ma sát khác mô hình, camera có méo ống kính, động cơ có trễ, độ rơ và bão hòa. Gió, bụi hoặc ánh sáng cũng làm quan sát khác với khi render. Chênh lệch có hệ thống giữa môi trường mô phỏng và triển khai gọi là **reality gap**.

Một chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* cần chịu được dịch chuyển phân phối. Có thể ngẫu nhiên hóa mô phỏng, tinh chỉnh bằng ít dữ liệu thật hoặc đo tham số vật lý và khớp simulator. Các pipeline kết hợp cả ba với mô phỏng song song như Isaac Sim, Isaac Lab và MuJoCo MJX.

## Khái niệm

```mermaid
flowchart TD
    D["Đo dữ liệu trên hệ thật"] --> I["Nhận dạng tham số"]
    I --> S["Bộ mô phỏng đã hiệu chỉnh"]
    S --> R["Ngẫu nhiên hóa phần chưa chắc chắn"]
    R --> T["Huấn luyện teacher"]
    T --> A["Chưng cất student"]
    D --> F["Thích nghi quan sát hoặc tinh chỉnh"]
    A --> F
    F --> V["Đánh giá ngoài phân phối"]
```

**Domain randomization (DR).** Tobin và cộng sự (2017), Peng và cộng sự (2018). Khi huấn luyện, lấy mẫu lại các tham số có thể khác trên robot thật như khối lượng, ma sát, gain PD, nhiễu cảm biến, vị trí camera, ánh sáng, texture và tiếp xúc. Policy có cơ hội học cách thích nghi với dải biến thiên. Dải có chứa điều kiện thật là điều kiện hữu ích để tổng quát, vẫn cần kiểm tra thực nghiệm.

- **Ưu điểm.** Có thể làm trước khi thu dữ liệu thật, hữu ích cho nhiều thiết bị.
- **Nhược điểm.** Dải rộng quá dễ làm policy dè dặt hoặc huấn luyện chậm.

**System identification (SI).** Khớp tham số simulator với dữ liệu thật trước khi huấn luyện. Ví dụ đo ma sát khớp rồi đưa vào mô phỏng. Mục tiêu huấn luyện chính xác hơn, đổi lại cần quyền tiếp cận phần cứng. Hiệu ứng chưa nhận dạng như vùng chết của motor vẫn có thể gây lỗi.

**Domain adaptation.** Huấn luyện trên sim rồi thích nghi với ít dữ liệu thật:

- **Real2Sim2Real.** Dùng rollout thật để học phần hiệu chỉnh $f(s,a,z)-f_{\text{sim}}(s,a)$ sau đó học trên simulator đã sửa.
- **Thích nghi quan sát.** Ánh xạ quan sát thật sang không gian đặc trưng giống sim, ví dụ bằng mạng dịch ảnh hoặc extractor học được. Bộ điều khiển phía sau có thể giữ nguyên.

**Học thông tin đặc quyền.** Ví dụ ANYmal của Miki và cộng sự (2022). Teacher trong sim biết ma sát, địa hình hoặc độ trôi IMU. Student chỉ thấy cảm biến đã có trên robot và có thể suy ra yếu tố ẩn qua lịch sử. Chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* cần biết giới hạn thông tin mà student thực sự có.

**Mô phỏng song song lớn.** Isaac Lab, MuJoCo MJX và Brax có thể chạy nhiều robot trên một GPU. Hàng nghìn môi trường với tham số khác nhau tăng tốc thu rollout và mở rộng độ phủ DR. Bài gốc nêu ví dụ PPO với 4.096 môi trường humanoid.

**Ví dụ pipeline đi bộ bốn chân.**

1. Mô phỏng song song với trọng lực, ma sát, gain động cơ và tải thay đổi.
2. Học teacher có bản đồ địa hình hoặc vận tốc thân làm thông tin đặc quyền.
3. Chưng cất student từ tín hiệu sẵn có như encoder khớp.
4. Có thể thích nghi quan sát IMU thật bằng autoencoder.
5. Đánh giá zero-shot trong ít nhất khoảng 10 điều kiện theo ví dụ của bài. Chỉ tinh chỉnh phần cứng trong phạm vi vận hành đã được kiểm tra và có lớp bảo vệ riêng.

![Bài dùng slip để đại diện khác biệt động lực. Chính sách DR gặp dải [0; 0,4]; 0,5 và 0,7 dành để thử ngoại suy.](assets/f3-reality-gap.png)

*Bài dùng slip để đại diện khác biệt động lực. Chính sách DR gặp dải [0; 0,4]; 0,5 và 0,7 dành để thử ngoại suy.*

## Tự xây dựng

Ví dụ trong bài hoàn toàn dùng GridWorld. Huấn luyện trong môi trường có xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* trượt ngẫu nhiên, rồi kiểm tra ở mức trượt chưa gặp để mô phỏng chuyển từ simulator sang phần cứng.

### Bước 1. Simulator có tham số

```python
def step(state, action, slip):
    if rng.random() < slip:
        action = random_perpendicular(action)
    ...
```

`slip` là tham số mô phỏng. Ở robot thật, các tham số tương ứng có thể là ma sát, khối lượng hoặc gain.

### Bước 2. Huấn luyện có DR

Đầu mỗi episode lấy `slip ~ Uniform[0.0, 0.4]`. Huấn luyện nhiều episode bằng Q-learning, PPO hoặc phương pháp phù hợp.

### Bước 3. Đánh giá zero-shot

Thử `slip ∈ {0.0, 0.1, 0.2, 0.3, 0.5, 0.7}`. Bốn mức đầu nằm trong miền huấn luyện. Hai mức cuối ở ngoài. Kiểm tra policy DR giữ return trong miền tốt ra sao và suy giảm thế nào ở ngoài.

### Bước 4. So với mô hình học hẹp

Huấn luyện một policy chỉ ở `slip = 0.0`. Quét các mức trượt như trên. Bài gốc dự đoán policy này suy giảm nhanh hơn. Đo chênh lệch thay vì giả định mọi mức trượt dương đều làm hỏng policy.

## Những lỗi thường gặp

- **Ngẫu nhiên hóa quá mức.** Dải `[0,0.9]` có thể làm policy né chiến lược tốt vì phải chịu nhiều nhiễu. Chọn dải gần phân phối triển khai.
- **Ngẫu nhiên hóa quá ít.** Mở dần dải bằng Automatic Domain Randomization khi policy đủ mạnh.
- **Chọn sai tham số.** Đổi sắc độ camera ít giúp nếu nguyên nhân chính là trễ motor. Đo và xác định nguyên nhân trước.
- **Rò thông tin đặc quyền.** Teacher có thể dựa vào tín hiệu student không suy ra được. Kiểm tra tính khả thi theo lịch sử quan sát.
- **Thất bại sim-to-sim.** Đánh giá trên biến thể simulator giữ riêng trước khi sang phần cứng.
- **Thiếu lớp giới hạn riêng.** Trong phương án robot của bài, giới hạn tốc độ, mô-men và góc khớp độc lập với phần policy học được.

## Ứng dụng

| Miền | Bộ công cụ được bài gốc nêu |
|---|---|
| Robot có chân | Isaac Lab, DR, teacher–student có thông tin đặc quyền. |
| Tay robot và gắp đồ | Isaac Lab, DR và thích nghi thị giác. |
| Tự hành | CARLA hoặc NVIDIA DRIVE Sim, DR rồi tinh chỉnh theo dữ liệu thật. |
| Drone thể thao | RotorS hoặc Flightmare, DR và thích nghi. |
| Thao tác vật trong lòng bàn tay | Dactyl của OpenAI với DR quy mô lớn. |
| Tay máy công nghiệp | Mô phỏng MuJoCo-Warp, SI và tinh chỉnh trên dữ liệu thật. |

Các bước chung là khớp phần mô phỏng đo được, ngẫu nhiên hóa phần bất định, học, chưng cất và xác minh trước khi đưa vào điều khiển thật.

## Sản phẩm đầu ra

Lưu mẫu lập kế hoạch sim-to-real vào `outputs/skill-sim2real-planner.md`.

```markdown
---
name: sim2real-planner
description: Lập kế hoạch sim-to-real cho robot và tác vụ, gồm DR, SI và giới hạn vận hành.
version: 1.0.0
phase: 9
lesson: 11
tags: [rl, sim2real, robotics, domain-randomization]
---

Với nền tảng robot, tác vụ và thời gian dùng phần cứng, hãy trả về:
1. Danh sách chênh lệch. Xếp theo ảnh hưởng dự kiến, gồm tiếp xúc, cảm nhận, trễ chấp hành và thị giác.
2. Tham số DR. Nêu danh sách, dải và phân phối cụ thể. Đối chiếu dải với phép đo thật.
3. Nhận dạng hệ thống. Nêu tham số cần đo và phương pháp đo.
4. Teacher/student. Nêu thông tin đặc quyền cho teacher và quan sát mà student thực sự nhận.
5. Giới hạn an toàn. Bộ giới hạn tầng thấp, nút dừng khẩn và bộ điều khiển dự phòng.
Trước triển khai, mẫu yêu cầu thử zero-shot trên biến thể mô phỏng giữ riêng, có lớp bảo vệ và kế hoạch quay lại. Đánh dấu dải DR rộng hơn ba lần biến thiên đã đo để kiểm tra nguy cơ ngẫu nhiên hóa quá mức.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/11-sim-to-real-transfer/outputs/skill-sim2real-planner.md)

## Bài tập

1. **Dễ.** Huấn luyện Q-learning trên GridWorld có `slip=0.0`. Đánh giá với $\mathrm{slip}\in\{0,0{,}1,0{,}3,0{,}5\}$. Vẽ return theo slip.
2. **Trung bình.** Lấy `slip ~ Uniform[0,0.3]` để học Q-learning có DR. Thử lại đúng dải đánh giá trên. DR giúp bao nhiêu tại mức ngoài phân phối 0,5?
3. **Khó.** Bắt đầu với slip 0,0 rồi mở dải mỗi khi đạt 90% tối ưu. Đo số bước môi trường để đạt khả năng zero-shot ở slip 0,3. So với DR dải cố định.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Reality gap | Chênh lệch giữa physics hoặc cảm biến ở sim và khi chạy thật. |
| Domain randomization | Lấy mẫu tham số sim trong quá trình học để tăng độ phủ. |
| System identification | Ước lượng tham số vật lý thật và đưa vào simulator. |
| Domain adaptation | Điều chỉnh quan sát hoặc động lực từ ít dữ liệu đích. |
| Privileged info | Ground truth mà teacher thấy còn student phải suy ra. |
| Teacher/student | Chưng cất từ policy biết nhiều thông tin sang policy chỉ nhận cảm biến khả dụng. |
| ADR | Curriculum tự mở rộng dải DR. |
| Real2Sim | Hiệu chỉnh simulator bằng dữ liệu thật, chẳng hạn học phần dư. |

## Đọc thêm

- [Tobin et al. (2017). Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World](https://arxiv.org/abs/1703.06907) · DR cho thị giác robot.  
- [Peng et al. (2018). Sim-to-Real Transfer of Robotic Control with Dynamics Randomization](https://arxiv.org/abs/1710.06537) · Ngẫu nhiên hóa động lực cho robot có chân.  
- [OpenAI et al. (2019). Solving Rubik's Cube with a Robot Hand](https://arxiv.org/abs/1910.07113) · Dactyl và ADR quy mô lớn.  
- [Miki et al. (2022). Learning robust perceptive locomotion for quadrupedal robots in the wild](https://www.science.org/doi/10.1126/scirobotics.abk2822) · Teacher–student cho ANYmal.  
- [Makoviychuk et al. (2021). Isaac Gym: High Performance GPU Based Physics Simulation for Robot Learning](https://arxiv.org/abs/2108.10470) · Isaac Gym mô phỏng song song trên GPU.  
- [Akkaya et al. (2019). Automatic Domain Randomization](https://arxiv.org/abs/1910.07113) · Curriculum ADR.  
- [Sutton & Barto (2018). Ch. 8 — Planning and Learning with Tabular Methods](http://incompleteideas.net/book/RLbook2020.pdf) · Dyna kết hợp mô hình, hoạch định và rollout.  
- [Zhao, Queralta & Westerlund (2020). Sim-to-Real Transfer in Deep Reinforcement Learning for Robotics: a Survey](https://arxiv.org/abs/2009.13303) · Tổng quan sim-to-real và benchmark.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/multi-agent-rl) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/rl-for-games)
