// The page's own icons, drawn on one 20 unit grid.

const SHAPES = {
  play: <path d="M6 3.6v12.8a.7.7 0 0 0 1.07.6l10.1-6.4a.7.7 0 0 0 0-1.2L7.07 3a.7.7 0 0 0-1.07.6Z" fill="currentColor" />,
  pause: <path d="M5 3.5h3.5v13H5zM11.5 3.5H15v13h-3.500z" fill="currentColor" />,
  sound: <path d="M3 7.500v5h3l4 3.500V4L6 7.500zM13 7.200a4 4 0 0 1 0 5.600M15.3 5a7 7 0 0 1 0 10" />,
  muted: <path d="M3 7.500v5h3l4 3.500V4L6 7.500zM13.5 8l4 4M17.5 8l-4 4" />,
  full: <path d="M7 3H3v4M13 3h4v4M7 17H3v-4M13 17h4v-4" />,
  save: <path d="M10 3v9.500M6 9l4 4 4-4M3.5 16.500h13" />,
  remove: <path d="M5 5l10 10M15 5 5 15" />,
  open: <path d="M10 13V3.500M6 7l4-4 4 4M3.5 12v4.500h13V12" />,
};

export function Icon({ name }: { name: keyof typeof SHAPES }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[name]}</svg>
  );
}
