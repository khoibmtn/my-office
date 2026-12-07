# T-250 — correction 1 (Claude verify: FAIL một phần)

Giữ nguyên mọi quy tắc của brief T-250 và `handoff/tasks/_RULES.md`. Chỉ sửa các file của T-250. Sửa đúng các lỗi sau, thêm test cho lỗi 2 và 3, rồi chạy lại `npx tsc --noEmit` và `npx vitest run __tests__/weekly-report`, cập nhật `handoff/tasks/T-250-REPORT.md` (mục "Correction 1"). KHÔNG commit.

1. **Mất từ khoá + phạm vi khi bấm link sang tuần khác** (`app/(app)/weekly-reports/[weekId]/page.tsx` ~dòng 81-82). Next remount trang khi `weekId` đổi nên state về mặc định — vi phạm §5 "giữ nguyên query + phạm vi".
   Sửa: lưu `{ query, scope }` vào `sessionStorage` key `weeklyReport.globalSearch` mỗi khi đổi; khởi tạo state từ đó khi mount (đọc trong `useState(() => …)` có guard `typeof window`, hoặc trong useEffect một lần — tránh hydration mismatch: nếu dùng useEffect thì set state sau mount). Chỉ khôi phục khi scope ≠ 'week' (phạm vi Tuần này mở tuần mới thì ô lọc trống như cũ). Bấm Đóng → xoá key. Dữ liệu hỏng → bỏ qua.
   Văn bản tham mưu: cache kết quả `loadAdvisory` mặc định ở cấp module (biến `let cachedAdvisory: Promise<AdvisoryDoc[]> | null`) để remount/mở lại panel không tải lại; khi lỗi thì xoá cache để lần sau thử lại. Khi `loadAdvisory` được truyền từ props (dev-preview) thì không cache module.

2. **Crash khi dữ liệu thiếu trường** (`lib/weekly-report/global-search.ts` ~228, 233, 239, 259): dùng `item.children ?? []`, `(item.text ?? '')`, `(child.text ?? '')`, `(doc.advisedDate ?? '')`, `(doc.title ?? '')`, `weeks[i].workItems ?? []`, `sections ?? {}`. Test: tuần có workItem thiếu `children`/`text`, tuần thiếu `sections` → không throw.

3. **Highlight tách dấu với chuỗi NFD** (`global-search.ts` ~65-90): `highlightRanges('tạo'.normalize('NFD'), ['ta'])` phải trả `[[0,3]]` (bao luôn dấu nặng U+0323 đứng sau 'a'), `'Hà'.normalize('NFD')` + `['ha']` → `[[0,3]]`. Cách: sau khi có `end`, nới thêm qua các ký tự `̀-ͯ` liền sau trong chuỗi gốc. Test cho cả 2 ca + ca precomposed cũ vẫn đúng.

4. **Mobile: select phải nằm DƯỚI ô nhập** (`SectionSearchBox.tsx` ~83): đặt input trước select trong DOM, select dùng `sm:order-first` để desktop vẫn ở bên trái.

5. Thứ yếu (sửa luôn):
   - `aria-label` ô nhập theo phạm vi: Tuần này → "Lọc công việc và văn bản tham mưu"; khác → "Tìm trong toàn bộ giao ban".
   - Không hiện gợi ý "chọn Tất cả các năm" khi phạm vi đã là Tất cả (khi đó chỉ "Thử bỏ bớt từ khoá.").
   - Hit văn bản tham mưu khớp nhờ ghi chú/văn bản gốc mà dòng chính không có từ khoá: thêm dòng context thứ hai nhỏ hiển thị đoạn khớp (ghi chú hoặc "↩ {số} {tiêu đề VB gốc}") có highlight. Thêm trường tuỳ chọn `extra?: string` vào `SearchHit`.
   - dev-preview: thêm nút nhỏ "Mô phỏng lỗi tải tham mưu" (toggle làm `loadAdvisory` reject) để kiểm trạng thái lỗi.
