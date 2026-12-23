import type { ReactNode } from 'react'

const PATHS = {
  speed: <path d="M3 8h9M2 12h12M5 16h7M14 6l7 6-7 6z" />,
  turn: <path d="M19 12a7 7 0 1 1-3-5.7M16 2v5h-5" />,
  bite: <path d="M3 5c6-3 12-3 18 0l-3 6-3-4-3 5-3-5-3 4zM5 19c5 3 9 3 14 0l-3-4-2 2-2-3-2 3-2-2z" />,
  guard: <path d="M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z" />,
  sight: <><path d="M1 12c5-8 17-8 22 0-5 8-17 8-22 0z" /><circle cx="12" cy="12" r="3.4" /></>,
  heal: <><circle cx="12" cy="12" r="4.4" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4 4l3 3M17 17l3 3M20 4l-3 3M7 17l-3 3" /></>,
  dna: <path d="M7 2c0 8 10 12 10 20M17 2c0 8-10 12-10 20M8 6h8M9 9h6M9 15h6M8 18h8" />,
  parts: <><circle cx="10" cy="13" r="6" /><path d="M15 8l6-6M4 18l-2 3M16 15l5 2" /></>,
  shape: <><path d="M3 15c3-9 7 2 10-5s6-3 8-1" /><circle cx="3" cy="15" r="1.6" /><circle cx="12.5" cy="10.5" r="1.6" /><circle cx="21" cy="9" r="1.6" /></>,
  paint: <path d="M12 2c5 6 7 9 7 13a7 7 0 0 1-14 0c0-4 2-7 7-13zM9 15a3 3 0 0 0 3 3" />,
  undo: <path d="M8 4L3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3" />,
  dice: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" strokeWidth="3" /></>,
  check: <path d="M4 13l5 6L20 5" />,
  trash: <path d="M5 7h14M10 3h4M7 7l1 14h8l1-14M10.5 11v6M13.5 11v6" />,
  size: <path d="M14 3h7v7M21 3L3 21M10 21H3v-7" />,
  spin: <path d="M5 12a7 7 0 0 1 12-5l2 2M19 4v5h-5M19 12a7 7 0 0 1-12 5l-2-2M5 20v-5h5" />,
  sound: <path d="M3 9v6h4l6 5V4L7 9zM17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14" />,
  mute: <path d="M3 9v6h4l6 5V4L7 9zM17 9l5 6M22 9l-5 6" />,
  flat: <ellipse cx="12" cy="12" rx="5" ry="9.5" />,
  play: <path d="M7 3l14 9-14 9z" />,
  energy: <path d="M13 2L5 14h6l-1 8 9-13h-7z" />,
  dash: <path d="M3 6l6 6-6 6M10 6l6 6-6 6M17 6l5 6-5 6" />,
  health: <path d="M12 21C5 16 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 8-10 13z" />,
  tree: <path d="M12 22v-8M12 14C12 9 6 10 5 4M12 14c0-5 6-4 7-10M12 12V3M5 4H3M19 4h2" />,
  insides: <><ellipse cx="12" cy="12" rx="10" ry="8" /><circle cx="9" cy="11" r="2.6" /><circle cx="16" cy="10" r="1.3" /><circle cx="14.5" cy="15" r="1.6" /></>,
  log: <path d="M12 6c-3-2.5-6-2.5-10-1.5V19c4-1 7-1 10 1.5 3-2.5 6-2.5 10-1.5V4.5C18 3.5 15 3.5 12 6zM12 6v14" />,
  cloud: <><circle cx="8" cy="14" r="5" /><circle cx="15.5" cy="10" r="5.5" /><path d="M14 20h.01M19 19h.01M4 5h.01" strokeWidth="3" /></>,
  rival: <><path d="M3 4l5 4M21 4l-5 4" /><path d="M12 6c-5 0-8 3-8 8s4 7 8 7 8-2 8-7-3-8-8-8z" /><path d="M8 12l3 1.5M16 12l-3 1.5M8.5 17l2-1 1.5 1 1.5-1 2 1" /></>,
  lock: <path d="M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4" />,
  plus: <path d="M12 4v16M4 12h16" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  plant: <path d="M12 21v-9M12 14C6 14 4 10 4 5c6 0 8 4 8 9zM12 12c0-5 3-8 8-8 0 6-3 8-8 8z" />,
  gut: <path d="M5 4c0 5 14 1 14 6s-14 1-14 6c0 3 5 4 9 4M14 17v6" />,
  scent: <path d="M3 8c3-4 6 4 9 0s6 4 9 0M3 14c3-4 6 4 9 0s6 4 9 0M8 20c2-2 5 2 8 0" />,
  quiet: <path d="M3 12h3M18 12h3M9 9v6M12 7v10M15 9v6M4 3l16 18" />,
  shade: <><path d="M2 13a10 10 0 0 1 20 0zM12 13v6a2.5 2.5 0 0 0 5 0" /></>,
  memory: <><path d="M12 2l5 3v6l-5 3-5-3V5zM12 14v4M12 18l-5 4M12 18l5 4M4 3l16 14" /></>,
  twin: <><circle cx="8.5" cy="12" r="6" /><circle cx="18" cy="12" r="3.5" /></>,
  again: <path d="M4 12a8 8 0 1 0 3-6.2M7 2v4.5h4.5" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
    {PATHS[name]}
  </svg>
)
