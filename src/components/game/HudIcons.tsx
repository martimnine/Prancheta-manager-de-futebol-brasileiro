import React from 'react';
import { TopBarTabId } from './hudTopBarSpec';

interface IconProps {
  className?: string;
}

export const SaoPauloCrestSvg: React.FC<IconProps> = ({ className = 'w-9 h-10' }) => (
  <svg viewBox="0 0 64 72" fill="none" className={className} aria-hidden="true">
    <path
      d="M6 6H58V34C58 50 45 62 32 68C19 62 6 50 6 34V6Z"
      fill="#0D100F"
      stroke="#F4F6F5"
      strokeWidth="3.5"
    />
    <rect x="9" y="9" width="46" height="14" rx="1" fill="#F4F6F5" />
    <text
      x="32"
      y="19"
      textAnchor="middle"
      fill="#0D100F"
      fontSize="9.5"
      fontWeight="800"
      fontFamily="Barlow Condensed, sans-serif"
      letterSpacing="0.8"
    >
      SPFC
    </text>
    <path d="M11 26H31V59C20 53 11 43 11 33V26Z" fill="#DC2626" />
    <path d="M33 26H53V33C53 43 44 53 33 59V26Z" fill="#181B1A" />
    <rect x="30.5" y="25" width="3" height="35" fill="#F4F6F5" />
  </svg>
);

export const TopBarTabIcon: React.FC<{ tabId: TopBarTabId; className?: string }> = ({
  tabId,
  className = 'w-4 h-4',
}) => {
  switch (tabId) {
    case 'gabinete':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M12 5V19" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="M3 9H6V15H3" />
          <path d="M21 9H18V15H21" />
        </svg>
      );
    case 'elenco':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M8 4L10.5 6H13.5L16 4L20 7L18 11H16V20H8V11H6L4 7L8 4Z" />
          <path d="M12 10V15" />
        </svg>
      );
    case 'tatica':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4V2.5H15V4" />
          <circle cx="9.5" cy="10.5" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="14.5" r="1.1" fill="currentColor" stroke="none" />
          <path d="M10.5 11.5L14 14M13 11L15 11.5L14.5 13.5" />
        </svg>
      );
    case 'mercado':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 9H18L15 6" />
          <path d="M20 15H6L9 18" />
        </svg>
      );
    case 'clube':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 11L12 5L20 11" />
          <path d="M6 10V19H18V10" />
          <path d="M10 19V14H14V19" />
        </svg>
      );
    case 'imprensa':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="9" y="3" width="6" height="10" rx="3" />
          <path d="M6 10A6 6 0 0 0 18 10" />
          <path d="M12 16V20" />
          <path d="M9 20H15" />
        </svg>
      );
    case 'mundo':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.8 12H20.2" />
          <path d="M12 3.5C14.8 6.3 14.8 17.7 12 20.5C9.2 17.7 9.2 6.3 12 3.5Z" />
        </svg>
      );
  }
};
