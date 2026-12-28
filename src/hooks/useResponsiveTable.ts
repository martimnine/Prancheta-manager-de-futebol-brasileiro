import { useEffect, useState } from 'react';

export interface ResponsiveTableState {
  isCompactViewport: boolean;
  isLandscapeMobile: boolean;
  prefersReducedMotion: boolean;
}

function readViewportState(): ResponsiveTableState {
  if (typeof window === 'undefined') {
    return {
      isCompactViewport: false,
      isLandscapeMobile: false,
      prefersReducedMotion: false,
    };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isCompactViewport = w < 1024;
  const isLandscapeMobile = w > h && h <= 540 && w <= 980;
  const prefersReducedMotion =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  return {
    isCompactViewport,
    isLandscapeMobile,
    prefersReducedMotion,
  };
}

export function useResponsiveTable(): ResponsiveTableState {
  const [state, setState] = useState<ResponsiveTableState>(() => readViewportState());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setState(readViewportState());
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return state;
}
