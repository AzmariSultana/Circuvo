import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { InboundForm } from "@/components/public/InboundForm";
import { landingType } from "@/components/landingType";
import { getServerL } from "@/lib/serverL";
import { BottleCaller } from "@/components/illustrations/ScrapCharacters";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Contact", description: "Get in touch with Circuvo." },
    bn: { title: "যোগাযোগ", description: "সার্কুভোর সাথে যোগাযোগ করুন।" },
  },
);

/**
 * Contact: the same single column as before (title, intro, form), on a soft branded background, with the
 * bottle character on the phone beside the title. The content fills one screen below the sticky nav (the
 * footer follows after a scroll); the compact form puts name, mobile and email on one row on laptops.
 */
export default async function ContactPage() {
  const L = await getServerL();
  return (
    <>
      <SiteNavBar />
      {/* the content fills exactly one screen below the 73px nav; the footer comes after a scroll */}
      <main className="relative flex min-h-[calc(100svh-73px)] flex-col justify-center overflow-hidden bg-gradient-to-b from-primary-50/70 via-[#F8FAF9] to-white">
        {/* soft dotted grid and green glows, like the homepage sections */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(20,125,100,0.2)_1.2px,transparent_1.7px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black_20%,transparent)]" />
        <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-primary-200/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 h-[460px] w-[460px] rounded-full bg-primary-200/30 blur-3xl" />

        <article className="relative mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:px-6 [@media(max-height:660px)]:gap-4 [@media(max-height:660px)]:py-3">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
            <div>
              <h1 className={landingType.pageTitle}>{L("যোগাযোগ", "Contact us")}</h1>
              <p className={`mt-2 max-w-xl text-pretty max-sm:hidden ${landingType.pageIntro}`}>
                {L(
                  "প্রশ্ন, পরামর্শ বা সমস্যা, লিখে পাঠান। অ্যাকাউন্ট থাকলে অ্যাপের ‘সাহায্য’ থেকেও লিখতে পারেন।",
                  "Questions, ideas or a problem, send us a message. If you have an account you can also use ‘Help’ in the app.",
                )}
              </p>
            </div>
            {/* the bottle character on the phone, waving: "call us" */}
            <BottleCaller className="h-[150px] w-auto shrink-0 max-sm:hidden [@media(max-height:720px)]:h-[128px] [@media(max-height:660px)]:!h-[100px]" />
          </header>
          <InboundForm kind="CONTACT" compact />
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
