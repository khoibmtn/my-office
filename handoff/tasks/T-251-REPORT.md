# T-251 — Tách tìm kiếm toàn bộ thành tab riêng

Trạng thái: **chờ Claude verify**.

## File đã sửa / tạo

- `app/(app)/weekly-reports/[weekId]/page.tsx`
- `app/(app)/weekly-reports/dev-preview/page.tsx`
- `components/weekly-report/SectionSearchBox.tsx`
- `components/weekly-report/GlobalSearchResults.tsx`
- `components/weekly-report/WeeklySearchPanel.tsx` (mới)

`lib/weekly-report/global-search.ts`, `WorkItemOutliner.tsx` và `AdvisoryList.tsx` không bị sửa.

## Kết quả tiêu chí nghiệm thu

| AC | Kết quả | Bằng chứng |
|---|---|---|
| AC1 | PASS | `npx tsc --noEmit` exit 0, không có output lỗi. `npx vitest run __tests__/weekly-report`: 7 test file PASS, 74/74 test PASS. |
| AC2 | PASS | `SectionSearchBox` đã trở lại props duy nhất `{value, onChange}`, không còn select tại `components/weekly-report/SectionSearchBox.tsx:6-46`. Mục 1 dùng ô lọc đơn giản và truyền `section1Query` trực tiếp cho WorkItemOutliner/AdvisoryList tại `app/(app)/weekly-reports/[weekId]/page.tsx:670-685`; dev-preview tương tự tại `app/(app)/weekly-reports/dev-preview/page.tsx:694-700`. |
| AC3 | PASS | Tab segmented ở đầu trang, `role="tablist"`, aria-label đúng tại `app/(app)/weekly-reports/[weekId]/page.tsx:520-561`; `?tab=search` đọc bằng `useSearchParams` tại dòng 73-78; đổi tab bằng `router.replace` tại dòng 532-550. Toàn bộ workspace tuần nằm trong panel giữ mounted, đổi sang `hidden` tại dòng 563-567 và đóng sau các dialog tại dòng 897-898. `useSearchParams` được bọc `Suspense` tại dòng 967-977. |
| AC4 | PASS | `WeeklySearchPanel` có tiêu đề/mô tả, input autofocus/Esc, select phạm vi mặc định năm `todayVN()`, không có “Tuần này”, và `GlobalSearchResults fill` tại `components/weekly-report/WeeklySearchPanel.tsx:51-205`. Input đứng trước select trong DOM, desktop cùng hàng, mobile xếp dọc tại dòng 123-178. `GlobalSearchResults` giữ link không query tại dòng 226; `onClose` optional và `fill` tại `components/weekly-report/GlobalSearchResults.tsx:22-31,65-74,156-177`. |
| AC5 | PASS | Query/scope được khôi phục sau mount và lưu vào `sessionStorage['weeklyReport.search']` tại `components/weekly-report/WeeklySearchPanel.tsx:20-98`; cờ ready ngăn ghi đè trước khi khôi phục. “Xoá tìm kiếm” xoá chữ + key và chỉ hiện khi có chữ tại dòng 103-112,183-193. |
| AC6 | FAIL | Dev-preview đã có segmented tab, Mục 1 lọc tuần, `WeeklySearchPanel`, mock weeks/advisory và toolbar mô phỏng lỗi tại `app/(app)/weekly-reports/dev-preview/page.tsx:576-613,694-700,900-924`. Chưa có bằng chứng hiển thị runtime vì không có dev server và rules cấm tự chạy `npm run dev`/Next dev; cần Claude mở `/weekly-reports/dev-preview` để xác nhận trực quan AC2–AC4. |

## Lệnh kiểm tra cuối

```text
$ npx tsc --noEmit
(exit 0, không có output)

$ npx vitest run __tests__/weekly-report
Test Files  7 passed (7)
     Tests  74 passed (74)
```

## Điểm chưa chắc / cần Claude quyết

- Chưa thao tác trình duyệt để kiểm URL/Back, persistence sessionStorage và bố cục responsive; các phần này đã được kiểm bằng source + `tsc`.
- Chưa commit/push theo đúng rules.
