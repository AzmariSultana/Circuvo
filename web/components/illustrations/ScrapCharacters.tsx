import { Face, Glove, Shoe } from "@/components/illustrations/HappyScrapArtwork";

/** Optional placement, so a scene can position a character directly (nested SVG). */
type Place = { className?: string; x?: number; y?: number; width?: number; height?: number };

/**
 * The hero's three scrap characters on their own, for the "What your scrap becomes" section. Same
 * coordinates, faces, gloves and sneakers as the hero artwork, each cropped to its own viewBox. Every
 * character has its own gradient ids so several can sit on one page. Decorative (aria-hidden): the card
 * text next to each one carries the meaning.
 */

export function BoxBuddy({ className, x, y, width, height }: Place) {
  return (
    <svg viewBox="92 184 146 140" aria-hidden focusable="false" className={className} x={x} y={y} width={width} height={height} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bb-box" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#DDAA6E" />
          <stop offset="1" stopColor="#C38A4E" />
        </linearGradient>
        <linearGradient id="bb-flap" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#EBC28F" />
          <stop offset="1" stopColor="#D9A86C" />
        </linearGradient>
      </defs>
      <ellipse cx="174" cy="312" rx="50" ry="5" fill="#0F6550" opacity="0.15" />
      <path d="M132 222 L120 198 Q118 194 123 194 L170 200 L178 222 Z" fill="url(#bb-flap)" />
      <path d="M216 222 L228 198 Q230 194 225 194 L180 200 L172 222 Z" fill="url(#bb-flap)" />
      <rect x="132" y="220" width="84" height="84" rx="10" fill="url(#bb-box)" />
      <path d="M132 232 H216" stroke="#B57D44" strokeWidth="3" opacity="0.6" />
      <Face x={174} y={260} />
      <path d="M136 262 Q118 256 110 236" fill="none" stroke="#B57D44" strokeWidth="6" strokeLinecap="round" />
      <Glove x={107} y={229} r={8} />
      <path d="M213 272 Q224 282 222 294" fill="none" stroke="#B57D44" strokeWidth="6" strokeLinecap="round" />
      <Glove x={222} y={297} r={7} />
      <Shoe x={150} y={309} w={15} flip />
      <Shoe x={198} y={309} w={15} />
    </svg>
  );
}

export function BottleBuddy({ className, x, y, width, height }: Place) {
  return (
    <svg viewBox="226 140 124 184" aria-hidden focusable="false" className={className} x={x} y={y} width={width} height={height} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ob-bottle" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#A9D8F2" />
          <stop offset="0.55" stopColor="#CDEAFA" />
          <stop offset="1" stopColor="#92C9EA" />
        </linearGradient>
      </defs>
      <ellipse cx="282" cy="312" rx="38" ry="5" fill="#0F6550" opacity="0.15" />
      <path d="M306 236 Q326 220 328 194" fill="none" stroke="#7FB9DD" strokeWidth="6" strokeLinecap="round" />
      <Glove x={328} y={191} r={7} />
      <path
        d="M272 158 H292 V176 Q292 182 298 186 Q310 194 310 214 V290 Q310 300 304 303 Q296 299 289 303 Q282 299 275 303 Q268 299 260 303 Q254 300 254 290 V214 Q254 194 266 186 Q272 182 272 176 Z"
        fill="url(#ob-bottle)"
      />
      <path d="M306 216 V288" fill="none" stroke="#6FAFD6" strokeWidth="6" strokeLinecap="round" opacity="0.3" />
      <path d="M254 242 Q282 249 310 242 V274 Q282 281 254 274 Z" fill="#3E9B6E" />
      <path d="M260 262 Q268 255 276 262 T292 262 T306 260" fill="none" stroke="#BFE8D2" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M262 200 V236 M262 284 V293" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      <rect x="268" y="165" width="28" height="5" rx="2.5" fill="#8CC6EA" />
      <rect x="266" y="146" width="32" height="18" rx="5" fill="#2F6FB5" />
      <path d="M272 149 V161 M278 149 V161 M284 149 V161 M290 149 V161" stroke="#245A96" strokeWidth="1.6" />
      <path d="M256 238 Q240 250 252 266" fill="none" stroke="#7FB9DD" strokeWidth="6" strokeLinecap="round" />
      <Glove x={253} y={268} r={6} />
      <Face x={282} y={212} s={0.74} />
      <Shoe x={270} y={309} w={12.5} flip />
      <Shoe x={295} y={309} w={12.5} />
    </svg>
  );
}

export function TinBuddy({ className, x, y, width, height }: Place) {
  return (
    <svg viewBox="196 236 88 88" aria-hidden focusable="false" className={className} x={x} y={y} width={width} height={height} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="tb-tin" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#AEB8BE" />
          <stop offset="0.45" stopColor="#E6EBEE" />
          <stop offset="1" stopColor="#A3AEB5" />
        </linearGradient>
      </defs>
      <ellipse cx="240" cy="312" rx="30" ry="4.5" fill="#0F6550" opacity="0.15" />
      <path d="M222 280 Q211 287 213 298" fill="none" stroke="#9AA6AD" strokeWidth="5" strokeLinecap="round" />
      <path d="M258 280 Q269 287 267 298" fill="none" stroke="#9AA6AD" strokeWidth="5" strokeLinecap="round" />
      <rect x="221" y="256" width="38" height="48" rx="7" fill="url(#tb-tin)" />
      <ellipse cx="240" cy="257" rx="19" ry="5" fill="#D6DDE1" stroke="#9AA6AD" strokeWidth="1.5" />
      <path d="M222 295 H258" stroke="#9AA6AD" strokeWidth="2" />
      <Face x={240} y={274} s={0.62} />
      <Glove x={213} y={300} r={5.5} />
      <Glove x={267} y={300} r={5.5} />
      <Shoe x={230} y={309} w={10} flip />
      <Shoe x={251} y={309} w={10} />
    </svg>
  );
}


/** The bottle on the phone, waving: "call us" for the contact page. Same bottle as above. */
export function BottleCaller({ className, x, y, width, height }: Place) {
  return (
    <svg viewBox="212 140 156 184" aria-hidden focusable="false" className={className} x={x} y={y} width={width} height={height} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="oc-bottle" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#A9D8F2" />
          <stop offset="0.55" stopColor="#CDEAFA" />
          <stop offset="1" stopColor="#92C9EA" />
        </linearGradient>
      </defs>
      <ellipse cx="282" cy="312" rx="38" ry="5" fill="#0F6550" opacity="0.15" />
      {/* phone arm: from behind the right side, up beside the face */}
      <path d="M306 250 Q330 240 332 214" fill="none" stroke="#7FB9DD" strokeWidth="6" strokeLinecap="round" />
      {/* waving arm (behind the body) */}
      <path d="M258 236 Q238 224 234 200" fill="none" stroke="#7FB9DD" strokeWidth="6" strokeLinecap="round" />
      <Glove x={233} y={196} r={7} />
      {/* body */}
      <path
        d="M272 158 H292 V176 Q292 182 298 186 Q310 194 310 214 V290 Q310 300 304 303 Q296 299 289 303 Q282 299 275 303 Q268 299 260 303 Q254 300 254 290 V214 Q254 194 266 186 Q272 182 272 176 Z"
        fill="url(#oc-bottle)"
      />
      <path d="M306 216 V288" fill="none" stroke="#6FAFD6" strokeWidth="6" strokeLinecap="round" opacity="0.3" />
      <path d="M254 242 Q282 249 310 242 V274 Q282 281 254 274 Z" fill="#3E9B6E" />
      <path d="M260 262 Q268 255 276 262 T292 262 T306 260" fill="none" stroke="#BFE8D2" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M262 200 V236 M262 284 V293" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      <rect x="268" y="165" width="28" height="5" rx="2.5" fill="#8CC6EA" />
      <rect x="266" y="146" width="32" height="18" rx="5" fill="#2F6FB5" />
      <path d="M272 149 V161 M278 149 V161 M284 149 V161 M290 149 V161" stroke="#245A96" strokeWidth="1.6" />
      <Face x={280} y={214} s={0.74} />
      {/* phone held up beside the face, with little sound waves */}
      <g transform="rotate(-8 334 198)">
        <rect x="324" y="180" width="20" height="34" rx="4" fill="#1F3A33" />
        <rect x="326.5" y="184" width="15" height="25" rx="2" fill="#5DB585" />
        <circle cx="334" cy="211" r="1.3" fill="#9FD9BD" />
      </g>
      <Glove x={332} y={212} r={7} />
      <g fill="none" stroke="#147D64" strokeWidth="2.6" strokeLinecap="round">
        <path d="M351 184 Q356 192 352 201" />
        <path d="M358 178 Q366 192 359 206" opacity="0.6" />
      </g>
      <Shoe x={270} y={309} w={12.5} flip />
      <Shoe x={295} y={309} w={12.5} />
    </svg>
  );
}
