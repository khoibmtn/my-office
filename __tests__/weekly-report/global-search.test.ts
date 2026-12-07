import { describe, expect, it } from 'vitest'
import {
  availableYears,
  highlightRanges,
  searchWeeklyReports,
  sectionLines,
} from '@/lib/weekly-report/global-search'
import type { AdvisoryDoc, WeeklyReport } from '@/types/weekly-report'

type SearchWeek = Parameters<typeof searchWeeklyReports>[0]['weeks'][number]

function richSection(plainText: string) {
  return {
    docJson: JSON.stringify({
      type: 'doc',
      content: (plainText ? plainText.split('\n') : []).map((text) => ({
        type: 'paragraph',
        content: [{ type: 'text', text }],
      })),
    }),
    plainText,
    updatedAt: null,
  }
}

function makeWeek(
  id: string,
  options: {
    workItems?: WeeklyReport['workItems']
    opinions?: string
    nextWeek?: string
    proposedSchedule?: string
    deputyOpinions?: string
  } = {},
): SearchWeek {
  return {
    id,
    meetingDate: id,
    periodStart: id,
    periodEnd: id,
    reportMonth: id.slice(0, 7),
    workItems: options.workItems ?? [],
    sections: {
      opinions: richSection(options.opinions ?? ''),
      nextWeek: richSection(options.nextWeek ?? ''),
      proposedSchedule: richSection(options.proposedSchedule ?? ''),
      deputyOpinions: richSection(options.deputyOpinions ?? ''),
    },
  }
}

function makeAdvisory(
  id: string,
  weekId: string,
  options: Partial<Pick<AdvisoryDoc, 'title' | 'docNumber' | 'advisedDate' | 'order' | 'note' | 'highlight'>> = {},
): AdvisoryDoc {
  return {
    id,
    type: 'CV',
    title: options.title ?? 'Đào tạo liên tục',
    docNumber: options.docNumber ?? '12/CV-KHTH',
    advisedDate: options.advisedDate ?? weekId,
    weekId,
    weekIdOverridden: false,
    sourceDocumentIds: [],
    sourceSnapshot: [],
    draftLink: null,
    draftDriveFileId: null,
    note: options.note ?? '',
    highlight: options.highlight ?? false,
    order: options.order ?? 0,
    taskId: null,
    createdAt: null,
    updatedAt: null,
  } as unknown as AdvisoryDoc
}

describe('highlightRanges', () => {
  it('maps diacritics and đ back to the original string positions', () => {
    expect(highlightRanges('Đào tạo ĐÀO', ['dao'])).toEqual([
      [0, 3],
      [8, 11],
    ])
  })

  it('finds every case-insensitive occurrence and spans collapsed double spaces', () => {
    expect(highlightRanges('Quản  trị quản trị', ['quan tri', 'tri'])).toEqual([
      [0, 9],
      [10, 18],
    ])
    expect(highlightRanges('A\tB', ['a b'])).toEqual([[0, 3]])
  })

  it('merges overlapping and adjacent ranges', () => {
    expect(highlightRanges('abcde', ['abc', 'cde'])).toEqual([[0, 5]])
  })

  it('returns no ranges for empty tokens', () => {
    expect(highlightRanges('Đào tạo', [])).toEqual([])
  })

  it('includes trailing combining marks for strings already normalized to NFD', () => {
    expect(highlightRanges('tạo'.normalize('NFD'), ['ta'])).toEqual([[0, 3]])
    expect(highlightRanges('Hà'.normalize('NFD'), ['ha'])).toEqual([[0, 3]])
  })
})

describe('sectionLines', () => {
  it('prefers Tiptap JSON and trims blank/image lines', () => {
    const docJson = JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '  Dòng một  ' }] },
        { type: 'paragraph' },
        { type: 'image', attrs: { src: 'https://example.test/a.png' } },
        { type: 'paragraph', content: [{ type: 'text', text: 'Dòng hai' }] },
      ],
    })

    expect(sectionLines({ docJson, plainText: 'dự phòng' })).toEqual(['Dòng một', 'Dòng hai'])
  })

  it('falls back to plainText when JSON is empty or invalid', () => {
    expect(sectionLines({ docJson: '{}', plainText: ' Dòng A\n\n[ảnh]\n Dòng B ' })).toEqual([
      'Dòng A',
      'Dòng B',
    ])
    expect(sectionLines({ docJson: '{not-json', plainText: 'Dòng dự phòng' })).toEqual([
      'Dòng dự phòng',
    ])
  })
})

describe('searchWeeklyReports', () => {
  const workItems: WeeklyReport['workItems'] = [
    {
      id: 'parent',
      text: 'Đào tạo nhân lực',
      highlight: false,
      pinned: false,
      order: 0,
      source: 'manual',
      taskId: null,
      children: [
        {
          id: 'child',
          text: 'Triển khai đào tạo liên tục',
          highlight: true,
          order: 0,
        },
      ],
    },
  ]

  const matchingWeek = makeWeek('2026-11-20', {
    workItems,
    opinions: 'Chỉ đạo đào tạo liên tục',
    nextWeek: 'Tiếp tục đào tạo',
    proposedSchedule: 'Lịch đào tạo',
    deputyOpinions: 'PGĐ giao đào tạo',
  })

  it('filters a specific year and returns all matching kinds in the required order', () => {
    const groups = searchWeeklyReports({
      weeks: [matchingWeek, makeWeek('2025-11-21', { opinions: 'Đào tạo năm cũ' })],
      advisory: [makeAdvisory('adv-1', '2026-11-20')],
      tokens: ['dao', 'tao'],
      scope: { kind: 'year', year: '2026' },
    })

    expect(groups).toHaveLength(1)
    expect(groups[0].weekId).toBe('2026-11-20')
    expect(groups[0].hits.map((hit) => hit.kind)).toEqual([
      'work',
      'work',
      'advisory',
      'opinions',
      'nextWeek',
      'proposedSchedule',
      'deputyOpinions',
    ])
    expect(groups[0].hits[1]).toMatchObject({
      text: 'Triển khai đào tạo liên tục',
      context: 'Đào tạo nhân lực',
      highlight: true,
    })
    expect(groups[0].hits[2]).toMatchObject({
      advisoryId: 'adv-1',
      context: 'Ngày 20/11/2026 · Số: 12/CV-KHTH',
    })
  })

  it('searches every year and sorts week groups newest first', () => {
    const groups = searchWeeklyReports({
      weeks: [
        makeWeek('2025-01-03', { opinions: 'Đào tạo A' }),
        makeWeek('2026-01-02', { opinions: 'Đào tạo B' }),
      ],
      advisory: [makeAdvisory('adv-2024', '2024-03-01')],
      tokens: ['dao'],
      scope: { kind: 'all' },
    })

    expect(groups.map((group) => group.weekId)).toEqual(['2026-01-02', '2025-01-03', '2024-03-01'])
  })

  it('puts advisory for a missing week in its own group with null metadata', () => {
    const groups = searchWeeklyReports({
      weeks: [],
      advisory: [makeAdvisory('adv-missing', '2025-12-05')],
      tokens: ['dao'],
      scope: { kind: 'all' },
    })

    expect(groups).toEqual([
      expect.objectContaining({
        weekId: '2025-12-05',
        year: '2025',
        meetingDate: null,
        periodStart: null,
        periodEnd: null,
        reportMonth: null,
      }),
    ])
  })

  it('searches advisory source metadata and notes', () => {
    const advisory = makeAdvisory('adv-source', '2026-11-20', {
      title: 'Về lịch trực',
      note: 'KSK NVQS cần chuẩn bị',
    })
    advisory.sourceSnapshot = [
      {
        id: 'doc-1',
        docNumber: '88/SYT-NVY',
        title: 'Hướng dẫn chuyên môn',
        sender: 'Sở Y tế',
        issueDate: null,
      },
    ]

    const groups = searchWeeklyReports({
      weeks: [makeWeek('2026-11-20')],
      advisory: [advisory],
      tokens: ['ksk', 'nvqs'],
      scope: { kind: 'all' },
    })

    expect(groups[0].hits).toHaveLength(1)
    expect(groups[0].hits[0].text).toBe('CV Về lịch trực')
    expect(groups[0].hits[0].extra).toBe('KSK NVQS cần chuẩn bị')
  })

  it('shows the matching source-document snippet as advisory extra context', () => {
    const advisory = makeAdvisory('adv-source-extra', '2026-11-20', {
      title: 'Về lịch trực',
    })
    advisory.sourceSnapshot = [
      {
        id: 'doc-1',
        docNumber: '88/SYT-NVY',
        title: 'Hướng dẫn chuyên môn',
        sender: 'Sở Y tế',
        issueDate: null,
      },
    ]

    const groups = searchWeeklyReports({
      weeks: [makeWeek('2026-11-20')],
      advisory: [advisory],
      tokens: ['syt', 'nvy'],
      scope: { kind: 'all' },
    })

    expect(groups[0].hits[0].extra).toBe('↩ 88/SYT-NVY Hướng dẫn chuyên môn')
  })

  it('does not match keywords out of order and returns nothing for an empty query or week scope', () => {
    const input = {
      weeks: [matchingWeek],
      advisory: [makeAdvisory('adv-1', '2026-11-20')],
    }

    expect(
      searchWeeklyReports({
        ...input,
        tokens: ['tao', 'dao'],
        scope: { kind: 'all' },
      }),
    ).toEqual([])
    expect(
      searchWeeklyReports({
        ...input,
        tokens: [],
        scope: { kind: 'all' },
      }),
    ).toEqual([])
    expect(
      searchWeeklyReports({
        ...input,
        tokens: ['dao'],
        scope: { kind: 'week' },
      }),
    ).toEqual([])
  })

  it('does not throw when work items, sections or advisory fields are missing', () => {
    const incompleteWeeks = [
      {
        id: '2026-11-20',
        meetingDate: '2026-11-20',
        periodStart: '2026-11-13',
        periodEnd: '2026-11-19',
        reportMonth: '2026-11',
        workItems: [
          {
            id: 'broken-work',
            text: undefined,
            children: undefined,
            order: 0,
          },
        ],
        sections: undefined,
      },
      {
        id: '2026-11-13',
        meetingDate: '2026-11-13',
        periodStart: '2026-11-06',
        periodEnd: '2026-11-12',
        reportMonth: '2026-11',
        workItems: undefined,
        sections: {
          opinions: null,
        },
      },
    ] as unknown as SearchWeek[]
    const incompleteAdvisory = {
      id: 'broken-advisory',
      type: 'CV',
      title: undefined,
      docNumber: null,
      advisedDate: undefined,
      weekId: '2026-11-20',
      order: 0,
      note: '',
      sourceSnapshot: [],
    } as unknown as AdvisoryDoc

    expect(() =>
      searchWeeklyReports({
        weeks: incompleteWeeks,
        advisory: [incompleteAdvisory],
        tokens: ['bat-ky'],
        scope: { kind: 'all' },
      }),
    ).not.toThrow()
  })
})

describe('availableYears', () => {
  it('returns unique years in descending order from weeks and advisory', () => {
    expect(
      availableYears(
        [{ id: '2025-01-03' }, { id: '2026-01-02' }, { id: '2025-02-07' }],
        [{ weekId: '2024-03-01' }, { weekId: '2026-04-03' }],
      ),
    ).toEqual(['2026', '2025', '2024'])
  })
})
