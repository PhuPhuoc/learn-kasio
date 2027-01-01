---
schema: 1
id: feature-stores-and-training-serving-skew
legacyId: phase-02-ml-fundamentals/21-feature-stores-and-training-serving-skew
title: Kho đặc trưng và sai lệch giữa huấn luyện với phục vụ
order: 21
numLabel: "21"
durationMin: 100
type: Thực hành
language: Python
prereq: Phase 02, bài 08 (kỹ thuật đặc trưng), 13 (pipeline ML), 15 (chuỗi thời
  gian) và 19 (thiết kế hệ thống).
summary: Một đặc trưng có chung định nghĩa cho hai bên đọc. Huấn luyện cần giá
  trị trong quá khứ tại thời điểm nhãn. Phục vụ cần giá trị mới nhất. Nếu hai
  bên tính khác nhau, mô hình sẽ gặp đầu vào khác lúc học.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew/docs/en.md
---

## Mục tiêu học tập
- Mô tả nhiệm vụ của kho offline, kho online, thực thể, thời điểm sự kiện và TTL.
- Tự viết phép nối đúng thời điểm và minh họa phép nối ngây thơ đưa giá trị tương lai vào tập học.
- Nêu bốn nguyên nhân sai lệch gồm hai đường mã, đặc trưng cũ, giá trị mặc định khác và đọc tương lai.
- Dựng danh mục trong đó một định nghĩa phục vụ cả huấn luyện và suy luận.
- Tái tính lịch sử cho đặc trưng mới mà không đọc dữ liệu xuất hiện sau mốc đang xét.
- Đo sai lệch bằng cách so đặc trưng đã ghi lúc phục vụ với đặc trưng huấn luyện của cùng thực thể và thời điểm.

## Vấn đề

Nhóm muốn dự đoán rời dịch vụ, gán nhãn theo việc không mua gì trong 30 ngày sau mốc nhãn. Họ nối bảng đặc trưng chỉ theo `user_id` rồi học một quy tắc trên `days_since_last_purchase`. Accuracy offline là 0.948.
Khi phục vụ, mô hình kém bản cũ. Bảng được nối là ảnh chụp mới nhất, nhiều tuần sau ngày nhãn. Người mua lần cuối ngày 115 có 60 ngày không mua trong ảnh chụp ngày 175, nên cột đã mang thông tin của tương lai. Nhóm khác viết lại đặc trưng cho phục vụ, cửa sổ lệch thêm một ngày và mặc định người mới là −1 thay vì 365.
Huấn luyện và phục vụ đang hiểu khác về cùng một đặc trưng. Bài này dựng danh mục, backfill, phép nối đúng thời điểm, kho online với TTL và phép đo sai lệch, rồi tái hiện hai lỗi bằng số.

## Khái niệm

### Hai bên đọc một đặc trưng

Nhu cầu của huấn luyện và suy luận khác nhau.

| Thuộc tính | Huấn luyện (offline) | Phục vụ (online) |
|---|---|---|
| Câu hỏi | Giá trị của 10 triệu cặp thực thể và thời điểm là gì? | Giá trị hiện tại của thực thể này là gì? |
| Thời gian | Nhiều mốc trong quá khứ | Hiện tại |
| Khối lượng | Hàng triệu hàng mỗi tác vụ | Một hàng mỗi yêu cầu |
| Độ trễ | Có thể đợi vài phút | Vài mili giây |
| Lưu trữ | Kho offline giữ toàn bộ lịch sử có timestamp trong tệp dạng cột hoặc kho dữ liệu | Kho online giữ giá trị gần nhất theo khóa thực thể |

Feature store duy trì hai kho từ một tập định nghĩa. Materialization là tác vụ đưa giá trị mới nhất từ offline sang online.

```mermaid
flowchart TD
    R["Sự kiện thô"] --> D["Định nghĩa trong danh mục"]
    D --> O["Kho offline · Lịch sử có mốc"]
    O --> J["Nối đúng thời điểm với nhãn"]
    J --> T["Tập huấn luyện"]
    O --> M["Đồng bộ kho online"]
    M --> N["Kho online · Giá trị mới nhất"]
    N --> S["Yêu cầu suy luận"]
    S --> L["Đặc trưng đã ghi log"]
    L --> K["Đối chiếu sai lệch"]
    J --> K
```

### Thực thể, timestamp và TTL

Bốn thuật ngữ mô tả mỗi hàng đặc trưng.
- **Thực thể.** Khóa mà đặc trưng mô tả, như `user_id` hoặc `card_id`.
- **Thời điểm sự kiện.** Mốc mà giá trị có hiệu lực. Số giao dịch tính đến ngày 14 có timestamp ngày 14.
- **Thời điểm tạo.** Khi hệ thống ghi hàng. Backfill chạy hôm nay tạo thời điểm ghi mới cho các mốc sự kiện cũ.
- **TTL.** Tuổi tối đa của giá trị. Cũ hơn TTL được coi như thiếu và bên đọc dùng mặc định.
Tập đặc trưng cùng thực thể, nguồn và TTL thường được gọi là feature view.

### Phép nối đúng thời điểm

Từng hàng huấn luyện ghép nhãn với đặc trưng có thể dùng ở ngày nhãn. Với mỗi nhãn, thực hiện các bước sau.

1. Tìm các hàng của cùng thực thể.
2. Chỉ giữ hàng có thời điểm sự kiện không muộn hơn nhãn.
3. Chọn hàng mới nhất trong số đó.
4. Bỏ hàng nếu tuổi ở thời điểm nhãn vượt TTL.

Ví dụ người dùng có nhãn ngày 16 và các ảnh chụp theo tuần.

| Ngày đặc trưng | `purchases_30d` | Nối đúng thời điểm | Nối chỉ theo `user_id` |
|---|---|---|---|
| 7 | 4 | | |
| 14 | 3 | Được chọn | |
| 21 | 1 | Tương lai | |
| 28 | 0 | Tương lai | Được chọn |

Nhãn hỏi người dùng có mua trong các ngày 17–46 không. Hai hàng sau ngày 16 chứa thông tin xuất hiện sau mốc. Việc dùng hàng mới nhất đưa thông tin tương lai vào đầu vào.
Trong chuỗi thời gian, chia đúng trật tự để tránh lỗi tương tự. Phép nối này áp dụng quy tắc theo từng hàng.

### Nguyên nhân sai lệch giữa huấn luyện và phục vụ

Rules of ML của Google nêu khác biệt xử lý dữ liệu, dữ liệu thay đổi theo thời gian và vòng phản hồi. Trong pipeline đặc trưng, có bốn dạng cụ thể dưới đây.

| Nguyên nhân | Cơ chế | Ví dụ |
|---|---|---|
| Hai đường mã | Dùng cách tính khác nhau | Phục vụ tính cả `now - 30` còn huấn luyện bỏ mốc đó |
| Đặc trưng cũ | Giá trị có độ mới khác nhau | Huấn luyện đọc ảnh chụp tuần, phục vụ tính mới |
| Mặc định khác | Hai bên điền thiếu khác nhau | 365 khi chưa mua so với −1 |
| Đọc tương lai | Huấn luyện dùng giá trị sau mốc nhãn | Nối tất cả nhãn với ảnh chụp gần nhất |

Quy tắc 32 khuyến khích dùng lại mã. Feature store thực hiện bằng một định nghĩa cả hai bên gọi được.

### Danh mục đặc trưng

Registry lưu tên, thực thể, nguồn, phép biến đổi, cửa sổ, mặc định, TTL, chủ sở hữu, phiên bản và mô tả.

Hai quy tắc duy trì nhất quán.

- Cả hai bên đọc định nghĩa từ danh mục, tránh các bản sao riêng.
- Định nghĩa đổi phải tạo phiên bản mới. Mô hình cũ còn đọc được chính phiên bản đã dùng để huấn luyện.

### Tái tính lịch sử (backfill)

Đặc trưng mới chưa có lịch sử. Backfill chạy định nghĩa ở từng ngày cũ, tạo một hàng cho mỗi thực thể và thời điểm. Mỗi lượt chỉ đọc sự kiện có mốc không muộn hơn ngày đang tái hiện.
Chi phí tăng theo số thực thể nhân số ngày. Ngoài thời điểm sự kiện còn có dữ liệu đến trễ hoặc được sửa sau đó. Muốn mô phỏng thông tin có sẵn tại mốc nhãn, cần kiểm tra thời điểm dữ liệu gốc hoặc phiên bản đó thật sự khả dụng. Thời điểm ghi bảng backfill hôm nay phải được hiểu riêng.

### Phát hiện sai lệch

Quy tắc 29 gợi ý ghi đặc trưng thực lúc phục vụ để tái dùng và đối chiếu. Dù chỉ có mẫu nhỏ, ghép theo thực thể và thời điểm rồi báo tỷ lệ không khớp và chênh lệch tuyệt đối trung bình theo cột.

Tìm nguyên nhân bằng ba phép đối chiếu.
1. So giá trị đọc từ kho online với phép nối huấn luyện để kiểm tra toàn đường dữ liệu. Khi hai bên dùng chung ảnh chụp, sai lệch kỳ vọng là 0.
2. So giá trị tính mới với nối huấn luyện để xem tác động do độ cũ.
3. So đường mã thứ hai với phép tính mới chuẩn để thấy khác biệt về cửa sổ hoặc mặc định.

![Với nhãn ngày 16, hàng ngày 14 là ảnh chụp gần nhất hợp lệ nếu chưa quá TTL. Hàng ngày 21 và 28 đều đến sau mốc.](assets/mlprod-pit-join.png)

*Với nhãn ngày 16, hàng ngày 14 là ảnh chụp gần nhất hợp lệ nếu chưa quá TTL. Hàng ngày 21 và 28 đều đến sau mốc.*

## Thực hành

`code/main.py` chỉ dùng thư viện chuẩn. Đơn vị thời gian là số ngày nguyên. Tác vụ tuần ghi ảnh chụp các ngày 7, 14, ... tới 175.

### Bước 1. Định nghĩa và registry

`FeatureDefinition` chứa phép tổng hợp, cửa sổ và mặc định. `compute` chỉ đọc sự kiện tới `as_of`.

```python
@dataclass(frozen=True)
class FeatureDefinition:
    name: str
    entity: str
    aggregate: str
    window_days: int | None
    default: float
    version: int = 1
    owner: str = "growth-team"
    description: str = ""

    def compute(self, events: list[Event], as_of: int) -> float:
        visible = [e for e in events if e.day <= as_of]
        if self.window_days is not None:
            visible = [e for e in visible if e.day > as_of - self.window_days]
        if self.aggregate == "count":
            return float(len(visible))
        if self.aggregate == "sum":
            return round(sum(e.amount for e in visible), 2)
        if self.aggregate == "days_since_last":
            return float(as_of - max(e.day for e in visible)) if visible else self.default
        raise ValueError(f"unknown aggregate {self.aggregate!r}")
```

`FeatureRegistry.register` chấp nhận đăng ký lại khi cùng định nghĩa, từ chối nếu cùng tên và phiên bản nhưng nội dung khác. `fill_defaults` dùng chung cách điền thiếu.
Mô hình ghim phiên bản bằng tham chiếu như `spend_30d@1`. `compute` và `fill_defaults` phân giải tham chiếu. Tên trần đọc phiên bản mới nhất. Dấu phân cách thiếu số phiên bản gây `ValueError`. Khóa tham chiếu được dùng nhất quán khi ghi backfill, vật chất hóa và phục vụ.

### Bước 2. Backfill kho offline

```python
def backfill(registry: FeatureRegistry, names: list[str], events: list[Event], days: list[int]) -> list[FeatureRow]:
    rows = []
    for entity, entity_events in sorted(group_events(events).items()):
        for day in days:
            rows.append(FeatureRow(entity, day, registry.compute(names, entity_events, day)))
    return rows
```

Ví dụ tái hiện ba đặc trưng của 299 người trên 25 ngày chụp, cho 7.475 hàng.

### Bước 3. Nối đúng thời điểm

Sắp xếp mỗi thực thể theo ngày một lần. Với mỗi nhãn, `bisect_right` tìm hàng cuối ở hoặc trước ngày nhãn. Sau đó loại hàng quá TTL.

```python
def point_in_time_join(labels: list[LabelRow], rows: list[FeatureRow], ttl_days: int | None = None) -> list[JoinedRow]:
    by_entity: dict[str, list[FeatureRow]] = defaultdict(list)
    for row in rows:
        by_entity[row.entity].append(row)
    days_index = {}
    for entity, entity_rows in by_entity.items():
        entity_rows.sort(key=lambda r: r.day)
        days_index[entity] = [r.day for r in entity_rows]
    joined = []
    for label in labels:
        days = days_index.get(label.entity, [])
        pos = bisect.bisect_right(days, label.day) - 1
        match = by_entity[label.entity][pos] if pos >= 0 else None
        if match is not None and ttl_days is not None and label.day - match.day > ttl_days:
            match = None
        joined.append(JoinedRow(
            label.entity, label.day, label.label,
            match.day if match else None, match.values if match else None,
        ))
    return joined
```

### Bước 4. Đo mức rò rỉ của phép nối ngây thơ

`naive_latest_join` nối chỉ theo thực thể nên luôn lấy ảnh chụp mới nhất. Ví dụ tạo nhãn ngày 100, 120, 140, khớp quy tắc một đặc trưng rồi kiểm tra ở ngày 145 bằng đặc trưng đúng mốc.

```console
  naive join used a snapshot from after the label day for 100% of rows
  offline accuracy, naive join: 0.948 (rule: idle > 53 days)
  offline accuracy, PIT join:   0.893 (rule: idle > 19 days)
  accuracy on day 145, trained with naive join: 0.763
  accuracy on day 145, trained with PIT join:   0.876
```

Nối ngây thơ nhìn tốt hơn offline (0.948 so với 0.893) nhưng kém trên dữ liệu mới (0.763 so với 0.876). Đặc trưng rò rỉ làm ngưỡng đổi từ 19 thành 53 ngày không mua.

### Bước 5. Kho online và materialization

Kho online giữ một hàng mỗi thực thể và xem hàng quá cũ như thiếu. `materialize` chỉ ghi hàng không muộn hơn thời điểm tác vụ.

```python
class OnlineStore:
    def __init__(self, ttl_days: int):
        self.ttl_days = ttl_days
        self._latest: dict[str, FeatureRow] = {}

    def write(self, row: FeatureRow) -> None:
        current = self._latest.get(row.entity)
        if current is None or row.day >= current.day:
            self._latest[row.entity] = row

    def read(self, entity: str, now: int) -> dict[str, float] | None:
        row = self._latest.get(entity)
        if row is None or row.day > now or now - row.day > self.ttl_days:
            return None
        return dict(row.values)
```

Với TTL 10 ngày, đọc ngày 145 nhận hàng 140. Đọc ngày 160 mà chưa đồng bộ thêm cho mặc định vì hàng đã 20 ngày tuổi.

### Bước 6. Kiểm tra sai lệch

`detect_skew` so hai bảng có khóa `(entity, day)`. Nó trả tỷ lệ không khớp, chênh tuyệt đối trung bình và gắn cờ khi hơn 1% khác. Hai tập khóa khác hoặc rỗng gây `ValueError` vì yêu cầu thiếu có thể che lỗi.

```python
def detect_skew(
    training: dict[tuple[str, int], dict[str, float]],
    serving: dict[tuple[str, int], dict[str, float]],
    features: list[str],
    tolerance: float = 1e-6,
    max_mismatch_rate: float = 0.01,
) -> list[SkewReport]:
    if set(training) != set(serving):
        raise ValueError(f"{len(set(training) ^ set(serving))} keys are in only one view: log and compare the same requests")
    if not training:
        raise ValueError("no requests to compare")
    keys = sorted(training)
    reports = []
    for feature in features:
        diffs = [abs(training[k][feature] - serving[k][feature]) for k in keys]
        mismatches = sum(1 for d in diffs if d > tolerance)
        rate = mismatches / len(keys)
        mean_diff = sum(diffs) / len(keys)
        reports.append(SkewReport(feature, len(keys), rate, mean_diff, rate > max_mismatch_rate))
    return reports
```

Ví dụ ghi yêu cầu từ ngày 141–150 gồm 20 người dùng mới chưa có lịch sử, rồi chạy ba phép so.

```bash
python3 code/main.py
```

```console
=== Skew checks on 383 logged requests, days 141 to 150 ===
  online store read  vs  training join (one definition, same snapshots)
    ok   days_since_last_purchase   mismatch   0.0%  mean |diff|    0.00
    ok   purchases_30d              mismatch   0.0%  mean |diff|    0.00
    ok   spend_30d                  mismatch   0.0%  mean |diff|    0.00
  fresh compute      vs  training join (staleness only)
    SKEW days_since_last_purchase   mismatch  83.0%  mean |diff|    2.77
    SKEW purchases_30d              mismatch  30.5%  mean |diff|    0.38
    SKEW spend_30d                  mismatch  37.1%  mean |diff|   16.77
  second code path   vs  fresh compute (code differences only)
    SKEW days_since_last_purchase   mismatch   5.5%  mean |diff|   20.07
    SKEW purchases_30d              mismatch  12.5%  mean |diff|    0.13
    SKEW spend_30d                  mismatch  12.5%  mean |diff|    5.09
```

Đọc ba phần đầu ra theo thứ tự.
- **Cùng định nghĩa và ảnh chụp.** Kho online và nối huấn luyện dùng cùng hàng nên sai lệch bằng 0.
- **Độ cũ.** Giá trị tính mới khác ảnh chụp tuần ở phần lớn yêu cầu. Tính mới chưa chắc cải thiện khi mô hình học từ giá trị có thể cũ tới sáu ngày.
- **Khác mã.** Giá trị đếm khác 12.5% vì tính thêm một ngày. `days_since_last_purchase` chỉ khác ở người dùng mới, nhưng chênh nhiều vì −1 so với 365.

## Áp dụng

Feast là một feature store mã nguồn mở. Bảng nối các thành phần tự viết với khái niệm Feast tương ứng.

| Tự viết | Feast |
|---|---|
| `FeatureDefinition` và `FeatureRegistry` | `Entity`, `FeatureView`, `Field` được đăng ký với `feast apply` |
| Lịch sử `FeatureRow` | Kho offline như `FileSource` trên tệp Parquet hoặc bảng dữ liệu |
| `point_in_time_join` với TTL | `store.get_historical_features(entity_df=..., features=[...])` |
| `materialize` | `feast materialize-incremental <end time>` |
| `OnlineStore.read` | `store.get_online_features(features=[...], entity_rows=[...])` |
| Kiểm tra thời điểm tạo | `created_timestamp_column` và `filter_by_created_timestamp=True` theo phiên bản kho hỗ trợ |

Định nghĩa ví dụ dựa trên quickstart Feast. Phần tự viết chạy độc lập.

```python
from datetime import timedelta

from feast import Entity, FeatureView, Field, FileSource
from feast.types import Float32, Int64

user = Entity(name="user", join_keys=["user_id"])

user_activity_source = FileSource(
    name="user_activity_source",
    path="data/user_activity.parquet",
    timestamp_field="event_timestamp",
    created_timestamp_column="created",
)

user_activity = FeatureView(
    name="user_activity",
    entities=[user],
    ttl=timedelta(days=10),
    schema=[
        Field(name="purchases_30d", dtype=Int64),
        Field(name="spend_30d", dtype=Float32),
        Field(name="days_since_last_purchase", dtype=Int64),
    ],
    source=user_activity_source,
)
```

Huấn luyện và phục vụ cùng đọc một feature view.

```python
from feast import FeatureStore

store = FeatureStore(repo_path=".")

training_df = store.get_historical_features(
    entity_df=labels_df,
    features=["user_activity:purchases_30d", "user_activity:days_since_last_purchase"],
    filter_by_created_timestamp=True,
).to_df()

online = store.get_online_features(
    features=["user_activity:purchases_30d", "user_activity:days_since_last_purchase"],
    entity_rows=[{"user_id": 42}],
).to_dict()
```

`labels_df` có `user_id`, `event_timestamp` và nhãn. Theo tài liệu Feast, TTL tính tương đối với từng timestamp của hàng thực thể. Bài cũng mô tả `filter_by_created_timestamp=True` để lọc theo thời điểm hàng có sẵn. Cần kiểm tra hỗ trợ của kho offline đang dùng.
Tecton, Hopsworks và nền tảng đám mây cũng tách kho lịch sử và kho trực tuyến. TensorFlow Data Validation có thể so phân phối dữ liệu hai bên. Breck và cộng sự mô tả kiểm tra này trong TFX.

## Đầu ra của bài

`outputs/skill-feature-skew-audit.md` hướng dẫn kiểm toán phép nối, định nghĩa, mặc định, độ mới và log để tìm đọc tương lai hoặc sai lệch.

## Bài tập

1. Đổi tần suất ảnh chụp từ 7 ngày thành 1 ngày, chạy lại phép đo do độ cũ và giải thích kết quả.
2. Đặt TTL 3 ngày rồi đếm các hàng huấn luyện phải dùng giá trị mặc định.
3. Thêm ngày tạo vào `FeatureRow`. Bỏ qua hàng được ghi sau ngày nhãn.
4. Đăng ký đặc trưng cửa sổ 7 ngày làm phiên bản 2 của `spend_30d`. Backfill và in cả hai phiên bản.
5. Sửa `legacy_serving_features` để phép kiểm tra thứ ba qua được, rồi liệt kê các chỗ đã sửa.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Feature store | Hệ thống đặc trưng | Cùng định nghĩa phục vụ huấn luyện và suy luận. |
| Kho offline | Lịch sử đặc trưng | Lưu timestamp và đầy đủ lịch sử cho học hoặc backfill. |
| Kho online | Nơi đọc nhanh | Trả giá trị mới nhất theo thực thể trong vài mili giây. |
| Thực thể | Khóa | Đối tượng đặc trưng mô tả, như người dùng hoặc thẻ. |
| Timestamp sự kiện | Khi có hiệu lực | Mốc mà giá trị đặc trưng phản ánh. |
| Nối đúng thời điểm | As-of join | Ghép nhãn với hàng gần nhất ở hoặc trước lúc nhãn. |
| TTL | Thời hạn | Tuổi tối đa trước khi một giá trị bị coi là thiếu. |
| Materialization | Đồng bộ sang online | Đưa giá trị mới nhất từ kho offline sang online. |
| Backfill | Tái tính lịch sử | Chạy định nghĩa ở các mốc trước đây để tạo lịch sử. |
| Sai lệch huấn luyện–phục vụ | Khác biệt giữa hai đường | Đặc trưng hoặc hành vi lúc học và lúc chạy thật khác nhau. |

## Đọc thêm
- [Feast, Point-in-time joins](https://docs.feast.dev/getting-started/concepts/point-in-time-joins) · Cách tính TTL và lọc theo thời điểm tạo.
- [Feast documentation](https://docs.feast.dev/) · Feature view, hai kho và vật chất hóa.
- [Google, Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml) · Quy tắc từ 29 đến 37 về sai lệch huấn luyện và phục vụ.
- [Breck et al., Data Validation for Machine Learning (SysML 2019)](https://research.google/pubs/data-validation-for-machine-learning/) · Kiểm tra dữ liệu ở Google và phát hiện sai lệch.
- [TensorFlow Data Validation guide](https://www.tensorflow.org/tfx/guide/tfdv) · Kiểm tra schema, sai lệch và dịch chuyển dữ liệu.
- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (NeurIPS 2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html) · Bài báo nền tảng về phụ thuộc dữ liệu và nợ kỹ thuật ML.

---

[← Bài 20](/topics/ai-engineering/sections/ml-fundamentals/lessons/model-monitoring-and-drift) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Phase 03 →](https://aiengineeringfromscratch.com/phase/deep-learning-core)

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/model-monitoring-and-drift) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals)
