import { Face, Glove, Shoe } from "@/components/illustrations/HappyScrapArtwork";

/**
 * Household "Recycling impact" page: a small bar chart of what you sold, with a newspaper, a plastic
 * bottle and a tin can each standing on its own bar, the bars at different heights like the page's
 * "by material" list. It shows what the page measures (your scrap, by weight and material), not a
 * metaphor. Light palette on a soft circle, same family style as the other portal characters.
 * No text, so it reads the same in Bangla and English. Transparent background.
 */
const BASE = 176;
const BAR_W = 48;

/** A chart bar with a rounded top, standing on the baseline. */
function Bar({ x, h, fill }: { x: number; h: number; fill: string }) {
  const top = BASE - h;
  return (
    <path
      d={`M${x} ${BASE} V${top + 9} Q${x} ${top} ${x + 9} ${top} H${x + BAR_W - 9} Q${x + BAR_W} ${top} ${x + BAR_W} ${top + 9} V${BASE} Z`}
      fill={fill}
    />
  );
}

/** A folded newspaper, waving; feet at (cx, feet). */
function Paper({ cx, feet }: { cx: number; feet: number }) {
  const x = cx - 18;
  const y = feet - 50;
  return (
    <g>
      <path d={`M${x + 2} ${y + 18} Q${x - 10} ${y + 10} ${x - 10} ${y - 2}`} fill="none" stroke="#C4B9A3" strokeWidth="3.5" strokeLinecap="round" />
      <Glove x={x - 10} y={y - 4} r={4.5} />
      <path d={`M${x + 34} ${y + 26} Q${x + 42} ${y + 32} ${x + 41} ${y + 40}`} fill="none" stroke="#C4B9A3" strokeWidth="3.5" strokeLinecap="round" />
      <Glove x={x + 41} y={y + 42} r={4} />
      <path
        d={`M${x + 3} ${y} H${x + 28} L${x + 36} ${y + 8} V${y + 42} Q${x + 36} ${y + 45} ${x + 33} ${y + 45} H${x + 3} Q${x} ${y + 45} ${x} ${y + 42} V${y + 3} Q${x} ${y} ${x + 3} ${y} Z`}
        fill="#FAF7F0"
        stroke="#E0D7C6"
        strokeWidth="1.5"
      />
      <path d={`M${x + 28} ${y} V${y + 8} H${x + 36}`} fill="#EEE7D9" stroke="#E0D7C6" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x={x + 5} y={y + 5} width="18" height="3.5" rx="1.75" fill="#9AA6AF" />
      <rect x={x + 5} y={y + 11} width="25" height="2" rx="1" fill="#DCD4C4" />
      <rect x={x + 5} y={y + 38} width="11" height="2" rx="1" fill="#DCD4C4" />
      <rect x={x + 19} y={y + 38} width="12" height="2" rx="1" fill="#DCD4C4" />
      <Face x={cx} y={y + 23} s={0.42} />
      <Shoe x={cx - 7} y={feet - 1} w={6} flip />
      <Shoe x={cx + 7} y={feet - 1} w={6} />
    </g>
  );
}

/** A plastic bottle, both hands up; feet at (cx, feet). */
function Bottle({ cx, feet }: { cx: number; feet: number }) {
  const y = feet - 54;
  return (
    <g>
      <path d={`M${cx - 10} ${y + 30} Q${cx - 20} ${y + 22} ${cx - 20} ${y + 12}`} fill="none" stroke="#8CC4E4" strokeWidth="3.5" strokeLinecap="round" />
      <Glove x={cx - 20} y={y + 10} r={4.5} />
      <path d={`M${cx + 10} ${y + 30} Q${cx + 20} ${y + 22} ${cx + 20} ${y + 12}`} fill="none" stroke="#8CC4E4" strokeWidth="3.5" strokeLinecap="round" />
      <Glove x={cx + 20} y={y + 10} r={4.5} />
      <rect x={cx - 5} y={y} width="10" height="6" rx="1.5" fill="#3B82C4" />
      <path
        d={`M${cx - 4} ${y + 6} H${cx + 4} V${y + 11} Q${cx + 12} ${y + 15} ${cx + 12} ${y + 24} V${y + 50} Q${cx + 12} ${y + 53} ${cx + 9} ${y + 53} H${cx - 9} Q${cx - 12} ${y + 53} ${cx - 12} ${y + 50} V${y + 24} Q${cx - 12} ${y + 15} ${cx - 4} ${y + 11} Z`}
        fill="#D6EEFB"
        stroke="#A9D3EE"
        strokeWidth="1.5"
      />
      <path d={`M${cx - 12} ${y + 38} H${cx + 12} V${y + 46} H${cx - 12} Z`} fill="#6CC195" />
      <path d={`M${cx - 8} ${y + 22} V${y + 34}`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      <Face x={cx} y={y + 28} s={0.36} />
      <Shoe x={cx - 6} y={feet - 1} w={5.5} flip />
      <Shoe x={cx + 6} y={feet - 1} w={5.5} />
    </g>
  );
}

/** A tin can, waving; feet at (cx, feet). */
function Tin({ cx, feet }: { cx: number; feet: number }) {
  const y = feet - 36;
  return (
    <g>
      <path d={`M${cx + 14} ${y + 14} Q${cx + 24} ${y + 8} ${cx + 24} ${y - 2}`} fill="none" stroke="#B4BFC7" strokeWidth="3.5" strokeLinecap="round" />
      <Glove x={cx + 24} y={y - 4} r={4.5} />
      <path d={`M${cx - 14} ${y + 18} Q${cx - 21} ${y + 24} ${cx - 20} ${y + 30}`} fill="none" stroke="#B4BFC7" strokeWidth="3.5" strokeLinecap="round" />
      <Glove x={cx - 20} y={y + 32} r={4} />
      <rect x={cx - 15} y={y + 3} width="30" height="30" rx="5" fill="url(#ia-tin)" />
      <ellipse cx={cx} cy={y + 3} rx="15" ry="3.5" fill="#E1E7EB" stroke="#C3CDD4" strokeWidth="1" />
      <path d={`M${cx - 15} ${y + 10} H${cx + 15} M${cx - 15} ${y + 27} H${cx + 15}`} stroke="#C3CDD4" strokeWidth="1.5" />
      <Face x={cx} y={y + 17} s={0.36} />
      <Shoe x={cx - 6} y={feet - 1} w={5.5} flip />
      <Shoe x={cx + 6} y={feet - 1} w={5.5} />
    </g>
  );
}

export function ImpactChartArtwork({ label, className }: { label: string; className?: string }) {
  const bars = [
    { x: 74, h: 78, fill: "#3FA472" },
    { x: 128, h: 54, fill: "#74C79D" },
    { x: 182, h: 32, fill: "#A9DEC3" },
  ];
  return (
    <svg viewBox="0 0 300 200" role="img" aria-label={label} className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ia-tin" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#D5DDE3" />
          <stop offset="0.45" stopColor="#F5F8FA" />
          <stop offset="1" stopColor="#CCD5DC" />
        </linearGradient>
      </defs>

      {/* soft circle behind the chart */}
      <circle cx="152" cy="104" r="86" fill="#E3F4EB" />

      {/* faint gridlines and the baseline */}
      <g stroke="#C6E5D5" strokeWidth="1.2" strokeDasharray="4 5">
        <path d="M60 122 H244" />
        <path d="M60 146 H244" />
      </g>
      <path d="M56 176 H248" stroke="#9FCDB6" strokeWidth="2" strokeLinecap="round" />

      {bars.map((b) => (
        <Bar key={b.x} {...b} />
      ))}

      {/* each material standing on its own bar */}
      <Paper cx={74 + BAR_W / 2} feet={BASE - 78} />
      <Bottle cx={128 + BAR_W / 2} feet={BASE - 54} />
      <Tin cx={182 + BAR_W / 2} feet={BASE - 32} />
    </svg>
  );
}
