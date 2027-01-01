---
schema: 1
id: async-hogwild-inference
legacyId: phase-10-llms-from-scratch/22-async-hogwild-inference
title: Suy luận bất đồng bộ và Hogwild!
order: 22
numLabel: "22"
durationMin: 60
type: Xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 10 · 12 (tối ưu suy luận), Phase 10 · 15 (giải mã suy đoán)
summary: "Giải mã suy đoán (phase 10 · 15) song song hóa các token trong một
  chuỗi. Các khung đa tác nhân song song hóa trên toàn bộ chuỗi nhưng buộc phải
  phối hợp tường minh (bỏ phiếu, chia tác vụ con). Hogwild! Inference (Rodionov
  và cộng sự, arXiv:2504.06261) làm một việc khác: chạy N tình huống của cùng
  một LLM song song trên một KV cache DÙNG CHUNG. Mỗi worker thấy ngay các token
  mà mọi worker khác vừa sinh ra. Các mô hình suy luận hiện đại — QwQ,
  DeepSeek-R1 — có thể tự phối hợp thông qua cache dùng chung đó mà không cần
  tinh chỉnh gì. Cách làm này còn thực nghiệm nhưng mở ra một trục song song hóa
  suy luận hoàn toàn mới, trực giao với giải mã suy đoán. Bài này cài đặt một
  trình mô phỏng Hogwild! hai worker bằng Python thư viện chuẩn và giải thích vì
  sao sự cộng tác trên cache dùng chung nảy sinh từ chính năng lực suy luận sẵn
  có của mô hình."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/22-async-hogwild-inference/docs/en.md
---

## Mục tiêu học tập

- Mô tả ba mô hình song song LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* phổ biến (bỏ phiếu, tác vụ con, Hogwild!) và kể tên vấn đề mà mỗi mô hình nhắm tới.
- Trình bày thiết lập cốt lõi của Hogwild!: nhiều worker, một KV cache dùng chung, phối hợp nảy sinh nhờ tự nhắc (self-prompting).
- Tính mức tăng tốc thời gian thực của Hogwild! theo hàm của số worker `N`, phần song song hóa cấp tác vụ `p`, và chi phí phối hợp `c`.
- Cài đặt một trình mô phỏng Hogwild! hai worker trên một bài toán đồ chơi và quan sát sự phân chia tác vụ nảy sinh.

## Vấn đề

Các LLM hiện đại giải bài toán khó bằng cách sinh ra những chuỗi suy luận dài — 5000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* logic từng bước là chuyện thường, vài chục nghìn token xảy ra với các bài toán sâu. Ở tốc độ giải mã 35 token/giây trên một mô hình 70B, 50k token mất 24 phút. Cứ thế thì mô hình không thể tương tác được.

Giải mã suy đoán (Phase 10 · 15) giúp bạn tăng tốc 3-5 lần bằng cách song song hóa trong một chuỗi. Vượt xa hơn mức đó thì phụ thuộc tuần tự của giải mã tự hồi quy là trần cứng. Mỗi token mới phụ thuộc vào mọi token trước đó.

Câu hỏi hiển nhiên: liệu ta có thể song song hóa trên nhiều chuỗi không? Chạy nhiều bản sao của cùng một mô hình trên cùng bài toán, để chúng hợp tác, để chúng chia nhau công việc?

Các nghiên cứu trước: tập hợp bỏ phiếu (chạy N mô hình, chọn câu trả lời đa số), cây tư duy (phân nhánh các đường suy luận rồi ghép lại), và khung đa tác nhân (giao cho mỗi tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* một tác vụ con, dùng một điều phối viên). Tất cả đều giúp ích trong các miền tác vụ cụ thể. Tất cả cũng đều đưa vào bộ máy phối hợp tường minh — luật bỏ phiếu, logic phân nhánh và cắt tỉa, giao thức nhắn tin giữa các tác nhân.

Hogwild! Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* đi theo hướng khác. N worker chia sẻ một KV cache duy nhất. Mỗi worker thấy ngay các token mà mọi worker khác sinh ra, như thể chúng là ngữ cảnh của chính nó. Các worker — không cần huấn luyện hay tinh chỉnh gì — tự tìm ra cách chia việc. Các mô hình suy luận hiện đại (QwQ, DeepSeek-R1, chế độ suy luận của họ Claude) có thể đọc cache dùng chung và nói những câu như "mình thấy worker 2 đã xử lý trường hợp cơ sở rồi, nên mình làm bước quy nạp."

Mức tăng tốc phụ thuộc khối lượng công việc và còn mang tính thực nghiệm tính đến tháng 4/2026. Nhưng ý tưởng này đáng biết vì nó mở ra một trục song song hóa suy luận mới.

## Khái niệm

### Thiết lập

Khởi tạo N tiến trình worker, tất cả chạy cùng một LLM. Thay vì KV cache riêng cho từng worker, duy trì MỘT cache dùng chung. Khi worker `i` sinh token `t_j`, token được ghi vào cache dùng chung ở vị trí kế tiếp. Khi worker `k` thực hiện bước kế tiếp, nó đọc trạng thái hiện tại của cache (gồm mọi thứ mà cả N worker đã sinh ra cho đến lúc đó).

Tại thời điểm bước, các worker đua nhau ghi token. Không có chỉ số vị trí riêng cho từng worker — cache là một chuỗi duy nhất đang lớn dần. Thứ tự được quyết định bởi thời điểm ghi đến.

### Vì sao phối hợp nảy sinh

Các worker chia sẻ một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Thường là thứ như "Bạn là một trong N tình huống đang làm việc cùng nhau trên bài toán này. Mỗi tình huống đọc bộ nhớ dùng chung và có thể thấy những gì các tình huống khác đã viết. Hãy tránh làm việc trùng lặp." Prompt cộng với cache dùng chung là đủ. Các mô hình suy luận đọc cache, nhận ra phần nào của bài toán đã được thử, và (thường xuyên nhưng không phải lúc nào cũng vậy) chuyển sang các phần chưa khám phá.

Bài báo Hogwild! (Rodionov và cộng sự, 2025) báo cáo những quan sát như:

- Các worker lập kế hoạch và truyền đạt chúng cho các worker khác qua cache.
- Các worker nhận ra lỗi trong suy luận của worker khác và chỉ ra chúng.
- Các worker thích ứng khi một kế hoạch thất bại và đề xuất phương án thay thế.
- Khi được nhắc kiểm tra trùng lặp, các worker phát hiện ra và chuyển hướng.

Không việc nào trong số này cần tinh chỉnh. Hành vi nảy sinh đến từ năng lực suy luận mà mô hình đã có sẵn.

### Tên gọi

Tên của bài báo chơi chữ dựa trên Hogwild! SGD (Recht và cộng sự, 2011), một bộ tối ưu cập nhật bất đồng bộ. Phép loại suy: các worker bất đồng bộ của SGD đều ghi vào một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* tham số dùng chung; các worker của Hogwild! Inference đều ghi vào một KV cache dùng chung. Cả hai đều dựa vào sự hội tụ theo thực nghiệm thay vì các bảo đảm đồng bộ hóa.

### RoPE làm cho việc này khả thi

Rotary Position Embeddings (RoPE, Su và cộng sự 2021) mã hóa thông tin vị trí bằng phép quay trong các vector Q và K. Vì điểm attention giữa một truy vấn đã quay và một khóa đã quay chỉ phụ thuộc vào khoảng cách tương đối của chúng, cả một khối mục cache có thể chuyển sang một độ lệch mới mà không cần tính lại: quay truy vấn thay vì quay lại từng khóa đã cache. Hogwild! Inference làm việc này một lần cho mỗi khối cache: với một truy vấn ở vị trí `i_q` và một khối bắt đầu ở `i_k` theo góc nhìn của worker đó, truy vấn được quay bởi khoảng cách tương đối `i_q - i_k`. Đó là cách mỗi worker thấy các khối cache dùng chung theo thứ tự riêng của nó. Thủ thuật này hoạt động với một dịch chuyển đồng đều của một khối liền mạch. Đưa từng token riêng lẻ tới các vị trí khác nhau sẽ thay đổi phép quay của chúng và vẫn cần tính lại.

Trong một mô hình vị trí học được hoặc vị trí tuyệt đối, Hogwild! sẽ cần vô hiệu hóa cache mỗi lần có ghi đồng thời. RoPE cho phép cache giữ nguyên ổn định.

### Toán thời gian thực

Đặt `T_serial` là thời gian một worker giải bài toán một mình. Đặt `p` là phần có thể song song hóa cấp tác vụ. Đặt `c` là chi phí phối hợp mỗi bước (đọc cache mở rộng, quyết định ghi gì).

Thời gian một worker: `T_serial`.
Thời gian Hogwild! N worker, nếu phối hợp miễn phí: `T_serial * ((1 - p) + p / N)`. Amdahl kinh điển.
Có chi phí phối hợp: `T_serial * ((1 - p) + p / N) + c * steps_per_worker`.

Để một worker làm việc có năng suất, `c` phải nhỏ so với thời gian giải mã mỗi bước. Trên các mô hình suy luận sinh 5k+ token, các worker có thể chịu hàng trăm token chi phí phối hợp mà vẫn có lãi. Trên các tác vụ trò chuyện ngắn, phối hợp lấn át và Hogwild! còn tệ hơn chạy tuần tự.

### Ví dụ cụ thể

Bài toán suy luận: 10k token chuỗi tư duy. Giả sử bài toán có `p = 0.7` nội dung song song hóa được (các chiến lược chứng minh khác nhau, các phân tích trường hợp khác nhau) và `c = 200` token chi phí phối hợp mỗi worker. Với `N = 4` worker:

- Thời gian tuần tự: 10000 bước giải mã.
- Thời gian Hogwild!: 10000 * (0.3 + 0.7 / 4) + 200 * 4 = 10000 * 0.475 + 800 = 5550 bước giải mã.
- Tăng tốc: 10000 / 5550 = 1.8 lần.

Con số đó khá khiêm tốn. Nhưng trên các bài toán suy luận dài hơn (50k token), chi phí phối hợp được khấu trừ dần và mức tăng tốc đẩy lên 2.5-3 lần. Hogwild! là bản tương đương suy luận của song song hóa cấp luồng (thread) trong một ngôn ngữ cho phép bạn viết mã đa luồng tự nhiên.

### Khi nào nên chọn Hogwild!

- Các bài toán suy luận dài (hàng nghìn token) nơi tác vụ có thể song song hóa qua các mục tiêu con độc lập.
- Các mô hình suy luận đã được huấn luyện để suy nghĩ từng bước. Các mô hình không suy luận không tự phối hợp tốt.
- Triển khai một nút đơn với đủ VRAM để giữ cache dùng chung cộng với N tiến trình worker. Cache được chia sẻ, nhưng mỗi worker có bộ nhớ activation riêng.

### Khi nào không nên

- Trò chuyện tương tác ngắn. Chi phí phối hợp lấn át.
- Tác vụ không song song hóa được (một chứng minh tuyến tính duy nhất, một bản biên dịch duy nhất). N=1 là tối đa.
- Các mô hình không suy luận. Không có phối hợp nào nảy sinh.
- Triển khai đa nút. Cache dùng chung cần đồng bộ hóa giữa các worker rất nhanh. Trong một nút thì ổn; qua các nút là thảm họa độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.

### Tình trạng thực nghiệm

Tính đến tháng 4/2026, Hogwild! là một phương pháp nghiên cứu với một bản cài đặt PyTorch mã nguồn mở. Việc ứng dụng trong sản xuất chưa xảy ra. Ba rào cản:

1. Quản lý KV cache dùng chung giữa các tiến trình đồng thời là công trình kỹ thuật không tầm thường.
2. Sự phối hợp nảy sinh phụ thuộc tác vụ; các bộ đánh giá vẫn đang được xây dựng.
3. Mức tăng tốc còn khiêm tốn so với những gì giải mã suy đoán đã mang lại, và hai thứ có thể kết hợp nhưng công trình kỹ thuật kết hợp là một tầng nữa.

Đáng biết. Đáng thử nghiệm. Chưa đáng để đặt cược cả một sản phẩm vào.

![Sơ đồ minh họa](assets/continuous-batching.png)

## Xây dựng

`code/main.py` cài đặt một trình mô phỏng Hogwild! đồ chơi:

- Hai tiến trình worker, mỗi cái là một "LLM" tất định sinh ra một trong vài loại token (token công việc, token quan sát, token phối hợp) với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* đã cho.
- Một cache dùng chung (chỉ là một danh sách token) mà cả hai worker đọc và ghi.
- Một logic phối hợp đơn giản: khi một worker thấy worker kia đã sinh đủ token công việc trong một loại, nó chọn một loại khác.

Trình mô phỏng chạy với một ngân sách bước cố định và báo cáo:

- Tổng số token công việc được sinh ra.
- Tổng thời gian thực (số bước worker).
- Mức tăng tốc hiệu quả so với một worker đơn.
- Một vết cho biết worker nào ghi token nào.

### Bước 1: cache dùng chung

Một danh sách mà cả hai worker cùng nối thêm vào. Khóa đơn giản (Python `threading.Lock`) trong một bản cài đặt thật; ở đây ta mô phỏng bằng một bộ đếm.

### Bước 2: vòng lặp worker

Mỗi worker, ở mỗi bước:

- Đọc cache dùng chung hiện tại.
- Quyết định loại token sẽ ghi dựa trên những gì đã có trong đó.
- Ghi một token.

### Bước 3: heuristic phối hợp

Nếu loại X đã có K token trong cache và loại mà worker định ghi là X, worker chuyển sang loại Y. Đây là vật thay thế đồ chơi cho hành vi của mô hình suy luận: "nhận ra phần này đã được bao rồi, làm việc khác thay thế."

### Bước 4: đo mức tăng tốc

Chạy trình mô phỏng với N=1 worker và N=2 worker, cùng tổng ngân sách bước. Đếm số token công việc được sinh ra. N=2 nên sinh ra khoảng 1.5-1.8 lần nhiều token công việc hơn nhờ sự phân chia tác vụ dẫn dắt bởi phối hợp.

### Bước 5: gây áp lực lên sự phối hợp

Giảm độ nhạy của heuristic phối hợp. Chạy lại. Quan sát rằng khi không có phối hợp tốt, N=2 sinh trùng lặp cùng các token và mức tăng tốc tụt xuống dưới 1. Điều này khớp với quan sát trong bài báo: thủ thuật chỉ hoạt động nếu các worker có năng lực suy luận để tự phối hợp.

## Sử dụng

Tích hợp Hogwild! trong sản xuất tính đến tháng 4/2026 là mức nghiên cứu. Bản cài đặt tham chiếu từ Yandex/HSE/IST dựa trên PyTorch và nhắm tới các thiết lập đa tiến trình một nút trên các mô hình DeepSeek-R1 và QwQ.

Lộ trình áp dụng thực dụng:

1. Hồ sơ hóa khối lượng công việc suy luận của bạn. Đo phần token mang tính khám phá (nhiều chiến lược, phân tích trường hợp, tìm kiếm) so với tuyến tính.
2. Nếu khám phá chiếm ưu thế, chạy một thí nghiệm Hogwild! hai worker. Đo cải thiện thời gian thực.
3. Nếu cải thiện dưới 1.3 lần, bạn đang ở vùng phối hợp lấn át. Quay lại chạy một worker.
4. Nếu cải thiện trên 1.5 lần, đẩy lên N=4 và đo lại. Lợi nhuận giảm dần thường chạm ngưỡng quanh N=4-8.

Kết hợp với giải mã suy đoán: mỗi worker Hogwild! có thể độc lập dùng giải mã suy đoán. Hai mức tăng tốc nhân với nhau (xấp xỉ), đưa 3 lần từ giải mã suy đoán và 1.8 lần từ Hogwild! lên mức hiệu quả 5.4 lần so với giải mã một worker ngây thơ.

## Đóng gói

Bài này tạo ra `outputs/skill-parallel-inference-router.md`. Cho một hồ sơ khối lượng công việc suy luận (ngân sách token, hồ sơ song song hóa tác vụ, họ mô hình, mục tiêu triển khai), nó định tuyến giữa các chiến lược bỏ phiếu, cây tư duy, đa tác nhân, Hogwild!, và giải mã suy đoán.

## Bài tập

1. Chạy `code/main.py` với cấu hình mặc định. Xác nhận cấu hình Hogwild! N=2 sinh ra nhiều token công việc hơn baseline N=1 trong cùng thời gian thực.

2. Giảm độ mạnh của heuristic phối hợp (đặt `coordination_weight=0.1`). Chạy lại. Cho thấy mức tăng tốc sụp đổ. Giải thích vì sao: các worker làm trùng lặp nỗ lực khi chúng không thể phối hợp.

3. Tính mức tăng tốc Hogwild! kỳ vọng cho một tác vụ suy luận 50k token với `p=0.8, c=500` và N=4 worker. Làm tương tự cho một tác vụ trò chuyện 1k token với `p=0.3, c=200` và N=4. Vì sao một cái là thắng và cái kia là thua?

4. Đọc Mục 4 của bài báo Hogwild! (đánh giá sơ bộ). Xác định hai kiểu thất bại mà các tác giả báo cáo. Mô tả cách một prompt phối hợp tốt hơn có thể giảm nhẹ từng kiểu.

5. Kết hợp Hogwild! với giải mã suy đoán trong bài đồ chơi: mỗi worker dùng nội bộ giải mã suy đoán 2 token. Báo cáo mức tăng tốc nhân lên. Vấn đề sổ sách nào nảy sinh khi hai worker cùng muốn mở rộng cùng một tiền tố cache dùng chung?

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Thực chất nghĩa là gì |
|------|----------------|------------------------|
| Hogwild! | "Worker song song, cache dùng chung" | N tình huống của cùng một LLM chạy đồng thời với một KV cache dùng chung; phối hợp nảy sinh nhờ tự nhắc |
| KV cache dùng chung | "Môi trường phối hợp" | Một bộ đệm KV duy nhất đang lớn dần mà mọi worker đọc và ghi; cho phép thấy token tức thì giữa các worker |
| Phối hợp nảy sinh | "Không cần huấn luyện" | Các LLM có khả năng suy luận có thể đọc cache dùng chung và chia việc mà không cần tinh chỉnh hay giao thức tường minh |
| Chi phí phối hợp (c) | "Token dành cho định hướng" | Chi phí mỗi worker để đọc cache mở rộng và quyết định làm gì; phải nhỏ so với tổng thời gian giải mã |
| Phần song song hóa được (p) | "Cái gì chạy song song được" | Song song hóa cấp tác vụ: phần công việc tổng cộng không mang tính tuần tự nội tại |
| RoPE cho phép Hogwild! | "Vị trí quay bất biến dịch chuyển" | Vì vị trí là các phép quay, ghi vào cache dùng chung không cần tính lại các token trước đó |
| Tập hợp bỏ phiếu | "Chạy N, chọn đa số" | Mô hình song song suy luận đơn giản nhất; hữu ích cho phân loại, ít hơn cho suy luận dài |
| Cây tư duy | "Phân nhánh và cắt tỉa" | Chiến lược suy luận khám phá nhiều nhánh và cắt tỉa; logic phối hợp tường minh |
| Khung đa tác nhân | "Giao tác vụ con" | Mỗi tác nhân nhận một vai trò; một điều phối viên điều phối; chi phí giao thức nặng |

## Đọc thêm

- [Rodionov và cộng sự — Hogwild! Inference: Parallel LLM Generation via Concurrent Attention (arXiv:2504.06261)](https://arxiv.org/abs/2504.06261) — bài báo Hogwild!, đánh giá sơ bộ trên QwQ và DeepSeek-R1
- [Recht, Re, Wright, Niu — Hogwild!: A Lock-Free Approach to Parallelizing Stochastic Gradient Descent (arXiv:1106.5730, NeurIPS 2011)](https://arxiv.org/abs/1106.5730) — Hogwild! gốc, nguồn gốc tên gọi
- [Su và cộng sự — RoFormer: Enhanced Transformer with Rotary Position Embedding (arXiv:2104.09864)](https://arxiv.org/abs/2104.09864) — RoPE, tính chất làm cho suy luận cache dùng chung trở nên khả thi
- [Yao và cộng sự — Tree of Thoughts: Deliberate Problem Solving with Large Language Models (arXiv:2305.10601)](https://arxiv.org/abs/2305.10601) — chiến lược suy luận cây tư duy mà Hogwild! nằm trực giao với nó
- [Leviathan và cộng sự — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192)](https://arxiv.org/abs/2211.17192) — giải mã suy đoán, song song hóa trong chuỗi mà Hogwild! kết hợp cùng
- [Bản cài đặt PyTorch tham chiếu của Hogwild!](https://github.com/eqimp/hogwild_llm) — nguồn sự thật duy nhất cho các thí nghiệm của bài báo

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/jamba-hybrid-ssm-transformer) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/speculative-decoding)
