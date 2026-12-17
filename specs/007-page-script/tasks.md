# Tasks: Chạy script trang do agent cấp

**Feature**: `specs/007-page-script` · **Plan**: `plan.md` · **Spec**: `spec.md`

## Lớp — protocol

- [ ] Thêm `ScriptArgsSchema` (`z.strictObject`: `tabId`, `intent`, `observe?`, `code` 1..50.000, `world` mặc định `isolated`, `ref?`, `timeoutMs?` 100..30.000 mặc định 5.000, `maxChars?` 100..200.000 mặc định 20.000) và kiểu `ScriptArgs` trong `src/browser-control/protocol/schemas.ts`.
- [ ] Thêm `ScriptWorld` và `ScriptData` trong `src/browser-control/protocol/results.ts`; thêm `'script'` vào `Mechanism` (`SensitiveCategory` đã có `'script'`).
- [ ] Thêm entry tool `script` (`capability: 'eval'`, `readOnly: false`, `available: true`) vào `src/browser-control/protocol/catalogue.ts`, mô tả nêu rõ luôn hỏi, 5 s, 20.000 ký tự.
- [ ] Thêm `ConfirmRequest.script` (`src/browser-control/core/ports.ts`).

## Lớp — core

- [ ] `src/browser-control/core/controller.ts`: `#allowed` và `call` chỉ lọc `devtools` khỏi phiên handover; `eval` đi qua (tool tự hỏi).
- [ ] `confirmScript` + `ScriptGateInput` trong `src/browser-control/core/interaction/gate.ts`: bỏ qua `confirmPolicy`/`decideWrite`, `canRemember: false`; lỗi `USER_DECLINED`/`CONFIRMATION_TIMEOUT`/`TARGET_CHANGED`/`NEEDS_USER`.
- [ ] Hàm thuần `src/browser-control/core/tools/script-result.ts`: `SERIALIZER_SOURCE`, `scriptValueOf`, `scriptExceptionOf`, `boundException`, `isTerminated`, whitelist `omitted`.
- [ ] `hasInvisibleCode` trong `src/browser-control/core/tools/script-code.ts`.
- [ ] Handler `src/browser-control/core/tools/script.ts`: chọn khung (`ref`/khung chính), `confirmScript`, revalidate `loaderId`, world qua `Page.createIsolatedWorld`/context mặc định, `Runtime.evaluate` + `Runtime.callFunctionOn`, hạn mức, Stop (gỡ debugger), biên nhận (`mechanism`/`sensitive: 'script'`/`world`), `pageText`.
- [ ] Đăng ký handler `script` trong `src/browser-control/core/tools/index.ts`.

## Cổng xác nhận và UI

- [ ] `PromptBroker` (`src/extension/prompt-broker.ts`) và `OpenPrompt` (`src/ui/protocol.ts`) chuyển tiếp `script`.
- [ ] `WriteCard` (`src/side-panel/Cards.tsx`): tiêu đề `card.write.title.script`, khối `<pre>` nội dung script, dòng world, bỏ dòng "site asks"/nhớ.
- [ ] `PromptsTab` (`src/test-panel/tabs/PromptsTab.tsx`) hiện script + world.
- [ ] Chuỗi mới (`card.write.title.script`, `card.script.code`, `card.script.world.main`, `card.script.world.isolated`) ở `en`, `zh_CN`, `zh_TW`.

## Nối agent/tiện ích

- [ ] `src/extension/agent-session.ts`: thêm `eval` vào `capabilities` (giữ `handover: true`).
- [ ] `src/agent/tools.ts`: bỏ `eval` khỏi `NOT_OFFERED` (giữ `devtools`), nhóm `script: 'acting'`, ẩn `timeoutMs`/`maxChars`, thêm `script` vào `PAGE_ACTIONS`.

## Kiểm thử

- [ ] Unit `script-result`/`script-code`/`script-args` trong `src/browser-control/core/__tests__/`, dùng payload `core/__tests__/payloads/script-evaluate.json`.
- [ ] Unit agent loop: `script` có trong danh sách tool, tham số ẩn, `PAGE_ACTIONS` (`src/agent/__tests__/loop.test.ts`).
- [ ] Fixture `fixtures/pages/v-page-script.html`, `v-frame-parent.html`, `v-frame-child.html`.
- [ ] Scenario set V (`src/background/scenarios/set-v.ts`): V-1 world/card/biên nhận/che, V-2 từ chối/hạn mức/cắt/lỗi/Stop, V-3 main-world trong iframe qua `ref`.
- [ ] Đăng ký `'V'` trong `FixtureSet` và import trong `src/background/scenarios/index.ts`; cập nhật set G-6.3 (handover giữ `eval`, bỏ `devtools`).
- [ ] `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.
- [ ] `pnpm autorun scenarios --args '{"sets":["V"]}'` và `pnpm autorun scenarios --args '{"sets":["G"]}'`.

## Tài liệu

- [ ] `AGENTS.md`: phiên agent **có** page script, mỗi lần chạy đều xác nhận ở mọi chế độ; `devtools` vẫn đóng.
- [ ] `docs/features/page-script.md` (mới), sửa `docs/features/permission-modes.md`, `docs/README.md`; bất biến #11 `docs/browser-control/guarantees.md` giữ nguyên.
