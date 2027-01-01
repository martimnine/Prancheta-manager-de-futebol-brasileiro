import { useMemo } from 'react';
import { resolvePlayer3DAppearance } from '../../../game/playerAppearance';
import type { Player } from '../../../game/types';

interface AthleteAvatarProps {
  player: Player;
  clubPrimary: string;
  clubSecondary: string;
}

const SKIN_HEX_BY_TONE = [
  '#EBC1A0',
  '#DFA982',
  '#C98E63',
  '#AD6F47',
  '#8A5334',
  '#633B25',
] as const;

function mapHairCategory(style: string): 'fade' | 'buzz' | 'short' | 'slick' | 'curly' | 'bald' {
  switch (style) {
    case 'calvo':
      return 'bald';
    case 'degrade_fade':
    case 'moicano':
    case 'topete':
      return 'fade';
    case 'afro':
    case 'ondulado':
    case 'dreads':
    case 'trancas':
      return 'curly';
    case 'preso':
    case 'longo_faixa':
    case 'mullet':
      return 'slick';
    case 'curto':
    default:
      return 'short';
  }
}

function mapFacialHair(beard: string): 'none' | 'stubble' | 'beard' {
  if (beard === 'nenhuma') return 'none';
  if (beard === 'cheia' || beard === 'cavanhaque') return 'beard';
  return 'stubble';
}

export function AthleteAvatar({
  player,
  clubPrimary,
  clubSecondary,
}: AthleteAvatarProps) {
  const visual = useMemo(() => {
    const app = resolvePlayer3DAppearance({
      id: player.id,
      name: player.name,
      nationality: player.nationality,
      age: player.age,
      position: player.position,
      heightCm: player.heightCm,
    });
    const skinIdx = Math.abs(Math.floor(app.skinTone ?? 2)) % SKIN_HEX_BY_TONE.length;
    return {
      skinTone: SKIN_HEX_BY_TONE[skinIdx],
      hairColor: app.hairColor || '#1C1917',
      hairStyle: mapHairCategory(String(app.hairStyle ?? 'curto')),
      facialHair: mapFacialHair(String(app.beardStyle ?? 'nenhuma')),
      isGk: player.position === 'GK',
    };
  }, [player.id, player.name, player.nationality, player.age, player.position, player.heightCm]);

  const gradId = `av-bg-${player.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      viewBox="0 0 36 36"
      className="h-[26px] w-[26px] shrink-0 overflow-hidden rounded-[4px] bg-[#22252b]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#32353d" />
          <stop offset="100%" stopColor="#1b1d22" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" fill={`url(#${gradId})`} />

      {visual.isGk ? (
        <>
          <path d="M5 36C6.5 28.5 11.2 26 18 26C24.8 26 29.5 28.5 31 36Z" fill="#23323d" />
          <path d="M13 26.5L18 30.2L23 26.5" stroke="#4fd1c5" strokeWidth="1.2" fill="none" />
        </>
      ) : (
        <>
          <path d="M5 36C6.5 28.5 11.2 26 18 26C24.8 26 29.5 28.5 31 36Z" fill={clubPrimary || '#f3f4f6'} />
          <rect x="8.5" y="30.5" width="19" height="2" fill={clubSecondary || '#ffffff'} opacity="0.9" />
          <path d="M13.5 26L18 29.5L22.5 26" stroke={clubSecondary || '#18181b'} strokeWidth="1.3" fill="none" />
        </>
      )}

      <rect x="15.1" y="21.5" width="5.8" height="5.5" rx="2" fill={visual.skinTone} />
      <circle cx="11.6" cy="16.5" r="1.7" fill={visual.skinTone} />
      <circle cx="24.4" cy="16.5" r="1.7" fill={visual.skinTone} />
      <rect x="11.8" y="8.6" width="12.4" height="14.5" rx="5.8" fill={visual.skinTone} />

      {visual.hairStyle === 'fade' && (
        <path
          d="M11.6 13.5C11.6 9 14 6.6 18 6.6C22 6.6 24.4 9 24.4 13.5C23.5 11.1 21.3 10.2 18 10.2C14.7 10.2 12.5 11.1 11.6 13.5Z"
          fill={visual.hairColor}
        />
      )}
      {visual.hairStyle === 'buzz' && (
        <path
          d="M12 13C12.2 8.7 14.5 6.9 18 6.9C21.5 6.9 23.8 8.7 24 13C22.8 11.2 20.8 10.4 18 10.4C15.2 10.4 13.2 11.2 12 13Z"
          fill={visual.hairColor}
          opacity="0.9"
        />
      )}
      {visual.hairStyle === 'short' && (
        <path
          d="M11.4 14C11.2 8.4 14 6.2 18 6.2C22 6.2 24.8 8.4 24.6 14C23.5 11.4 21.5 10.6 18 10.6C14.5 10.6 12.5 11.4 11.4 14Z"
          fill={visual.hairColor}
        />
      )}
      {visual.hairStyle === 'slick' && (
        <path
          d="M11.5 14C11 8.5 14.3 5.8 18.6 6.1C22.5 6.4 24.7 9 24.4 14C23.2 11.2 20.8 10 17.5 10.2C14.5 10.4 12.6 11.5 11.5 14Z"
          fill={visual.hairColor}
        />
      )}
      {visual.hairStyle === 'curly' && (
        <path
          d="M10.8 14C10.5 8.2 13.5 5.4 18 5.4C22.5 5.4 25.5 8.2 25.2 14C24 11.3 21.5 10.4 18 10.4C14.5 10.4 12 11.3 10.8 14Z"
          fill={visual.hairColor}
        />
      )}

      <circle cx="15.3" cy="15.4" r="0.85" fill="#171413" opacity="0.85" />
      <circle cx="20.7" cy="15.4" r="0.85" fill="#171413" opacity="0.85" />
      <path d="M14.1 13.8H16.5M19.5 13.8H21.9" stroke={visual.hairColor} strokeWidth="0.85" strokeLinecap="round" />

      {visual.facialHair === 'beard' && (
        <path
          d="M12.3 17.6C12.7 21.4 15 23.2 18 23.2C21 23.2 23.3 21.4 23.7 17.6C22.3 19.3 20.5 20.1 18 20.1C15.5 20.1 13.7 19.3 12.3 17.6Z"
          fill={visual.hairColor}
          opacity="0.72"
        />
      )}
      {visual.facialHair === 'stubble' && (
        <path
          d="M12.6 18.2C13.2 21.2 15.2 22.8 18 22.8C20.8 22.8 22.8 21.2 23.4 18.2C22 19.7 20.2 20.4 18 20.4C15.8 20.4 14 19.7 12.6 18.2Z"
          fill={visual.hairColor}
          opacity="0.32"
        />
      )}

      <path d="M16.2 19.8Q18 20.6 19.8 19.8" stroke="#5b3428" strokeWidth="0.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}
