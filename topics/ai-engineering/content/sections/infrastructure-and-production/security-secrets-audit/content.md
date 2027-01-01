---
schema: 1
id: security-secrets-audit
legacyId: phase-17-infrastructure-and-production/25-security-secrets-audit
title: Bảo mật — Secret, xoay vòng API key, audit log và guardrail
order: 25
numLabel: "25"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng che PII và ghi audit log)
prereq: Phase 17 · 19 (AI gateway), Phase 17 · 13 (Observability).
summary: Tập trung thông tin xác thực vào HashiCorp Vault, AWS Secrets Manager,
  Azure Key Vault hoặc kho tương đương. Loại bỏ key khỏi tệp config, tệp môi
  trường đưa lên Git và bảng tính. Ưu tiên vai trò IAM và OIDC cho CI/CD. Trong
  mẫu app → gateway → model, gateway lấy thông tin xác thực từ vault khi phục
  vụ. Xoay key ở vault rồi các app dùng key mới khi gateway làm mới, tránh sửa
  từng tệp cấu hình.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md
---

Bài gợi ý thời hạn xoay vòng tối đa 90 ngày, quét mỗi commit bằng TruffleHog, GitGuardian hoặc Gitleaks và áp zero trust qua MFA, SSO, RBAC/ABAC, token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ngắn hạn và điều kiện thiết bị. Che PII/PHI trước khi gửi model. Token hóa nhất quán giữ quan hệ giữa các lần xuất hiện cùng dữ liệu. Dùng subnet riêng và allowlist egress cho endpoint model, kho secret và dịch vụ phụ thuộc. Bài lấy sự cố Vercel năm 2026 để nhấn mạnh bảo vệ thông tin xác thực chuỗi cung ứng.



## Mục tiêu học tập

- Nêu bốn cách quản lý secret dễ gây lỗi (config trong Git, biến môi trường gắn cứng, bảng tính, key tĩnh) và cách thay.
- Giải thích gateway dùng danh tính tải công việc để lấy secret từ vault.
- Triển khai bộ che PII với cùng giá trị ánh xạ sang cùng token thay thế để giữ quan hệ.
- Giải thích bài học quản lý thông tin xác thực CI/CD từ sự cố Vercel năm 2026.

## Vấn đề

Thực tập sinh đưa `.env` có API key lên Git rồi xóa. Key vẫn nằm trong lịch sử. GitGuardian cảnh báo, nhưng đổi key phải nhắn đội, cập nhật 40 tệp config rồi chờ cửa sổ triển khai. Sau tám giờ mới đổi được một nửa dịch vụ.

Một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* chứa SSN ví dụ `123-45-6789` được chuyển đi nguyên dạng. Dù đã có BAA cho dịch vụ phù hợp, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* nội bộ còn yêu cầu che PII trước khi gửi.

Pod LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* ở EKS có thể tới mọi máy chủ Internet, kể cả đi qua DNS. Egress không giới hạn tạo kênh rò dữ liệu. Bảo mật vì vậy cần vault, che PII, lọc egress và audit làm bằng chứng.

## Khái niệm

### Vault tập trung và danh tính IAM

**Vault:** HashiCorp Vault, AWS Secrets Manager, Azure Key Vault hoặc GCP Secret Manager làm nguồn dữ liệu chuẩn.

**Vai trò IAM:** app hoặc gateway xác thực qua danh tính workload để nhận thông tin xác thực hoặc quyền đọc secret ngắn hạn.

**Mẫu AI gateway:** gateway lấy `OPENAI_API_KEY` từ vault lúc chạy. Khi xoay vòng, lượt gọi mới dùng secret mới khi cơ chế làm mới đã cập nhật. Xác định TTL cache secret và khoảng chồng lấp nếu cần để chuyển an toàn mà không tái triển khai.

### Chính sách xoay vòng tối đa 90 ngày trong ví dụ

Lập chính sách cho API key, quyền quản trị vault và thông tin CI/CD. Ưu tiên token ngắn hạn và xoay tự động, ghi lại hoạt động đổi thủ công. Mốc 90 ngày là đề xuất của bài cho secret dài hạn. Nếu nghi rò rỉ, thu hồi và cấp mới ngay theo quy trình sự cố.

### Quét secret

- **TruffleHog:** dò mẫu, entropy và các tín hiệu nhận dạng secret trong commit.
- **GitGuardian:** giải pháp thương mại với nhận dạng nhiều loại credential.
- **Gitleaks:** công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* mở có thể chạy trong CI.

Quét mỗi commit và chặn pull request khi xuất hiện secret mới. Xóa khỏi phiên bản tệp mới vẫn phải xử lý key đã lộ.

### Zero trust

- Dùng MFA cho tài khoản người dùng.
- Dùng SSO với SAML hoặc OIDC.
- Phân quyền hẹp qua RBAC (vai trò) hoặc ABAC (thuộc tính).
- Token sống ngắn, tính theo giờ trong ví dụ.
- Kiểm điều kiện thiết bị, chẳng hạn thiết bị doanh nghiệp và mã hóa đĩa.

### Che PII và PHI

Trước khi prompt rời hạ tầng:

1. Nhận dạng thực thể bằng spaCy NER, Presidio hoặc công cụ thương mại.
2. Che giá trị phát hiện. Ví dụ «SSN của tôi là 123-45-6789» thành «SSN của tôi là `[SSN_TOKEN_A3F]`».
3. Ánh xạ nhất quán trong phạm vi được phép để cùng thực thể có cùng placeholder, giúp LLM giữ quan hệ.
4. Có thể khôi phục giá trị trong phản hồi nếu có quyền và nhu cầu rõ.

Regex bắt mẫu thường gặp. NER mở rộng loại thực thể có thể phát hiện. Đo khả năng bỏ sót và che nhầm. Bảo vệ ánh xạ gốc và tránh nối định danh qua tenant.

### Guardrail đầu vào và đầu ra

Ở đầu vào, dò mẫu jailbreak đã biết, chủ đề cấm và giới hạn tốc độ theo người. Ở đầu ra, lọc mẫu thông tin xác thực hoặc email theo quy tắc dữ liệu, đồng thời dùng bộ phân loại vi phạm chính sách. Ghi sự kiện có kiểm soát để điều tra sau.

### Danh sách cho phép egress

Đặt dịch vụ LLM trong subnet riêng:

- Cho phép endpoint như `api.openai.com`, `api.anthropic.com`, vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* database và vault đã phê duyệt.
- Chặn đích ngoài danh sách.
- Dùng resolver DNS có chính sách cho phép và đo lưu lượng bất thường để giảm rò dữ liệu qua DNS.

### Nhật ký kiểm toán

Hệ audit chỉ nối thêm, có cơ chế chống sửa. Ghi mỗi lượt gọi:

- Thời gian.
- Người dùng và tenant.
- Mã băm prompt hoặc định danh bảo vệ tương ứng.
- Model và phiên bản.
- Số token.
- Chi phí.
- Mã băm phản hồi.
- Sự kiện guardrail.

Bài dùng một năm và sáu năm làm mốc thiết kế minh họa. SOC 2 không đặt một hạn lưu phổ quát cho mọi log. HIPAA có mốc sáu năm cho một số hồ sơ bắt buộc, nên chọn thời hạn log theo loại hồ sơ, phạm vi luật và hợp đồng. [Yêu cầu lưu tài liệu của HHS](https://www.hhs.gov/hipaa/for-professionals/security/laws-regulations/index.html)

Mã băm không tự làm dữ liệu thành vô danh. Hạn chế quyền xem log và chọn cách tạo định danh theo loại dữ liệu.

### Sự cố Vercel năm 2026

Bản gốc mô tả một cuộc tấn công chuỗi cung ứng và nói thông tin xác thực CI/CD làm lộ biến môi trường trên hàng nghìn lượt triển khai. Bản tin Vercel xác định điểm khởi đầu là sự cố ở công cụ AI bên thứ ba Context.ai. Vercel công bố biến môi trường chưa được đánh dấu nhạy cảm của một nhóm khách hàng bị truy cập và sau đó xác định thêm một số ít tài khoản. Bản tin không xác nhận con số hàng nghìn lượt triển khai của bài gốc. Bài học vận hành vẫn là coi quyền CI/CD và OAuth có thể chạm production, giới hạn scope, lưu thông tin xác thực ở vault hoặc dùng token ngắn hạn và xoay khi có sự cố. [Bản tin sự cố của Vercel](https://vercel.com/kb/bulletin/vercel-april-2026-security-incident)

### Số liệu cần nhớ

- Bài gợi ý ≤ 90 ngày để xoay vòng secret dài hạn; nghi lộ thì thu hồi ngay.
- Quét mỗi commit với TruffleHog, GitGuardian hoặc Gitleaks.
- Sự cố Vercel minh họa rủi ro quyền tích hợp bên thứ ba và biến môi trường.
- Mốc một năm và sáu năm trong bài là ví dụ khi lập chính sách lưu, cần quy chiếu đúng loại hồ sơ và phạm vi.

![Bốn lớp kiểm soát trên đường gọi LLM](assets/25-security-secrets-audit.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/security-secrets-audit/code/main.py) triển khai một bộ che PII mô phỏng với token hóa nhất quán và nhật ký audit chỉ nối thêm. Dùng dữ liệu thử thay cho dữ liệu cá nhân thật. Cấu hình production cần kiểm phạm vi định danh và lưu trữ kho ánh xạ.

## Đưa vào dự án

[`outputs/skill-llm-security-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/security-secrets-audit/outputs/skill-llm-security-plan.md) nhận phạm vi tuân thủ và hiện trạng, lập kế hoạch chuyển vault, che PII, lọc egress và audit.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/security-secrets-audit/code/main.py) với hai prompt giả chứa cùng SSN. Xác nhận cả hai nhận cùng placeholder trong cùng phạm vi.
2. Thiết kế egress cho vLLM trên EKS gọi OpenAI, Anthropic và Weaviate.
3. Tìm thấy key trong lịch sử Git hai năm trước. Chọn xoay key, xử lý lịch sử hoặc cả hai, và nêu lý do.
4. Audit log tăng 10 GB/ngày. Thiết kế tầng lưu nóng 30 ngày, ấm 12 tháng, lạnh sáu năm theo giả định bài. Kiểm loại dữ liệu cần giữ ở mỗi tầng.
5. Cân nhắc khôi phục giá trị thật vào kết quả LLM so với để placeholder. Khi nào đáng thêm phức tạp và quyền truy cập?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Vault | Kho secret | Quản lý thông tin xác thực tập trung |
| IAM role | Xác thực theo danh tính | Vai trò được workload nhận với thông tin xác thực ngắn hạn |
| OIDC cho CI/CD | Token do nhà cung cấp danh tính cấp | Dùng danh tính pipeline thay cho key tĩnh |
| TruffleHog, GitGuardian, Gitleaks | Bộ quét secret | Phát hiện thông tin xác thực trong commit |
| RBAC/ABAC | Kiểm soát quyền | Theo vai trò hoặc thuộc tính |
| PII scrubbing | Che dữ liệu nhận dạng | Loại hoặc ánh xạ thực thể nhạy cảm |
| Consistent tokenization | Placeholder ổn định | Cùng giá trị ánh xạ cùng token trong phạm vi đã định |
| Mesh approach | Mẫu token hóa | Giữ quan hệ ngữ nghĩa khi thay dữ liệu |
| Egress whitelist | Danh sách đích ra cho phép | Chỉ được kết nối tới đích phê duyệt |
| Audit log | Nhật ký kiểm toán | Bản ghi chỉ nối thêm, có thể kiểm chứng |

## Đọc thêm

- Các lớp bảo mật LLM nâng cao. [Doppler — Advanced LLM Security](https://www.doppler.com/blog/advanced-llm-security)
- Quản lý API key bằng tham chiếu kho secret. [Portkey — Manage LLM API keys with secret references](https://portkey.ai/blog/secret-references-ai-api-key-management/)
- Thực hành guardrail cho LLM. [Datadog — LLM Guardrails Best Practices](https://www.datadoghq.com/blog/llm-guardrails-best-practices/)
- Cách quản lý secret ở môi trường sản xuất. [JumpServer — Secrets Management Best Practices 2026](https://www.jumpserver.com/blog/secret-management-best-practices-2026)
- Công cụ phát hiện và ẩn danh PII. [Microsoft Presidio](https://github.com/microsoft/presidio)
- Tài liệu Vault. [HashiCorp Vault docs](https://developer.hashicorp.com/vault/docs)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/chaos-engineering-llm) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/compliance-frameworks)
