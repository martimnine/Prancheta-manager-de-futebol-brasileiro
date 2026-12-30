import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

const CODE_SPLITTING_GROUPS = [
  {
    name: 'vendor-three-addons',
    test: /[\\/]node_modules[\\/]three[\\/]examples[\\/]/,
    priority: 40,
  },
  {
    name: 'vendor-three-core',
    test: /[\\/]node_modules[\\/]three[\\/]build[\\/]three\.core\.js/,
    priority: 39,
  },
  {
    name: 'vendor-three-engine',
    test: /[\\/]node_modules[\\/]three[\\/]/,
    priority: 38,
  },
  {
    name: 'vendor-react',
    test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
    priority: 35,
  },
  {
    name: 'data-packs',
    test: /[\\/]src[\\/]data[\\/]packs[\\/]/,
    priority: 30,
  },
  {
    name: '3d-portraits',
    test: /(Player3DPreview|Coach3DPreview)\.tsx/,
    priority: 28,
  },
  {
    name: '3d-press',
    test: /PressConference3DStage\.tsx/,
    priority: 28,
  },
  {
    name: '3d-ceremony',
    test: /Ceremony3DStage\.tsx/,
    priority: 28,
  },
  {
    name: '3d-highlights',
    test: /MatchHighlight3DStage\.tsx/,
    priority: 28,
  },
  {
    name: 'view-matchday',
    test: /(MatchdayView|LiveMatchPitch|MatchPrepAndXRayPanels)\.tsx/,
    priority: 25,
  },
  {
    name: 'view-clubops',
    test: /(ClubOpsView|NegotiationModal|MercadoRaizSection)\.tsx/,
    priority: 25,
  },
  {
    name: 'view-scenes',
    test: /(NewGameWizard|InteractiveSceneStage)\.tsx/,
    priority: 25,
  },
  {
    name: 'game-tables',
    test: /([\\/]src[\\/]components[\\/]data[\\/]|[\\/]src[\\/]hooks[\\/]use(Responsive)?Table|(SquadDataCenter|MarketComparisonCenter|ClubOpsDataTables|StandingsAndCalendarTables|TacticalPitchSideTable)\.tsx)/,
    priority: 22,
  },
  {
    name: 'game-engine',
    test: /[\\/]src[\\/](game|sim)[\\/]/,
    priority: 20,
  },
];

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
      chunkSizeWarningLimit: 700,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: CODE_SPLITTING_GROUPS,
          },
        },
      },
    },
    // Pre-bundle core React at boot so lazy discovery
    // with HMR disabled cannot split modules across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client'],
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
