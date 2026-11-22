/**
 * One type scale for the signed-in portal pages, so every page title, intro, section heading and
 * headline number has the same font, size and weight. (Lives in components/ so Tailwind scans it.)
 * The public site has its own, larger scale in landingType.ts.
 *
 * headerCard    soft green card at the top of each page, holding the title (and an action or picture)
 * pageTitle     32px heading font, extra bold   (each page's h1, in its header card)
 * pageIntro     14px body, muted                (the line under the h1)
 * sectionTitle  18px heading font, bold         (each section's h2)
 * sectionIntro  12px, muted                     (the line under a section title)
 * statLabel     12px, muted                     (label above a headline number)
 * statValue     24px heading font, bold, even digits (headline numbers in the summary strips)
 */
export const portalType = {
  headerCard:
    "relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-7 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)]",
  pageTitle: "font-heading text-h1 font-extrabold leading-tight tracking-tight text-neutral-900",
  pageIntro: "mt-1 max-w-2xl text-body-sm text-neutral-600",
  sectionTitle: "font-heading text-h4 font-bold text-neutral-900",
  sectionIntro: "mt-0.5 text-caption text-neutral-500",
  statLabel: "text-caption font-medium text-neutral-500",
  statValue: "mt-1 font-heading text-[24px] font-bold leading-tight tabular-nums",
} as const;
