# T-250 — Báo cáo triển khai tìm kiếm toàn bộ giao ban

Trạng thái: **chờ Claude verify**.

## File đã sửa / tạo

- `lib/weekly-report/global-search.ts` (mới)
- `components/weekly-report/HighlightText.tsx` (mới)
- `components/weekly-report/GlobalSearchResults.tsx` (mới)
- `components/weekly-report/SectionSearchBox.tsx`
- `app/(app)/weekly-reports/[weekId]/page.tsx`
- `app/(app)/weekly-reports/dev-preview/page.tsx`
- `__tests__/weekly-report/global-search.test.ts` (mới)

## Correction 1

| Mục | Kết quả | Bằng chứng |
|---|---|---|
| 1. Giữ query + scope khi đổi tuần | PASS | Đọc/validate `sessionStorage['weeklyReport.globalSearch']` sau mount tại `app/(app)/weekly-reports/[weekId]/page.tsx:75-104,139-146`; ghi lại mỗi khi query/scope đổi, chỉ giữ scope khác `week`, tại dòng 148-162; “Đóng” xoá key và reset state tại dòng 707-715. Dữ liệu sai kiểu JSON/year bị bỏ qua. Chưa thao tác chuyển tuần thật trong trình duyệt vì không có dev server và rules cấm tự chạy Next dev. |
| 1b. Cache advisory mặc định | PASS | Promise cache cấp module `cachedAdvisory` tại `components/weekly-report/GlobalSearchResults.tsx:34-44`; lỗi xoá cache trước khi throw. Custom `loadAdvisory` từ props được dùng trực tiếp, không đi qua cache tại dòng 64-81. |
| 2. Dữ liệu thiếu trường không crash | PASS | Nullish guard cho work/children/sections/advisory tại `lib/weekly-report/global-search.ts:175-209,253-322`; test tái hiện đỏ trước sửa và nay PASS tại `__tests__/weekly-report/global-search.test.ts:307-357`. |
| 3. Highlight NFD giữ dấu kết hợp | PASS | Nới `end` qua `U+0300–U+036F` tại `lib/weekly-report/global-search.ts:103-116`; test `'tạo'` NFD + `['ta']` và `'Hà'` NFD + `['ha']` tại `__tests__/weekly-report/global-search.test.ts:102-105`; test precomposed cũ vẫn PASS tại dòng 79-84. |
| 4. Mobile select dưới input | PASS | Input đứng trước select trong DOM; select dùng `sm:order-first`, `min-h-[44px]` tại `components/weekly-report/SectionSearchBox.tsx:83-100`. |
| 5a. Aria-label theo phạm vi | PASS | Nhãn `"Lọc công việc và văn bản tham mưu"` / `"Tìm trong toàn bộ giao ban"` tại `components/weekly-report/SectionSearchBox.tsx:60-65`. |
| 5b. Gợi ý khi scope Tất cả | PASS | Scope `all` chỉ hiện `"Thử bỏ bớt từ khoá."` tại `components/weekly-report/GlobalSearchResults.tsx:194-204`. |
| 5c. Extra context advisory | PASS | `SearchHit.extra` tại `lib/weekly-report/global-search.ts:20-27`; chọn ghi chú/văn bản gốc khớp tại dòng 193-209; render dòng nhỏ có highlight tại `components/weekly-report/GlobalSearchResults.tsx:259-269`; test ghi chú tại `__tests__/weekly-report/global-search.test.ts:227-252`, test VB gốc tại dòng 254-276. |
| 5d. Dev-preview mô phỏng lỗi | PASS | Toggle reject mock loader và remount panel bằng key tại `app/(app)/weekly-reports/dev-preview/page.tsx:460-486,665-689`. Trạng thái lỗi UI tại `components/weekly-report/GlobalSearchResults.tsx:181-188`. |

## Kết quả tiêu chí nghiệm thu

| AC | Kết quả | Bằng chứng |
|---|---|---|
| AC1 | PASS | `npx tsc --noEmit` exit 0, không có output lỗi. `npx vitest run __tests__/weekly-report`: 7 test file PASS, 74 test PASS. Test mới nằm tại `__tests__/weekly-report/global-search.test.ts:1`. |
| AC2 | PASS | Test ví dụ chính xác `highlightRanges('Đào tạo ĐÀO', ['dao']) === [[0,3],[8,11]]` tại `__tests__/weekly-report/global-search.test.ts:78-84`; bảng ánh xạ vị trí gốc tại `lib/weekly-report/global-search.ts:55-124`. |
| AC3 | PASS | Phạm vi mặc định là `week`, `filterQuery` vẫn truyền query gốc cho WorkItemOutliner/AdvisoryList tại `app/(app)/weekly-reports/[weekId]/page.tsx:111-113,719-732`. |
| AC4 | PASS | Hàm tìm đủ work/advisory/4 rich section, thứ tự kind và tuần giảm dần tại `lib/weekly-report/global-search.ts:211-337`; test phủ năm/all/hit con/context/advisory/tuần thiếu/extra tại `__tests__/weekly-report/global-search.test.ts:134-358`. UI có link tuần, chip mục và highlight tại `components/weekly-report/GlobalSearchResults.tsx:207-277`; highlight tại `components/weekly-report/HighlightText.tsx:9-29`. |
| AC5 | PASS | Weeks lấy từ `useWeeks()` tại `app/(app)/weekly-reports/[weekId]/page.tsx:107-108`; advisory mặc định chỉ tải một Promise cấp module tại `components/weekly-report/GlobalSearchResults.tsx:34-44`, component chỉ khởi động tải một lần tại dòng 113-138; custom loader từ dev-preview không cache tại dòng 64-81. |
| AC6 | PASS | Debounce 200ms tại `components/weekly-report/GlobalSearchResults.tsx:90-93`; đang tải/lỗi tại dòng 173-188; rỗng/không kết quả tại dòng 190-205; giới hạn 300 và thông báo cuối tại dòng 32,145-152,279-283. |
| AC7 | PASS | Đóng xoá key, query và đưa scope về `week` tại `app/(app)/weekly-reports/[weekId]/page.tsx:707-715`; select có `aria-label="Phạm vi tìm"` và mobile `min-h-[44px]` tại `components/weekly-report/SectionSearchBox.tsx:83-100`. |
| AC8 | FAIL | Đã thêm 3 tuần mock cũ thuộc 2025/2026, work item có con, Tiptap opinions/nextWeek, các mục tùy chọn và toggle lỗi advisory tại `app/(app)/weekly-reports/dev-preview/page.tsx:460-486,656-695`. Tuy nhiên chưa có bằng chứng hiển thị runtime: không có dev server sẵn, trong khi rules cấm tự chạy `npm run dev`/Next dev. |

## Lệnh kiểm tra cuối

```text
$ npx tsc --noEmit
(exit 0, không có output)

$ npx vitest run __tests__/weekly-report
Test Files  7 passed (7)
     Tests  74 passed (74)
```

## Điểm chưa chắc / cần Claude quyết

- AC8 cần Claude mở `/weekly-reports/dev-preview` để xác nhận trực quan các trạng thái và responsive.
- Chưa commit/push theo đúng rules.
