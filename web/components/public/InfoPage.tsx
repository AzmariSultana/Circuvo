import * as React from "react";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";

export interface InfoSection {
  heading: string;
  body: React.ReactNode;
}

/** Plain, readable layout for public information and policy pages. */
export function InfoPage({ title, intro, updated, sections, children }: { title: string; intro?: string; updated?: string; sections?: InfoSection[]; children?: React.ReactNode }) {
  return (
    <>
      <SiteNavBar />
      <main className="bg-[#F8FAF9]">
        <article className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6 md:py-14">
          <header className="flex flex-col gap-2">
            <h1 className="font-heading text-[28px] font-extrabold leading-tight text-neutral-900 sm:text-[34px]">{title}</h1>
            {intro && <p className="text-[17px] leading-relaxed text-neutral-700">{intro}</p>}
            {updated && <p className="text-[14px] text-neutral-500">{updated}</p>}
          </header>
          {sections?.map((s) => (
            <section key={s.heading} className="flex flex-col gap-2">
              <h2 className="font-heading text-[20px] font-bold text-neutral-900">{s.heading}</h2>
              <div className="flex flex-col gap-2 text-[16px] leading-relaxed text-neutral-700">{s.body}</div>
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
