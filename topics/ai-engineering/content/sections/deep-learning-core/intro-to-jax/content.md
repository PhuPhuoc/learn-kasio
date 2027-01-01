---
schema: 1
id: intro-to-jax
legacyId: phase-03-deep-learning-core/12-intro-to-jax
title: Nhập môn JAX
order: 12
numLabel: "12"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 03, các bài 01–10 và kiến thức NumPy cơ bản.
summary: JAX xem quá trình học như các hàm có thể lấy gradient, vector hóa và
  biên dịch. Điều này thay đổi cách tổ chức code và quản lý trạng thái.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/12-intro-to-jax/docs/en.md
---

## Mục tiêu học tập

- Viết mạng dạng hàm thuần với jax.numpy, jax.grad, jax.jit và jax.vmap.
- So thao tác eager và cập nhật trạng thái kiểu PyTorch với cách biên dịch hàm của JAX.
- Dùng JIT và vmap để tăng tốc so với vòng lặp Python trực tiếp.
- Huấn luyện mạng đơn giản bằng JAX và so trạng thái tường minh với cách đóng gói trong đối tượng.

## Vấn đề

Với PyTorch, bạn có thể định nghĩa `nn.Module`, gọi `.backward()` rồi cập nhật bằng optimizer. Đó là cách làm quen thuộc.

Khi chạy eager, các phép toán Python có thể được gọi rời rạc và chịu chi phí điều phối kernel. Điều này có thể đáng kể với nhiều phép nhỏ hoặc hệ rất lớn. PyTorch cũng có tùy chọn biên dịch. JAX đặt khả năng biến đổi và biên dịch hàm ngay ở mô hình lập trình cơ sở.
Bài gốc minh họa quy mô bằng mạng 540 tỷ tham số trên 2.048 TPU, đồng thời nêu Gemini của Google DeepMind và Claude của Anthropic là các ví dụ dùng JAX. Ở quy mô đó, việc biên dịch cả bước huấn luyện giúp giảm chi phí để Python điều phối từng phép riêng lẻ.
JAX có API gần NumPy và thêm vi phân tự động, biên dịch JIT qua XLA và vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa. Một hàm xử lý một mẫu có thể được biến đổi thành hàm xử lý batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, lấy gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*, biên dịch thành mã máy và chạy trên nhiều thiết bị. Các phép biến đổi này giữ nguyên định nghĩa của hàm gốc.

## Khái niệm

### Triết lý lập trình của JAX

Hàm tính toán thường nhận tham số và trạng thái tường minh, trả giá trị mới để các phép biến đổi có thể nhìn thấy toàn bộ phụ thuộc.

| PyTorch trong vòng lặp thông thường | JAX |
|---------|-----|
| `nn.Module` chứa tham số | Hàm thuần `f(params, x) -> y` |
| `loss.backward()` | `jax.grad(loss_fn)(params, x, y)` |
| Chạy eager | Có thể bọc JIT qua XLA |
| Vòng lặp Python hoặc API vector hóa | `jax.vmap(f)` |
| DataParallel hoặc FSDP tùy bài toán | `jax.pmap(f)` trong ví dụ hoặc cơ chế sharding |
| Tham số trong đối tượng | Pytree chứa mảng bất biến |

Hàm thuần cho cùng đầu ra khi nhận cùng đầu vào và tránh hiệu ứng phụ ngầm. Điều này giúp việc trace và kết hợp các phép biến đổi đáng tin cậy. Tốc độ thực tế tùy phép toán và phần cứng.

### jax.numpy với API quen thuộc

jax.numpy triển khai nhiều thao tác kiểu NumPy trên CPU và thiết bị tăng tốc.

```python
import jax.numpy as jnp

a = jnp.array([1.0, 2.0, 3.0])
b = jnp.array([4.0, 5.0, 6.0])
c = jnp.dot(a, b)
```

Tên hàm, broadcasting và cách cắt mảng rất giống NumPy. Các phép toán có thể được trace. Vị trí thực thi tùy thiết bị cài đặt.
Mảng JAX bất biến. Dùng `a = a.at[0].set(5)` để nhận mảng đã cập nhật. Khi đầu vào và đầu ra rõ ràng, grad, jit và vmap dễ ghép với nhau.

### jax.grad và vi phân dạng hàm

Trong vòng lặp PyTorch quen thuộc, gradient tích lũy vào `.grad` của tensor lá. Trong JAX, `grad` biến một hàm thành hàm đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* có thể gọi.

```python
import jax

def f(x):
    return x ** 2

df = jax.grad(f)
df(3.0)
```

Đưa hàm trả số vô hướng vào `jax.grad` rồi nhận hàm trả gradient. Bạn không gọi `.backward()` hoặc đọc thuộc tính gradient trên tensor. Hàm này có thể ghép hoặc bọc JIT.

Có thể lồng các biến đổi.

```python
d2f = jax.grad(jax.grad(f))
d2f(3.0)
```

Có thể tính đạo hàm bậc hai, Jacobian và Hessian bằng cách ghép biến đổi. PyTorch cũng có API tính các đại lượng này, chẳng hạn `torch.autograd.functional.hessian` hoặc `torch.func`.

Dùng hàm có trạng thái tường minh, tránh thay đổi biến bên ngoài và truyền khóa PRNG khi cần ngẫu nhiên. `print` Python trong hàm trace chỉ in lúc trace, không phải mọi lần chạy.

### JIT và trình biên dịch XLA

```python
@jax.jit
def train_step(params, x, y):
    loss = loss_fn(params, x, y)
    return loss

fast_step = jax.jit(train_step)
```

Lần đầu, JAX chạy phần Python với giá trị trừu tượng để ghi phép toán. XLA có thể ghép phép toán, giảm sao chép và tạo kernel tối ưu cho thiết bị.
Những lần gọi sau với chữ ký tương thích có thể tái dùng mã đã biên dịch. Đổi shape, kiểu dữ liệu hoặc đối số tĩnh có thể dẫn tới biên dịch lại.

**Khi JIT thường có lợi**
- Bước huấn luyện lặp hàng nghìn lần.
- Suy luận một mô hình trên nhiều đầu vào.
- Phép tính lặp với kích thước tương thích và đủ chi phí để bù thời gian biên dịch.

**Khi JIT có thể gây khó khăn**
- Điều khiển Python phụ thuộc vào giá trị của mảng đang được trace, như `if x > 0`.
- Thao tác dùng một lần mà thời gian biên dịch lớn hơn lợi ích.
- Gỡ lỗi khi cần xem từng phép tính bên trong một đoạn đã biên dịch.
Dùng `jax.lax.cond` cho nhánh phụ thuộc giá trị. `jax.lax.scan` hoặc `jax.lax.fori_loop` hữu ích cho vòng lặp trong đoạn biên dịch. Python control flow trên giá trị tĩnh vẫn có thể dùng.

### vmap tự động vector hóa

Ta bắt đầu với hàm xử lý một mẫu.

```python
def predict(params, x):
    return jnp.dot(params['w'], x) + params['b']
```

`vmap` biến nó thành hàm áp dụng trên cả trục batch.

```python
batch_predict = jax.vmap(predict, in_axes=(None, 0))
```

`in_axes=(None, 0)` chia sẻ `params` giữa mọi mẫu và vector hóa theo trục 0 của `x`. Bạn không cần chạy vòng Python theo từng phần tử.
vmap có thể tránh chi phí lặp Python và ghép được với JIT, grad. Mức tăng tốc phụ thuộc cách thực thi.

```python
per_example_grads = jax.vmap(jax.grad(loss_fn), in_axes=(None, 0, 0))
```

Có thể lấy gradient riêng cho từng mẫu bằng cách lồng `vmap` và `grad`. PyTorch hiện cũng có `torch.func.vmap` cho mẫu lập trình tương tự. [Tài liệu torch.func.vmap](https://docs.pytorch.org/docs/stable/generated/torch.func.vmap.html)

### pmap cho song song dữ liệu

```python
parallel_step = jax.pmap(train_step, axis_name='devices')
```

`pmap` sao chép cách tính trên nhiều GPU hoặc TPU và chia batch. Dùng `jax.lax.pmean` hay `jax.lax.psum` khi cần đồng bộ dữ liệu như gradient giữa các thiết bị.

Ý tưởng là định nghĩa hàm cục bộ rồi chỉ định phần chạy theo từng thiết bị. Với các ví dụ và dự án mới, xem thêm `shard_map` và API sharding. [Tài liệu jax.pmap](https://docs.jax.dev/en/latest/_autosummary/jax.pmap.html)

### Pytree

Pytree là cấu trúc lồng nhau của list, tuple, dict và lá như mảng. Có thể biểu diễn toàn bộ tham số của mạng bằng một pytree.

```python
params = {
    'layer1': {'w': jnp.zeros((784, 256)), 'b': jnp.zeros(256)},
    'layer2': {'w': jnp.zeros((256, 128)), 'b': jnp.zeros(128)},
    'layer3': {'w': jnp.zeros((128, 10)),  'b': jnp.zeros(10)},
}
```

`grad`, `jit` và `vmap` hiểu các cấu trúc pytree phù hợp. `jax.tree.map(f, tree)` áp dụng `f` lên từng lá, hữu ích cho cập nhật tham số.

```python
params = jax.tree.map(lambda p, g: p - lr * g, params, grads)
```

Cấu trúc cây và các hàm tính xác định mạng, nên ví dụ không cần phương thức `.parameters()` hoặc tự đăng ký tham số trong lớp.

### Lập trình dạng hàm và hướng đối tượng

Trong mẫu PyTorch, đối tượng giữ trạng thái.

```python
class Model(nn.Module):
    def __init__(self):
        self.linear = nn.Linear(784, 10)

    def forward(self, x):
        return self.linear(x)
```

Trong mẫu JAX, hàm nhận và trả trạng thái tường minh.

```python
def predict(params, x):
    return jnp.dot(x, params['w']) + params['b']
```

Tham số trở thành đối số thay vì được cập nhật âm thầm trong hàm. Cách này hỗ trợ kiểm thử, ghép biến đổi và biên dịch. Flax hoặc Equinox giúp tổ chức khi mô hình lớn hơn.

### Hệ sinh thái JAX

JAX cung cấp các phép cơ sở. Thư viện bổ sung các khối dùng lại.

| Thư viện | Vai trò | Phong cách |
|---------|------|-------|
| Flax | Tầng mạng | Module với trạng thái tường minh |
| Equinox | Tầng mạng | Đối tượng là pytree có thể biến đổi |
| Optax | Bộ tối ưu và lịch | Ghép các biến đổi gradient |
| Orbax | Checkpoint | Lưu và phục hồi cây trạng thái |
| CLU | Chỉ số và log | Tiện ích cho vòng huấn luyện |

Optax tách bước biến đổi gradient khỏi bước áp dụng cập nhật, giúp ghép clipping với Adam hoặc với lịch học.

```python
optimizer = optax.chain(
    optax.clip_by_global_norm(1.0),
    optax.adam(learning_rate=1e-3),
)
```

### Chọn JAX hay PyTorch

| Yếu tố | JAX | PyTorch |
|--------|-----|---------|
| TPU | Hỗ trợ trong hệ sinh thái JAX/XLA | Có thể dùng torch_xla |
| GPU | Kernel qua backend XLA | Backend hỗ trợ CUDA và các nền tảng khác |
| Gỡ lỗi | Lưu ý tracing và biên dịch | Chạy eager dễ quan sát từng dòng |
| Hệ sinh thái | Flax, Equinox và Optax | Hugging Face, torchvision và nhiều công cụ khác |
| Kỹ năng đội ngũ | Cần quen cách làm trạng thái tường minh | Nhiều đội đã biết vòng lặp PyTorch |
| Huấn luyện quy mô lớn | Sharding và mesh thiết bị | FSDP, DeepSpeed và công cụ phân tán |
| Thử nhanh | Ghép hàm và luồng trạng thái | Thuận tiện với lớp và eager |
| Suy luận triển khai | Tích hợp qua các hệ hỗ trợ JAX | Dùng công cụ phục vụ hoặc xuất mô hình thích hợp |
| Ví dụ hệ sinh thái | Thường gặp trong hệ Google và dự án dùng XLA | Thường gặp trong dự án PyTorch và họ Llama |

PyTorch là lựa chọn khởi đầu thực dụng nếu đội đã quen. JAX đáng xem khi cần dùng TPU, lấy gradient riêng cho từng mẫu, ghép nhiều biến đổi hàm hoặc phân chia tác vụ huấn luyện trên nhiều thiết bị ở quy mô lớn.

### Số ngẫu nhiên trong JAX

Phép lấy mẫu nhận khóa PRNG tường minh. Chia khóa trước khi cần các lượt lấy mẫu độc lập.

```python
key = jax.random.PRNGKey(42)
key1, key2 = jax.random.split(key)
w = jax.random.normal(key1, shape=(784, 256))
```

Khóa tường minh làm phép lấy mẫu dễ tái hiện hơn khi biết trạng thái và phép biến đổi. Kết quả toàn bộ lần huấn luyện vẫn có thể khác theo backend, thiết bị hoặc tính không xác định của phép toán.

![Trong batch minh họa, mỗi cột được đưa về trung bình gần 0 và phương sai gần 1 trước khi áp dụng các tham số học được γ và β.](assets/batchnorm-effect.png)

*Trong batch minh họa, mỗi cột được đưa về trung bình gần 0 và phương sai gần 1 trước khi áp dụng các tham số học được γ và β.*

## Thực hành

### Bước 1. Thiết lập và dữ liệu

Huấn luyện MLP ba tầng cho MNIST với JAX và Optax, 784 đầu vào, hai tầng ẩn 256 và 128, rồi 10 lớp ở đầu ra.

```python
import jax
import jax.numpy as jnp
from jax import random
import optax

def get_mnist_data():
    from sklearn.datasets import fetch_openml
    mnist = fetch_openml('mnist_784', version=1, as_frame=False, parser='auto')
    X = mnist.data.astype('float32') / 255.0
    y = mnist.target.astype('int')
    X_train, X_test = X[:60000], X[60000:]
    y_train, y_test = y[:60000], y[60000:]
    return X_train, y_train, X_test, y_test
```

### Bước 2. Khởi tạo tham số

Hàm khởi tạo trả về một pytree tham số.

```python
def init_params(key):
    k1, k2, k3 = random.split(key, 3)
    scale1 = jnp.sqrt(2.0 / 784)
    scale2 = jnp.sqrt(2.0 / 256)
    scale3 = jnp.sqrt(2.0 / 128)
    params = {
        'layer1': {
            'w': scale1 * random.normal(k1, (784, 256)),
            'b': jnp.zeros(256),
        },
        'layer2': {
            'w': scale2 * random.normal(k2, (256, 128)),
            'b': jnp.zeros(128),
        },
        'layer3': {
            'w': scale3 * random.normal(k3, (128, 10)),
            'b': jnp.zeros(10),
        },
    }
    return params
```

Tự viết khởi tạo He. Chia seed thành ba khóa PRNG; mỗi trọng số là mảng bất biến nằm trong dict lồng nhau.

### Bước 3. Lượt truyền xuôi

```python
def forward(params, x):
    x = jnp.dot(x, params['layer1']['w']) + params['layer1']['b']
    x = jax.nn.relu(x)
    x = jnp.dot(x, params['layer2']['w']) + params['layer2']['b']
    x = jax.nn.relu(x)
    x = jnp.dot(x, params['layer3']['w']) + params['layer3']['b']
    return x

def loss_fn(params, x, y):
    logits = forward(params, x)
    one_hot = jax.nn.one_hot(y, 10)
    return -jnp.mean(jnp.sum(jax.nn.log_softmax(logits) * one_hot, axis=-1))
```

Hàm nhận params và dữ liệu rồi trả đầu ra. `loss_fn` tính cross-entropy từ softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*, log và trung bình âm.

### Bước 4. Biên dịch bước huấn luyện

```python
@jax.jit
def train_step(params, opt_state, x, y):
    loss, grads = jax.value_and_grad(loss_fn)(params, x, y)
    updates, opt_state = optimizer.update(grads, opt_state, params)
    params = optax.apply_updates(params, updates)
    return params, opt_state, loss

@jax.jit
def accuracy(params, x, y):
    logits = forward(params, x)
    preds = jnp.argmax(logits, axis=-1)
    return jnp.mean(preds == y)
```

`jax.value_and_grad` cho cả giá trị loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* và gradient. `jax.jit` biên dịch bước học, sau lần trace đầu có thể tái dùng bản đã biên dịch nếu đầu vào tương thích.

### Bước 5. Vòng lặp huấn luyện

```python
optimizer = optax.adam(learning_rate=1e-3)

X_train, y_train, X_test, y_test = get_mnist_data()
X_train, X_test = jnp.array(X_train), jnp.array(X_test)
y_train, y_test = jnp.array(y_train), jnp.array(y_test)

key = random.PRNGKey(0)
params = init_params(key)
opt_state = optimizer.init(params)

batch_size = 128
n_epochs = 10

for epoch in range(n_epochs):
    key, subkey = random.split(key)
    perm = random.permutation(subkey, len(X_train))
    X_shuffled = X_train[perm]
    y_shuffled = y_train[perm]

    epoch_loss = 0.0
    n_batches = len(X_train) // batch_size
    for i in range(n_batches):
        start = i * batch_size
        xb = X_shuffled[start:start + batch_size]
        yb = y_shuffled[start:start + batch_size]
        params, opt_state, loss = train_step(params, opt_state, xb, yb)
        epoch_loss += loss

    train_acc = accuracy(params, X_train[:5000], y_train[:5000])
    test_acc = accuracy(params, X_test, y_test)
    print(f"Epoch {epoch + 1:2d} | Loss: {epoch_loss / n_batches:.4f} | "
          f"Train Acc: {train_acc:.4f} | Test Acc: {test_acc:.4f}")
```

Ví dụ chạy mười epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* với mốc accuracy kiểm thử khoảng 97%. Lần gọi đầu chậm do biên dịch. Các lượt sau tái dùng kết quả biên dịch.
Trong `train_step`, gradient được tính, biến đổi bằng Adam rồi áp dụng vào cây tham số mới. API không cần tách zero_grad, backward và step.

## Áp dụng

### Flax và các lớp tổ chức mạng

Flax thêm lớp module nhưng vẫn cho truyền biến và trạng thái tường minh.

```python
import flax.linen as nn

class MLP(nn.Module):
    @nn.compact
    def __call__(self, x):
        x = nn.Dense(256)(x)
        x = nn.relu(x)
        x = nn.Dense(128)(x)
        x = nn.relu(x)
        x = nn.Dense(10)(x)
        return x

model = MLP()
params = model.init(jax.random.PRNGKey(0), jnp.ones((1, 784)))
logits = model.apply(params, x_batch)
```

`model.init()` tạo cây biến. `model.apply(params, x)` dùng cây đó để tính đầu ra. Trọng số nằm trong biến được truyền vào, tách khỏi mô tả kiến trúc.

### Equinox và module dạng pytree

Equinox của Patrick Kidger biểu diễn mô hình bằng pytree.

```python
import equinox as eqx

model = eqx.nn.MLP(
    in_size=784, out_size=10, width_size=256, depth=2,
    activation=jax.nn.relu, key=jax.random.PRNGKey(0)
)
logits = model(x)
```

Có thể gọi trực tiếp mô hình. Các mảng tham số nằm ở các lá của cây thay cho lời gọi `.apply()` như ở mẫu Flax.

### Optax và ghép các bộ biến đổi

Optax phân biệt biến đổi gradient với cập nhật tham số.

```python
schedule = optax.warmup_cosine_decay_schedule(
    init_value=0.0, peak_value=1e-3,
    warmup_steps=1000, decay_steps=50000
)

optimizer = optax.chain(
    optax.clip_by_global_norm(1.0),
    optax.adamw(learning_rate=schedule, weight_decay=0.01),
)
```

Có thể ghép clipping, warmup, weight decay và bộ tối ưu thành chuỗi. Mỗi khối nhận cập nhật hiện tại, biến đổi và chuyển cho khối kế tiếp.

## Đầu ra của bài

**Cài đặt**

```bash
pip install jax jaxlib optax flax
```

Với GPU, giữ lệnh trong bài để đối chiếu phiên bản. Dùng hướng dẫn phù hợp với CUDA và hệ điều hành đang chạy. [Hướng dẫn cài JAX](https://docs.jax.dev/en/latest/installation.html)

```bash
pip install jax[cuda12]
```

Với TPU, xem phần TPU trong tài liệu JAX và thiết lập môi trường tương ứng.

```bash
pip install jax[tpu] -f https://storage.googleapis.com/jax-releases/libtpu_releases.html
```

**Lưu ý hiệu năng**
- Lần JIT đầu có chi phí biên dịch. Chạy làm nóng trước khi đo và đồng bộ kết quả để đo đủ thời gian thực thi.
- Với vòng lặp có độ dài lớn hoặc phụ thuộc dữ liệu, cân nhắc `jax.lax.scan` hoặc `jax.lax.fori_loop` bên trong JIT.
- `jax.debug.print()` hỗ trợ in lúc thực thi trong JIT. `print()` của Python thường chỉ quan sát giá trị lúc trace.
- Dùng `jax.profiler` hoặc TensorBoard để tìm điểm nghẽn.
- Thiết lập JAX có thể cấp trước một phần lớn bộ nhớ GPU; bài nêu mặc định 75%. Biến `XLA_PYTHON_CLIENT_PREALLOCATE=false` tắt cách cấp trước.

**Lưu checkpoint**

```python
import orbax.checkpoint as ocp
checkpointer = ocp.PyTreeCheckpointer()
checkpointer.save('/tmp/model', params)
restored = checkpointer.restore('/tmp/model')
```

**Đầu ra của bài**
- `outputs/prompt-jax-optimizer.md` giúp chọn cấu hình tối ưu JAX.
- `outputs/skill-jax-patterns.md` tham khảo các mẫu lập trình dạng hàm.

## Bài tập

1. Thêm dropout vào MLP. Truyền khóa PRNG qua forward rồi chia khóa cho từng tầng dropout. So accuracy kiểm thử khi có và không có dropout.

2. Dùng `jax.vmap` tính gradient riêng cho 32 ảnh MNIST. Tính chuẩn gradient của từng ảnh. Ảnh nào có chuẩn lớn nhất và vì sao?
3. Viết `mlp_forward(params, x)` tổng quát cho nhiều tầng. Dùng `jax.tree.leaves` cùng cấu trúc của cây để xác định số tầng.

4. Đo thời gian 100 bước có và không có `jax.jit`. So tốc độ trên phần cứng của bạn và tách chi phí biên dịch ở lần gọi đầu.
5. Ghép `optax.chain(optax.clip_by_global_norm(1.0), optax.adam(1e-3))`. Học có và không clipping rồi vẽ chuẩn gradient theo thời gian.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| XLA | Trình biên dịch | Tối ưu đồ thị tính toán và sinh kernel cho thiết bị. |
| JIT | Biên dịch khi cần | Trace một hàm theo chữ ký đầu vào rồi tái dùng mã đã biên dịch cho lời gọi phù hợp. |
| Hàm thuần | Phụ thuộc vào đầu vào | Không đổi trạng thái ngầm và nhận khóa ngẫu nhiên tường minh. |
| vmap | Vector hóa tự động | Nâng hàm xử lý một mẫu thành hàm xử lý theo trục batch. |
| pmap | Song song dữ liệu | Chạy các bản sao trên nhiều thiết bị với dữ liệu được chia. |
| Pytree | Cấu trúc lồng nhau | List, tuple, dict và kiểu đã đăng ký với các lá như mảng. |
| Tracing | Ghi phép tính | Thực thi phần Python với giá trị trừu tượng để ghi các phép toán. |
| Vi phân dạng hàm | grad của một hàm | Biến đổi hàm để trả gradient. |
| Optax | Bộ biến đổi cập nhật | Ghép Adam, SGD, clipping và lịch tốc độ học. |
| Flax | Thư viện mạng nơ-ron | Tổ chức tầng nhưng vẫn giữ biến trạng thái tường minh. |

## Đọc thêm
- Tài liệu chính thức có ví dụ cho grad, jit và vmap. [Tài liệu JAX](https://docs.jax.dev/) [JAX documentation](https://jax.readthedocs.io/)
- "JAX: composable transformations of Python+NumPy programs" (Bradbury et al., 2018) · Tài liệu gốc của Bradbury và cộng sự về kết hợp các phép biến đổi JAX trên chương trình Python và NumPy.
- Hướng dẫn thư viện tầng mạng Flax. [Tài liệu Flax](https://flax.readthedocs.io/)
- Patrick Kidger, "Equinox: neural networks in JAX via callable PyTrees and filtered transformations" (2021) · Bài báo Equinox về biểu diễn mạng bằng PyTree có thể gọi.
- DeepMind, "Optax: composable gradient transformation and optimisation" · Tài liệu Optax về tối ưu hóa qua các phép biến đổi ghép được.
- "You Don't Know JAX" (Colin Raffel, 2020) · Bài hướng dẫn các điểm dễ vấp và cách viết code JAX thực dụng.

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/intro-to-pytorch) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/debugging-neural-networks)
