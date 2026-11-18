/**
 * Homepage "Our progress in Dhaka" backdrop: a wide, quiet Dhaka street along the bottom of the section.
 * Flat-roofed blocks with rooftop water tanks and a mosque, trees, completed-pickup pins joined by a
 * dotted route, and a collector riding his loaded cycle van. Same flat style and palette as the About
 * illustration. Decorative (aria-hidden): the numbers above carry the meaning. Fades out at both sides.
 */

const BUILDINGS: { x: number; w: number; top: number; tank?: boolean }[] = [
  { x: 10, w: 96, top: 110, tank: true },
  { x: 112, w: 70, top: 150 },
  { x: 188, w: 112, top: 96 },
  { x: 306, w: 78, top: 60, tank: true },
  { x: 390, w: 122, top: 120 },
  { x: 518, w: 70, top: 160 },
  { x: 594, w: 92, top: 84, tank: true },
  { x: 692, w: 104, top: 128 },
  { x: 990, w: 96, top: 100, tank: true },
  { x: 1092, w: 74, top: 146 },
  { x: 1172, w: 116, top: 70 },
  { x: 1294, w: 80, top: 124, tank: true },
  { x: 1380, w: 110, top: 90 },
  { x: 1496, w: 96, top: 136 },
];

const TREES = [104, 300, 512, 690, 980, 1166, 1376, 1562];

const PINS: [number, number][] = [
  [250, 150],
  [452, 112],
  [744, 150],
  [1128, 128],
  [1332, 104],
];

const skin = "#A56B48";
const ink = "#2D3B36";

export function DhakaProgressArtwork({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1600 260" aria-hidden focusable="false" className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="dp-fadeX" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.06" stopColor="#fff" />
          <stop offset="0.94" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="dp-mask">
          <rect width="1600" height="260" fill="url(#dp-fadeX)" />
        </mask>
        <pattern id="dp-windows" width="20" height="24" patternUnits="userSpaceOnUse">
          <rect x="6" y="6" width="9" height="11" rx="1.5" fill="#D3EADD" />
        </pattern>
      </defs>

      <g mask="url(#dp-mask)">
        {/* skyline */}
        <g fill="#E8F5EE" stroke="#C3E2D2" strokeWidth="2">
          {BUILDINGS.map(({ x, w, top }) => (
            <rect key={x} x={x} y={top} width={w} height={224 - top} />
          ))}
          {/* mosque: hall, dome, minaret */}
          <rect x="820" y="150" width="96" height="74" />
          <path d="M828 150 Q868 82 908 150 Z" />
          <path d="M868 88 V72" />
          <rect x="930" y="58" width="18" height="166" />
          <path d="M928 58 L939 32 L950 58 Z" />
          {BUILDINGS.filter((b) => b.tank).map(({ x, w, top }) => (
            <g key={`t${x}`}>
              <rect x={x + w / 2 - 13} y={top - 18} width="26" height="15" rx="3" />
              <path d={`M${x + w / 2 - 8} ${top - 3}V${top}M${x + w / 2 + 8} ${top - 3}V${top}`} />
            </g>
          ))}
        </g>
        <g fill="url(#dp-windows)">
          {BUILDINGS.map(({ x, w, top }) => (
            <rect key={`w${x}`} x={x + 6} y={top + 10} width={w - 12} height={206 - top} />
          ))}
        </g>

        {/* trees */}
        {TREES.map((x, i) => (
          <g key={`tr${x}`}>
            <rect x={x - 3} y="196" width="6" height="28" rx="2" fill="#C9B79C" />
            <circle cx={x} cy="190" r={i % 2 ? 18 : 22} fill={i % 2 ? "#8FCBAC" : "#7DC19E"} />
            <circle cx={x + 10} cy="182" r="12" fill="#A3D6BA" opacity="0.9" />
          </g>
        ))}

        {/* road */}
        <rect x="0" y="224" width="1600" height="36" fill="#E2EFE8" />
        <path d="M0 242 H1600" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="22 18" />

        {/* the day's route through completed pickups */}
        <path
          d="M250 172 C 320 214, 390 200, 452 134 S 640 214, 744 172 S 990 212, 1128 150 S 1270 196, 1332 126"
          fill="none"
          stroke="#2E9C78"
          strokeWidth="3"
          strokeDasharray="2 9"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* completed-pickup pins */}
        {PINS.map(([x, y]) => (
          <g key={`p${x}`} transform={`translate(${x} ${y}) scale(0.85)`}>
            <ellipse cx="0" cy="27" rx="9" ry="3" fill="#147D64" opacity="0.18" />
            <path d="M0 -26 C-14 -26 -22 -16 -22 -4 C-22 10 0 26 0 26 C0 26 22 10 22 -4 C22 -16 14 -26 0 -26 Z" fill="#147D64" />
            <circle cx="0" cy="-5" r="11" fill="#fff" />
            <path d="M-5 -5 L-1.5 -1.5 L5.5 -8.5" fill="none" stroke="#147D64" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}

        {/* collector riding off with the load after the last pickup */}
        <g transform="translate(1366 214)">
          {/* cargo and deck */}
          <path d="M-14 -16 L-10 -50 Q8 -60 26 -50 L30 -16 Z" fill="#EFE8D8" stroke="#CFC4AC" strokeWidth="2" />
          <rect x="34" y="-42" width="36" height="26" rx="2" fill="#C99A64" />
          <path d="M52 -42V-16" stroke="#A6773F" strokeWidth="2" />
          <rect x="-22" y="-16" width="102" height="9" rx="2" fill="#B9834F" />
          <g stroke="#3A4A44" strokeWidth="3.5" strokeLinecap="round">
            <path d="M18 12 V-7" />
            <path d="M18 12 L52 -7" />
          </g>
          {/* bicycle front */}
          <g stroke="#147D64" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M78 -11 L98 10" />
            <path d="M98 10 L92 -30" />
            <path d="M94 -20 L124 -24" />
            <path d="M98 10 L126 -10" />
            <path d="M125 -26 L128 12" />
          </g>
          <path d="M124 -26 L121 -40 Q113 -45 106 -41" fill="none" stroke="#3A4A44" strokeWidth="3.5" strokeLinecap="round" />
          {/* wheels */}
          {[18, 128].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="12" r="17" fill="none" stroke={ink} strokeWidth="4.5" />
              <path d={`M${cx - 13} 12 H${cx + 13} M${cx} -1 V25`} stroke="#9AA6AD" strokeWidth="1.2" />
              <circle cx={cx} cy="12" r="3" fill={ink} />
            </g>
          ))}
          {/* rider, pedalling: leaning forward with hands on the bar, lungi folded up to the knees,
              bare shins with feet on the pedals, gamchha on the shoulder */}
          <g strokeLinecap="round" strokeLinejoin="round" fill="none">
            {/* far leg and pedal */}
            <path d="M98 10 L88 17" stroke={ink} strokeWidth="2.5" />
            <path d="M93 -35 L102 -13" stroke="#256B4C" strokeWidth="11" />
            <path d="M101 -11 L91 13" stroke="#8E5A3C" strokeWidth="5" />
            {/* torso */}
            <path d="M86 -38 Q90 -42 99 -38 L113 -66 Q107 -76 97 -72 Z" fill="#E6EEF4" stroke="none" />
            <path d="M101 -73 Q109 -73 112 -67 L104 -50 L99 -54 Z" fill="#C8463D" stroke="none" />
            {/* near crank and pedal */}
            <path d="M98 10 L108 3" stroke={ink} strokeWidth="2.5" />
            <circle cx="98" cy="10" r="4.5" fill="#fff" stroke={ink} strokeWidth="2.5" />
            {/* near leg: folded lungi to the knee, shin down to the pedal */}
            <path d="M92 -34 L111 -18" stroke="#2E7D5B" strokeWidth="12" />
            <path d="M112 -15 L109 1" stroke={skin} strokeWidth="5.5" />
            <path d="M104 4 H115" stroke="#5A3B2C" strokeWidth="4" />
            {/* arm to the handlebar grip */}
            <path d="M109 -64 L116 -50 L109 -42" stroke={skin} strokeWidth="5" />
            <circle cx="108" cy="-41" r="3.5" fill={skin} stroke="none" />
          </g>
          {/* head, facing the road */}
          <rect x="103" y="-80" width="6" height="7" fill={skin} />
          <circle cx="107" cy="-86" r="9.5" fill={skin} />
          <path d="M115 -88 Q120 -84 115.5 -81 Z" fill={skin} />
          <path d="M97.5 -86 Q97 -97 107 -97 Q116 -97 116 -89 Q110 -92 104 -90 Q100 -88 100 -83 Z" fill="#1F1A17" />
          <path d="M100 -83 Q101 -76 108 -76 Q114 -76 115 -80 Q110 -79 106 -80 Q102 -81 100 -84 Z" fill="#1F1A17" />
          <circle cx="111" cy="-87" r="1.3" fill="#1F1A17" />
        </g>
      </g>
    </svg>
  );
}
