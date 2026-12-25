/** The Metal mark: a horned skull. Eyes, nose and teeth are cut out, so it works on any background. */
export function Skull({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 110" fill="currentColor" aria-hidden="true">
      <path d="M27 45C8 43 1 24 6 3c5 15 14 21 30 21-5 6-8 13-9 21Z" />
      <path d="M93 45c19-2 26-21 21-42-5 15-14 21-30 21 5 6 8 13 9 21Z" />
      <path
        fillRule="evenodd"
        d="M60 16c-22 0-33 16-33 35 0 11 3 17 9 22 4 3 4 7 4 11 0 3 2 4 4 4v14l5 4 5-3 6 5 6-5 5 3 5-4V88c2 0 4-1 4-4 0-4 0-8 4-11 6-5 9-11 9-22 0-19-11-35-33-35ZM35 52l19 8c1 9-4 14-11 14-6 0-10-8-8-22Zm50 0-19 8c-1 9 4 14 11 14 6 0 10-8 8-22ZM60 68l6 13-6-3-6 3 6-13ZM52 88h2v12h-2V88Zm7 0h2v13h-2V88Zm7 0h2v12h-2V88Z"
      />
    </svg>
  );
}
