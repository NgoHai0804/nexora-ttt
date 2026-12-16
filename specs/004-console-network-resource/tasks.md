# Tasks: Đọc console, network và resource của trang

**Spec**: `spec.md` · **Plan**: `plan.md` · **Branch**: `004-console-network-resource`

## Phase 1 — Protocol

- [x] T1.1 `protocol/schemas.ts`: `ConsoleLevelSchema`, `ConsoleArgsSchema`, `NetworkArgsSchema`, `ResourceArgsSchema` + type `ConsoleLevel`, `ConsoleArgs`, `NetworkArgs`, `ResourceArgs`.
- [x] T1.2 `protocol/results.ts`: `ConsoleEntryData`, `ConsoleData`, `NetworkEntryData`, `NetworkData`, `NetworkBodyData`, `ResourceEntryData`, `ResourceTreeData`, `ResourceContentData`.
- [x] T1.3 `protocol/catalogue.ts`: ba `ToolSpec` (`console`, `network`, `resource`), `capability: 'core'`, `readOnly: true`, `available: true`.

## Phase 2 — Bộ đệm và biến đổi CDP

- [x] T2.1 `core/text.ts`: chuyển `requestUrl` về đây (hàm dùng chung).
- [x] T2.2 `core/interaction/evidence.ts`: import `requestUrl` từ `../text`, re-export để tương thích test cũ.
- [x] T2.3 `core/perception/diagnostics.ts`: lớp `Diagnostics` (console + network, hạn mức, lọc), hàm thuần `consoleText`, `describeRemoteObject`, `levelFromConsoleType`, `levelFromLog`, `redactHeaders`, hằng hạn mức.

## Phase 3 — Handler và dây nối

- [x] T3.1 `core/tools/diagnostics.ts`: `readConsole`, `network`, `resource`.
- [x] T3.2 `core/tools/index.ts`: đăng ký ba handler.
- [x] T3.3 `core/controller.ts`: `TabState.diagnostics`, `ToolOutcome.sourceSite`, tạo `Diagnostics` trong `tabState()`, đăng ký sự kiện + enable trong `attach`, dọn trong `onDetach`, dùng `sourceSite` trong `#render`.
- [x] T3.4 `agent/tools.ts`: thêm ba tool vào `GROUPS` = `reading`.

## Phase 4 — Kiểm thử

- [x] T4.1 `core/__tests__/diagnostics.test.ts`: biến đổi payload, level, che header, hạn mức, lọc.
- [x] T4.2 `core/__tests__/diagnostics-call.test.ts`: gọi qua controller với sự kiện giả; ranh giới, che secret, URL bỏ query, body/resource.

## Phase 5 — Fixture và check trình duyệt

- [x] T5.1 `fixtures/pages/diagnostics.html`, `diagnostics-script.js`, `diagnostics-data.json`.
- [x] T5.2 `src/background/checks/diagnostics.ts` + đăng ký ở `checks/index.ts`.

## Phase 6 — Tài liệu

- [x] T6.1 `docs/browser-control/overview.md`.
- [x] T6.2 `PRIVACY.md`.
- [x] T6.3 `AGENTS.md`.
- [x] T6.4 `specs/004-console-network-resource/spec.md` (FR-010, hạn mức).

## Phase 7 — Kiểm tra cuối

- [x] T7.1 `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.
- [x] T7.2 `pnpm autorun diagnostics` (nếu có Chrome for Testing).
