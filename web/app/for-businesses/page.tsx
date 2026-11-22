import { ClipboardCheck, PackageSearch, Store, Warehouse } from "lucide-react";
import { AudiencePage } from "@/components/public/AudiencePage";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "For recycling businesses", description: "Buy sorted scrap from verified collectors with weighed, documented transactions." },
    bn: { title: "রিসাইক্লিং ব্যবসার জন্য", description: "যাচাইকৃত কালেক্টরদের কাছ থেকে ওজন করা, নথিভুক্ত লেনদেনে বাছাই করা ভাঙারি কিনুন।" },
  },
);

export default async function ForBusinessesPage() {
  const L = await getServerL();
  return (
    <AudiencePage
      bangla={L("bn", "en") === "bn"}
      eyebrow={L("ডিলার ও রিসাইক্লারদের জন্য", "For dealers and recyclers")}
      title={L("যাচাইকৃত কালেক্টরদের কাছ থেকে বাছাই করা মাল কিনুন", "Buy sorted scrap from verified collectors")}
      intro={L(
        "কেনার দর প্রকাশ করুন, কালেক্টরদের মজুদ দেখে প্রস্তাব দিন, এবং ওজন ও টাকার পরিষ্কার হিসাব রাখুন।",
        "Publish your buying rates, make offers on collectors’ stock, and keep a clear record of every weight and payment.",
      )}
      primary={{ href: "/signup?role=DEALER", label: L("ডিলার হিসেবে নিবন্ধন", "Register as a dealer") }}
      featuresTitle={L("আপনি যা পাবেন", "What you get")}
      features={[
        { icon: Store, title: L("কেনার দর প্রকাশ", "Publish your rates"), body: L("কেজিপ্রতি দর দিন; কালেক্টররা দেখে আপনার কাছে বিক্রি করেন।", "Set per-kg rates; collectors see them and sell to you.") },
        { icon: PackageSearch, title: L("মজুদ দেখে কিনুন", "Buy from live stock"), body: L("কালেক্টরদের হাতে থাকা মাল দেখে কেনার প্রস্তাব দিন।", "See what collectors hold and make purchase offers.") },
        { icon: ClipboardCheck, title: L("যাচাই করে পরিশোধ", "Verify, then pay"), body: L("মাল পৌঁছালে ওজন ও গ্রেড মিলিয়ে পরিশোধ রেকর্ড করুন।", "Check weight and grade on delivery and record the payment.") },
        { icon: Warehouse, title: L("মজুদ ও রিপোর্ট", "Stock and reports"), body: L("মজুদ, সরবরাহকারী ও মাসিক রিপোর্ট এক জায়গায়।", "Inventory, suppliers and monthly reports in one place.") },
      ]}
      stepsTitle={L("কীভাবে শুরু করবেন", "How to start")}
      steps={[
        { title: L("নিবন্ধন করুন", "Register"), body: L("ডিলার হিসেবে অ্যাকাউন্ট খুলুন।", "Create a dealer account.") },
        { title: L("ব্যবসার তথ্য দিন", "Add business details"), body: L("ব্যবসার নাম, ট্রেড লাইসেন্স নম্বর ও ঠিকানা দিন।", "Add your business name, trade licence number and address.") },
        { title: L("অনুমোদনের পর শুরু", "Start once approved"), body: L("সার্কুভো যাচাই করলে কালেক্টররা আপনাকে দেখতে পাবেন।", "Once Circuvo verifies your business, collectors can see you.") },
      ]}
      formTitle={L("প্রশ্ন আছে?", "Have a question?")}
      formIntro={L("বড় পরিমাণে কেনা বা অংশীদারিত্ব নিয়ে কথা বলতে চাইলে আমাদের লিখুন।", "Write to us about bulk buying or working together.")}
      contactLabel={L("যোগাযোগ করুন", "Contact us")}
    />
  );
}
