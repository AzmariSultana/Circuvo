import Link from "next/link";
import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";
import { getSupportHotline } from "@/lib/support";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Terms of Service", description: "The terms that govern your use of Circuvo." },
    bn: { title: "সেবার শর্তাবলি", description: "সার্কুভো ব্যবহারের শর্তাবলি।" },
  },
);

// Matches how the platform works today (verification lock, offers, weighing, fees, Green Points).
// Have a Bangladeshi lawyer review before public launch.
export default async function TermsPage() {
  const L = await getServerL();
  const hotline = getSupportHotline();
  const link = "font-semibold text-[#147D64] hover:underline";

  return (
    <InfoPage
      numbered
      bangla={L("bn", "en") === "bn"}
      contentsLabel={L("সূচিপত্র", "Contents")}
      title={L("সেবার শর্তাবলি", "Terms of Service")}
      updated={L("কার্যকর: ২৩ নভেম্বর ২০২৬", "Effective: 23 November 2026")}
      intro={
        <>
          <p>
            {L(
              "এই শর্তাবলি আপনার ও সার্কুভোর (“সার্কুভো”, “আমরা”) মধ্যে একটি চুক্তি। সার্কুভোর ওয়েবসাইট, মোবাইল অ্যাপ ও ফোনে দেওয়া সেবা (একসাথে “প্ল্যাটফর্ম”) ব্যবহারে এগুলো প্রযোজ্য।",
              "These Terms of Service form an agreement between you and Circuvo (“Circuvo”, “we”, “us”). They apply to your use of the Circuvo website, mobile app and the services we provide by phone (together, the “Platform”).",
            )}
          </p>
          <p>
            {L(
              "অ্যাকাউন্ট খুলে বা প্ল্যাটফর্ম ব্যবহার করে আপনি এই শর্তাবলি ও আমাদের ",
              "By creating an account or using the Platform, you accept these Terms and our ",
            )}
            <Link href="/privacy" className={link}>
              {L("গোপনীয়তা নীতি", "Privacy Policy")}
            </Link>
            {L(" মেনে নিচ্ছেন। রাজি না হলে প্ল্যাটফর্ম ব্যবহার করবেন না।", ". If you do not agree, please do not use the Platform.")}
          </p>
        </>
      }
      sections={[
        {
          heading: L("সংজ্ঞা", "Definitions"),
          body: (
            <Bullets
              items={[
                L("“পরিবার”: যে ব্যবহারকারী নিজের পুনর্ব্যবহারযোগ্য মাল বিক্রি করেন।", "“Household” means a user who sells their own recyclable material."),
                L("“কালেক্টর”: যে যাচাইকৃত ব্যক্তি পরিবারের দরজা থেকে মাল কেনেন ও সংগ্রহ করেন।", "“Collector” means a verified individual who buys and collects material from households."),
                L("“ডিলার”: যে যাচাইকৃত ব্যবসা (ভাঙারি ডিলার, রিসাইক্লার বা সংগ্রাহক প্রতিষ্ঠান) কালেক্টরদের কাছ থেকে মাল কেনে।", "“Dealer” means a verified business (scrap dealer, recycler or aggregator) that buys material from collectors."),
                L("“পিকআপ”: প্ল্যাটফর্মে করা বিক্রির অনুরোধ; “প্রস্তাব”: পিকআপের জন্য কালেক্টরের কেজিপ্রতি দর।", "“Pickup” means a sale request made on the Platform; an “Offer” is a collector’s per-kg price for a pickup."),
                L("“সরকারি ব্যবহারকারী”: সার্কুভোর তৈরি অ্যাকাউন্টধারী অনুমোদিত সিটি কর্পোরেশন কর্মকর্তা।", "“Government user” means an authorised city corporation official with an account created by Circuvo."),
              ]}
            />
          ),
        },
        {
          heading: L("আমাদের ভূমিকা", "Our role"),
          body: (
            <>
              <p>
                {L(
                  "সার্কুভো একটি অনলাইন মার্কেটপ্লেস। আমরা পরিবার, কালেক্টর ও ডিলারদের যুক্ত করি, দাম প্রকাশ করি এবং লেনদেনের রেকর্ড রাখি। বিক্রয় চুক্তি হয় পরিবার ও কালেক্টরের মধ্যে, অথবা কালেক্টর ও ডিলারের মধ্যে। সার্কুভো নিজে মাল কেনে বা বিক্রি করে না, এবং কালেক্টর বা ডিলাররা সার্কুভোর কর্মচারী নন।",
                  "Circuvo is an online marketplace. We connect households, collectors and dealers, publish reference prices and keep records of transactions. Each sale is a contract between the household and the collector, or between the collector and the dealer. Circuvo does not buy or sell material itself, and collectors and dealers are not Circuvo employees.",
                )}
              </p>
            </>
          ),
        },
        {
          heading: L("যোগ্যতা ও অ্যাকাউন্ট", "Eligibility and accounts"),
          body: (
            <Bullets
              items={[
                L("অ্যাকাউন্ট খুলতে আপনার বয়স কমপক্ষে ১৮ বছর হতে হবে, অথবা অভিভাবকের সম্মতিতে ব্যবহার করতে হবে যিনি এই শর্তাবলি মেনে নেন।", "You must be at least 18 years old, or use the Platform with the consent of a parent or guardian who accepts these Terms."),
                L("সঠিক, সম্পূর্ণ ও হালনাগাদ তথ্য দিন। একজন ব্যক্তি বা ব্যবসা একটি অ্যাকাউন্ট রাখবেন।", "Provide accurate, complete and current information. Each person or business may hold one account."),
                L("পিন ও পাসওয়ার্ড গোপন রাখুন। আপনার অ্যাকাউন্টে যা হয় তার দায় আপনার। অননুমোদিত ব্যবহার টের পেলে সঙ্গে সঙ্গে আমাদের জানান।", "Keep your PIN and password secret. You are responsible for activity on your account. Tell us at once if you suspect unauthorised use."),
                L("অ্যাডমিন ও সরকারি অ্যাকাউন্ট শুধু সার্কুভো তৈরি করে এবং সেগুলো শুধু নিজস্ব সাইন-ইন পেজে ব্যবহার করা যায়।", "Admin and government accounts are created only by Circuvo and can be used only through their own sign-in pages."),
              ]}
            />
          ),
        },
        {
          heading: L("কালেক্টর ও ডিলারদের যাচাই", "Verification of collectors and dealers"),
          body: (
            <Bullets
              items={[
                L("কালেক্টরদের ছবি, গাড়ির নম্বর, ড্রাইভিং লাইসেন্স, জাতীয় পরিচয়পত্র নম্বর ও কাজের এলাকা দিতে হয়; ডিলারদের ব্যবসার নাম, ট্রেড লাইসেন্স নম্বর ও ঠিকানা দিতে হয়।", "Collectors must provide a photo, vehicle number, driving licence number, national ID number and service area. Dealers must provide their business name, trade licence number and address."),
                L("প্রোফাইল সম্পূর্ণ করে সার্কুভোর অ্যাডমিন অনুমোদন না দেওয়া পর্যন্ত অ্যাকাউন্ট বন্ধ থাকে: শুধু প্রোফাইল পেজ ব্যবহার করা যায় এবং অন্য ব্যবহারকারীরা আপনাকে দেখতে পান না।", "Until the profile is complete and a Circuvo admin approves it, the account is locked: only the profile page can be used, and other users cannot see you."),
                L("অনুমোদনের পর পরিচয় বা গাড়ির তথ্য, লাইসেন্স, নথি বা ব্যবসার পরিচয় বদলালে আবার যাচাই হয়, এবং অনুমোদন না হওয়া পর্যন্ত অ্যাকাউন্ট সাময়িক বন্ধ থাকে। চলমান পিকআপ শেষ না করে এসব বদলানো যায় না।", "After approval, changing identity or vehicle details, licences, documents or business identity triggers a new review, and the account is paused until it is approved. These details cannot be changed while you have pickups in progress."),
                L("কালেক্টরের সিটি কর্পোরেশন, বেস লোকেশন বা ১৫ কিলোমিটারের বেশি কাজের দূরত্ব বদলাতেও অনুমোদন লাগে; ততদিন তিনি আগের এলাকায় কাজ চালিয়ে যান।", "A collector’s change of city corporation, base location or a work range above 15 km also needs approval; meanwhile they keep working in their current area."),
                L("আমরা কারণ দেখিয়ে আবেদন বাতিল বা অনুমোদন প্রত্যাহার করতে পারি। প্রতিটি সিদ্ধান্ত ইমেইল ও অ্যাপের নোটিফিকেশনে জানানো হয়।", "We may reject an application or withdraw an approval, giving the reason. Every decision is sent to you by email and in-app notification."),
                L("যাচাই মানে সার্কুভো কোনো কালেক্টর বা ডিলারের প্রতিটি কাজের নিশ্চয়তা দেয় না।", "Verification does not mean Circuvo guarantees every act of a collector or dealer."),
              ]}
            />
          ),
        },
        {
          heading: L("পিকআপ, প্রস্তাব ও ওজন", "Pickups, offers and weighing"),
          body: (
            <Bullets
              items={[
                L("প্ল্যাটফর্মে দেখানো দাম আনুমানিক রেফারেন্স, নিশ্চিত দাম নয়।", "Prices shown on the Platform are reference prices, not guaranteed prices."),
                L("আপনি কোনো প্রস্তাব গ্রহণ করলে সেই কালেক্টরের সাথে কেজিপ্রতি দর ঠিক হয়। চূড়ান্ত টাকা হলো আপনার সামনে মাপা ওজন গুণ সেই দর।", "When you accept an Offer, the per-kg price is agreed with that collector. The final amount is the weight measured in front of you multiplied by that price."),
                L("কালেক্টর পৌঁছে অ্যাপের দরজার কোড মিলিয়ে নেন, প্রতিটি জিনিস দাঁড়িপাল্লায় মাপেন এবং মাপের ছবি দেন। নিশ্চিত করার আগে ওজন মিলিয়ে নিন; না মিললে আপত্তি জানান।", "On arrival the collector matches the doorstep code in the app, weighs each item and records a photo of the scale. Check the weights before confirming, and object if they are wrong."),
                L("যাদের স্মার্টফোন নেই, তারা হেল্পলাইনে ফোন করে বিক্রি করতে পারেন। সার্কুভোর কর্মী আপনার দেওয়া তথ্য দিয়ে আপনার পক্ষে পিকআপ বুক করেন ও ওজন নিশ্চিত করেন।", "People without a smartphone can sell by calling our helpline. Circuvo staff then book the pickup and confirm the weights on your behalf, using the details you give them."),
                L("বাতিল করতে হলে অ্যাপ থেকে যত আগে সম্ভব জানান। বারবার শেষ মুহূর্তে বাতিল করলে বা না আসলে অ্যাকাউন্ট সীমিত হতে পারে।", "If you need to cancel, do so in the app as early as possible. Repeated last-minute cancellations or no-shows may lead to limits on your account."),
              ]}
            />
          ),
        },
        {
          heading: L("পরিশোধ, ফি ও গ্রিন পয়েন্ট", "Payments, fees and Green Points"),
          body: (
            <Bullets
              items={[
                L("কালেক্টর পরিবারকে নগদে বা অনলাইনে টাকা দেন। নগদ পেলে অ্যাপে নিশ্চিত করুন; না পেলে জানান, আমরা বিষয়টি দেখব।", "The collector pays the household in cash or online. Confirm cash in the app once you receive it; if you do not receive it, tell us and we will review it."),
                L("অনলাইন পরিশোধ আমাদের পেমেন্ট অংশীদার SSLCommerz প্রক্রিয়া করে। কার্ড ও ব্যাংকের তথ্য তারাই রাখে।", "Online payments are processed by our payment partner, SSLCommerz, which handles card and bank details."),
                L("পরিবারদের কোনো ফি দিতে হয় না। সার্কুভো কালেক্টর ও ডিলারদের সম্পন্ন লেনদেনে কমিশন নিতে পারে; হার প্ল্যাটফর্মে দেখানো হয় এবং প্রযোজ্য হওয়ার আগে জানানো হয়।", "Households pay no fees. Circuvo may charge collectors and dealers a commission on completed transactions; the rate is shown on the Platform and notified before it applies."),
                L("গ্রিন পয়েন্টের কোনো নগদ মূল্য নেই, হস্তান্তরযোগ্য নয় এবং শুধু প্ল্যাটফর্মের পুরস্কারের জন্য। প্রতারণার মাধ্যমে পাওয়া পয়েন্ট বাতিল করা হতে পারে।", "Green Points have no cash value, cannot be transferred and may be used only for rewards on the Platform. Points obtained through fraud may be removed."),
                L("রেফারেল প্রোগ্রাম শুধু পরিবারের জন্য। নতুন পরিবার শুধু অন্য পরিবারের কোড ব্যবহার করতে পারেন, এবং পুরস্কার মেলে আমন্ত্রিত পরিবারের প্রথম যাচাইকৃত পিকআপের পর, প্ল্যাটফর্মে দেখানো নিয়ম অনুযায়ী।", "The referral programme is for households only. A new household may use only another household’s code, and rewards are given after the invited household’s first verified pickup, under the rules shown on the Platform."),
              ]}
            />
          ),
        },
        {
          heading: L("যা বিক্রি করা যাবে না", "Prohibited items"),
          body: (
            <Bullets
              items={[
                L("চুরি করা, অন্যের বা আইনত বিক্রি নিষিদ্ধ মাল।", "Stolen material, material that is not yours, or anything that may not lawfully be sold."),
                L("বিপজ্জনক বর্জ্য, যেমন রাসায়নিক, ওষুধ, ব্যাটারির অ্যাসিড ও চিকিৎসা বর্জ্য।", "Hazardous waste, such as chemicals, medicines, battery acid and medical waste."),
                L("খাবার বা অন্যান্য পচনশীল বর্জ্য।", "Food or other organic waste."),
                L("ইলেকট্রনিক বর্জ্য, শুধু প্ল্যাটফর্মে চালু থাকলে ছাড়া।", "Electronic waste, except while that category is enabled on the Platform."),
              ]}
            />
          ),
        },
        {
          heading: L("আচরণের নিয়ম", "Acceptable use"),
          body: (
            <>
              <p>{L("প্ল্যাটফর্ম ব্যবহারে আপনি নিচের কাজগুলো করবেন না:", "When using the Platform, you must not:")}</p>
              <Bullets
                items={[
                  L("ভুয়া অনুরোধ, ভুয়া প্রস্তাব বা ভুল ওজন দেওয়া;", "make fake requests or offers, or record false weights;"),
                  L("ফি বা নিয়ম এড়াতে প্ল্যাটফর্মের বাইরে লেনদেন করা;", "move transactions off the Platform to avoid fees or rules;"),
                  L("হয়রানি, হুমকি বা অসম্মানজনক আচরণ করা;", "harass, threaten or abuse anyone;"),
                  L("অন্যের পরিচয় নেওয়া বা অন্যের অ্যাকাউন্ট ব্যবহার করা;", "impersonate anyone or use another person’s account;"),
                  L("প্ল্যাটফর্মের নিরাপত্তা ভাঙা, তথ্য স্বয়ংক্রিয়ভাবে সংগ্রহ করা বা সেবা ব্যাহত করার চেষ্টা করা।", "breach the Platform’s security, scrape data, or try to disrupt the service."),
                ]}
              />
            </>
          ),
        },
        {
          heading: L("অভিযোগ ও বিরোধ নিষ্পত্তি", "Complaints and disputes"),
          body: (
            <p>
              {L(
                "প্রতিটি বিক্রির পাতায় “সমস্যা জানান” অপশন আছে। আমরা দুই পক্ষের কথা শুনি, দাঁড়িপাল্লার ছবি, অবস্থান ও লেনদেনের রেকর্ড দেখে যুক্তিসঙ্গত সময়ের মধ্যে সিদ্ধান্ত জানাই। সিদ্ধান্তে সন্তুষ্ট না হলে যোগাযোগ পাতার মাধ্যমে আবার বিবেচনার অনুরোধ করতে পারেন।",
                "Every sale has a “Report a problem” option. We hear both sides, review the scale photos, location and transaction records, and give a decision within a reasonable time. If you disagree with the decision, you may ask us to reconsider through the contact page.",
              )}
            </p>
          ),
        },
        {
          heading: L("স্থগিত ও বন্ধ করা", "Suspension and termination"),
          body: (
            <Bullets
              items={[
                L("এই শর্তাবলি ভাঙলে, প্রতারণা বা অন্যের ক্ষতির ঝুঁকি থাকলে আমরা অ্যাকাউন্ট সীমিত, স্থগিত বা বন্ধ করতে পারি। কারণসহ সিদ্ধান্ত ইমেইলে জানানো হয়।", "We may limit, suspend or close an account that breaches these Terms, or where there is fraud or a risk of harm to others. We tell you the decision and the reason by email."),
                L("স্থগিত হলে চলমান পিকআপ অন্য কালেক্টরের জন্য খুলে দেওয়া হয় এবং অপেক্ষমাণ প্রস্তাব প্রত্যাহার হয়।", "When an account is suspended, its pickups in progress are reopened for other collectors and its pending offers are withdrawn."),
                L("আপনি যেকোনো সময় প্রোফাইল থেকে অ্যাকাউন্ট মুছে ফেলতে পারেন। মুছে ফেলার পরও আইনি ও হিসাবরক্ষণের প্রয়োজনে কিছু রেকর্ড পরিচয়হীনভাবে থাকে।", "You may delete your account at any time from your profile. Some records are kept without your identity afterwards for legal and accounting needs."),
              ]}
            />
          ),
        },
        {
          heading: L("আপনার বিষয়বস্তু ও আমাদের মেধাস্বত্ব", "Your content and our intellectual property"),
          body: (
            <p>
              {L(
                "আপনি যে ছবি ও লেখা দেন তার মালিকানা আপনার। সেবা দেওয়া, যাচাই, বিরোধ নিষ্পত্তি ও নিরাপত্তার জন্য সেগুলো ব্যবহার, সংরক্ষণ ও প্রদর্শনের অনুমতি আপনি সার্কুভোকে দিচ্ছেন। সার্কুভোর নাম, লোগো, ডিজাইন ও সফটওয়্যার সার্কুভোর সম্পত্তি; লিখিত অনুমতি ছাড়া ব্যবহার করা যাবে না।",
                "You own the photos and text you submit. You give Circuvo permission to use, store and display them to provide the service, verify accounts, resolve disputes and keep the Platform safe. The Circuvo name, logo, design and software belong to Circuvo and may not be used without written permission.",
              )}
            </p>
          ),
        },
        {
          heading: L("তৃতীয় পক্ষের সেবা", "Third-party services"),
          body: (
            <p>
              {L(
                "প্ল্যাটফর্ম কিছু বাইরের সেবা ব্যবহার করে, যেমন পেমেন্ট, ম্যাপ, ইমেইল ও ছবি বিশ্লেষণ। সেগুলোর নিজস্ব শর্তাবলি থাকতে পারে, এবং তাদের ত্রুটির জন্য সার্কুভো দায়ী নয়। বিস্তারিত আমাদের গোপনীয়তা নীতিতে আছে।",
                "The Platform relies on outside services such as payments, maps, email and photo analysis. They may have their own terms, and Circuvo is not responsible for their failures. Details are in our Privacy Policy.",
              )}
            </p>
          ),
        },
        {
          heading: L("দায়মুক্তি", "Disclaimer"),
          body: (
            <p>
              {L(
                "প্ল্যাটফর্ম “যেমন আছে” ভিত্তিতে দেওয়া হয়। আমরা সেবা নির্ভরযোগ্য রাখতে যুক্তিসঙ্গত চেষ্টা করি, কিন্তু এটি সবসময় নিরবচ্ছিন্ন বা ত্রুটিমুক্ত থাকবে, অথবা কোনো নির্দিষ্ট দাম বা কালেক্টর পাওয়া যাবে, এমন নিশ্চয়তা দিই না।",
                "The Platform is provided “as is”. We make reasonable efforts to keep it reliable, but we do not guarantee that it will always be available or error-free, or that a particular price or collector will be available.",
              )}
            </p>
          ),
        },
        {
          heading: L("দায়ের সীমা", "Limitation of liability"),
          body: (
            <p>
              {L(
                "আইন যতটা অনুমতি দেয়, সার্কুভো পরোক্ষ, আনুষঙ্গিক বা ফলস্বরূপ ক্ষতি, অথবা ব্যবহারকারীদের নিজেদের মধ্যকার চুক্তি থেকে হওয়া ক্ষতির জন্য দায়ী নয়। কোনো দাবির ক্ষেত্রে সার্কুভোর মোট দায়, দাবির আগের ছয় মাসে আপনি সার্কুভোকে যে ফি দিয়েছেন তার বেশি হবে না। আইন অনুযায়ী যে দায় সীমিত করা যায় না, এই অংশ তা সীমিত করে না।",
                "To the extent the law allows, Circuvo is not liable for indirect, incidental or consequential losses, or for losses arising from agreements between users. Circuvo’s total liability for any claim will not exceed the fees you paid to Circuvo in the six months before the claim. Nothing in this section limits liability that cannot be limited by law.",
              )}
            </p>
          ),
        },
        {
          heading: L("ক্ষতিপূরণ", "Indemnity"),
          body: (
            <p>
              {L(
                "আপনার এই শর্তাবলি ভঙ্গ, আইন লঙ্ঘন বা প্ল্যাটফর্মের অপব্যবহারের কারণে কোনো দাবি উঠলে, তার যুক্তিসঙ্গত ক্ষতি ও খরচের দায় আপনি নেবেন এবং সার্কুভোকে ক্ষতিপূরণ দেবেন।",
                "You will compensate Circuvo for reasonable losses and costs arising from claims caused by your breach of these Terms, your breach of the law, or your misuse of the Platform.",
              )}
            </p>
          ),
        },
        {
          heading: L("প্রযোজ্য আইন ও এখতিয়ার", "Governing law and jurisdiction"),
          body: (
            <p>
              {L(
                "এই শর্তাবলি গণপ্রজাতন্ত্রী বাংলাদেশের আইন অনুযায়ী পরিচালিত। প্রথমে আমরা আলোচনার মাধ্যমে বিরোধ মেটানোর চেষ্টা করব; না মিটলে ঢাকার উপযুক্ত আদালতের এখতিয়ার থাকবে।",
                "These Terms are governed by the laws of the People’s Republic of Bangladesh. We will first try to resolve any dispute through discussion; failing that, the competent courts of Dhaka will have jurisdiction.",
              )}
            </p>
          ),
        },
        {
          heading: L("শর্তাবলির পরিবর্তন", "Changes to these Terms"),
          body: (
            <p>
              {L(
                "আমরা সময়ে সময়ে এই শর্তাবলি হালনাগাদ করতে পারি। নতুন সংস্করণ কার্যকর তারিখসহ এখানে প্রকাশ করা হবে, এবং বড় পরিবর্তন হলে আগে থেকে অ্যাপে জানানো হবে। পরিবর্তনের পরও ব্যবহার চালিয়ে গেলে আপনি নতুন শর্তাবলি মেনে নিচ্ছেন বলে ধরা হবে।",
                "We may update these Terms from time to time. The new version will be published here with its effective date, and we will notify you in the app in advance of significant changes. Continuing to use the Platform after a change means you accept the updated Terms.",
              )}
            </p>
          ),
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
