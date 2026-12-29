import { useCallback, useEffect, useState } from 'react';

export type TableDensityMode = 'essencial' | 'completo';

export interface TablePreferences {
  visibleColumnIds: string[];
  densityMode: TableDensityMode;
}

const STORAGE_PREFIX = 'prancheta:table-prefs:v1:';

export function useTablePreferences(
  tableKey: string,
  defaultVisibleColumnIds: string[],
  defaultDensity: TableDensityMode = 'completo'
) {
  const storageKey = `${STORAGE_PREFIX}${tableKey}`;

  const [prefs, setPrefs] = useState<TablePreferences>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(storageKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TablePreferences>;
        if (Array.isArray(parsed.visibleColumnIds) && parsed.visibleColumnIds.length > 0) {
          return {
            visibleColumnIds: parsed.visibleColumnIds,
            densityMode:
              parsed.densityMode === 'essencial' || parsed.densityMode === 'completo'
                ? parsed.densityMode
                : defaultDensity,
          };
        }
      }
    } catch {
      // Ignore storage quota or private browsing errors
    }
    return {
      visibleColumnIds: defaultVisibleColumnIds,
      densityMode: defaultDensity,
    };
  });

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(storageKey, JSON.stringify(prefs));
      }
    } catch {
      // Ignore storage write errors
    }
  }, [storageKey, prefs]);

  const toggleColumn = useCallback((columnId: string) => {
    setPrefs((prev) => {
      const exists = prev.visibleColumnIds.includes(columnId);
      if (exists && prev.visibleColumnIds.length <= 2) {
        return prev; // Always keep at least 2 columns visible
      }
      const next = exists
        ? prev.visibleColumnIds.filter((id) => id !== columnId)
        : [...prev.visibleColumnIds, columnId];
      return { ...prev, visibleColumnIds: next };
    });
  }, []);

  const setDensityMode = useCallback((densityMode: TableDensityMode) => {
    setPrefs((prev) => ({ ...prev, densityMode }));
  }, []);

  const resetPreferences = useCallback(() => {
    setPrefs({
      visibleColumnIds: defaultVisibleColumnIds,
      densityMode: defaultDensity,
    });
  }, [defaultDensity, defaultVisibleColumnIds]);

  return {
    visibleColumnIds: prefs.visibleColumnIds,
    densityMode: prefs.densityMode,
    toggleColumn,
    setDensityMode,
    resetPreferences,
  };
}
