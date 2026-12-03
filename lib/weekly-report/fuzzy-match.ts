/**
 * Ordered-keyword fuzzy matching for the weekly-report "1. KHTH" search box.
 *
 * A text matches when every keyword of the query appears in it, in the same
 * order as typed, with any amount of other text before, between or after.
 * Case- and diacritic-insensitive ("dao tao" matches "Đào tạo").
 */

export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function tokenizeQuery(query: string): string[] {
  const normalized = normalizeForSearch(query)
  return normalized ? normalized.split(' ') : []
}

/** True when all tokens occur in `text` in order. Empty token list matches everything. */
export function matchesOrderedTokens(text: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true
  const haystack = normalizeForSearch(text)
  let from = 0
  for (const token of tokens) {
    const at = haystack.indexOf(token, from)
    if (at < 0) return false
    from = at + token.length
  }
  return true
}
