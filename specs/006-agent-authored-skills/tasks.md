# Tasks: Agent tự tạo và cải thiện skill

**Feature**: `specs/006-agent-authored-skills` · **Plan**: `plan.md`

## Store và agent

- [x] `siteSkills(list, site)` trả mọi skill khớp site; `modelSkills` lọc enabled + model-invocable.
- [x] Schema tool `skills` thêm `save`/`update` với `description`, `body`, `siteScope`.
- [x] `proposeSkill`: mặc định site hiện tại, cập nhật từng phần, giữ cờ, cắt mô tả/thân, lỗi `NAME_TAKEN`/`NO_CHANGE`/`INVALID_ARGUMENT`.
- [x] `skillDiff`, `skillCardData`, `skillSavedText`, `saveProposedSkill` (duyệt mới ghi; mới = agent + tắt; update giữ id/nguồn/trạng thái/ghim/cờ).
- [x] `list` đánh dấu `— off`; `load` trả `SKILL_OFF`.
- [x] `kindOf('skills', save|update) = 'state'`.

## Host gate và UI

- [x] `#skillsTool` lấy site, mở card `skill-save` qua PromptBroker với `signal`.
- [x] `OpenPrompt` kind `skill-save`; thông báo khi card mở ngoài tầm nhìn.
- [x] Card hiện tên/mô tả/site/thân hoặc diff + thay đổi trường, phần bị cắt, nút **Save (off)** / **Cancel**.
- [x] Settings hiện nhãn nguồn (đã có) và nhãn **Off until you turn it on**.
- [x] Chuỗi mới ở `en`, `zh_CN`, `zh_TW`.
- [x] Prompt: dòng hướng dẫn đề xuất skill; tool description nói duyệt + mặc định tắt.

## Kiểm thử

- [x] Unit store `siteSkills`.
- [x] Unit agent proposal/diff/card/list-off/load-off/kind; card UI; từ chối/huỷ; store đọc lại sau duyệt (STALE, NAME_TAKEN, SAVE_FAILED).
- [x] Scenario set T và đăng ký `FixtureSet` + `scenarios/index.ts` (gồm update bị sửa trong lúc card mở → STALE).
- [x] Panel check `panel-agent-skill` và đăng ký `checks/index.ts`.
- [x] `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.
- [x] `pnpm autorun panel-agent-skill,scenarios --args '{"sets":["T"]}'` (chạy qua `--no-build` với build WXT_AUTORUN_URL vì `corepack` không spawn được trên Windows).

## Tài liệu

- [x] `AGENTS.md` (scope, ràng buộc cố định).
- [x] `docs/features/skills.md` (luồng duyệt, nguồn, mặc định tắt, hạn mức, cập nhật).
