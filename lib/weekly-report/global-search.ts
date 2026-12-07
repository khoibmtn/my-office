import { formatAdvisoryLine } from '@/lib/weekly-report/advisory-format'
import { tiptapToPlainText } from '@/lib/weekly-report/export/tiptap-markdown'
import { matchesOrderedTokens, normalizeForSearch } from '@/lib/weekly-report/fuzzy-match'
import { formatDMY } from '@/lib/weekly-report/period'
import type { AdvisoryDoc, WeeklyReport } from '@/types/weekly-report'

export type SearchScope =
  | { kind: 'week' }
  | { kind: 'year'; year: string }
  | { kind: 'all' }

export type HitKind =
  | 'work'
  | 'advisory'
  | 'opinions'
  | 'nextWeek'
  | 'proposedSchedule'
  | 'deputyOpinions'

export interface SearchHit {
  kind: HitKind
  text: string
  context?: string
  extra?: string
  highlight?: boolean
  advisoryId?: string
}

export interface WeekSearchGroup {
  weekId: string
  year: string
  meetingDate: string | null
  periodStart: string | null
  periodEnd: string | null
  reportMonth: string | null
  hits: SearchHit[]
}

const HIT_KIND_ORDER: HitKind[] = [
  'work',
  'advisory',
  'opinions',
  'nextWeek',
  'proposedSchedule',
  'deputyOpinions',
]

const RICH_KINDS = ['opinions', 'nextWeek', 'proposedSchedule', 'deputyOpinions'] as const

interface NormalizedWithMap {
  text: string
  starts: number[]
  ends: number[]
}

function normalizeCharacter(char: string): string {
  return char
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s/g, ' ')
}

function normalizeWithPositionMap(text: string): NormalizedWithMap {
  const starts: number[] = []
  const ends: number[] = []
  let normalized = ''
  let originalIndex = 0

  for (const char of text) {
    const nextOriginalIndex = originalIndex + char.length
    const chunk = normalizeCharacter(char)

    for (let i = 0; i < chunk.length; i++) {
      const value = chunk[i]
      if (value === ' ' && normalized.endsWith(' ')) {
        ends[ends.length - 1] = nextOriginalIndex
      } else {
        normalized += value
        starts.push(originalIndex)
        ends.push(nextOriginalIndex)
      }
    }

    originalIndex = nextOriginalIndex
  }

  return { text: normalized, starts, ends }
}

export function highlightRanges(text: string, tokens: string[]): Array<[number, number]> {
  const normalizedTokens = tokens
    .map((token) => normalizeForSearch(token))
    .filter(Boolean)

  if (normalizedTokens.length === 0 || !text) return []

  const normalizedText = normalizeWithPositionMap(text)
  const ranges: Array<[number, number]> = []

  for (const token of normalizedTokens) {
    let from = 0
    while (from <= normalizedText.text.length - token.length) {
      const at = normalizedText.text.indexOf(token, from)
      if (at < 0) break
      const start = normalizedText.starts[at]
      let end = normalizedText.ends[at + token.length - 1]
      if (start !== undefined && end !== undefined) {
        while (end < text.length && /[\u0300-\u036f]/.test(text[end])) end++
        ranges.push([start, end])
      }
      from = at + 1
    }
  }

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const merged: Array<[number, number]> = []
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end)
    } else {
      merged.push([start, end])
    }
  }
  return merged
}

export function sectionLines(
  section: { docJson?: string; plainText?: string } | null | undefined,
): string[] {
  if (!section) return []
  const rendered = tiptapToPlainText(section.docJson ?? '')
  const source = rendered.trim() ? rendered : (section.plainText ?? '')
  return source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line !== '[ảnh]')
}

interface HitBuckets {
  weekId: string
  year: string
  meetingDate: string | null
  periodStart: string | null
  periodEnd: string | null
  reportMonth: string | null
  hits: Record<HitKind, SearchHit[]>
}

function emptyHitBuckets(
  weekId: string,
  metadata: Partial<Omit<WeekSearchGroup, 'weekId' | 'year' | 'hits'>> = {},
): HitBuckets {
  return {
    weekId,
    year: weekId.slice(0, 4),
    meetingDate: metadata.meetingDate ?? null,
    periodStart: metadata.periodStart ?? null,
    periodEnd: metadata.periodEnd ?? null,
    reportMonth: metadata.reportMonth ?? null,
    hits: {
      work: [],
      advisory: [],
      opinions: [],
      nextWeek: [],
      proposedSchedule: [],
      deputyOpinions: [],
    },
  }
}

function advisoryLine(doc: AdvisoryDoc): string {
  return formatAdvisoryLine({ type: doc.type ?? '', title: doc.title ?? '' })
}

function advisorySourceText(doc: AdvisoryDoc): string {
  return (doc.sourceSnapshot ?? [])
    .map((source) => `${source.docNumber ?? ''} ${source.title ?? ''} ${source.sender ?? ''}`)
    .join(' ')
}

function advisoryHaystack(doc: AdvisoryDoc): string {
  const sourceText = advisorySourceText(doc)

  return [advisoryLine(doc), doc.docNumber, sourceText, doc.note]
    .filter(Boolean)
    .join(' ')
}

function advisoryExtra(doc: AdvisoryDoc, tokens: string[], line: string): string | undefined {
  if (matchesOrderedTokens(line, tokens)) return undefined

  const note = (doc.note ?? '').trim()
  if (note && matchesOrderedTokens(note, tokens)) return note

  for (const source of doc.sourceSnapshot ?? []) {
    const sourceHaystack = `${source.docNumber ?? ''} ${source.title ?? ''} ${source.sender ?? ''}`.trim()
    if (sourceHaystack && matchesOrderedTokens(sourceHaystack, tokens)) {
      const label = `${source.docNumber ?? ''} ${source.title ?? ''}`.replace(/\s+/g, ' ').trim()
      return `↩ ${label || source.sender || 'Văn bản gốc'}`.trim()
    }
  }

  const docNumber = (doc.docNumber ?? '').trim()
  return docNumber && matchesOrderedTokens(docNumber, tokens) ? `Số: ${docNumber}` : undefined
}

export function searchWeeklyReports(input: {
  weeks: Array<
    Pick<
      WeeklyReport,
      'id' | 'meetingDate' | 'periodStart' | 'periodEnd' | 'reportMonth' | 'workItems' | 'sections'
    >
  >
  advisory: AdvisoryDoc[]
  tokens: string[]
  scope: SearchScope
}): WeekSearchGroup[] {
  const { weeks, advisory, tokens, scope } = input
  if (tokens.length === 0 || scope.kind === 'week') return []

  const weekById = new Map(weeks.map((week) => [week.id, week]))
  const bucketsByWeek = new Map<string, HitBuckets>()

  const getBuckets = (weekId: string): HitBuckets => {
    const existing = bucketsByWeek.get(weekId)
    if (existing) return existing

    const week = weekById.get(weekId)
    const buckets = week
      ? emptyHitBuckets(week.id, {
          meetingDate: week.meetingDate,
          periodStart: week.periodStart,
          periodEnd: week.periodEnd,
          reportMonth: week.reportMonth,
        })
      : emptyHitBuckets(weekId)
    bucketsByWeek.set(weekId, buckets)
    return buckets
  }

  const matchesScopeYear = (weekId: string) =>
    scope.kind === 'all' || weekId.slice(0, 4) === scope.year

  const orderedWeeks = [...weeks].sort((a, b) => b.id.localeCompare(a.id))
  for (const week of orderedWeeks) {
    if (!matchesScopeYear(week.id)) continue
    const buckets = getBuckets(week.id)

    const workItems = [...(week.workItems ?? [])].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0),
    )
    for (const item of workItems) {
      const itemText = item.text ?? ''
      if (itemText && matchesOrderedTokens(itemText, tokens)) {
        buckets.hits.work.push({
          kind: 'work',
          text: itemText.trim(),
          highlight: item.highlight,
        })
      }

      const children = [...(item.children ?? [])].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      )
      for (const child of children) {
        const childText = child.text ?? ''
        if (childText && matchesOrderedTokens(childText, tokens)) {
          buckets.hits.work.push({
            kind: 'work',
            text: childText.trim(),
            context: itemText.trim() || undefined,
            highlight: child.highlight,
          })
        }
      }
    }

    const sections = week.sections ?? {}
    for (const kind of RICH_KINDS) {
      for (const line of sectionLines(sections[kind])) {
        if (matchesOrderedTokens(line, tokens)) {
          buckets.hits[kind].push({ kind, text: line })
        }
      }
    }
  }

  const orderedAdvisory = advisory
    .map((doc, index) => ({ doc, index }))
    .sort(
      (a, b) =>
        (a.doc.advisedDate ?? '').localeCompare(b.doc.advisedDate ?? '') ||
        (a.doc.order ?? 0) - (b.doc.order ?? 0) ||
        a.index - b.index,
    )

  for (const { doc } of orderedAdvisory) {
    const weekId = doc.weekId ?? ''
    if (!weekId || !matchesScopeYear(weekId)) continue
    if (!matchesOrderedTokens(advisoryHaystack(doc), tokens)) continue

    const buckets = getBuckets(weekId)
    const advisedDate = doc.advisedDate ?? ''
    const context = [
      advisedDate ? `Ngày ${formatDMY(advisedDate)}` : '',
      doc.docNumber ? `Số: ${doc.docNumber}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
    const line = advisoryLine(doc)
    buckets.hits.advisory.push({
      kind: 'advisory',
      text: line,
      context,
      extra: advisoryExtra(doc, tokens, line),
      highlight: doc.highlight,
      advisoryId: doc.id,
    })
  }

  return [...bucketsByWeek.values()]
    .map((buckets) => ({
      weekId: buckets.weekId,
      year: buckets.year,
      meetingDate: buckets.meetingDate,
      periodStart: buckets.periodStart,
      periodEnd: buckets.periodEnd,
      reportMonth: buckets.reportMonth,
      hits: HIT_KIND_ORDER.flatMap((kind) => buckets.hits[kind]),
    }))
    .filter((group) => group.hits.length > 0)
    .sort((a, b) => b.weekId.localeCompare(a.weekId))
}

export function availableYears(
  weeks: Array<{ id: string }>,
  advisory: Array<{ weekId: string }>,
): string[] {
  return [
    ...new Set(
      [...weeks.map((week) => week.id.slice(0, 4)), ...advisory.map((doc) => doc.weekId.slice(0, 4))]
        .filter(Boolean),
    ),
  ].sort((a, b) => b.localeCompare(a))
}
