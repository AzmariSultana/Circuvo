import type { Metadata } from "next";
import { InfoPage } from "@/components/public/InfoPage";
import { InboundForm } from "@/components/public/InboundForm";
import { getServerL } from "@/lib/serverL";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";

export const metadata: Metadata = { title: "Contact", description: "Get in touch with Circuvo." };

export default async function ContactPage() {
  const L = await getServerL();
  const hotline = getSupportHotline();
  return (
    <InfoPage
      title={L("যোগাযোগ", "Contact us")}
      intro={L("প্রশ্ন, পরামর্শ বা সমস্যা — লিখে পাঠান। অ্যাকাউন্ট থাকলে অ্যাপের ‘সাহায্য’ থেকেও লিখতে পারেন।", "Questions, ideas or a problem — send us a message. If you have an account you can also use ‘Help’ in the app.")}
    >
      <p className="text-[16px] text-neutral-700">
        {L("সাহায্য লাইন", "Helpline")}:{" "}
        <a className="font-semibold text-primary-800 underline" href={getSupportHotlineHref(hotline)}>
          {hotline}
        </a>
      </p>
      <InboundForm kind="CONTACT" />
    </InfoPage>
  );
}
