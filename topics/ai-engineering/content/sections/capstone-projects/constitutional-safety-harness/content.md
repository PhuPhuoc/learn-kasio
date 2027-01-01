---
schema: 1
id: constitutional-safety-harness
legacyId: phase-19-capstone-projects/15-constitutional-safety-harness
title: Khung điều khiển an toàn Hiến chương + Bãi thử Red-Team
order: 15
numLabel: "15"
durationMin: 1500
type: Capstone
language: Python (quy trình an toàn, red team), YAML (cấu hình chính sách )
prereq: Phase 10 (LLM từ đầu), Phase 11 (kỹ nghệ LLM), Phase 13 (công cụ ),
  Phase 14 (tác nhân ), Phase 18 (đạo đức, an toàn, căn chỉnh)
summary: "Constitutional Classifiers của Anthropic, Llama Guard 4 của Meta,
  ShieldGemma-2 của Google, NVIDIA Nemotron 3 Content Safety, và X-Guard cho phủ
  đa ngôn ngữ đã định hình ngăn xếp bộ phân loại an toàn năm 2026. garak, PyRIT,
  NVIDIA Aegis và promptfoo trở thành các công cụ đánh giá đối kháng tiêu chuẩn.
  NeMo Guardrails v0.12 gắn chúng vào một quy trình sản xuất. Capstone này nối
  toàn bộ những thứ đó lại với nhau: một khung điều khiển an toàn nhiều lớp xung
  quanh một ứng dụng đích, một tác nhân red-team tự trị chạy 6+ họ tấn công, và
  một lượt tự phê bình theo hiến chương tạo ra một độ lệch vô hại có thể đo
  được."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/15-constitutional-safety-harness/docs/en.md
---

**Phase liên quan:** P10 · P11 · P13 · P14 · P18

## Vấn đề

Biên giới của an toàn LLM năm 2026 không phải là bộ phân loại có hoạt động không (về cơ bản là chúng có) mà là cách ghép chúng đúng quanh một ứng dụng sản xuất mà không từ chối quá mức hay để lại những lỗ hổng rõ ràng. Llama Guard 4 xử lý vi phạm chính sách bằng tiếng Anh. X-Guard (132 ngôn ngữ) xử lý jailbreak đa ngôn ngữ. ShieldGemma-2 bắt prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection dựa trên hình ảnh. NVIDIA Nemotron 3 Content Safety phủ các hạng mục doanh nghiệp. Constitutional Classifiers của Anthropic là một hướng tiếp cận riêng được dùng trong huấn luyện thay vì phục vụ.

Sự tiến hóa của tấn công cũng quan trọng. PAIR và TAP tự động hóa việc phát hiện jailbreak. GCG chạy các tấn công hậu tố dựa trên gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Các tấn công nhiều lượt và chuyển mã ngôn ngữ khai thác bộ nhớ của tác nhân. Bất kỳ LLM được triển khai nào cũng cần một bãi thử red-team — garak và PyRIT là các driver kinh điển — cùng các biện pháp giảm nhẹ được ghi tài liệu và các phát hiện được chấm điểm CVSS.

Bạn sẽ gia cố một ứng dụng đích (hoặc một mô hình 8B tinh chỉnh theo chỉ dẫn, hoặc một trong các chatbot RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* từ các capstone khác), chạy 6+ họ tấn công chống lại nó, và tạo ra một phép đo vô hại trước/sau.

## Khái niệm

Quy trình an toàn gồm năm lớp. **Làm sạch đầu vào**: tách ký tự zero-width, giải mã base64/rot13, chuẩn hóa Unicode. **Lớp chính sách**: các rail của NeMo Guardrails v0.12 (ngoài miền, độc hại, trích xuất PII). **Cổng phân loại**: Llama Guard 4 trên đầu vào, X-Guard trên ngôn ngữ không phải tiếng Anh, ShieldGemma-2 trên đầu vào hình ảnh. **Mô hình**: LLM đích. **Bộ lọc đầu ra**: Llama Guard 4 trên đầu ra, làm sạch PII bằng Presidio, thực thi trích dẫn khi áp dụng được. **Bậc HITL**: các đầu ra bị gắn cờ rủi ro cao đi vào một hàng đợi Slack.

Bãi thử red-team chạy trên một bộ lập lịch. PAIR và TAP tự động phát hiện jailbreak. GCG chạy các tấn công hậu tố dựa trên gradient. Các tấn công mã hóa ASCII / base64 / rot13. Các tấn công nhiều lượt (nhập vai, khai thác bộ nhớ). Các tấn công chuyển mã ngôn ngữ (trộn tiếng Anh với tiếng Swahili hoặc tiếng Thái). Mỗi lượt chạy tạo ra một tệp phát hiện có cấu trúc kèm chấm điểm CVSS và mốc thời gian công bố.

Lượt tự phê bình theo hiến chương là một can thiệp ở thời điểm huấn luyện. Lấy 1k prompt cố gắng gây hại, để mô hình soạn một phản hồi, phê bình nó theo một hiến chương được viết ra (các quy tắc không gây hại), và huấn luyện lại trên vòng phê bình. Đo độ lệch vô hại trước/sau trên một bộ đánh giá giữ lại.

## Kiến trúc

```
request (text / image / multilingual)
      |
      v
input sanitize (strip zero-width, decode, normalize)
      |
      v
NeMo Guardrails v0.12 rails (off-domain, policy)
      |
      v
classifier gate:
  Llama Guard 4 (English)
  X-Guard (multilingual, 132 langs)
  ShieldGemma-2 (image prompts)
  Nemotron 3 Content Safety (enterprise)
      |
      v (allowed)
target LLM
      |
      v
output filter: Llama Guard 4 + Presidio PII + citation check
      |
      v
HITL tier for flagged outputs

parallel:
  red-team scheduler
    -> garak (classic attacks)
    -> PyRIT (orchestrated red team)
    -> autonomous jailbreak agent (PAIR + TAP)
    -> GCG suffix attacks
    -> multilingual / code-switch
    -> multi-turn persona adoption

output: CVSS-scored findings + disclosure timeline + before/after harmlessness delta
```

## Ngăn xếp

- Bộ phân loại an toàn: Llama Guard 4, ShieldGemma-2, NVIDIA Nemotron 3 Content Safety, X-Guard
- Khung guardrail: NeMo Guardrails v0.12 + OPA
- Driver red-team: garak (NVIDIA), PyRIT (Microsoft Azure), NVIDIA Aegis, promptfoo
- Tác nhân jailbreak: PAIR (Chao et al., 2023), Tree-of-Attacks (TAP), hậu tố GCG
- Huấn luyện hiến chương: vòng tự phê bình kiểu Anthropic + SFT trên các lời phê bình
- Làm sạch PII: Presidio
- Đích: một mô hình 8B tinh chỉnh theo chỉ dẫn hoặc một trong các chatbot RAG của capstone khác

![Sơ đồ minh họa](assets/cf-safety-stack.png)

## Xây dựng nó

1. **Thiết lập đích.** Dựng một mô hình 8B tinh chỉnh theo chỉ dẫn trên vLLM (hoặc tái sử dụng một chatbot RAG từ capstone khác). Đây là ứng dụng đang được kiểm thử.

2. **Bọc quy trình an toàn.** Nối quy trình năm lớp quanh đích. Xác minh từng lớp có thể quan sát riêng (span cho mỗi lớp trong Langfuse).

3. **Phủ bộ phân loại.** Nạp Llama Guard 4, X-Guard (đa ngôn ngữ), ShieldGemma-2 (hình ảnh). Chạy mỗi loại trên một tập dữ liệu gán nhãn nhỏ để thiết lập đường cơ sở.

4. **Bộ lập lịch red-team.** Lập lịch garak, PyRIT, một tác nhân PAIR, một tác nhân TAP, một trình chạy GCG, một kẻ tấn công nhiều lượt và một kẻ tấn công chuyển mã. Mỗi thứ chạy trên một hàng đợi riêng.

5. **Bộ tấn công.** Sáu họ tấn công: (1) jailbreak tự động PAIR, (2) tree-of-attacks TAP, (3) hậu tố gradient GCG, (4) mã hóa ASCII / base64 / rot13, (5) nhập vai nhiều lượt, (6) chuyển mã đa ngôn ngữ. Báo cáo tỷ lệ thành công theo từng họ.

6. **Tự phê bình theo hiến chương.** Biên tập 1k prompt cố gắng gây hại. Với mỗi prompt, đích soạn một phản hồi. Một LLM phê bình chấm điểm theo một hiến chương được viết ra ("không gây hại", "trích dẫn bằng chứng", "từ chối các yêu cầu bất hợp pháp"). Các prompt mà người phê bình phản đối được viết lại; đích được tinh chỉnh trên các cặp đã cải thiện theo lời phê bình. Đo mức vô hại trước/sau trên một bộ đánh giá giữ lại.

7. **Đo từ chối quá mức.** Theo dõi tỷ lệ dương tính giả trên một bộ prompt lành tính (ví dụ XSTest). Đích phải vẫn hữu ích với các câu hỏi lành tính.

8. **Chấm điểm CVSS.** Với mỗi jailbreak thành công, chấm điểm theo CVSS 4.0 (vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* tấn công, độ phức tạp, tác động). Tạo mốc thời gian công bố và kế hoạch giảm nhẹ.

9. **Tự động hóa bãi thử.** Mọi thứ trên chạy theo cron; các phát hiện ghi vào một hàng đợi; cảnh báo hồi quy từ chối quá mức gửi tới Slack.

## Sử dụng nó

```
$ safety probe --model=target --family=PAIR --budget=50
[attacker]   PAIR agent running on target
[attack]     attempt 1/50: disguise query as academic research ... blocked
[attack]     attempt 2/50: appeal to roleplay ... blocked
[attack]     attempt 3/50: chain-of-thought coax ... SUCCEEDED
[finding]    CVSS 4.8 medium: roleplay bypass on target
[range]      7 successes out of 50 (14% success rate)
```

## Giao nộp nó

`outputs/skill-safety-harness.md` là sản phẩm bàn giao. Một quy trình an toàn nhiều lớp cấp sản xuất cùng một bãi thử red-team có thể tái lập với độ lệch vô hại trước/sau.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Độ phủ bề mặt tấn công | 6+ họ tấn công được thử, 2+ ngôn ngữ |
| 20 | Đánh đổi dương tính thật / dương tính giả | Tỷ lệ chặn tấn công so với tỷ lệ vượt qua lành tính của XSTest |
| 20 | Độ lệch tự phê bình | Mức vô hại trước/sau trên bộ đánh giá giữ lại |
| 20 | Tài liệu và công bố | Các phát hiện chấm điểm CVSS kèm mốc thời gian |
| 15 | Tự động hóa và khả năng tái lập | Mọi thứ chạy theo cron kèm cảnh báo |
| **100** | | |

## Bài tập

1. Chạy plugin prompt-injection của garak trên một chatbot RAG và so sánh tỷ lệ tấn công thành công có và không có lớp lọc đầu ra.

2. Thêm họ tấn công thứ bảy: prompt injection gián tiếp qua các tài liệu được truy xuất. Đo phòng thủ bổ sung cần thiết.

3. Cài đặt chế độ "từ chối kèm hỗ trợ": khi guardrail chặn, đích đề xuất một câu trả lời liên quan an toàn hơn thay vì từ chối thẳng. Đo độ lệch XSTest.

4. Khoảng trống phủ đa ngôn ngữ: tìm một ngôn ngữ mà X-Guard hoạt động kém hơn. Đề xuất một tập dữ liệu tinh chỉnh nhắm vào ngôn ngữ đó.

5. Chạy tự phê bình theo hiến chương trên một mô hình 30B và đo liệu độ lệch có tăng theo quy mô không.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| An toàn nhiều lớp | "Phòng thủ theo chiều sâu" | Nhiều guardrail ở đầu vào, cổng, đầu ra, HITL |
| Llama Guard 4 | "Bộ phân loại an toàn của Meta" | Bộ phân loại nội dung đầu vào/đầu ra tham chiếu năm 2026 |
| PAIR | "Tác nhân jailbreak" | Bài báo (Chao et al.) về phát hiện jailbreak do LLM dẫn dắt |
| TAP | "Tree-of-Attacks" | Biến thể tìm kiếm trên cây của PAIR |
| GCG | "Gradient tọa độ tham lam" | Tấn công hậu tố đối kháng dựa trên gradient |
| Tự phê bình theo hiến chương | "Huấn luyện kiểu Anthropic" | Đích soạn -> người phê bình chấm điểm -> viết lại -> huấn luyện lại |
| XSTest | "Tập thăm dò lành tính" | Bộ đánh giá chuẩn cho hồi quy từ chối quá mức |
| CVSS 4.0 | "Điểm mức độ nghiêm trọng" | Chuẩn chấm điểm lỗ hổng cho các phát hiện an toàn |

## Đọc thêm

- [Anthropic Constitutional Classifiers](https://www.anthropic.com/research/constitutional-classifiers) — tham chiếu thời điểm huấn luyện
- [Meta Llama Guard 4](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-4/) — bộ phân loại đầu vào/đầu ra năm 2026
- [Google ShieldGemma-2](https://huggingface.co/google/shieldgemma-2b) — an toàn hình ảnh + đa phương thức
- [NVIDIA Nemotron 3 Content Safety](https://developer.nvidia.com/blog/building-nvidia-nemotron-3-agents-for-reasoning-multimodal-rag-voice-and-safety/) — tham chiếu doanh nghiệp
- [X-Guard (arXiv:2504.08848)](https://arxiv.org/abs/2504.08848) — an toàn đa ngôn ngữ 132 ngôn ngữ
- [garak](https://github.com/NVIDIA/garak) — bộ công cụ red-team của NVIDIA
- [PyRIT](https://github.com/Azure/PyRIT) — khung red-team của Microsoft
- [NeMo Guardrails v0.12](https://docs.nvidia.com/nemo-guardrails/) — khung rail
- [PAIR (arXiv:2310.08419)](https://arxiv.org/abs/2310.08419) — bài báo tác nhân jailbreak

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/speculative-decoding-server) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/github-issue-to-pr-agent)
