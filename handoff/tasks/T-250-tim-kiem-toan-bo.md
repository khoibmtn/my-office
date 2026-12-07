# T-250 — Tìm kiếm toàn bộ giao ban (theo tuần này / năm / tất cả), có highlight từ khoá

Thư mục làm việc DUY NHẤT: /Users/buiminhkhoi/Documents/Antigravity/Claude/my-office
Trả lời và ghi báo cáo bằng tiếng Việt; code, tên biến tiếng Anh.

## Đọc trước
1. `handoff/tasks/_RULES.md` (CẤM — bắt buộc tuân thủ)
2. `types/weekly-report.ts` (WeeklyReport, WorkItem, RichSection, AdvisoryDoc, RICH_SECTION_LABELS, DOC_TYPE_PREFIX)
3. `lib/weekly-report/fuzzy-match.ts` (normalizeForSearch, tokenizeQuery, matchesOrderedTokens — DÙNG LẠI, không viết lại)
4. `components/weekly-report/SectionSearchBox.tsx` (ô tìm hiện có), `components/weekly-report/AdvisoryList.tsx` (cách lọc văn bản tham mưu: dòng `matchingIds`)
5. `app/(app)/weekly-reports/[weekId]/page.tsx` dòng ~60–80 (state, `useWeeks()`), ~600–632 (Mục 1)
6. `app/(app)/weekly-reports/dev-preview/page.tsx` (trang mock, không cần đăng nhập — dùng để kiểm giao diện)
7. `lib/weekly-report/export/tiptap-markdown.ts` → `tiptapToPlainText(docJson)`; `lib/weekly-report/period.ts` → `formatDMY`, `formatDM`; `lib/weekly-report/advisory-format.ts` → `formatAdvisoryLine`
8. `~/.claude/skills/ui-ux-chuan/reference/chuan-san.md` (chuẩn UI)

## Bối cảnh
Ô "Lọc công việc và văn bản tham mưu theo từ khoá…" ở Mục 1 hiện chỉ lọc trong tuần đang mở (ẩn dòng không khớp, vẫn sửa/xoá được). Anh Khôi muốn nâng cấp ngay ô này: chọn **phạm vi** tìm — Tuần này / Năm nay / một năm cụ thể / Tất cả — để tìm một công việc, ý kiến, văn bản tham mưu đã làm, biết nó nằm ở **tuần nào, năm nào**; tìm cả trong **Ý kiến**, **Tuần tới**, **Đề xuất lịch tuần tới**, **Ý kiến PGĐ**; **highlight** từ khoá khớp.

Dữ liệu (thiết kế đã chốt — không đổi):
- Trang tuần đã có `const { weeks } = useWeeks()` = MỌI tuần, đầy đủ (workItems + sections) → tìm trong tuần KHÔNG cần đọc thêm Firestore.
- Văn bản tham mưu: tải MỘT lần khi người dùng lần đầu chọn phạm vi khác "Tuần này" (và query không rỗng), bằng `listAdvisoryByDateRange('0000-01-01', '9999-12-31')` từ `lib/weekly-report/firestore.ts`; giữ trong state của panel (không tải lại khi đổi năm/đổi từ khoá). Lọc theo năm làm trên máy.
- Năm của một tuần = 4 ký tự đầu `weekId` (= meetingDate). Văn bản tham mưu thuộc tuần `doc.weekId` → năm = `doc.weekId.slice(0,4)`.

## Được sửa / tạo
- MỚI `lib/weekly-report/global-search.ts` (hàm thuần, không import firebase)
- MỚI `__tests__/weekly-report/global-search.test.ts`
- MỚI `components/weekly-report/GlobalSearchResults.tsx`
- MỚI `components/weekly-report/HighlightText.tsx`
- SỬA `components/weekly-report/SectionSearchBox.tsx`
- SỬA `app/(app)/weekly-reports/[weekId]/page.tsx` (chỉ phần state ô tìm + Mục 1)
- SỬA `app/(app)/weekly-reports/dev-preview/page.tsx` (chỉ thêm mock nhiều tuần + nối ô tìm)
KHÔNG sửa file khác (đặc biệt không sửa WorkItemOutliner.tsx, AdvisoryList.tsx, firestore.ts, firestore.rules).

## Việc

### 1. `lib/weekly-report/global-search.ts`
```ts
export type SearchScope = { kind: 'week' } | { kind: 'year'; year: string } | { kind: 'all' }
export type HitKind = 'work' | 'advisory' | 'opinions' | 'nextWeek' | 'proposedSchedule' | 'deputyOpinions'
export interface SearchHit {
  kind: HitKind
  text: string          // dòng hiển thị (đã trim)
  context?: string      // work child: text dòng cha; advisory: "Ngày dd/mm/yyyy · Số: …"
  highlight?: boolean   // dòng tô đỏ trong báo cáo (work/advisory)
  advisoryId?: string
}
export interface WeekSearchGroup {
  weekId: string; year: string
  meetingDate: string | null; periodStart: string | null; periodEnd: string | null; reportMonth: string | null
  hits: SearchHit[]
}
export function highlightRanges(text: string, tokens: string[]): Array<[number, number]>
export function sectionLines(section: { docJson?: string; plainText?: string } | null | undefined): string[]
export function searchWeeklyReports(input: {
  weeks: Array<Pick<WeeklyReport, 'id'|'meetingDate'|'periodStart'|'periodEnd'|'reportMonth'|'workItems'|'sections'>>
  advisory: AdvisoryDoc[]
  tokens: string[]
  scope: SearchScope   // 'week' không dùng ở đây (trả []); 'year' lọc theo năm; 'all' không lọc
}): WeekSearchGroup[]
export function availableYears(weeks: Array<{ id: string }>, advisory: Array<{ weekId: string }>): string[] // giảm dần, không trùng
```
Quy tắc:
- **highlightRanges**: trả các khoảng [start, end) trên CHUỖI GỐC (chỉ số JS string) của MỌI lần xuất hiện của từng token, không phân biệt hoa/thường/dấu (cùng chuẩn `normalizeForSearch`: NFD, bỏ dấu `\u0300-\u036f`, đ→d, lowercase). Phải tự dựng bảng ánh xạ vị trí chuẩn hoá → vị trí gốc (từng ký tự gốc normalize riêng; ký tự dấu kết hợp bị bỏ; khoảng trắng liên tiếp gộp 1). Ví dụ `highlightRanges('Đào tạo ĐÀO', ['dao'])` → `[[0,3],[8,11]]`. Các khoảng chồng/kề nhau gộp lại, sắp xếp tăng dần. tokens rỗng → [].
- **sectionLines**: ưu tiên `tiptapToPlainText(docJson)`; nếu rỗng dùng `plainText`; tách theo `\n`, trim, bỏ dòng rỗng và dòng `[ảnh]`. Lỗi parse → dùng plainText.
- Khớp một dòng = `matchesOrderedTokens(line, tokens)` (thứ tự từ khoá, chen từ tuỳ ý).
- Công việc: mỗi dòng cha khớp → hit `work` (text cha). Mỗi dòng con khớp → hit `work` text = con, `context` = text cha (kể cả khi cha cũng khớp). Sắp theo `order`.
- Văn bản tham mưu: haystack giống AdvisoryList (`formatAdvisoryLine` + số VB + số/tiêu đề/nơi gửi văn bản gốc + ghi chú); hit `advisory`, text = `formatAdvisoryLine(doc)`, context = `Ngày ${formatDMY(advisedDate)}` + (`· Số: ${docNumber}` nếu có) ; sắp theo advisedDate rồi order.
- Mục rich: mỗi dòng khớp của `opinions`, `nextWeek`, `proposedSchedule`, `deputyOpinions` → hit cùng kind.
- Thứ tự hit trong một tuần: work → advisory → opinions → nextWeek → proposedSchedule → deputyOpinions.
- Nhóm theo tuần, tuần MỚI NHẤT trước (weekId giảm dần). Tuần không có hit thì bỏ. Văn bản tham mưu có `weekId` không có trong `weeks` vẫn ra nhóm riêng (meetingDate/period = null).
- tokens rỗng → [].

### 2. `components/weekly-report/HighlightText.tsx`
`<HighlightText text tokens />` render text, các khoảng từ `highlightRanges` bọc `<mark className="rounded-sm bg-yellow-200 px-0.5 text-inherit">`. Không dùng dangerouslySetInnerHTML.

### 3. `SectionSearchBox.tsx` — thêm chọn phạm vi
Props mới (giữ tương thích): `{ value, onChange, scope?: SearchScope, onScopeChange?: (s: SearchScope) => void, years?: string[], currentYear?: string }`.
- Khi có `onScopeChange`: bên trái/phải ô nhập (cùng hàng, desktop) là `<select>` gắn nhãn (aria-label "Phạm vi tìm"): "Tuần này", "Năm {currentYear}", các năm khác trong `years` ("Năm 2025"…), "Tất cả các năm". Mobile: select xuống dòng dưới ô nhập, cao ≥ 44px.
- Placeholder đổi theo phạm vi: tuần → như cũ; khác → "Tìm trong công việc, ý kiến, tuần tới, văn bản tham mưu…".
- Esc: nếu có chữ → xoá chữ (như cũ).

### 4. `components/weekly-report/GlobalSearchResults.tsx`
Props: `{ query: string; scope: SearchScope; weeks: WeeklyReport[]; currentWeekId: string; loadAdvisory?: () => Promise<AdvisoryDoc[]>; onYearsChange?: (years: string[]) => void; onClose: () => void }` (loadAdvisory mặc định = `() => listAdvisoryByDateRange('0000-01-01','9999-12-31')`; dev-preview truyền mock).
- Debounce query 200ms; tokens = `tokenizeQuery`.
- Tải advisory 1 lần (trạng thái đang tải: "Đang tải văn bản tham mưu…" nhưng VẪN hiện ngay kết quả từ weeks; lỗi: hộp đỏ `role="alert"` "Không tải được văn bản tham mưu: …", kết quả weeks vẫn hiện).
- Khung kết quả nằm ngay dưới ô tìm, viền bo, `max-h-[60vh] overflow-y-auto`, có tiêu đề dính trên: "**N** kết quả trong **M** tuần · Năm 2026" (hoặc "· Tất cả các năm") + nút "Đóng" (gọi onClose — trang sẽ đưa phạm vi về Tuần này và xoá chữ).
- Query rỗng: gợi ý "Gõ từ khoá để tìm trong công việc, ý kiến, tuần tới và văn bản tham mưu của Năm 2026." Không có kết quả: "Không tìm thấy nội dung khớp «…» trong Năm 2026." + gợi ý "Thử bỏ bớt từ khoá hoặc chọn Tất cả các năm."
- Mỗi nhóm tuần: dòng tiêu đề là `<Link href="/weekly-reports/{weekId}">` "Giao ban {formatDMY(meetingDate)} · kỳ {formatDM(periodStart)}–{formatDM(periodEnd)} · tháng {MM/YYYY}" (+ nhãn nhỏ "đang xem" nếu weekId = currentWeekId) + số kết quả bên phải. Nhóm không có meetingDate: "Tuần {weekId}".
- Mỗi hit: chip nhỏ tên mục (Công việc / Văn bản tham mưu / Ý kiến / Tuần tới / Đề xuất lịch / Ý kiến PGĐ — lấy từ RICH_SECTION_LABELS bỏ số thứ tự "2. ", "3. "), rồi `<HighlightText>`; `highlight` = true thì chữ đỏ đậm; `context` dòng nhỏ xám bên dưới (context của công việc con hiển thị "thuộc: {cha}" và cũng highlight).
- Giới hạn render 300 hit đầu, cuối khung ghi "Hiển thị 300/N kết quả — hãy thêm từ khoá để thu hẹp."
- Gọi `onYearsChange(availableYears(weeks, advisory))` khi weeks/advisory đổi.

### 5. Nối vào `[weekId]/page.tsx`
- State: `section1Query` (đã có), thêm `searchScope: SearchScope` mặc định `{kind:'week'}`, `searchYears: string[]` (khởi tạo `availableYears(weeks, [])`, cập nhật qua onYearsChange).
- `currentYear` = `weekId.slice(0,4)`.
- Phạm vi = 'week': y như hiện tại (truyền `filterQuery={section1Query}` cho WorkItemOutliner và AdvisoryList).
- Phạm vi ≠ 'week': render `<GlobalSearchResults>` ngay dưới SectionSearchBox; truyền `filterQuery=""` cho WorkItemOutliner và AdvisoryList (nội dung tuần hiện đầy đủ bên dưới, vẫn sửa được).
- onClose: `setSection1Query('')`, `setSearchScope({kind:'week'})`.
- Khi điều hướng sang tuần khác (weekId đổi) giữ nguyên query + phạm vi (để anh bấm qua lại các kết quả).

### 6. dev-preview
Thêm mock 3–4 tuần thuộc 2 năm (2025, 2026) có workItems (có con), sections opinions/nextWeek dạng Tiptap JSON (dùng chuỗi tiếng Việt có dấu, ví dụ "Đào tạo liên tục", "KSK NVQS") và MOCK_ADVISORY sẵn có; nối SectionSearchBox + GlobalSearchResults (loadAdvisory trả mock) giống trang thật.

### 7. Test `__tests__/weekly-report/global-search.test.ts` (vitest, hàm thuần)
Tối thiểu: highlightRanges có dấu/đ/hoa-thường/nhiều lần xuất hiện/khoảng trắng kép; sectionLines (docJson, fallback plainText, bỏ dòng rỗng); searchWeeklyReports: lọc năm, 'all', thứ tự tuần giảm dần, thứ tự kind, hit con có context, advisory gắn đúng tuần + tuần không tồn tại, từ khoá sai thứ tự không khớp; availableYears.

## Nghiệm thu (AC)
- AC1 `npx tsc --noEmit` sạch; `npx vitest run __tests__/weekly-report` tất cả PASS (test cũ không vỡ).
- AC2 highlightRanges trả đúng vị trí trên chuỗi gốc có dấu (`'Đào tạo ĐÀO'`,`['dao']` → `[[0,3],[8,11]]`).
- AC3 Phạm vi "Tuần này" hoạt động y như trước (lọc tại chỗ, sửa/xoá trên kết quả).
- AC4 Phạm vi Năm/Tất cả: tìm trong công việc (cả dòng con), văn bản tham mưu, Ý kiến, Tuần tới, Đề xuất lịch, Ý kiến PGĐ; nhóm theo tuần mới nhất trước; mỗi nhóm có link sang tuần đó; từ khoá được highlight.
- AC5 Văn bản tham mưu chỉ tải 1 lần (đổi năm/đổi chữ không gọi lại); weeks không đọc thêm Firestore.
- AC6 Trạng thái: rỗng, không kết quả, đang tải, lỗi, giới hạn 300.
- AC7 Đóng → về Tuần này, xoá chữ. Select phạm vi có nhãn, vùng bấm ≥44px mobile.
- AC8 dev-preview hiển thị được các AC4/AC6 với mock.

## Khi xong
Ghi `handoff/tasks/T-250-REPORT.md` theo `_RULES.md` (từng AC PASS/FAIL + bằng chứng file:dòng, file đã sửa, output tsc + vitest). KHÔNG commit. Ghi "chờ Claude verify".
