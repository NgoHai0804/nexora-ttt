# Hybrid Control Checklist: Điều khiển web có DOM và vùng đồ họa (012)

**Purpose**: "Unit tests for requirements" — kiểm **chất lượng yêu cầu** của spec 012 (không phải kiểm mã).
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

**Note**: Custom checklist do `/speckit.checklist` sinh; **reviewer sở hữu**.
**Review Ownership**: `[x]` nghĩa là reviewer đã xác nhận **tiêu chí chất lượng yêu cầu** đạt — không phải mã đã xong.
**Marker Semantics**: `/speckit.implement` đọc trạng thái hộp kiểm; không tự sửa marker.

## Requirement Completeness

- [ ] CHK001 Cơ chế chọn theo đích (DOM vs hình ảnh) có được nêu rõ cho **mọi** bước (định hướng, chọn, xác minh) không? [Completeness, Spec §FR-01]
- [ ] CHK002 "Kết quả nào xác nhận ý định" có được định nghĩa cho từng đường (ref/selector/point) không? [Completeness, Spec §FR-02]
- [ ] CHK003 Hành vi khi bằng chứng thiếu (báo chưa xác minh / bàn giao) có được nêu cho **cả** khôi phục lẫn canvas mơ hồ không? [Completeness, Spec §FR-03, §FR-06]

## Requirement Clarity

- [ ] CHK004 "Point tính bằng CSS pixel của **ảnh nào**" có được chốt (ảnh mới nhất) và tách khỏi các ảnh cũ không? [Clarity, Ambiguity, Spec §FR-02]
- [ ] CHK005 Điều kiện **đòi hỏi quan sát lại** (zoom/cuộn/chuyển tab/đổi layout/selection) có được liệt kê đầy đủ và không mơ hồ không? [Clarity, Spec §FR-02]
- [ ] CHK006 "Khi nào cần chụp lại" có tiêu chí đo được, thay vì mô tả cảm tính, không? [Clarity, Spec §FR-02, §FR-06]

## Requirement Consistency

- [ ] CHK007 Yêu cầu "chỉ đọc console/network khi triệu chứng liên quan" có nhất quán giữa §FR-03 và §SC-007 không? [Consistency, Spec §FR-03, §SC-007]
- [ ] CHK008 Luật "skill không đổi tool/quyền" ở §FR-04/§FR-07 có nhất quán với luật skill hiện có trong `AGENTS.md` không? [Consistency, Assumption, Spec §FR-04]
- [ ] CHK009 Ngân sách ảnh giữa §FR-06 và §SC-003/§SC-004 có khớp (lai = 0; canvas 1 click = 2) không? [Consistency, Spec §FR-06, §SC-003, §SC-004]

## Acceptance Criteria Quality

- [ ] CHK010 Tiêu chí "hoàn tất đúng ≥ baseline", "0 sai đích", "0 dispatch lặp" có nêu **cách đo** và **nguồn số** không? [Measurability, Spec §FR-05, §SC-006]
- [ ] CHK011 Tiêu chí "đọc lại đúng ô B12" và "nhận đúng cell" có định nghĩa "đúng" (vs ô kế tiếp / cell giống nhau) kiểm chứng được không? [Measurability, Spec §SC-001, §SC-002]

## Scenario & Edge Case Coverage

- [ ] CHK012 Ca lỗi bắt buộc (hai sheet cùng B12; hai cell giống nhau + output cũ + runtime ngắt; hai đối tượng chồng nhau; overlay che đích) có đủ và tất định không? [Coverage, Spec §US1, §US2, §US3]
- [ ] CHK013 Ma trận DPR 1/2, model text-only, ảnh cũ, focus sai, từ chối quyền, dừng giữa tác vụ có được nêu như **điều kiện chạy** bắt buộc không? [Coverage, Spec §FR-05]

## Non-Functional Requirements

- [ ] CHK014 Trần prompt (base ≤ 6.000, đầy đủ ≤ 15.000 ký tự) có được ràng buộc cho hướng dẫn mới không? [Non-Functional, Spec §FR-01..FR-03, `specs/009/plan.md`]
- [ ] CHK015 Yêu cầu nhãn nguồn `builtin` ở **cả bốn** catalogue có được nêu rõ không? [Coverage, Spec §FR-08, §SC-009]

## Dependencies & Assumptions

- [ ] CHK016 Giả định "bộ đo chạy tay, không ở CI" và phụ thuộc 008/009 có được ghi rõ không? [Assumption, Spec §Assumptions, §FR-05]
- [ ] CHK017 Ràng buộc file (không đổi `AGENTS.md`/`entrypoints/`/`fixtures/` gốc/manifest) có được nêu để tránh đổi cái bị chặn không? [Dependency, Spec §Assumptions]

## Ambiguities & Conflicts

- [ ] CHK018 Có còn chỗ nào dùng "tốc độ"/"nhanh hơn" mà **không** kèm ngân sách ảnh/không-hồi-quy không? [Ambiguity, Spec §FR-06]
- [ ] CHK019 Cơ chế seed (gieo một lần, bật sẵn, không ghi đè) có mâu thuẫn với luật "skill agent mặc định tắt" không, và đã tách bạch chưa? [Conflict, Spec §FR-07, `docs/features/skills.md`]
- [ ] CHK020 Luật **chống lặp** có nêu **hạn mức** ("không lặp call y hệt"; "sau một lần không hiệu quả"; "báo chưa xác minh/bàn giao") đo được không? [Clarity, Measurability, Spec §FR-09, §SC-011]
- [ ] CHK021 Mỗi skill theo ứng dụng có bắt buộc **nhỏ, một việc**, **≤ trần `BODY_CUT`** và kết thúc bằng **"Tình huống dừng"** không? [Completeness, Spec §FR-04, §FR-07]
- [ ] CHK022 Ranh giới chia skill (`-read` vs `-write` vs `-advanced`, cùng host `docs.google.com`) có phân biệt được bằng **mô tả** để model chọn đúng, và có nhắc kiểm ngữ cảnh trang không? [Clarity, Coverage, Spec §FR-04]

## Notes

- Đánh `[x]` **chỉ** khi reviewer xác nhận tiêu chí chất lượng yêu cầu đạt.
- `checklists/requirements.md` là checklist chất lượng spec **riêng** (built-in), vòng đời khác.
- Mọi mục đều truy vết được tới §FR/§SC/`spec.md`.
