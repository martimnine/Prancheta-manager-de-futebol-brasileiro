import { soundEngine } from '../audio/soundEngine';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  return audioCtx;
}

/**
 * Legacy-compatible soft organic pulse.
 * Always filters out harsh 8-bit square/sawtooth harmonics and routes through a warm lowpass envelope.
 */
export function playTone(
  enabled: boolean,
  freq: number,
  durationMs: number,
  _type: OscillatorType = 'sine',
  gainPeak = 0.045
): void {
  if (!enabled) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);

    const now = ctx.currentTime;
    const durSec = Math.max(0.018, Math.min(0.6, durationMs / 1000));
    const safeFreq = Math.max(60, Math.min(1800, freq));
    const safeGain = Math.max(0.001, Math.min(0.12, gainPeak));

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // Never output raw square/sawtooth 8-bit waveforms
    osc.type = 'sine';
    osc.frequency.setValueAtTime(safeFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(48, safeFreq * 0.86), now + durSec);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1200, safeFreq * 1.8), now);
    filter.Q.value = 0.7;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safeGain, now + Math.min(0.012, durSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durSec + 0.015);
  } catch {
    // Ignore audio errors in headless/restricted environments
  }
}

export function playGoalChime(enabled: boolean): void {
  if (!enabled) return;
  soundEngine.play('goal_roar');
}

export function playWhistle(enabled: boolean): void {
  if (!enabled) return;
  soundEngine.play('whistle_start');
}

export function playKick(enabled = true): void {
  if (!enabled) return;
  soundEngine.play('kick');
}

export function playUiClick(enabled = true): void {
  if (!enabled) return;
  soundEngine.play('ui_click');
}

export function playMatchEventSound(
  eventType: 'goal' | 'card' | 'whistle' | 'kick' | 'foul' | 'save',
  enabled = true
): void {
  if (!enabled) return;
  if (eventType === 'goal') {
    soundEngine.play('goal_roar');
  } else if (eventType === 'whistle') {
    soundEngine.play('whistle_start');
  } else if (eventType === 'kick') {
    soundEngine.play('kick');
  } else if (eventType === 'foul') {
    soundEngine.play('foul_boo');
  } else if (eventType === 'save') {
    soundEngine.play('save_gasp');
  } else {
    soundEngine.play('card_alert');
  }
}
