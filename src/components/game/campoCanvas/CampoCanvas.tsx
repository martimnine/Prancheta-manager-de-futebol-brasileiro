import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { createCanvasRuntime, type CanvasRuntime, type QualityConstraints, type QualitySettings } from '../../../canvas';
import {
  MONITOR_DO_CAMPO,
  calcularEnquadramento,
  criarReproducao,
  encontrarAtletaNoPonto,
  faixaDeDesgaste,
  montarCenaDoCampo,
  telaParaCampo,
} from '../../../game/matchPresentation/cenaDoCampo';
import type { PassoDoCampo } from '../../../game/matchPresentation/lancesDoCampo';
import type { EffectiveMatchVisualSettings } from '../../../game/matchPresentation/matchVisualSettings';
import { resolvePitchWeatherVisuals, type PitchWeatherVisuals } from '../../../game/matchPresentation/pitchWeatherVisuals';
import type { LiveHalftimeSnapshot } from '../../../game/matchEngine';
import type { GameSettings } from '../../../game/types';
import type { MatchEnvironment } from '../../../sim/match/environment';
import { chaveDoFundo, desenharFundo, desenharQuadro, type CenaDesenhavel, type FundoDoCampo } from './desenharCampo';
import { criarAparencias } from './spritesJogadores';

interface CampoCanvasProps {
  snapshot: LiveHalftimeSnapshot;
  passo: PassoDoCampo;
  visual: EffectiveMatchVisualSettings;
  velocidade: GameSettings['matchSpeed'];
  ambiente: MatchEnvironment;
  clima: PitchWeatherVisuals;
  corPressao: string;
  intensidadePressao: number;
  corFaixaEvento: string | null;
  rotulo: string;
  className: string;
  onSelectPlayerToken?: (playerId: string, isUserSide: boolean) => void;
  onIndisponivel: () => void;
}

// `reducedMotion` já combina a preferência local e a do sistema, acompanhada ao vivo.
const restricoes = (v: EffectiveMatchVisualSettings): QualityConstraints => ({
  economyMode: v.economyMode,
  reduceMotion: v.reducedMotion,
  prefersReducedMotion: v.reducedMotion,
});

export function CampoCanvas({
  snapshot,
  passo,
  visual,
  velocidade,
  ambiente,
  clima,
  corPressao,
  intensidadePressao,
  corFaixaEvento,
  rotulo,
  className,
  onSelectPlayerToken,
  onIndisponivel,
}: CampoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<CanvasRuntime | null>(null);
  const [reproducao] = useState(criarReproducao);
  const [memoria] = useState(() => new Map<string, { pele: string; cabelo: string | null; volumoso: boolean }>());

  const { homeClub, awayClub } = snapshot;
  const cena = useMemo(() => montarCenaDoCampo(snapshot, passo.minuto, passo.lance), [snapshot, passo]);
  const aparencias = useMemo(
    () => criarAparencias(cena.atletas, homeClub, awayClub, memoria),
    [cena, homeClub, awayClub, memoria]
  );

  const faixa = faixaDeDesgaste(passo.minuto);
  const corTorcida = visual.atmosphere ? homeClub.colors.primary : null;
  const fundo = useMemo<FundoDoCampo>(
    () => ({
      clima: resolvePitchWeatherVisuals(ambiente, faixa, { reducedMotion: true, economyMode: false }),
      corTorcida,
    }),
    [ambiente, faixa, corTorcida]
  );

  const mandanteComBola = cena.clubComBola === homeClub.id;
  const corAtaque =
    aparencias.get(cena.atletas.find((a) => a.clubId === cena.clubComBola && !a.goleiro)?.id ?? '')?.uniforme.camisa ??
    (mandanteComBola ? homeClub : awayClub).colors.primary;

  const dados = {
    fundo,
    onIndisponivel,
    cena: {
      visual,
      aparencias,
      mandanteComBola,
      corAtaque,
      corPressao,
      intensidadePressao,
      corFaixaEvento,
      chuva: clima.showRain ? clima.rainStreaks : [],
    },
  } satisfies { fundo: FundoDoCampo; cena: CenaDesenhavel; onIndisponivel: () => void };
  const atual = useRef(dados);
  atual.current = dados;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const falhar = () => atual.current.onIndisponivel();
    const verificar = (q: QualitySettings) => {
      canvas.dataset.qualidade = q.level;
      if (q.level === 'dom') falhar();
    };
    let runtime: CanvasRuntime;
    try {
      const v = atual.current.cena.visual;
      runtime = createCanvasRuntime({
        canvas,
        constraints: restricoes(v),
        monitor: MONITOR_DO_CAMPO,
        staticKey: chaveDoFundo(atual.current.fundo),
        drawStatic: (ctx, size, quality) =>
          desenharFundo(ctx, size.width, size.height, atual.current.fundo, quality.effects),
        render: ({ ctx, size, quality, sprites }) => {
          try {
            const quadro = reproducao.quadroEm(performance.now());
            if (!quadro) return;
            const e = calcularEnquadramento(size.width, size.height);
            desenharQuadro(ctx, e, atual.current.cena, quadro, {
              cache: sprites,
              escala: e.escala,
              pixelRatio: size.pixelRatio,
              sombras: quality.shadows,
              maxSprites: quality.maxSprites,
            }, quality);
            if (quadro.terminou) runtime.pause();
          } catch {
            runtime.pause();
            falhar();
          }
        },
        onQualityChange: verificar,
      });
    } catch {
      falhar();
      return;
    }
    runtimeRef.current = runtime;
    verificar(runtime.getQuality());
    canvas.addEventListener('contextlost', falhar);

    let ativo = true;
    // Sprites desenhados antes da fonte carregar precisam ser refeitos.
    if (document.fonts && document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => {
        if (!ativo) return;
        runtime.sprites.clear();
        runtime.requestRender();
      });
    }
    return () => {
      ativo = false;
      canvas.removeEventListener('contextlost', falhar);
      runtime.dispose();
      canvas.width = 0;
      canvas.height = 0;
      runtimeRef.current = null;
    };
  }, [reproducao]);

  useLayoutEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    runtime.setConstraints(restricoes(visual));
    runtime.setStaticKey(chaveDoFundo(fundo));
    if (reproducao.atualizar({ passo, cena, visual, velocidade }, performance.now())) {
      runtime.start();
    } else {
      runtime.pause();
      runtime.requestRender();
    }
  });

  const atletaNoEvento = (ev: MouseEvent<HTMLCanvasElement>) => {
    const quadro = reproducao.quadroEm(performance.now());
    if (!quadro) return null;
    const caixa = ev.currentTarget.getBoundingClientRect();
    const e = calcularEnquadramento(caixa.width, caixa.height);
    if (e.escala <= 0) return null;
    return encontrarAtletaNoPonto(
      quadro.atletas,
      telaParaCampo({ x: ev.clientX - caixa.left, y: ev.clientY - caixa.top }, e),
      e.escala
    );
  };

  return (
    <canvas
      ref={canvasRef}
      className={`aspect-[760/440] ${className}`}
      role="img"
      aria-label={rotulo}
      data-campo-canvas=""
      data-lance={passo.lance?.tipo}
      onClick={(ev) => {
        const atleta = atletaNoEvento(ev);
        if (atleta) onSelectPlayerToken?.(atleta.id, atleta.doUsuario);
      }}
      onMouseMove={(ev) => {
        ev.currentTarget.style.cursor = atletaNoEvento(ev)?.doUsuario ? 'pointer' : '';
      }}
    />
  );
}
