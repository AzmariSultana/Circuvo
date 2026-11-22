import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Terms of service", description: "The rules for using Circuvo." },
    bn: { title: "ব্যবহারের শর্তাবলি", description: "সার্কুভো ব্যবহারের নিয়মাবলি।" },
  },
);

// Plain-language terms matching how the app works. Have a lawyer review before launch.
export default async function TermsPage() {
  const L = await getServerL();
  return (
    <InfoPage
      title={L("সেবার শর্তাবলি", "Terms of Service")}
      intro={L("সার্কুভো ব্যবহারের নিয়ম, সহজ ভাষায়।", "The rules for using Circuvo, in plain words.")}
      updated={L("সংস্করণ ২০২৬-১১", "Version 2026-11")}
      sections={[
        {
          heading: L("সার্কুভো কী করে", "What Circuvo does"),
          body: (
            <p>
              {L(
                "সার্কুভো একটি ডিজিটাল মাধ্যম যা পরিবার, ভাঙারি কালেক্টর ও ডিলারদের যুক্ত করে। বেচাকেনা হয় পরিবার ও কালেক্টরের মধ্যে (এবং কালেক্টর ও ডিলারের মধ্যে); সার্কুভো নিজে মাল কেনে না।",
                "Circuvo is a digital platform that connects households, scrap collectors and dealers. Sales happen between household and collector (and between collector and dealer); Circuvo itself does not buy the material.",
              )}
            </p>
          ),
        },
        {
          heading: L("অ্যাকাউন্ট", "Your account"),
          body: (
            <Bullets
              items={[
                L("সঠিক নাম ও মোবাইল নম্বর দিন এবং পিন/পাসওয়ার্ড গোপন রাখুন।", "Give your real name and mobile number and keep your PIN/password secret."),
                L("কালেক্টর ও ডিলারদের কাজ শুরুর আগে সার্কুভো যাচাই করে।", "Collectors and dealers are verified by Circuvo before they can work."),
                L("সরকারি ও অ্যাডমিন অ্যাকাউন্ট শুধু সার্কুভো তৈরি করে; কেউ নিজে এই ভূমিকা নিতে পারে না।", "Government and admin accounts are created only by Circuvo; nobody can give themselves these roles."),
              ]}
            />
          ),
        },
        {
          heading: L("দাম ও ওজন", "Prices and weighing"),
          body: (
            <Bullets
              items={[
                L("অ্যাপে দেখানো দাম আনুমানিক, নিশ্চিত দাম নয়।", "Prices shown in the app are indicative, not guaranteed."),
                L("আপনি কালেক্টরের প্রস্তাব নিলে কেজিপ্রতি সেই দর ঠিক হয়; চূড়ান্ত টাকা আপনার সামনে মাপা ওজন × সেই দর।", "When you accept a collector's offer, that per-kg rate is agreed; the final amount is the weight measured in front of you × that rate."),
                L("ওজন ঠিক না মনে হলে নিশ্চিত করার আগে আপত্তি জানান, সার্কুভো বিষয়টি দেখবে।", "If the weight looks wrong, object before confirming, Circuvo will review it."),
              ]}
            />
          ),
        },
        {
          heading: L("টাকা ও পয়েন্ট", "Payment and points"),
          body: (
            <Bullets
              items={[
                L("কালেক্টর নগদে বা অনলাইনে টাকা দেন। নগদ পেলে অ্যাপে নিশ্চিত করুন; না পেলে ‘পাইনি’ চাপুন।", "The collector pays in cash or online. Confirm cash in the app when you receive it, or tap ‘I didn't’ if you didn't."),
                L("গ্রিন পয়েন্টের কোনো নগদ মূল্য নেই; শুধু অ্যাপের পুরস্কারের জন্য।", "Green Points have no cash value; they are only for in-app rewards."),
                L("সার্কুভো কালেক্টর বা ডিলারের কাছ থেকে প্ল্যাটফর্ম ফি নিতে পারে; চালু করার আগে জানানো হবে।", "Circuvo may charge collectors or dealers a platform fee; you will be told before it applies."),
              ]}
            />
          ),
        },
        {
          heading: L("যা বিক্রি করা যাবে না", "What you may not sell"),
          body: (
            <Bullets
              items={[
                L("চুরি করা বা অন্যের মাল।", "Stolen material or anything that isn't yours."),
                L("বিপজ্জনক বর্জ্য: রাসায়নিক, ওষুধ, ব্যাটারির অ্যাসিড, চিকিৎসা বর্জ্য।", "Hazardous waste: chemicals, medicines, battery acid, medical waste."),
                L("খাবার বা পচনশীল বর্জ্য।", "Food or other organic waste."),
                L("ইলেকট্রনিক বর্জ্য শুধু তখনই, যখন অ্যাপে তা চালু থাকে (লাইসেন্সপ্রাপ্ত অংশীদার থাকলে)।", "Electronic waste only while it is enabled in the app (when a licensed partner is in place)."),
              ]}
            />
          ),
        },
        {
          heading: L("আচরণ", "Conduct"),
          body: (
            <p>
              {L(
                "সম্মানের সাথে আচরণ করুন, সময়মতো আসুন, ভুয়া অনুরোধ বা ভুয়া ওজন দেবেন না, এবং অ্যাপের বাইরে লেনদেন করে নিয়ম এড়াবেন না। নিয়ম ভাঙলে অ্যাকাউন্ট বন্ধ হতে পারে।",
                "Be respectful, be on time, don't make fake requests or record false weights, and don't take deals off the app to get around the rules. Breaking the rules can get an account suspended.",
              )}
            </p>
          ),
        },
        {
          heading: L("অভিযোগ ও বিরোধ", "Complaints and disputes"),
          body: <p>{L("প্রতিটি বিক্রির পাতায় ‘সমস্যা জানান’ আছে। সার্কুভো দুই পক্ষের কথা শুনে, ওজনের ছবি ও রেকর্ড দেখে সিদ্ধান্ত নেয়।", "Every sale has a ‘Report a problem’ option. Circuvo hears both sides and checks the scale photos and records before deciding.")}</p>,
        },
        {
          heading: L("দায়", "Liability"),
          body: (
            <p>
              {L(
                "সার্কুভো যুক্তিসঙ্গত চেষ্টা করে, কিন্তু কালেক্টর বা ডিলারের প্রতিটি কাজের নিশ্চয়তা দিতে পারে না। আইন যতটা অনুমতি দেয়, পরোক্ষ ক্ষতির জন্য সার্কুভো দায়ী নয়।",
                "Circuvo makes reasonable efforts but cannot guarantee every act of a collector or dealer. To the extent the law allows, Circuvo is not liable for indirect losses.",
              )}
            </p>
          ),
        },
        {
          heading: L("আইন ও পরিবর্তন", "Law and changes"),
          body: <p>{L("এই শর্তাবলি বাংলাদেশের আইন অনুযায়ী। শর্ত বদলালে নতুন সংস্করণ এখানে প্রকাশ করা হবে।", "These terms are governed by the laws of Bangladesh. If they change, the new version will be published here.")}</p>,
        },
      ]}
    />
  );
}
