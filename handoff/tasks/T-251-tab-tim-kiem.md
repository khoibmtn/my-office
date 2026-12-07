# T-251 — Tách tìm kiếm toàn bộ thành tab "Tìm kiếm" riêng

Thư mục làm việc DUY NHẤT: /Users/buiminhkhoi/Documents/Antigravity/Claude/my-office
Giữ nguyên quy tắc `handoff/tasks/_RULES.md`. Trả lời tiếng Việt; code tiếng Anh. KHÔNG commit.

## Bối cảnh
T-250 (đã commit 248014a) đặt chọn phạm vi + khung kết quả nhiều kỳ NGAY TRONG Mục 1 của một tuần. Anh Khôi thấy lồng kết quả nhiều kỳ vào trong nội dung một kỳ là không hợp lý. Yêu cầu:
1. Ô lọc ở Mục 1 trở về như trước T-250: chỉ lọc trong tuần đang mở (không có select phạm vi, không có khung kết quả).
2. Toàn bộ giao diện trang tuần hiện tại thành tab **"Giao ban tuần"**; thêm tab **"Tìm kiếm"** chứa ô tìm + chọn phạm vi + kết quả theo từ khoá như T-250 đang làm.

## Được sửa
- `app/(app)/weekly-reports/[weekId]/page.tsx`
- `app/(app)/weekly-reports/dev-preview/page.tsx`
- `components/weekly-report/SectionSearchBox.tsx`
- `components/weekly-report/GlobalSearchResults.tsx`
- MỚI `components/weekly-report/WeeklySearchPanel.tsx`
- `__tests__/weekly-report/*` nếu cần (không bắt buộc thêm test UI)
KHÔNG đụng `lib/weekly-report/global-search.ts` (logic giữ nguyên), WorkItemOutliner, AdvisoryList.

## Việc
1. **Tab cấp trang** (trên cùng trang `[weekId]`, trước toast/WeekHeader): điều khiển dạng segmented (2 nút bo tròn trong một khung, `role="tablist"`, aria-label "Chế độ trang giao ban"), KHÁC kiểu với thanh tab gạch chân bên trong ("Nội dung giao ban | Số liệu tuần") để không nhầm hai tầng tab. Nút: **Giao ban tuần** (icon ClipboardList) · **Tìm kiếm** (icon Search). Cao ≥44px mobile / 36px desktop.
   - Tab lấy từ URL: `?tab=search` = Tìm kiếm; không có = Giao ban tuần. Đổi tab bằng `router.replace` (giữ weekId, không thêm lịch sử). Dùng `useSearchParams` (nhớ bọc Suspense nếu Next yêu cầu; build không chạy được nên đảm bảo tsc sạch và không cảnh báo hiển nhiên).
   - Tab "Giao ban tuần" = TOÀN BỘ nội dung trang hiện tại (toast, WeekHeader, cảnh báo đã chốt, tab Nội dung/Số liệu, mọi section, dialog…). Giữ MOUNTED khi sang tab Tìm kiếm (ẩn bằng class `hidden`) để không mất timer tự lưu/editor — giống cách tab Số liệu đang làm.
   - Tab "Tìm kiếm" = `<WeeklySearchPanel>`.
2. **Mục 1 trở lại như cũ**: `<SectionSearchBox value={section1Query} onChange={setSection1Query} />` (không truyền scope props), `filterQuery={section1Query}` cho WorkItemOutliner và AdvisoryList. Xoá state `searchScope`, `searchYears`, `searchStateReady`, các effect sessionStorage và `GlobalSearchResults` khỏi Mục 1. `section1Query` KHÔNG lưu sessionStorage.
   - `SectionSearchBox`: bỏ hẳn phần chọn phạm vi, quay về bản đơn giản (props `{value, onChange}`, placeholder/aria-label như trước T-250). Nếu WeeklySearchPanel cần ô nhập giống vậy thì tách phần input thành component dùng chung hoặc tự viết trong panel — tuỳ, miễn gọn.
3. **`WeeklySearchPanel`** — props `{ weeks: WeeklyReport[]; currentWeekId: string; loadAdvisory?: () => Promise<AdvisoryDoc[]>; extraToolbar?: React.ReactNode }`:
   - Tiêu đề "Tìm kiếm trong giao ban" + mô tả ngắn "Tìm công việc, ý kiến, tuần tới, văn bản tham mưu… theo từ khoá; kết quả nhóm theo tuần."
   - Hàng điều khiển: ô tìm (autoFocus khi tab mở, Esc xoá chữ, nút X) + select phạm vi (aria-label "Phạm vi tìm"): **Năm {năm hiện tại theo todayVN}** (mặc định), các năm khác từ `availableYears`, **Tất cả các năm**. KHÔNG có "Tuần này". Mobile: ô tìm trên, select dưới.
   - Kết quả: dùng `GlobalSearchResults` (logic như cũ: nhóm tuần, link sang tuần, highlight, tải tham mưu 1 lần có cache module, trạng thái rỗng/không kết quả/đang tải/lỗi/giới hạn 300).
   - Link tuần trong kết quả trỏ `/weekly-reports/{weekId}` (KHÔNG kèm `?tab=search`) → bấm vào là mở tab Giao ban tuần của tuần đó; nút Back của trình duyệt quay lại tab Tìm kiếm.
   - Lưu `{query, scope}` vào sessionStorage key `weeklyReport.search` (đọc lại khi panel mount, sau mount để tránh hydration mismatch, có cờ ready để effect lưu không xoá trước khi khôi phục) → quay lại tab Tìm kiếm vẫn thấy kết quả cũ. Không còn nút "Đóng"; thay bằng nút "Xoá tìm kiếm" (chỉ hiện khi có chữ) xoá chữ + key.
4. **`GlobalSearchResults`**: `onClose` thành tuỳ chọn (không có → không render nút Đóng). Thêm prop `fill?: boolean` — true thì bỏ `max-h-[60vh] overflow-y-auto` (kết quả cuộn theo trang); panel tab Tìm kiếm dùng `fill`. Tiêu đề dính (sticky) giữ được khi fill thì tốt, không bắt buộc.
5. **dev-preview**: phản ánh y hệt — segmented 2 tab ở đầu; Mục 1 lọc tuần như cũ; tab Tìm kiếm dùng `WeeklySearchPanel` với mock weeks + mock advisory, nút "Mô phỏng lỗi tải tham mưu" chuyển vào tab Tìm kiếm qua `extraToolbar`. dev-preview có thể giữ tab bằng state (không cần URL).

## Nghiệm thu
- AC1 `npx tsc --noEmit` sạch; `npx vitest run __tests__/weekly-report` PASS hết.
- AC2 Mục 1: chỉ còn ô lọc tuần (không select, không khung kết quả); lọc + sửa/xoá trên kết quả như trước.
- AC3 Trang có 2 tab cấp trang kiểu segmented, mặc định Giao ban tuần, `?tab=search` mở Tìm kiếm; nội dung tuần vẫn mounted khi đổi tab.
- AC4 Tab Tìm kiếm: phạm vi mặc định năm hiện tại, có các năm khác + Tất cả; kết quả như T-250; link tuần mở tab Giao ban tuần của tuần đó.
- AC5 Quay lại tab Tìm kiếm (đổi tab hoặc Back) vẫn còn từ khoá + phạm vi.
- AC6 dev-preview thể hiện được AC2–AC4.

Ghi `handoff/tasks/T-251-REPORT.md` (từng AC PASS/FAIL + file:dòng, output tsc/vitest), "chờ Claude verify".
