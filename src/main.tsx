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

  handleClearAppCacheOnly = async (): Promise<void> => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.sessionStorage.clear();
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  handleResetLocalDataAndReload = async (): Promise<void> => {
    const confirmed = window.confirm(
      'Isso vai apagar as gravações locais e redefinir o Prancheta. Deseja continuar?'
    );
    if (!confirmed) return;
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
      const realKeys = [
        'prancheta:saves:v1',
        'prancheta:saves:index:v1',
        'prancheta:settings:v1',
        'prancheta:private_pack:v1',
        'prancheta:active_profile:v1',
        'prancheta_saves_v1',
        'prancheta_settings_v1',
      ];
      for (const key of realKeys) {
        window.localStorage.removeItem(key);
      }
      window.sessionStorage.clear();
      if ('indexedDB' in window) {
        window.indexedDB.deleteDatabase('prancheta_saves_db');
        window.indexedDB.deleteDatabase('prancheta_db');
      }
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
          backgroundColor: '#111412',
          color: '#F3F5F4',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: '500px',
            width: '100%',
            backgroundColor: '#191C1A',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderTop: '3px solid #C0392B',
            borderRadius: '4px',
            padding: '24px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#F59E0B',
              fontWeight: 700,
              marginBottom: '8px',
            }}
          >
            Prancheta — Recuperação de Sessão
          </div>
          <h1
            style={{
              fontSize: '22px',
              fontWeight: 800,
              margin: '0 0 10px 0',
              color: '#FFFFFF',
            }}
          >
            Algo impediu a tela de carregar
          </h1>
          <p
            style={{
              fontSize: '13px',
              lineHeight: 1.55,
              color: '#B6BEB8',
              margin: '0 0 14px 0',
            }}
          >
            Isso costuma acontecer após uma atualização com cache antigo no navegador. Tente
            recarregar ou limpar apenas o cache — suas carreiras salvas serão preservadas.
          </p>
          {this.state.message && (
            <pre
              style={{
                backgroundColor: '#111412',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                borderRadius: '2px',
                padding: '10px 12px',
                fontSize: '12px',
                color: '#FCA5A5',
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
                backgroundColor: '#2EA043',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '3px',
                padding: '10px 16px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Recarregar aplicativo
            </button>
            <button
              type="button"
              onClick={() => {
                void this.handleClearAppCacheOnly();
              }}
              style={{
                backgroundColor: '#232825',
                color: '#F3F5F4',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                borderRadius: '3px',
                padding: '10px 16px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Limpar cache (mantém saves)
            </button>
            <button
              type="button"
              onClick={() => {
                void this.handleResetLocalDataAndReload();
              }}
              style={{
                backgroundColor: 'transparent',
                color: '#FCA5A5',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                borderRadius: '3px',
                padding: '10px 14px',
                fontWeight: 700,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              Resetar dados locais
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

// Ensure stale Service Workers never linger in dev or inside native Capacitor/Tauri shells
const isNativeShell =
  typeof window !== 'undefined' &&
  ('__TAURI_INTERNALS__' in window ||
    Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    ));

if ((import.meta.env.DEV || isNativeShell) && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
    .catch(() => {});
}

// Rolagem estilo console: revela o filete fino de 4px apenas durante a rolagem e oculta 850ms depois
if (typeof window !== 'undefined') {
  const scrollTimers = new WeakMap<HTMLElement, number>();
  window.addEventListener(
    'scroll',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      target.setAttribute('data-scrolling', 'true');
      const prevTimer = scrollTimers.get(target);
      if (prevTimer !== undefined) {
        window.clearTimeout(prevTimer);
      }
      const nextTimer = window.setTimeout(() => {
        target.removeAttribute('data-scrolling');
        scrollTimers.delete(target);
      }, 850);
      scrollTimers.set(target, nextTimer);
    },
    { capture: true, passive: true }
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
