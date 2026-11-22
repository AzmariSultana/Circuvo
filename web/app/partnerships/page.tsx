import { BarChart3, FileText, Landmark, ShieldCheck } from "lucide-react";
import { AudiencePage } from "@/components/public/AudiencePage";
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
    <AudiencePage
      bangla={L("bn", "en") === "bn"}
      eyebrow={L("সরকারি অংশীদারিত্ব", "Government partnerships")}
      title={L("শহরের পুনর্ব্যবহার, তথ্যসহ", "City recycling, measured")}
      intro={L(
        "সিটি কর্পোরেশন, পৌরসভা ও পরিবেশ অধিদপ্তরের অনুমোদিত কার্যক্রমে সার্কুভো কীভাবে সহায়তা করতে পারে।",
        "How Circuvo can support authorised programmes of city corporations, municipalities and the Department of Environment.",
      )}
      secondary={{ href: "#contact-form", label: L("অংশীদারিত্বের অনুরোধ", "Request a partnership") }}
      featuresTitle={L("যা দেওয়া যায়", "What we can provide")}
      features={[
        { icon: BarChart3, title: L("এলাকাভিত্তিক হিসাব", "Area-level figures"), body: L("কোন ওয়ার্ডে কত কেজি, কোন মাল, সমষ্টিগতভাবে।", "How many kg, which materials and which wards, in aggregate.") },
        { icon: Landmark, title: L("সংগ্রহ কার্যক্রম", "Collection programmes"), body: L("কার্যক্রম পরিচালনা ও অগ্রগতি দেখা।", "Run collection programmes and track their progress.") },
        { icon: ShieldCheck, title: L("যাচাইকৃত হস্তান্তর", "Verified handovers"), body: L("অনুমোদিত কেন্দ্রে হস্তান্তর, ওজন যাচাই ও নথিসহ।", "Handovers to authorised points, with weights checked and documented.") },
        { icon: FileText, title: L("রিপোর্ট", "Reports"), body: L("CSV ও PDF রিপোর্ট; প্রতিটি রপ্তানি অডিট লগে।", "CSV and PDF reports; every export is audit-logged.") },
      ]}
      stepsTitle={L("কীভাবে কাজ করে", "How it works")}
      steps={[
        { title: L("অনুরোধ পাঠান", "Send a request"), body: L("নিচের ফর্মে আপনার দপ্তর ও প্রয়োজন জানান।", "Tell us about your office and needs using the form below.") },
        { title: L("লিখিত চুক্তি", "Written agreement"), body: L("কার্যক্রম ও তথ্য শেয়ারের শর্ত লিখিতভাবে ঠিক করা হয়।", "The programme and data-sharing terms are agreed in writing.") },
        { title: L("অফিস অ্যাকাউন্ট", "Office accounts"), body: L("সার্কুভো আপনার অফিসের জন্য নিরাপদ অ্যাকাউন্ট তৈরি করে দেয়।", "Circuvo creates secure accounts for your office.") },
      ]}
      note={{
        title: L("গোপনীয়তা ও স্বচ্ছতা", "Privacy and transparency"),
        body: L(
          "সরকারি ব্যবহারকারীরা শুধু নিজের এলাকার সমষ্টিগত তথ্য দেখেন; পরিবারের নাম, ঠিকানা বা টাকার তথ্য দেখানো হয় না। কোনো সরকারি সংস্থা এখনো সার্কুভোকে অনুমোদন বা সমর্থন দেয়নি।",
          "Government users see only aggregate data for their own area; household names, addresses and payments are never shown. No government body currently endorses Circuvo.",
        ),
      }}
      formTitle={L("অংশীদারিত্বের অনুরোধ", "Request a partnership")}
      formIntro={L("আপনার দপ্তর ও প্রয়োজন জানান। আমাদের টিম এক কর্মদিবসের মধ্যে যোগাযোগ করবে।", "Tell us about your office and what you need. Our team replies within one working day.")}
      form={<InboundForm kind="GOVERNMENT" />}
    />
  );
}
