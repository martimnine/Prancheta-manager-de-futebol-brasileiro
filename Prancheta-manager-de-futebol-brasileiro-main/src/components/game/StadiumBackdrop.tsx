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

export function StadiumBackdrop({
  intensity = 'ambient',
  scene = 'stadium',
}: StadiumBackdropProps) {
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
        className={`h-full w-full object-cover object-center transition-opacity duration-500 ${
          intensity === 'hero' ? 'opacity-40 blur-[1px]' : 'opacity-25 blur-[2px]'
        }`}
      />
      {/* Calibrated Estádio gradient scrim guaranteeing WCAG text contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            intensity === 'hero'
              ? 'linear-gradient(180deg, rgba(11,18,32,0.58) 0%, rgba(11,18,32,0.78) 55%, rgba(11,18,32,0.94) 100%)'
              : 'linear-gradient(180deg, rgba(11,18,32,0.72) 0%, rgba(11,18,32,0.86) 55%, rgba(11,18,32,0.96) 100%)',
        }}
      />
    </div>
  );
}
