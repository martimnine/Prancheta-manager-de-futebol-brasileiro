import { Capacitor, type PluginListenerHandle } from '@capacitor/core';

export interface NativeAppAdapter {
  onBack(listener: () => void): Promise<PluginListenerHandle>;
  onPause(listener: () => void): Promise<PluginListenerHandle>;
  exit(): Promise<void>;
}

const capacitorApp: NativeAppAdapter = {
  async onBack(listener) {
    const { App } = await import('@capacitor/app');
    return App.addListener('backButton', () => listener());
  },
  async onPause(listener) {
    const { App } = await import('@capacitor/app');
    return App.addListener('pause', listener);
  },
  async exit() {
    const { App } = await import('@capacitor/app');
    await App.exitApp();
  },
};

export function getNativeApp(): NativeAppAdapter | null {
  try {
    return Capacitor.getPlatform() === 'android' ? capacitorApp : null;
  } catch {
    return null;
  }
}

/** Registra um ouvinte assíncrono e garante a remoção mesmo se ela vier antes do registro. */
export function attachNativeListener(register: () => Promise<PluginListenerHandle>): () => void {
  let removed = false;
  let handle: PluginListenerHandle | null = null;
  register()
    .then((created) => {
      if (removed) void created.remove();
      else handle = created;
    })
    .catch(() => undefined);
  return () => {
    removed = true;
    void handle?.remove();
    handle = null;
  };
}
