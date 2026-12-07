'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import {
  availableYears,
  type SearchScope,
} from '@/lib/weekly-report/global-search'
import { todayVN } from '@/lib/weekly-report/period'
import type { AdvisoryDoc, WeeklyReport } from '@/types/weekly-report'
import { GlobalSearchResults } from './GlobalSearchResults'

export interface WeeklySearchPanelProps {
  weeks: WeeklyReport[]
  currentWeekId: string
  loadAdvisory?: () => Promise<AdvisoryDoc[]>
  extraToolbar?: React.ReactNode
}

const SEARCH_STORAGE_KEY = 'weeklyReport.search'

function readSavedSearch(): { query: string; scope: SearchScope } | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SEARCH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as {
      query?: unknown
      scope?: { kind?: unknown; year?: unknown }
    }
    if (typeof parsed.query !== 'string' || !parsed.scope) return null
    if (parsed.scope.kind === 'all') {
      return { query: parsed.query, scope: { kind: 'all' } }
    }
    if (
      parsed.scope.kind === 'year' &&
      typeof parsed.scope.year === 'string' &&
      /^\d{4}$/.test(parsed.scope.year)
    ) {
      return {
        query: parsed.query,
        scope: { kind: 'year', year: parsed.scope.year },
      }
    }
    return null
  } catch {
    return null
  }
}

export function WeeklySearchPanel({
  weeks,
  currentWeekId,
  loadAdvisory,
  extraToolbar,
}: WeeklySearchPanelProps) {
  const currentYear = todayVN().slice(0, 4)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const skipPersistRef = useRef(false)
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<SearchScope>({
    kind: 'year',
    year: currentYear,
  })
  const [years, setYears] = useState<string[]>(() => availableYears(weeks, []))
  const [storageReady, setStorageReady] = useState(false)

  useEffect(() => {
    const saved = readSavedSearch()
    if (saved) {
      setQuery(saved.query)
      setScope(saved.scope)
    }
    setStorageReady(true)
  }, [])

  useEffect(() => {
    if (!storageReady || typeof window === 'undefined') return
    if (skipPersistRef.current) {
      skipPersistRef.current = false
      return
    }
    try {
      window.sessionStorage.setItem(
        SEARCH_STORAGE_KEY,
        JSON.stringify({ query, scope }),
      )
    } catch {
      // Search remains usable in memory when session storage is unavailable.
    }
  }, [query, scope, storageReady])

  const yearOptions = useMemo(() => {
    const values = new Set(years)
    values.add(currentYear)
    if (scope.kind === 'year') values.add(scope.year)
    return [...values].sort((a, b) => b.localeCompare(a))
  }, [currentYear, scope, years])

  const selectedScope =
    scope.kind === 'year' ? `year:${scope.year}` : 'all'

  const clearSearch = () => {
    skipPersistRef.current = true
    try {
      window.sessionStorage.removeItem(SEARCH_STORAGE_KEY)
    } catch {
      // Ignore unavailable session storage.
    }
    setQuery('')
    inputRef.current?.focus()
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <header className="space-y-1">
        <h2 className="text-base font-bold text-slate-900">Tìm kiếm trong giao ban</h2>
        <p className="text-sm text-slate-600">
          Tìm công việc, ý kiến, tuần tới, văn bản tham mưu… theo từ khoá; kết quả nhóm theo tuần.
        </p>
      </header>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            ref={inputRef}
            autoFocus
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) {
                event.preventDefault()
                clearSearch()
              }
            }}
            placeholder="Tìm trong công việc, ý kiến, tuần tới, văn bản tham mưu…"
            aria-label="Tìm trong toàn bộ giao ban"
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Xoá từ khoá tìm kiếm"
              title="Xoá tìm kiếm (Esc)"
              className="absolute right-1 top-1/2 inline-flex min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <select
          value={selectedScope}
          onChange={(event) => {
            const value = event.target.value
            if (value === 'all') {
              setScope({ kind: 'all' })
            } else if (value.startsWith('year:')) {
              setScope({ kind: 'year', year: value.slice('year:'.length) })
            }
          }}
          aria-label="Phạm vi tìm"
          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 sm:h-9 sm:w-auto sm:min-w-[170px]"
        >
          {yearOptions.map((year) => (
            <option key={year} value={`year:${year}`}>
              Năm {year}
            </option>
          ))}
          <option value="all">Tất cả các năm</option>
        </select>
      </div>

      {(extraToolbar || query) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>{extraToolbar}</div>
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:min-h-[32px]"
            >
              <X className="h-3.5 w-3.5" />
              Xoá tìm kiếm
            </button>
          )}
        </div>
      )}

      <GlobalSearchResults
        query={query}
        scope={scope}
        weeks={weeks}
        currentWeekId={currentWeekId}
        loadAdvisory={loadAdvisory}
        onYearsChange={setYears}
        fill
      />
    </section>
  )
}
