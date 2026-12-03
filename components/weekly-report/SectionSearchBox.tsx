'use client'

import React from 'react'
import { Search, X } from 'lucide-react'

export interface SectionSearchBoxProps {
  value: string
  onChange: (value: string) => void
}

/** Search box for "1. KHTH": filters work items and advisory docs by ordered keywords. */
export function SectionSearchBox({ value, onChange }: SectionSearchBoxProps) {
  return (
    <div className="relative">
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
        placeholder="Lọc công việc và văn bản tham mưu theo từ khoá…"
        aria-label="Lọc công việc và văn bản tham mưu"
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
}
