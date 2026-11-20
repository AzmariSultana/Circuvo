import Link from "next/link";
import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { InboundForm } from "@/components/public/InboundForm";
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
    <InfoPage
      title={L("ডিলার ও রিসাইক্লিং ব্যবসার জন্য", "For dealers and recycling businesses")}
      intro={L("যাচাইকৃত কালেক্টরদের কাছ থেকে বাছাই করা মাল কিনুন, ওজন ও টাকার পরিষ্কার হিসাবসহ।", "Buy sorted scrap from verified collectors, with weights and payments on record.")}
      sections={[
        {
          heading: L("আপনি যা পাবেন", "What you get"),
          body: (
            <Bullets
              items={[
                L("কেজিপ্রতি কেনার দর প্রকাশ, কালেক্টররা দেখে আপনার কাছে বিক্রি করেন।", "Publish per-kg buying rates, collectors see them and sell to you."),
                L("কালেক্টরদের হাতে থাকা মাল দেখে নিজে কেনার প্রস্তাব।", "See collectors' stock and make your own purchase offers."),
                L("মাল পৌঁছালে ওজন ও গ্রেড যাচাই, পরিশোধ রেকর্ড।", "Verify weight and grade on delivery and record payment."),
                L("মজুদ, সরবরাহকারী ও মাসিক রিপোর্ট।", "Inventory, supplier list and monthly reports."),
              ]}
            />
          ),
        },
        {
          heading: L("কীভাবে শুরু করবেন", "How to start"),
          body: <p>{L("ডিলার অ্যাকাউন্ট খুলে ট্রেড লাইসেন্সের তথ্য দিন। সার্কুভো যাচাই করলে কালেক্টররা আপনাকে দেখতে পাবেন।", "Open a dealer account and add your trade licence details. Collectors can see you once Circuvo verifies your business.")}</p>,
        },
      ]}
    >
      <Link href="/signup?role=DEALER" className="inline-flex min-h-[52px] w-fit items-center rounded-xl bg-primary-700 px-6 text-[17px] font-semibold text-white">
        {L("ডিলার হিসেবে নিবন্ধন", "Register as a dealer")}
      </Link>
      <h2 className="font-heading text-[20px] font-bold text-neutral-900">{L("প্রশ্ন আছে? লিখুন", "Questions? Write to us")}</h2>
      <InboundForm kind="BUSINESS" />
    </InfoPage>
  );
}
