import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { getServerL } from "@/lib/serverL";
import { getSupportHotline } from "@/lib/support";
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
  const hotline = getSupportHotline();
  return (
    <InfoPage
      numbered
      bangla={L("bn", "en") === "bn"}
      contentsLabel={L("সূচিপত্র", "Contents")}
      title={L("পরিশোধ ও ফেরত নীতি", "Refund and Payment Policy")}
      updated={L("কার্যকর: ২৩ নভেম্বর ২০২৬", "Effective: 23 November 2026")}
      intro={
        <p>
          {L(
            "এই নীতিতে বলা আছে সার্কুভোতে টাকা কীভাবে লেনদেন হয় এবং ভুল বা বিরোধ হলে কীভাবে ফেরত ও সমাধান হয়। সার্কুভোতে পরিবার টাকা পায়, কোনো টাকা দেয় না।",
            "This policy explains how money moves on Circuvo and how refunds and payment problems are handled. On Circuvo, households receive money; they never pay any.",
          )}
        </p>
      }
      sections={[
        {
          heading: L("প্রযোজ্যতা", "Scope"),
          body: (
            <Bullets
              items={[
                L("পিকআপের পর কালেক্টরের কাছ থেকে পরিবারের প্রাপ্য টাকা।", "Payments from collectors to households after a pickup."),
                L("কালেক্টরের কাছ থেকে ডিলারের মাল কেনা।", "Purchases of material by dealers from collectors."),
                L("কালেক্টর ও ডিলারদের কাছ থেকে নেওয়া প্ল্যাটফর্ম কমিশন।", "Platform commission charged to collectors and dealers."),
              ]}
            />
          ),
        },
        {
          heading: L("অনলাইন পরিশোধ", "Online payments"),
          body: (
            <Bullets
              items={[
                L("অনলাইন পরিশোধ আমাদের পেমেন্ট অংশীদার SSLCommerz প্রক্রিয়া করে। গেটওয়ে নিশ্চিত করলে অ্যাপে “পরিশোধিত” দেখায়।", "Online payments are processed by our payment partner, SSLCommerz. A payment shows as “Paid” once the gateway confirms it."),
                L("পরিশোধ ব্যর্থ বা বাতিল হলে কোনো টাকা কাটা হয় না।", "If a payment fails or is cancelled, no money is taken."),
                L("দুবার বা বেশি টাকা কাটা গেলে ৭ দিনের মধ্যে লেনদেন নম্বরসহ আমাদের জানান। যাচাইয়ের পর একই মাধ্যমে টাকা ফেরত দেওয়া হয়; গেটওয়ে ও ব্যাংকের নিয়মে পৌঁছাতে ৭ থেকে ১০ কর্মদিবস লাগতে পারে।", "If you were charged twice or too much, tell us within 7 days with the transaction number. Once verified, we refund to the original payment method; gateway and bank processing can take 7 to 10 working days."),
              ]}
            />
          ),
        },
        {
          heading: L("নগদ পরিশোধ", "Cash payments"),
          body: (
            <Bullets
              items={[
                L("নগদ টাকা হাতে পেলে অ্যাপে নিশ্চিত করুন।", "Confirm a cash payment in the app once the money is in your hand."),
                L("কালেক্টর টাকা দিয়েছেন বললেও আপনি না পেলে “পাইনি” চাপুন। সার্কুভো বিষয়টি দেখবে এবং প্রয়োজনে কালেক্টরের অ্যাকাউন্ট স্থগিত করতে পারে।", "If the collector says they paid but you did not receive it, tap “I didn’t”. Circuvo will review it and may suspend the collector’s account."),
              ]}
            />
          ),
        },
        {
          heading: L("ডিলারের কেনা", "Dealer purchases"),
          body: (
            <p>
              {L(
                "কালেক্টর ও ডিলারের মধ্যে টাকা সরাসরি লেনদেন হয়। ডিলার পাওয়া মালের ওজন যাচাই করে পরিশোধ রেকর্ড করেন। পরিমাণ বা টাকা নিয়ে বিরোধ হলে লেনদেনের ৭ দিনের মধ্যে আমাদের জানান।",
                "Money between collectors and dealers is exchanged directly. The dealer checks the weight received and records the payment. Report any dispute about quantity or amount within 7 days of the transaction.",
              )}
            </p>
          ),
        },
        {
          heading: L("প্ল্যাটফর্ম কমিশন", "Platform commission"),
          body: (
            <p>
              {L(
                "কমিশন শুধু সম্পন্ন লেনদেনে প্রযোজ্য, এবং প্রযোজ্য হওয়ার আগে হার জানানো হয়। ভুল হিসাবে কমিশন নেওয়া হলে তা সংশোধন বা ফেরত দেওয়া হয়।",
                "Commission applies only to completed transactions, and its rate is notified before it applies. Commission charged in error is corrected or refunded.",
              )}
            </p>
          ),
        },
        {
          heading: L("গ্রিন পয়েন্ট", "Green Points"),
          body: <p>{L("গ্রিন পয়েন্টের কোনো নগদ মূল্য নেই এবং টাকায় ফেরত বা বিনিময় করা যায় না।", "Green Points have no cash value and cannot be refunded or exchanged for money.")}</p>,
        },
        {
          heading: L("যোগাযোগ", "Contact us"),
          body: (
            <Bullets
              items={[
                L("ইমেইল: support@circuvo.com", "Email: support@circuvo.com"),
                L(`হেল্পলাইন: ${hotline}`, `Helpline: ${hotline}`),
                L("অ্যাপের সাহায্য বাটন বা ওয়েবসাইটের যোগাযোগ পাতা।", "The Help button in the app, or the contact page on our website."),
              ]}
            />
          ),
        },
      ]}
    />
  );
}
