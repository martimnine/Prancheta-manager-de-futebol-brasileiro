import 'dotenv/config';
import express, { type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerPranchetaTtsRoute } from './src/prancheta-audio-addon/server/pranchetaTtsRoute';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      footballDataConfigured: Boolean(process.env.FOOTBALL_DATA_API_KEY?.trim()),
      broadcastTtsConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  registerPranchetaTtsRoute(app);

  // ---------------------------------------------------------------------------
  // Mega Blueprint: Official/Authorized Data Sources, Cached Proxy & Auditor
  // ---------------------------------------------------------------------------
  const FOOTBALL_DATA_CACHE_TTL_MS = 5 * 60 * 1000;
  const footballDataCache = new Map<string, { expiresAt: number; payload: unknown }>();
  let footballDataLastCallAt = 0;

  app.get('/api/data/sources', (_req, res) => {
    const hasFootballDataKey = Boolean(process.env.FOOTBALL_DATA_API_KEY?.trim());
    res.json({
      scrapingDisabled: true,
      scrapingPolicy:
        'Nenhum scraping de EA FC, PES, SoFIFA ou bases proprietárias é realizado. Ratings utilizam fonte aberta CC0 + arquivos privados importados pelo usuário + fórmula derivada auditável.',
      sources: [
        {
          id: 'openfootball-cc0',
          name: 'OpenFootball / Football.TXT',
          license: 'CC0-1.0',
          mode: 'local-parser',
          configured: true,
          notes: 'Parser local offline-first disponível no modal de DataPacks.',
        },
        {
          id: 'football-data-org',
          name: 'football-data.org API v4',
          license: 'API Oficial (Chave do Usuário)',
          mode: 'server-proxy',
          configured: hasFootballDataKey,
          cacheTtlMs: FOOTBALL_DATA_CACHE_TTL_MS,
          notes: hasFootballDataKey
            ? 'Proxy autenticado no servidor ativo com cache de 5 minutos.'
            : 'Chave FOOTBALL_DATA_API_KEY não configurada no servidor; utilizando catálogo local privado/CC0.',
        },
        {
          id: 'google-drive-private',
          name: 'Google Drive (Assets Privados)',
          license: 'Uso Pessoal Privado (OAuth Client-Side Read-Only)',
          mode: 'client-oauth-read-only',
          configured: true,
          notes: 'Sincronizado exclusivamente no navegador após consentimento OAuth do usuário e apenas no perfil privado.',
        },
      ],
    });
  });

  async function proxyFootballData(endpointPath: string, res: Response) {
    const apiKey = process.env.FOOTBALL_DATA_API_KEY?.trim();
    if (!apiKey) {
      res.status(501).json({
        configured: false,
        error:
          'FOOTBALL_DATA_API_KEY não configurada no servidor. Defina a variável de ambiente no backend para consultar a API oficial football-data.org.',
      });
      return;
    }

    const now = Date.now();
    const cached = footballDataCache.get(endpointPath);
    if (cached && cached.expiresAt > now) {
      res.json({ cached: true, source: 'football-data.org', data: cached.payload });
      return;
    }

    if (now - footballDataLastCallAt < 1200) {
      res.status(429).json({
        configured: true,
        error: 'Limite de taxa do proxy football-data.org atingido. Aguarde 2 segundos e tente novamente.',
      });
      return;
    }
    footballDataLastCallAt = now;

    try {
      const upstream = await fetch(`https://api.football-data.org/v4/${endpointPath}`, {
        headers: { 'X-Auth-Token': apiKey },
      });
      const body = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json({
          configured: true,
          error: `football-data.org respondeu com HTTP ${upstream.status}.`,
          details: body,
        });
        return;
      }
      footballDataCache.set(endpointPath, {
        expiresAt: now + FOOTBALL_DATA_CACHE_TTL_MS,
        payload: body,
      });
      res.json({ cached: false, source: 'football-data.org', data: body });
    } catch (err) {
      res.status(502).json({
        configured: true,
        error: err instanceof Error ? err.message : 'Falha ao consultar football-data.org.',
      });
    }
  }

  app.get('/api/data/football-data/competitions', async (_req, res) => {
    await proxyFootballData('competitions', res);
  });

  app.get('/api/data/football-data/competitions/:code/standings', async (req, res) => {
    const code = String(req.params.code || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!code) {
      res.status(400).json({ error: 'Código de competição inválido.' });
      return;
    }
    await proxyFootballData(`competitions/${code}/standings`, res);
  });

  app.post('/api/world/validate', (req, res) => {
    const payload = req.body as Record<string, unknown> | null;
    const errors: Array<{ code: string; severity: 'critical' | 'high' | 'medium'; message: string }> = [];

    if (!payload || typeof payload !== 'object') {
      res.status(400).json({
        valid: false,
        checkedAt: new Date().toISOString(),
        errors: [{ code: 'PAYLOAD_INVALID', severity: 'critical', message: 'Corpo JSON do estado de jogo inválido.' }],
      });
      return;
    }

    const clubs = Array.isArray(payload.clubs) ? (payload.clubs as Array<Record<string, unknown>>) : [];
    if (clubs.length === 0) {
      errors.push({ code: 'WORLD_EMPTY_CLUBS', severity: 'critical', message: 'Nenhum clube presente no mundo.' });
    }

    const clubIds = new Set<string>();
    const playerIds = new Set<string>();
    const dataProfile = typeof payload.dataProfile === 'string' ? payload.dataProfile : 'fictional';

    for (const club of clubs) {
      const cid = typeof club.id === 'string' ? club.id : '';
      if (!cid) {
        errors.push({ code: 'CLUB_MISSING_ID', severity: 'critical', message: 'Clube sem ID.' });
        continue;
      }
      if (clubIds.has(cid)) {
        errors.push({ code: 'CLUB_DUPLICATE_ID', severity: 'critical', message: `ID de clube duplicado: ${cid}.` });
      }
      clubIds.add(cid);
      if (dataProfile === 'fictional' && cid.startsWith('real-')) {
        errors.push({
          code: 'PROFILE_PRIVATE_LEAK_CLUB',
          severity: 'high',
          message: `Perfil fictício contém clube privado (${cid}).`,
        });
      }
      if (typeof club.budget !== 'number' || !Number.isFinite(club.budget)) {
        errors.push({ code: 'CLUB_BUDGET_NAN', severity: 'critical', message: `Orçamento inválido no clube ${cid}.` });
      }
      const players = Array.isArray(club.players) ? (club.players as Array<Record<string, unknown>>) : [];
      if (players.length < 11) {
        errors.push({ code: 'CLUB_UNDERMANNED', severity: 'high', message: `Clube ${cid} possui menos de 11 jogadores.` });
      }
      for (const p of players) {
        const pid = typeof p.id === 'string' ? p.id : '';
        if (!pid) continue;
        if (playerIds.has(pid)) {
          errors.push({ code: 'PLAYER_DUPLICATE_GLOBAL', severity: 'critical', message: `Jogador duplicado: ${pid}.` });
        }
        playerIds.add(pid);
        if (typeof p.overall !== 'number' || !Number.isFinite(p.overall) || p.overall < 1 || p.overall > 99) {
          errors.push({ code: 'PLAYER_INVALID_OVR', severity: 'critical', message: `Overall inválido no jogador ${pid}.` });
        }
      }
    }

    const userClubId = typeof payload.userClubId === 'string' ? payload.userClubId : '';
    if (clubs.length > 0 && (!userClubId || !clubIds.has(userClubId))) {
      errors.push({
        code: 'USER_CLUB_MISSING',
        severity: 'critical',
        message: `userClubId (${userClubId || 'vazio'}) não encontrado na lista de clubes.`,
      });
    }

    const valid = !errors.some((e) => e.severity === 'critical' || e.severity === 'high');
    res.json({
      valid,
      checkedAt: new Date().toISOString(),
      clubsChecked: clubs.length,
      playersChecked: playerIds.size,
      errors,
    });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[Prancheta] Servidor ativo em http://0.0.0.0:${port}`);
  });
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMainModule) {
  void startServer();
}
