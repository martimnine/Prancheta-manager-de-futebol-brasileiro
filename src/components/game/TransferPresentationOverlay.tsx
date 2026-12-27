import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  resolveEffectivePresentationTier,
  type PresentationTier,
  type TransferPresentationPayload,
} from '../../game/presentationEvents';
import type { PendingPresentationEvent } from '../../game/presentationQueue';
import type { GameSettings } from '../../game/types';
import './TransferPresentationOverlay.css';

interface TransferPresentationOverlayProps {
  event: PendingPresentationEvent | null;
  settings: GameSettings;
  onComplete: (eventId: string) => void;
  onDefer: (eventId: string) => void;
}

type TransitionPhase = 'enter' | 'active' | 'exit';

function formatFee(value: number): string {
  if (value <= 0) return 'Sem custo de transferência';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

function transferTypeLabel(type: TransferPresentationPayload['transferType']): string {
  switch (type) {
    case 'livre':
      return 'AGENTE LIVRE';
    case 'base':
      return 'PROMOVIDO DA BASE';
    case 'emprestimo':
      return 'EMPRÉSTIMO';
    default:
      return 'CONTRATAÇÃO';
  }
}

function displayDuration(tier: PresentationTier, reduceMotion: boolean): number {
  if (reduceMotion) return 1;
  return tier === 'showcase' ? 420 : tier === 'animated' ? 300 : 180;
}

export function TransferPresentationOverlay({
  event,
  settings,
  onComplete,
  onDefer,
}: TransferPresentationOverlayProps) {
  const [phase, setPhase] = useState<TransitionPhase>('enter');
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!event) return undefined;
    setPhase('enter');
    const frame = window.requestAnimationFrame(() => setPhase('active'));
    return () => window.cancelAnimationFrame(frame);
  }, [event?.id]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!event || event.type !== 'TransferCompleted') return null;

  const payload = event.payload as TransferPresentationPayload;
  const tier = resolveEffectivePresentationTier(event, settings);
  const reduced = Boolean(settings.reduceMotion || settings.economyMode);
  const finish = (action: 'complete' | 'defer') => {
    setPhase('exit');
    timeoutRef.current = window.setTimeout(() => {
      if (action === 'complete') onComplete(event.id);
      else {
        setPhase('enter');
        onDefer(event.id);
        window.requestAnimationFrame(() => setPhase('active'));
      }
    }, displayDuration(tier, reduced));
  };

  return (
    <div
      className={`transfer-presentation transfer-presentation--${tier} transfer-presentation--${phase}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-presentation-title"
      style={
        {
          '--transfer-primary': payload.clubColors.primary,
          '--transfer-secondary': payload.clubColors.secondary,
        } as CSSProperties
      }
    >
      <div className="transfer-presentation__backdrop" />
      <section className="transfer-presentation__card">
        <div className="transfer-presentation__ambient" aria-hidden="true" />
        <header className="transfer-presentation__header">
          <span className="transfer-presentation__eyebrow">{transferTypeLabel(payload.transferType)}</span>
          <span className="transfer-presentation__tier">{tier === 'showcase' ? 'MOMENTO MARCANTE' : 'MERCADO DA BOLA'}</span>
        </header>

        <div className="transfer-presentation__hero">
          <div className="transfer-presentation__shirt" aria-hidden="true">
            <span>{payload.shirtNumber || '—'}</span>
          </div>
          <div className="transfer-presentation__identity">
            <p className="transfer-presentation__club">{payload.clubShortName}</p>
            <h2 id="transfer-presentation-title">{payload.playerName}</h2>
            <p>{payload.playerPosition} · Overall {payload.overall}</p>
          </div>
        </div>

        <p className="transfer-presentation__context">{payload.presentationText || event.context}</p>

        <div className="transfer-presentation__facts" aria-label="Detalhes do contrato">
          <div><span>Contrato</span><strong>{payload.contractYears} ano(s)</strong></div>
          <div><span>Operação</span><strong>{formatFee(payload.transferFee)}</strong></div>
          <div><span>Comandante</span><strong>{payload.coachName}</strong></div>
        </div>

        <footer className="transfer-presentation__actions">
          <button type="button" className="transfer-presentation__button transfer-presentation__button--quiet" onClick={() => finish('defer')}>
            Ver depois
          </button>
          <button type="button" className="transfer-presentation__button" onClick={() => finish('complete')}>
            Continuar carreira
          </button>
        </footer>
      </section>
    </div>
  );
}
