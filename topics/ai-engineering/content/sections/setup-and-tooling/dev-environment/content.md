---
schema: 1
id: dev-environment
legacyId: phase-00-setup-and-tooling/01-dev-environment
title: Môi trường phát triển
order: 1
numLabel: "01"
durationMin: 45
type: Thực hành
language: Python, Node.js, Rust
prereq: Không có
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/01-dev-environment/docs/en.md
---

Bộ công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* bạn dùng định hình cách bạn làm việc. Hãy thiết lập một lần thật chắc để dùng xuyên suốt khóa học.





## Mục tiêu học tập

- Cài bộ công cụ Python 3.11+, Node.js 20+ và Rust từ đầu.
- Thiết lập môi trường ảo và trình quản lý gói để có thể dựng lại môi trường với cùng các phiên bản.
- Kiểm tra GPU qua CUDA hoặc MPS rồi thử một phép toán tensor. Trong bài này, tensor có thể hiểu là một mảng số dùng để tính toán.
- Hiểu bốn tầng của môi trường gồm hệ thống, quản lý gói, bộ chạy ngôn ngữ và thư viện AI.

## Vấn đề

Bạn sắp học AI Engineering qua hơn 500 bài dùng Python, TypeScript, Rust và Julia. Nếu môi trường chưa hoạt động, bạn sẽ phải xử lý lỗi công cụ ngay khi đang cố học nội dung mới.

Bỏ qua bước thiết lập thường dẫn đến lỗi nhập thư viện, xung đột phiên bản hoặc thiếu driver CUDA. Bài này giúp bạn kiểm tra các điều kiện ấy từ đầu.

## Khái niệm

Môi trường AI Engineering có bốn tầng.

![Bốn tầng của môi trường AI, từ hệ thống đến thư viện](assets/01-cac-tang-moi-truong.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Hệ thống · Hệ điều hành, shell, Git, driver"]
    B["Trình quản lý gói · uv, pnpm, cargo, juliaup"]
    C["Bộ chạy ngôn ngữ · Python, Node.js, Rust, Julia"]
    D["Thư viện AI · PyTorch, JAX, Transformers"]
    A --> B
    B --> C
    C --> D
```

</details>

Cài từ tầng dưới lên. Mỗi tầng dùng những gì tầng bên dưới cung cấp. Hệ điều hành chạy công cụ cài đặt, công cụ cài đặt giúp chuẩn bị bộ chạy, và bộ chạy thực thi thư viện cùng mã của bạn.

## Thực hành

### Bước 1. Nền tảng hệ thống

Kiểm tra hệ điều hành và cài những công cụ cơ bản.

```bash
# macOS
xcode-select --install
brew install git curl wget

# Ubuntu/Debian
sudo apt update && sudo apt install -y build-essential git curl wget unzip

# Windows (use WSL2)
wsl --install -d Ubuntu-24.04
```

### Bước 2. Cài Python bằng uv

Khóa dùng `uv` để cài gói, quản lý phiên bản Python và tạo môi trường ảo. Bài gốc nêu mức nhanh hơn pip khoảng 10–100 lần trong các phép đo cài gói.

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh

uv python install 3.12

uv venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows

uv pip install numpy matplotlib jupyter
```

Kiểm tra lại Python và các thư viện vừa cài.

```python
import sys
print(f"Python {sys.version}")

import numpy as np
print(f"NumPy {np.__version__}")
a = np.array([1, 2, 3])
print(f"Vector: {a}, dot product with itself: {np.dot(a, a)}")
```

### Bước 3. Cài Node.js và pnpm

Dùng cho các bài TypeScript về agent, máy chủ MCP và ứng dụng web.

```bash
curl -fsSL https://fnm.vercel.app/install | bash
fnm install 22
fnm use 22

npm install -g pnpm

node -e "console.log('Node', process.version)"
```

Trình cài `fnm` kiểm tra `unzip` trước. Nếu thiếu, nó báo `Not installing fnm due to missing dependencies.`. Linux dùng `unzip` để giải nén. macOS cài thông qua Homebrew và hệ điều hành đã có `unzip`. Trên Ubuntu, Debian hoặc WSL2, dùng lệnh `apt` ở bước 1, hoặc chạy `sudo apt install -y unzip` nếu đã bỏ qua bước đó.

Trên Mac dùng Apple Silicon M1/M2/M3/M4, lỗi `Cannot install under Rosetta 2 in ARM default prefix (/opt/homebrew)` cho biết terminal đang chạy qua Rosetta 2. Khi đó `arch` in `i386` còn Homebrew dùng arm64. Cài `fnm` ở chế độ arm64, đưa nó vào shell rồi tiếp tục các lệnh từ `fnm install 22`.

```bash
arch -arm64 brew install fnm
echo 'eval "$(fnm env --use-on-cd)"' >> ~/.zshrc
source ~/.zshrc
```

### Bước 4. Rust

Dành cho các bài về suy luận mô hình và hệ thống cần hiệu năng cao.

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

rustc --version
cargo --version
```

### Bước 5. Julia (tùy chọn)

Dành cho những bài thiên về tính toán và toán học.

```bash
curl -fsSL https://install.julialang.org | sh

julia -e 'println("Julia ", VERSION)'
```

### Bước 6. Thiết lập GPU nếu máy có GPU

Máy Linux hoặc Windows dùng GPU NVIDIA.

```bash
nvidia-smi

# Install PyTorch with CUDA
uv pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
```

Trên Mac Apple Silicon, PyTorch dùng MPS (Metal). Lệnh cài với `--index-url .../cuXXX` trỏ tới bản CUDA dành cho Linux hoặc Windows, nên hãy dùng bản PyTorch thông thường trên Mac.

```bash
uv pip install torch torchvision torchaudio
```

Chạy kiểm tra sau trên nền tảng của bạn.

```python
import torch
print(f"CUDA available: {torch.cuda.is_available()}")           # False on macOS — expected
print(f"MPS available:  {torch.backends.mps.is_available()}")   # True on Apple Silicon
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
```

Phần lớn bài học chạy được trên CPU. Các bài huấn luyện nặng có thể dùng Google Colab hoặc GPU đám mây.

### Bước 7. Kiểm tra điều kiện cho lộ trình bạn chọn

Chạy các lệnh kiểm tra từ thư mục gốc của repo, nơi có `README.md` và thư mục `phases/`. Bài kiểm tra chỉ xét những gì cần để bắt đầu lộ trình đã chọn. Theo mặc định, nó bỏ qua các công cụ dùng ở phần sau để người mới nhận một kết quả rõ ràng ngay.

Chạy kiểm tra cho lộ trình đầy đủ dành cho người mới.

```bash
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route beginner
```

Hoặc chỉ kiểm tra lộ trình bạn muốn bắt đầu.

```bash
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route ml-foundations
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route llm-engineering
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route agents
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route mcp
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route agent-skills
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route certification
```

Thêm `--show-later` để xem thêm các công cụ tùy chọn và thư viện dùng ở bài sau. Bạn vẫn có thể bắt đầu lộ trình được chọn khi các công cụ dùng về sau chưa có.

Mỗi mục bắt buộc bị lỗi sẽ hiện đường dẫn đã phát hiện hoặc lỗi nhập thư viện, kèm lệnh cụ thể để sửa. Lộ trình Agent Skills và chứng chỉ cũng có bước kiểm tra trong ứng dụng AI. Ví dụ, script Python không thể chứng minh ứng dụng đã nhận ra skill hay thư mục cài skill có quyền ghi.

Khi kiểm tra cho người mới thành công, script in tên bài thực hành đầu tiên bạn có thể chạy.

```text
Ready to start Beginner course.
Next: python3 phases/01-math-foundations/01-linear-algebra-intuition/code/vectors.py
```

## Áp dụng

Môi trường đã sẵn sàng cho lộ trình vừa kiểm tra. Cài các công cụ còn lại khi bài học yêu cầu. Dưới đây là cách các ngôn ngữ được dùng trong khóa.

| Ngôn ngữ | Dùng ở đâu | Trình quản lý gói |
|---|---|---|
| Python | Phase 1–12, từ ML và học sâu đến NLP, thị giác, âm thanh và LLM | uv |
| TypeScript | Phase 13–17, công cụ, agent, hệ đa agent và hạ tầng | pnpm |
| Rust | Phase 12, 15–17, hệ thống cần hiệu năng cao | cargo |
| Julia | Phase 1, nền tảng toán học | Pkg |

## Đầu ra của bài

Bài cung cấp script kiểm tra thiết lập để bất kỳ ai cũng có thể chạy lại.

`outputs/prompt-env-check.md` cung cấp prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* để trợ lý AI hỗ trợ chẩn đoán lỗi môi trường.

## Bài tập

1. Chạy script kiểm tra và sửa những mục bị lỗi.
2. Tạo môi trường ảo Python cho khóa rồi cài PyTorch.
3. Viết chương trình “hello world” bằng bốn ngôn ngữ và thử chạy từng chương trình.

### Gợi ý

**Bài 1.** Từ thư mục gốc repo, chạy `python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route beginner`. Sửa mục hỏng đầu tiên rồi chạy lại. Hoàn thành khi mọi mục bắt buộc đều đạt.

**Bài 2.** Tạo môi trường bằng `uv venv` trong thư mục gốc, kích hoạt nó rồi cài PyTorch theo bước 6 cho phần cứng của bạn. Chạy `python -c "import torch; print(torch.__version__)"` trong môi trường đó. Nếu thấy số phiên bản, Python đã nhập được PyTorch.

**Bài 3.** Dùng Python, TypeScript trên Node.js, Rust và Julia. Tạo một tệp nhỏ cho mỗi ngôn ngữ. Chạy lần lượt bằng `python3`, `npx tsx` theo cách khóa dùng, `cargo run` hoặc `rustc`, và `julia`. Mỗi chương trình phải in thông điệp và kết thúc với mã 0.

---

[Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/git-and-collaboration)
