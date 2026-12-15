import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Card } from '../molecules/Card';
import { EmptyState } from '../molecules/EmptyState';

export type SortDirection = 'asc' | 'desc';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  sortField?: string;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: Array<DataTableColumn<T>>;
  data: T[];
  keyExtractor: (row: T, index: number) => string | number;
  loading?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  sortBy?: string;
  sortOrder?: SortDirection;
  onSort?: (field: string) => void;
  compact?: boolean;
  footer?: ReactNode;
  className?: string;
}

const ALIGN_CLASSES: Record<'left' | 'center' | 'right', string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  loading = false,
  loadingMessage = 'Cargando...',
  emptyMessage = 'No se encontraron registros.',
  sortBy,
  sortOrder,
  onSort,
  compact = false,
  footer,
  className,
}: DataTableProps<T>) {
  const cellPadding = compact ? 'px-3 py-2' : 'px-4 py-3';

  return (
    <Card padding="none" className={className}>
      {loading ? (
        <EmptyState loading message={loadingMessage} />
      ) : data.length === 0 ? (
        <EmptyState message={emptyMessage} />
      ) : (
        <div className="overflow-x-auto">
          <table className={`w-full border-collapse text-left ${compact ? 'text-xs' : 'text-sm'}`}>
            <thead>
              <tr className="border-b border-border bg-surface-subtle text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                {columns.map((col) => {
                  const alignClass = ALIGN_CLASSES[col.align ?? 'left'];
                  const field = col.sortField ?? col.key;
                  const isSorted = col.sortable && sortBy === field;

                  return (
                    <th key={col.key} className={`${cellPadding} ${alignClass} ${col.headerClassName ?? ''}`}>
                      {col.sortable && onSort ? (
                        <button
                          type="button"
                          onClick={() => onSort(field)}
                          className="inline-flex cursor-pointer items-center gap-1 font-semibold tracking-wider text-ink uppercase hover:text-brand-active"
                        >
                          <span>{col.header}</span>
                          {isSorted &&
                            (sortOrder === 'asc' ? (
                              <ArrowUp className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                            ) : (
                              <ArrowDown className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                            ))}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((row, idx) => (
                <tr key={keyExtractor(row, idx)} className="transition-colors hover:bg-brand-soft/40">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`${cellPadding} ${ALIGN_CLASSES[col.align ?? 'left']} ${col.cellClassName ?? ''}`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}


      {footer}
    </Card>
  );
}