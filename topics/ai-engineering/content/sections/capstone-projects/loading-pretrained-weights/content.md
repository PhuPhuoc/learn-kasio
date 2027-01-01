---
schema: 1
id: loading-pretrained-weights
legacyId: phase-19-capstone-projects/37-loading-pretrained-weights
title: Nạp trọng số đã huấn luyện sẵn
order: 35
numLabel: "37"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 30 đến 36
summary: Huấn luyện một mô hình 124 triệu tham số từ đầu là một quyết định về
  ngân sách; nạp một điểm lưu đã công bố là chuyện ngày thường. Bài này nạp
  trọng số kiểu GPT-2 đã huấn luyện sẵn từ một tệp safetensors vào đúng kiến
  trúc của bài 35, đi qua bảng ánh xạ tên tham số từng mảnh một, và sinh thử một
  phần tiếp nối để chứng minh việc nạp đã thành công. Không mạng, không bộ nạp
  của bên thứ ba, không phép màu mờ đục.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/37-loading-pretrained-weights/docs/en.md
---

## Mục tiêu học tập

- Đọc một tệp safetensors bằng thư viện Python `safetensors` và xem tên cùng hình dạng của các tensor.
- Ánh xạ từng tên tham số đã huấn luyện sẵn vào một tham số bên trong mô hình GPT của bài 35.
- Xử lý hai quy ước tên khác nhau giữa trọng số GPT-2 đã công bố và mô hình trong lộ trình này: `wte/wpe/h.N.attn.c_attn/c_proj` và `mlp.c_fc/c_proj` so với tên cục bộ `tok_embed/pos_embed/blocks.N.attn.qkv/out_proj` và `mlp.fc1/fc2`.
- Phát hiện và từ chối một sai lệch hình dạng với thông báo lỗi rõ ràng trước khi bất kỳ phép gán trọng số nào xảy ra.
- Sinh một phần tiếp nối ngắn với trọng số đã nạp và xác nhận các token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đến từ phân phối đã nạp, không phải từ phân phối khởi tạo ngẫu nhiên.

## Vấn đề

Trọng số đã công bố không được đóng gói cho kiến trúc của bạn. Chúng mang những cái tên mà cài đặt gốc đã dùng. Tệp huấn luyện sẵn có `transformer.h.0.attn.c_attn.weight` hình dạng `(2304, 768)`; mô hình của bạn mong đợi `blocks.0.attn.qkv.weight` hình dạng `(2304, 768)` (cùng một ma trận *(chú thích: bảng số xếp theo hàng và cột)* theo một quy ước bố cục khác) hoặc mô hình của bạn dùng `nn.Linear` lưu ma trận ở dạng chuyển vị. Cùng một tham số xuất hiện với ba danh tính hơi khác nhau (tên, hình dạng, bố cục byte) và bộ nạp phải hòa giải cả ba.

Một bộ nạp sao chép mù quáng đặt đúng tensor vào sai chỗ và bạn có một mô hình sinh ra vô nghĩa. Một bộ nạp từ chối sao chép khi hình dạng khác nhau nhưng không ghi lại gì để bạn đoán xem tensor nào đã không rơi đúng chỗ. Bộ nạp trong bài này minh bạch: mọi phép gán đều được ghi lại, mọi hình dạng đều được kiểm tra, và một `LoadReport` tóm tắt các trường hợp khớp, thiếu, và sai hình dạng để bạn đọc được chuyện gì đã xảy ra.

## Khái niệm

```mermaid
flowchart LR
  SF[safetensors file<br/>gpt2-stub.safetensors] --> R[Reader<br/>safe_open]
  R --> N[Parameter name iterator]
  N --> M[Name mapper<br/>pretrained -> local]
  M --> S[Shape check]
  S -- match --> A[Assign tensor<br/>under torch.no_grad]
  S -- mismatch --> E[Log mismatch<br/>do not assign]
  A --> RP[LoadReport]
  E --> RP
  RP --> G[generate<br/>sanity sample]
```

Bộ ánh xạ tên chỉ là một hàm từ chuỗi sang chuỗi. Kiểm tra hình dạng là một câu if. Phép gán xảy ra bên trong `torch.no_grad()` để autograd không theo dõi việc nạp. Báo cáo lưu kết quả của mọi cái tên.

### Quy ước đặt tên của GPT-2

Trọng số GPT-2 đã công bố nằm dưới các tên kiểu:

| Tên huấn luyện sẵn | Hình dạng | Ý nghĩa |
|--------------------|-----------|---------|
| `wte.weight` | (50257, 768) | Embedding token |
| `wpe.weight` | (1024, 768) | Embedding vị trí |
| `h.N.ln_1.weight` | (768,) | Scale LayerNorm 1 tại khối N |
| `h.N.ln_1.bias` | (768,) | Shift LayerNorm 1 tại khối N |
| `h.N.attn.c_attn.weight` | (768, 2304) | Trọng số tuyến tính QKV gộp |
| `h.N.attn.c_attn.bias` | (2304,) | Bias tuyến tính QKV gộp |
| `h.N.attn.c_proj.weight` | (768, 768) | Phép chiếu đầu ra của attention |
| `h.N.attn.c_proj.bias` | (768,) | Bias phép chiếu đầu ra của attention |
| `h.N.ln_2.weight` | (768,) | Scale LayerNorm 2 |
| `h.N.ln_2.bias` | (768,) | Shift LayerNorm 2 |
| `h.N.mlp.c_fc.weight` | (768, 3072) | Trọng số MLP fc1 |
| `h.N.mlp.c_fc.bias` | (3072,) | Bias MLP fc1 |
| `h.N.mlp.c_proj.weight` | (3072, 768) | Trọng số MLP fc2 |
| `h.N.mlp.c_proj.bias` | (768,) | Bias MLP fc2 |
| `ln_f.weight` | (768,) | Scale LayerNorm cuối |
| `ln_f.bias` | (768,) | Shift LayerNorm cuối |

Hai điều ngạc nhiên cần lường trước. Các lớp tuyến tính `c_attn`, `c_proj`, `c_fc` được lưu với ma trận chuyển vị so với thứ `nn.Linear.weight` mong đợi. Bộ nạp chuyển vị trong lúc gán. Đầu LM hoàn toàn không có trong tệp; mô hình dựa vào liên kết trọng số với `wte`, nên đầu mô hình được đặt bằng cách bí danh hóa một khi `wte` đã rơi đúng chỗ.

### Quy ước đặt tên cục bộ

Mô hình trong lộ trình này dùng các tên mô tả:

| Tên cục bộ | Ý nghĩa |
|------------|---------|
| `tok_embed.weight` | Embedding token |
| `pos_embed.weight` | Embedding vị trí |
| `blocks.N.ln1.scale` | Scale LayerNorm 1 tại khối N |
| `blocks.N.ln1.shift` | Shift LayerNorm 1 |
| `blocks.N.attn.qkv.weight` | QKV gộp |
| `blocks.N.attn.qkv.bias` | Bias QKV gộp |
| `blocks.N.attn.out_proj.weight` | Phép chiếu đầu ra của attention |
| `blocks.N.attn.out_proj.bias` | Bias phép chiếu đầu ra |
| `blocks.N.ln2.scale` | Scale LayerNorm 2 |
| `blocks.N.ln2.shift` | Shift LayerNorm 2 |
| `blocks.N.mlp.fc1.weight` | MLP fc1 |
| `blocks.N.mlp.fc1.bias` | Bias MLP fc1 |
| `blocks.N.mlp.fc2.weight` | MLP fc2 |
| `blocks.N.mlp.fc2.bias` | Bias MLP fc2 |
| `final_ln.scale` | Scale LayerNorm cuối |
| `final_ln.shift` | Shift LayerNorm cuối |

Ánh xạ là một hàm cố định. Bài học giao nó dưới dạng một dict mà bộ nạp lặp qua.

### Tệp mẫu giả (stub fixture)

Trọng số GPT-2 thật nặng 0,5 GB. Demo không tải chúng; nó tạo một tệp safetensors nhỏ ở lần chạy đầu, với đúng quy ước đặt tên GPT-2 và các hình dạng phù hợp với mô hình 12 khối ở d_model 192 thay vì 768. Tệp mẫu có cấu trúc đúng để thực thi mọi đường code trong bộ nạp. Thay tệp mẫu bằng tệp thật và bộ nạp hoạt động không cần sửa gì.

![Sơ đồ minh họa](assets/cc-weight-remap.png)

## Xây dựng

`code/main.py` cài đặt:

- Một bản sao nhỏ của `GPTModel` bài 35 để bài này tự chứa.
- `make_pretrained_to_local(num_layers)` mở rộng các mục theo từng lớp.
- `load_safetensors(model, path)` lặp qua các tên, ánh xạ chúng, kiểm tra hình dạng, chuyển vị các trọng số kiểu conv1d, và gán dưới `torch.no_grad()`. Trả về một `LoadReport`.
- `make_stub_safetensors(path, cfg)` tạo một tệp mẫu với đúng quy ước đặt tên huấn luyện sẵn.
- Một demo tạo `outputs/gpt2-stub.safetensors` ở lần chạy đầu, dựng một mô hình mới, chụp một phần tiếp nối được sinh từ khởi tạo ngẫu nhiên, nạp tệp mẫu, chụp một phần tiếp nối khác, in cả hai, và xác minh hai cái khác nhau (việc nạp thực sự đã thay đổi mô hình).

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: đường dẫn tệp mẫu, nhật ký nạp theo từng tên, tóm tắt `LoadReport`, một phần tiếp nối trước khi nạp, một phần tiếp nối sau khi nạp, và một sai lệch hình dạng trên một tensor cố ý hỏng được tiêm vào tệp mẫu để đường thất bại cũng được thực thi.

## Stack

- `safetensors` cho định dạng trên đĩa và một bộ đọc dạng luồng.
- `torch` cho mô hình và phép toán gán.
- Không có `transformers`, không có `huggingface_hub`, không có lời gọi mạng.

## Các mẫu thiết kế trong thực tế

Ba mẫu giúp bộ nạp sống sót khi tiếp xúc với những trọng số bạn không tự tạo ra.

**Luôn xác thực tệp trước mọi phép gán.** Mở tệp, liệt kê mọi tên tensor cùng dtype và hình dạng của nó, chạy toàn bộ ánh xạ với kiểm tra hình dạng, và chỉ khi thành công mới bắt đầu gán. Những mô hình nạp dở dang là cỗ máy thất bại im lặng.

**Ghi lại mọi phép gán kèm tên nguồn và tên đích.** Khi có gì trông sai, nhật ký cho bạn biết tensor nào rơi vào đâu; lựa chọn thay thế là đọc hexdump. Dataclass `LoadReport` trong bài này theo dõi các danh sách `loaded`, `missing`, `unexpected`, và `shape_mismatch` và in một bản tóm tắt ở cuối.

**Đầu LM là bí danh liên kết trọng số, không phải một bản sao riêng.** Gán `model.lm_head.weight = model.tok_embed.weight` sau khi nạp `tok_embed` là mẫu chuẩn mực. Sao chép ma trận embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* vào một tham số `lm_head.weight` mới phá vỡ liên kết và âm thầm tăng gấp đôi số tham số của bạn.

## Sử dụng

- Bộ nạp hoạt động với bất kỳ tệp safetensors nào dùng quy ước đặt tên huấn luyện sẵn. Các tệp GPT-2 thật (small / medium / large / xl) hoạt động mà không cần đổi code; chỉ cấu hình mô hình khác.
- Cùng mẫu này mở rộng sang trọng số LLaMA, Mistral, Qwen một khi bạn cập nhật bảng ánh xạ tên. Các kiểm tra hình dạng và báo cáo giữ nguyên.
- Sinh thử sau khi nạp là một cổng nhanh: nếu các mẫu sau khi nạp trông giống các mẫu trước khi nạp, việc nạp đã không thay đổi mô hình, nghĩa là ánh xạ âm thầm bỏ sót mọi tensor.

## Bài tập

1. Thêm đối số `dtype` cho bộ nạp để ép mỗi tensor sang một dtype đích (`bfloat16`, `float16`, `float32`) trong lúc gán. Xác nhận một mô hình `float32` có thể được hạ xuống `bfloat16` và vẫn sinh được văn bản.
2. Thêm đối số `expected_layers` từ chối nạp một điểm lưu *(chú thích: bản lưu trạng thái để chạy tiếp (checkpoint))* có các chỉ số `h.N` không khớp với `num_layers` của mô hình.
3. Cắm bộ nạp vào hàm sinh văn bản của bài 35 và tạo hai mẫu cạnh nhau: một từ khởi tạo ngẫu nhiên, một từ tệp mẫu đã nạp.
4. Thêm đường xuất: ghi trạng thái mô hình hiện tại vào một tệp safetensors mới dùng quy ước đặt tên huấn luyện sẵn. Cho bộ nạp chạy vòng tròn và xác nhận báo cáo không có sai lệch hình dạng nào.
5. Mở rộng `NAME_MAP` để xử lý quy ước đặt tên LLaMA (không bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*, RMSNorm, bố cục qkv gộp) và chạy lại bộ nạp trên một tệp mẫu LLaMA bạn tự tạo.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|-----------|-------------------|-----------------|
| Bảng ánh xạ tên | "Ánh xạ lại khóa" | Hàm từ tên tensor huấn luyện sẵn sang tên tham số cục bộ; thường là một dict theo nghĩa đen với một mục mỗi chỉ số lớp được mở rộng qua vòng lặp |
| Sai lệch hình dạng | "Hình dạng xấu" | Tensor huấn luyện sẵn tồn tại dưới tên đã ánh xạ nhưng các chiều của nó không khớp tham số cục bộ; bộ nạp từ chối gán và ghi lại cặp đó |
| Chuyển vị khi nạp | "Bố cục conv1d" | GPT-2 đã công bố lưu các phép chiếu attention và MLP ở dạng chuyển vị của thứ nn.Linear mong đợi; bộ nạp chuyển vị trong lúc gán |
| Bí danh liên kết trọng số | "Đầu LM dùng chung" | Gán model.lm_head.weight = model.tok_embed.weight để đầu mô hình và embedding dùng chung bộ nhớ; vì thế đầu mô hình không có trong tệp |
| Báo cáo nạp | "Tóm tắt độ bao phủ" | Một dataclass nhỏ theo dõi các danh sách loaded, missing, unexpected, và shape_mismatch; in nó ra là cách bạn biết việc nạp có thành công hay không |

## Đọc thêm

- Phase 19 bài 35 cho kiến trúc nhận các trọng số này.
- Phase 19 bài 36 cho vòng lặp huấn luyện tạo ra một điểm lưu có cùng hình dạng.
- Phase 10 bài 11 (lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)*) cho việc nên làm gì với trọng số đã nạp khi bộ nhớ eo hẹp.
- Phase 10 bài 13 (xây dựng một đường ống LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* hoàn chỉnh) cho vòng đời đầy đủ quanh việc nạp và suy luận.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/training-loop-eval) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/classifier-finetuning)
