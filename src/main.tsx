import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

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
  }

  handleReload = (): void => {
    try {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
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
      window.localStorage.removeItem('prancheta_saves_v1');
      window.localStorage.removeItem('prancheta_settings_v1');
      window.localStorage.removeItem('prancheta_private_datapack_v1');
      window.localStorage.removeItem('prancheta_active_dataprofile_v1');
      window.sessionStorage.clear();
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: '#0B1220',
          color: '#F5F7FA',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            backgroundColor: '#172235',
            border: '1px solid rgba(108, 196, 245, 0.35)',
            borderRadius: '10px',
            padding: '24px',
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
            Isso costuma acontecer após uma atualização com cache antigo ou dados locais
            incompatíveis no navegador.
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
              Limpar cache local e reiniciar
            </button>
          </div>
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
