import { useMemo, useState } from 'react'

/**
 * Client-side search + pagination over an already-loaded array (for endpoints that return all
 * rows). The page is clamped in render, so narrowing the data never leaves you on an empty page.
 */
export function useClientTable<T>(
  rows: T[],
  searchOf: (row: T) => Array<string | null | undefined>,
  pageSize = 14,
): {
  rows: T[]
  total: number
  page: number
  limit: number
  search: string
  setSearch: (v: string) => void
  setPage: (v: number) => void
  setLimit: (v: number) => void
} {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(pageSize)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => searchOf(r).some((v) => (v ?? '').toLowerCase().includes(q)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, search])

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * limit, safePage * limit)

  return {
    rows: paged,
    total,
    page: safePage,
    limit,
    search,
    setSearch: (v: string) => {
      setSearch(v)
      setPage(1)
    },
    setPage,
    setLimit: (v: number) => {
      setLimit(v)
      setPage(1)
    },
  }
}
