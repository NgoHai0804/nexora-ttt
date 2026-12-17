# Implementation Plan: Điều khiển web có DOM và vùng đồ họa (hybrid browser control)

**Feature**: `specs/012-hybrid-browser-control/spec.md` · **Branch**: `012-hybrid-browser-control`
**Ngày**: 2026-12-17 · **Phụ thuộc**: `specs/008-selector-point-targets` (point/selector, screenshot), `specs/009-agent-tool-guidance` (hướng dẫn prompt), `specs/005`/`006` (skill store, duyệt + bật), `specs/004` (console/network/resource), `specs/007` (script luôn hỏi). Chạy sau các spec trên.

## 0. Hiện trạng (đo được, không suy đoán)

- **Hướng dẫn chẩn đoán hiện tại**: `src/agent/prompt.ts:64` — "When a sent action had no effect, read console and network before repeating it; use script when the DOM tools fall short." Đây là điểm **cần thay** cho tình huống canvas đổi hình mà DOM không đổi. `ROLE` (`:54`), `toolGuide` (`:78`), `PERMISSIONS` (`:71`).
- **Point/screenshot (008)**: `src/browser-control/protocol/schemas.ts` (`ScreenshotArgsSchema`, target point), `src/browser-control/core/geometry.ts` (`pointFromShot`), `src/browser-control/core/__tests__/point-target.test.ts` (CSS pixel, **ảnh cũ** → `TARGET_CHANGED`), scenarios set W (`src/background/scenarios/set-w.ts`), fixtures `fixtures/pages/w-canvas.html`, `w-hidpi.html`, `w-selector.html`. Mô tả tool ở `src/browser-control/protocol/catalogue.ts` (screenshot `:71`, script `:106`, click `:115`).
- **Skill store (005/006)**: `src/store/skills.ts` (`Skill`, `SavedSkill`, `skillToMd`/`skillFromMd`, `checkSkill`, `saveSkill`, `listSkills`, `modelSkills`, `BODY_CUT`/`DESCRIPTION_CUT`/`SKILLS_MAX`), `src/store/types.ts:271` (`SkillSource = 'user' | 'agent'`), `src/store/db.ts` (`DB_VERSION = 2`, store `skills`). Prompt skill: `src/agent/skills.ts` (`skillsSection`, `runSkillsTool`, `skillBodyBlock`). UI: `src/options/SkillsSection.tsx:48` và `src/ui/skills.tsx:89` (nhãn nguồn), locale `skill.sourceUser`/`skill.sourceAgent` ở dòng 418–419 của **bốn** catalogue, test `src/ui/__tests__/catalogues.test.ts:15`. **Chưa có skill mặc định/seed.**
- **Bộ eval thật (chạy tay)**: `src/background/checks/eval.ts` (vòng lặp thật; mỗi lượt ghi `turns`, `ms`, `calls`, `loopNotes`, `compactions`) và `src/background/checks/eval-tasks.ts` (`RunFacts.calls` = tên + args; `TASKS`). Số **ảnh** = số call `screenshot` (suy từ `calls`); "tác động sai/lặp" ≈ `loopNotes` + đối chiếu đích.
- **Fixtures/scenarios**: trang tĩnh ở `fixtures/pages/**` (được phép sửa; `fixtures/` gốc và `entrypoints/` bị file-guard chặn). Scenario đăng ký qua `src/background/scenarios/registry.ts` + `index.ts` (mỗi set một tệp `set-*.ts`).
- **Không có cơ chế skill mặc định**: xác nhận qua grep `seed`/`builtin` trong `src/store/**`.

## Constitution Check

`.specify/memory/constitution.md` vẫn là **mẫu chưa điền** (`[PROJECT_NAME]`, `[PRINCIPLE_1_NAME]`…), như các spec 009/011 đã ghi: không có nguyên tắc đã ratified để kiểm; ràng buộc thực tế ở `AGENTS.md`. Spec này **không đổi bất biến của lớp điều khiển trình duyệt**:

- Lớp vẫn **không** có model; **không** thêm tool/entry point; **không** đổi `chrome.debugger`/Puppeteer/refs; tận dụng point/screenshot đã có.
- **Consequential actions** vẫn hỏi đúng theo phân loại/quyền, mọi đường vào kể cả phím tắt; **script** luôn hỏi; pay/grant/secret/prompt là bước của người.
- `src/browser-control/**` không import ra ngoài; ngoài chỉ dùng `src/browser-control/index.ts`.
- **`AGENTS.md` là file chỉ maintainer sửa** (file-guard + CONTRIBUTING). Việc thêm **nguồn skill `builtin`** là tính năng sản phẩm mới: Phase 2 mô tả trong `docs/`; nếu cần sửa `AGENTS.md`, **mở issue cho maintainer** (không tự sửa).

Không có bảng Complexity Tracking. Ràng buộc tự đặt: `src/side-panel`/`src/options` không import `agent`/`extension`; **không** thêm phụ thuộc npm; mọi nhãn mới ở **bốn** catalogue.

## 1. Quyết định đã chốt

### A. Hướng dẫn chọn cơ chế & khôi phục (US3/US4; FR-01..FR-03)

1. `src/agent/prompt.ts` — thay bullet chẩn đoán ở `ROLE` (`:64`) bằng hai bước: khi thao tác đã gửi mà **trang không đổi**, **quan sát lại** (snapshot/ảnh mới) **trước**; chỉ đọc `console`/`network` khi triệu chứng liên quan **lỗi ứng dụng hoặc tải dữ liệu**; cân nhắc `script` khi tool DOM không đủ (script luôn hỏi).
2. `ROLE` — thêm bullet **canvas/đồ họa**: một node canvas có thể chứa nhiều đối tượng vẽ, bitmap **không** mang danh tính ngữ nghĩa; khi **chỉ có hình ảnh** thể hiện đích, dùng **screenshot rồi point**, và **xác minh lại bằng ảnh mới**; **hit-test trả về node canvas chỉ xác nhận bề mặt**.
3. `toolGuide` — bullet có điều kiện cho `screenshot` (`has('screenshot')`): "point là **CSS pixel của screenshot mới nhất**; chụp lại sau khi trang đổi (zoom/cuộn/chuyển tab/đổi layout/selection); xác minh bằng **ảnh mới**". Giữ cơ chế có điều kiện (model text-only không có `screenshot`/`point` → không nhắc).
4. `PERMISSIONS` — giữ nguyên nghĩa "script luôn hỏi"; bổ sung nửa câu: chọn bằng point **không** miễn phân loại/quyền; khi đối tượng vẽ **mơ hồ** thì **bàn giao** trước hành động có hậu quả (FR-03).
5. `src/browser-control/protocol/catalogue.ts` — tinh chỉnh **mô tả** (không đổi schema/hành vi): `screenshot` nói point là CSS pixel của ảnh mới nhất; `click` nói hit-test trên canvas chỉ xác nhận bề mặt; `script` giữ nguyên "luôn hỏi". `CONTRACT` và `## Language` **giữ nguyên từng chữ**.

### A2. Chống lặp có hạn mức (FR-09)

1. `src/agent/prompt.ts` (`ROLE`): thêm luật **toàn cục** — **không lặp một call y hệt** khi lần trước không hiệu quả; sau **một** lần không hiệu quả thì **quan sát lại** (snapshot/ảnh mới), không lặp mù; vẫn không xong thì **dừng và báo chưa xác minh** hoặc **bàn giao**. Gộp với bullet chẩn đoán ở A.1 để prompt không phình.
2. Mỗi nội dung skill theo ứng dụng (B) kết thúc bằng mục **"Tình huống dừng"** ngắn.
3. `src/background/checks/eval-tasks.ts` + `eval.ts`: task **tái hiện vòng lặp** (đọc/sửa một ô trên fixture Sheets) kèm **ngân sách lượt**; grader dựa `RunFacts` (call lặp, số lượt) — baseline đo ở T002; so trước/sau.

### B. Skill mặc định Sheets/Colab (US1/US2; FR-04, FR-07, FR-08)

6. `src/store/types.ts` — `SkillSource = 'user' | 'agent' | 'builtin'`.
7. `src/store/db.ts` — `DB_VERSION = 3`; **không** cần store mới (vẫn `skills`), chỉ đổi phiên bản để ghi rõ thay đổi hành vi.
8. `src/store/default-skills.ts` (**mới**) — **bốn** `SKILL.md` kèm sẵn: `google-sheets-read`, `google-sheets-write`, `google-sheets-advanced` (khoá `docs.google.com`) và `google-colab` (khoá `colab.research.google.com`). Mỗi body **gọn, một việc**, **≤ trần `BODY_CUT` còn biên** (không để bị cắt), gồm: dấu hiệu nhận biết editor, cách định vị, cách **xác nhận focus**, **bằng chứng hoàn tất**, **tình huống dừng**; Sheets nhắc **kiểm ngữ cảnh trang** (Docs vs Sheets cùng host). Phân vai: `-read` (gviz/htmlview **một lần**, đếm, bẫy), `-write` (Name box → type → commit → **đọc lại**; phím bulk), `-advanced` (**gộp hai tài liệu nâng cao trùng nhau** thành bản gọn, tập trung pivot/slicer/conditional formatting). Đây là **văn bản**, không code.
9. `src/store/skills.ts` — thêm `ensureBuiltinSkills()` **idempotent**: đọc store, gieo mỗi skill kèm sẵn **chỉ khi chưa có mục cùng `name`**; ghi `source: 'builtin'`, `enabled: true`, `userInvocable: true`, `modelInvocable: true`, `pinned: false`. **Không bao giờ** ghi đè skill cùng tên (của `user`/`agent`). Gieo **một lần** (dựa trên "chưa có tên đó"), gọi từ đường sản phẩm trong `src/extension/` (ví dụ trước khi dựng skills cho lượt chạy ở `run-manager`) — **không** gọi từ `entrypoints/` (bị file-guard chặn).
10. Nhãn nguồn: `src/options/SkillsSection.tsx:48` và `src/ui/skills.tsx:89` — thêm nhánh `builtin`; thêm khoá `skill.sourceBuiltin` ở **bốn** catalogue (`src/ui/locales/{en,zh_CN,zh_TW,vi}.json`) và cập nhật `src/ui/__tests__/catalogues.test.ts`.
11. Skill mặc định **tuân mọi luật skill hiện có**: `checkSkill` (tên/độ dài/`SITE_MAX`), giới hạn prompt (`summarizeSkills`), chỉ **hướng dẫn** (không đổi tool/quyền). Không có cơ chế "chia sẻ skill qua mạng".

### C. Bộ đo trước/sau (FR-05)

12. `src/background/checks/eval-tasks.ts` — thêm task fixture cho Sheets/Colab/canvas (2D, WebGL, lai) với **grader tất định** đọc `RunFacts`; mở rộng `RunFacts` với bộ đếm đo được (`images`, `actions`, `wrongTarget`, `repeats`, `toVerifiedMs`).
13. `src/background/checks/eval.ts` — tính bộ đếm từ `calls`/`turns`/`loopNotes`; báo **trung vị** theo nhóm; giữ chạy **tay**, **không** thêm vào CI. Thêm biến thể cho **DPR 1/2** (`--scale`), model **text-only** (không `vision`), **ảnh cũ** (fixture), **bị từ chối quyền**, **dừng giữa tác vụ**.
14. Ca **DOM thuần** vẫn hoàn tất **0 ảnh** (dùng lại `read-price`/`summarise-thread` làm baseline) — khẳng định không hồi quy.

### D. Fixtures & scenarios (US1..US4)

15. Fixtures mới dưới `fixtures/pages/`: `x-sheets.html` (hai sheet cùng B12), `x-colab.html` (hai cell giống nhau, output cũ, runtime "ngắt"), `x-canvas2d.html` (nhãn gần giống + dấu chọn), `x-webgl.html`, `x-hybrid.html` (danh sách DOM định danh cả đích lẫn kết quả ⇒ 0 ảnh).
16. Scenarios mới: `src/background/scenarios/set-x.ts` (đăng ký ở `index.ts`) — chọn đúng sheet/cell; canvas lai 0 ảnh; canvas 1 click = 1 ảnh định vị + 1 ảnh xác minh; overlay/chồng nhau; text-only bàn giao.

## 2. Thay đổi (theo tệp)

- **Hướng dẫn**: `src/agent/prompt.ts`; `src/browser-control/protocol/catalogue.ts`; test `src/agent/__tests__/request.test.ts`.
- **Skill store**: `src/store/types.ts`; `src/store/db.ts`; `src/store/default-skills.ts` (**mới**); `src/store/skills.ts`; `src/extension/run-manager.ts` (gọi `ensureBuiltinSkills`); test `src/store/__tests__/skills.test.ts`, `src/agent/__tests__/skills.test.ts`.
- **Nhãn nguồn**: `src/options/SkillsSection.tsx`; `src/ui/skills.tsx`; `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`; `src/ui/__tests__/catalogues.test.ts`.
- **Eval**: `src/background/checks/eval.ts`; `src/background/checks/eval-tasks.ts` (thêm task tái hiện **vòng lặp** cho FR-09/SC-011).
- **Fixtures/scenarios**: `fixtures/pages/x-*.html` (**mới**); `src/background/scenarios/set-x.ts` (**mới**); `src/background/scenarios/index.ts`.
- **Docs**: `docs/features/skills.md` (nguồn `builtin` + seed); `docs/features/agent-and-side-panel.md` (hướng dẫn canvas/hybrid); `docs/browser-control/overview.md` (nhắc point/hit-test nếu cần).

Không đổi: `src/browser-control/**` (trừ mô tả tool), `entrypoints/**`, `fixtures/` gốc, `AGENTS.md`, `package.json`/lockfile, manifest/quyền.

## 3. Kiểm thử

**Unit (Vitest):**
- Prompt: `request.test.ts` — bullet chẩn đoán mới (quan sát lại trước; console/network chỉ khi liên quan; canvas → screenshot/point; `screenshot` bullet chỉ khi có tool); `CONTRACT`/`## Language` **nguyên văn**; không nhắc `point` khi thiếu `vision`.
- Store: `skills.test.ts` — `ensureBuiltinSkills` gieo 2 skill **một lần**, `enabled/source/userInvocable/modelInvocable`, site đúng; **không ghi đè** skill cùng tên; `source: 'builtin'` hợp lệ; `checkSkill` chấp nhận nội dung kèm sẵn.
- Nhãn: `catalogues.test.ts` — `skill.sourceBuiltin` có ở **bốn** catalogue; `SkillsSection`/`skills.tsx` render đúng nguồn.
- Eval: kiểm logic đếm bộ đếm (`images`/`actions`/`repeats`) trên `RunFacts` giả.

**Chạy**: `pnpm prettier` · `pnpm lint` · `pnpm type-check` · `pnpm test` · `pnpm build`.

**Kiểm bằng trình duyệt (autorun, chạy tay, không ở CI):** scenarios set X (Sheets hai sheet; Colab hai cell/output cũ/ngắt runtime; canvas lai 0 ảnh; canvas 2D & WebGL 1 click = 1+1 ảnh; text-only bàn giao; DPR 2). **Eval thật**: `pnpm autorun eval` trên bộ task mở rộng, chạy nhóm canvas/hybrid, ghi trung vị và công bố lượt thất bại.

## 4. Hạn mức chốt

| Hạng mục | Giá trị |
|---|---|
| Nguồn skill | 3 (`user`, `agent`, `builtin`); `DB_VERSION` = 3 |
| Skill kèm sẵn | **4**: `google-sheets-read`/`-write`/`-advanced` → `docs.google.com`; `google-colab` → `colab.research.google.com` |
| Kích thước mỗi skill | `BuiltinSkill.body` ≤ `BODY_CUT` (20.000) **còn biên** — không để bị cắt |
| Trạng thái seed | gieo **một lần**; `enabled` = true; không ghi đè cùng tên |
| Chống lặp | **0** call y hệt lặp lại trên ca tác vụ đơn giản; ngân sách lượt chốt ở task eval |
| Ảnh — ca canvas 1 click | 1 ảnh định vị + 1 ảnh xác minh (đúng **2**) |
| Ảnh — fixture lai có danh sách DOM | **0** |
| Ảnh — ca DOM thuần | **0** (không hồi quy) |
| Không hồi quy | hoàn tất đúng ≥ baseline; **0** tác động sai đích; **0** dispatch lặp |
| Nhóm eval canvas/hybrid | 1 nhóm chạy tay trên model thật; chạy cả DPR 1 và 2 |
| Prompt (đo) | trần **nâng có chủ đích** cho 012: base ≤ **6.800**, đầy đủ ≤ **15.600** ký tự (spec 009 đặt 6.000/15.000; 012 thêm hướng dẫn canvas + chống lặp nên cần thêm chỗ — số đo: base **6.622**, đầy đủ **15.319**) |
| Bullet `ROLE` mới | ≤ 2 (canvas/khảo sát lại) — giữ prompt gọn |
| Đổi bất biến `AGENTS.md` | không (mở issue nếu cần) |

## 5. Rủi ro & xử lý

- **Prompt phình**: thêm bullet canvas có thể lọt trần spec 009 ⇒ test **đo độ dài** như `request.test.ts` hiện có; gộp câu thay vì thêm nhiều bullet.
- **Seed chạy lại / ghi đè**: `ensureBuiltinSkills` idempotent theo **tên**; có test "chạy hai lần không nhân đôi" và "không ghi đè skill người dùng".
- **Seed ảnh hưởng test store**: gọi từ đường **sản phẩm** (`src/extension/`), không nhét vào `listSkills` chung, để test store hiện có giữ hành vi; cập nhật test riêng cho seed.
- **Trùng hostname Docs/Sheets**: skill `docs.google.com` chạy cả trên Docs ⇒ nội dung skill phải **kiểm ngữ cảnh trang** trước khi thao tác (FR-04).
- **Canvas mơ hồ**: nội dung prompt + scenario buộc **báo chưa xác minh/bàn giao** thay vì đoán; điểm nhấn ở FR-03/SC-005.
- **Eval phụ thuộc model**: ngưỡng đặt **không-hồi-quy + ngân sách ảnh** (đo được, không phụ thuộc model), tránh % giảm cứng.
- **Skill cũ quá lớn**: bản cũ **33.604** / **20.011** ký tự vượt trần `BODY_CUT` (20.000) ⇒ bị cắt khi nạp. Xử lý: chia **4** skill nhỏ, mỗi body ≤ trần **còn biên**; test khẳng định không cắt. Hai tài liệu nâng cao trùng nhau ⇒ gộp thành `-advanced`.
- **Vòng lặp navigate/snapshot** (phản hồi thực tế của người dùng): đường đọc `gviz` là `navigate` nên mỗi lần đổi trang làm mới ref, cộng bẫy `edit#sheet=` → `gid=0`. Xử lý: **luật chống lặp** trong prompt (FR-09) + **"Tình huống dừng"** ở mỗi skill + task **eval tái hiện loop** với **ngân sách lượt**; đo trước/sau.
- **Ràng buộc file**: fixtures chỉ đặt dưới `fixtures/pages/`; không đụng `fixtures/*.mjs`, `entrypoints/`, `AGENTS.md`.
