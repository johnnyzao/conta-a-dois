import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from '../ui'
import { Amount } from './Amount'

export function Metric({
  label,
  cents,
  detail,
}: {
  label: string
  cents: number
  detail?: string
}) {
  return (
    <div className="ec-metric">
      <span>{label}</span>
      <strong>
        <Amount cents={cents} />
      </strong>
      {detail && <small>{detail}</small>}
    </div>
  )
}

export function Table<T>({
  label,
  rows,
  columns,
  rowKey,
}: {
  label: string
  rows: readonly T[]
  columns: readonly { key: string; label: string; align?: 'end'; cell: (row: T) => ReactNode }[]
  rowKey: (row: T) => string
}) {
  return (
    <TableFrame label={label}>
      <thead>
        <tr>
          {columns.map(({ key, label: title, align }) => (
            <th scope="col" key={key} className={align === 'end' ? 'ec-end' : undefined}>
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map(({ key, cell, align }) => (
              <td key={key} className={align === 'end' ? 'ec-end' : undefined}>
                {cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </TableFrame>
  )
}

export function TableFrame({
  label,
  className = '',
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`ec-table-scroll ${className}`} role="region" aria-label={label} tabIndex={0}>
      <table className="ec-table">
        <caption className="sr-only">{label}</caption>
        {children}
      </table>
    </div>
  )
}

export function Pagination({
  page,
  pages,
  onPage,
}: {
  page: number
  pages: number
  onPage: (page: number) => void
}) {
  return (
    <nav className="ec-pagination" aria-label="Paginação">
      <IconButton label="Página anterior" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" />
      </IconButton>
      <span aria-live="polite">
        <span key={page} className="ec-page-number">
          {page} de {pages}
        </span>
      </span>
      <IconButton label="Página seguinte" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        <ChevronRight size={16} aria-hidden="true" />
      </IconButton>
    </nav>
  )
}
