import React from 'react'
import { highlightRanges } from '@/lib/weekly-report/global-search'

export interface HighlightTextProps {
  text: string
  tokens: string[]
}

export function HighlightText({ text, tokens }: HighlightTextProps) {
  const ranges = highlightRanges(text, tokens)
  if (ranges.length === 0) return <>{text}</>

  const parts: React.ReactNode[] = []
  let cursor = 0
  ranges.forEach(([start, end], index) => {
    if (start > cursor) parts.push(text.slice(cursor, start))
    parts.push(
      <mark
        key={`${start}-${end}-${index}`}
        className="rounded-sm bg-yellow-200 px-0.5 text-inherit"
      >
        {text.slice(start, end)}
      </mark>,
    )
    cursor = end
  })
  if (cursor < text.length) parts.push(text.slice(cursor))

  return <>{parts}</>
}
