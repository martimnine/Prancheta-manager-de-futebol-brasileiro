/**
 * Configuração oficial do Capacitor para empacotamento Android APK (100% offline-first).
 * Compatível com `npx cap sync android` sem exigir dependência de tipos em builds web/CI.
 */
interface CapacitorOfflineConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  server?: {
    androidScheme?: 'https' | 'http';
    cleartext?: boolean;
  };
  android?: {
    backgroundColor?: string;
    allowMixedContent?: boolean;
    captureInput?: boolean;
    webContentsDebuggingEnabled?: boolean;
  };
}

const config: CapacitorOfflineConfig = {
  appId: 'com.prancheta.manager',
  appName: 'Prancheta',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#060D1A',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
