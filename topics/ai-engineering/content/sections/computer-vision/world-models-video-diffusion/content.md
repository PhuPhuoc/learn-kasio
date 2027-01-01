---
schema: 1
id: world-models-video-diffusion
legacyId: phase-04-computer-vision/28-world-models-video-diffusion
title: Mô hình thế giới và khuếch tán video
order: 28
numLabel: "28"
durationMin: 75
type: Lý thuyết và thực hành
language: Python
prereq: Phase 04, bài 10, 12 và 23
summary: Mô hình dự đoán các giây tiếp theo có thể mô phỏng cảnh. Đưa thêm hành
  động vào điều kiện để cảnh phản ứng theo điều khiển.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md
---

## Mục tiêu học tập

- Phân biệt sinh video theo prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* với world model có điều kiện hành động.
- Mô tả video DiT, patch không gian–thời gian, mã vị trí 3D và attention.
- Theo dõi mô hình thế giới trong robot, từ VLM lập kế hoạch qua mô phỏng đến động lực học nghịch.
- So Sora 2, Genie 3, GWM-1 Worlds, Wan-Video và HunyuanVideo cho video sáng tạo, tương tác hoặc sinh cảnh giao thông.

## Vấn đề

Sinh chuỗi dài cần duy trì vật thể, chuyển động, trọng lực, quan hệ nguyên nhân và phong cách. Nếu tương lai phụ thuộc hành động như đi trái hay mở cửa, mô hình có thể thử vai trò trình mô phỏng game, lái xe hoặc robot. Bài gốc nêu Genie 3 và GWM-1 Worlds cho cảnh tương tác, Sora 2 cho sinh video có âm thanh đồng bộ, và Cosmos-Drive, Gaia-2, DrivingWorld cho tổng hợp cảnh lái xe. Các hướng này nối sinh ảnh, hiểu video và lập kế hoạch.

## Khái niệm

### Ba họ mô hình

```mermaid
flowchart TD
    P["Prompt và ngữ cảnh ảnh"] --> V["Sinh video theo prompt"]
    S["Quan sát và hành động"] --> W["Mô phỏng tương tác"]
    L["Trạng thái latent và hành động"] --> R["Dự đoán latent, phần thưởng và trạng thái tiếp"]
```

Sora 2 sinh video theo prompt. Genie 3, GWM-1 Worlds, Mirage/Magica mô hình hóa phản ứng với hành động trong rollout. DreamerV3 và họ world model RL học động lực và phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* trong latent, tập trung vào hiệu quả lấy mẫu thay vì kết xuất đẹp.

### Kiến trúc video DiT

Latent dạng `(C,T,H,W)`. Chia theo patch có kích thước `(P_t,P_h,P_w)`. Khi các chiều chia hết, số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* là $(T/P_t)(H/P_h)(W/P_w)$. Mỗi token có vị trí $(t,h,w)$ biểu diễn bằng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* học được hoặc rotary.

- **Joint** cho mọi token tương tác, $O(N^2)$.
- **Divided** tách thời gian ở từng vị trí, chi phí $(HW)T^2 $, và không gian ở từng khung, $ T(HW)^2$ trên lưới token.
- **Window** giới hạn attention cục bộ theo $(t,h,w)$ như Video Swin.

TimeSformer dùng dạng tách. Video DiT có thể phối hợp các kiểu attention với AdaLN và mục tiêu rectified flow của bài 23.

### Điều kiện hành động tiềm ẩn

Genie học biến latent biểu diễn sự thay đổi giữa hai khung. Mô hình dự đoán khung kế theo latent action đó, nên cùng trạng thái có thể cho tương lai khác khi chọn điều khiển khác. Mô hình sinh video thuần dùng prompt làm điều kiện cho chuỗi, ít phù hợp nếu cần điều khiển từng bước trong phiên tương tác.

### Hợp lý vật lý

Cần theo dõi độ bền vật thể, trọng lượng, thăng bằng, va chạm và kết quả hành động. Thử phản hồi như một vật rơi hay nhân vật nhảy hụt, rồi chấm độ hợp lý. Các lỗi như ly uống nước biến dạng hoặc thức ăn thay đổi trạng thái bất nhất minh họa rằng video đẹp chưa đủ làm mô phỏng vật lý.

### World model cho cảnh lái xe

Mô hình nhận điều kiện như quỹ đạo, hộp hoặc bản đồ. Bài nêu Cosmos-Drive-Dreams cho sinh cảnh lái xe, Gaia-2 cho đánh giá chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* theo quỹ đạo, DrivingWorld cho thay đổi thời tiết, giờ và giao thông, Vista cho cảnh phản ứng theo điều khiển. Cảnh tổng hợp có thể bổ sung tình huống hiếm như ngã tư đóng băng hay người băng qua đường đêm, rồi cần đánh giá đối chiếu dữ liệu thật.

### VLM, mô phỏng video và động lực học nghịch

1. VLM đọc mục tiêu như “nhấc cốc đỏ” rồi lập kế hoạch cấp cao.
2. Mô hình video mô phỏng các quan sát sau $N$ khung nếu làm theo hành động.
3. Động lực học nghịch đề xuất lệnh điều khiển có thể đưa trạng thái hiện tại đến trạng thái mục tiêu.

Sau khi thực thi, đưa quan sát trở lại vòng lặp. Genie Envisioner là một ví dụ được bài nêu.

### Đánh giá

- **Chất lượng thị giác** · FVD hoặc đánh giá người xem.
- **Bám prompt** · CLIPScore theo khung, đánh giá hỏi đáp.
- **Hợp lý vật lý** · Chấm trên bộ tình huống định sẵn, ví dụ VBench.
- **Điều khiển được** · Hành động và quan sát có nhất quán, thử quay lại trạng thái trước có tái hiện được không.

### Các họ mô hình trong bài

| Họ | Ứng dụng và dạng đầu ra được bài nêu |
| --- | --- |
| Sora 2 | Video theo chữ, có thể kèm âm thanh. Truy cập theo dịch vụ |
| Runway Gen-5 | Video ngắn từ chữ hoặc ảnh |
| GWM-1 Worlds | Chuỗi cảnh tương tác |
| Genie 3 | Môi trường điều khiển từ ảnh, truy cập nghiên cứu theo mốc bài |
| Wan-Video 2.1 | Họ mô hình có bản 14B cho sinh clip, xem checkpoint cụ thể |
| HunyuanVideo | Họ mô hình khoảng 13B, chạy theo cấu hình trọng số |
| Cosmos / Cosmos-Drive | Họ 7–14B theo mốc bài, tổng hợp cảnh lái xe |
| Magica / Mirage 2 | Môi trường điều chỉnh được theo hành động |

Thời lượng, độ phân giải và quyền sử dụng phụ thuộc phiên bản. Các mốc của bảng gốc mô tả các hướng triển khai, không thay thông số model card.

![Một trạng thái 2D minh họa hai tương lai theo hành động; vật cản vẫn ở nguyên vị trí.](assets/v4-world-rollout.png)

*Một trạng thái 2D minh họa hai tương lai theo hành động; vật cản vẫn ở nguyên vị trí.*

## Thực hành

### Bước 1. Chia patch video 3D

```python
import torch
import torch.nn as nn


class VideoPatch3D(nn.Module):
    def __init__(self, in_channels=4, dim=64, patch_t=2, patch_h=2, patch_w=2):
        super().__init__()
        self.proj = nn.Conv3d(
            in_channels, dim,
            kernel_size=(patch_t, patch_h, patch_w),
            stride=(patch_t, patch_h, patch_w),
        )
        self.patch_t = patch_t
        self.patch_h = patch_h
        self.patch_w = patch_w

    def forward(self, x):
        # x: (N, C, T, H, W)
        x = self.proj(x)
        n, c, t, h, w = x.shape
        tokens = x.reshape(n, c, t * h * w).transpose(1, 2)
        return tokens, (t, h, w)
```

Conv 3D có stride bằng kernel chia đồng thời theo ba trục. Patch 2 tạo lưới $(T/2,H/2,W/2)$ khi kích thước chia hết.

### Bước 2. Mã hóa vị trí theo ba chiều

```python
def rope_3d(tokens, t_dim, h_dim, w_dim, grid):
    """
    tokens: (N, T*H*W, D)
    grid: (T, H, W) sizes
    t_dim + h_dim + w_dim == D
    """
    T, H, W = grid
    n, seq, d = tokens.shape
    if t_dim + h_dim + w_dim != d:
        raise ValueError(f"t_dim+h_dim+w_dim ({t_dim}+{h_dim}+{w_dim}) must equal D={d}")
    assert seq == T * H * W
    t_idx = torch.arange(T, device=tokens.device).repeat_interleave(H * W)
    h_idx = torch.arange(H, device=tokens.device).repeat_interleave(W).repeat(T)
    w_idx = torch.arange(W, device=tokens.device).repeat(T * H)
    # Simplified: just scale channels by frequencies. Real RoPE rotates pairs.
    freqs_t = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(t_dim // 2, device=tokens.device) / (t_dim // 2))
    freqs_h = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(h_dim // 2, device=tokens.device) / (h_dim // 2))
    freqs_w = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(w_dim // 2, device=tokens.device) / (w_dim // 2))
    emb_t = torch.cat([torch.sin(t_idx[:, None] * freqs_t), torch.cos(t_idx[:, None] * freqs_t)], dim=-1)
    emb_h = torch.cat([torch.sin(h_idx[:, None] * freqs_h), torch.cos(h_idx[:, None] * freqs_h)], dim=-1)
    emb_w = torch.cat([torch.sin(w_idx[:, None] * freqs_w), torch.cos(w_idx[:, None] * freqs_w)], dim=-1)
    return tokens + torch.cat([emb_t, emb_h, emb_w], dim=-1)
```

Code minh họa với dạng cộng đơn giản. RoPE thật quay theo từng cặp kênh ở mỗi tần số.

### Bước 3. Khối attention tách

```python
class DividedAttentionBlock(nn.Module):
    def __init__(self, dim=64, heads=2):
        super().__init__()
        self.time_attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.space_attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.ln1 = nn.LayerNorm(dim)
        self.ln2 = nn.LayerNorm(dim)
        self.ln3 = nn.LayerNorm(dim)
        self.mlp = nn.Sequential(nn.Linear(dim, 4 * dim), nn.GELU(), nn.Linear(4 * dim, dim))

    def forward(self, x, grid):
        T, H, W = grid
        n, seq, d = x.shape
        # time attention: same (h, w), across t
        xt = x.view(n, T, H * W, d).permute(0, 2, 1, 3).reshape(n * H * W, T, d)
        a, _ = self.time_attn(self.ln1(xt), self.ln1(xt), self.ln1(xt), need_weights=False)
        xt = (xt + a).reshape(n, H * W, T, d).permute(0, 2, 1, 3).reshape(n, seq, d)
        # space attention: same t, across (h, w)
        xs = xt.view(n, T, H * W, d).reshape(n * T, H * W, d)
        a, _ = self.space_attn(self.ln2(xs), self.ln2(xs), self.ln2(xs), need_weights=False)
        xs = (xs + a).reshape(n, T, H * W, d).reshape(n, seq, d)
        xs = xs + self.mlp(self.ln3(xs))
        return xs
```

Attention thời gian giữ vị trí không gian, attention không gian giữ khung thời gian. Tổng chi phí theo lưới là $O(HW\,T^2+T(HW)^2)$ thay cho $ O((THW)^2)$.

### Bước 4. Ghép TinyVideoDiT

```python
class TinyVideoDiT(nn.Module):
    def __init__(self, in_channels=4, dim=64, depth=2, heads=2):
        super().__init__()
        self.patch = VideoPatch3D(in_channels=in_channels, dim=dim, patch_t=2, patch_h=2, patch_w=2)
        self.blocks = nn.ModuleList([DividedAttentionBlock(dim, heads) for _ in range(depth)])
        self.out = nn.Linear(dim, in_channels * 2 * 2 * 2)

    def forward(self, x):
        tokens, grid = self.patch(x)
        for blk in self.blocks:
            tokens = blk(tokens, grid)
        return self.out(tokens), grid
```

Khung này minh họa cấu trúc và hình dạng tensor. Huấn luyện và sampler là các phần cần thêm để sinh được video.

### Bước 5. Kiểm tra hình dạng

```python
vid = torch.randn(1, 4, 8, 16, 16)  # (N, C, T, H, W)
model = TinyVideoDiT()
out, grid = model(vid)
print(f"input  {tuple(vid.shape)}")
print(f"tokens grid {grid}")
print(f"output {tuple(out.shape)}")
```

Lưới mong đợi `(4,8,8)` với 256 token. Ví dụ trả `(1,256,32)` cho đầu chiếu patch có 32 giá trị. Có thể gấp lại thành video đúng số chiều ban đầu.

## Áp dụng

Theo các hướng trong bài, Sora/Runway là mô hình phục vụ qua dịch vụ, Wan/Hunyuan là các họ có thể tự chạy tùy trọng số, Cosmos-Drive dành cho cảnh giao thông và Genie 3 cho mô phỏng tương tác. Một demo có thể bắt đầu từ mô hình video rồi thêm adapter latent action. Với robot, thử chu trình mục tiêu → kế hoạch VLM → rollout → động lực học nghịch → quan sát mới.

## Đầu ra của bài

- `outputs/prompt-video-model-picker.md` · Chọn họ mô hình theo tác vụ, điều khoản và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.
- `outputs/skill-physical-plausibility-checks.md` · Kiểm tra tính liên tục, trọng lực và sự tồn tại của vật trong chuỗi.

## Bài tập

1. **Dễ.** Tính số token video 360p dài 5 giây với patch thời gian 2, không gian 8 × 8. Nêu fps và chiều rộng sử dụng, xử lý biên nếu không chia hết, rồi ước lượng bộ nhớ attention.
2. **Vừa.** Thay divided attention bằng joint attention trong ví dụ. Đo dạng tensor, đếm tham số và giải thích chi phí khi tăng độ dài video.
3. **Khó.** Dùng bộ ba `(frame_t, action_t, frame_{t+1})` từ một game 2D đơn giản. Huấn luyện DiT nhỏ có điều kiện embedding hành động. Chứng minh cùng frame đầu nhưng hành động khác tạo frame sau khác.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| World model | Dự đoán quan sát hoặc trạng thái sau theo trạng thái và hành động |
| Video DiT | Transformer diffusion xử lý patch 3D |
| Latent action | Biến điều khiển rời rạc hoặc liên tục suy ra từ khung |
| Divided attention | Tách attention thời gian và không gian |
| Tính bền vật thể | Cùng vật phải giữ sự tồn tại qua quan sát |
| FVD | Khoảng cách Fréchet giữa đặc trưng video |
| Động lực học nghịch | Suy hành động nối hai trạng thái |
| Cosmos-Drive | Họ mô hình sinh cảnh lái xe cho mô phỏng và đánh giá |

## Đọc thêm

[Sora technical report (OpenAI)](https://openai.com/index/video-generation-models-as-world-simulators/)  
[Genie: Generative Interactive Environments (Bruce et al., 2024)](https://arxiv.org/abs/2402.15391) · Môi trường tương tác và latent action.  
[TimeSformer (Bertasius et al., 2021)](https://arxiv.org/abs/2102.05095) · Attention tách trong video.  
[DreamerV3 (Hafner et al., 2023)](https://arxiv.org/abs/2301.04104) · World model latent trong học tăng cường.  
[Cosmos-Drive-Dreams (NVIDIA, 2025)](https://research.nvidia.com/labs/toronto-ai/cosmos-drive-dreams/) · Sinh cảnh lái xe.  
[Top 10 Video Generation Models 2026 (DataCamp)](https://www.datacamp.com/blog/top-video-generation-models)  
[From Video Generation to World Model — survey repo](https://github.com/ziqihuangg/Awesome-From-Video-Generation-to-World-Model/)

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/multi-object-tracking) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision)
