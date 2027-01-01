---
schema: 1
id: skill-libraries-voyager
legacyId: phase-14-agent-engineering/10-skill-libraries-voyager
title: Thư viện kỹ năng và học suốt đời với Voyager
order: 10
numLabel: "10"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 07 và 08, Phase 14.
summary: Voyager (Wang và cộng sự, TMLR 2024) coi chương trình thực thi được là
  kỹ năng. Kỹ năng có tên, lấy lại được, ghép được và được sửa từ tín hiệu môi
  trường. Bài đối chiếu mẫu này với Claude Agent SDK skills và skillkit.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md
---

## Mục tiêu học tập

- Nêu ba thành phần Voyager: chương trình học tự động, thư viện kỹ năng, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* lặp để cải thiện.
- Giải thích lựa chọn code làm không gian hành động.
- Viết thư viện bằng thư viện chuẩn có đăng ký, lấy lại, ghép và sửa sau lỗi.
- Liên hệ với Claude Agent SDK skills và hệ sinh thái skillkit.

## Vấn đề

Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* xây lại năng lực mỗi phiên lãng phí token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* khi suy luận lại, mất điều chỉnh học được ở phiên khác và khó ghép nhiều khả năng trong tác vụ dài. Voyager lưu mỗi năng lực có thể dùng lại thành một chương trình có tên, lấy theo tương đồng, kết hợp với kỹ năng khác và sửa theo lần chạy thật.

## Khái niệm

### Ba thành phần

1. **Chương trình học tự động:** Bộ đề xuất theo độ mới chọn tác vụ tiếp theo từ kỹ năng hiện có và môi trường. Tác nhân khám phá từ các khả năng cơ sở.
2. **Thư viện kỹ năng:** Mỗi kỹ năng là code chạy được, chỉ thêm khi thành công. Tra theo tương đồng giữa truy vấn và mô tả.
3. **Prompt lặp:** Khi lỗi, lấy lỗi thực thi, phản hồi môi trường và tự xác minh để chỉnh kỹ năng.

Trong Minecraft, bài báo đo số vật phẩm khác nhau gấp 3,3, tạo công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đá nhanh gấp 8,5, công cụ sắt gấp 6,4 và đi xa gấp 2,3 so với baseline. Kết quả định lượng thuộc Minecraft, cấu trúc có thể áp dụng sang miền khác.

### Không gian hành động là code

Voyager phát hàm JavaScript để kết hợp nhiều bước nguyên thủy. Ví dụ:

```
async function craftIronPickaxe(bot) {
  await mineIron(bot, 3);
  await mineStick(bot, 2);
  await placeCraftingTable(bot);
  await craft(bot, 'iron_pickaxe');
}
```

Kỹ năng được ghép từ kỹ năng con, lưu theo mô tả và embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, truy lại để thực thi như chương trình. Bài liên hệ với kỹ năng Claude Agent SDK, có tên, code và hướng dẫn nạp theo nhu cầu.

### Lấy lại kỹ năng

Với tác vụ tạo cuốc kim cương, tác nhân:

1. Nhúng mô tả tác vụ.
2. Truy top-k kỹ năng tương tự.
3. Tìm các primitive như `craftIronPickaxe`, `mineDiamond` và `placeCraftingTable`.
4. Ghép các primitive với logic mới.

MCP resources và Agent SDK skills cho truy xuất bề mặt tri thức hoặc code theo phạm vi tác vụ, với điểm tương đồng về cách nạp.

### Cải thiện lặp

1. Tác nhân viết kỹ năng.
2. Chạy kỹ năng trong môi trường.
3. Nhận `success`, `error` kèm stack trace, hoặc tự xác minh thất bại.
4. Viết lại kỹ năng dựa vào tín hiệu.
5. Lặp đến thành công hoặc trần lượt.

Đây là Self-Refine áp dụng cho code có kiểm chứng từ môi trường. CRITIC dùng công cụ ngoài cho phần verifier.

### Chương trình học và khám phá

Module chọn việc mới dựa trên trạng thái và kho kỹ năng, ví dụ xây chỗ ở gần hồ, với thử thách nhỉnh hơn khả năng hiện tại. Với tác nhân sản phẩm, có thể định kỳ hỏi nhóm năng lực nào trong miền còn thiếu. Nhóm phát triển thường thực hiện bước này qua rà soát thủ công.

### Những điểm dễ hỏng

- **Thư viện trùng lặp:** Cùng một kỹ năng có nhiều mô tả gần giống. Khử lặp khi ghi.
- **Kỹ năng ghép bị drift:** Kỹ năng cha ghim bản con v1 cần dùng đúng v1 dù bản con đã lên v3. Quản lý phiên bản.
- **Chất lượng lấy lại:** Tìm vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* trên mô tả suy giảm khi thư viện lớn. Bổ sung lọc tag và ràng buộc tường minh như `category=tooling`.

```mermaid
flowchart TD
    N0["Môi trường và kho kỹ năng"]
    N1["Chọn tác vụ"]
    N2["Lấy kỹ năng liên quan"]
    N3["Ghép thành chương trình"]
    N4["Chạy trong môi trường"]
    N5["Thành công"]
    N6["Đăng ký bản mới"]
    N7["Bằng chứng thất bại"]
    N8["Sửa ứng viên"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N0
    N4 --> N7
    N7 --> N8
    N8 --> N4
```

[Hình PNG · Kỹ năng được lấy lại, ghép và cải thiện](/api/media/ai-engineering/sections/agent-engineering/assets/10-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/skill-libraries-voyager/code/main.py) có `Skill` chứa tên, mô tả, code dạng chuỗi, phiên bản, tags và phụ thuộc. `SkillLibrary` đăng ký, tìm theo độ trùng token, ghép theo thứ tự topo và tăng version khi sửa. Tác nhân mẫu đăng ký ba primitive rồi ghép kỹ năng thứ tư, chạy sai và sửa.

```
python3 code/main.py
```

Trace ghi quá trình ghi thư viện, tìm, ghép, chạy lỗi rồi tạo bản v2.

## Sử dụng

- **Claude Agent SDK skills:** Nạp theo phiên khi cần, mỗi kỹ năng có mô tả, code và chỉ dẫn.
- **skillkit:** Quản lý kỹ năng qua nhiều tác nhân coding, bài gốc nêu hơn 32.
- **Kho chuyên ngành:** Có thể áp dụng cho kỹ năng SQL hoặc Terraform.
- **OpenAI Agents SDK tools:** Công cụ là một dạng năng lực nhẹ có thể đóng gói.

## Đóng gói để dùng lại

[`outputs/skill-skill-library.md`](/api/resources/ai-engineering/agent-engineering/skill-libraries-voyager/outputs/skill-skill-library.md) sinh khung thư viện kiểu Voyager, có đăng ký, retrieval, quản lý phiên bản và sửa lặp.

## Bài tập

1. Thêm phát hiện chu trình vào `compose()`. Nếu A phụ thuộc B và B phụ thuộc A, báo lỗi hay cảnh báo?
2. Ghim version theo kỹ năng. Khi cha dùng `crafting@1`, việc cập nhật `crafting@2` không được tự nâng cha.
3. Thay độ trùng token bằng sentence-transformers hoặc BM25 thư viện chuẩn. Đo retrieval@5 trên kho mẫu 50 kỹ năng.
4. Thêm tác nhân chương trình học, mỗi tuần đề xuất năm kỹ năng còn thiếu từ kho hiện tại và mô tả miền.
5. Đọc tài liệu Claude Agent SDK skills, chuyển kho mẫu sang schema SDK. Khả năng khám phá thay đổi gì?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Skill | Năng lực dùng lại | Code có tên và mô tả để truy theo độ tương đồng |
| Skill library | Bộ nhớ cách làm | Kho lưu bền, tìm kiếm và ghép được |
| Curriculum | Bộ đề xuất tác vụ | Chọn mục tiêu từ năng lực còn thiếu |
| Composition | DAG kỹ năng | Ghép phụ thuộc và thực thi theo topo |
| Iterative refinement | Vòng tự sửa | Dùng lỗi, phản hồi và tự xác minh tạo bản kế |
| Action space as code | Hành động bằng chương trình | Hàm biểu diễn chuỗi thao tác |
| Dedup on write | Khử trùng khi ghi | Các kỹ năng gần trùng quy về một bản chuẩn |

## Đọc thêm

- Bài báo gốc về thư viện kỹ năng. [Wang et al., Voyager (arXiv:2305.16291)](https://arxiv.org/abs/2305.16291)
- Đóng gói kỹ năng vào sản phẩm theo bài. [Claude Agent SDK overview](https://platform.claude.com/docs/en/agent-sdk/overview)
- Kỹ năng và tác nhân con trong thực tế. [Anthropic, Building agents with the Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk)
- Vòng tinh chỉnh làm cơ sở cho Voyager. [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/hybrid-memory-mem0) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/planning-htn-and-evolutionary)
