# Data Model: Điều khiển web có DOM và vùng đồ họa (012)

Chỉ liệt kê thực thể **mới/đổi** và **ràng buộc** của chúng. Nguồn chuẩn cho ràng buộc field là tệp này; task phải **trích dẫn** `data-model.md` + `Entity.field`.

## Entity: `BuiltinSkill` (nội dung kèm sẵn)

Một hằng số định nghĩa trong `src/store/default-skills.ts`, chuyển thành `StoredSkill` khi gieo.

| Field | Kiểu | Ràng buộc | Nguồn |
|---|---|---|---|
| `name` | string | khớp `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 64 ký tự; không đụng tên dành riêng (`new`, `compact`) | `src/store/skills.ts` (`NAME`, `NAME_MAX`) |
| `description` | string | ≤ `DESCRIPTION_MAX`, gọn một dòng | `src/store/shortcuts.ts` |
| `body` | string | ≤ `BODY_CUT` (20.000) khi nạp; là **văn bản**, không code | `src/store/skills.ts` (`BODY_CUT`) |
| `siteScope` | string[] | 1..`SITE_MAX` (20) hostname đã chuẩn hoá qua `siteOf`/`normalizeSite` | `src/store/skills.ts` (`SITE_MAX`, `normalizeSite`) |
| `userInvocable` | boolean | `true` cho kèm sẵn | — |
| `modelInvocable` | boolean | `true` cho kèm sẵn | — |

Bốn mục kèm sẵn (ràng buộc cụ thể):

| `BuiltinSkill.name` | `BuiltinSkill.siteScope` | Vai trò |
|---|---|---|
| `google-sheets-read` | `['docs.google.com']` | đọc (gviz/htmlview **một lần**, đếm, bẫy) |
| `google-sheets-write` | `['docs.google.com']` | ghi (Name box → type → commit → **đọc lại**; phím bulk) |
| `google-sheets-advanced` | `['docs.google.com']` | pivot/slicer/conditional formatting (**gộp hai tài liệu trùng**) |
| `google-colab` | `['colab.research.google.com']` | cell Colab, output cũ, runtime ngắt |

Ràng buộc nội dung mỗi `BuiltinSkill.body` (mọi mục):

- **Kích thước**: `BuiltinSkill.body` ≤ `BODY_CUT` (20.000) **còn biên** để **không** bị cắt ở `cutText`.
- Phải có: **dấu hiệu nhận biết editor**, **cách định vị**, **cách xác nhận focus**, **bằng chứng hoàn tất**, và **"Tình huống dừng"** (khi nào bỏ / báo chưa xác minh / bàn giao) — FR-04, FR-09.
- Skill Sheets phải nhắc **kiểm ngữ cảnh trang** (Docs và Sheets cùng `docs.google.com`).

**Luật chống lặp** (FR-09) không phải một field mà là **văn bản prompt** (`ROLE`), nêu: không lặp call y hệt; sau một lần không hiệu quả thì quan sát lại; vẫn không xong thì dừng/báo chưa xác minh.

## Entity: `StoredSkill` (đổi)

| Field | Kiểu | Ràng buộc | Thay đổi |
|---|---|---|---|
| `source` | `SkillSource` | enum `'user' \| 'agent' \| 'builtin'` | **thêm** `'builtin'` (`src/store/types.ts`) |
| `enabled` | boolean | kèm sẵn: `true`; agent mới: `false` | không đổi luật |
| `id`, `text`, `pinned`, `updatedAt` | — | không đổi | — |

`DB_VERSION` 2 → 3 (`src/store/db.ts`) để ghi rõ thay đổi hành vi; **không** thêm object store.

## Entity: `EvalMetric` (bổ sung cho `RunFacts`)

| Field | Kiểu | Ràng buộc/định nghĩa | Nguồn |
|---|---|---|---|
| `images` | integer ≥ 0 | số call `screenshot` trong `RunFacts.calls` | `src/background/checks/eval-tasks.ts` |
| `actions` | integer ≥ 0 | số call hành động (không phải `done`) | `eval.ts` (`actions`) |
| `wrongTarget` | integer ≥ 0 | số lần đích sai (grader theo task) | mới |
| `repeats` | integer ≥ 0 | số cảnh báo lặp/lượt thừa (`loopNotes`) | `eval.ts` |
| `toVerifiedMs` | integer ≥ 0 | thời gian đến call xác minh cuối (ms) | mới |

## Quan hệ

- `BuiltinSkill` → (gieo) → `StoredSkill` 1:1 theo `name`; gieo **chỉ khi** chưa có `StoredSkill` cùng `name` (không ghi đè `user`/`agent`).
- `StoredSkill(source='builtin')` → hiển thị ở Settings → Skills qua nhãn `skill.sourceBuiltin`.
- `EvalTask` (canvas/hybrid) → `RunFacts` → `EvalMetric` cho báo cáo trước/sau.
