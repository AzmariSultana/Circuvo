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
        <ellipse cx="1010" cy="637" rx="150" ry="9" />
      </g>

      {/* ── Household (left), three-quarter view facing right: fitted kameez with an embroidered neckline
          and hem, salwar gathered at the ankle, orna draped over both shoulders, holding out newspapers. ── */}
      <g>
        {/* salwar and chappals */}
        <path d="M410 548 Q403 590 413 624 L428 624 Q432 590 431 548 Z" fill="#F1E2D2" />
        <path d="M433 548 Q434 590 438 624 L453 624 Q459 590 453 548 Z" fill="#F1E2D2" />
        <path d="M413 618 H428 V624 H413 Z M438 618 H453 V624 H438 Z" fill="#E2CDB8" />
        <path d="M410 636 Q407 631 412 627 L424 627 Q436 627 437 633 Q437 636 433 636 Z" fill="#8A3B3B" />
        <path d="M432 636 Q429 631 434 627 L446 627 Q458 627 459 633 Q459 636 455 636 Z" fill="#8A3B3B" />

        {/* orna ends hanging down her back */}
        <path d="M404 394 Q390 436 392 506 L405 508 Q402 446 412 398 Z" fill="#E3AE3A" />

        {/* far arm (behind the body): sleeve to the elbow, forearm out to the bundle */}
        <path d="M452 402 L460 440" fill="none" stroke="#C85A4D" strokeWidth="16" strokeLinecap="round" />
        <path d="M461 444 Q490 470 526 476" fill="none" stroke={skin1} strokeWidth="11" strokeLinecap="round" />

        {/* kameez: fitted bodice, A-line skirt, darker hem border, gold neckline embroidery */}
        <path d="M408 388 Q431 378 454 388 Q462 394 462 410 L466 476 L478 564 Q431 574 384 564 L396 476 L400 410 Q400 394 408 388 Z" fill="#D9685A" />
        <path d="M386 554 L476 554 L478 564 Q431 574 384 564 Z" fill="#B84E43" />
        <path d="M390 552 Q431 560 474 552" fill="none" stroke="#F2C14E" strokeWidth="2" strokeDasharray="2 4" />

        {/* neck and neckline */}
        <path d="M424 354 H438 V384 H424 Z" fill={skin1} />
        <path d="M418 384 Q431 400 444 384 Z" fill={skin1} />
        <path d="M416 384 Q431 404 446 384" fill="none" stroke="#F2C14E" strokeWidth="2.5" strokeDasharray="2.5 3" />

        {/* orna draped across both shoulders, falling in a U at the front */}
        <path d="M402 392 Q431 470 460 392 L467 403 Q431 488 395 403 Z" fill="#F2C14E" />
        <path d="M398 399 Q431 478 464 399" fill="none" stroke="#E0A52E" strokeWidth="2" />

        {/* near arm: sleeve to the elbow, forearm out, two gold bangles */}
        <path d="M410 400 L420 446" fill="none" stroke="#D9685A" strokeWidth="17" strokeLinecap="round" />
        <path d="M412 447 L429 443" stroke="#B84E43" strokeWidth="3" strokeLinecap="round" />
        <path d="M421 450 Q452 478 492 482" fill="none" stroke={skin1} strokeWidth="11.5" strokeLinecap="round" />
        <path d="M470 472 L467 484M476 474 L473 486" stroke="#E9B949" strokeWidth="3" strokeLinecap="round" />

        <g transform="translate(0 8)">
        {/* head: hair parted and pulled into a bun, nose, eye, brow, smile, earring */}
        <ellipse cx="432" cy="337" rx="24" ry="27" fill={skin1} />
        <path d="M454 334 Q462 341 455 347 Z" fill={skin1} />
        <path d="M409 344 Q403 306 433 304 Q459 304 458 330 Q452 318 438 316 Q436 322 430 318 Q418 322 416 336 Q414 346 418 360 Z" fill="#2B2522" />
        <circle cx="404" cy="328" r="13" fill="#2B2522" />
        <circle cx="447" cy="336" r="2.4" fill="#2B2522" />
        <path d="M441 327 Q447 324 453 327" fill="none" stroke="#2B2522" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M444 352 Q449 355 454 351" fill="none" stroke="#8A4F3A" strokeWidth="2" strokeLinecap="round" />
        <circle cx="419" cy="358" r="2.8" fill="#E9B949" />

        </g>
        {/* newspaper bundle, held from below in both hands */}
        <g transform="rotate(-6 520 466)">
          <rect x="488" y="446" width="66" height="36" rx="3" fill="#ECE7DA" stroke="#C9C1AE" strokeWidth="2" />
          <path d="M494 456H548M494 464H548M494 472H548" stroke="#C9C1AE" strokeWidth="2" />
          <path d="M520 446V482M488 464H554" stroke="#A6773F" strokeWidth="3" />
        </g>
        <ellipse cx="495" cy="482" rx="8" ry="7" fill={skin1} />
        <ellipse cx="529" cy="477" rx="8" ry="7" fill={skin1} />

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
      <g transform="translate(10 23)">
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

      {/* ── Collector (centre right), three-quarter view facing left: short-sleeved shirt with a V-collar
          and pocket, gamchha over the shoulder, checked lungi knotted at the waist, chappals. ── */}
      <g>
        {/* lungi */}
        <path d="M686 500 L756 500 L764 616 Q721 624 678 616 Z" fill="url(#dw-lungi)" />
        <path d="M686 500 L756 500 L757 514 Q721 518 685 514 Z" fill="#256B4C" />
        <path d="M714 512 L728 512 L721 540 Z" fill="#256B4C" />
        <path d="M700 530 L696 612 M744 530 L748 612" stroke="#246A4A" strokeWidth="2" opacity="0.6" />
        {/* ankles and chappals (toes pointing left) */}
        <rect x="694" y="612" width="12" height="17" rx="4" fill={skin2} />
        <rect x="736" y="612" width="12" height="17" rx="4" fill={skin2} />
        <path d="M683 633 Q684 626 698 626 L708 626 Q712 630 709 636 L687 636 Q683 636 683 633 Z" fill="#5A3B2C" />
        <path d="M725 633 Q726 626 740 626 L750 626 Q754 630 751 636 L729 636 Q725 636 725 633 Z" fill="#5A3B2C" />

        {/* shirt */}
        <path d="M692 386 Q720 374 750 386 Q760 390 761 404 L765 502 Q721 510 677 502 L681 404 Q682 390 692 386 Z" fill="#E6EEF4" />
        <path d="M720 398 V504" stroke="#C5D1DA" strokeWidth="2" />
        <g fill="#B7C5CF">
          <circle cx="723" cy="422" r="1.8" />
          <circle cx="723" cy="448" r="1.8" />
          <circle cx="723" cy="474" r="1.8" />
        </g>
        <rect x="692" y="414" width="18" height="16" rx="2" fill="none" stroke="#C5D1DA" strokeWidth="2" />

        {/* lowered arm from a short sleeve */}
        <path d="M762 430 Q769 458 765 482" fill="none" stroke={skin2} strokeWidth="12" strokeLinecap="round" />
        <ellipse cx="765" cy="488" rx="7" ry="8.5" fill={skin2} />
        <path d="M748 388 Q764 392 766 408 L769 433 Q760 438 751 433 Z" fill="#DCE6ED" />

        {/* gamchha hanging over the shoulder, with a fringe */}
        <path d="M734 384 Q752 379 760 392 L758 452 L744 454 L742 404 Q740 392 730 388 Z" fill="url(#dw-gamchha)" />
        <path d="M745 454V461M749 454V462M753 453V461M757 452V460" stroke="#C8463D" strokeWidth="1.6" />

        {/* neck, collar, head */}
        <path d="M713 354 H727 V382 Q720 387 713 382 Z" fill={skin2} />
        <path d="M704 380 L720 400 L736 380 L728 377 L720 388 L712 377 Z" fill="#F7FAFC" stroke="#C5D1DA" strokeWidth="1.5" strokeLinejoin="round" />
        {/* head, three-quarter view facing left: hair with a side hairline, ear, a proper nose,
            eye and brow set well below the hair, one full trimmed beard with a closed mouth */}
        <g transform="translate(0 5)">
          <ellipse cx="719" cy="336" rx="24" ry="27" fill={skin2} />
          <path d="M696 330 Q694 304 721 303 Q747 304 745 332 L744 344 Q741 346 739 341 Q738 326 728 321 Q716 322 708 317 Q701 322 698 331 Z" fill="#1F1A17" />
          <path d="M744 338 Q746 362 725 370 Q707 375 699 364 Q695 357 698 352 Q703 350 708 352 Q715 349 721 352 Q732 352 738 338 Z" fill="#1F1A17" />
          <path d="M699 332 Q685 348 695 354 Q700 356 704 351 Z" fill={skin2} />
          <path d="M695 354 Q700 356 704 351" fill="none" stroke="#7E4A30" strokeWidth="1.6" strokeLinecap="round" />
          <ellipse cx="740" cy="343" rx="5.5" ry="8.5" fill={skin2} />
          <path d="M741 339 Q743 343 740 347" fill="none" stroke="#7E4A30" strokeWidth="1.5" strokeLinecap="round" />
          <ellipse cx="707.5" cy="358" rx="4.5" ry="2" fill="#7E3F2B" />
          <circle cx="707" cy="337" r="2.5" fill="#1F1A17" />
          <path d="M701 330 Q707 327 713 329" fill="none" stroke="#1F1A17" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* raised arm: sleeve, upper arm out to a bent elbow, forearm up, fist around the scale's ring */}
        <path d="M686 400 L664 354 L636 306" fill="none" stroke={skin2} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M680 412 L669 391 Q677 380 690 381 L701 402 Z" fill="#E6EEF4" />
        <path d="M669 391 Q677 380 690 381" fill="none" stroke="#C5D1DA" strokeWidth="2" />
        <ellipse cx="634" cy="300" rx="8" ry="9.5" fill={skin2} transform="rotate(-30 634 300)" />
      </g>

      {/* ── Cycle van (the Bangladeshi "van gari"): a bicycle front end pulling a flat wooden deck that
          rides on two rear wheels, chain-driven from the pedals. Loaded with cardboard and a sack. ── */}
      <g>
        {/* far-side rear wheel, just peeking out, so it reads as two wheels under the deck */}
        <circle cx="915" cy="600" r="34" fill="none" stroke="#7E8B86" strokeWidth="6" opacity="0.55" />

        {/* chain from the pedal crank to the rear axle */}
        <path d="M1046 582 L905 593 M1046 602 L905 611" stroke="#5B6770" strokeWidth="2" strokeDasharray="4 3" />

        {/* deck supports */}
        <g stroke="#3A4A44" strokeWidth="5" strokeLinecap="round">
          <path d="M905 602 V556" />
          <path d="M905 602 L968 556" />
          <path d="M905 602 L850 556" />
        </g>

        {/* cargo */}
        <rect x="832" y="486" width="76" height="52" rx="2" fill="#C99A64" />
        <path d="M832 500H908" stroke="#B0834F" strokeWidth="2" />
        <path d="M870 486V538" stroke="#A6773F" strokeWidth="3" />
        <rect x="842" y="452" width="58" height="34" rx="2" fill="#D7AC77" />
        <path d="M871 452V486" stroke="#B0834F" strokeWidth="2" />
        <path d="M916 538 L922 480 Q952 460 982 480 L992 538 Z" fill="#EFE8D8" stroke="#CFC4AC" strokeWidth="2" />
        <path d="M930 484 Q952 492 976 484" fill="none" stroke="#CFC4AC" strokeWidth="2" />

        {/* wooden deck */}
        <rect x="820" y="538" width="192" height="16" rx="3" fill="#B9834F" />
        <rect x="824" y="553" width="184" height="5" rx="2" fill="#8E6034" />
        <path d="M858 538V554M896 538V554M934 538V554M972 538V554" stroke="#9C6B3D" strokeWidth="2" />

        {/* bicycle front end */}
        <g stroke="#147D64" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M1006 552 L1046 592" />
          <path d="M1046 592 L1036 512" />
          <path d="M1039 534 L1100 520" />
          <path d="M1046 592 L1103 542" />
          <path d="M1100 516 L1104 546" strokeWidth="9" />
          <path d="M1104 546 L1118 602" strokeWidth="6" />
        </g>
        <path d="M1080 592 A40 40 0 0 1 1156 592" fill="none" stroke="#147D64" strokeWidth="4" strokeLinecap="round" />
        <path d="M1100 516 L1096 490" stroke="#3A4A44" strokeWidth="5" strokeLinecap="round" />
        <path d="M1096 490 Q1084 482 1070 487" fill="none" stroke="#3A4A44" strokeWidth="6" strokeLinecap="round" />
        <path d="M1022 506 Q1036 498 1054 504 Q1046 512 1026 512 Z" fill={ink} />

        {/* wheels */}
        {[
          { cx: 905, cy: 602, r: 34 },
          { cx: 1118, cy: 602, r: 34 },
        ].map(({ cx, cy, r }) => (
          <g key={cx}>
            <g stroke="#9AA6AD" strokeWidth="1.5">
              {[0, 30, 60, 90, 120, 150].map((a) => {
                const rad = (a * Math.PI) / 180;
                const dx = Math.round(Math.cos(rad) * (r - 4) * 10) / 10;
                const dy = Math.round(Math.sin(rad) * (r - 4) * 10) / 10;
                return <path key={a} d={`M${cx - dx} ${cy - dy} L${cx + dx} ${cy + dy}`} />;
              })}
            </g>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={ink} strokeWidth="7" />
            <circle cx={cx} cy={cy} r="5" fill={ink} />
          </g>
        ))}

        {/* pedal crank */}
        <circle cx="1046" cy="592" r="10" fill="#fff" stroke={ink} strokeWidth="4" />
        <path d="M1046 592 L1058 610" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        <rect x="1051" y="609" width="16" height="5" rx="2" fill={ink} />
      </g>
    </svg>
  );
}
