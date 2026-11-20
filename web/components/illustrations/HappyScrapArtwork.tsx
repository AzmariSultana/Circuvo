/**
 * Homepage hero visual: cheerful scrap characters on a weighing scale, in the same friendly spirit as
 * the Circuvo mascot (big shiny eyes, rosy cheeks). A cardboard box, a tin can and a plastic bottle
 * stand on a chunky rounded scale in the mascot's yellow gloves and sneakers; the box waves, the bottle
 * cheers with a taka coin and more coins pop out of the box. Gentle motion, off under reduced-motion.
 * The scale carries the Circuvo mark and a faint Dhaka skyline sits behind, so it reads as Circuvo in Dhaka:
 * "your scrap is worth money", without a bin. Square, transparent background.
 */

/** Mascot-style face: two big eyes with highlights, rosy cheeks, an open smile. */
export function Face({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g>
      {[-1, 1].map((side) => (
        <g key={side}>
          <ellipse cx={x + side * 13 * s} cy={y} rx={7.5 * s} ry={9 * s} fill="#fff" />
          <circle cx={x + side * 13 * s + s} cy={y + 1.2 * s} r={4.8 * s} fill="#1F1A17" />
          <circle cx={x + side * 13 * s + 2.6 * s} cy={y - 1.8 * s} r={1.8 * s} fill="#fff" />
          <ellipse cx={x + side * 22 * s} cy={y + 12 * s} rx={6 * s} ry={3.5 * s} fill="#F4A08F" opacity="0.8" />
        </g>
      ))}
      <path d={`M${x - 7 * s} ${y + 10 * s} Q${x} ${y + 21 * s} ${x + 7 * s} ${y + 10 * s} Z`} fill="#6B2E22" />
      <ellipse cx={x} cy={y + 15.8 * s} rx={3.4 * s} ry={1.9 * s} fill="#E8737A" />
    </g>
  );
}

/** The mascot's yellow glove, so the characters read as one family with it. */
export function Glove({ x, y, r = 7 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#F7C531" stroke="#E0A92E" strokeWidth="1.5" />
      <circle cx={x - r * 0.75} cy={y + r * 0.2} r={r * 0.42} fill="#F7C531" stroke="#E0A92E" strokeWidth="1.2" />
      <circle cx={x + r * 0.25} cy={y - r * 0.3} r={r * 0.28} fill="#fff" opacity="0.5" />
    </g>
  );
}

/** The mascot's yellow sneaker with a white sole; flip points the toe left. */
export function Shoe({ x, y, w, flip = false }: { x: number; y: number; w: number; flip?: boolean }) {
  const h = w * 0.62;
  return (
    <g transform={flip ? `translate(${2 * x} 0) scale(-1 1)` : undefined}>
      <rect x={x - w} y={y - 1} width={w * 2} height={h * 0.38} rx={h * 0.19} fill="#fff" stroke="#D9DEE1" strokeWidth="1" />
      <path
        d={`M${x - w} ${y} Q${x - w} ${y - h} ${x - w * 0.15} ${y - h} Q${x + w * 0.35} ${y - h} ${x + w * 0.55} ${y - h * 0.45} Q${x + w} ${y - h * 0.35} ${x + w} ${y} Z`}
        fill="#F7C531"
      />
      <path d={`M${x + w * 0.3} ${y - h * 0.55} Q${x + w * 0.8} ${y - h * 0.4} ${x + w * 0.9} ${y - h * 0.05}`} fill="none" stroke="#E0A92E" strokeWidth="1.4" />
      <circle cx={x - w * 0.2} cy={y - h * 0.62} r={w * 0.11} fill="#fff" />
    </g>
  );
}

function Coin({ x, y, r, tilt = 0 }: { x: number; y: number; r: number; tilt?: number }) {
  return (
    <g transform={`rotate(${tilt} ${x} ${y})`}>
      <circle cx={x} cy={y + r * 0.12} r={r} fill="#D29E2B" />
      <circle cx={x} cy={y} r={r} fill="url(#hs-coin)" />
      <circle cx={x} cy={y} r={r * 0.72} fill="none" stroke="#E0A92E" strokeWidth={r * 0.1} />
      <text x={x} y={y + r * 0.36} textAnchor="middle" fontSize={r * 1.05} fontWeight="800" fill="#9A6B12">
        ৳
      </text>
    </g>
  );
}

/** Each character links to its card in "What your scrap becomes"; `links` holds their accessible names. */
export function HappyScrapArtwork({
  label,
  links,
  brand = "Circuvo",
  className,
}: {
  label: string;
  /** The wordmark on the scale, in the page language (সার্কুভো in Bangla). */
  brand?: string;
  links: { bottle: string; box: string; tin: string };
  className?: string;
}) {
  return (
    <svg viewBox="62 72 330 330" role="group" aria-label={label} className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="hs-box" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#DDAA6E" />
          <stop offset="1" stopColor="#C38A4E" />
        </linearGradient>
        <linearGradient id="hs-flap" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#EBC28F" />
          <stop offset="1" stopColor="#D9A86C" />
        </linearGradient>
        <linearGradient id="hs-bottle" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#A9D8F2" />
          <stop offset="0.55" stopColor="#CDEAFA" />
          <stop offset="1" stopColor="#92C9EA" />
        </linearGradient>
        <linearGradient id="hs-tin" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#AEB8BE" />
          <stop offset="0.45" stopColor="#E6EBEE" />
          <stop offset="1" stopColor="#A3AEB5" />
        </linearGradient>
        <linearGradient id="hs-scale" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#1A8A6E" />
          <stop offset="1" stopColor="#0F6550" />
        </linearGradient>
        <linearGradient id="hs-plate" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#E9EEF0" />
          <stop offset="1" stopColor="#C6D0D5" />
        </linearGradient>
        <radialGradient id="hs-coin" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="1" stopColor="#F2B83A" />
        </radialGradient>
        <pattern id="hs-windows" width="10" height="13" patternUnits="userSpaceOnUse">
          <rect x="3" y="3" width="4.5" height="6" rx="1" fill="#D3EADD" />
        </pattern>
        <radialGradient id="hs-skyfade" cx="0.5" cy="0.66" r="0.56">
          <stop offset="0.55" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id="hs-skymask">
          <rect x="62" y="72" width="330" height="330" fill="url(#hs-skyfade)" />
        </mask>
      </defs>
      {/* gentle motion: coins float, the box waves, the bottle cheers. Off under reduced motion. */}
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .hs-float { animation: hs-float 3.2s ease-in-out infinite alternate; }
          .hs-late { animation-delay: -1.6s; }
          .hs-wave { transform-box: fill-box; transform-origin: 100% 100%; animation: hs-wave 1.4s ease-in-out infinite alternate; }
          .hs-cheer { transform-box: fill-box; transform-origin: 0% 100%; animation: hs-cheer 2s ease-in-out infinite alternate; }
        }
        .hs-link { cursor: pointer; outline: none; }
        .hs-lift { transform-box: fill-box; transform-origin: 50% 100%; transition: transform 0.2s ease; }
        .hs-link:hover .hs-lift, .hs-link:focus-visible .hs-lift { transform: translateY(-4px) scale(1.03); }
        .hs-link:focus-visible .hs-lift { filter: drop-shadow(0 0 0.5px #147D64) drop-shadow(0 0 3px #147D64); }
        @keyframes hs-float { from { transform: translateY(0); } to { transform: translateY(-7px); } }
        @keyframes hs-wave { from { transform: rotate(-10deg); } to { transform: rotate(14deg); } }
        @keyframes hs-cheer { from { transform: rotate(0deg); } to { transform: rotate(-9deg); } }
      `}</style>

      {/* faint Dhaka skyline behind the scene (ties to "Now available in Dhaka" and the other illustrations) */}
      <g mask="url(#hs-skymask)" opacity="0.75">
        <g fill="#E8F5EE" stroke="#C3E2D2" strokeWidth="1.5">
          {[
            { x: 80, w: 40, top: 236 },
            { x: 124, w: 34, top: 204 },
            { x: 162, w: 46, top: 180, tank: true },
            { x: 212, w: 30, top: 228 },
            { x: 246, w: 40, top: 172, tank: true },
            { x: 336, w: 46, top: 196, tank: true },
          ].map(({ x, w, top, tank }) => (
            <g key={x}>
              <rect x={x} y={top} width={w} height={306 - top} />
              {tank && <rect x={x + w / 2 - 7} y={top - 9} width="14" height="8" rx="2" />}
            </g>
          ))}
          {/* mosque: hall, dome, minaret */}
          <rect x="296" y="240" width="34" height="66" />
          <path d="M298 240 Q313 210 328 240 Z" />
          <rect x="287" y="196" width="7" height="110" />
          <path d="M286 196 L290.5 184 L295 196 Z" />
        </g>
        <g fill="url(#hs-windows)">
          {[
            [83, 242, 34], [127, 210, 28], [165, 186, 40], [215, 234, 24], [249, 178, 34], [339, 202, 40],
          ].map(([x, top, w]) => (
            <rect key={x} x={x} y={top} width={w} height={300 - top} />
          ))}
        </g>
      </g>

      {/* ground shadow */}
      <ellipse cx="240" cy="384" rx="140" ry="12" fill="#0F6550" opacity="0.13" />

      {/* ── coins popping out of the box ── */}
      <path d="M172 216 Q164 180 168 140" fill="none" stroke="#F2C14E" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 8" />
      <path d="M192 216 Q206 172 218 128" fill="none" stroke="#F2C14E" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 8" />
      <g className="hs-float">
        <Coin x={168} y={140} r={17} tilt={-12} />
      </g>
      <g className="hs-float hs-late">
        <Coin x={218} y={128} r={13} tilt={10} />
      </g>

      {/* leaf sprigs growing from behind the scale */}
      <g fill="#5DB585">
        <ellipse cx="112" cy="292" rx="9" ry="22" transform="rotate(-32 112 292)" />
        <ellipse cx="128" cy="284" rx="8" ry="20" transform="rotate(-8 128 284)" />
        <ellipse cx="368" cy="290" rx="9" ry="22" transform="rotate(30 368 290)" />
        <ellipse cx="352" cy="284" rx="8" ry="19" transform="rotate(6 352 284)" />
      </g>
      <g fill="#8ACFA9">
        <ellipse cx="100" cy="304" rx="6" ry="14" transform="rotate(-58 100 304)" />
        <ellipse cx="380" cy="304" rx="6" ry="14" transform="rotate(58 380 304)" />
      </g>

      {/* ── the scale: chunky rounded body, front dial, plate ── */}
      <rect x="140" y="374" width="22" height="9" rx="4" fill="#0B4D3D" />
      <rect x="318" y="374" width="22" height="9" rx="4" fill="#0B4D3D" />
      <rect x="128" y="316" width="224" height="62" rx="20" fill="url(#hs-scale)" />
      <path d="M146 324 H334" stroke="#3FB08F" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <circle cx="176" cy="349" r="19" fill="#0B4D3D" />
      <circle cx="176" cy="348" r="16" fill="#fff" />
      <g stroke="#0F6550" strokeWidth="2" strokeLinecap="round">
        <path d="M164 348 H167 M185 348 H188 M176 336 V339 M167.5 339.5 L169.6 341.6 M184.5 339.5 L182.4 341.6" />
      </g>
      <path d="M176 348 L183 340" stroke="#E0533F" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="176" cy="348" r="2.6" fill="#1F1A17" />
      {/* Circuvo mark (two linked rings) and wordmark */}
      <circle cx="218" cy="348" r="7.5" fill="none" stroke="#BFE8D2" strokeWidth="3" />
      <circle cx="229" cy="348" r="7.5" fill="none" stroke="#fff" strokeWidth="3" />
      <text x="243" y="354.5" className="font-heading" fontSize="18" fontWeight="800" fill="#fff" letterSpacing="-0.3">
        {brand}
      </text>
      <rect x="114" y="302" width="252" height="18" rx="9" fill="url(#hs-plate)" />
      <path d="M128 307 H352" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />

      {/* ── cardboard box, flaps open ── */}
      <a href="#becomes-box" aria-label={links.box} className="hs-link">
      <g className="hs-lift">
        <ellipse cx="174" cy="303" rx="44" ry="4" fill="#0F6550" opacity="0.15" />
        <path d="M132 222 L120 198 Q118 194 123 194 L170 200 L178 222 Z" fill="url(#hs-flap)" />
        <path d="M216 222 L228 198 Q230 194 225 194 L180 200 L172 222 Z" fill="url(#hs-flap)" />
        <rect x="132" y="220" width="84" height="84" rx="10" fill="url(#hs-box)" />
        <path d="M132 232 H216" stroke="#B57D44" strokeWidth="3" opacity="0.6" />
        <rect x="138" y="290" width="22" height="7" rx="3" fill="#B57D44" opacity="0.35" />
        <Face x={174} y={260} />
        {/* waving to you */}
        <g className="hs-wave">
          <path d="M136 262 Q118 256 110 236" fill="none" stroke="#B57D44" strokeWidth="6" strokeLinecap="round" />
          <Glove x={107} y={229} r={8} />
        </g>
        {/* arm round the tin */}
        <path d="M213 272 Q218 280 219 290" fill="none" stroke="#B57D44" strokeWidth="6" strokeLinecap="round" />
        <Shoe x={150} y={309} w={15} flip />
        <Shoe x={198} y={309} w={15} />
      </g>
      </a>

      {/* ── tin can, small and shy, the box's arm round it ── */}
      <a href="#becomes-tin" aria-label={links.tin} className="hs-link">
      <g className="hs-lift">
        <rect x="221" y="256" width="38" height="48" rx="7" fill="url(#hs-tin)" />
        <ellipse cx="240" cy="257" rx="19" ry="5" fill="#D6DDE1" stroke="#9AA6AD" strokeWidth="1.5" />
        <path d="M222 295 H258" stroke="#9AA6AD" strokeWidth="2" />
        <Face x={240} y={274} s={0.62} />
        <Glove x={220} y={292} r={6.5} />
        <Shoe x={230} y={309} w={10} flip />
        <Shoe x={251} y={309} w={10} />
      </g>
      </a>

      {/* ── plastic bottle, waving a taka coin (shifted right to give the tin room) ── */}
      <a href="#becomes-bottle" aria-label={links.bottle} className="hs-link">
      <g className="hs-lift">
      <g transform="translate(14 0)">
        <ellipse cx="282" cy="303" rx="28" ry="4" fill="#0F6550" opacity="0.15" />
        {/* raised arm with the coin */}
        <g className="hs-cheer">
          <path d="M306 236 Q326 220 328 194" fill="none" stroke="#7FB9DD" strokeWidth="6" strokeLinecap="round" />
          <Coin x={334} y={168} r={18} tilt={14} />
          <Glove x={328} y={191} r={7} />
        </g>
        {/* body: smooth shoulders, the bumpy PET base */}
        <path
          d="M272 158 H292 V176 Q292 182 298 186 Q310 194 310 214 V290 Q310 300 304 303 Q296 299 289 303 Q282 299 275 303 Q268 299 260 303 Q254 300 254 290 V214 Q254 194 266 186 Q272 182 272 176 Z"
          fill="url(#hs-bottle)"
        />
        {/* soft shading down the right side for depth */}
        <path d="M306 216 V288" fill="none" stroke="#6FAFD6" strokeWidth="6" strokeLinecap="round" opacity="0.3" />
        {/* label wrapping round the bottle */}
        <path d="M254 242 Q282 249 310 242 V274 Q282 281 254 274 Z" fill="#3E9B6E" />
        <path d="M260 262 Q268 255 276 262 T292 262 T306 260" fill="none" stroke="#BFE8D2" strokeWidth="2.4" strokeLinecap="round" />
        {/* highlights */}
        <path d="M262 200 V236 M262 284 V293" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        {/* neck ring and cap */}
        <rect x="268" y="165" width="28" height="5" rx="2.5" fill="#8CC6EA" />
        <rect x="266" y="146" width="32" height="18" rx="5" fill="#2F6FB5" />
        <path d="M272 149 V161 M278 149 V161 M284 149 V161 M290 149 V161" stroke="#245A96" strokeWidth="1.6" />
        {/* other hand on its hip, in front so you can see it */}
        <path d="M256 238 Q240 250 252 266" fill="none" stroke="#7FB9DD" strokeWidth="6" strokeLinecap="round" />
        <Glove x={253} y={268} r={6} />
        <Face x={282} y={212} s={0.74} />
        <Shoe x={270} y={309} w={12.5} flip />
        <Shoe x={295} y={309} w={12.5} />
      </g>
      </g>
      </a>
    </svg>
  );
}
