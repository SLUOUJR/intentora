import type { ReactNode } from 'react';

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const icons = {
  sliders: (
    <Icon>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </Icon>
  ),
  select: (
    <Icon>
      <path d="M5 3l14 8-6 2-2 6z" />
    </Icon>
  ),
  rect: (
    <Icon>
      <rect x="4" y="5" width="16" height="14" rx="2" />
    </Icon>
  ),
  circle: (
    <Icon>
      <circle cx="12" cy="12" r="8" />
    </Icon>
  ),
  alignLeft: (
    <Icon>
      <path d="M4 4v16" />
      <rect x="8" y="6" width="12" height="4" rx="1" />
      <rect x="8" y="14" width="7" height="4" rx="1" />
    </Icon>
  ),
  alignCenterX: (
    <Icon>
      <path d="M12 4v2M12 10v4M12 18v2" />
      <rect x="5" y="6" width="14" height="4" rx="1" />
      <rect x="8" y="14" width="8" height="4" rx="1" />
    </Icon>
  ),
  alignRight: (
    <Icon>
      <path d="M20 4v16" />
      <rect x="4" y="6" width="12" height="4" rx="1" />
      <rect x="9" y="14" width="7" height="4" rx="1" />
    </Icon>
  ),
  alignTop: (
    <Icon>
      <path d="M4 4h16" />
      <rect x="6" y="8" width="4" height="12" rx="1" />
      <rect x="14" y="8" width="4" height="7" rx="1" />
    </Icon>
  ),
  alignCenterY: (
    <Icon>
      <path d="M4 12h2M10 12h4M18 12h2" />
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="8" width="4" height="8" rx="1" />
    </Icon>
  ),
  alignBottom: (
    <Icon>
      <path d="M4 20h16" />
      <rect x="6" y="4" width="4" height="12" rx="1" />
      <rect x="14" y="9" width="4" height="7" rx="1" />
    </Icon>
  ),
  spaceX: (
    <Icon>
      <path d="M4 4v16M20 4v16" />
      <rect x="9" y="7" width="6" height="10" rx="1" />
    </Icon>
  ),
  spaceY: (
    <Icon>
      <path d="M4 4h16M4 20h16" />
      <rect x="7" y="9" width="10" height="6" rx="1" />
    </Icon>
  ),
  toFront: (
    <Icon>
      <rect x="9" y="4" width="11" height="11" rx="2" fill="currentColor" />
      <path d="M6 9H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1" />
    </Icon>
  ),
  toBack: (
    <Icon>
      <rect x="9" y="4" width="11" height="11" rx="2" />
      <path d="M6 9H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1z" fill="currentColor" />
    </Icon>
  ),
  pen: (
    <Icon>
      <path d="M4 20c4-1 3-5 6-5s1 4 5 3" />
      <path d="M10 11l7.5-7.5a2.1 2.1 0 0 1 3 3L13 14l-3.6.6z" />
    </Icon>
  ),
  note: (
    <Icon>
      <path d="M5 4h14v11l-5 5H5z" />
      <path d="M19 15h-5v5M9 9h6M9 13h3" />
    </Icon>
  ),
  eraser: (
    <Icon>
      <path d="M8.5 19L4 14.5a1.5 1.5 0 0 1 0-2.1L12.4 4a1.5 1.5 0 0 1 2.1 0L20 9.5a1.5 1.5 0 0 1 0 2.1L12.6 19z" />
      <path d="M8.5 8l7.5 7.5M8 19h12" />
    </Icon>
  ),
  text: (
    <Icon>
      <path d="M5 6V4h14v2M12 4v16M9 20h6" />
    </Icon>
  ),
  image: (
    <Icon>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2" />
      <path d="M21 16l-5-5-9 9" />
    </Icon>
  ),
  line: (
    <Icon>
      <path d="M4 20L20 4" />
    </Icon>
  ),
  group: (
    <Icon>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
      <path d="M11 7h4a2 2 0 012 2v4" strokeDasharray="2 2" />
    </Icon>
  ),
  ungroup: (
    <Icon>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
    </Icon>
  ),
  duplicate: (
    <Icon>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
    </Icon>
  ),
  trash: (
    <Icon>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </Icon>
  ),
  undo: (
    <Icon>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 010 12h-3" />
    </Icon>
  ),
  redo: (
    <Icon>
      <path d="M15 14l5-5-5-5" />
      <path d="M20 9H10a6 6 0 000 12h3" />
    </Icon>
  ),
  desktop: (
    <Icon>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </Icon>
  ),
  mobile: (
    <Icon>
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M11 18h2" />
    </Icon>
  ),
  sparkle: (
    <Icon>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </Icon>
  ),
  download: (
    <Icon>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </Icon>
  ),
  upload: (
    <Icon>
      <path d="M12 20V9M7 14l5-5 5 5M5 4h14" />
    </Icon>
  ),
  plus: (
    <Icon>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  ),
  file: (
    <Icon>
      <path d="M14 3H6v18h12V7z" />
      <path d="M14 3v4h4" />
    </Icon>
  ),
  globe: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
    </Icon>
  ),
  chevronUp: (
    <Icon size={14}>
      <path d="M6 15l6-6 6 6" />
    </Icon>
  ),
  chevronDown: (
    <Icon size={14}>
      <path d="M6 9l6 6 6-6" />
    </Icon>
  ),
  close: (
    <Icon>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  ),
  copy: (
    <Icon size={16}>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
    </Icon>
  ),
  check: (
    <Icon size={16}>
      <path d="M5 12l5 5 9-10" />
    </Icon>
  ),
  bolt: (
    <Icon size={12}>
      <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </Icon>
  ),
  zoomIn: (
    <Icon>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.5-4.5M8 11h6M11 8v6" />
    </Icon>
  ),
  zoomOut: (
    <Icon>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.5-4.5M8 11h6" />
    </Icon>
  ),
  fit: (
    <Icon>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Icon>
  ),
  play: (
    <Icon>
      <path d="M7 4.5v15l12-7.5z" />
    </Icon>
  ),
  stop: (
    <Icon>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </Icon>
  ),
  replay: (
    <Icon>
      <path d="M4 12a8 8 0 108-8 8.5 8.5 0 00-6 2.5L4 8" />
      <path d="M4 3v5h5" />
    </Icon>
  ),
  shield: (
    <Icon>
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </Icon>
  ),
  eye: (
    <Icon size={14}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  ),
  eyeOff: (
    <Icon size={14}>
      <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4.1M6.6 6.6A17 17 0 002 12s3.5 7 10 7a10 10 0 005.4-1.6" />
    </Icon>
  ),
  hammer: (
    <Icon>
      <path d="M11.5 7.5l4-4 5 5-4 4z" />
      <path d="M14 10L4.5 19.5" />
    </Icon>
  ),
  menu: (
    <Icon>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </Icon>
  ),
  help: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 014.9.7c0 1.7-2.4 2.1-2.4 3.8M12 17h.01" />
    </Icon>
  ),
  layers: (
    <Icon>
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M3 13l9 5 9-5" />
    </Icon>
  ),
  pencil: (
    <Icon>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13 7l4 4" />
    </Icon>
  ),
  gift: (
    <Icon>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M5 12v8h14v-8M12 8v12M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0" />
    </Icon>
  ),
  key: (
    <Icon>
      <circle cx="8" cy="15" r="4" />
      <path d="M10.8 12.2L19 4M16 7l3 3M14 9l2 2" />
    </Icon>
  ),
  logout: (
    <Icon>
      <path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 16l-4-4 4-4M6 12h10" />
    </Icon>
  ),
  database: (
    <Icon size={14}>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </Icon>
  ),
  search: (
    <Icon size={16}>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </Icon>
  ),
  back: (
    <Icon size={16}>
      <path d="M15 6l-6 6 6 6" />
    </Icon>
  ),
};
