import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

function resolveManualChunk(rawId: string): string | undefined {
  const id = rawId.replace(/\\/g, '/');
  if (id.includes('/node_modules/three/')) {
    return 'vendor-three';
  }
  if (
    id.includes('/node_modules/react/') ||
    id.includes('/node_modules/react-dom/') ||
    id.includes('/node_modules/scheduler/')
  ) {
    return 'vendor-react';
  }
  if (id.includes('/node_modules/lucide-react/')) {
    return 'vendor-icons';
  }
  if (id.includes('/src/data/packs/')) {
    return 'data-packs';
  }
  if (
    id.includes('3DStage.tsx') ||
    id.includes('3DPreview.tsx')
  ) {
    return '3d-stages';
  }
  if (
    id.includes('MatchdayView.tsx') ||
    id.includes('LiveMatchPitch.tsx') ||
    id.includes('MatchPrepAndXRayPanels.tsx')
  ) {
    return 'view-matchday';
  }
  if (
    id.includes('ClubOpsView.tsx') ||
    id.includes('NegotiationModal.tsx') ||
    id.includes('MercadoRaizSection.tsx')
  ) {
    return 'view-clubops';
  }
  if (
    id.includes('NewGameWizard.tsx') ||
    id.includes('InteractiveSceneStage.tsx')
  ) {
    return 'view-scenes';
  }
  if (id.includes('/src/game/') || id.includes('/src/sim/')) {
    return 'game-engine';
  }
  if (
    id.includes('/src/components/data/') ||
    id.includes('/src/hooks/useTable') ||
    id.includes('/src/hooks/useResponsiveTable') ||
    id.includes('SquadDataCenter.tsx') ||
    id.includes('MarketComparisonCenter.tsx') ||
    id.includes('ClubOpsDataTables.tsx') ||
    id.includes('StandingsAndCalendarTables.tsx') ||
    id.includes('TacticalPitchSideTable.tsx')
  ) {
    return 'game-tables';
  }
  return undefined;
}

export default defineConfig(({ mode }) => {
  return {
    define:
      mode === 'store'
        ? { 'import.meta.env.VITE_STORE_PUBLIC_BUILD': JSON.stringify('true') }
        : undefined,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'assets/aistudio/*.jpeg',
        ],
        manifest: {
          id: '/',
          name: 'Prancheta — Gerenciador de Futebol Brasileiro',
          short_name: 'Prancheta',
          description:
            'Gerenciador de futebol brasileiro offline-first: tática, elenco, mercado, finanças e simulação rodada a rodada.',
          theme_color: '#D9E2EA',
          background_color: '#0B1220',
          display: 'standalone',
          orientation: 'any',
          scope: '/',
          start_url: '/',
          lang: 'pt-BR',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,jpeg}'],
          globIgnores: ['**/*.glb', '**/*.map'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: '/index.html',
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: resolveManualChunk,
        },
      },
    },
    // Pre-bundle core React and icon libraries at boot so lazy discovery
    // with HMR disabled cannot split modules across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
