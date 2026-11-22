import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { landingType } from "@/components/landingType";

export interface AudienceFeature {
  icon: LucideIcon;
  title: string;
  body: string;
}

/**
 * Landing-style page for one audience (collectors, businesses, government): a hero with the main
 * action, what they get as icon cards, numbered steps to start, an optional note, and a form.
 * Same backgrounds, type scale and green as the homepage and the Contact page.
 */
export function AudiencePage({
  eyebrow,
  title,
  intro,
  primary,
  secondary,
  featuresTitle,
  features,
  stepsTitle,
  steps,
  note,
  formTitle,
  formIntro,
  form,
  contactLabel,
  bangla = false,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  primary?: { href: string; label: string };
  secondary?: { href: string; label: string };
  featuresTitle: string;
  features: AudienceFeature[];
  stepsTitle: string;
  steps: { title: string; body: string }[];
  note?: { title: string; body: string };
  formTitle: string;
  formIntro?: string;
  /** Without a form, the page ends with a link to the Contact page instead. */
  form?: React.ReactNode;
  contactLabel?: string;
  bangla?: boolean;
}) {
  const nf = new Intl.NumberFormat(bangla ? "bn-BD" : "en");
  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col">
        {/* Hero: soft dotted grid and green glows, like the homepage */}
        <section className="relative overflow-hidden border-b border-[#DFECE5] bg-gradient-to-b from-primary-50/70 via-[#F8FAF9] to-white">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(20,125,100,0.2)_1.2px,transparent_1.7px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black_20%,transparent)]" />
          <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-primary-200/40 blur-3xl" />
          <div className="relative mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-12 sm:px-6 md:py-16 lg:px-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white px-3 py-1 text-[12.5px] font-semibold text-primary-800">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-500" />
              {eyebrow}
            </span>
            <h1 className={`max-w-3xl text-balance ${landingType.pageTitle}`}>{title}</h1>
            <p className={`max-w-2xl text-pretty ${landingType.pageIntro}`}>{intro}</p>
            {(primary || secondary) && (
              <div className="flex flex-wrap gap-3 pt-1">
                {primary && (
                  <Link
                    href={primary.href}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#147D64] px-6 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0F6550]"
                  >
                    {primary.label}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
                {secondary && (
                  <a
                    href={secondary.href}
                    className="inline-flex min-h-[48px] items-center rounded-xl border border-primary-600/30 bg-white px-6 text-[15px] font-semibold text-primary-700 transition-colors hover:bg-primary-50"
                  >
                    {secondary.label}
                  </a>
                )}
              </div>
            )}
          </div>
        </section>

        {/* What they get */}
        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
            <h2 className={landingType.sectionTitle}>{featuresTitle}</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title: t, body }) => (
                <li key={t} className="flex flex-col gap-3 rounded-2xl border border-[#DFECE5] bg-[#FBFDFC] p-5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-primary-700 shadow-[0_6px_20px_-10px_rgba(13,87,71,0.35)] ring-1 ring-primary-100">
                    <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <h3 className={landingType.itemTitle}>{t}</h3>
                  <p className={landingType.itemBody}>{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How to start */}
        <section className="border-y border-[#DFECE5] bg-[#F8FAF9]">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
            <h2 className={landingType.sectionTitle}>{stepsTitle}</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-4 rounded-2xl border border-[#DFECE5] bg-white p-5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-700 text-[14px] font-bold text-white">
                    {nf.format(i + 1)}
                  </span>
                  <div className="min-w-0">
                    <h3 className={landingType.itemTitle}>{s.title}</h3>
                    <p className={`mt-1 ${landingType.itemBody}`}>{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            {note && (
              <div className="mt-6 rounded-2xl border border-primary-200 bg-primary-50/60 px-5 py-4">
                <p className="text-[15px] font-semibold text-neutral-900">{note.title}</p>
                <p className="mt-1 text-[14.5px] leading-relaxed text-neutral-700">{note.body}</p>
              </div>
            )}
          </div>
        </section>

        {/* Form, or a way to ask questions */}
        <section id="contact-form" className="scroll-mt-24 bg-white">
          {form ? (
            <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:px-8">
              <div>
                <h2 className={landingType.sectionTitle}>{formTitle}</h2>
                {formIntro && <p className={`mt-3 max-w-md ${landingType.sectionSubtitle}`}>{formIntro}</p>}
              </div>
              {form}
            </div>
          ) : (
            <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
              <div className="flex flex-col items-start gap-4 rounded-3xl bg-gradient-to-br from-[#0B3D31] to-primary-800 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-10">
                <div>
                  <h2 className="font-heading text-2xl font-bold text-white md:text-[28px]">{formTitle}</h2>
                  {formIntro && <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-primary-100/90">{formIntro}</p>}
                </div>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl bg-white px-6 text-[15px] font-semibold text-primary-800 transition-colors hover:bg-primary-50"
                >
                  {contactLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
