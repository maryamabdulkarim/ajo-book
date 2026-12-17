/**
 * Pictures for the three intro pages, drawn in the same hand as the splash's
 * market scene: paper, ink, adire indigo, paid green, owes red and marigold.
 */
const ink = '#1c1a17'
const paper = '#faf6ee'
const indigo = '#23356b'
const green = '#1f7a4d'
const red = '#b5442b'
const marigold = '#e8a33d'
const line = '#d9cfbb'
const skin = '#6b3f22'

function Ground() {
  return <line x1="24" y1="236" x2="366" y2="236" stroke={line} strokeWidth="1.5" />
}

/** 1. The old notebook, and the same page on a phone */
export function NotebookArt() {
  return (
    <svg viewBox="0 0 390 250" className="intro-art" role="img" aria-label="An old ajo notebook next to a phone showing the same list of names">
      <Ground />
      {/* notebook */}
      <g transform="rotate(-8 120 150)">
        <rect x="46" y="70" width="140" height="150" rx="6" fill="#efe4cc" stroke={ink} strokeWidth="2" />
        <line x1="70" y1="70" x2="70" y2="220" stroke={red} strokeWidth="2" />
        {[96, 120, 144, 168, 192].map((y, i) => (
          <g key={y}>
            <line x1="56" y1={y + 6} x2="178" y2={y + 6} stroke="#cdbf9f" strokeWidth="1" />
            <path d={`M78 ${y}h${[44, 36, 50, 40, 30][i]}`} stroke="#5a554d" strokeWidth="2.5" strokeLinecap="round" />
            {i < 3 && <path d={`M150 ${y - 2}l5 5 9-10`} stroke={green} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        ))}
      </g>
      {/* arrow */}
      <path d="M200 140c14-14 30-16 44-8" stroke={marigold} strokeWidth="3" fill="none" strokeLinecap="round" strokeDasharray="2 7" />
      <path d="M238 124l8 8-11 3" stroke={marigold} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* phone */}
      <rect x="252" y="40" width="104" height="192" rx="16" fill={ink} />
      <rect x="259" y="52" width="90" height="170" rx="9" fill={paper} />
      <rect x="267" y="62" width="40" height="7" rx="3.5" fill={indigo} />
      <text x="267" y="92" fontFamily="Fraunces, serif" fontWeight="700" fontSize="17" fill={ink}>₦160k</text>
      {[106, 132, 158, 184].map((y, i) => (
        <g key={y}>
          <rect x="265" y={y} width="78" height="22" rx="5" fill={i === 1 ? '#fdf0d8' : '#fff'} stroke={i === 1 ? marigold : line} />
          <path d={`M271 ${y + 11}h${[30, 24, 34, 26][i]}`} stroke="#5a554d" strokeWidth="2.5" strokeLinecap="round" />
          {i < 3 ? (
            <g>
              <circle cx="333" cy={y + 11} r="6" fill={green} />
              <path d={`M330 ${y + 11}l2 2 4-4`} stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            </g>
          ) : (
            <rect x="322" y={y + 6} width="16" height="10" rx="3" fill={red} />
          )}
        </g>
      ))}
    </svg>
  )
}

/** 2. One tap marks paid; a reminder goes out to the rest */
export function TapArt() {
  return (
    <svg viewBox="0 0 390 250" className="intro-art" role="img" aria-label="A finger taps Mark paid on a phone, and a reminder message goes out">
      <Ground />
      {/* phone */}
      <rect x="104" y="30" width="120" height="206" rx="18" fill={ink} />
      <rect x="112" y="44" width="104" height="182" rx="10" fill={paper} />
      {/* paid row */}
      <rect x="120" y="58" width="88" height="40" rx="7" fill="#e3efe7" />
      <path d="M128 72h36" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M128 84h28" stroke={green} strokeWidth="3" strokeLinecap="round" />
      <circle cx="194" cy="78" r="9" fill={green} />
      <path d="M190 78l3 3 6-6" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* row being tapped */}
      <rect x="120" y="106" width="88" height="56" rx="7" fill="#fff" stroke={line} />
      <path d="M128 120h40" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M128 132h26" stroke={red} strokeWidth="3" strokeLinecap="round" />
      <rect x="152" y="138" width="50" height="18" rx="5" fill={indigo} />
      <path d="M160 147h34" stroke={paper} strokeWidth="2.5" strokeLinecap="round" />
      {/* last row */}
      <rect x="120" y="170" width="88" height="40" rx="7" fill="#fff" stroke={line} />
      <path d="M128 184h30" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M128 196h22" stroke={red} strokeWidth="3" strokeLinecap="round" />
      {/* tap ripple and pointing hand, coming in from the bottom right */}
      <circle cx="177" cy="147" r="16" fill="none" stroke={marigold} strokeWidth="2.5" className="intro-ripple" />
      <path d="M262 246l-46-52" stroke={skin} strokeWidth="30" strokeLinecap="round" />
      <path d="M222 200c-4-10-2-18 6-20l10 2c8 2 10 10 6 18z" fill={skin} />
      <path d="M181 150l34 40" stroke={skin} strokeWidth="11" strokeLinecap="round" />
      <path d="M218 206c-6-2-10 0-12 4M226 214c-6-2-10 0-12 4" stroke="#4e2c16" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M186 152l5 6" stroke="#8a5434" strokeWidth="3" strokeLinecap="round" />
      {/* reminder bubble */}
      <path d="M244 70h104a12 12 0 0 1 12 12v46a12 12 0 0 1-12 12h-82l-16 14v-14h-6a12 12 0 0 1-12-12v-46a12 12 0 0 1 12-12z" fill="#fff" stroke={green} strokeWidth="2.5" />
      <path d="M252 92h80M252 106h64M252 120h44" stroke="#5a554d" strokeWidth="3" strokeLinecap="round" />
      {/* bell */}
      <g transform="translate(320 176)">
        <path d="M-14 10c4-4 4-8 4-14a10 10 0 0 1 20 0c0 6 0 10 4 14z" fill={marigold} stroke="#b97a1d" strokeWidth="1.5" />
        <circle cx="0" cy="14" r="3.5" fill="#b97a1d" />
        <path d="M-22-8c-3 4-3 10 0 14M22-8c3 4 3 10 0 14" stroke={marigold} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  )
}

/** 3. The money stays in the holder's own hands; the phone only keeps the record */
export function SafeArt() {
  return (
    <svg viewBox="0 0 390 250" className="intro-art" role="img" aria-label="Coins stay in the holder's own purse; the phone only keeps the record">
      <Ground />
      {/* purse with coins */}
      <path d="M64 130h108l-10 98H74z" fill={indigo} />
      <path d="M64 130c10-18 26-24 54-24s44 6 54 24" fill="none" stroke="#1a2850" strokeWidth="5" strokeLinecap="round" />
      {[84, 104, 124, 144, 164, 184, 204].map((y, i) => (
        <circle key={y} cx={i % 2 ? 96 : 146} cy={y + 14} r="2.2" fill={marigold} />
      ))}
      {[[90, 6], [118, 8], [146, 5]].map(([x, n]) =>
        Array.from({ length: n }, (_, j) => (
          <rect key={`${x}-${j}`} x={x - 11} y={124 - j * 7} width="22" height="7" rx="3.5" fill={j % 2 ? marigold : '#d89428'} stroke="#b97a1d" strokeWidth="1" />
        )),
      )}
      {/* phone with book only */}
      <rect x="236" y="56" width="104" height="176" rx="16" fill={ink} />
      <rect x="243" y="68" width="90" height="154" rx="9" fill={paper} />
      <rect x="262" y="92" width="52" height="64" rx="4" fill="#efe4cc" stroke={ink} strokeWidth="2" />
      <line x1="288" y1="92" x2="288" y2="156" stroke={ink} strokeWidth="1.5" />
      <path d="M268 106h14M268 116h14M268 126h14M294 106h14M294 116h14M294 126h14" stroke="#5a554d" strokeWidth="1.6" />
      {/* "no money" sign on the phone */}
      <g transform="translate(288 186)">
        <circle r="17" fill="#fff" stroke={red} strokeWidth="3" />
        <text y="7" textAnchor="middle" fontFamily="Fraunces, serif" fontWeight="700" fontSize="20" fill={ink}>₦</text>
        <path d="M-12-12l24 24" stroke={red} strokeWidth="3" strokeLinecap="round" />
      </g>
      {/* shield tick between them */}
      <g transform="translate(204 104)">
        <path d="M0-20l16 6v12c0 12-7 20-16 24-9-4-16-12-16-24v-12z" fill={green} />
        <path d="M-6 2l4 4 8-9" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
