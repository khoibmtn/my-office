/**
 * Monthly summary merge (anh Khôi, 03/12/2026) — pure, shared by the UI, clipboard and .md/.docx export.
 *
 * - Work items of all weeks in the month are listed once, in chronological order (week, then row order),
 *   without per-week headings. Routine work carried to the next week (pinned) repeats every week,
 *   so a line that appears again (same text, ignoring case/diacritics/spaces) is written only once,
 *   at its first position; its sub-points are merged and the red highlight kept if any week had it.
 * - Advisory docs are grouped by document type (config order); inside a type, by advised date.
 */
import { DEFAULT_DOC_TYPES, DOC_TYPE_PREFIX } from '@/types/weekly-report'
import type { AdvisoryDoc, DocTypeDef, WorkItem } from '@/types/weekly-report'
import { normalizeForSearch } from './fuzzy-match'

export interface MergedWorkChild {
  text: string
  highlight: boolean
}

export interface MergedWorkItem {
  text: string
  highlight: boolean
  /** Appears in more than one week (routine work written once). */
  repeated: boolean
  children: MergedWorkChild[]
}

/** `weeks` must already be in chronological order. */
export function mergeMonthWorkItems(
  weeks: Array<{ workItems?: WorkItem[] | null }>,
): MergedWorkItem[] {
  const out: MergedWorkItem[] = []
  const byKey = new Map<string, MergedWorkItem>()

  for (const week of weeks) {
    const items = [...(week.workItems ?? [])].sort((a, b) => a.order - b.order)
    for (const item of items) {
      const text = item.text.trim()
      const children = [...(item.children ?? [])]
        .sort((a, b) => a.order - b.order)
        .map((c) => ({ text: c.text.trim(), highlight: Boolean(c.highlight) }))
        .filter((c) => c.text !== '')
      if (!text && children.length === 0) continue

      const key = normalizeForSearch(text)
      // Lines with only sub-points (empty parent text) are never merged.
      const existing = key ? byKey.get(key) : undefined

      if (existing) {
        existing.repeated = true
        existing.highlight = existing.highlight || Boolean(item.highlight)
        const seen = new Set(existing.children.map((c) => normalizeForSearch(c.text)))
        for (const child of children) {
          const ck = normalizeForSearch(child.text)
          if (seen.has(ck)) continue
          seen.add(ck)
          existing.children.push(child)
        }
        continue
      }

      const merged: MergedWorkItem = {
        text,
        highlight: Boolean(item.highlight),
        repeated: false,
        children,
      }
      out.push(merged)
      if (key) byKey.set(key, merged)
    }
  }
  return out
}

export interface AdvisoryTypeGroup<T> {
  code: string
  label: string
  prefix: string
  docs: T[]
}

export function groupAdvisoryByType<T extends Pick<AdvisoryDoc, 'type' | 'advisedDate' | 'order'>>(
  docs: T[],
  types: DocTypeDef[] = DEFAULT_DOC_TYPES,
): AdvisoryTypeGroup<T>[] {
  const byType = new Map<string, Array<{ d: T; i: number }>>()
  docs.forEach((d, i) => {
    const list = byType.get(d.type)
    if (list) list.push({ d, i })
    else byType.set(d.type, [{ d, i }])
  })

  const sortedTypes = [...types].sort((a, b) => a.order - b.order)
  const known = new Set(sortedTypes.map((t) => t.code))
  const groups: AdvisoryTypeGroup<T>[] = []
  const push = (code: string, label: string) => {
    const list = byType.get(code)
    if (!list || list.length === 0) return
    groups.push({
      code,
      label,
      prefix: DOC_TYPE_PREFIX[code] ?? code,
      docs: list
        .sort((a, b) => a.d.advisedDate.localeCompare(b.d.advisedDate) || a.d.order - b.d.order || a.i - b.i)
        .map((x) => x.d),
    })
  }
  for (const t of sortedTypes) push(t.code, t.label)
  // Types removed from config are still listed, after the known ones.
  for (const code of Array.from(byType.keys())) if (!known.has(code)) push(code, code)
  return groups
}
