import { BoxBuddy, BottleBuddy, TinBuddy } from "@/components/illustrations/ScrapCharacters";
import { VanWithRider } from "@/components/illustrations/DhakaProgressArtwork";

/**
 * Household portal greeting: the homepage's scrap characters ride on the collector's cycle van, waving,
 * on their way to be recycled. Same characters, van and skyline as the public site, in a moment of its
 * own. No text, so it reads the same in Bangla and English. Transparent background.
 */
const SKYLINE: { x: number; w: number; top: number; tank?: boolean }[] = [
  { x: 18, w: 56, top: 92, tank: true },
  { x: 80, w: 42, top: 128 },
  { x: 128, w: 60, top: 70 },
  { x: 194, w: 46, top: 118, tank: true },
  { x: 246, w: 62, top: 84 },
  { x: 314, w: 44, top: 132 },
  { x: 364, w: 58, top: 76, tank: true },
  { x: 428, w: 48, top: 112 },
  { x: 482, w: 60, top: 94 },
];

// The van is drawn at VAN_SCALE with its local origin at (VAN_X, VAN_Y); the deck top sits at local y -17.
const VAN_X = 196;
const VAN_Y = 196;
const VAN_SCALE = 1.55;
const DECK_TOP = VAN_Y - 17 * VAN_SCALE;

export function PortalPickupArtwork({ label, className }: { label: string; className?: string }) {
  return (
    <svg viewBox="0 0 560 250" role="img" aria-label={label} className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pp-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.12" stopColor="#fff" />
          <stop offset="0.88" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="pp-mask">
          <rect width="560" height="250" fill="url(#pp-fade)" />
        </mask>
        <pattern id="pp-windows" width="12" height="15" patternUnits="userSpaceOnUse">
          <rect x="3.5" y="3.5" width="5" height="7" rx="1" fill="#D3EADD" />
        </pattern>
      </defs>

      {/* faint Dhaka skyline */}
      <g mask="url(#pp-mask)" opacity="0.5">
        <g fill="#E8F5EE" stroke="#C3E2D2" strokeWidth="1.5">
          {SKYLINE.map(({ x, w, top, tank }) => (
            <g key={x}>
              <rect x={x} y={top} width={w} height={230 - top} />
              {tank && <rect x={x + w / 2 - 8} y={top - 10} width="16" height="9" rx="2" />}
            </g>
          ))}
        </g>
        <g fill="url(#pp-windows)">
          {SKYLINE.map(({ x, w, top }) => (
            <rect key={`w${x}`} x={x + 4} y={top + 6} width={w - 8} height={218 - top} />
          ))}
        </g>
      </g>

      {/* road */}
      <g mask="url(#pp-mask)">
        <rect x="0" y="230" width="560" height="20" fill="#E2EFE8" />
        <path d="M0 240 H560" stroke="#fff" strokeWidth="2.5" strokeDasharray="18 14" />
      </g>
      <ellipse cx={VAN_X + 64 * VAN_SCALE} cy="232" rx="120" ry="6" fill="#0F6550" opacity="0.12" />

      {/* motion lines behind the van */}
      <g stroke="#9FD9BD" strokeWidth="3" strokeLinecap="round">
        <path d="M124 150 H150" />
        <path d="M112 166 H142" />
        <path d="M126 182 H150" />
      </g>

      {/* the collector's van, deck empty for the passengers */}
      <g transform={`translate(${VAN_X} ${VAN_Y}) scale(${VAN_SCALE})`}>
        <VanWithRider cargo={false} farWheel={false} />
      </g>

      {/* the three characters riding on the deck, waving (their shoes rest on the deck top) */}
      <BottleBuddy x={VAN_X - 27} y={DECK_TOP - 0.935 * 80} width={54} height={80} />
      <BoxBuddy x={VAN_X + 22} y={DECK_TOP - 0.914 * 62} width={64} height={62} />
      <TinBuddy x={VAN_X + 82} y={DECK_TOP - 0.864 * 48} width={48} height={48} />
    </svg>
  );
}
