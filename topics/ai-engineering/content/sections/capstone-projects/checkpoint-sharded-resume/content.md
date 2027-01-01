---
schema: 1
id: checkpoint-sharded-resume
legacyId: phase-19-capstone-projects/80-checkpoint-sharded-resume
title: Điểm lưu phân mảnh và khôi phục nguyên tử
order: 78
numLabel: "80"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài 42-49 của Track C, Phase 19
summary: Một công việc huấn luyện 70 tỷ tham số bị tạm dừng vì lỗi nút vài giờ
  một lần. Định dạng checkpoint quyết định việc bạn mất 30 phút hay 30 giờ.
  Checkpoint phân mảnh ghi mảnh của mọi rank song song và ghi lại quyền sở hữu
  trong một manifest. Khi khôi phục, mỗi rank tải mảnh của mình từ tệp riêng,
  dựng lại trạng thái trên cùng kích thước thế giới (world size), và bộ tối ưu
  bước tiếp như thể chưa có chuyện gì xảy ra. Ghi nguyên tử ngăn một checkpoint
  làm dở dang đầu độc lần khôi phục kế tiếp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/80-checkpoint-sharded-resume/docs/en.md
---

## Mục tiêu học tập

- Lưu một checkpoint đa rank dưới dạng một tệp mảnh cho mỗi rank cộng với một manifest ghi lại rank nào sở hữu phần nào.
- Dùng mẫu ghi nguyên tử (ghi vào đường dẫn tạm rồi đổi tên) để một vụ crash giữa chừng không bao giờ tạo ra checkpoint dở dang.
- Khôi phục từ manifest, xác minh trạng thái bằng nhau từng byte cho cả tham số fp16 lẫn trạng thái bộ tối ưu ZeRO trên mọi rank.
- Bảo vệ lược đồ manifest trước ba chế độ lỗi: thay đổi kích thước thế giới, lệch số lượng mảnh và ghi dở dang.

## Vấn đề

Một checkpoint thông thường đọc toàn bộ tham số và trạng thái bộ tối ưu vào rank 0, gom chúng lại rồi ghi ra một tệp duy nhất. Với một mô hình 70B, đó là 1.1 TB trạng thái đi qua cổng mạng của một rank. Thao tác ghi chặn mọi rank khác vì chúng nhàn rỗi chờ gom dữ liệu. Băng thông IO bị giới hạn bởi liên kết mạng của một GPU chậm nhất, không phải băng thông tổng. Trên một cụm thật, bước gom-rồi-ghi có thể lâu hơn cả giờ huấn luyện trước đó, nghĩa là công việc ghi được chưa tới một checkpoint mỗi ngày huấn luyện.

Checkpoint phân mảnh đảo ngược mẫu này: mỗi rank ghi mảnh của riêng nó ra tệp riêng, song song. Manifest ghi lại rank nào sở hữu mảnh nào để khi khôi phục có thể đặt từng mảnh trở lại đúng chỗ. Băng thông ghi tổng hợp tăng theo cụm. Một checkpoint 1 TB mất 4 giờ qua một rank sẽ mất 4 phút qua 64 rank. Ngoài ra, manifest cho bạn một hợp đồng cho những lần khôi phục không tương thích: thay đổi kích thước thế giới có thể phát hiện được, ghi dở dang có thể phát hiện được, và đường tải có thể báo lỗi to tiếng thay vì âm thầm dùng dữ liệu cũ.

## Khái niệm

```mermaid
flowchart TD
  S0[rank 0 state] --> W0[write rank0.bin.tmp]
  S1[rank 1 state] --> W1[write rank1.bin.tmp]
  S2[rank 2 state] --> W2[write rank2.bin.tmp]
  S3[rank 3 state] --> W3[write rank3.bin.tmp]
  W0 & W1 & W2 & W3 --> M[write manifest.json.tmp]
  M --> R[rename all .tmp to final names]
  R --> Done[checkpoint complete]
```

### Lược đồ manifest

```json
{
  "world_size": 4,
  "step": 1234,
  "wall_clock_seconds": 4521,
  "shards": [
    {"rank": 0, "path": "rank0.bin", "sha256": "...", "param_shard_offset": 0, "param_shard_numel": 65536},
    {"rank": 1, "path": "rank1.bin", "sha256": "...", "param_shard_offset": 65536, "param_shard_numel": 65536}
  ],
  "schema_version": 1
}
```

Ba trường mang tính chịu lực. `world_size` khiến một lần khôi phục trên kích thước khác báo lỗi to tiếng thay vì âm thầm làm hỏng dữ liệu. `sha256` trên mỗi mảnh bắt được các lần ghi dở dang hoặc bị hỏng. `param_shard_offset` và `param_shard_numel` trên mỗi mảnh cho phép bộ tải dựng lại tensor tham số phẳng tại đúng vị trí.

### Ghi nguyên tử

Mẫu tiêu chuẩn: ghi từng mảnh vào `<name>.tmp`, ghi manifest vào `manifest.json.tmp`, fsync từng tệp, đổi tên các mảnh, rồi đổi tên manifest sau cùng. Một lệnh rename POSIX trong cùng hệ thống tệp là nguyên tử: hoặc tệp mới có đầy đủ, hoặc tệp cũ vẫn còn. Một tập hợp các lệnh rename không phải là một giao dịch, nên lệnh đổi tên manifest là điểm commit, và bộ tải kiểm tra mọi mảnh đối chiếu với hash trong manifest. Ghi mỗi checkpoint vào thư mục bước riêng của nó; khi đó một vụ crash trước lệnh đổi tên manifest để lại checkpoint trước đó vẫn là bản đang hoạt động. Dùng lại một thư mục sẽ phá vỡ bảo đảm đó, vì việc đổi tên các mảnh thay thế các mảnh cũ trước khi manifest mới được ghi xong. Nếu không ghi nguyên tử, một vụ crash có thể để lại một mảnh dở dang với một manifest đã có mặt trỏ tới nó, và lần tải sẽ làm hỏng trạng thái bộ tối ưu khi khôi phục.

### Ba chế độ lỗi mà lược đồ phải phòng thủ

| Lỗi | Triệu chứng | Phòng thủ |
|---------|---------|---------|
| Thay đổi kích thước thế giới | khôi phục trên N=8 bằng manifest từ N=4 | lệch world_size trong manifest, báo lỗi to tiếng |
| Lệch số lượng mảnh | khôi phục thấy ít tệp rank*.bin hơn số mảnh trong manifest | liệt kê các mảnh, xác minh từng mảnh đều tồn tại |
| Ghi dở dang | tệp mảnh bị cắt cụt giữa lúc flush | xác minh sha256 khi tải |

Mỗi lớp phòng thủ từ chối sớm một lần tải xấu; phương án thay thế là hỏng âm thầm và chỉ lộ ra 100 bước sau khi loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* trở thành NaN.

### Vì sao dùng tệp theo từng rank, không phải một tệp lớn

Ghi đồng thời vào một tệp qua `O_APPEND` hoạt động trên POSIX với các lần ghi căn biên byte, nhưng trên thực tế các offset trong một mảnh trải trên những vùng cỡ MB và chi phí khóa lấn át. Tệp theo từng rank không có tranh chấp và hưởng lợi từ việc phân tán dữ liệu (striping) khi hệ thống tệp bên dưới là hệ thống song song (Lustre, GPFS). Các stack production (DeepSpeed, FSDP, NeMo) đều dùng tệp theo từng rank vì lý do đó.

![Sơ đồ minh họa](assets/ci-sharded-checkpoint.png)

## Xây dựng

`code/main.py` triển khai:

- Dataclass `ShardManifest` với lược đồ ở trên cùng `to_json`/`from_json`.
- `save_sharded(state_dict_per_rank, dir, step)` ghi trạng thái nhị phân của mọi rank ra tệp riêng bằng mẫu ghi nguyên tử tạm-rồi-đổi-tên, rồi ghi manifest.
- `load_sharded(dir, expected_world_size)` đọc manifest, xác minh sha256 của từng mảnh và trả về state dict theo từng rank.
- Một bài kiểm tra khứ hồi: dựng trạng thái theo từng rank, lưu, tải, khẳng định bằng nhau từng byte.

Chạy nó:

```bash
python3 code/main.py
```

Kết quả: 4 tệp mảnh cùng manifest được ghi, rồi tải lại với xác minh bằng nhau từng byte.

## Các mẫu production trong thực tế

Ba mẫu giúp checkpoint đủ vững chắc để triển khai.

**Ghi bất đồng bộ.** Các stack production phát lệnh ghi checkpoint trên một luồng hoặc tiến trình riêng để huấn luyện tiếp tục. Rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* nằm ở checkpoint kế tiếp: không bắt đầu lần lưu mới cho tới khi lần trước hoàn tất. Cờ `async_io` của DeepSpeed làm đúng việc này. Bài học giữ thao tác ghi đồng bộ để các bước được thấy rõ.

**Đĩa nhanh cục bộ trước, rồi tải lên bất đồng bộ.** Ghi vào NVMe cục bộ (nhanh) rồi tải lên S3 hoặc GCS bất đồng bộ. Mẫu hai tầng giữ checkpoint trong cụm nhanh để khôi phục trong khi vẫn đưa một bản sao bền vững ra ngoài cụm để lưu trữ. Manifest mang đường dẫn cục bộ; manifest tải lên mang đường dẫn từ xa.

**Luân chuyển checkpoint rất quan trọng.** Các lần chạy production giữ K checkpoint gần nhất (thường là 3-5) và luân chuyển cái cũ nhất. Không có luân chuyển, đĩa sẽ đầy giữa chừng và checkpoint kế tiếp thất bại. Với luân chuyển, lần lưu kế tiếp xóa cái cũ nhất trước, giải phóng ngân sách.

## Sử dụng

Các mẫu production:

- **Checkpoint của DeepSpeed.** `deepspeed.save_checkpoint(tag=step)` ghi các tệp theo từng rank và một tệp `latest` trỏ tới tag đang hoạt động.
- **Checkpoint của PyTorch FSDP.** `torch.distributed.checkpoint` lưu trạng thái phân mảnh với một `Planner` quyết định bố cục theo từng rank.
- **NeMo.** Bọc DeepSpeed và FSDP bằng một API `save_to_checkpoint` thống nhất có thêm metadata.

## Đưa vào vận hành

Bài 81 lưu một checkpoint phân mảnh của lần chạy DDP+ZeRO đầu-cuối và tải lại nó trên cùng kích thước thế giới để chứng minh hợp đồng khôi phục được giữ vững.

## Bài tập

1. Thêm ghi bất đồng bộ: khởi động việc lưu trong một luồng và để huấn luyện tiếp tục. Chặn lần lưu kế tiếp cho tới khi lần trước hoàn tất.
2. Thêm luân chuyển `last_5_steps`: giữ 5 checkpoint gần nhất, xóa cái cũ nhất trước khi lưu cái mới.
3. Thêm một đường xác minh nhanh chỉ dùng CRC cho vòng lặp trong nhân (luân chuyển biến một checkpoint thành bản đang hoạt động mới mà không cần toàn bộ sha256).
4. Thêm tải xuyên kích thước thế giới: cân bằng lại các mảnh từ N=4 sang N=8 bằng cách đọc manifest, nối lại và chia mảnh lại.
5. Thêm tải lên một S3 giả (một thư mục thứ hai) và ghi manifest tải lên. Bảo vệ chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* lưu trữ hai tầng.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|----------------|------------------------|
| Checkpoint phân mảnh | "Lưu theo từng rank" | Mỗi rank ghi tệp mảnh của riêng nó song song |
| Manifest | "Chỉ mục" | Tệp JSON ghi đường dẫn mảnh, offset và sha256 |
| Ghi nguyên tử | "tệp tạm rồi đổi tên" | Ghi vào .tmp rồi rename POSIX để một vụ crash vẫn để tệp cũ hoạt động |
| Ghi dở dang | "Mảnh bị cắt cụt" | Một vụ crash trong lúc ghi tạo ra mảnh hỏng; sha256 bắt được |
| Luân chuyển | "Giữ K bản cuối" | Xóa checkpoint cũ nhất trước khi ghi cái mới để giới hạn dung lượng đĩa |

## Đọc thêm

- [Checkpoint của DeepSpeed](https://deepspeed.readthedocs.io/en/latest/model-checkpointing.html)
- [PyTorch torch.distributed.checkpoint](https://pytorch.org/docs/stable/distributed.checkpoint.html)
- [Tính nguyên tử của rename POSIX](https://pubs.opengroup.org/onlinepubs/9699919799/functions/rename.html)
- Phase 19 Bài 78 - trạng thái ZeRO mà checkpoint này được định hình để lưu
- Phase 19 Bài 81 - bản demo đầu-cuối khứ hồi trạng thái đã lưu

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/pipeline-parallel) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-distributed-train)
