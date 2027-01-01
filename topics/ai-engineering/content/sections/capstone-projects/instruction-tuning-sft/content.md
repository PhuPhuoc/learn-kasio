---
schema: 1
id: instruction-tuning-sft
legacyId: phase-19-capstone-projects/39-instruction-tuning-sft
title: Tinh chỉnh theo chỉ dẫn bằng học có giám sát (SFT)
order: 37
numLabel: "39"
durationMin: 90
type: Xây dựng
language: Python (torch, numpy)
prereq: "Phase 19 bài 30-37 (track NLP LLM : tokenizer , bảng embedding , khối
  attention, phần thân transformer , vòng lặp tiền huấn luyện , điểm lưu , sinh
  văn bản, perplexity)"
summary: "Một mô hình nền đã huấn luyện trước có thể kéo dài một chuỗi nhưng
  không thể làm theo chỉ dẫn. Tinh chỉnh có giám sát (supervised fine-tuning) là
  thay đổi nhỏ nhất khắc phục điều này: đưa cho mô hình các ví dụ ghép cặp của
  một chỉ dẫn và một phản hồi mong muốn, và huấn luyện phần thân dự đoán các
  token phản hồi. Mẹo là bạn chỉ muốn loss tính phản hồi, chứ không tính chỉ
  dẫn. Bài học này xây dựng một vòng lặp SFT kiểu Alpaca với một hàm collate tùy
  chỉnh che các token chỉ dẫn bằng `ignore_index=-100`, huấn luyện trên 200 cặp
  chỉ dẫn-phản hồi, và đánh giá trên một tập chia tách riêng bằng exact-match."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md
---

## Mục tiêu học tập

- Định dạng dữ liệu ghép cặp chỉ dẫn-phản hồi thành một chuỗi nhân quả (causal) với các token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* biên tường minh.
- Xây dựng một hàm collate che các token chỉ dẫn để cross-entropy chỉ tính các token phản hồi.
- Huấn luyện một thân transformer nhỏ dưới mục tiêu SFT và quan sát chỉ số đánh giá thay đổi.
- Cài đặt sinh văn bản tham lam (greedy) và lấy mẫu theo nhiệt độ (temperature) tôn trọng ranh giới bắt đầu phản hồi.
- Tính exact-match trên các hoàn thành (completion) được sinh ra trên tập giữ riêng.

## Bài toán

Một mô hình nền huấn luyện bằng dự đoán token tiếp theo không có khái niệm gì về chỉ dẫn. Đưa cho nó chuỗi `"What is the capital of France?"` và nó sẽ tiếp tục câu hỏi hoặc bịa ra một câu mới. Mô hình có ngôn ngữ nhưng không có hợp đồng định dạng.

Hợp đồng SFT là một mẫu chuỗi (string template). Mỗi ví dụ huấn luyện trở thành một chuỗi duy nhất với ba vùng:

```text
<INST> What is the capital of France? <RESP> The capital of France is Paris.
```

Các token biên là những token đặc biệt được dành riêng lúc huấn luyện. Mô hình học rằng mọi thứ sau `<RESP>` là phản hồi và phản hồi là thứ được chấm điểm. Mục tiêu dự đoán token tiếp theo của mô hình nền vẫn áp dụng; nó chỉ được huấn luyện trên một kho văn bản mà mọi ví dụ đều có hình dạng này.

Nhưng có một rắc rối. Nếu bạn đưa toàn bộ chuỗi vào một loss cross-entropy thông thường, bạn đang huấn luyện mô hình dự đoán cả các token chỉ dẫn. Chỉ dẫn thì đã được đưa cho mô hình rồi. Bạn muốn gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* bằng không tại những vị trí đó. Cách khắc phục là mặt nạ (mask).

## Khái niệm

```mermaid
flowchart LR
  Pair[instruction + response] --> Tmpl[apply template<br/>INST + RESP tokens]
  Tmpl --> Tokens[token ids]
  Tokens --> Mask[loss mask<br/>-100 on instruction]
  Mask --> Model[transformer body + LM head]
  Model --> CE[cross-entropy<br/>ignore_index=-100]
  CE --> Step[backward + optimiser step]
```

`ignore_index` là một tính năng của `torch.nn.functional.cross_entropy`. Bất kỳ vị trí mục tiêu nào bằng `ignore_index` đóng góp loss bằng không và gradient bằng không. Quy ước trong PyTorch là `-100`. Hàm collate xây dựng hai tensor cho mỗi ví dụ: `input_ids` (toàn bộ chuỗi) và `labels` (bản sao của `input_ids` với các vị trí chỉ dẫn được ghi đè bằng `-100`).

Mô hình thấy toàn bộ chuỗi trong lượt truyền xuôi (forward pass); attention có thể chú ý tới chỉ dẫn. Loss chỉ tính các token phản hồi. Đây chính xác là điều bạn muốn: điều kiện hóa trên chỉ dẫn, dự đoán phản hồi.

## Dữ liệu

Hai trăm cặp chỉ dẫn-phản hồi được sinh một cách xác định trong `main.py`. Chúng bao gồm sáu loại nhiệm vụ:

- kiến thức thực tế một câu (thủ đô của X)
- số học
- trích xuất danh sách
- tóm tắt một câu
- mã (in, sắp xếp)
- định nghĩa

Mỗi nhiệm vụ có một chỉ dẫn theo mẫu và một phản hồi xác định. Điều này cố tình đơn giản. Exact-match thì mong manh, và bài học dùng một fixture nơi đáp án đúng là một chuỗi cụ thể. Các tập dữ liệu SFT thật cần các chỉ số mờ (fuzzy metric); nguyên lý thì giống hệt.

Tập chia là 160 huấn luyện, 40 kiểm tra. Tập kiểm tra bao gồm cả sáu loại nhiệm vụ để có thể báo cáo exact-match theo từng loại.

## Tách token (Tokenisation) và Đệm (Padding)

Bộ tách token là cấp byte với ba token đặc biệt dành riêng:

- `INST_ID = 256`: đánh dấu bắt đầu vùng chỉ dẫn.
- `RESP_ID = 257`: đánh dấu ranh giới giữa chỉ dẫn và phản hồi.
- `PAD_ID = 258`: đệm cho các batch có độ dài thay đổi.

Chuỗi là `[INST] inst_bytes [RESP] resp_bytes [PAD]*`. Hàm collate:

1. Tách token cho từng ví dụ.
2. Đệm mọi ví dụ trong batch tới chuỗi dài nhất trong batch.
3. Xây dựng `labels` = `input_ids` dịch một vị trí (mục tiêu LM nhân quả), với:
   - Vùng chỉ dẫn được thay bằng `-100`.
   - Vùng đệm được thay bằng `-100`.
   - Vị trí biên `RESP_ID` chính nó được thay bằng `-100` (bạn không huấn luyện mô hình dự đoán token biên; nó dự đoán thứ tiếp theo sau đó).

```mermaid
flowchart TD
  Batch[(examples)] --> Tok[encode + insert specials]
  Tok --> Pad[pad to longest]
  Pad --> Shift[shift labels by one]
  Shift --> Mask[set -100 on<br/>inst / pad / boundary]
  Mask --> Out[(input_ids, labels)]
```

Phép dịch là thủ thuật nhân quả tiêu chuẩn: vị trí `i` của `input_ids` dự đoán vị trí `i+1`, nên `labels[i] = input_ids[i+1]` (với vị trí cuối bị bỏ khỏi đầu vào và vị trí đầu bị bỏ khỏi mục tiêu). Mặt nạ được áp dụng sau phép dịch để rơi đúng các vị trí.

## Huấn luyện

```mermaid
flowchart LR
  DL[Train loader<br/>200 pairs] --> Fwd[forward]
  Fwd --> Logits[B x T x V]
  Logits --> Loss[CE with -100 mask]
  Loss --> Bwd[backward]
  Bwd --> Opt[Adam optimiser]
  Opt --> Body[(updated body)]
```

Vòng lặp là vòng lặp SFT PyTorch tiêu chuẩn. Adam, tốc độ học khoảng 3e-4 đến 1e-3, từ mười đến hai mươi epoch trên fixture này, không có scheduler. Mô hình đủ nhỏ (ẩn 96, 2 khối, độ dài tối đa 64) để huấn luyện đến hội tụ trên CPU trong vòng hai phút.

Cứ mỗi năm epoch, vòng lặp chạy một lượt đánh giá nhỏ trên tập giữ riêng và in exact-match. Quan sát exact-match đi từ 0.0 ở epoch một lên khoảng 0.85 ở epoch mười lăm là phần thưởng của bài học: bạn có thể thấy mô hình học định dạng và học đáp án cùng một lúc.

## Sinh văn bản

Lúc đánh giá, mô hình nhận tiền tố chỉ dẫn `[INST] inst_bytes [RESP]` và sinh token cho đến khi:

- chuỗi đạt `max_len`, hoặc
- mô hình phát ra một heuristic dừng đặc biệt: hai byte kết thúc câu liên tiếp (`.`, `!`, `?`).

Bài học cung cấp giải mã tham lam (greedy) cộng với một bộ lấy mẫu theo nhiệt độ tùy chọn. Exact-match dùng greedy vì nhiệt độ sẽ làm chỉ số trở nên ngẫu nhiên. Các hệ thống thật thường lấy mẫu, rồi chấm điểm mờ (fuzzy); pipeline đó là bài 41.

## Đánh giá Exact-Match

Exact-match là chỉ số văn bản khắt khe nhất. Chuỗi phản hồi dự đoán được chuẩn hóa (chữ thường, bỏ khoảng trắng hai đầu, gộp khoảng trắng đôi) và so sánh với phản hồi tham chiếu, chuẩn hóa theo cùng cách. Chỉ số là 1 hoặc 0 cho mỗi ví dụ. Tổng hợp là trung bình.

Các pipeline SFT thật bổ sung exact-match với token-level F1 (bài 41) và một mô hình giám khảo (judge). Exact-match vẫn hữu ích vì nó không mơ hồ; nếu nó nói 0.7, thì đúng 70 phần trăm chỉ dẫn kiểm tra đã tạo ra phản hồi vàng từng ký tự.

![Sơ đồ minh họa](assets/cc-sft-loss-mask.png)

## Bạn sẽ xây dựng gì

Phần cài đặt là một `main.py` cộng với các bài kiểm thử.

1. `InstructionTokenizer`: bộ mã hóa cấp byte với các token đặc biệt dành riêng. Mã hóa hoặc một tiền tố chỉ dẫn hoặc một cặp đầy đủ.
2. `make_dataset`: sinh 200 cặp thuộc sáu loại nhiệm vụ với một seed cố định.
3. `SFTDataset`: trả về `(input_ids, labels)` mỗi ví dụ, đã chuẩn bị mặt nạ sẵn.
4. `sft_collate`: đệm động, xây dựng tensor batch, đặt `-100` ở các vị trí chỉ dẫn và đệm.
5. `TinyGPT`: phần thân transformer cộng với đầu LM tied hoặc untied.
6. `train_sft`: vòng lặp SFT, với các điểm nối đánh giá mỗi epoch.
7. `generate`: giải mã nhân quả từ một tiền tố, tham lam hoặc lấy mẫu, với heuristic dừng.
8. `exact_match`: so sánh chuỗi sau chuẩn hóa, trả về float trong `[0, 1]`.
9. `run_demo`: xây dựng dữ liệu, huấn luyện hai mươi epoch, đánh giá, in phân tích theo từng loại, thoát với mã 0 nếu thành công.

## Vì sao mặt nạ quan trọng

Không có mặt nạ, loss đối xử các token chỉ dẫn như mục tiêu. Mô hình học cách dự đoán chỉ dẫn. Đây là một mục tiêu khác và tạo ra một mô hình tệ hơn theo hai cách. Thứ nhất, năng lực của mô hình bị lãng phí để tái tạo đầu vào mà người dùng luôn cung cấp. Thứ hai, loss của phản hồi nhỏ hơn trong tổng gradient vì các token chỉ dẫn nhiều hơn các token phản hồi trong hầu hết các batch; tốc độ học hiệu dụng của bộ tối ưu trên phần bạn quan tâm thấp hơn bạn dự định. Mặt nạ không phải là một chi tiết bóng bẩy; nó chính là mục tiêu.

## Mục tiêu mở rộng

- Thêm giai đoạn khởi động learning rate (warmup) tiếp theo là suy giảm cosine. SFT nhạy cảm với learning rate hơn tiền huấn luyện.
- Thêm ghi log loss theo từng token và vẽ đường cong loss theo quá trình huấn luyện. Để ý rằng các epoch đầu bị chi phối bởi các token mẫu (`<RESP>`, các tiền tố phổ biến) và các epoch sau bị chi phối bởi các token đáp án thật.
- Mở rộng đánh giá sang BLEU-1 hoặc chrF. Exact-match đánh giá thấp những mô hình tạo ra một cách diễn đạt lại (paraphrase) cùng đáp án.
- Thêm một mẫu trò chuyện (chat template) với định dạng nhiều lượt và huấn luyện trên một fixture có các câu hỏi tiếp theo.

Phần cài đặt cho bạn hợp đồng định dạng, mặt nạ, và vòng lặp. Sự thay đổi mục tiêu từ mô hình nền sang bộ theo chỉ dẫn là một hàm collate.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/classifier-finetuning) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/dpo-from-scratch)
