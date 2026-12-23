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
  again: <path d="M4 12a8 8 0 1 0 3-6.200M7 2v4.500h4.5" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
    {PATHS[name]}
  </svg>
)
