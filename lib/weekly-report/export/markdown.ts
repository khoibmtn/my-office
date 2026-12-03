import {
  DEFAULT_WEEKLY_REPORT_CONFIG,
  RICH_SECTION_LABELS,
  type AdvisoryDoc,
  type RichSectionKey,
  type WeekPeriod,
  type WeeklyReport,
  type WeeklyReportConfig,
  type YearMonth,
} from '@/types/weekly-report'
import { formatAdvisoryLine, formatAdvisorySummary, sortAdvisoryForReport } from '../advisory-format'
import { formatDMY } from '../period'
import { tiptapToMarkdown } from './tiptap-markdown'
import { groupAdvisoryByType, mergeMonthWorkItems } from '../month-merge'

export interface WeekExportInput {
  week: WeeklyReport | (WeekPeriod & Partial<WeeklyReport>)
  advisory: AdvisoryDoc[]
  config: WeeklyReportConfig
  includeRichSections: boolean
}

export interface MonthExportInput {
  month: YearMonth
  weeks: Array<{ period: WeekPeriod; report: WeeklyReport | null; advisory: AdvisoryDoc[] }>
  config: WeeklyReportConfig
  includeRichSections: boolean
}

const RICH_SECTION_ORDER: RichSectionKey[] = [
  'opinions',
  'nextWeek',
  'proposedSchedule',
  'deputyOpinions',
]

function formatBulletText(text: string, highlight: boolean): string {
  const trimmed = text.trim()
  return highlight ? `**${trimmed}**` : trimmed
}

export function weekToMarkdown(input: WeekExportInput): string {
  const { week, advisory, config, includeRichSections } = input
  const displayDate = week.actualMeetingDate || week.meetingDate
  const title = config.reportTitle || DEFAULT_WEEKLY_REPORT_CONFIG.reportTitle
  const unitHeading =
    week.unitHeading || config.unitHeading || DEFAULT_WEEKLY_REPORT_CONFIG.unitHeading

  const lines: string[] = [
    formatDMY(displayDate),
    title,
    unitHeading,
    'Tình hình thực hiện nhiệm vụ tuần qua:',
  ]

  const workItems = [...(week.workItems ?? [])].sort((a, b) => a.order - b.order)
  for (const item of workItems) {
    const parentText = item.text.trim()
    const children = [...(item.children ?? [])]
      .sort((a, b) => a.order - b.order)
      .filter((c) => c.text.trim() !== '')

    if (!parentText && children.length === 0) continue
    if (parentText) {
      lines.push(`- ${formatBulletText(parentText, item.highlight)}`)
    }
    for (const child of children) {
      lines.push(`  - ${formatBulletText(child.text, child.highlight)}`)
    }
  }

  const sortedAdv = sortAdvisoryForReport(advisory, config.docTypes)
  lines.push(`- ${formatAdvisorySummary(sortedAdv, config.docTypes)}`)
  for (const doc of sortedAdv) {
    const advLine = formatAdvisoryLine(doc)
    if (!advLine) continue
    lines.push(`  - ${formatBulletText(advLine, doc.highlight)}`)
  }

  if (includeRichSections && week.sections) {
    for (const key of RICH_SECTION_ORDER) {
      const sec = week.sections[key]
      if (!sec) continue
      const body = tiptapToMarkdown(sec.docJson) || (sec.plainText?.trim() ?? '')
      if (!body) continue
      const label =
        key === 'deputyOpinions'
          ? config.deputySectionLabel || RICH_SECTION_LABELS.deputyOpinions
          : RICH_SECTION_LABELS[key]
      lines.push('', label, body)
    }
  }

  return lines.join('\n')
}

export function formatMonthLabel(month: YearMonth): string {
  const [y, m] = month.split('-')
  return m && y ? `${m}/${y}` : month
}

/**
 * Month summary (03/12/2026): one merged list for the whole month — not split by week.
 * Work items in chronological order with repeated (routine) lines written once; advisory docs grouped
 * by type, each type in advised-date order. Rich sections are per-meeting content and are not merged.
 */
export function monthToMarkdown(input: MonthExportInput): string {
  const { month, weeks, config } = input
  const unitHeading = config.unitHeading || DEFAULT_WEEKLY_REPORT_CONFIG.unitHeading
  const lines: string[] = [
    `Tổng hợp giao ban tháng ${formatMonthLabel(month)}`,
    unitHeading,
    'Tình hình thực hiện nhiệm vụ trong tháng:',
  ]

  for (const item of mergeMonthWorkItems(weeks.map((w) => ({ workItems: w.report?.workItems })))) {
    if (item.text) lines.push(`- ${formatBulletText(item.text, item.highlight)}`)
    for (const child of item.children) {
      lines.push(`${item.text ? '  ' : ''}- ${formatBulletText(child.text, child.highlight)}`)
    }
  }

  const allAdvisory = weeks.flatMap((w) => w.advisory)
  lines.push(`- ${formatAdvisorySummary(allAdvisory, config.docTypes)}`)
  for (const group of groupAdvisoryByType(allAdvisory, config.docTypes)) {
    lines.push(`  - ${group.label} (${group.docs.length}):`)
    for (const doc of group.docs) {
      const advLine = formatAdvisoryLine(doc)
      if (advLine) lines.push(`    - ${formatBulletText(advLine, doc.highlight)}`)
    }
  }

  return lines.join('\n')
}
