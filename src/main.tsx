import { Component, type CSSProperties, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import {
  deleteRecoverableSave,
  listRecoverableSaves,
  resetLocalCache,
  type RecoverableSave,
} from './game/saveRecovery';
import { describeExportResult, exportJsonFile } from './platform/exportFile';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
  saves?: RecoverableSave[];
  note?: string;
  confirmingDelete?: boolean;
}

const secondaryButton: CSSProperties = {
  backgroundColor: '#1E293B',
  color: '#6CC4F5',
  border: '1px solid rgba(108, 196, 245, 0.4)',
  borderRadius: '6px',
  padding: '10px 16px',
  minHeight: '44px',
  fontWeight: 700,
  fontSize: '14px',
  cursor: 'pointer',
};

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'Erro inesperado ao iniciar o aplicativo.';
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('[Prancheta] Erro capturado na inicialização:', error, info.componentStack);
    void listRecoverableSaves()
      .then((saves) => this.setState({ saves }))
      .catch(() => this.setState({ saves: [] }));
  }

  handleReload = (): void => {
    try {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      if (window.location.search.includes('autostart')) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  handleResetCacheAndReload = async (): Promise<void> => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore
    }
    try {
      await resetLocalCache();
    } catch {
      // ignore
    }
    try {
      window.sessionStorage.clear();
    } catch {
      // ignore
    }
    this.handleReload();
  };

  handleExport = async (save: RecoverableSave): Promise<void> => {
    const result = await exportJsonFile(`prancheta-recuperado-${save.slotKey}.json`, save.json);
    this.setState({ note: describeExportResult(result) });
  };

  handleDelete = async (save: RecoverableSave): Promise<void> => {
    const deleted = await deleteRecoverableSave(save.slotKey);
    if (deleted) {
      this.handleReload();
      return;
    }
    this.setState({ confirmingDelete: false, note: 'Não foi possível apagar o save.' });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const saves = this.state.saves ?? [];
    const target = saves.find((save) => save.slotKey === 'auto') ?? saves[0];

    return (
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: '#0B1220',
          color: '#F5F7FA',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
          boxSizing: 'border-box',
          fontFamily: "'Source Sans 3', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            backgroundColor: '#172235',
            border: '1px solid rgba(108, 196, 245, 0.35)',
            borderRadius: '10px',
            padding: '20px',
            boxSizing: 'border-box',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div
            style={{
              fontSize: '12px',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: '#FFC53D',
              fontWeight: 700,
              marginBottom: '8px',
            }}
          >
            Prancheta — Recuperação de Sessão
          </div>
          <h1
            style={{
              fontSize: '24px',
              fontWeight: 800,
              margin: '0 0 10px 0',
              color: '#FFFFFF',
            }}
          >
            Algo impediu a tela de carregar
          </h1>
          <p
            style={{
              fontSize: '14px',
              lineHeight: 1.5,
              color: '#D9E2EA',
              margin: '0 0 14px 0',
            }}
          >
            Recarregue para voltar ao menu. Se o erro continuar, exporte seus saves antes de
            limpar o cache ou apagar uma carreira.
          </p>
          {this.state.message && (
            <pre
              style={{
                backgroundColor: '#0B1220',
                border: '1px solid rgba(214, 102, 102, 0.4)',
                borderRadius: '6px',
                padding: '10px 12px',
                fontSize: '12px',
                color: '#F8B4B4',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                margin: '0 0 18px 0',
              }}
            >
              {this.state.message}
            </pre>
          )}
          {saves.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              {saves.map((save) => (
                <button
                  key={save.slotKey}
                  type="button"
                  onClick={() => void this.handleExport(save)}
                  style={{ ...secondaryButton, textAlign: 'left' }}
                >
                  Exportar save: {save.label}
                </button>
              ))}
            </div>
          )}
          {this.state.note && (
            <p role="status" style={{ fontSize: '13px', color: '#D9E2EA', margin: '0 0 14px 0', overflowWrap: 'anywhere' }}>
              {this.state.note}
            </p>
          )}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                backgroundColor: '#157A3A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                padding: '10px 16px',
                minHeight: '44px',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
              }}
            >
              Recarregar aplicativo
            </button>
            <button
              type="button"
              onClick={() => {
                void this.handleResetCacheAndReload();
              }}
              style={{
                backgroundColor: '#1E293B',
                color: '#6CC4F5',
                border: '1px solid rgba(108, 196, 245, 0.4)',
                borderRadius: '6px',
                padding: '10px 16px',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
              }}
            >
              Limpar cache e preferências
            </button>
            {target && !this.state.confirmingDelete && (
              <button
                type="button"
                onClick={() => this.setState({ confirmingDelete: true })}
                style={{ ...secondaryButton, color: '#F8B4B4', borderColor: 'rgba(214, 102, 102, 0.5)' }}
              >
                Apagar save ({target.label})
              </button>
            )}
          </div>
          <p style={{ fontSize: '12px', color: '#A9B6C6', margin: '12px 0 0 0' }}>
            Limpar o cache mantém suas carreiras salvas.
          </p>
          {target && this.state.confirmingDelete && (
            <div role="group" aria-label="Confirmar exclusão" style={{ marginTop: '14px' }}>
              <p style={{ fontSize: '14px', color: '#F8B4B4', margin: '0 0 10px 0' }}>
                Apagar definitivamente {target.label}?
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => void this.handleDelete(target)}
                  style={{ ...secondaryButton, backgroundColor: '#9B2C2C', color: '#FFFFFF', border: 'none' }}
                >
                  Apagar definitivamente
                </button>
                <button type="button" onClick={() => this.setState({ confirmingDelete: false })} style={secondaryButton}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
}

// Recover cleanly once if a stale cached module chunk fails to preload
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    if (!window.sessionStorage.getItem('prancheta_preload_reloaded')) {
      window.sessionStorage.setItem('prancheta_preload_reloaded', '1');
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

// Ensure stale dev Service Workers never linger in development/preview sessions
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
    .catch(() => {});
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
