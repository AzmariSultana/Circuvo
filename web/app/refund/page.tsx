import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Refund & payment policy", description: "How payments, failed payments and refunds work on Circuvo." },
    bn: { title: "রিফান্ড ও পেমেন্ট নীতি", description: "সার্কুভোতে পেমেন্ট, ব্যর্থ পেমেন্ট ও রিফান্ড কীভাবে কাজ করে।" },
  },
);

// Payment gateways ask merchants for a refund policy page. Have a lawyer review before launch.
export default async function RefundPage() {
  const L = await getServerL();
  return (
    <InfoPage
      title={L("পরিশোধ ও ফেরত নীতি", "Refund & Payment Policy")}
      intro={L(
        "সার্কুভোতে পরিবার টাকা পায়, দেয় না। কালেক্টর পরিবারকে নগদে বা অনলাইনে টাকা দেন।",
        "On Circuvo households receive money, they don't pay it. Collectors pay households in cash or online.",
      )}
      updated={L("সংস্করণ ২০২৬-১১", "Version 2026-11")}
      sections={[
        {
          heading: L("অনলাইন পেমেন্ট", "Online payments"),
          body: (
            <Bullets
              items={[
                L("কালেক্টর অনলাইনে টাকা দিলে তা পেমেন্ট গেটওয়ে (SSLCommerz) দিয়ে যায়। গেটওয়ে নিশ্চিত করলে অ্যাপে ‘পরিশোধিত’ দেখায়।", "When a collector pays online it goes through the payment gateway (SSLCommerz). It shows as ‘Paid’ once the gateway confirms it."),
                L("পেমেন্ট ব্যর্থ বা বাতিল হলে কোনো টাকা কাটা হয় না।", "If a payment fails or is cancelled, no money is taken."),
                L("ভুল করে দুবার বা বেশি টাকা কাটা গেলে ৭ দিনের মধ্যে যোগাযোগ পাতায় লেনদেন নম্বরসহ জানান; যাচাইয়ের পর একই মাধ্যমে ফেরত দেওয়া হবে। গেটওয়ে ও ব্যাংকের নিয়মে ফেরত পৌঁছাতে ৭–১০ কর্মদিবস লাগতে পারে।", "If you were charged twice or too much, tell us through the contact page within 7 days with the transaction number; after checking we refund to the same method. Gateway and bank rules may take 7–10 working days."),
              ]}
            />
          ),
        },
        {
          heading: L("নগদ পরিশোধ", "Cash payments"),
          body: (
            <p>
              {L(
                "নগদ টাকা হাতে পেলে অ্যাপে নিশ্চিত করুন। কালেক্টর টাকা দিয়েছেন বললেও আপনি না পেলে ‘পাইনি’ চাপুন, সার্কুভো বিষয়টি দেখবে এবং প্রয়োজনে কালেক্টরের অ্যাকাউন্ট সাময়িক বন্ধ করবে।",
                "Confirm cash in the app once it is in your hand. If the collector says they paid but you didn't receive it, tap ‘I didn't’, Circuvo will review it and can suspend the collector's account if needed.",
              )}
            </p>
          ),
        },
        {
          heading: L("ডিলারের কেনা", "Dealer purchases"),
          body: <p>{L("কালেক্টর ও ডিলারের মধ্যে টাকা সরাসরি লেনদেন হয়; ডিলার মাল যাচাই করে পরিশোধ রেকর্ড করেন। বিরোধ হলে যোগাযোগ পাতায় জানান।", "Money between collectors and dealers is exchanged directly; the dealer verifies the material and records the payment. Report disputes through the contact page.")}</p>,
        },
        {
          heading: L("গ্রিন পয়েন্ট", "Green Points"),
          body: <p>{L("গ্রিন পয়েন্টের নগদ মূল্য নেই এবং টাকায় ফেরত হয় না।", "Green Points have no cash value and cannot be refunded as money.")}</p>,
        },
      ]}
    />
  );
}
