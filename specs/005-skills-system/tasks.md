# Tasks: Hệ thống skill (model tự nạp)

**Spec**: `spec.md` · **Plan**: `plan.md` · **Branch**: `005-skills-system`

## Phase 1 — Store và định dạng

- [x] T1.1 `store/types.ts`: thêm `SkillSource`, `StoredSkill`.
- [x] T1.2 `store/db.ts`: `NanoDB` thêm `skills`; `DB_VERSION = 2`; nhánh `oldVersion < 2`.
- [x] T1.3 `store/shortcuts.ts`: xuất `scalar`, `str`, `parseFrontmatter`, kiểu `Yaml` (không đổi hành vi cũ).
- [x] T1.4 `store/skills.ts`: `Skill`/`SavedSkill`, `skillToMd`, `skillFromMd`, `checkSkill`, CRUD, broadcast, `skillMatchesSite`, hằng hạn mức, `summarizeSkills`.

## Phase 2 — Agent

- [x] T2.1 `agent/skills.ts`: `SKILLS_TOOL`, `skillsSection`, `skillBodyBlock`, `runSkillsTool`.
- [x] T2.2 `agent/tools.ts`: thêm `SKILLS_TOOL` vào `allTools`; `kindOf('skills') = 'read'`.
- [x] T2.3 `agent/prompt.ts`: `PromptOptions.skills` + mục `## Skills` + dòng `CONTRACT`.
- [x] T2.4 `extension/agent-session.ts`: thêm `'skill'` vào `AGENT_LABELS`.
- [x] T2.5 `extension/run-manager.ts`: xử lý tool `skills` (`list`/`load`), truyền summary + site vào prompt ở `#launch` và `#compact`.

## Phase 3 — UI

- [x] T3.1 `ui/skills.tsx`: `useSkills`, `useLauncherShortcuts`, `SkillEditor`.
- [x] T3.2 `side-panel/App.tsx`: dùng `useLauncherShortcuts`.
- [x] T3.3 `options/App.tsx`: nav `skills`.
- [x] T3.4 `options/SkillsSection.tsx`: liệt kê/tạo/sửa/xoá/bật-tắt, nhãn nguồn, hai cờ, site-scope.
- [x] T3.5 `ui/locales/{en,zh_CN,zh_TW}.json`: chuỗi mới đủ ba catalogue.

## Phase 4 — Tài liệu

- [x] T4.1 `docs/features/skills.md` (mới).
- [x] T4.2 `docs/out-of-scope.md`: bỏ "skills mà model tự nạp".
- [x] T4.3 `AGENTS.md`: Scope, Structure, ràng buộc "skill không đổi danh sách tool".

## Phase 5 — Kiểm thử đơn vị

- [x] T5.1 `store/__tests__/skills.test.ts`.
- [x] T5.2 `agent/__tests__/skills.test.ts` (gồm `runSkillsTool`).
- [x] T5.3 Cập nhật test cũ: `agent/__tests__/overflow-recovery.test.ts` — giảm độ dài văn bản trợ lý mỗi lượt (30 → 20) vì danh sách tool đầy đủ nay thêm `skills`; các khẳng định giữ nguyên.

## Phase 6 — Fixture và check trình duyệt

- [x] T6.1 `background/checks/panel-skills.ts` + đăng ký ở `checks/index.ts` (tự dọn lượt hội thoại còn sống để không ảnh hưởng check sau).
- [x] T6.2 `background/scenarios/set-s.ts` + đăng ký ở `scenarios/index.ts`; thêm set `'S'` vào `FixtureSet`.

## Phase 7 — Kiểm tra cuối

- [x] T7.1 `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test` (1004 passed), `pnpm build` đều đạt.
- [x] T7.2 `pnpm autorun panel-skills,diagnostics` đạt; scenario set S (`--args '{"sets":["S"]}'`) đạt.
- [x] T7.3 Quyết định chốt ở `plan.md` (khớp `siteOf`; 20 skill · 6.000 ký tự; mô tả 200; thân 20.000; mặc định cả hai cờ).
