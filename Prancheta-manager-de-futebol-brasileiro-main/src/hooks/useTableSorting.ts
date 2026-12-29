import { useCallback, useMemo, useState } from 'react';

export type SortDirection = 'asc' | 'desc';

export interface TableSortState {
  columnId: string;
  direction: SortDirection;
}

export type SortValue = string | number | boolean | null | undefined;

export function compareSortValues(a: SortValue, b: SortValue, direction: SortDirection): number {
  const aNull = a === null || a === undefined || (typeof a === 'number' && Number.isNaN(a));
  const bNull = b === null || b === undefined || (typeof b === 'number' && Number.isNaN(b));
  if (aNull && bNull) return 0;
  if (aNull) return 1; // Always push N/D / null values to the bottom
  if (bNull) return -1;

  let cmp = 0;
  if (typeof a === 'number' && typeof b === 'number') {
    cmp = a - b;
  } else if (typeof a === 'boolean' && typeof b === 'boolean') {
    cmp = Number(a) - Number(b);
  } else {
    cmp = String(a).localeCompare(String(b), 'pt-BR', { sensitivity: 'base', numeric: true });
  }
  return direction === 'asc' ? cmp : -cmp;
}

export function sortRowsByAccessor<T>(
  rows: readonly T[],
  accessor: ((row: T) => SortValue) | undefined,
  direction: SortDirection
): T[] {
  if (!accessor) return [...rows];
  return [...rows].sort((a, b) => compareSortValues(accessor(a), accessor(b), direction));
}

export function useTableSorting<T>(
  rows: readonly T[],
  accessors: Record<string, (row: T) => SortValue>,
  initialSort: TableSortState
) {
  const [sort, setSort] = useState<TableSortState>(initialSort);

  const toggleSort = useCallback((columnId: string, defaultDirection: SortDirection = 'desc') => {
    setSort((prev) => {
      if (prev.columnId === columnId) {
        return {
          columnId,
          direction: prev.direction === 'desc' ? 'asc' : 'desc',
        };
      }
      return { columnId, direction: defaultDirection };
    });
  }, []);

  const sortedRows = useMemo(
    () => sortRowsByAccessor(rows, accessors[sort.columnId], sort.direction),
    [rows, accessors, sort.columnId, sort.direction]
  );

  return {
    sort,
    setSort,
    toggleSort,
    sortedRows,
  };
}
