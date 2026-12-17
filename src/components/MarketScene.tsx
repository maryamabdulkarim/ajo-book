/**
 * The market scene from the splash screens: a holder on a stool with her
 * notebook, a basket of tomatoes and stacks of coins. Drawn by hand as a
 * stand-in for the Figma illustration (Figma asset downloads are blocked here).
 */
export function MarketScene({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 390 210"
      role="img"
      aria-label="A woman sits on a stool writing in her ajo notebook, next to a basket of tomatoes and stacks of coins"
    >
      {/* ground */}
      <line x1="20" y1="200" x2="370" y2="200" stroke="#d9cfbb" strokeWidth="1.5" />
      <circle cx="105" cy="204" r="1.5" fill="#d9cfbb" />
      <circle cx="330" cy="204" r="1.5" fill="#d9cfbb" />

      {/* basket of tomatoes */}
      <circle cx="52" cy="168" r="7" fill="#b5442b" />
      <circle cx="66" cy="165" r="7.5" fill="#c4512f" />
      <circle cx="80" cy="168" r="7" fill="#b5442b" />
      <path d="M64 158c1-3 3-4 5-4" stroke="#1f7a4d" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M40 172h52l-6 26H46z" fill="#c98a3c" />
      <path d="M43 180h46M45 188h42" stroke="#a96d27" strokeWidth="2" />

      {/* stool */}
      <rect x="118" y="150" width="56" height="8" rx="3" fill="#8a5a33" />
      <path d="M124 158v42M168 158v42" stroke="#7a4d2a" strokeWidth="5" strokeLinecap="round" />

      {/* legs and wrapper */}
      <path d="M128 140c0-8 8-14 22-14h18c14 0 20 8 22 18l6 46h-14l-8-34h-24c-12 0-22-6-22-16z" fill="#23356b" />
      <circle cx="146" cy="138" r="2" fill="#e8a33d" />
      <circle cx="160" cy="146" r="2" fill="#e8a33d" />
      <circle cx="176" cy="140" r="2" fill="#e8a33d" />
      <circle cx="188" cy="160" r="2" fill="#e8a33d" />
      <circle cx="192" cy="178" r="2" fill="#e8a33d" />
      {/* feet */}
      <path d="M180 196h22c3 0 4 4 0 4h-24z" fill="#1c1a17" />
      <path d="M200 194h20c3 0 4 4 0 4h-22z" fill="#1c1a17" />

      {/* body */}
      <path d="M130 96c0-12 9-20 22-20h6c13 0 20 9 20 20v34h-48z" fill="#e8a33d" />
      <path d="M142 112h30M140 122h34" stroke="#cf8b27" strokeWidth="2" />

      {/* arm and notebook */}
      <path d="M160 100c10 4 20 12 26 22" stroke="#6b3f22" strokeWidth="9" strokeLinecap="round" fill="none" />
      <g transform="rotate(-12 196 118)">
        <rect x="182" y="104" width="30" height="24" rx="2" fill="#faf6ee" stroke="#1c1a17" strokeWidth="2" />
        <path d="M197 105v22" stroke="#1c1a17" strokeWidth="1.5" />
        <path d="M186 112h7M186 117h7M201 112h7M201 117h7" stroke="#5a554d" strokeWidth="1.3" />
      </g>

      {/* neck and head */}
      <rect x="150" y="66" width="10" height="12" rx="4" fill="#6b3f22" />
      <circle cx="155" cy="56" r="15" fill="#6b3f22" />
      {/* head wrap */}
      <path d="M139 52c0-14 10-22 20-22 9 0 17 5 18 14-6-3-12-3-18 0-7 3-14 6-20 8z" fill="#1f7a4d" />
      <path d="M170 38c8-6 16-4 18 2-6 0-12 2-16 6z" fill="#1f7a4d" />
      <circle cx="161" cy="57" r="1.6" fill="#1c1a17" />
      <path d="M160 64c2 1 4 1 5 0" stroke="#1c1a17" strokeWidth="1.3" fill="none" strokeLinecap="round" />

      {/* coin table */}
      <rect x="282" y="168" width="70" height="7" rx="2" fill="#8a5a33" />
      <path d="M290 175v25M344 175v25" stroke="#7a4d2a" strokeWidth="5" strokeLinecap="round" />
      {[294, 314, 334].map((x, i) =>
        Array.from({ length: [3, 5, 4][i] }, (_, j) => (
          <rect
            key={`${x}-${j}`}
            x={x - 9}
            y={162 - j * 6}
            width="18"
            height="6"
            rx="3"
            fill={j % 2 ? '#e8a33d' : '#d89428'}
            stroke="#b97a1d"
            strokeWidth="1"
          />
        )),
      )}
    </svg>
  )
}
