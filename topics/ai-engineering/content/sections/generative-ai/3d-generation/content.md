---
schema: 1
id: 3d-generation
legacyId: phase-08-generative-ai/12-3d-generation
title: Sinh nội dung 3D
order: 12
numLabel: "12"
durationMin: 45
type: Học kiến thức và thực hành
language: Python
prereq: Phase 04 (Thị giác máy tính), Phase 08 · Bài 07 (Latent Diffusion)
summary: Sinh 3D tận dụng tốt mô hình 2D. 3D Gaussian Splatting là bước tiến nổi
  bật năm 2023. Từ 2024 đến 2026, nhiều hướng kết hợp diffusion đa góc nhìn với
  tái dựng 3D để tạo vật thể hoặc cảnh từ một prompt hay ảnh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/12-3d-generation/docs/en.md
---

## Bài toán

- **Biểu diễn.** Mesh, đám mây điểm, lưới voxel, trường khoảng cách có dấu (SDF), trường bức xạ nơ-ron (NeRF) và Gaussian 3D có đánh đổi khác nhau.
- **Thiếu dữ liệu.** ImageNet có khoảng 14 triệu ảnh. Objaverse-XL (2023) có khoảng 10 triệu vật thể 3D với chất lượng không đồng đều.
- **Bộ nhớ.** Lưới 512³ chứa hơn 134 triệu voxel. Với NeRF, một ảnh render có thể cần hàng triệu điểm lấy mẫu trên tổng các tia. Sinh nội dung còn đòi hỏi học phân phối của nhiều cảnh.
- **Giám sát.** Với ảnh 2D ta có pixel. Với 3D thường chỉ có một số góc nhìn 2D và cần suy ra hình dạng.

Một pipeline phổ biến làm hai việc. Đầu tiên, mô hình diffusion sinh ảnh 2D từ nhiều góc nhìn. Tiếp theo, khớp biểu diễn 3D, thường là Gaussian splatting, với các ảnh đó.

## Khái niệm

```mermaid
flowchart TD
    A["Ảnh hoặc prompt"] --> B["Diffusion đa góc nhìn"]
    P["Tư thế camera"] --> B
    B --> V["Các ảnh nhất quán"]
    V --> R["Bộ tái dựng 3D"]
    R --> G["Gaussian, NeRF hoặc mesh"]
    G --> N["Render góc nhìn mới"]
```

### Biểu diễn 3D Gaussian Splatting (Kerbl và cộng sự, 2023)

Biểu diễn cảnh bằng đám mây khoảng một triệu Gaussian 3D. Mỗi Gaussian có các tham số vị trí (3), scale (3), quaternion hướng (4), độ trong (1) và hệ số màu spherical harmonics (48 ở bậc 3, hoặc 3 nếu chỉ lấy bậc 0). Cấu hình bậc 3 cho 59 tham số theo cách tham số hóa này.

Render bằng cách chiếu Gaussian lên mặt phẳng ảnh rồi trộn alpha theo chiều sâu. Phép render khả vi nên có thể khớp bằng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent với ảnh tham chiếu. Bài gốc nêu mốc khoảng 100 fps ở 1080p trên RTX 4090 và 5–30 phút khớp một cảnh trên GPU phổ thông, tùy cảnh.

Hai hướng mở rộng từ 2023–2024:

- **Sinh Gaussian splat.** LGM dự đoán đám mây Gaussian từ một hoặc vài ảnh. LRM và InstantMesh theo hướng tái dựng trực tiếp với biểu diễn đầu ra khác, ví dụ triplane hoặc mesh.
- **4D Gaussian Splatting.** Mô tả cảnh động bằng sự biến thiên của Gaussian theo thời gian.

### Diffusion đa góc nhìn

Tinh chỉnh mô hình diffusion ảnh để sinh nhiều góc nhìn nhất quán của cùng một vật thể từ prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hoặc ảnh đơn. Ví dụ Zero123, MVDream, SV3D và CAT3D. Pipeline thường sinh 4–16 góc nhìn quanh vật rồi khớp Gaussian splatting hoặc NeRF.

### Các pipeline text-to-3D và image-to-3D

| Mô hình | Đầu vào | Đầu ra | Thời gian tham khảo |
|---|---|---|---|
| DreamFusion (2022) | Văn bản | NeRF qua SDS | Khoảng 1 giờ mỗi vật thể |
| Magic3D | Văn bản | Mesh cùng texture | Khoảng 40 phút |
| Shap-E (2023) | Văn bản | Biểu diễn 3D ẩn | Khoảng 1 phút |
| SJC/ProlificDreamer | Văn bản | NeRF hoặc mesh | Khoảng 30 phút |
| LRM (2023) | Ảnh | Triplane | Khoảng 5 giây |
| InstantMesh (2024) | Ảnh | Mesh | Khoảng 10 giây |
| SV3D (2024) | Ảnh | Góc nhìn mới | Khoảng 2 phút |
| CAT3D (2024) | 1–64 ảnh | NeRF 3D | Khoảng 1 phút |
| TripoSR (2024) | Ảnh | Mesh | Khoảng 1 giây |
| Meshy 4 | Văn bản và ảnh | Mesh PBR | Khoảng 30 giây |
| Rodin Gen-1.5 | Văn bản và ảnh | Mesh PBR | Khoảng 60 giây |
| Tencent Hunyuan3D 2.0 (2025) | Ảnh | Mesh | Khoảng 30 giây |

Hướng 2025–2026 theo bài gốc là sinh mesh có vật liệu PBR để dùng trong game engine. Diffusion đa góc nhìn vẫn là một bước trung gian hiệu quả cho vật thể đa dạng.

### NeRF để đối chiếu

Neural Radiance Field (Mildenhall và cộng sự, 2020) dùng MLP nhận tọa độ `(x, y, z)` cùng hướng nhìn và dự đoán màu, mật độ. Render bằng tích phân dọc tia. NeRF cho góc nhìn mới chất lượng cao nhưng bản cơ sở render chậm. Gaussian splatting phù hợp hơn cho nhiều ứng dụng thời gian thực.

![Ba camera biết góc nhìn quan sát cùng vật thể. Tái dựng 3D dùng các cấu trúc khớp nhau qua các ảnh.](assets/v4-3d-multiview.png)

*Ba camera biết góc nhìn quan sát cùng vật thể. Tái dựng 3D dùng các cấu trúc khớp nhau qua các ảnh.*

## Tự xây dựng

`code/main.py` minh họa khớp Gaussian splatting 2D. Biểu diễn ảnh đích tổng hợp có gradient mượt bằng tổng các Gaussian 2D, rồi tối ưu bằng gradient descent. Hai thao tác chính là render xuôi và tối ưu tham số theo sai số tái tạo.

### Bước 1. Gaussian splat 2D

```python
def gaussian_at(x, y, gaussian):
    px, py = gaussian["pos"]
    sigma = gaussian["sigma"]
    d2 = (x - px) ** 2 + (y - py) ** 2
    return math.exp(-d2 / (2 * sigma * sigma))
```

### Bước 2. Render bằng cách cộng các splat

```python
def render(image_size, gaussians):
    img = [[0.0] * image_size for _ in range(image_size)]
    for g in gaussians:
        for y in range(image_size):
            for x in range(image_size):
                img[y][x] += g["color"] * gaussian_at(x, y, g)
    return img
```

Gaussian splatting 3D sắp Gaussian theo độ sâu và ghép alpha theo thứ tự. Ví dụ 2D lấy tổng để đơn giản hóa.

### Bước 3. Khớp bằng gradient descent

```python
for step in range(steps):
    pred = render(size, gaussians)
    loss = mse(pred, target)
    gradients = compute_grads(pred, target, gaussians)
    update(gaussians, gradients, lr)
```

## Những lỗi thường gặp

- **Góc nhìn thiếu nhất quán.** Sinh bốn ảnh độc lập có thể cho các hình dạng khác nhau, khiến kết quả 3D bị mờ. Dùng diffusion đa góc nhìn với attention chia sẻ.
- **Suy đoán mặt khuất.** Một ảnh không cung cấp thông tin trực tiếp về mặt sau. Chất lượng phụ thuộc prior và mức nhất quán của các góc nhìn được sinh.
- **Quá nhiều splat.** Nếu không giới hạn, quá trình huấn luyện có thể phát triển tới hàng triệu splat và overfit. Dùng quy tắc densification cùng pruning của 3DGS.
- **Lỗi topo.** Mesh từ SDF có thể bị lỗ hoặc tự giao. Dùng bước remesh, chẳng hạn voxel remesh trong Blender, trước khi đưa vào sử dụng.
- **Giấy phép dữ liệu.** Objaverse gồm nhiều giấy phép. Điều kiện sử dụng thương mại tùy tài sản và mô hình.

## Ứng dụng

| Tác vụ | Phương án theo bài gốc |
|---|---|
| Tái dựng cảnh từ ảnh chụp | 3DGS, Gsplat hoặc Scaniverse |
| Tạo vật thể cho game từ chữ | Meshy 4 hoặc Rodin Gen-1.5 với vật liệu PBR |
| Ảnh sang vật thể 3D | Hunyuan3D 2.0, TripoSR hoặc InstantMesh |
| Tạo góc nhìn mới từ ít ảnh | CAT3D hoặc SV3D |
| Tái dựng cảnh động | 4D Gaussian Splatting |
| Avatar hoặc người có trang phục | Gaussian Avatar hoặc HUGS |
| Nghiên cứu | So sánh với kết quả mới nhất trên benchmark phù hợp |

Mesh có vật liệu PBR có thể đưa vào quy trình Unity hoặc Unreal phục vụ game và thương mại điện tử.

## Sản phẩm đầu ra

Lưu `outputs/skill-3d-pipeline.md`. Skill nhận đầu vào (chữ, một ảnh hoặc nhiều ảnh), đầu ra mong muốn (mesh, splat, NeRF) và mục đích (render, game hay VR). Trả về pipeline phù hợp, mô hình nền, ngân sách vòng lặp, hậu xử lý topo và các kênh vật liệu cần thiết.

```markdown
---
name: 3d-pipeline
description: Chọn cách sinh hoặc tái dựng 3D theo đầu vào, đầu ra và mục đích sử dụng.
version: 1.0.0
phase: 8
lesson: 12
tags: [3d, gaussian-splatting, nerf, mesh]
---

Với đầu vào (chữ, một vài ảnh, bộ ảnh chụp hay video), đầu ra (mesh, Gaussian splat, NeRF hay đám mây điểm) và mục đích (render thời gian thực, game, AR/VR hay điện ảnh), hãy trả về:
1. Pipeline. Chọn diffusion đa góc nhìn rồi khớp 3D (SV3D, CAT3D + 3DGS), mô hình chạy một lượt (LRM, TripoSR, InstantMesh), text-to-mesh PBR (Meshy 4, Rodin Gen-1.5, Hunyuan3D 2.0) hoặc tái dựng ảnh chụp bằng 3DGS (Gsplat, Postshot, Scaniverse).
2. Base và nơi chạy. Nêu tên, trọng số mở hay dịch vụ, và giấy phép liên quan đến dùng thương mại.
3. Ngân sách lặp. Thời gian tới kết quả đầu, chi phí mỗi lượt, cách tinh chỉnh.
4. Topo và vật liệu. Xác định nhu cầu remesh, các kênh albedo/roughness/metallic/normal và cách trải UV.
5. Đánh giá. SSIM ở góc nhìn giữ riêng, CLIP score, độ kín mesh, số đa giác và độ phân giải texture.
6. Nền tảng. Unity, Unreal, Blender, web (three.js/Babylon) hoặc AR (USDZ/glb).
Kiểm tra game engine có hỗ trợ splat, hoặc thêm bước chuyển mesh. Chọn pipeline có xét rigging cho nhân vật nhiều khớp. Rà khả năng render NeRF của công cụ nhận đầu ra.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/08-generative-ai/12-3d-generation/outputs/skill-3d-pipeline.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` với 4, 16 và 64 Gaussian. Báo cáo MSE cuối so với ảnh đích.
2. **Trung bình.** Mở rộng sang Gaussian màu RGB. Xác nhận tái dựng khớp mẫu màu đích.
3. **Khó.** Dùng gsplat hoặc Nerfstudio tái dựng một vật thật từ bộ 50 ảnh. Báo cáo thời gian khớp và SSIM trên những góc nhìn để riêng.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa |
|---|---|---|
| 3D Gaussian Splatting | 3DGS | Đám mây Gaussian 3D có render ghép alpha khả vi. |
| NeRF | Trường bức xạ nơ-ron | MLP dự đoán màu và mật độ, render qua tích phân dọc tia. |
| Triplane | Biểu diễn ba mặt phẳng | Ba lưới đặc trưng 2D theo trục, nhẹ hơn lưới thể tích. |
| SDS | Score distillation sampling | Dùng score từ diffusion 2D làm tín hiệu gradient để tối ưu mô hình 3D. |
| Multi-view diffusion | Diffusion đa góc nhìn | Sinh một tập góc camera nhất quán. |
| PBR | Render dựa trên vật lý | Vật liệu gồm albedo, roughness, metallic và normal. |
| Densification | Tăng số splat | Tách hoặc nhân splat ở vùng gradient cao trong 3DGS. |

## Ghi chú triển khai theo loại biểu diễn 3D

Chi phí phục vụ khác nhau theo biểu diễn:

- **NeRF hoặc triplane.** Ray marching đánh giá đặc trưng và mô hình tại các điểm mẫu. Render 512² có thể cần hàng triệu điểm. Gom các mẫu tia thành batch *(chú thích: nhóm mẫu xử lý cùng lúc)* để tận dụng GPU. SDPA hoặc xFormers hữu ích cho mô-đun có attention.
- **Diffusion đa góc nhìn và LRM.** Giai đoạn một chạy máy chủ diffusion như Bài 07. Giai đoạn hai dùng một lượt forward qua các góc nhìn trong LRM. Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* của từng giai đoạn cần đo riêng.
- **SDS và DreamFusion.** Mỗi vật thể là một bài toán tối ưu nhiều bước. Tác vụ có thể đưa vào hàng đợi chạy nền.

Một pipeline phục vụ thực tế có thể sinh đa góc nhìn theo yêu cầu, tái dựng 3DGS bất đồng bộ, rồi cung cấp kết quả 3DGS để hiển thị thời gian thực.

## Đọc thêm

- [Mildenhall et al. (2020). NeRF: Representing Scenes as Neural Radiance Fields](https://arxiv.org/abs/2003.08934) · NeRF.  
- [Kerbl et al. (2023). 3D Gaussian Splatting for Real-Time Radiance Field Rendering](https://arxiv.org/abs/2308.04079) · 3D Gaussian Splatting.  
- [Poole et al. (2022). DreamFusion: Text-to-3D using 2D Diffusion](https://arxiv.org/abs/2209.14988) · SDS và DreamFusion.  
- [Liu et al. (2023). Zero-1-to-3: Zero-shot One Image to 3D Object](https://arxiv.org/abs/2303.11328) · Zero123.  
- [Shi et al. (2023). MVDream](https://arxiv.org/abs/2308.16512) · Diffusion đa góc nhìn.  
- [Hong et al. (2023). LRM: Large Reconstruction Model for Single Image to 3D](https://arxiv.org/abs/2311.04400) · LRM.  
- [Gao et al. (2024). CAT3D: Create Anything in 3D with Multi-View Diffusion Models](https://arxiv.org/abs/2405.10314) · CAT3D.  
- [Stability AI (2024). Stable Video 3D (SV3D)](https://stability.ai/research/sv3d-novel-multi-view-synthesis-and-3d-generation-from-a-single-image-using-latent-video-diffusion) · Stable Video 3D.

---

[← Bài trước](/topics/ai-engineering/sections/generative-ai/lessons/audio-generation) · [Mục lục Phase 08](/topics/ai-engineering/sections/generative-ai) · [Bài sau →](/topics/ai-engineering/sections/generative-ai/lessons/flow-matching-rectified-flows)
