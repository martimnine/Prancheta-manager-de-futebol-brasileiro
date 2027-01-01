export type BroadcastStateId =
  | 'normal_play'
  | 'dangerous_attack'
  | 'goal'
  | 'after_goal'
  | 'important_match';

export type GeminiVoiceSeed = 'Charon' | 'Fenrir' | 'Puck';

export interface VoiceTimbreOption {
  id: GeminiVoiceSeed;
  label: string;
  register: string;
  notes: string;
}

export interface BroadcastStateSpec {
  id: BroadcastStateId;
  title: string;
  ptLabel: string;
  deliveryGoal: string;
  wpmRange: [number, number];
  pitchRangeHz: [number, number];
  dynamicRangeDb: string;
  breathingPattern: string;
  pauseRhythm: string;
  emphasisRule: string;
  ttsStyleDirective: string;
  sampleScriptPtBr: string;
  directorNotes: string;
}

export interface VoiceProfileSpecification {
  profileId: string;
  personaName: string;
  ageRange: string;
  locale: string;
  careerExperienceYears: number;
  archetype: string;
  vocalSummary: string;
  coreTraits: string[];
  humanImperfections: string[];
  antiAiGuardrails: string[];
  boothDspChain: Array<{ stage: string; setting: string; purpose: string }>;
  thousandMatchScalability: Array<{ pillar: string; specification: string }>;
  states: BroadcastStateSpec[];
}

export const VOICE_TIMBRE_OPTIONS: VoiceTimbreOption[] = [
  {
    id: 'Charon',
    label: 'Charon — Warm Veteran Baritone (Recommended)',
    register: '108–178 Hz · Deep, grounded, authoritative TV anchor',
    notes: 'Best fit for a 43-year-old Brazilian lead broadcaster with 20 years in the booth.',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir — Textured Stadium Baritone',
    register: '112–188 Hz · Rich chest grit under climax pressure',
    notes: 'Adds subtle vocal gravel during high-stakes finals and explosive goal calls.',
  },
  {
    id: 'Puck',
    label: 'Puck — Agile Play-by-Play Tenor-Baritone',
    register: '122–196 Hz · Crisp articulation for fast transitions',
    notes: 'Higher kinetic agility for rapid counter-attacks and tight midfield sequences.',
  },
];

export const BRAZILIAN_BROADCASTER_PROFILE: VoiceProfileSpecification = {
  profileId: 'prancheta_vo_ptbr_ricardo_mendes_v1',
  personaName: 'Ricardo "Rico" Mendes',
  ageRange: '35–50 (Target: 43)',
  locale: 'pt-BR (Neutral Southeastern Brazilian TV Broadcast)',
  careerExperienceYears: 20,
  archetype: 'Veteran Brazilian Prime-Time Television Football Broadcaster',
  vocalSummary:
    'Warm, charismatic, seasoned male Brazilian Portuguese voice with effortless authority, crisp match-reading intuition, organic inhalation cues, micro-pauses while tracking ball movement, and disciplined emotional headroom—explosive when the net ripples, grounded and observant when the match breathes.',
  coreTraits: [
    'Male Brazilian Portuguese (age 43) with 20 seasons of top-flight broadcast poise—never frantic, never flat.',
    'Warm lower-mid resonance (108–126 Hz baseline) that feels intimate and trustworthy over a 90-minute match.',
    'Organic Brazilian football cadence: rhythmic clause grouping, melodic lift on key attacking nouns, and natural drop-off at phrase resolution.',
    'Controlled emotional headroom: saves true peak projection for genuine scoring threats, woodwork, penalties, and goals.',
    'Conversational authority: sounds like an experienced colleague watching live from the stadium cabin, not reading a script.',
  ],
  humanImperfections: [
    'Audible micro-breaths (<breath>) before rapid transition runs or after sustaining a climax call.',
    'Asymmetric clause timing (110ms–260ms observational pauses as a pass travels across the pitch).',
    'Dynamic word-level volume contour: functional prepositions ("de", "na", "pro") sit 3–5 dB softer than kinetic verbs and player names.',
    'Subtle vocal texture shift (slight chest compression and controlled grit) during peak stadium pressure without breaking into distortion or caricature.',
    'Occasional self-correcting live rhythm ("tenta por dentro—não, inverteu bem na esquerda") that anchors real-time liveness.',
  ],
  antiAiGuardrails: [
    'NEVER adopt helpful-assistant smoothness, bright corporate friendliness, or uniform syllable pacing.',
    'NEVER give equal acoustic weight or volume to every word in a sentence.',
    'NEVER use booming AM-radio advertisement projection or cartoonish exaggerated screams.',
    'NEVER sound like a studio audiobook narrator reading clean literary prose with perfected punctuation stops.',
    'NEVER manufacture synthetic enthusiasm during routine 0–0 midfield circulation.',
  ],
  boothDspChain: [
    {
      stage: '1. Mic Capture Emulation',
      setting: 'Cardioid Broadcast Dynamic / Short Shotgun (proximity roll-off @ 85 Hz)',
      purpose: 'Preserves warm Brazilian chest weight while keeping stadium bleed controlled.',
    },
    {
      stage: '2. Dynamic Presence Sculpt',
      setting: '+1.8 dB gentle shelf @ 2.8 kHz, -1.5 dB mud trim @ 310 Hz',
      purpose: 'Keeps pt-BR consonants crisp through dense 90+ dB crowd swells without harsh sibilance.',
    },
    {
      stage: '3. Broadcast Compression',
      setting: 'Opto-style 3.2:1 · Attack 12ms · Release 110ms · 3–5 dB GR',
      purpose: 'Allows real dynamic contrast between calm analysis and explosive goals while keeping LUFS steady.',
    },
    {
      stage: '4. Cabin Micro-Ambience',
      setting: '6% Early Reflections (14ms pre-delay, dry broadcast booth)',
      purpose: 'Prevents sterile anechoic "AI TTS" dryness and glues the voice into the live stadium mix.',
    },
  ],
  thousandMatchScalability: [
    {
      pillar: '5-Band Intensity Recording & Synthesis Matrix',
      specification:
        'Every modular stem and player name is generated across 5 distinct emotional registers (Calm, Alert, Tense, Climax, Post-Climax) so stitched phrases match vocal tension seamlessly across thousands of fixtures.',
    },
    {
      pillar: 'Micro-Prosody Variation Envelopes',
      specification:
        'Applies bounded humanizing jitter (±3.5% speech rate, ±0.35 semitone inflection drift, randomized 120–240ms breath gaps) so even structurally similar play calls never produce identical waveforms.',
    },
    {
      pillar: 'Listener Fatigue Prevention (Ear Rest Engineering)',
      specification:
        'Enforces a 38% calm-to-engaged baseline floor, mandatory 1.8s–3.5s stadium-only breathing windows every 45s, and strict streak damping so 6-hour career sessions stay comfortable and immersive.',
    },
    {
      pillar: 'Morphological pt-BR Naturalness Layer',
      specification:
        'Resolves natural spoken Brazilian contractions ("pro", "pra", "no", "na", "pelo") and phonetic linking between player names and verbs to eliminate robotic word-boundary seams.',
    },
  ],
  states: [
    {
      id: 'normal_play',
      title: 'Normal Play',
      ptLabel: 'Jogo Corrido / Construção',
      deliveryGoal: 'Calm, analytical, conversational television flow with relaxed breath support.',
      wpmRange: [134, 146],
      pitchRangeHz: [108, 128],
      dynamicRangeDb: '-20 to -16 LUFS (relaxed conversational floor)',
      breathingPattern: 'Quiet diaphragmatic nasal/mouth breath every 10–14 words; zero haste.',
      pauseRhythm: 'Natural 220–380ms observational pauses while watching midfield ball circulation.',
      emphasisRule: 'Soft melodic weight on tactical structure words and player surnames; connectors stay light and quick.',
      ttsStyleDirective:
        '43-year-old veteran male Brazilian Portuguese TV football broadcaster (20 years experience). Calm, warm, charismatic, analytical, conversational normal-play commentary. Natural breathing, subtle live observational pauses, varied word emphasis, zero AI assistant polish, not audiobook, not radio ad.',
      sampleScriptPtBr:
        'A bola gira com calma no meio-campo... <breath> o Rubro-Negro Carioca atrai a marcação pelo lado esquerdo, sem pressa, buscando aquele passe entrelinhas que ainda não apareceu. Repara como o volante baixa quase entre os zagueiros para limpar a saída.',
      directorNotes:
        'Keep the voice seated back in the mix. Let the ellipses breathe for a third of a second as if scanning the midfield geometry live.',
    },
    {
      id: 'dangerous_attack',
      title: 'Dangerous Attack',
      ptLabel: 'Ataque Perigoso / Construção de Risco',
      deliveryGoal: 'Gradual kinetic tension ramp—faster clause turnover and rising vocal pitch without premature shouting.',
      wpmRange: [156, 178],
      pitchRangeHz: [124, 154],
      dynamicRangeDb: '-17 to -13 LUFS (progressive +4 dB swell)',
      breathingPattern: 'Shorter, audible anticipation breath (<breath>) as the attacker breaks the defensive line.',
      pauseRhythm: 'Compresses from 180ms down to crisp 80–120ms beats matching pass-to-pass acceleration.',
      emphasisRule: 'Sharp attack on action verbs ("acelera", "invade", "cortou", "abriu espaço") with rising pitch inflection on the final clause.',
      ttsStyleDirective:
        '43-year-old veteran male Brazilian Portuguese TV football broadcaster. Rising tension during a dangerous football attack: start alert and accelerate tempo gradually with crisp urgency, natural quick breath before entering the box, authentic Brazilian TV rhythm, controlled emotion, never cartoonish.',
      sampleScriptPtBr:
        'Olha o espaço que abriu na direita... acelerou no corredor, deixou o marcador pra trás — <breath> vem o corte pra dentro, invadiu a área, tem opção no segundo pau... ajeitou pro chute!',
      directorNotes:
        'Notice the 3-step stair-step escalation: observant opening -> rapid transition verbs -> clipped expectant lift on "ajeitou pro chute!".',
    },
    {
      id: 'goal',
      title: 'Goal',
      ptLabel: 'Explosão de Gol',
      deliveryGoal: 'Explosive yet grounded television emotion—resonant chest projection and authentic Brazilian celebration without cartoon shrieking.',
      wpmRange: [176, 198],
      pitchRangeHz: [148, 186],
      dynamicRangeDb: '-13 to -10 LUFS (controlled peak burst, -2.0 dBTP limiter)',
      breathingPattern: 'Deep explosive inhale immediately prior, resonant release on impact, audible exhale settling back into cadence.',
      pauseRhythm: 'Punchy 150ms dramatic beat right after the initial eruption before naming the scorer and stadium reaction.',
      emphasisRule: 'Full chest resonance on the goal confirmation and scorer name; authentic pitch arc rather than flat loud yelling.',
      ttsStyleDirective:
        '43-year-old veteran male Brazilian Portuguese TV football broadcaster. Explosive, emotional, deeply authentic live television goal call. Warm resonant baritone projection with real excitement and human breath, thrilling and charismatic, realistic TV sports broadcast, NOT cartoon screaming and NOT synthetic hype.',
      sampleScriptPtBr:
        'Bateu firme — É GOOOL! <breath> No fundo da rede! O camisa 9 aparece na hora exata, tira do goleiro com uma frieza gigante e faz o Maracanã explodir em festa!',
      directorNotes:
        'Authentic Brazilian TV peak: energetic, resonant, humanly breathless on the follow-through, leaving clean acoustic space for the crowd bed eruption.',
    },
    {
      id: 'after_goal',
      title: 'After Goal',
      ptLabel: 'Pós-Gol / Transição para Análise',
      deliveryGoal: 'Warm 2-second emotional exhale followed by composed, veteran tactical breakdown of why the goal happened.',
      wpmRange: [140, 158],
      pitchRangeHz: [114, 138],
      dynamicRangeDb: '-15 LUFS easing smoothly back to -18 LUFS',
      breathingPattern: 'Audible settling breath (<breath>) marking the shift from adrenaline to veteran composure.',
      pauseRhythm: 'Generous 350–500ms beat after the celebration phrase so the stadium roar breathes before analysis begins.',
      emphasisRule: 'Warm smile in the opening clause, then crisp grounded clarity on the tactical cause (movement, defensive gap, timing).',
      ttsStyleDirective:
        '43-year-old veteran male Brazilian Portuguese TV football broadcaster immediately after a goal. Start with brief warm emotional celebration and a natural settling breath, then smoothly drop tempo and volume into calm, confident, insightful tactical analysis of the replay. Human, charismatic, grounded.',
      sampleScriptPtBr:
        'Que momento no estádio! <breath> A torcida ainda comemora... mas olha no detalhe como a jogada nasceu lá atrás: o lateral puxou a marcação pro fundo, abriu o corredor central, e o atacante atacou o espaço vazio no tempo perfeito.',
      directorNotes:
        'The hallmark of a 20-year broadcaster: riding the adrenaline down smoothly into authoritative clarity instead of staying stuck at 10/10 volume.',
    },
    {
      id: 'important_match',
      title: 'Important Matches',
      ptLabel: 'Clássico / Final / Decisão',
      deliveryGoal: 'Elevated stakes, weighty pauses, tighter vocal edge, and palpable urgency without sacrificing poise.',
      wpmRange: [158, 184],
      pitchRangeHz: [122, 166],
      dynamicRangeDb: '-15 to -11.5 LUFS (heightened intensity floor)',
      breathingPattern: 'Tighter, focused breaths reflecting stadium tension; heavier vocal gravity on clock and score.',
      pauseRhythm: 'Deliberate dramatic micro-pauses before high-stakes nouns ("final", "acréscimos", "título").',
      emphasisRule: 'Gravel-edged emphasis on minute, stakes, and physical duels; urgent cadence without losing crisp diction.',
      ttsStyleDirective:
        '43-year-old veteran male Brazilian Portuguese TV football broadcaster narrating the final minutes of a decisive cup final or fierce derby. High urgency, palpable tension, authoritative intensity, weighty pauses, natural human breathing and dynamic tempo shifts. Serious, gripping modern Brazilian TV sports feel.',
      sampleScriptPtBr:
        'Quarenta e três do segundo tempo na grande final... <breath> cada dividida agora vale uma taça! O relógio corre, a arquibancada não para um segundo, e ninguém aceita perder um centímetro de gramado nesse fim de jogo.',
      directorNotes:
        'Raise baseline tension by ~15% over normal play. Let every consonant carry the weight of a 70,000-seat final.',
    },
  ],
};

export interface BroadcasterTtsPayload {
  model: 'gemini-3.8-flash-tts';
  stateId: BroadcastStateId;
  voiceSeed: GeminiVoiceSeed;
  text: string;
  style: string;
  language: 'pt-BR';
}

export function buildBroadcasterTtsPayload(params: {
  stateId: BroadcastStateId;
  voiceSeed?: GeminiVoiceSeed;
  customScript?: string;
}): BroadcasterTtsPayload {
  const state = BRAZILIAN_BROADCASTER_PROFILE.states.find((s) => s.id === params.stateId);
  if (!state) {
    throw new Error(`Unknown broadcast state: ${params.stateId}`);
  }

  const voiceSeed: GeminiVoiceSeed = params.voiceSeed ?? 'Charon';
  const allowedSeeds: GeminiVoiceSeed[] = ['Charon', 'Fenrir', 'Puck'];
  if (!allowedSeeds.includes(voiceSeed)) {
    throw new Error(`Unsupported voice seed: ${voiceSeed}`);
  }

  const cleanedText = (params.customScript ?? state.sampleScriptPtBr).trim();
  if (!cleanedText) {
    throw new Error('Audition script text cannot be empty.');
  }
  if (cleanedText.length > 650) {
    throw new Error('Audition script exceeds 650 character limit for single broadcast take.');
  }

  return {
    model: 'gemini-3.8-flash-tts',
    stateId: state.id,
    voiceSeed,
    text: cleanedText,
    style: state.ttsStyleDirective,
    language: 'pt-BR',
  };
}
