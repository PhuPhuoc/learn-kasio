---
schema: 1
id: python-environments
legacyId: phase-00-setup-and-tooling/06-python-environments
title: Môi trường Python
order: 6
numLabel: "06"
durationMin: 30
type: Thực hành
language: Shell
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/06-python-environments/docs/en.md
---

Mỗi dự án có thể cần phiên bản thư viện khác nhau. Môi trường ảo giúp các bộ thư viện ấy cùng tồn tại trên một máy.





## Mục tiêu học tập

- Tạo môi trường độc lập bằng `uv`, `venv` hoặc `conda`.
- Viết `pyproject.toml` có nhóm thư viện tùy chọn và tạo lockfile để cài đặt lại.
- Nhận biết lỗi cài toàn cục, trộn pip với conda và không khớp phiên bản CUDA.
- Biết cách chia môi trường theo phase khi các thư viện xung đột.

## Vấn đề

Dự án tinh chỉnh mô hình cần PyTorch 2.4. Dự án khác cần PyTorch 2.1 để phù hợp với bản CUDA đã chọn. Nếu cả hai dùng chung cùng một bộ thư viện, nâng phiên bản có thể làm hỏng dự án thứ hai và hạ phiên bản có thể làm hỏng dự án thứ nhất.

Tình trạng này thường gọi là xung đột thư viện phụ thuộc. Trong AI/ML thường gặp vì các lý do sau.

- PyTorch, JAX và TensorFlow có bộ tích hợp CUDA riêng.
- Gói mô hình có thể khóa phiên bản framework cụ thể.
- Cài vào cùng môi trường bằng `pip install` có thể thay phiên bản hiện có.
- Một bản thư viện dựng cho một dòng CUDA cần runtime và driver tương thích. Kiểm tra theo tổ hợp phiên bản bạn dùng.

Tạo một môi trường tách biệt cho mỗi dự án để nó có bộ thư viện riêng.

## Khái niệm

![Một bộ gói dùng chung có thể xung đột, còn mỗi dự án có môi trường ảo riêng để dùng bản PyTorch cần thiết](assets/06-moi-truong-cach-ly.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Hai dự án cần hai bản PyTorch"]
    B["Cài chung · Python hệ thống"]
    C["Một bản thư viện · thay bản kia"]
    D["Dự án A · .venv riêng, PyTorch 2.4"]
    E["Dự án B · .venv riêng, PyTorch 2.1"]
    A --> B
    B -->|"Xung đột"| C
    A --> D
    A --> E
```

</details>

## Thực hành

### Cách 1. Tạo môi trường với uv

`uv` quản lý môi trường ảo, phiên bản Python và việc chọn phiên bản các gói phụ thuộc trong cùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Bài gốc dùng nó vì quá trình cài gói nhanh.

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh

uv python install 3.12

cd your-project
uv venv
source .venv/bin/activate
```

Cài các gói vào môi trường vừa tạo.

```bash
uv pip install torch numpy
```

Bạn cũng có thể dùng các lệnh sau để khởi tạo dự án có `pyproject.toml`.

```bash
uv init my-ai-project
cd my-ai-project
uv add torch numpy matplotlib
```

### Cách 2. Dùng venv có sẵn trong Python

Nếu bạn không dùng `uv`, Python có mô-đun `venv`.

```bash
python3 -m venv .venv
source .venv/bin/activate  # Linux/macOS
.venv\Scripts\activate     # Windows

pip install torch numpy
```

`venv` dùng cùng bản Python đang chọn và thường có sẵn trong bản cài Python.

### Cách 3. Dùng conda khi cần

Conda quản lý được cả thư viện ngoài Python, ví dụ bộ công cụ CUDA, cuDNN và thư viện C.

- Dự án cần một bản CUDA toolkit cụ thể trong môi trường riêng.
- Bạn đang dùng cụm máy dùng chung và không có quyền cài gói hệ thống.
- Hướng dẫn của một thư viện yêu cầu conda.

```bash
# Install miniconda (not the full Anaconda)
curl -LsSf https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh -o miniconda.sh
bash miniconda.sh -b

conda create -n myproject python=3.12
conda activate myproject

conda install pytorch torchvision torchaudio pytorch-cuda=12.4 -c pytorch -c nvidia
```

Trong một môi trường conda, khóa ưu tiên dùng conda cho các gói có sẵn từ kênh bạn đã chọn. Việc dùng thêm pip thay đổi tập phụ thuộc và có thể tạo xung đột. Bên dưới có thứ tự cài cho gói chỉ phát hành qua pip.

### Chiến lược của khóa theo từng phase

Mỗi phase có thể cần bộ thư viện khác nhau. Tách phần dùng chung và chỉ tạo thêm môi trường riêng khi gặp yêu cầu xung đột.

Bài gốc bố trí ví dụ như sau.

| Vị trí trong ví dụ | Vai trò |
|---|---|
| `.venv/` ở gốc repo | Môi trường nhẹ dùng chung cho các bài đầu. |
| `phases/04-neural-networks/.venv/` | Môi trường PyTorch trong sơ đồ gốc. |
| `phases/05-cnns/.venv/` | Có thể dùng lại môi trường PyTorch khi tương thích. |
| `phases/08-transformers/.venv/` | Ví dụ tách riêng khi cần phiên bản thư viện transformer khác. |
| `phases/11-llm-apis/.venv/` | Ví dụ môi trường dành cho SDK API, có thể chỉ cần SDK tương ứng. |

Các đường dẫn trong bảng là ví dụ về cách bố trí môi trường của bài. Tạo dưới đường dẫn thư mục thực tế bạn đang dùng.

Script `code/env_setup.sh` tạo môi trường cơ sở cho khóa.

## Cấu hình cơ bản với pyproject.toml

`pyproject.toml` là tệp khai báo dự án Python. Bạn có thể đặt thông tin dự án, thư viện phụ thuộc và cấu hình công cụ trong cùng tệp.

```toml
[project]
name = "ai-engineering-from-scratch"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "numpy>=1.26",
    "matplotlib>=3.8",
    "jupyter>=1.0",
    "scikit-learn>=1.4",
]

[project.optional-dependencies]
torch = ["torch>=2.3", "torchvision>=0.18"]
llm = ["anthropic>=0.39", "openai>=1.50"]
```

Cài dự án và nhóm thư viện cần dùng.

```bash
uv pip install -e ".[torch]"    # base + PyTorch
uv pip install -e ".[llm]"     # base + LLM SDKs
uv pip install -e ".[torch,llm]" # everything
```

## Lockfile

Lockfile ghi lại phiên bản được chọn cho từng thư viện, kể cả thư viện được kéo theo gián tiếp. Khi người khác cài từ cùng lockfile trên nền tảng tương thích, họ dùng cùng bộ phiên bản đã được khóa.

```bash
# uv generates uv.lock automatically when using uv add
uv add numpy

# pip-tools approach
uv pip compile pyproject.toml -o requirements.lock
uv pip install -r requirements.lock
```

Đưa lockfile vào Git cùng mã. Người clone repo có thể đồng bộ môi trường dựa trên tệp đó.

## Các lỗi thường gặp

### 1. Cài vào Python toàn cục

```bash
pip install torch  # BAD: installs to system Python

source .venv/bin/activate
pip install torch  # GOOD: installs to virtual environment
```

Kiểm tra đường dẫn mà gói được cài vào.

```bash
which python       # should show .venv/bin/python, not /usr/bin/python
which pip           # should show .venv/bin/pip
```

### 2. Trộn pip và conda

```bash
conda create -n myenv python=3.12
conda activate myenv
conda install pytorch -c pytorch
pip install some-other-package   # BAD: can break conda's dependency tracking
conda install some-other-package # GOOD: let conda manage everything
```

Nếu một gói chỉ có qua pip, cài tất cả gói conda trước rồi dùng pip cho gói còn thiếu.

### 3. Quên kích hoạt môi trường

```bash
python train.py           # uses system Python, missing packages
source .venv/bin/activate
python train.py           # uses project Python, packages found
```

Tên môi trường thường xuất hiện ở lời nhắc của shell sau khi kích hoạt.

```text
(.venv) $ python train.py
```

### 4. Đưa .venv vào Git

```bash
echo ".venv/" >> .gitignore
```

Thư mục môi trường có thể lớn từ vài trăm MB đến vài GB và phụ thuộc vào máy đang dùng. Lưu `pyproject.toml` cùng lockfile để tạo lại nó khi cần.

### 5. Không khớp phiên bản CUDA

```bash
nvidia-smi                # shows driver CUDA version (e.g., 12.4)
python -c "import torch; print(torch.version.cuda)"  # shows PyTorch CUDA version

# These must be compatible.
# PyTorch CUDA version must be <= driver CUDA version.
```

## Áp dụng

Chạy script thiết lập của khóa bằng lệnh sau.

```bash
bash phases/00-setup-and-tooling/06-python-environments/code/env_setup.sh
```

Script tạo `.venv` ở gốc repo, cài các gói chung và chạy kiểm tra.

## Bài tập

1. Chạy `env_setup.sh` và kiểm tra các mục đều đạt.
2. Tạo môi trường thứ hai, cài bản NumPy khác và xác nhận hai môi trường độc lập.
3. Viết `pyproject.toml` cho dự án dùng PyTorch và Anthropic SDK.
4. Thử cài một gói ở phạm vi người dùng ngoài môi trường ảo để biết vị trí cài, rồi gỡ gói đó.

### Gợi ý

**Bài 1.** Từ gốc repo chạy `bash phases/00-setup-and-tooling/06-python-environments/code/env_setup.sh`. Đọc từng dòng kết quả. Sửa mục đầu tiên bị lỗi rồi chạy lại để kiểm tra.

**Bài 2.** Dùng `uv venv` trong thư mục mới, kích hoạt rồi cài bản NumPy cụ thể mà phiên bản Python đó hỗ trợ, ví dụ `numpy==1.26.4`. Chạy `python -c "import numpy; print(numpy.__version__)"` trong từng môi trường và so kết quả.

**Bài 3.** Dựa vào mẫu `pyproject.toml`, thêm `torch` và `anthropic` vào `dependencies`. Dùng `uv pip install -e .` hoặc `uv sync` trong môi trường mới. Kiểm tra bằng cách import hai gói.

**Bài 4.** Thoát môi trường ảo. Trên bản Python cho phép cài phạm vi người dùng, chạy `pip install --user <gói nhỏ>`. Dùng `pip show <gói>` để xem `Location`, gỡ bằng `pip uninstall <gói>`, rồi kiểm tra lần nữa.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Virtual environment | Môi trường ảo | Thư mục có bộ chạy Python và vùng cài gói riêng cho dự án. |
| Lockfile | Tệp khóa phiên bản | Ghi phiên bản đã chọn của các gói để tạo lại môi trường. |
| `pyproject.toml` | Tệp cấu hình dự án | Nơi khai báo thông tin dự án, phụ thuộc và thiết lập công cụ. |
| Transitive dependency | Phụ thuộc gián tiếp | Nếu A cần B và B cần C, thì C là phụ thuộc gián tiếp của A. |
| CUDA mismatch | Lệch phiên bản CUDA | Bản dựng của thư viện và driver hoặc runtime đang có chưa tương thích. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/jupyter-notebooks) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/docker-for-ai)
