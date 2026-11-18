/**
 * About-page hero: what Circuvo actually is, in one Dhaka scene. A household hands a tied bundle of
 * newspapers to a bhangari collector at her building's grill gate; he weighs a sack of bottles on a
 * hand-held spring scale in front of her, his cycle van loaded behind him. No bin, no recycling logo,
 * no text, so it reads the same in Bangla and English. Transparent background: it sits on the hero
 * gradient, and the skyline and ground fade out at the edges.
 */
export function DoorstepWeighingArtwork({ label, className }: { label: string; className?: string }) {
  const skin1 = "#C68B67";
  const skin2 = "#A56B48";
  const ink = "#2D3B36";

  return (
    <svg viewBox="40 150 1140 600" role="img" aria-label={label} className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="dw-fadeX" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.16" stopColor="#fff" />
          <stop offset="0.84" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="dw-skylineMask">
          <rect width="1200" height="720" fill="url(#dw-fadeX)" />
        </mask>
        <radialGradient id="dw-ground" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#CFE9DC" />
          <stop offset="0.7" stopColor="#DDF0E6" stopOpacity="0.8" />
          <stop offset="1" stopColor="#E3F4EB" stopOpacity="0" />
        </radialGradient>
        <pattern id="dw-windows" width="22" height="26" patternUnits="userSpaceOnUse">
          <rect x="6" y="6" width="10" height="12" rx="1.5" fill="#CFE7DA" />
        </pattern>
        <pattern id="dw-lungi" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#2E7D5B" />
          <path d="M0 4H16M0 12H16" stroke="#4E9C78" strokeWidth="2.5" />
          <path d="M4 0V16M12 0V16" stroke="#3B8C67" strokeWidth="2" />
        </pattern>
        <pattern id="dw-gamchha" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#C8463D" />
          <path d="M0 3H10M3 0V10" stroke="#E9A23B" strokeWidth="1.6" />
        </pattern>
      </defs>

      {/* ── Dhaka skyline: flat-roofed blocks with rooftop water tanks and a mosque, fading at the sides ── */}
      <g mask="url(#dw-skylineMask)" opacity="0.75">
        <g fill="#E8F5EE" stroke="#B9DDCA" strokeWidth="2">
          <rect x="360" y="300" width="96" height="340" />
          <rect x="474" y="236" width="74" height="404" />
          <rect x="566" y="338" width="84" height="302" />
          <path d="M572 338 Q608 262 644 338 Z" />
          <rect x="662" y="214" width="16" height="426" />
          <path d="M660 214 L670 188 L680 214 Z" />
          <rect x="780" y="268" width="104" height="372" />
          <rect x="900" y="206" width="82" height="434" />
          <rect x="1000" y="288" width="124" height="352" />
          {/* rooftop water tanks, the most Dhaka thing on any roof */}
          <rect x="494" y="216" width="24" height="16" rx="3" />
          <path d="M498 232V236M514 232V236" />
          <rect x="924" y="186" width="26" height="16" rx="3" />
          <path d="M928 202V206M946 202V206" />
          <rect x="1040" y="268" width="24" height="16" rx="3" />
          <path d="M1044 284V288M1060 284V288" />
        </g>
        <g fill="url(#dw-windows)">
          <rect x="368" y="312" width="80" height="320" />
          <rect x="480" y="248" width="62" height="384" />
          <rect x="788" y="280" width="88" height="352" />
          <rect x="906" y="218" width="70" height="414" />
          <rect x="1008" y="300" width="108" height="332" />
        </g>
        {/* balcony rails */}
        <g stroke="#B9DDCA" strokeWidth="2">
          <path d="M780 330H884M780 400H884M780 470H884M780 540H884" />
          <path d="M1000 350H1124M1000 430H1124M1000 510H1124" />
        </g>
      </g>

      {/* ground */}
      <ellipse cx="610" cy="640" rx="560" ry="70" fill="url(#dw-ground)" />

      {/* ── Building entrance: cream wall, green collapsible grill gate, step and a potted plant ── */}
      <g>
        <rect x="70" y="252" width="250" height="388" fill="#F4EFE6" />
        <rect x="60" y="240" width="270" height="18" rx="3" fill="#E5DDCE" />
        <rect x="118" y="322" width="154" height="304" fill="#DCE8E2" />
        <rect x="112" y="316" width="166" height="10" rx="2" fill="#2F6F5E" />
        <g stroke="#2F6F5E" strokeWidth="3.5" strokeLinecap="round">
          {[126, 146, 166, 186, 206, 226, 246, 264].map((x) => (
            <path key={x} d={`M${x} 328V624`} />
          ))}
        </g>
        <path
          d="M126 340 L146 370 L126 400 L146 430 L126 460 L146 490 L126 520 L146 550 L126 580 L146 610
             M166 340 L186 370 L166 400 L186 430 L166 460 L186 490 L166 520 L186 550 L166 580 L186 610
             M206 340 L226 370 L206 400 L226 430 L206 460 L226 490 L206 520 L226 550 L206 580 L226 610
             M246 340 L264 370 L246 400 L264 430 L246 460 L264 490 L246 520 L264 550 L246 580 L264 610"
          fill="none"
          stroke="#2F6F5E"
          strokeWidth="2"
          opacity="0.7"
        />
        <rect x="96" y="626" width="204" height="14" rx="2" fill="#D8D0C0" />
        {/* plant */}
        <path d="M286 640 L292 596 L330 596 L336 640 Z" fill="#C26B4A" />
        <rect x="288" y="590" width="46" height="9" rx="3" fill="#A9573A" />
        <g fill="#3E9B6E">
          <ellipse cx="300" cy="566" rx="9" ry="24" transform="rotate(-28 300 566)" />
          <ellipse cx="322" cy="562" rx="9" ry="26" transform="rotate(24 322 562)" />
          <ellipse cx="311" cy="552" rx="8" ry="28" />
        </g>
        <g fill="#5DB585">
          <ellipse cx="292" cy="578" rx="6" ry="16" transform="rotate(-50 292 578)" />
          <ellipse cx="330" cy="578" rx="6" ry="16" transform="rotate(50 330 578)" />
        </g>
      </g>

      {/* soft shadows under the people and the van */}
      <g fill="#2F6F5E" opacity="0.12">
        <ellipse cx="432" cy="636" rx="56" ry="8" />
        <ellipse cx="722" cy="634" rx="60" ry="8" />
        <ellipse cx="1000" cy="636" rx="150" ry="9" />
      </g>

      {/* ── Household (left): salwar kameez with a mustard orna, holding out a tied bundle of newspapers ── */}
      <g>
        <path d="M410 520 L430 520 L428 628 L414 628 Z" fill="#F3E3D3" />
        <path d="M432 520 L452 520 L448 628 L434 628 Z" fill="#F3E3D3" />
        <ellipse cx="420" cy="633" rx="13" ry="5" fill="#6B4A3A" />
        <ellipse cx="443" cy="633" rx="13" ry="5" fill="#6B4A3A" />
        {/* back arm */}
        <path d="M414 404 Q430 450 488 482" fill="none" stroke={skin1} strokeWidth="13" strokeLinecap="round" />
        <path d="M400 392 Q430 378 460 392 L476 560 Q430 574 384 560 Z" fill="#D9685A" />
        <path d="M398 394 Q432 424 470 476 L478 506 Q444 474 394 434 Z" fill="#F2C14E" />
        <path d="M454 394 Q470 400 476 420 L470 424 Q462 406 450 402 Z" fill="#F2C14E" />
        <rect x="424" y="360" width="13" height="24" rx="5" fill={skin1} />
        <circle cx="431" cy="340" r="26" fill={skin1} />
        <path d="M404 344 Q400 306 432 304 Q460 304 460 330 Q446 316 426 324 Q414 334 413 360 Z" fill="#2B2522" />
        <circle cx="403" cy="326" r="12" fill="#2B2522" />
        <circle cx="447" cy="338" r="2.6" fill="#2B2522" />
        <path d="M444 352 Q450 355 455 351" fill="none" stroke="#8A4F3A" strokeWidth="2" strokeLinecap="round" />
        {/* front arm */}
        <path d="M452 404 Q472 440 500 466" fill="none" stroke="#D9685A" strokeWidth="18" strokeLinecap="round" />
        <path d="M486 452 L512 474" fill="none" stroke={skin1} strokeWidth="13" strokeLinecap="round" />
        {/* newspaper bundle */}
        <g transform="rotate(-6 520 470)">
          <rect x="488" y="452" width="66" height="36" rx="3" fill="#ECE7DA" stroke="#C9C1AE" strokeWidth="2" />
          <path d="M494 462H548M494 470H548M494 478H548" stroke="#C9C1AE" strokeWidth="2" />
          <path d="M520 452V488M488 470H554" stroke="#A6773F" strokeWidth="3" />
        </g>
        <circle cx="492" cy="484" r="7.5" fill={skin1} />
        <circle cx="514" cy="476" r="7.5" fill={skin1} />
        {/* flattened cardboard and two tins waiting at her feet */}
        <rect x="462" y="606" width="66" height="26" rx="2" fill="#C99A64" />
        <path d="M462 616H528M462 624H528" stroke="#B0834F" strokeWidth="2" />
        <path d="M495 606V632" stroke="#A6773F" strokeWidth="3" />
        <g stroke="#9AA6AD" strokeWidth="2">
          <rect x="540" y="600" width="24" height="32" rx="3" fill="#D3DADE" />
          <path d="M540 610H564M540 620H564" />
          <rect x="568" y="608" width="22" height="24" rx="3" fill="#C4CDD2" />
          <path d="M568 618H590" />
        </g>
      </g>

      {/* ── Spring scale held up by the collector, with a sack of bottles on the hook ── */}
      <g>
        <g transform="translate(6 0)">
          <rect x="598" y="374" width="11" height="28" rx="4" fill="#8CC3E6" />
          <rect x="600" y="368" width="7" height="8" rx="2" fill="#2F6FB5" />
          <rect x="614" y="378" width="11" height="26" rx="4" fill="#A3D0EC" />
          <rect x="616" y="372" width="7" height="8" rx="2" fill="#2F6FB5" />
          <rect x="628" y="380" width="10" height="24" rx="4" fill="#8CC3E6" />
          <rect x="630" y="374" width="6" height="8" rx="2" fill="#2F6FB5" />
        </g>
        <path d="M598 400 Q622 388 646 400 L658 472 Q622 490 586 472 Z" fill="#EFE8D8" stroke="#CFC4AC" strokeWidth="2" />
        <path d="M602 414 Q622 420 644 412" fill="none" stroke="#CFC4AC" strokeWidth="2" />
        <path d="M622 362 V384 Q622 394 614 392" fill="none" stroke="#5B6770" strokeWidth="4" strokeLinecap="round" />
        <rect x="606" y="292" width="32" height="72" rx="10" fill="#E2E8EA" stroke="#9AA6AD" strokeWidth="2" />
        <circle cx="622" cy="320" r="12.5" fill="#fff" stroke="#147D64" strokeWidth="2.5" />
        <path d="M622 320 L630 312" stroke="#147D64" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="622" cy="320" r="2.2" fill="#147D64" />
        <circle cx="622" cy="283" r="9" fill="none" stroke="#5B6770" strokeWidth="4" />
      </g>

      {/* ── Collector (centre right): checked lungi, gamchha on the shoulder, raising the scale ── */}
      <g>
        <path d="M690 498 L754 498 L760 622 L684 622 Z" fill="url(#dw-lungi)" />
        <path d="M690 498 L754 498 L755 510 L689 510 Z" fill="#256B4C" />
        <rect x="694" y="618" width="11" height="10" fill={skin2} />
        <rect x="737" y="618" width="11" height="10" fill={skin2} />
        <ellipse cx="697" cy="632" rx="14" ry="5" fill="#5A3B2C" />
        <ellipse cx="745" cy="632" rx="14" ry="5" fill="#5A3B2C" />
        <path d="M684 392 Q720 376 758 392 L764 508 L680 508 Z" fill="#EEF3F7" />
        <path d="M721 392V506" stroke="#D3DCE3" strokeWidth="2" />
        {/* lowered arm, short sleeve, gamchha over the shoulder */}
        <path d="M760 424 Q770 452 764 482" fill="none" stroke={skin2} strokeWidth="13" strokeLinecap="round" />
        <path d="M752 398 Q764 408 764 428" fill="none" stroke="#EEF3F7" strokeWidth="18" strokeLinecap="round" />
        <circle cx="764" cy="486" r="7.5" fill={skin2} />
        <path d="M742 386 Q764 392 766 440 L752 446 Q750 406 730 392 Z" fill="url(#dw-gamchha)" />
        <rect x="714" y="358" width="13" height="26" rx="5" fill={skin2} />
        <circle cx="720" cy="338" r="26" fill={skin2} />
        <path d="M694 338 Q692 306 722 306 Q750 306 748 334 Q736 320 716 323 Q702 328 698 342 Z" fill="#1F1A17" />
        <path d="M697 344 Q699 368 718 368 Q734 366 742 352 Q728 360 714 357 Q704 352 700 342 Z" fill="#1F1A17" opacity="0.85" />
        <circle cx="704" cy="336" r="2.6" fill="#1F1A17" />
        {/* raised arm holding the scale's ring */}
        <path d="M690 398 L666 388" fill="none" stroke="#EEF3F7" strokeWidth="20" strokeLinecap="round" />
        <path d="M668 390 Q640 356 624 286" fill="none" stroke={skin2} strokeWidth="13" strokeLinecap="round" />
        <circle cx="622" cy="278" r="8.5" fill={skin2} />
      </g>

      {/* ── Cycle van (rickshaw-van), loaded with cardboard, a sack and newspapers ── */}
      <g>
        {/* cargo */}
        <rect x="842" y="476" width="82" height="52" rx="2" fill="#C99A64" />
        <path d="M842 490H924" stroke="#B0834F" strokeWidth="2" />
        <rect x="852" y="446" width="62" height="32" rx="2" fill="#D7AC77" />
        <path d="M883 446V478" stroke="#B0834F" strokeWidth="2" />
        <path d="M934 528 L940 466 Q970 446 1000 466 L1010 528 Z" fill="#EFE8D8" stroke="#CFC4AC" strokeWidth="2" />
        <path d="M948 470 Q970 478 994 470" fill="none" stroke="#CFC4AC" strokeWidth="2" />
        {/* platform */}
        <rect x="830" y="528" width="192" height="16" rx="3" fill="#B9834F" />
        <path d="M868 528V544M906 528V544M944 528V544M982 528V544" stroke="#9C6B3D" strokeWidth="2" />
        <path d="M832 528V504M1020 528V504M832 504H850M1004 504H1020" stroke="#9C6B3D" strokeWidth="4" strokeLinecap="round" />
        {/* frame */}
        <g stroke="#147D64" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M925 544 V592" />
          <path d="M1018 544 L1052 580 L1100 600" />
          <path d="M1018 540 L1060 502" />
          <path d="M1052 580 L1060 502" />
          <path d="M1060 520 L1110 478 L1100 600" />
        </g>
        <ellipse cx="1060" cy="496" rx="17" ry="6" fill={ink} />
        <path d="M1098 470 L1128 464" stroke={ink} strokeWidth="6" strokeLinecap="round" />
        <circle cx="1052" cy="580" r="10" fill="none" stroke={ink} strokeWidth="4" />
        {/* wheels */}
        {[
          { cx: 925, cy: 592, r: 42 },
          { cx: 1100, cy: 600, r: 34 },
        ].map(({ cx, cy, r }) => (
          <g key={cx}>
            <g stroke="#9AA6AD" strokeWidth="1.5">
              {[0, 30, 60, 90, 120, 150].map((a) => {
                const rad = (a * Math.PI) / 180;
                const dx = Math.cos(rad) * (r - 4);
                const dy = Math.sin(rad) * (r - 4);
                return <path key={a} d={`M${cx - dx} ${cy - dy} L${cx + dx} ${cy + dy}`} />;
              })}
            </g>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={ink} strokeWidth="7" />
            <circle cx={cx} cy={cy} r="5" fill={ink} />
          </g>
        ))}
      </g>
    </svg>
  );
}
