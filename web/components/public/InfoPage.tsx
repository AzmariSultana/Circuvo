import * as React from "react";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { landingType } from "@/components/landingType";

export interface InfoSection {
  heading: string;
  body: React.ReactNode;
}

/**
 * Plain, readable layout for public information and policy pages. `numbered` turns it into a
 * formal document: numbered sections and a contents list that links to each one.
 */
export function InfoPage({
  title,
  intro,
  updated,
  sections,
  children,
  numbered = false,
  contentsLabel,
  bangla = false,
}: {
  title: string;
  intro?: React.ReactNode;
  updated?: string;
  sections?: InfoSection[];
  children?: React.ReactNode;
  numbered?: boolean;
  contentsLabel?: string;
  /** Number sections with Bangla digits. */
  bangla?: boolean;
}) {
  const nf = new Intl.NumberFormat(bangla ? "bn-BD" : "en");
  const heading = (s: InfoSection, i: number) => (numbered ? `${nf.format(i + 1)}. ${s.heading}` : s.heading);

  if (numbered) {
    const contents = (
      <ol className="flex flex-col gap-1.5 text-[14px] leading-snug">
        {sections?.map((s, i) => (
          <li key={s.heading}>
            <a href={`#section-${i + 1}`} className="text-neutral-600 transition-colors hover:text-[#147D64]">
              {heading(s, i)}
            </a>
          </li>
        ))}
      </ol>
    );
    return (
      <>
        <SiteNavBar />
        <main className="bg-[#F8FAF9]">
          <header className="border-b border-[#DFECE5] bg-white">
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-12 lg:px-8">
              <h1 className="font-heading text-[30px] font-bold leading-tight tracking-tight text-neutral-900 md:text-[38px]">{title}</h1>
              {updated && <p className="mt-2 text-[14px] font-medium text-neutral-500">{updated}</p>}
              {intro && <div className="mt-5 flex max-w-3xl flex-col gap-3 text-[16px] leading-7 text-neutral-700">{intro}</div>}
            </div>
          </header>
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 md:py-12 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-12 lg:px-8">
            <aside className="hidden lg:block">
              <nav aria-label={contentsLabel} className="sticky top-24">
                {contentsLabel && <p className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-neutral-500">{contentsLabel}</p>}
                {contents}
              </nav>
            </aside>
            <div className="min-w-0">
              <details className="mb-6 rounded-xl border border-[#DFECE5] bg-white px-4 py-3 lg:hidden">
                <summary className="cursor-pointer text-[14px] font-semibold text-neutral-800">{contentsLabel}</summary>
                <nav aria-label={contentsLabel} className="mt-3">
                  {contents}
                </nav>
              </details>
              <article
                className="legal-doc rounded-2xl border border-[#DFECE5] bg-white px-5 py-2 shadow-sm sm:px-10"
                data-bn={bangla ? "true" : "false"}
              >
                {sections?.map((s, i) => (
                  <section
                    key={s.heading}
                    id={`section-${i + 1}`}
                    style={{ counterSet: `sec ${i + 1}` }}
                    className="scroll-mt-24 border-t border-neutral-100 py-7 first:border-t-0"
                  >
                    <h2 className="font-heading text-[19px] font-semibold leading-snug text-neutral-900 md:text-[20px]">{heading(s, i)}</h2>
                    <div className="mt-3 flex flex-col gap-3 text-[15px] leading-7 text-neutral-700">{s.body}</div>
                  </section>
                ))}
              </article>
              {children}
            </div>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }
  return (
    <>
      <SiteNavBar />
      <main className="bg-[#F8FAF9]">
        <article className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6 md:py-14">
          <header className="flex flex-col gap-2">
            <h1 className={landingType.pageTitle}>{title}</h1>
            {updated && <p className="text-[14px] font-medium text-neutral-500">{updated}</p>}
            {intro && <div className={`flex flex-col gap-2 ${landingType.pageIntro}`}>{intro}</div>}
          </header>
          {sections?.map((s, i) => (
            <section key={s.heading} className="flex flex-col gap-2">
              <h2 className={landingType.sectionTitle}>{heading(s, i)}</h2>
              <div className={`flex flex-col gap-2 ${landingType.sectionSubtitle}`}>{s.body}</div>
            </section>
          ))}
          {children}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-6">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}
