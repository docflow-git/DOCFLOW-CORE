/**
 * Decorative background for the left panel: a violet dusk sky over soft layered hills, drawn as SVG (no image download,
 * sharp at any size). Purely decorative, so it is hidden from assistive technology.
 */
export function AuthArtwork() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="df-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2a86" />
          <stop offset="0.45" stopColor="#6a4fc9" />
          <stop offset="0.75" stopColor="#9b7fe0" />
          <stop offset="1" stopColor="#c8b5f2" />
        </linearGradient>
        <radialGradient id="df-glow" cx="0.72" cy="0.38" r="0.45">
          <stop offset="0" stopColor="#f1e9ff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f1e9ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="df-hill-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5d45b4" />
          <stop offset="1" stopColor="#3b2b7d" />
        </linearGradient>
        <linearGradient id="df-hill-mid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a5fd0" />
          <stop offset="0.55" stopColor="#4a3596" />
          <stop offset="1" stopColor="#2b1f5c" />
        </linearGradient>
        <linearGradient id="df-hill-front" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a2b78" />
          <stop offset="1" stopColor="#1b1438" />
        </linearGradient>
        <linearGradient id="df-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.45" stopColor="#120d22" stopOpacity="0" />
          <stop offset="1" stopColor="#120d22" stopOpacity="0.85" />
        </linearGradient>
      </defs>

      <rect width="600" height="800" fill="url(#df-sky)" />
      <rect width="600" height="800" fill="url(#df-glow)" />
      {/* a few faint stars */}
      <g fill="#ffffff">
        <circle cx="338" cy="124" r="1.1" opacity="0.55" />
        <circle cx="486" cy="78" r="1.3" opacity="0.7" />
        <circle cx="548" cy="168" r="0.9" opacity="0.45" />
        <circle cx="140" cy="250" r="0.8" opacity="0.4" />
        <circle cx="420" cy="230" r="1" opacity="0.5" />
      </g>
      <path d="M0 430 C 120 380 210 410 300 392 C 400 372 470 330 600 352 L600 800 L0 800 Z" fill="url(#df-hill-back)" opacity="0.85" />
      <path d="M0 520 C 90 470 190 452 280 470 C 370 488 430 420 520 402 C 560 394 585 400 600 406 L600 800 L0 800 Z" fill="url(#df-hill-mid)" />
      <path d="M280 470 C 370 488 430 420 520 402 C 470 460 420 520 330 560 Z" fill="#c9b8ff" opacity="0.18" />
      <path d="M0 620 C 140 560 260 600 360 590 C 460 580 520 540 600 552 L600 800 L0 800 Z" fill="url(#df-hill-front)" />
      <rect width="600" height="800" fill="url(#df-shade)" />
    </svg>
  );
}
