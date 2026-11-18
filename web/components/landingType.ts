/**
 * One type scale for every landing-page section, so titles, subtitles and item text
 * are the same size everywhere. (Lives in components/ so Tailwind scans these classes.)
 * The hero headline is intentionally larger: it's the page title.
 *
 *                 phone   tablet  desktop
 * pageTitle       28px    36px    48px  (page h1, identical to the homepage hero; 36px on 1024-1279px)
 * pageIntro       15px    18px    18px  (medium weight, same as the homepage hero line)
 * sectionTitle    24px    30px    30px  (the prices title's size)
 * sectionSubtitle 15px    16px    16px
 * itemTitle       16px    17px    18px
 * itemBody        14px    14px    14px
 */
export const landingType = {
  pageTitle: "font-heading text-[28px] md:text-4xl lg:text-5xl lg:max-xl:text-4xl font-extrabold leading-[1.1] tracking-tight text-neutral-900",
  pageIntro: "text-[15px] md:text-lg font-medium leading-relaxed text-neutral-600",
  sectionTitle: "font-heading text-2xl md:text-3xl font-bold leading-tight tracking-tight text-neutral-900",
  sectionSubtitle: "text-[15px] md:text-base leading-relaxed text-neutral-600",
  itemTitle: "font-heading text-[16px] md:text-[17px] lg:text-[18px] font-bold leading-snug tracking-tight text-neutral-900",
  itemBody: "text-[14px] leading-relaxed text-neutral-600",
} as const;
