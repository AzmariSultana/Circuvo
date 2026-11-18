/**
 * One type scale for every landing-page section, so titles, subtitles and item text
 * are the same size everywhere. (Lives in components/ so Tailwind scans these classes.)
 * The hero headline is intentionally larger: it's the page title.
 *
 *                 phone   tablet  desktop
 * pageTitle       30px    36px    48px  (page h1, same as the homepage hero)
 * pageIntro       15px    18px    18px
 * sectionTitle    24px    30px    30px  (the prices title's size)
 * sectionSubtitle 15px    16px    16px
 * itemTitle       16px    17px    18px
 * itemBody        14px    14px    14px
 */
export const landingType = {
  pageTitle: "font-heading text-3xl md:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight text-neutral-900",
  pageIntro: "text-[15px] md:text-lg leading-relaxed text-neutral-600",
  sectionTitle: "font-heading text-2xl md:text-3xl font-bold leading-tight tracking-tight text-neutral-900",
  sectionSubtitle: "text-[15px] md:text-base leading-relaxed text-neutral-600",
  itemTitle: "font-heading text-[16px] md:text-[17px] lg:text-[18px] font-bold leading-snug tracking-tight text-neutral-900",
  itemBody: "text-[14px] leading-relaxed text-neutral-600",
} as const;
