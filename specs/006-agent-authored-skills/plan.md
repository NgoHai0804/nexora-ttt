# Implementation Plan: Agent tự tạo và cải thiện skill

**Feature**: `specs/006-agent-authored-skills/spec.md` · **Branch**: `006-agent-authored-skills`
**Ngày**: 2026-12-16 · **Phụ thuộc**: `specs/005-skills-system` (đã xong)

## 1. Quyết định đã chốt

1. **Một tool `skills`** (không thêm tool mới): `list` / `load` như 005, thêm `save` (tạo) và `update` (đề xuất sửa). `save`/`update` là `state` (chạy một mình, dừng batch sau nó), không phải `read`.
2. **`list` thấy mọi skill khớp site**, kể cả đang tắt / không cho model nạp, có nhãn `— off`. `load` chỉ nạp skill `enabled && modelInvocable`; skill tắt trả `SKILL_OFF`.
3. **`update` chỉ nhận skill đang khớp site** (như `list` thấy). `update` là cập nhật từng phần: trường không gửi giữ nguyên. Không có thay đổi nào thì trả `NO_CHANGE`.
4. **Cổng xác nhận cấp host** là card mới `skill-save` trong panel (PromptBroker), không dùng `confirmGate` của trang. Card hiện tên, mô tả, site, thân (tạo mới) hoặc diff dòng + trường đổi (cập nhật), và nêu phần bị cắt.
5. **Lưu**: skill mới có `source: agent`, `enabled: false`, `pinned: false`, hai cờ gọi `true`. `update` giữ `id`, `source`, `enabled`, `pinned`, `userInvocable`, `modelInvocable`; chỉ thay phần nội dung. Duyệt không bật skill.
6. **Từ chối / Stop / worker restart khi card mở**: không ghi gì; tool trả `USER_DECLINED` hoặc `INTERRUPTED`. Card không được khôi phục sau restart (`state disposable`).
7. **Mặc định site**: `save` không nêu `siteScope` thì dùng site của tab đang hoạt động; không có tab web và không nêu site thì từ chối (`INVALID_ARGUMENT`). `[]` nghĩa là mọi site.
8. **Hạn mức**: mô tả cắt 1.024, thân cắt 20.000 ký tự, cả hai nêu rõ trong card và kết quả tool. Tên và site dùng `checkSkill` của 005; trùng tên trả `NAME_TAKEN`, gợi ý `update`.
9. **Chuỗi UI mới** có đủ ba catalogue; Settings hiện nhãn **nguồn** (đã có) và nhãn **tắt** cho skill agent chưa bật.
10. **Prompt**: mục `## Skills` thêm một dòng nói agent có thể đề xuất lưu; tool description nói rõ duyệt và mặc định tắt. Không đổi danh sách tool hay quyền.

## 2. Thay đổi

- `src/store/skills.ts` — `siteSkills` (mọi skill khớp site); `modelSkills` lọc tiếp enabled + model-invocable.
- `src/agent/skills.ts` — schema `save`/`update`; `proposeSkill`, `skillDiff`, `skillCardData`, `skillSavedText`, `saveProposedSkill`; `list` đánh dấu `off`; `load` từ chối skill tắt.
- `src/agent/tools.ts` — `kindOf('skills', save|update) = 'state'`.
- `src/extension/run-manager.ts` — `#skillsTool` lấy site, gọi `saveProposedSkill` với `broker.open('skill-save')`; truyền `signal`.
- `src/ui/protocol.ts`, `src/side-panel/Cards.tsx` — kind `skill-save` và card.
- `src/extension/notify.ts` — thông báo khi card mở ngoài tầm nhìn.
- `src/options/SkillsSection.tsx`, `src/ui/locales/{en,zh_CN,zh_TW}.json` — nhãn nguồn/tắt, chuỗi card.
- `AGENTS.md`, `docs/features/skills.md` — ràng buộc và luồng duyệt.

## 3. Kiểm thử

- Unit store: `siteSkills` gồm skill tắt, lọc site.
- Unit agent: `proposeSkill` (mặc định site, cập nhật từng phần, trùng tên, không đổi, cắt), `skillDiff`, `skillCardData`, `list` có `off`/`not for the agent`, `load` từ chối `SKILL_OFF`/`SKILL_NOT_MODEL`, `kindOf`; store đọc lại sau duyệt (STALE/NAME_TAKEN/SAVE_FAILED); card UI.
- Scenario `T` (`src/background/scenarios/set-t.ts`): lưu agent = tắt + ngoài prompt + list off + load bị từ chối; trùng tên không mở card; update từ chối không đổi, duyệt giữ id/nguồn/trạng thái/cờ và diff đúng; mặc định site; sửa skill trong lúc card mở → STALE, không ghi đè.
- Panel check `panel-agent-skill`: fake model đề xuất, card hiện thân, duyệt → agent + tắt; update → diff + vẫn tắt; Settings hiện nguồn/tắt; prompt bỏ qua; Cancel không ghi.
- Chạy `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`, `pnpm autorun panel-agent-skill,scenarios --args '{"sets":["T"]}'`.
