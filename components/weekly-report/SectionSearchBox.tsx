'use client'

import React from 'react'
import { Search, X } from 'lucide-react'
import type { SearchScope } from '@/lib/weekly-report/global-search'

export interface SectionSearchBoxProps {
  value: string
  onChange: (value: string) => void
  scope?: SearchScope
  onScopeChange?: (scope: SearchScope) => void
  years?: string[]
  currentYear?: string
}

/** Search box for "1. KHTH": filters work items and advisory docs by ordered keywords. */
export function SectionSearchBox({
  value,
  onChange,
  scope = { kind: 'week' },
  onScopeChange,
  years = [],
  currentYear,
}: SectionSearchBoxProps) {
  const hasScopeSelect = Boolean(onScopeChange)
  const otherYears = years.filter((year) => year !== currentYear)
  const selectedScope =
    scope.kind === 'all' ? 'all' : scope.kind === 'year' ? `year:${scope.year}` : 'week'

  const handleScopeChange = (nextValue: string) => {
    if (!onScopeChange) return
    if (nextValue === 'week') onScopeChange({ kind: 'week' })
    else if (nextValue === 'all') onScopeChange({ kind: 'all' })
    else if (nextValue.startsWith('year:')) {
      onScopeChange({ kind: 'year', year: nextValue.slice('year:'.length) })
    }
  }

  const input = (
    <div className="relative min-w-0 flex-1">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault()
            onChange('')
          }
        }}
        placeholder={
          scope.kind === 'week'
            ? 'Lọc công việc và văn bản tham mưu theo từ khoá…'
            : 'Tìm trong công việc, ý kiến, tuần tới, văn bản tham mưu…'
        }
        aria-label={
          scope.kind === 'week'
            ? 'Lọc công việc và văn bản tham mưu'
            : 'Tìm trong toàn bộ giao ban'
        }
        title="Gõ các từ khoá theo thứ tự xuất hiện, không cần dấu; Esc để xoá"
        className="w-full min-h-[44px] sm:min-h-[36px] rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Xoá từ khoá lọc"
          title="Xoá lọc (Esc)"
          className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-md min-h-[40px] min-w-[40px] sm:min-h-[28px] sm:min-w-[28px] text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )

  if (!hasScopeSelect) {
    return input
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      {input}
      <select
        value={selectedScope}
        onChange={(event) => handleScopeChange(event.target.value)}
        aria-label="Phạm vi tìm"
        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 sm:order-first sm:h-9 sm:min-h-[36px] sm:w-auto sm:min-w-[150px]"
      >
        <option value="week">Tuần này</option>
        {currentYear && <option value={`year:${currentYear}`}>Năm {currentYear}</option>}
        {otherYears.map((year) => (
          <option key={year} value={`year:${year}`}>
            Năm {year}
          </option>
        ))}
        <option value="all">Tất cả các năm</option>
      </select>
    </div>
  )
}
