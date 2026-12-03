import { describe, expect, it } from 'vitest'
import { groupAdvisoryByType, mergeMonthWorkItems } from '@/lib/weekly-report/month-merge'
import type { WorkItem } from '@/types/weekly-report'

const item = (id: string, text: string, o: Partial<WorkItem> = {}): WorkItem => ({
  id, text, highlight: false, pinned: false, order: 0, source: 'manual', taskId: null, children: [], ...o,
})

describe('mergeMonthWorkItems', () => {
  it('keeps chronological order and writes a repeated (carried) line once, merging sub-points', () => {
    const merged = mergeMonthWorkItems([
      { workItems: [
        item('a', 'Đảm bảo công việc thường xuyên', { pinned: true, children: [{ id: 'c1', text: 'Trực', highlight: false, order: 0 }] }),
        item('b', 'Việc tuần 1', { order: 1 }),
      ] },
      { workItems: [
        item('a2', 'đảm bảo  công việc thường xuyên', { pinned: true, source: 'carried', highlight: true,
          children: [{ id: 'c2', text: 'trực', highlight: false, order: 0 }, { id: 'c3', text: 'Họp', highlight: false, order: 1 }] }),
        item('c', 'Việc tuần 2', { order: 1 }),
      ] },
    ])
    expect(merged.map((m) => m.text)).toEqual(['Đảm bảo công việc thường xuyên', 'Việc tuần 1', 'Việc tuần 2'])
    expect(merged[0].repeated).toBe(true)
    expect(merged[0].highlight).toBe(true)
    expect(merged[0].children.map((c) => c.text)).toEqual(['Trực', 'Họp'])
  })

  it('skips empty rows and sorts by row order inside a week', () => {
    const merged = mergeMonthWorkItems([{ workItems: [item('x', 'Sau', { order: 2 }), item('y', '  ', { order: 0 }), item('z', 'Trước', { order: 1 })] }])
    expect(merged.map((m) => m.text)).toEqual(['Trước', 'Sau'])
  })
})

describe('groupAdvisoryByType', () => {
  it('groups by config type order, each group by advised date', () => {
    const groups = groupAdvisoryByType([
      { type: 'KH', advisedDate: '2026-11-05', order: 0, id: 'k1' },
      { type: 'CV', advisedDate: '2026-11-20', order: 0, id: 'c2' },
      { type: 'CV', advisedDate: '2026-11-03', order: 1, id: 'c1' },
    ] as any)
    expect(groups.map((g) => g.code)).toEqual(['CV', 'KH'])
    expect(groups[0].docs.map((d: any) => d.id)).toEqual(['c1', 'c2'])
  })
})
