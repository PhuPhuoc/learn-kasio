---
schema: 1
id: dialogue-state-tracking
legacyId: phase-05-nlp-foundations-to-advanced/29-dialogue-state-tracking
title: Theo dõi trạng thái hội thoại
order: 29
numLabel: "29"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 17 và 20
summary: “Tìm quán rẻ ở phía bắc… đổi sang giá vừa… thêm món Ý.” Ba lượt cập
  nhật một trạng thái đặt chỗ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/29-dialogue-state-tracking/docs/en.md
---

## Vấn đề

Trong bot theo tác vụ, ý định có thể được biểu diễn bằng `{cuisine: italian, area: north, price: moderate}`. Một lượt có thể thêm, sửa hoặc xóa slot. Sai một slot dẫn tới chọn nhầm quán, thời gian bay hoặc phương thức trả tiền. LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* vẫn cần trích tham số rõ trước các API. Phiên bản hiện đại ghép ý tưởng DST cổ điển với đầu ra có cấu trúc.

Trong luồng đặt chỗ, trường như ngày, giờ, khu vực và số người cần được xác định trước khi truyền vào API. Một thay đổi của người dùng ở giữa hội thoại có thể sửa đúng một trường hoặc hủy một lựa chọn. Vì thế DST vẫn hữu ích bên cạnh đầu trích xuất của LLM và đầu ra có cấu trúc.

## Khái niệm

```mermaid
flowchart TD
    H["Lịch sử và câu mới"] --> E["Trích slot được nhắc"]
    S["Trạng thái cũ"] --> U["Áp thao tác thêm, sửa hoặc xóa"]
    E --> U
    U --> V["Kiểm tra schema và căn cứ"]
    V --> N["Trạng thái hiện tại"]
```

Schema chia theo miền nhà hàng, khách sạn, taxi. Slot như loại món, khu vực, giá, số người có thể trống, chọn từ danh sách đóng hoặc nhận chuỗi tự do như tên quán.

**Phân loại:** trả có/không cho từng cặp slot–giá trị ứng viên, tốt cho tập đóng. **Sinh:** điền giá trị từ hội thoại, phù hợp tập mở. **Joint Goal Accuracy (JGA):** chỉ tính đúng lượt nếu mọi slot khớp. Bài nêu mốc MultiWOZ 2.4 khoảng 80–83% ở các hệ mạnh theo thiết lập.

**Kiến trúc.** Luật dùng regex/từ khóa. TripPy/BERT-DST sao chép từ lượt, hành động hệ hoặc slot khác. LDST dùng LLaMA và LoRA theo miền. Ontology-free sinh cả tên và giá trị slot. LLM + Pydantic dùng schema và có thể áp giải mã ràng buộc.

Một ontology cố định có thể cho slot giá trị rỗng, tập giá đóng như cheap/moderate/expensive, hoặc giá trị mở như tên nhà hàng “The Copper Kettle”. Cách phân loại hỏi từng cặp slot–ứng viên có đúng không. Cách sinh đọc lịch sử và điền giá trị trực tiếp. Bài đặt hai cách cạnh nhau khi so các kiến trúc dựa trên quy tắc, TripPy/BERT-DST, LDST dùng LoRA, biến thể ontology-free và prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* có schema.

### Các dạng lỗi cổ điển

- “Giữ lựa chọn đầu tiên” cần quy về đúng mục.
- “Thêm món Ý” cần xác định thay loại món hay bổ sung vào tập.
- “OK” chưa chắc đã xác nhận đặt chỗ.
- “Đổi sang 7 giờ tối” phải sửa giờ, giữ các slot khác.
- “Đúng, cái đó” có thể trỏ tới lời hệ thống ở lượt trước.

![Ở lượt 3, slot giờ chuyển từ 18:00 sang 19:00, còn số khách giữ nguyên là 2.](assets/n5-slot-tracker.png)

*Ở lượt 3, slot giờ chuyển từ 18:00 sang 19:00, còn số khách giữ nguyên là 2.*

## Thực hành

### Bước 1. Trích slot theo luật

```python
CUISINE_SYNONYMS = {
    "italian": ["italian", "pasta", "pizza", "italy"],
    "chinese": ["chinese", "chow mein", "noodles"],
}


def extract_cuisine(utterance):
    for canonical, synonyms in CUISINE_SYNONYMS.items():
        if any(syn in utterance.lower() for syn in synonyms):
            return canonical
    return None
```

Regex và từ đồng nghĩa bao phủ nhiều cách nói quen thuộc, bài dùng mốc khoảng 70% trong miền hẹp. Độ phủ giảm khi cách nói lạ.

### Bước 2. Cập nhật trạng thái

```python
def update_state(state, utterance):
    new_state = dict(state)
    for slot, extractor in SLOT_EXTRACTORS.items():
        value = extractor(utterance)
        if value is not None:
            new_state[slot] = value
    for slot in NEGATION_CLEARS:
        if is_negated(utterance, slot):
            new_state[slot] = None
    return new_state
```

Giữ slot không được nhắc, xóa slot khi người dùng bỏ yêu cầu và ghi đè nếu họ sửa giá trị cũ.

### Bước 3. DST bằng LLM có schema

```python
from pydantic import BaseModel
from typing import Literal, Optional
import instructor

class RestaurantState(BaseModel):
    cuisine: Optional[Literal["italian", "chinese", "indian", "thai", "any"]] = None
    area: Optional[Literal["north", "south", "east", "west", "center"]] = None
    price: Optional[Literal["cheap", "moderate", "expensive"]] = None
    people: Optional[int] = None
    day: Optional[str] = None


def llm_dst(history, llm):
    prompt = f"""You track the slot values of a restaurant booking across turns.
Dialogue so far:
{render(history)}

Update the state based on the latest user turn. Output only the JSON state."""
    return llm(prompt, response_model=RestaurantState)
```

Instructor và Pydantic giúp parse và validate trạng thái. Cần kiểm tra nguồn gốc giá trị và cho phép thiếu dữ liệu vì đúng schema không bảo đảm đúng ý định.

### Bước 4. Đo JGA

```python
def joint_goal_accuracy(predicted_states, gold_states):
    correct = sum(1 for p, g in zip(predicted_states, gold_states) if p == g)
    return correct / len(predicted_states)
```

Tính tỉ lệ khớp toàn bộ slot mỗi lượt. So baseline luật và mô hình trên cùng schema, phân bố nhãn và tập giữ lại.

### Bước 5. Xử lý sửa lại

```python
CORRECTION_CUES = {"actually", "no wait", "on second thought", "change that to"}


def is_correction(utterance):
    return any(cue in utterance.lower() for cue in CORRECTION_CUES)
```

Nhận tín hiệu sửa như `actually` rồi xác định slot đích trước khi ghi đè. Có thể cho LLM dựng lại toàn bộ trạng thái từ lịch sử thay vì chỉnh tăng dần. Đo chi phí và chất lượng theo loại câu sửa.

## Các lỗi thường gặp

Sinh lại với lịch sử tăng dần có thể tốn tổng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bậc hai theo số lượt. Dùng giới hạn hoặc tóm tắt nhưng giữ slot cũ cần thiết. Ghim phiên bản schema để nhãn cũ dùng được. Chuẩn hóa viết hoa/thường. Giữ “cho bốn người” nếu chỉ đổi giờ. Tên, thời gian và địa chỉ thường là dạng mở hoặc chuẩn hóa có ràng buộc, còn loại món và khu vực có thể thuộc tập đóng.

## Áp dụng

| Tình huống | Cách làm |
| --- | --- |
| Miền hẹp | Regex và luật |
| Miền rộng có nhãn | LDST, LLaMA + LoRA |
| Miền rộng ít nhãn | LLM + Instructor + schema |
| Giọng nói | ASR, chuẩn hóa rồi LLM-DST |
| Đặt chỗ đa miền | LLM với schema từng miền |
| Slot có hậu quả | Luật/kiểm tra thứ hai và dùng xác nhận trước khi thực hiện |

## Đầu ra của bài

Lưu tại `outputs/skill-dst-designer.md`.

```markdown
---
name: dst-designer
description: Thiết kế schema, cách trích, cập nhật và đo DST.
version: 1.0.0
phase: 5
lesson: 29
tags: [nlp, dialogue, task-oriented]
---

1. Liệt kê miền, slot và vocab đóng hay mở của từng slot.
2. Chọn luật, seq2seq hoặc LLM/Pydantic.
3. Chọn dựng lại hoặc cập nhật tăng dần; xử lý sửa và phủ định.
4. Đo JGA cùng precision/recall từng slot trên hội thoại giữ lại, soi nhầm ở slot khó.
5. Xác nhận các thao tác có hậu quả hoặc giá trị ít tin cậy.
Ghim phiên bản schema, hỗ trợ ghi đè hay xóa khi người dùng sửa và đối chiếu slot nhạy cảm với quy tắc xác định.
```

## Bài tập

1. **Dễ.** Dựng tracker luật cho cuisine, area, price từ `code/main.py`. Thử 10 hội thoại tự tạo và đo JGA.
2. **Vừa.** Dùng cùng tập với Instructor, Pydantic và LLM nhỏ. So JGA và đọc lượt khó nhất.
3. **Khó.** Định tuyến luật trước, gọi LLM khi dưới hai slot được trích đủ tin cậy. Báo JGA kết hợp và chi phí suy luận mỗi lượt.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| DST | Duy trì từ điển slot–giá trị qua các lượt |
| Slot | Tham số của ý định, như món ăn hoặc ngày |
| Domain | Nhóm tác vụ và slot tương ứng |
| JGA | Tỉ lệ lượt có toàn bộ slot đúng |
| MultiWOZ | Benchmark hội thoại theo tác vụ nhiều miền |
| Ontology-free DST | Sinh tên và giá trị slot không cần toàn bộ từ vựng cố định |
| Correction | Lượt sửa giá trị đang lưu |

## Đọc thêm

- [Budzianowski et al. (2018). MultiWOZ — A Large-Scale Multi-Domain Wizard-of-Oz](https://arxiv.org/abs/1810.00278) · Tập MultiWOZ.  
- [Feng et al. (2023). Towards LLM-driven Dialogue State Tracking (LDST)](https://arxiv.org/abs/2310.14970) · LDST với LLaMA và LoRA.  
- [Heck et al. (2020). TripPy — A Triple Copy Strategy for Value Independent Neural Dialog State Tracking](https://arxiv.org/abs/2005.02877) · Ba nguồn sao chép của TripPy.  
- [King, Flanigan (2024). Unsupervised End-to-End Task-Oriented Dialogue with LLMs](https://arxiv.org/abs/2404.10753) · Học hội thoại theo tác vụ không giám sát.  
- [MultiWOZ leaderboard](https://github.com/budzianowski/multiwoz) · Kết quả benchmark MultiWOZ.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/long-context-evaluation) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced)
