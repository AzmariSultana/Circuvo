import { Face, Glove, Shoe } from "@/components/illustrations/HappyScrapArtwork";

/**
 * Household "Referrals" page: an old mobile phone shares an invitation (sealed with a Green Points leaf)
 * with two new friends, a folded newspaper and a glass jar, who wave back. New recyclable characters,
 * drawn in the same family style as the homepage ones (mascot faces, yellow gloves and sneakers).
 * No text, so it reads the same in Bangla and English. Transparent background.
 */
const GROUND = 190;

function Heart({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 3 C0 -1 -6 -2 -6 2.5 C-6 6 0 9 0 9 C0 9 6 6 6 2.5 C6 -2 0 -1 0 3 Z"
      fill="#F28B95"
    />
  );
}

/** An old mobile phone (e-waste) with its face on the screen and a share sign under it. */
function PhoneBuddy() {
  return (
    <g>
      <ellipse cx="60" cy={GROUND} rx="40" ry="5" fill="#0F6550" opacity="0.15" />
      {/* arms behind the body: one down, one raised to send the invitation */}
      <path d="M30 122 Q16 134 18 150" fill="none" stroke="#34424D" strokeWidth="6" strokeLinecap="round" />
      <Glove x={18} y={153} r={7} />
      <path d="M88 112 Q104 98 104 80" fill="none" stroke="#34424D" strokeWidth="6" strokeLinecap="round" />
      <Glove x={104} y={77} r={7} />
      {/* legs */}
      <path d="M48 174 V184 M72 174 V184" stroke="#34424D" strokeWidth="5" strokeLinecap="round" />
      {/* body and screen */}
      <rect x="28" y="64" width="64" height="112" rx="13" fill="#34424D" />
      <rect x="31" y="66" width="10" height="106" rx="5" fill="#fff" opacity="0.08" />
      <rect x="51" y="70" width="18" height="3.5" rx="1.75" fill="#5B6B76" />
      <rect x="34" y="79" width="52" height="82" rx="7" fill="#DDF4E9" />
      <circle cx="60" cy="168" r="3" fill="#5B6B76" />
      <Face x={60} y={110} s={0.72} />
      {/* share sign */}
      <g stroke="#147D64" strokeWidth="1.8">
        <path d="M54 146 L66 140 M54 146 L66 152" />
      </g>
      <g fill="#147D64">
        <circle cx="54" cy="146" r="3" />
        <circle cx="66" cy="140" r="3" />
        <circle cx="66" cy="152" r="3" />
      </g>
      <Shoe x={48} y={GROUND - 3} w={11} flip />
      <Shoe x={72} y={GROUND - 3} w={11} />
    </g>
  );
}

/** A small glass jar with a green lid, cheering with both hands up. */
function JarBuddy({ x }: { x: number }) {
  return (
    <g>
      <ellipse cx={x + 19} cy={GROUND} rx="24" ry="4" fill="#0F6550" opacity="0.15" />
      <path d={`M${x + 2} ${GROUND - 26} Q${x - 8} ${GROUND - 34} ${x - 8} ${GROUND - 46}`} fill="none" stroke="#7FBFAE" strokeWidth="5" strokeLinecap="round" />
      <Glove x={x - 8} y={GROUND - 49} r={5.5} />
      <path d={`M${x + 36} ${GROUND - 26} Q${x + 46} ${GROUND - 34} ${x + 46} ${GROUND - 46}`} fill="none" stroke="#7FBFAE" strokeWidth="5" strokeLinecap="round" />
      <Glove x={x + 46} y={GROUND - 49} r={5.5} />
      <rect x={x + 6} y={GROUND - 54} width="26" height="10" fill="#D4F0E7" stroke="#9ED3C2" strokeWidth="1.5" />
      <rect x={x} y={GROUND - 46} width="38" height="42" rx="11" fill="#D4F0E7" stroke="#9ED3C2" strokeWidth="1.5" />
      <path d={`M${x + 6} ${GROUND - 36} V${GROUND - 14}`} stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <rect x={x + 3} y={GROUND - 62} width="32" height="10" rx="3.5" fill="#3E9B6E" />
      <path d={`M${x + 7} ${GROUND - 57} H${x + 31}`} stroke="#2F7F59" strokeWidth="1.2" />
      <Face x={x + 19} y={GROUND - 28} s={0.48} />
      <Shoe x={x + 11} y={GROUND - 3} w={8} flip />
      <Shoe x={x + 27} y={GROUND - 3} w={8} />
    </g>
  );
}

/** A folded newspaper standing up, waving back. */
function NewspaperBuddy() {
  return (
    <g>
      <ellipse cx="296" cy={GROUND} rx="42" ry="5" fill="#0F6550" opacity="0.15" />
      <path d="M264 126 Q248 114 248 96" fill="none" stroke="#B9AE97" strokeWidth="6" strokeLinecap="round" />
      <Glove x={248} y={93} r={7} />
      <path d="M328 140 Q340 150 338 164" fill="none" stroke="#B9AE97" strokeWidth="6" strokeLinecap="round" />
      <Glove x={338} y={167} r={7} />
      <path d="M284 176 V184 M308 176 V184" stroke="#B9AE97" strokeWidth="5" strokeLinecap="round" />
      <path
        d="M267 90 H318 L331 103 V174 Q331 179 326 179 H267 Q262 179 262 174 V95 Q262 90 267 90 Z"
        fill="#F7F3EA"
        stroke="#D8CFBC"
        strokeWidth="2"
      />
      <path d="M318 90 V103 H331 Z" fill="#E6DDCA" stroke="#D8CFBC" strokeWidth="2" strokeLinejoin="round" />
      {/* headline and columns */}
      <rect x="270" y="98" width="40" height="6" rx="3" fill="#8E9AA3" />
      <rect x="270" y="109" width="53" height="3" rx="1.5" fill="#CFC7B6" />
      <rect x="270" y="115" width="44" height="3" rx="1.5" fill="#CFC7B6" />
      <rect x="270" y="162" width="22" height="3" rx="1.5" fill="#CFC7B6" />
      <rect x="298" y="162" width="25" height="3" rx="1.5" fill="#CFC7B6" />
      <rect x="270" y="168" width="18" height="3" rx="1.5" fill="#CFC7B6" />
      <rect x="298" y="168" width="20" height="3" rx="1.5" fill="#CFC7B6" />
      <Face x={296} y={136} s={0.72} />
      <Shoe x={284} y={GROUND - 3} w={11} flip />
      <Shoe x={308} y={GROUND - 3} w={11} />
    </g>
  );
}

export function ReferralInviteArtwork({ label, className }: { label: string; className?: string }) {
  return (
    <svg viewBox="0 0 360 210" role="img" aria-label={label} className={className} xmlns="http://www.w3.org/2000/svg">
      <style>{`
        .ri-fly { animation: ri-fly 3.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        @keyframes ri-fly { 0%, 100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-6px) rotate(-2deg); } }
        @media (prefers-reduced-motion: reduce) { .ri-fly { animation: none; transform: rotate(-6deg); } }
      `}</style>

      {/* soft ground */}
      <ellipse cx="180" cy={GROUND + 2} rx="172" ry="9" fill="#CFE9DC" opacity="0.7" />

      {/* the invitation's path, from the phone's raised hand to the newspaper's */}
      <path d="M110 70 Q178 -2 242 88" fill="none" stroke="#9FD9BD" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" />
      <Heart x={128} y={46} s={1.1} />
      <Heart x={226} y={50} s={0.9} />

      {/* the envelope in flight, sealed with a leaf */}
      <g className="ri-fly">
        <rect x="146" y="18" width="62" height="42" rx="7" fill="#FFFFFF" stroke="#7DC39F" strokeWidth="2.5" />
        <path d="M148 22 L177 44 L206 22" fill="none" stroke="#7DC39F" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M148 57 L168 41 M206 57 L186 41" stroke="#BFE6CF" strokeWidth="2" strokeLinecap="round" />
        <circle cx="177" cy="43" r="9.5" fill="#147D64" />
        <path d="M172 48 Q171 38 182 37 Q183 47 172 48 Z" fill="#FFFFFF" />
        <path d="M172 48 L178 42" stroke="#147D64" strokeWidth="1.2" strokeLinecap="round" />
      </g>

      <PhoneBuddy />
      <JarBuddy x={190} />
      <NewspaperBuddy />
    </svg>
  );
}
