'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { listAdvisoryByDateRange } from '@/lib/weekly-report/firestore'
import { tokenizeQuery } from '@/lib/weekly-report/fuzzy-match'
import {
  availableYears,
  searchWeeklyReports,
  type HitKind,
  type SearchScope,
} from '@/lib/weekly-report/global-search'
import { formatDM, formatDMY } from '@/lib/weekly-report/period'
import {
  RICH_SECTION_LABELS,
  type AdvisoryDoc,
  type WeeklyReport,
} from '@/types/weekly-report'
import { HighlightText } from './HighlightText'

export interface GlobalSearchResultsProps {
  query: string
  scope: SearchScope
  weeks: WeeklyReport[]
  currentWeekId: string
  loadAdvisory?: () => Promise<AdvisoryDoc[]>
  onYearsChange?: (years: string[]) => void
  onClose?: () => void
  fill?: boolean
}

const RESULT_LIMIT = 300

let cachedAdvisory: Promise<AdvisoryDoc[]> | null = null

function loadAdvisoryOnce(): Promise<AdvisoryDoc[]> {
  if (!cachedAdvisory) {
    cachedAdvisory = listAdvisoryByDateRange('0000-01-01', '9999-12-31').catch((error) => {
      cachedAdvisory = null
      throw error
    })
  }
  return cachedAdvisory
}

const HIT_LABELS: Record<HitKind, string> = {
  work: 'Công việc',
  advisory: 'Văn bản tham mưu',
  opinions: RICH_SECTION_LABELS.opinions.replace(/^\d+\.\s*/, ''),
  nextWeek: RICH_SECTION_LABELS.nextWeek.replace(/^\d+\.\s*/, ''),
  proposedSchedule: RICH_SECTION_LABELS.proposedSchedule.replace(/^\d+\.\s*/, ''),
  deputyOpinions: RICH_SECTION_LABELS.deputyOpinions.replace(/^\d+\.\s*/, ''),
}

function scopeLabel(scope: SearchScope): string {
  return scope.kind === 'year' ? `Năm ${scope.year}` : 'Tất cả các năm'
}

function reportMonthLabel(reportMonth: string): string {
  const [year, month] = reportMonth.split('-')
  return `${month}/${year}`
}

export function GlobalSearchResults({
  query,
  scope,
  weeks,
  currentWeekId,
  loadAdvisory: loadAdvisoryProp,
  onYearsChange,
  onClose,
  fill = false,
}: GlobalSearchResultsProps) {
  const [debouncedQuery, setDebouncedQuery] = useState(query)
  const [advisory, setAdvisory] = useState<AdvisoryDoc[]>([])
  const [advisoryStatus, setAdvisoryStatus] = useState<
    'idle' | 'loading' | 'loaded' | 'error'
  >('idle')
  const [advisoryError, setAdvisoryError] = useState('')
  const advisoryLoadStartedRef = useRef(false)
  const mountedRef = useRef(true)
  const loadAdvisory = loadAdvisoryProp ?? loadAdvisoryOnce

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200)
    return () => clearTimeout(timer)
  }, [query])

  const tokens = useMemo(() => tokenizeQuery(debouncedQuery), [debouncedQuery])
  const groups = useMemo(
    () =>
      searchWeeklyReports({
        weeks,
        advisory,
        tokens,
        scope,
      }),
    [weeks, advisory, tokens, scope],
  )
  const totalHits = groups.reduce((total, group) => total + group.hits.length, 0)
  const label = scopeLabel(scope)

  useEffect(() => {
    onYearsChange?.(availableYears(weeks, advisory))
  }, [weeks, advisory, onYearsChange])

  useEffect(() => {
    if (
      scope.kind === 'week' ||
      debouncedQuery.trim() === '' ||
      advisoryLoadStartedRef.current
    ) {
      return
    }

    advisoryLoadStartedRef.current = true
    setAdvisoryStatus('loading')
    setAdvisoryError('')

    void Promise.resolve()
      .then(() => loadAdvisory())
      .then((docs) => {
        if (!mountedRef.current) return
        setAdvisory(docs)
        setAdvisoryStatus('loaded')
      })
      .catch((error: unknown) => {
        if (!mountedRef.current) return
        setAdvisoryError(error instanceof Error ? error.message : String(error))
        setAdvisoryStatus('error')
      })
  }, [debouncedQuery, loadAdvisory, scope.kind])

  const advisoryPending =
    scope.kind !== 'week' &&
    debouncedQuery.trim() !== '' &&
    (advisoryStatus === 'idle' || advisoryStatus === 'loading')

  let remaining = RESULT_LIMIT
  const renderedGroups = groups
    .map((group) => {
      const visibleHits = group.hits.slice(0, Math.max(0, remaining))
      remaining -= visibleHits.length
      return { group, visibleHits }
    })
    .filter(({ visibleHits }) => visibleHits.length > 0)

  return (
    <section
      aria-label="Kết quả tìm kiếm giao ban"
      className={
        fill ? '' : 'max-h-[60vh] overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-sm'
      }
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 ${
          fill ? 'pb-2' : 'sticky top-0 z-10 bg-white/95 px-3 py-2.5 backdrop-blur sm:px-4'
        }`}
      >
        <p className="text-sm text-slate-700">
          <strong className="text-slate-950">{totalHits} kết quả</strong> trong{' '}
          <strong className="text-slate-950">{groups.length} tuần</strong> · {label}
        </p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 sm:min-h-[32px]"
          >
            Đóng
          </button>
        )}
      </div>

      <div className={fill ? 'space-y-2 pt-2' : 'space-y-3 p-3 sm:p-4'}>
        {advisoryPending && (
          <div className="flex items-center gap-2 text-sm text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
            <span>Đang tải văn bản tham mưu…</span>
          </div>
        )}

        {advisoryStatus === 'error' && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            Không tải được văn bản tham mưu: {advisoryError}
          </div>
        )}

        {debouncedQuery.trim() === '' ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600">
            Gõ từ khoá để tìm trong công việc, ý kiến, tuần tới và văn bản tham mưu của {label}.
          </p>
        ) : tokens.length === 0 || (!advisoryPending && totalHits === 0) ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600">
            <p className="font-medium text-slate-800">
              Không tìm thấy nội dung khớp «{debouncedQuery.trim()}» trong {label}.
            </p>
            <p className="mt-1 text-xs">
              {scope.kind === 'all'
                ? 'Thử bỏ bớt từ khoá.'
                : 'Thử bỏ bớt từ khoá hoặc chọn Tất cả các năm.'}
            </p>
          </div>
        ) : null}

        {renderedGroups.map(({ group, visibleHits }) => {
          const period =
            group.periodStart && group.periodEnd
              ? `kỳ ${formatDM(group.periodStart)}–${formatDM(group.periodEnd)}`
              : null
          const month = group.reportMonth
            ? `tháng ${reportMonthLabel(group.reportMonth)}`
            : null
          const groupTitle = group.meetingDate
            ? `Giao ban ${formatDMY(group.meetingDate)}`
            : `Tuần ${group.weekId}`

          return (
            <article
              key={group.weekId}
              className="overflow-hidden rounded-lg border border-slate-200"
            >
              <div className="flex flex-col gap-0.5 bg-slate-50 px-3 py-1.5 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  href={`/weekly-reports/${group.weekId}`}
                  className="text-sm font-semibold text-blue-700 hover:text-blue-900 hover:underline"
                >
                  {groupTitle}
                  {period ? ` · ${period}` : ''}
                  {month ? ` · ${month}` : ''}
                  {group.weekId === currentWeekId && (
                    <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
                      đang xem
                    </span>
                  )}
                </Link>
                <span className="text-xs text-slate-500">{group.hits.length} kết quả</span>
              </div>

              <ul className="divide-y divide-slate-100 px-3">
                {visibleHits.map((hit, index) => (
                  <li
                    key={`${hit.kind}-${hit.advisoryId ?? index}-${index}`}
                    className="py-1.5"
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-px shrink-0 rounded bg-slate-100 px-1.5 py-px text-[11px] font-medium text-slate-600">
                        {HIT_LABELS[hit.kind]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm leading-snug break-words ${
                            hit.highlight ? 'font-bold text-red-700' : 'text-slate-900'
                          }`}
                        >
                          <HighlightText text={hit.text} tokens={tokens} />
                        </p>
                        {hit.context && (
                          <p className="mt-0.5 text-xs leading-snug text-slate-500 break-words">
                            {hit.kind === 'work' && 'thuộc: '}
                            <HighlightText text={hit.context} tokens={tokens} />
                          </p>
                        )}
                        {hit.extra && (
                          <p className="mt-0.5 text-xs leading-snug text-slate-500 break-words">
                            <HighlightText text={hit.extra} tokens={tokens} />
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          )
        })}

        {totalHits > RESULT_LIMIT && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Hiển thị {RESULT_LIMIT}/{totalHits} kết quả — hãy thêm từ khoá để thu hẹp.
          </p>
        )}
      </div>
    </section>
  )
}
