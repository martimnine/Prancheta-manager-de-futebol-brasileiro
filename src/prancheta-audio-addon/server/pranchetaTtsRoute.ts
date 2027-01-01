import type { Express, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  buildBroadcasterTtsPayload,
  type BroadcastStateId,
  type GeminiVoiceSeed,
} from '../data/voiceProfile';

const ROLE_DEFAULT_SEED: Record<string, GeminiVoiceSeed> = {
  narrador_principal: 'Charon',
  comentarista_tatico: 'Fenrir',
  reporter_campo: 'Puck',
  reporter_torcida: 'Puck',
  apresentador_pos_jogo: 'Charon',
};

function resolveBroadcastState(
  requestedState: BroadcastStateId | undefined,
  voiceRole: string,
  emotionScore: number
): BroadcastStateId {
  if (requestedState) return requestedState;
  if (voiceRole === 'comentarista_tatico' || voiceRole === 'apresentador_pos_jogo') {
    return emotionScore >= 75 ? 'after_goal' : 'normal_play';
  }
  if (emotionScore >= 88) return 'goal';
  if (emotionScore >= 76) return 'important_match';
  if (emotionScore >= 62) return 'dangerous_attack';
  return 'normal_play';
}

/**
 * Express routes for studio-grade Brazilian broadcast audio using the exact
 * Ricardo "Rico" Mendes Voice Profile (Charon / Fenrir / Puck via Gemini 3.8 Flash TTS).
 */
export function registerPranchetaTtsRoute(app: Express): void {
  const audioAi = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
  });

  async function synthesizeTake(
    params: {
      stateId: BroadcastStateId;
      voiceSeed?: GeminiVoiceSeed;
      customScript?: string;
    },
    res: Response
  ): Promise<void> {
    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY não configurada no servidor. Defina GEMINI_API_KEY no arquivo .env para ativar a voz de estúdio do Ricardo "Rico" Mendes.',
      });
      return;
    }

    const payload = buildBroadcasterTtsPayload(params);
    const interaction = await audioAi.interactions.create({
      model: payload.model,
      input: [
        {
          type: 'text',
          text: payload.text,
          annotations: [
            {
              type: 'speech_metadata',
              style: payload.style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: payload.language,
            voice: payload.voiceSeed,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Sem áudio retornado pelo modelo Gemini 3.8 Flash TTS.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      model: payload.model,
      stateId: payload.stateId,
      voiceSeed: payload.voiceSeed,
    });
  }

  // Live match broadcast endpoint (used by PranchetaVoicePlayer)
  app.post('/api/prancheta/tts', async (req: Request, res: Response) => {
    try {
      const {
        text,
        voiceRole = 'narrador_principal',
        emotionScore = 60,
        broadcastState,
        voiceSeed,
      } = req.body as {
        text?: string;
        voiceRole?: string;
        emotionScore?: number;
        broadcastState?: BroadcastStateId;
        voiceSeed?: GeminiVoiceSeed;
      };

      if (!text?.trim()) {
        res.status(400).json({ error: 'Texto obrigatório para síntese.' });
        return;
      }

      const resolvedState = resolveBroadcastState(broadcastState, voiceRole, emotionScore);
      const resolvedSeed: GeminiVoiceSeed =
        voiceSeed ?? ROLE_DEFAULT_SEED[voiceRole] ?? 'Charon';

      await synthesizeTake(
        {
          stateId: resolvedState,
          voiceSeed: resolvedSeed,
          customScript: text.trim().slice(0, 640),
        },
        res
      );
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao sintetizar narração.',
      });
    }
  });

  // Voice Profile & Audition endpoint (Ricardo "Rico" Mendes takes)
  app.post('/api/voice/audition', async (req: Request, res: Response) => {
    try {
      const { stateId, voiceSeed, customScript } = req.body as {
        stateId?: BroadcastStateId;
        voiceSeed?: GeminiVoiceSeed;
        customScript?: string;
      };

      if (!stateId) {
        res.status(400).json({ error: 'Missing required field: stateId' });
        return;
      }

      await synthesizeTake({ stateId, voiceSeed, customScript }, res);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao auditar voz do narrador.',
      });
    }
  });
}
