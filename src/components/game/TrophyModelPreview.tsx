import { useEffect, useState } from 'react';
import { resolveTrophyModelUrl, type TrophyResolveInput } from '../../game/trophyCatalog';
import { renderTrophyPreview } from './trophyPreviewRenderer';

interface TrophyModelPreviewProps extends TrophyResolveInput {
  earned: boolean;
  className?: string;
}

export function TrophyModelPreview({
  earned,
  className,
  competition,
  title,
  shortName,
  competitionId,
  type,
  tier,
}: TrophyModelPreviewProps) {
  const url = resolveTrophyModelUrl({ competition, title, shortName, competitionId, type, tier });
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    setFailed(false);
    renderTrophyPreview(url, earned)
      .then((dataUrl) => {
        if (!cancelled) setSrc(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [earned, url]);

  if (failed || !src) {
    return (
      <div
        className={className}
        aria-hidden="true"
        style={{
          width: 72,
          height: 84,
          borderRadius: 8,
          background: failed
            ? earned
              ? 'linear-gradient(#C9A227, #6B5210)'
              : '#2A3030'
            : 'rgba(255,255,255,0.04)',
        }}
      />
    );
  }

  return (
    <img
      src={src}
      alt=""
      width={72}
      height={84}
      className={className}
      draggable={false}
    />
  );
}
