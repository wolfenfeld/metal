import type { ReactNode } from "react";

const icon = (shape: ReactNode) => () => (
  <svg
    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true"
  >
    {shape}
  </svg>
);

export const SearchIcon = icon(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>);
export const PlayIcon = icon(<path fill="currentColor" d="M8 5.5v13l10.5-6.5z" />);
export const VideoIcon = icon(<><path d="M3 5h18v14H3z" /><path fill="currentColor" d="M10 9v6l5-3z" /></>);
export const EditIcon = icon(<path d="M4 20v-4L16 4l4 4L8 20zM13.5 6.5l4 4" />);
export const DeleteIcon = icon(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />);
