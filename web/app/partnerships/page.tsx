import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { InboundForm } from "@/components/public/InboundForm";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Government partnerships", description: "How Circuvo can support authorised municipal recycling programmes." },
    bn: { title: "সরকারি অংশীদারত্ব", description: "সার্কুভো কীভাবে অনুমোদিত পৌর রিসাইক্লিং কার্যক্রমে সহায়তা করতে পারে।" },
  },
);

export default async function PartnershipsPage() {
  const L = await getServerL();
  return (
    <InfoPage
      title={L("সরকারি অংশীদারিত্ব", "Government partnerships")}
      intro={L(
        "সিটি কর্পোরেশন, পৌরসভা ও পরিবেশ অধিদপ্তরের অনুমোদিত কার্যক্রমে সার্কুভো কীভাবে সহায়তা করতে পারে। কোনো সরকারি সংস্থা এখনো সার্কুভো-কে অনুমোদন বা সমর্থন দেয়নি।",
        "How Circuvo can support authorised programmes of city corporations, municipalities and the Department of Environment. No government body currently endorses Circuvo.",
      )}
      sections={[
        {
          heading: L("যা দেওয়া যায়", "What we can provide"),
          body: (
            <Bullets
              items={[
                L("এলাকাভিত্তিক সমষ্টিগত হিসাব, কোন ওয়ার্ডে কত কেজি, কোন জিনিস।", "Aggregate, area-level figures, how many kg, which materials, which wards."),
                L("সংগ্রহ কার্যক্রম পরিচালনা ও অগ্রগতি দেখা।", "Running collection programmes and tracking their progress."),
                L("অনুমোদিত সংগ্রহকেন্দ্রে মাল হস্তান্তর, ওজন যাচাই ও নথিসহ।", "Handovers to authorised collection points, with weight verification and documents."),
                L("CSV ও PDF রিপোর্ট, প্রতিটি রপ্তানি অডিট লগে।", "CSV and PDF reports, every export audit-logged."),
              ]}
            />
          ),
        },
        {
          heading: L("গোপনীয়তা", "Privacy"),
          body: <p>{L("সরকারি ব্যবহারকারীরা শুধু নিজের এলাকার সমষ্টিগত তথ্য দেখেন; পরিবারের নাম, ঠিকানা বা টাকার তথ্য দেখানো হয় না। হস্তান্তর শুধু লিখিত চুক্তি থাকলে চালু হয়।", "Government users see only aggregate data for their own area; household names, addresses and payments are never shown. Handovers only run where a written agreement exists.")}</p>,
        },
      ]}
    >
      <h2 className="font-heading text-[20px] font-bold text-neutral-900">{L("অংশীদারিত্বের অনুরোধ", "Request a partnership")}</h2>
      <InboundForm kind="GOVERNMENT" />
    </InfoPage>
  );
}
