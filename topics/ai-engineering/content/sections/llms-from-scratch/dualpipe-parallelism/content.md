---
schema: 1
id: dualpipe-parallelism
legacyId: phase-10-llms-from-scratch/19-dualpipe-parallelism
title: Song song hóa DualPipe
order: 19
numLabel: "19"
durationMin: 60
type: Learn
language: Python (stdlib, bộ mô phỏng lịch trình)
prereq: Phase 10 · 05 (huấn luyện phân tán, FSDP, DeepSpeed), Phase 10 · 14
  (kiến trúc mô hình mở và MoE)
summary: DeepSeek-V3 được huấn luyện trên 2.048 GPU H800 với các chuyên gia MoE
  nằm rải rác khắp các node. Chi phí giao tiếp all-to-all của chuyên gia liên
  node là 1 GPU-giờ truyền thông cho mỗi 1 GPU-giờ tính toán. GPU bị rảnh một
  nửa thời gian. DualPipe (DeepSeek, tháng 12/2024) là một pipeline hai chiều
  chồng lấp tính toán forward và backward với các giao tiếp all-to-all mà chúng
  kích hoạt. Bong bóng giảm, thông lượng tăng, và việc giữ hai bản sao tham số
  mô hình (phần "dual" tạo nên tên gọi) trở nên rẻ khi Song song hóa chuyên gia
  (Expert Parallelism) vốn đã trải các chuyên gia khắp các rank. Bài học này là
  một hướng dẫn kiểu Learn về những gì DualPipe thực sự làm và vì sao phiên bản
  cải tiến DualPipeV của Sea AI Lab loại bỏ chi phí tham số gấp 2 lần đổi lấy
  một bong bóng chỉ chặt hơn chút ít.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/19-dualpipe-parallelism/docs/en.md
---

## Mục tiêu học tập

- Gọi tên bốn thành phần của một khối forward-backward trong DualPipe và lý do mỗi thành phần có cửa sổ chồng lấp riêng.
- Giải thích bài toán bong bóng pipeline ở quy mô lớn, và "không có bong bóng" nghĩa là gì trong thực tế so với trên danh nghĩa tiếp thị.
- Truy vết lịch trình DualPipe bằng tay cho 8 rank PP và 16 micro-batch và xác nhận các luồng forward và ngược chiều lấp đầy các khe rảnh của nhau.
- Nêu đánh đổi của DualPipeV (Sea AI Lab, 2025): loại bỏ việc nhân bản tham số gấp 2 lần với cái giá là bong bóng lớn hơn một chút khi Song song hóa chuyên gia không hoạt động.

## Bài toán

Huấn luyện một mô hình MoE 671B trên 2k GPU H800 gặp phải ba nút thắt cộng dồn:

1. **Áp lực bộ nhớ.** Mỗi GPU giữ một phần mô hình. Bộ nhớ kích hoạt ở độ dài chuỗi 8k qua 61 lớp với 128 head là rất lớn.
2. **Bong bóng pipeline.** Song song hóa pipeline truyền thống (GPipe, 1F1B) để GPU rảnh trong lúc chờ đầu vào hoặc gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* của tầng nó phụ trách. Với 8 tầng, khoảng 12% thời gian GPU có thể là bong bóng ngay cả khi lập lịch 1F1B.
3. **All-to-all liên node.** MoE với song song hóa chuyên gia rải các chuyên gia khắp các node. Mỗi lượt forward kích hoạt một all-to-all để phân phối token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* tới chuyên gia của chúng, và một lượt khác để kết hợp. Ở 2k GPU, điều này dễ dàng thành tỉ lệ tính toán-truyền thông 1:1.

Mỗi vấn đề có giải pháp riêng: gradient checkpointing cho bộ nhớ, Zero Bubble (Sea AI Lab, 2023) cho bong bóng pipeline, kernel truyền thông song song hóa chuyên gia cho all-to-all. Điều DualPipe làm là khiến chúng phối hợp với nhau. Lịch trình này chồng lấp tính toán và truyền thông trong cùng một khối forward-backward, đưa micro-batch từ cả hai đầu pipeline vào đồng thời, và dùng lịch trình thu được để giấu all-to-all trong các cửa sổ tính toán.

Kết quả được báo cáo: gần như loại bỏ bong bóng pipeline, hiệu suất GPU trên 95% trong lượt huấn luyện 14,8 nghìn tỷ token của DeepSeek-V3.

## Khái niệm

### Ôn lại song song hóa pipeline

Chia một mô hình N lớp cho P thiết bị. Thiết bị `i` giữ các lớp `i * N/P .. (i+1) * N/P - 1`. Một micro-batch đi forward qua các thiết bị từ 0 tới P-1, rồi backward từ P-1 về 0. Mỗi thiết bị chỉ có thể bắt đầu tầng forward của mình khi thiết bị trước gửi đầu ra, và chỉ có thể bắt đầu backward khi thiết bị phía sau gửi gradient ngược lên.

GPipe (Huang và cộng sự, 2019) lập lịch từng micro-batch một, lãng phí phần lớn thời gian GPU. 1F1B (Narayanan và cộng sự, 2021) xen kẽ các lượt forward và backward cho nhiều micro-batch. Zero Bubble (Qi và cộng sự, 2023) tách lượt backward thành hai phần — backward cho đầu vào (B) và backward cho trọng số (W) — và lập lịch chúng để lấp đầy bong bóng. Sau Zero Bubble, pipeline gần như kín.

DualPipe là bước tiếp theo. Nó thêm hai ý tưởng lên trên:

### Ý tưởng 1: phân rã khối

Mỗi khối forward được tách thành bốn thành phần:

- **Attention.** Các phép chiếu Q/K/V, chú ý (attention), phép chiếu đầu ra.
- **All-to-all dispatch.** Truyền thông liên node gửi token tới chuyên gia của chúng.
- **MLP.** Phép tính của chuyên gia MoE.
- **All-to-all combine.** Truyền thông liên node mang đầu ra của chuyên gia trở lại.

Một khối backward thêm các phiên bản gradient của từng thành phần trên. DualPipe lập lịch chúng sao cho all-to-all dispatch chạy song song với tính toán attention của khối tiếp theo, và all-to-all combine chạy song song với tính toán MLP của khối sau đó nữa.

### Ý tưởng 2: lập lịch hai chiều

Hầu hết lịch trình pipeline đưa micro-batch từ tầng 0 và chảy về phía tầng P-1. DualPipe đưa micro-batch từ CẢ HAI đầu. Tầng 0 nhận các micro-batch forward bắt nguồn từ đó; tầng P-1 cũng nhận các micro-batch forward bắt nguồn từ đó. Hai luồng gặp nhau ở giữa.

Để điều này hoạt động, thiết bị `i` phải giữ CẢ lớp đầu pipeline `i` VÀ lớp cuối pipeline `P - 1 - i`. Đó là phần "dual" của DualPipe: mỗi thiết bị giữ hai bản sao các lớp mô hình nó cần phục vụ (một bản cho mỗi chiều). Ở quy mô DeepSeek-V3, đây là chi phí nhân bản tham số gấp 2 lần. Nó chấp nhận được vì Song song hóa chuyên gia vốn đã trải các chuyên gia MoE mỏng đến mức nhân bản hai lần các lớp không phải chuyên gia chỉ là chuyện nhỏ.

Điều quan trọng là luồng forward theo một chiều và luồng backward theo chiều kia chồng lấp đúng vào nơi bong bóng sẽ xuất hiện trong lịch trình một chiều. Bong bóng biến mất.

### Một lịch trình truy vết bằng tay

Xét P = 4 rank, 8 micro-batch, chia thành 4 forward / 4 ngược. Thời gian tiến từ trái sang phải; các hàng là các rank thiết bị.

```
           Time →
rank 0:  F1 F2 F3 F4  F5R F6R F7R F8R  B1 B2 B3 B4  ...
rank 1:     F1 F2 F3  F4/F5R F6R F7R   B1 B2 ...
rank 2:        F1 F2  F3/F5R F4/F6R    B1 ...
rank 3:           F1  F2/F5R F3/F6R    ...
```

Đọc ký hiệu "F4/F5R": rank 1 đang chạy forward của micro-batch 4 (đi từ trái sang phải trong pipeline) VÀ forward của micro-batch 5 (đi từ phải sang trái) trong cùng một khe thời gian. Đó là ý nghĩa thực tế của "hai chiều".

Ở rank 2 các luồng chéo chồng lấp sớm hơn, ở rank 0 và P-1 chúng chồng lấp muộn nhất. Trong pha giữa ổn định của lịch trình, mọi rank chạy forward chiều X chồng lấp với backward chiều Y. Tính toán luôn bận. Các all-to-all dispatch cho lượt forward ẩn bên trong tính toán backward. Các all-to-all combine ẩn bên trong tính toán forward. Bong bóng bị ép ra hết.

### Tính toán bong bóng

Bong bóng pipeline 1F1B chuẩn (thời gian lãng phí trên mỗi rank):

```
bubble_1F1B = (P - 1) * forward_chunk_time
```

Bản cải tiến Zero Bubble giảm nó xuống nhưng không về 0. DualPipe, trong pha ổn định, không có bong bóng nếu số micro-batch chia hết cho 2 lần độ sâu pipeline. Ngoài pha ổn định (khởi động và kết thúc), có một chút bong bóng nhưng nó không tăng theo số micro-batch — một tính chất then chốt mà bài báo nhấn mạnh.

Về tiếp thị: "không có bong bóng". Về kỹ thuật: bong bóng không tăng theo số micro-batch. Phân tích tiếp nối của Sea AI Lab (DualPipeV / Cut-in-half) cho thấy chỉ hoàn toàn không có bong bóng khi Song song hóa chuyên gia không phải là nút thắt; với all-to-all do EP dẫn dắt, luôn có một sự nhượng bộ về lập lịch.

### DualPipeV — bản cải tiến

Sea AI Lab (2025) nhận thấy việc nhân bản tham số gấp 2 lần là lãng phí khi sự chồng lấp truyền thông EP không phải là mục tiêu. Lịch trình DualPipeV của họ gấp việc đưa vào hai chiều thành một lịch trình "hình chữ V" chạy trên một bản sao tham số duy nhất. Bong bóng hơi lớn hơn DualPipe, nhưng tiết kiệm bộ nhớ đáng kể. DeepSeek đã áp dụng DualPipeV trong bản triển khai DualPipe mã nguồn mở của mình như chế độ tắt EP.

Sự đánh đổi:

| Tính năng | DualPipe | DualPipeV | 1F1B | Zero Bubble |
|---------|---------|-----------|------|------------|
| Số bản sao tham số mỗi thiết bị | 2 | 1 | 1 | 1 |
| Bong bóng so với micro-batch | hằng số | tăng nhẹ | tăng | tăng |
| Chồng lấp tính toán-truyền thông | đầy đủ | một phần | tối thiểu | một phần |
| Dùng khi | MoE nặng EP | dense hoặc EP nhẹ | chuẩn so sánh | mọi pipeline |

### Điều đó có nghĩa gì cho một lượt chạy 14,8 nghìn tỷ token

Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* của DeepSeek-V3 tiêu thụ 14,8 nghìn tỷ token trên 2.048 GPU H800 trong khoảng 2,8 triệu GPU-giờ. Với 1F1B ngây thơ, họ sẽ mất 12-15% trong số đó vào bong bóng pipeline — 340-420K GPU-giờ, đủ để huấn luyện trọn một mô hình 70B. DualPipe thu hồi phần lớn số đó. Định lượng trực tiếp đóng góp là khó nếu không có nhật ký nội bộ, nhưng tuyên bố trong bài báo là hiệu suất GPU trung bình trên 95% trong suốt quá trình huấn luyện.

Với các lượt chạy nhỏ hơn (dưới 1k GPU), DualPipe là quá mức cần thiết — bong bóng pipeline nhỏ hơn so với tổng chi phí, và huấn luyện mô hình dense hiếm khi chạm nút thắt all-to-all. Với huấn luyện MoE tiên tiến ở quy mô hàng nghìn GPU, nó thực sự là bắt buộc.

### Vị trí trong ngăn xếp

- Bổ trợ cho **FSDP** (Phase 10 · 05). FSDP chia nhỏ tham số mô hình khắp các rank; DualPipe lập lịch tính toán khắp các rank. Chúng kết hợp với nhau.
- Tương thích với chia nhỏ gradient của **ZeRO-3**. Việc quản lý sổ sách cho bản sao hai chiều cần phối hợp với gradient chia nhỏ của ZeRO.
- Cần các **kernel all-to-all tùy chỉnh** được tinh chỉnh cho cấu trúc kết nối cụ thể của cụm. Các kernel mã nguồn mở của DeepSeek là bản triển khai tham chiếu.

![Sơ đồ minh họa](assets/expert-capacity.png)

## Sử dụng nó

`code/main.py` là một bộ mô phỏng lịch trình pipeline. Nó nhận `(P, n_micro_batches, schedule)` và in hiệu suất pha ổn định cho từng loại 1F1B, Zero Bubble, DualPipe, và DualPipeV. Đây là công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* giảng dạy — các con số khớp với những tuyên bố định tính trong các bài báo, chúng không phải là tuyên bố về tốc độ tăng được đo trong sản xuất.

Giá trị của bộ mô phỏng: chạy nó với P và số micro-batch khác nhau và quan sát tỉ lệ bong bóng tăng lên với 1F1B nhưng không tăng với DualPipe.

Cân nhắc tích hợp cho một lượt huấn luyện thực tế:

- Chọn độ sâu song song hóa pipeline chia hết cho số micro-batch của bạn.
- Đảm bảo lưới song song hóa chuyên gia của bạn hỗ trợ all-to-all hai chiều. Kernel của DeepSeek là bản tham chiếu.
- Hãy chuẩn bị tốn một tuần gỡ lỗi cho chính lịch trình trong lần đầu tiên. Việc quản lý sổ sách khá rắc rối.
- Theo dõi hiệu suất GPU theo từng rank, không chỉ mức tổng hợp. Lợi ích của DualPipe đến từ việc siết chặt các rank chậm nhất.

## Đóng gói

Bài học này tạo ra `outputs/skill-dualpipe-planner.md`. Cho một đặc tả cụm huấn luyện (số GPU, cấu trúc kết nối, liên kết, hình dạng mô hình), nó đề xuất một chiến lược song song hóa pipeline, thuật toán lập lịch cần dùng, và tỉ lệ bong bóng dự kiến ở quy mô mục tiêu.

## Bài tập

1. Chạy `code/main.py` với `(P=8, micro_batches=16, schedule=dualpipe)` và `(P=8, micro_batches=16, schedule=1f1b)`. Tính chênh lệch hiệu suất GPU và biểu diễn nó thành GPU-giờ thu hồi trên mỗi triệu token huấn luyện.

2. Phác thảo bảng lịch trình cho `(P=4, micro_batches=8, schedule=dualpipe)` bằng tay. Đánh dấu mỗi khe thời gian với ID micro-batch và chiều. Xác định khe thời gian đầu tiên không có bong bóng.

3. Đọc Hình 5 của báo cáo kỹ thuật DeepSeek-V3 (arXiv:2412.19437). Xác định cửa sổ chồng lấp cho all-to-all dispatch bên trong một khối forward của DualPipe. Giải thích cách lịch trình tính toán giấu nó đi.

4. Tính chi phí tham số gấp 2 lần của DualPipe cho một mô hình dense 70B với P=8 tầng pipeline và một mô hình MoE 671B với P=16 tầng pipeline. Chứng minh vì sao chi phí của trường hợp MoE nhỏ hơn về tỉ lệ (hầu hết tham số là chuyên gia, được chia nhỏ khắp một nhóm EP lớn).

5. So sánh DualPipe với Chimera (một bộ lập lịch hai chiều cạnh tranh từ năm 2021). Xác định hai tính chất cụ thể DualPipe đã thêm mà Chimera không có, dùng Mục 3.4 của bài báo làm tham chiếu.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|----------------|------------------------|
| Bong bóng pipeline | "Thời gian rảnh mỗi rank" | Chu kỳ GPU lãng phí vì một tầng pipeline đang chờ đầu vào hoặc gradient của nó |
| 1F1B | "Lịch trình pipeline mặc định" | Lập lịch xen kẽ một forward / một backward; chuẩn so sánh mà DualPipe đánh bại |
| Zero Bubble | "Sea AI Lab 2023" | Tách backward thành B (gradient đầu vào) và W (gradient trọng số); gần như siết kín pipeline hoàn toàn |
| DualPipe | "Lịch trình DeepSeek-V3" | Pipeline hai chiều + chồng lấp tính toán-truyền thông; bong bóng không tăng theo số micro-batch |
| DualPipeV | "Cut-in-half" | Bản cải tiến hình chữ V loại bỏ việc nhân bản tham số gấp 2 lần với cái giá là bong bóng lớn hơn chút |
| Chunk | "Đơn vị công việc pipeline" | Một lượt forward hoặc backward của một micro-batch qua một tầng pipeline |
| All-to-all dispatch | "Gửi token tới chuyên gia" | Truyền thông liên node định tuyến token tới các chuyên gia MoE được gán cho chúng |
| All-to-all combine | "Mang đầu ra chuyên gia trở lại" | Truyền thông liên node tập hợp đầu ra của chuyên gia sau MLP |
| Expert Parallelism (EP) | "Chuyên gia khắp các GPU" | Chia nhỏ các chuyên gia MoE khắp các rank để các GPU khác nhau giữ các chuyên gia khác nhau |
| Pipeline Parallelism (PP) | "Các lớp khắp các GPU" | Chia nhỏ các lớp mô hình khắp các rank; chiều mà DualPipe lập lịch |
| Tỉ lệ bong bóng | "Thời gian GPU lãng phí" | (bubble_time / total_time); tỉ lệ mà DualPipe đẩy về gần 0 |

## Đọc thêm

- [DeepSeek-AI — Báo cáo kỹ thuật DeepSeek-V3 (arXiv:2412.19437), Mục 3.3.2 và Hình 5](https://arxiv.org/abs/2412.19437) — tài liệu tham chiếu chính về DualPipe
- [DeepSeek — Kho GitHub DualPipe](https://github.com/deepseek-ai/DualPipe) — bản triển khai tham chiếu mã nguồn mở, bao gồm chế độ DualPipeV (Cut-in-half)
- [Qi và cộng sự — Song song hóa pipeline Zero Bubble (arXiv:2401.10241, Sea AI Lab 2023)](https://arxiv.org/abs/2401.10241) — tiền thân Zero Bubble
- [Sea AI Lab — DualPipe có thể tốt hơn nếu không có Dual](https://sail.sea.com/blog/articles/63) — phân tích DualPipeV đã định hướng chế độ tắt EP của DeepSeek
- [Narayanan và cộng sự — PipeDream / 1F1B (arXiv:1806.03377, 2018-2021)](https://arxiv.org/abs/1806.03377) — lịch trình 1F1B mà DualPipe so sánh với
- [Huang và cộng sự — GPipe (arXiv:1811.06965, 2018)](https://arxiv.org/abs/1811.06965) — bài báo gốc về song song hóa pipeline và bài toán bong bóng

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/multi-token-prediction) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/deepseek-v3-walkthrough)
