import {
  BoxBuddy,
  BottleBuddy,
  TinBuddy,
} from "@/components/illustrations/ScrapCharacters";

/**
 * Household "Money" page: the scrap characters cheer around an open wallet of taka notes, with coins
 * popping out. The same characters as the homepage and the portal greeting, in a "you got paid" moment.
 * Only the ৳ sign, so it reads the same in Bangla and English. Transparent background.
 */
const GROUND = 190;

function Coin({ cx, cy, r = 11 }: { cx: number; cy: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy + 2} r={r} fill="#D69A17" />
      <circle cx={cx} cy={cy} r={r} fill="#F6C945" />
      <circle
        cx={cx}
        cy={cy}
        r={r - 3.5}
        fill="none"
        stroke="#E2A922"
        strokeWidth="1.6"
      />
      <text
        x={cx}
        y={cy + r * 0.36}
        textAnchor="middle"
        fontSize={r * 1.05}
        fontWeight="700"
        fill="#B37A0C"
        fontFamily="'Hind Siliguri', 'Noto Sans Bengali', 'Nirmala UI', sans-serif"
      >
        ৳
      </text>
    </g>
  );
}

function Note({ x, y, rotate }: { x: number; y: number; rotate: number }) {
  return (
    <g transform={`rotate(${rotate} ${x + 34} ${y + 20})`}>
      <rect
        x={x}
        y={y}
        width="68"
        height="40"
        rx="5"
        fill="#BFE6CF"
        stroke="#7DC39F"
        strokeWidth="2"
      />
      <rect
        x={x + 6}
        y={y + 6}
        width="56"
        height="28"
        rx="3"
        fill="none"
        stroke="#93D0B0"
        strokeWidth="1.5"
      />
      <circle cx={x + 34} cy={y + 20} r="9" fill="#9ED6B8" />
      <text
        x={x + 34}
        y={y + 24.5}
        textAnchor="middle"
        fontSize="12"
        fontWeight="700"
        fill="#2F7F59"
        fontFamily="'Hind Siliguri', 'Noto Sans Bengali', 'Nirmala UI', sans-serif"
      >
        ৳
      </text>
    </g>
  );
}

export function MoneyWalletArtwork({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 360 210"
      role="img"
      aria-label={label}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <style>{`
        .mw-pop { animation: mw-pop 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        .mw-pop.d1 { animation-delay: -1s; }
        .mw-pop.d2 { animation-delay: -2.1s; }
        @keyframes mw-pop { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        @media (prefers-reduced-motion: reduce) { .mw-pop { animation: none; } }
      `}</style>

      {/* soft ground */}
      <ellipse
        cx="180"
        cy={GROUND + 2}
        rx="172"
        ry="9"
        fill="#CFE9DC"
        opacity="0.7"
      />

      {/* wallet, notes and coins, centred between the characters */}
      <g transform="translate(22 0)">
        <g fill="#9FD9BD">
          <circle cx="96" cy="88" r="3" />
          <circle cx="250" cy="74" r="2.5" />
        </g>

        {/* coins popping out of the wallet */}
        <g className="mw-pop">
          <Coin cx={140} cy={66} r={11} />
        </g>
        <g className="mw-pop d1">
          <Coin cx={176} cy={46} r={13} />
        </g>
        <g className="mw-pop d2">
          <Coin cx={210} cy={70} r={10} />
        </g>

        {/* taka notes tucked in the wallet */}
        <Note x={118} y={96} rotate={-12} />
        <Note x={150} y={92} rotate={9} />

        {/* the wallet */}
        <ellipse
          cx="170"
          cy={GROUND}
          rx="62"
          ry="5"
          fill="#0F6550"
          opacity="0.16"
        />
        <rect x="112" y="118" width="116" height="70" rx="14" fill="#147D64" />
        <path
          d="M112 132 Q112 118 126 118 H214 Q228 118 228 132 V136 H112 Z"
          fill="#1A9478"
        />
        <path
          d="M124 176 H190"
          stroke="#0F6550"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.5"
        />
        {/* clasp strap */}
        <path
          d="M190 140 H232 Q238 140 238 146 V162 Q238 168 232 168 H190 Q184 168 184 162 V146 Q184 140 190 140 Z"
          fill="#0F6550"
        />
        <circle cx="222" cy="154" r="6" fill="#F6C945" />
        <circle cx="222" cy="154" r="2.4" fill="#D69A17" />
      </g>

      {/* the characters cheering */}
      <BottleBuddy x={4} y={GROUND - 0.935 * 118} width={80} height={118} />
      <BoxBuddy x={266} y={GROUND - 0.914 * 84} width={88} height={84} />
      <TinBuddy x={80} y={GROUND - 0.864 * 46} width={46} height={46} />
    </svg>
  );
}
