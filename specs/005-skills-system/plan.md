# Implementation Plan: Hệ thống skill (model tự nạp)

**Feature**: `specs/005-skills-system/spec.md` · **Branch**: `005-skills-system`
**Ngày**: 2026-12-16 · **Constitution**: `.specify/memory/constitution.md` (chưa điền) → ràng buộc thực tế là `AGENTS.md`.

## 1. Bối cảnh và phạm vi

Tiện ích đã có `custom instructions` (một chuỗi) và `shortcuts` (định dạng `SKILL.md`, chỉ người-dùng-gọi). Spec 005 mở lại hạng mục "skill model tự nạp": cho model **tự nạp hướng dẫn theo tình huống**, có phạm vi theo site, **dùng lại định dạng `SKILL.md`**, và **không** cho skill đổi danh sách tool (giữ cache prompt-prefix). Đây là nền của spec 006 (agent tự viết skill); 005 không có phần agent ghi store.

Ngoài phạm vi 005: agent tự tạo skill (006), selector/script trong skill (007/008), skill đổi tool/quyền.

## 2. Quyết định thiết kế (đã chốt)

1. **Store mới `skills` (IndexedDB), cùng định dạng `SKILL.md`**: `src/store/skills.ts` đọc/ghi qua bộ frontmatter hiện có của `shortcuts.ts`. Hai store riêng (`shortcuts`, `skills`) nhưng một định dạng, nên shortcut cũ chạy nguyên vẹn (FR-008, US3).
2. **Frontmatter mở rộng**: `name`, `description`, `user-invocable`, `disable-model-invocation`, `site-scope` (top-level, danh sách hostname chuẩn hoá phân tách bằng dấu phẩy), và `metadata.nexora` (`start-url`/`mode`/`provider`/`model`) để skill gọi được như shortcut.
3. **Khớp `site-scope` theo `siteOf` (khớp chính xác)**: dùng hàm `siteOf` sẵn có (bỏ `www.`, thêm port) rồi so bằng nhau. `[]` (rỗng) nghĩa là mọi site. Một skill có scope chỉ được **nêu và nạp** khi `siteOf(activeUrl)` thuộc scope (FR-006).
4. **Phần luôn-hiện = tên + mô tả + scope** của skill **đang bật và model-nạp** khớp site; **thân KHÔNG** vào prompt (FR-003). Hạn mức: **20 skill** và **6.000 ký tự** tổng; **mô tả cắt ở 200 ký tự**; vượt hạn mức thì **nêu rõ phần bị lược** (FR-011).
5. **Một tool `skills` cho agent**, hai action: `list` (skill khớp site hiện tại, có `query` tuỳ chọn) và `load` (`name`); thân chỉ vào context khi `load`, **cắt ở 20.000 ký tự** và nêu rõ (FR-004, FR-011). Tool **không** đổi danh sách tool của run (FR-005).
6. **Thân skill là hướng dẫn, không phải nội dung trang** (FR-010): trả trong khối `<skill name="…">…</skill>`, ngang mức custom instructions, và nói rõ trong prompt. Thêm `skill` vào `AGENT_LABELS` để trang không thể mạo danh.
7. **Mặc định skill mới: vừa người-dùng-gọi vừa model-nạp** (`user-invocable: true`, `disable-model-invocation: false`).
8. **`/` gộp skill người-dùng-gọi**: launcher của panel hiển thị shortcut + skill `enabled && userInvocable` (ánh xạ sang cùng hình dạng `SavedShortcut`, `text = body`), nên gõ `/` chạy skill như shortcut (US3 AS2). Settings → Shortcuts không đổi.
9. **Skill chỉ là văn xuôi**: schema từ chối `site-scope` chứa selector/ký tự lạ; không mang code (FR-013).
10. **Nguồn (`source`)**: `user` | `agent`; 005 chỉ tạo `user`, nhưng UI hiển thị nhãn nguồn và 006 sẽ dùng `agent` (FR-007).

## 3. Kiến trúc

- `src/store/db.ts` — `NanoDB` thêm `skills`; `DB_VERSION = 2`; `upgrade` thêm store khi `oldVersion < 2`.
- `src/store/types.ts` — `SkillSource`, `StoredSkill` (bản ghi thô).
- `src/store/shortcuts.ts` — **xuất** các primitive dùng chung của định dạng: `scalar`, `str`, `parseFrontmatter` (bọc regex + `parseYaml`), kiểu `Yaml`. Hành vi `parseSkillMd`/`toSkillMd` không đổi.
- `src/store/skills.ts` (**mới**) — `Skill`, `SavedSkill`; `toSkillMd`/`parseSkillMd` (mở rộng); `checkSkill`; CRUD `listSkills`/`saveSkill`/`deleteSkill`/`setSkillEnabled`/`setSkillModelInvocable` (**mở rộng cho UI**); `onSkillsChanged`/broadcast; hàm thuần `skillMatchesSite`, `skillSummary` + hằng hạn mức (`SKILLS_MAX`, `SUMMARY_CHARS_MAX`, `DESCRIPTION_CUT`, `BODY_CUT`), `summarizeSkills` (áp hạn mức + nêu rõ phần lược).
- `src/agent/skills.ts` (**mới**) — `SKILLS_TOOL` (`AgentTool`, `source: 'agent'`, `group: 'working'`); hàm thuần `skillsSection` (khối `## Skills` cho prompt), `skillBodyBlock` (khối `<skill>`).
- `src/agent/prompt.ts` — `PromptOptions.skills` (mảng summary) → mục `## Skills`; thêm một dòng trong `CONTRACT` nói `<skill>` là hướng dẫn.
- `src/agent/tools.ts` — thêm `SKILLS_TOOL` vào `allTools`.
- `src/extension/agent-session.ts` — thêm `'skill'` vào `AGENT_LABELS`.
- `src/extension/run-manager.ts` — `agentTool` xử lý `skills` (`list`/`load`): lấy site tab đang hoạt động từ session, đọc store, lọc theo site, cắt thân; truyền summary skill + site vào `agentSystemPrompt` ở `#launch` và `#compact`.
- `src/ui/skills.tsx` (**mới**) — `useSkills`, `useLauncherShortcuts` (shortcut + skill người-dùng-gọi).
- `src/options/App.tsx` — nav `skills`.
- `src/options/SkillsSection.tsx` (**mới**) — liệt kê/tạo/sửa/xoá/bật-tắt; nhãn nguồn; cờ model-nạp và người-dùng-gọi; `site-scope`.
- `src/side-panel/App.tsx` — dùng `useLauncherShortcuts`.
- `src/ui/locales/{en,zh_CN,zh_TW}.json` — chuỗi mới (FR-012).

## 4. Hạn mức mặc định (chốt)

- Luôn-hiện: tối đa **20** skill; tổng **6.000** ký tự; phần lược nêu rõ.
- Mô tả trong tóm tắt: cắt ở **200** ký tự (lưu tối đa `DESCRIPTION_MAX` = 1024).
- Tên: `NAME_MAX` = 64, `^[a-z0-9]+(-[a-z0-9]+)*$` (dùng lại của shortcuts).
- Thân skill nạp: cắt ở **20.000** ký tự.
- `site-scope`: mỗi hostname ≤ 253 ký tự, tối đa 20 hostname.

## 5. Kiểm thử

- **Unit store**: `src/store/__tests__/skills.test.ts` — vòng lặp `toSkillMd`/`parseSkillMd`, cờ, `site-scope`, `checkSkill`, khớp site, `summarizeSkills` cắt theo hạn mức và nêu rõ.
- **Unit agent**: `src/agent/__tests__/skills.test.ts` — `## Skills` chỉ có khi có skill; tên+mô tả (KHÔNG thân); `skillBodyBlock`; `SKILLS_TOOL` có trong `toolsForRun`.
- **Req/res**: cập nhật `src/agent/__tests__/request.test.ts` nếu cần (mục Skills không xuất hiện khi rỗng).
- **Trình duyệt**: `src/background/checks/panel-skills.ts` — tạo skill, thấy trong Settings → Skills, `/` gộp skill người-dùng-gọi; đăng ký ở `checks/index.ts`.
- **Scenario**: `src/background/scenarios/set-s.ts` — model kịch bản gọi `skills list` rồi `skills load`, xác nhận thân vào context đúng lúc và site-scope lọc đúng; đăng ký ở `scenarios/index.ts`.
- `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`, `pnpm autorun panel-skills,diagnostics`.

## 6. Rủi ro và cách xử lý

- **Cache prompt**: mục `## Skills` cố định trong một run (site tính ở đầu run); thay đổi theo site lấy từ kết quả tool `skills list` (không đổi prompt). Không đổi danh sách tool → prefix ổn định.
- **Trôi site giữa run**: prompt dùng site lúc bắt đầu; tool `list` dùng site hiện tại — ghi rõ trong docs.
- **Trùng định dạng**: 005 chỉ mở rộng frontmatter, không đổi chữ ký `parseSkillMd`/`toSkillMd` cũ; test shortcuts hiện có phải còn xanh.
- **Nạp skill đã xoá giữa run**: `load` trả lỗi có kiểu `NOT_FOUND`, không lỗi thầm (spec edge case).
- **Trùng tên**: `checkSkill` từ chối tên đã dùng; không tự ghi đè.
- **Migration DB**: tăng version lên 2; test store dùng `fake-indexeddb` mở version mới.

## 7. Tài liệu phải cập nhật

`docs/features/skills.md` (mới; mô tả format, scope, hạn mức, tool), `docs/out-of-scope.md` (bỏ "skills mà model tự nạp"), `AGENTS.md` (Scope, Structure, ràng buộc "skill không đổi danh sách tool").
