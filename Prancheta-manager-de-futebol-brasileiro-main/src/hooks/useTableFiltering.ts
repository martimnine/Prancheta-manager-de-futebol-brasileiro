import { useMemo } from 'react';

export function normalizeTableSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterRowsWithPredicates<T>(
  rows: readonly T[],
  searchQuery: string,
  searchAccessor: (row: T) => string,
  predicates: Array<(row: T) => boolean>
): T[] {
  const q = normalizeTableSearch(searchQuery);
  return rows.filter((row) => {
    if (q && !normalizeTableSearch(searchAccessor(row)).includes(q)) {
      return false;
    }
    for (const pred of predicates) {
      if (!pred(row)) return false;
    }
    return true;
  });
}

export function useTableFiltering<T>(
  rows: readonly T[],
  searchQuery: string,
  searchAccessor: (row: T) => string,
  predicates: Array<(row: T) => boolean>
) {
  return useMemo(
    () => filterRowsWithPredicates(rows, searchQuery, searchAccessor, predicates),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, searchQuery, searchAccessor, ...predicates]
  );
}
