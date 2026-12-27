import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Search,
} from 'lucide-react';
import type { AuditCategory, AuditFinding, AuditSeverity } from '../types/apk';

interface DiagnosticsPanelProps {
  findings: AuditFinding[];
  resolvedIds: string[];
  onToggleResolved: (findingId: string) => void;
}

const CATEGORY_LABELS: Array<{ id: 'all' | AuditCategory; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'abi', label: 'ABI & 16KB' },
  { id: 'manifest', label: 'Manifesto' },
  { id: 'engine', label: 'Engine' },
  { id: 'build', label: 'Build & APIs' },
];

function SeverityIndicator({ severity }: { severity: AuditSeverity }) {
  switch (severity) {
    case 'critical':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Crítico</span>
        </span>
      );
    case 'high':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Alto</span>
        </span>
      );
    case 'warning':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Atenção</span>
        </span>
      );
    case 'ok':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Compatível</span>
        </span>
      );
  }
}

export function DiagnosticsPanel({
  findings,
  resolvedIds,
  onToggleResolved,
}: DiagnosticsPanelProps) {
  const [category, setCategory] = useState<'all' | AuditCategory>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.currentValue.toLowerCase().includes(q) ||
        item.targetValue.toLowerCase().includes(q) ||
        item.fixSummary.toLowerCase().includes(q)
      );
    });
  }, [findings, category, query]);

  return (
    <section id="diagnostico" aria-labelledby="diag-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="diag-heading" className="text-lg font-bold text-slate-900">
            01. Diagnóstico de Compatibilidade 2016 → 2026
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Marque cada requisito conforme aplicar as correções no seu projeto Android.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar diagnósticos"
            placeholder="Filtrar por ABI, SDK, permissão..."
            className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Categorias de diagnóstico"
        className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit max-w-full"
      >
        {CATEGORY_LABELS.map((tab) => {
          const active = category === tab.id;
          const count =
            tab.id === 'all'
              ? findings.length
              : findings.filter((f) => f.category === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-800">
            Nenhum item corresponde ao filtro atual.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Limpe a busca ou troque a categoria para visualizar todos os pontos de migração.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setQuery('');
            }}
            className="mt-3 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {filtered.map((finding) => {
            const isResolved = resolvedIds.includes(finding.id) || finding.severity === 'ok';
            const isExpanded = expandedId === finding.id;

            return (
              <div key={finding.id} className="p-4 transition-colors hover:bg-slate-50/70">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <input
                      id={`check-${finding.id}`}
                      type="checkbox"
                      checked={isResolved}
                      disabled={finding.severity === 'ok'}
                      onChange={() => onToggleResolved(finding.id)}
                      aria-label={`Marcar "${finding.title}" como resolvido`}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-blue-700 focus:ring-blue-600 disabled:cursor-default"
                    />
                    <div>
                      <label
                        htmlFor={`check-${finding.id}`}
                        className={`cursor-pointer text-sm font-semibold ${
                          isResolved && finding.severity !== 'ok'
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900'
                        }`}
                      >
                        {finding.title}
                      </label>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                        <span>
                          Atual: <span className="font-mono text-slate-800">{finding.currentValue}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Alvo 2026: <span className="font-mono text-blue-800">{finding.targetValue}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <SeverityIndicator severity={finding.severity} />
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : finding.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      <span>{isExpanded ? 'Ocultar detalhes' : 'Como corrigir'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 pl-7 text-xs leading-relaxed text-slate-700 md:grid-cols-2">
                    <div>
                      <div className="font-semibold text-slate-900">Impacto em 2026</div>
                      <p className="mt-1 text-slate-600">{finding.impact}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">Ação recomendada</div>
                      <p className="mt-1 text-slate-600">{finding.fixSummary}</p>
                      {finding.commandOrSnippet && (
                        <pre className="mt-2 overflow-x-auto rounded-md bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-100">
                          {finding.commandOrSnippet}
                        </pre>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
