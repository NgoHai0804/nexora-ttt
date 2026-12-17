# Contract: Skill kèm sẵn (`builtin`) và seed

Bề mặt giao tiếp mà 012 thêm/đổi. Không có API mạng; đây là **hợp đồng dữ liệu** giữa store, prompt và Settings.

## 1. `ensureBuiltinSkills()` — `src/store/skills.ts`

```
ensureBuiltinSkills(): Promise<{ seeded: string[] }>
```

- Đọc toàn bộ `skills`; với mỗi mục kèm sẵn trong `src/store/default-skills.ts`:
  - nếu **chưa có** `StoredSkill` nào cùng `name` → ghi một mục với `text = skillToMd(skill)`, `source = 'builtin'`, `enabled = true`, `pinned = false`, `updatedAt = now`.
  - nếu **đã có** cùng `name` (bất kỳ `source` nào) → **không** ghi, **không** sửa.
- **Idempotent**: gọi nhiều lần chỉ gieo các tên còn thiếu; không nhân đôi.
- Trả về danh sách tên **vừa gieo** (rỗng nếu đã đủ).
- **Không** ném lỗi khi store đọc/ghi hỏng ở mức có thể chịu được: bỏ qua và để luồng chạy tiếp (nêu ở test), nhưng lỗi lập trình phải nổi.

## 2. Nội dung `SKILL.md` kèm sẵn (`src/store/default-skills.ts`)

Mỗi mục là một `Skill` (xem `data-model.md`):

| name | siteScope | userInvocable | modelInvocable | nguồn nội dung | bắt buộc trong `body` |
|---|---|---|---|---|---|
| `google-sheets-read` | `['docs.google.com']` | true | true | cắt từ `google-sheets-agent-skill.md`/`-v2.md` (§đọc) | dấu hiệu editor Sheets, đọc **một lần** bằng `gviz`/`htmlview`, đếm/`tq=`, bẫy (`edit#sheet=`→`gid=0`, gviz gộp/drop cột), **kiểm ngữ cảnh trang**, **"Tình huống dừng"** |
| `google-sheets-write` | `['docs.google.com']` | true | true | cắt từ cùng nguồn (§ghi) | **Name box** → `type` → commit → **đọc lại** (giá trị/công thức), phím bulk (`Ctrl+D`/`Ctrl+R`), bằng chứng hoàn tất, **"Tình huống dừng"** |
| `google-sheets-advanced` | `['docs.google.com']` | true | true | **gộp** `google-sheets-native-objects.md` + `google-sheets-pivot-slicer-conditional-formatting.md` (trùng nhau) | pivot/slicer/conditional formatting; bẫy (`&gt;`, `Apply to pivot tables`), bằng chứng đọc lại, **"Tình huống dừng"** |
| `google-colab` | `['colab.research.google.com']` | true | true | mới | dấu hiệu editor Colab, nhận cell theo tiêu đề/nội dung lân cận, xác nhận focus editor, bằng chứng (output/trạng thái **của chính cell** mới), phân biệt output cũ, runtime ngắt, **"Tình huống dừng"** |

Ràng buộc chung:

- Mỗi `body` ≤ `BODY_CUT` (20.000) **còn biên** — bản cũ 33.604/20.011 ký tự vượt trần nên **không** dùng nguyên văn.
- Mỗi `body` kết thúc bằng mục **"Tình huống dừng"** (FR-09).
- `skillToMd`/`skillFromMd` phải **round-trip** **bốn** mục này (test).

## 3. Nhãn nguồn ở Settings

- Khoá i18n mới: `skill.sourceBuiltin`, có ở **cả bốn** catalogue (`en`, `zh_CN`, `zh_TW`, `vi`) như `skill.sourceUser`/`skill.sourceAgent`.
- Chỗ render: `src/options/SkillsSection.tsx` và `src/ui/skills.tsx` — ánh xạ `builtin → t('skill.sourceBuiltin')`; nhãn **khác** `user`/`agent`.
- `src/ui/__tests__/catalogues.test.ts` phải liệt kê `skill.sourceBuiltin` để giữ bốn catalogue bằng nhau.

## 4. Bất biến

- Skill kèm sẵn **chỉ là hướng dẫn**: không đổi tool/quyền, không chạy script, vẫn chịu `summarizeSkills`/`BODY_CUT`.
- `source = 'builtin'` **không** tự bật lại nếu người dùng đã **tắt** một skill kèm sẵn (tắt = đặt `enabled = false`; seed không có quyền bật lại vì không ghi đè khi tên đã tồn tại).
