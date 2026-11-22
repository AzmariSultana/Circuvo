import Link from "next/link";
import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "For collectors", description: "Find nearby pickups, plan your route and sell to verified buyers." },
    bn: { title: "কালেক্টরদের জন্য", description: "কাছের পিকআপ খুঁজুন, রুট সাজান এবং যাচাইকৃত ক্রেতার কাছে বিক্রি করুন।" },
  },
);

export default async function ForCollectorsPage() {
  const L = await getServerL();
  return (
    <InfoPage
      title={L("ভাঙারি কালেক্টরদের জন্য", "For scrap collectors")}
      intro={L("রাস্তায় ডেকে ডেকে খোঁজার বদলে কাছের বাসা থেকে নিশ্চিত কাজ পান।", "Get confirmed jobs from nearby homes instead of calling out on the street.")}
      sections={[
        {
          heading: L("আপনি যা পাবেন", "What you get"),
          body: (
            <Bullets
              items={[
                L("আপনার এলাকার পিকআপের অনুরোধ, কোন জিনিস, আনুমানিক কত, কখন।", "Pickup requests in your area, what, roughly how much, and when."),
                L("নিজের দর দিয়ে প্রস্তাব; পরিবার রাজি হলে কাজ আপনার।", "Offer your own rate; the job is yours when the household accepts."),
                L("একসাথে কয়েকটি পিকআপের পথ সাজানো।", "Plan a route for several pickups together."),
                L("মালের হিসাব এবং যাচাইকৃত ডিলারের কাছে বিক্রি।", "Track your stock and sell to verified dealers."),
                L("আয় ও রেটিংয়ের পরিষ্কার হিসাব।", "A clear record of your earnings and ratings."),
              ]}
            />
          ),
        },
        {
          heading: L("কীভাবে শুরু করবেন", "How to start"),
          body: (
            <Bullets
              items={[
                L("মোবাইল নম্বর দিয়ে কালেক্টর অ্যাকাউন্ট খুলুন।", "Sign up as a collector with your mobile number."),
                L("জাতীয় পরিচয়পত্র ও গাড়ির তথ্য দিন, সার্কুভো যাচাই করবে।", "Add your national ID and vehicle details, Circuvo verifies them."),
                L("যাচাইয়ের পর কাজ নেওয়া শুরু করুন। রিকশা-ভ্যান, সাইকেল বা পায়ে হেঁটেও চলবে।", "Start taking jobs once verified. Rickshaw-van, bicycle or on foot all work."),
              ]}
            />
          ),
        },
      ]}
    >
      <Link href="/signup?role=COLLECTOR" className="inline-flex min-h-[52px] w-fit items-center rounded-xl bg-primary-700 px-6 text-[17px] font-semibold text-white">
        {L("কালেক্টর হিসেবে যোগ দিন", "Join as a collector")}
      </Link>
    </InfoPage>
  );
}
