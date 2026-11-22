import { BadgeCheck, HandCoins, MapPin, Route } from "lucide-react";
import { AudiencePage } from "@/components/public/AudiencePage";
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
    <AudiencePage
      bangla={L("bn", "en") === "bn"}
      eyebrow={L("কালেক্টরদের জন্য", "For collectors")}
      title={L("কাছের বাসা থেকে নিশ্চিত কাজ পান", "Get confirmed jobs from homes near you")}
      intro={L(
        "রাস্তায় ডেকে ডেকে খোঁজার বদলে আপনার এলাকার পিকআপের অনুরোধ দেখুন, নিজের দর দিন এবং পরিষ্কার হিসাবে আয় করুন।",
        "Stop calling out on the street. See pickup requests in your area, offer your own price, and earn with a clear record of every sale.",
      )}
      primary={{ href: "/signup?role=COLLECTOR", label: L("কালেক্টর হিসেবে যোগ দিন", "Join as a collector") }}
      featuresTitle={L("আপনি যা পাবেন", "What you get")}
      features={[
        { icon: MapPin, title: L("কাছের কাজ", "Jobs nearby"), body: L("আপনার এলাকার পিকআপ: কী মাল, আনুমানিক কত, কখন।", "Pickups in your area: what, roughly how much, and when.") },
        { icon: HandCoins, title: L("নিজের দর", "Your own price"), body: L("কেজিপ্রতি নিজের দর দিন; পরিবার রাজি হলে কাজ আপনার।", "Offer your per-kg price; the job is yours when the household accepts.") },
        { icon: Route, title: L("সাজানো রুট", "Planned routes"), body: L("একসাথে কয়েকটি পিকআপের সবচেয়ে ভালো পথ।", "The best route for several pickups in one trip.") },
        { icon: BadgeCheck, title: L("নিশ্চিত বিক্রি", "Sell with confidence"), body: L("জমানো মাল যাচাইকৃত ডিলারের কাছে বিক্রি করুন।", "Sell the stock you collect to verified dealers.") },
      ]}
      stepsTitle={L("কীভাবে শুরু করবেন", "How to start")}
      steps={[
        { title: L("অ্যাকাউন্ট খুলুন", "Sign up"), body: L("মোবাইল নম্বর দিয়ে কালেক্টর অ্যাকাউন্ট খুলুন।", "Create a collector account with your mobile number.") },
        { title: L("প্রোফাইল সম্পূর্ণ করুন", "Complete your profile"), body: L("ছবি, গাড়ি, ড্রাইভিং লাইসেন্স, এনআইডি ও কাজের এলাকা দিন।", "Add your photo, vehicle, driving licence, NID and work area.") },
        { title: L("অনুমোদনের পর শুরু", "Start once approved"), body: L("সার্কুভো যাচাই করলে ইমেইলে জানাব, তারপর কাজ নিতে পারবেন।", "We email you once Circuvo has verified you, then you can take jobs.") },
      ]}
      note={{
        title: L("যেকোনো বাহনে চলবে", "Any way of getting around works"),
        body: L("রিকশা-ভ্যান, সাইকেল, মোটরসাইকেল বা পায়ে হেঁটে, যেভাবে কাজ করেন সেভাবেই।", "Rickshaw-van, bicycle, motorcycle or on foot, however you work today."),
      }}
      formTitle={L("প্রশ্ন আছে?", "Have a question?")}
      formIntro={L("যোগ দেওয়ার আগে কিছু জানতে চাইলে আমাদের লিখুন।", "Write to us if you want to know anything before joining.")}
      contactLabel={L("যোগাযোগ করুন", "Contact us")}
    />
  );
}
