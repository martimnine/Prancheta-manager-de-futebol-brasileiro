import { useEffect } from 'react';

export type BackdropScene = 'stadium' | 'ct' | 'locker' | 'press';

interface StadiumBackdropProps {
  intensity?: 'hero' | 'ambient';
  scene?: BackdropScene;
}

const SCENE_IMAGE_MAP: Record<BackdropScene, string> = {
  stadium: '/assets/aistudio/fundo_est_dio_de_dia_16_9_d0dd9170.jpeg',
  ct: '/assets/aistudio/fundo_centro_de_treinamento_16_9_5b502417.jpeg',
  locker: '/assets/aistudio/fundo_vesti_rio_16_9_14630806.jpeg',
  press: '/assets/aistudio/fundo_sala_de_coletiva_16_9_0290355e.jpeg',
};

let backdropsPreloaded = false;

export function StadiumBackdrop({
  intensity = 'ambient',
  scene = 'stadium',
}: StadiumBackdropProps) {
  useEffect(() => {
    if (backdropsPreloaded || typeof window === 'undefined') return;
    backdropsPreloaded = true;
    for (const src of Object.values(SCENE_IMAGE_MAP)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    }
  }, []);

  const imageSrc = SCENE_IMAGE_MAP[scene] ?? SCENE_IMAGE_MAP.stadium;

  return (
    <div
      aria-hidden="true"
      className="stadium-backdrop-layer pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-primary)' }}
    >
      <img
        src={imageSrc}
        alt=""
        decoding="async"
        className={`h-full w-full scale-[1.02] object-cover object-center transition-all duration-500 ${
          intensity === 'hero'
            ? 'opacity-45 saturate-[0.78] blur-[1px]'
            : 'opacity-32 saturate-[0.58] blur-[2px]'
        }`}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            intensity === 'hero'
              ? 'radial-gradient(ellipse 85% 65% at 50% 24%, rgba(17,20,18,0.46) 0%, rgba(17,20,18,0.80) 64%, rgba(17,20,18,0.95) 100%)'
              : 'radial-gradient(ellipse 90% 70% at 50% 20%, rgba(17,20,18,0.56) 0%, rgba(17,20,18,0.84) 60%, rgba(17,20,18,0.95) 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, color-mix(in srgb, var(--club-primary, #2E6F40) 10%, transparent) 0%, transparent 38%, rgba(17,20,18,0.45) 100%)',
        }}
      />
    </div>
  );
}
