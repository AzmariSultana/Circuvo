import Link from "next/link";
import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";
import { getSupportHotline } from "@/lib/support";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Privacy Policy", description: "How Circuvo collects, uses and protects your information." },
    bn: { title: "গোপনীয়তা নীতি", description: "সার্কুভো কীভাবে আপনার তথ্য সংগ্রহ, ব্যবহার ও সুরক্ষা করে।" },
  },
);

// Reflects how the app actually handles data (server routes, providers, cookies).
// Have a Bangladeshi lawyer review before public launch.
export default async function PrivacyPage() {
  const L = await getServerL();
  const hotline = getSupportHotline();
  const link = "font-semibold text-[#147D64] hover:underline";

  return (
    <InfoPage
      numbered
      bangla={L("bn", "en") === "bn"}
      contentsLabel={L("সূচিপত্র", "Contents")}
      title={L("গোপনীয়তা নীতি", "Privacy Policy")}
      updated={L("কার্যকর: ২৩ নভেম্বর ২০২৬", "Effective: 23 November 2026")}
      intro={
        <>
          <p>
            {L(
              "এই নীতিতে বলা আছে সার্কুভো (“সার্কুভো”, “আমরা”) আমাদের ওয়েবসাইট, মোবাইল অ্যাপ ও ফোন সেবা (একসাথে “প্ল্যাটফর্ম”) ব্যবহারের সময় কোন তথ্য সংগ্রহ করে, কেন করে, কার সাথে শেয়ার করে এবং আপনার কী অধিকার আছে।",
              "This Privacy Policy explains what information Circuvo (“Circuvo”, “we”, “us”) collects when you use our website, mobile app and phone service (together, the “Platform”), why we collect it, who we share it with, and the choices you have.",
            )}
          </p>
          <p>
            {L("এই নীতি আমাদের ", "It should be read together with our ")}
            <Link href="/terms" className={link}>
              {L("সেবার শর্তাবলি", "Terms of Service")}
            </Link>
            {L("-এর সাথে মিলিয়ে পড়ুন।", ".")}
          </p>
        </>
      }
      sections={[
        {
          heading: L("আমরা যে তথ্য সংগ্রহ করি", "Information we collect"),
          body: (
            <>
              <p className="font-semibold text-neutral-900">{L("আপনি যা দেন", "Information you give us")}</p>
              <Bullets
                items={[
                  L("অ্যাকাউন্ট: নাম, মোবাইল নম্বর, ইমেইল, প্রোফাইল ছবি এবং পিন বা পাসওয়ার্ড। পিন ও পাসওয়ার্ড হ্যাশ করে রাখা হয়, কেউ পড়তে পারে না।", "Account details: name, mobile number, email, profile photo, and PIN or password. PINs and passwords are stored hashed and cannot be read by anyone."),
                  L("পিকআপ: ঠিকানা ও ম্যাপের পিন, সিটি কর্পোরেশন, কী বিক্রি করছেন, পরিমাণ, পছন্দের সময় এবং আপনার দেওয়া ছবি।", "Pickup details: address and map pin, city corporation, what you are selling, quantities, preferred time and any photos you add."),
                  L("কালেক্টর: জাতীয় পরিচয়পত্র নম্বর, ড্রাইভিং লাইসেন্স, গাড়ির ধরন ও নম্বর, কাজের এলাকা এবং যাচাইয়ের নথি।", "Collectors: national ID number, driving licence, vehicle type and number, service area and verification documents."),
                  L("ডিলার: ব্যবসার নাম ও ধরন, ট্রেড লাইসেন্স নম্বর, ঠিকানা এবং কেনার দর।", "Dealers: business name and type, trade licence number, address and buying rates."),
                  L("লেনদেন: ওজন, দাঁড়িপাল্লার ছবি, দাম, পরিশোধের ধরন ও লেনদেন নম্বর।", "Transactions: weights, scale photos, prices, payment method and transaction references."),
                  L("যোগাযোগ: রেটিং, অভিযোগ, চ্যাট, সাপোর্টের বার্তা, এবং হেল্পলাইনে ফোন করলে আমাদের কর্মীর নেওয়া তথ্য।", "Communications: ratings, complaints, chats, support messages, and details our staff record when you call the helpline."),
                ]}
              />
              <p className="font-semibold text-neutral-900">{L("যা স্বয়ংক্রিয়ভাবে সংগ্রহ হয়", "Information collected automatically")}</p>
              <Bullets
                items={[
                  L("অবস্থান: কালেক্টর পিকআপে রওনা দিলে তার লাইভ অবস্থান, যাতে পরিবার দেখতে পান তিনি কোথায়। তিনি পৌঁছালে শেয়ার বন্ধ হয়।", "Location: a collector’s live location while travelling to a pickup, so the household can follow the trip. Sharing stops once they arrive."),
                  L("নিরাপত্তা লগ: IP ঠিকানা, সাইন-ইনের সময় এবং নতুন ডিভাইসে লগইন চেনার জন্য একটি ডিভাইস চিহ্ন।", "Security logs: IP address, sign-in times, and a device marker used to recognise sign-ins from new devices."),
                  L("নোটিফিকেশন: পুশ নোটিফিকেশন চালু করলে আপনার ব্রাউজার বা ফোনের সাবস্ক্রিপশন।", "Notifications: your browser or phone subscription, if you turn on push notifications."),
                ]}
              />
              <p className="font-semibold text-neutral-900">{L("অন্যদের কাছ থেকে পাওয়া তথ্য", "Information from others")}</p>
              <Bullets
                items={[
                  L("গুগল দিয়ে সাইন ইন করলে গুগল থেকে আপনার নাম, ইমেইল ও প্রোফাইল ছবি।", "If you sign in with Google, your name, email and profile photo from Google."),
                  L("আপনার সাথে লেনদেনকারী ব্যবহারকারীর দেওয়া রেটিং ও অভিযোগ।", "Ratings and complaints from users you deal with."),
                ]}
              />
            </>
          ),
        },
        {
          heading: L("আমরা কীভাবে তথ্য ব্যবহার করি", "How we use information"),
          body: (
            <Bullets
              items={[
                L("পিকআপ মেলানো, প্রস্তাব, ওজন, পরিশোধ ও রুট পরিকল্পনাসহ সেবা দিতে।", "To provide the service, including matching pickups, offers, weighing, payments and route planning."),
                L("কালেক্টর ও ডিলারদের যাচাই করতে এবং অনুমোদন না হওয়া পর্যন্ত অ্যাকাউন্ট বন্ধ রাখতে।", "To verify collectors and dealers, and to keep accounts locked until they are approved."),
                L("যাচাই কোড, পাসওয়ার্ড রিসেট এবং অ্যাকাউন্টের সিদ্ধান্ত (অনুমোদন, বাতিল, প্রত্যাহার, স্থগিত) ইমেইলে পাঠাতে, এবং অ্যাপে নোটিফিকেশন দিতে।", "To send verification codes, password resets and account decisions (approval, rejection, withdrawal, suspension) by email, and to send in-app notifications."),
                L("প্রতারণা প্রতিরোধ, নিরাপত্তা রক্ষা এবং অভিযোগ ও বিরোধ নিষ্পত্তিতে।", "To prevent fraud, keep the Platform safe, and handle complaints and disputes."),
                L("পরিচয়হীন সমষ্টিগত পরিসংখ্যান তৈরি করে সেবা উন্নত করতে এবং সিটি কর্পোরেশনকে পুনর্ব্যবহারের হিসাব দিতে।", "To produce anonymous, aggregate statistics that improve the service and show city corporations how much is recycled."),
                L("আইনি দায়িত্ব পালনে।", "To meet our legal obligations."),
              ]}
            />
          ),
        },
        {
          heading: L("তথ্য ব্যবহারের ভিত্তি", "Why we are allowed to use it"),
          body: (
            <p>
              {L(
                "আমরা তথ্য ব্যবহার করি আপনাকে চাওয়া সেবা দিতে, আপনার সম্মতিতে (যেমন ছবি দেওয়া, পুশ নোটিফিকেশন বা অবস্থান), প্ল্যাটফর্ম নিরাপদ রাখার যুক্তিসঙ্গত স্বার্থে এবং আইন মানতে। সম্মতিনির্ভর বিষয় আপনি যেকোনো সময় বন্ধ করতে পারেন।",
                "We use information to provide the service you ask for, with your consent (for example photos, push notifications or location), for our legitimate interest in keeping the Platform safe, and to comply with the law. You can withdraw consent for consent-based features at any time.",
              )}
            </p>
          ),
        },
        {
          heading: L("কে কোন তথ্য দেখতে পায়", "Who can see your information"),
          body: (
            <Bullets
              items={[
                L("কালেক্টর কাজ পাওয়ার আগে শুধু আপনার সাধারণ এলাকা দেখেন; কাজ পাওয়ার পর আপনার পুরো ঠিকানা ও ফোন নম্বর দেখেন।", "Before assignment, collectors see only your general area; after assignment they see your full address and phone number."),
                L("পরিবার নিজের কালেক্টরের নাম, ফোন, গাড়ি, রেটিং ও যাত্রার সময় অবস্থান দেখেন।", "Households see their collector’s name, phone, vehicle, rating and location during the trip."),
                L("অনুমোদন না হওয়া পর্যন্ত কালেক্টর বা ডিলারকে অন্য কেউ দেখতে পান না।", "Collectors and dealers are not visible to other users until they are approved."),
                L("ডিলাররা যে কালেক্টরের কাছ থেকে কেনেন তার নাম, ফোন ও মজুদ দেখেন, কোনো পরিবারের তথ্য নয়।", "Dealers see the name, phone and stock of collectors they buy from, never household details."),
                L("অনুমোদিত সিটি কর্পোরেশন কর্মকর্তারা শুধু নিজের এলাকার সমষ্টিগত হিসাব এবং মাঠপর্যায়ের সমন্বয়ের জন্য কালেক্টরের নাম ও ফোন দেখেন। পরিবারের নাম, ঠিকানা বা টাকার তথ্য দেখেন না।", "Authorised city corporation officials see only aggregate figures for their own area, and collectors’ names and phones for field coordination. They never see household names, addresses or payments."),
                L("সার্কুভোর অ্যাডমিনরা সহায়তা, যাচাই ও বিরোধ নিষ্পত্তির জন্য প্রয়োজনীয় তথ্য দেখেন। প্রতিটি অ্যাডমিন কাজ অডিট লগে লেখা থাকে।", "Circuvo admins see what they need for support, verification and disputes. Every admin action is recorded in an audit log."),
              ]}
            />
          ),
        },
        {
          heading: L("সেবা প্রদানকারী", "Service providers"),
          body: (
            <>
              <p>
                {L(
                  "আমাদের হয়ে তথ্য প্রক্রিয়া করে এমন প্রতিষ্ঠান শুধু তাদের কাজের জন্য প্রয়োজনীয় তথ্য পায়। আমরা আপনার ব্যক্তিগত তথ্য বিক্রি করি না এবং বিজ্ঞাপনের জন্য শেয়ার করি না।",
                  "Companies that process information on our behalf receive only what they need for their task. We do not sell your personal information or share it for advertising.",
                )}
              </p>
              <Bullets
                items={[
                  L("হোস্টিং ও ডেটাবেস: Vercel, Render ও Neon (অ্যাপ চালানো ও তথ্য সংরক্ষণ)।", "Hosting and database: Vercel, Render and Neon (running the app and storing data)."),
                  L("ছবি সংরক্ষণ: Cloudinary।", "Image storage: Cloudinary."),
                  L("ছবি বিশ্লেষণ: Google Gemini, শুধু আপনি যে ছবি বিশ্লেষণের জন্য দেন।", "Photo analysis: Google Gemini, only for photos you choose to have analysed."),
                  L("অনলাইন পরিশোধ: SSLCommerz।", "Online payments: SSLCommerz."),
                  L("ইমেইল পাঠানো: Resend।", "Email delivery: Resend."),
                  L("ম্যাপ ও রুট: OpenStreetMap ভিত্তিক ম্যাপ সেবা; ম্যাপের ছবি আপনার ব্রাউজার সরাসরি আনে।", "Maps and routing: OpenStreetMap-based map services; your browser loads map images directly."),
                  L("পুশ নোটিফিকেশন: আপনার ব্রাউজার বা ফোনের পুশ সেবা (যেমন Google, Apple, Mozilla)।", "Push notifications: your browser’s or phone’s push service (such as Google, Apple or Mozilla)."),
                ]}
              />
              <p>
                {L(
                  "আইনের প্রয়োজনে, আদালতের আদেশে, অথবা কারও নিরাপত্তা রক্ষায় আমরা তথ্য প্রকাশ করতে পারি। সার্কুভোর মালিকানা বদলালে তথ্য নতুন মালিকের কাছে এই নীতির অধীনে হস্তান্তর হতে পারে।",
                  "We may disclose information when required by law or court order, or to protect someone’s safety. If Circuvo’s ownership changes, information may pass to the new owner under this Policy.",
                )}
              </p>
            </>
          ),
        },
        {
          heading: L("কুকি", "Cookies"),
          body: (
            <p>
              {L(
                "আমরা শুধু প্রয়োজনীয় কুকি ব্যবহার করি: প্রতিটি পোর্টালের সাইন-ইন সেশন, নিরাপত্তা (CSRF) সুরক্ষা, ভাষা পছন্দ এবং নতুন ডিভাইস চেনার চিহ্ন। আমরা বিজ্ঞাপন বা তৃতীয় পক্ষের ট্র্যাকিং কুকি ব্যবহার করি না।",
                "We use only essential cookies: the sign-in session for each portal, security (CSRF) protection, your language preference and a marker that recognises new devices. We do not use advertising or third-party tracking cookies.",
              )}
            </p>
          ),
        },
        {
          heading: L("তথ্য কতদিন রাখি", "How long we keep information"),
          body: (
            <Bullets
              items={[
                L("অ্যাকাউন্ট চালু থাকা পর্যন্ত আমরা আপনার তথ্য রাখি।", "We keep your information while your account is active."),
                L("অ্যাকাউন্ট মুছলে নাম, ফোন ও ইমেইল মুছে ফেলা হয়। লেনদেনের রেকর্ড (ওজন, টাকা, তারিখ) হিসাবরক্ষণ ও আইনি প্রয়োজনে পরিচয়হীনভাবে রাখা হয়।", "When you delete your account, your name, phone and email are removed. Transaction records (weights, amounts, dates) are kept without your identity for accounting and legal needs."),
                L("যাচাইয়ের তথ্য ও অডিট লগ নিরাপত্তা ও আইনি প্রয়োজন যতদিন থাকে ততদিন রাখা হয়।", "Verification records and audit logs are kept for as long as security and legal requirements need them."),
              ]}
            />
          ),
        },
        {
          heading: L("নিরাপত্তা", "Security"),
          body: (
            <p>
              {L(
                "সব যোগাযোগ HTTPS দিয়ে এনক্রিপ্ট করা, পিন ও পাসওয়ার্ড হ্যাশ করা, বারবার ভুল পিন দিলে অ্যাকাউন্ট সাময়িক বন্ধ হয়, প্রতিটি পোর্টালের সেশন আলাদা এবং প্রতিটি ভূমিকা শুধু নিজের প্রয়োজনীয় তথ্য দেখে। কোনো ব্যবস্থাই শতভাগ নিরাপদ নয়; সন্দেহজনক কিছু দেখলে আমাদের জানান।",
                "All traffic is encrypted with HTTPS, PINs and passwords are hashed, repeated wrong PINs lock the account for a while, each portal keeps a separate session, and each role sees only what it needs. No system is completely secure, so please tell us if you notice anything suspicious.",
              )}
            </p>
          ),
        },
        {
          heading: L("আপনার অধিকার", "Your rights and choices"),
          body: (
            <Bullets
              items={[
                L("প্রোফাইল থেকে নিজের তথ্য দেখুন ও ঠিক করুন।", "See and correct your information in your profile."),
                L("যেকোনো সময় প্রোফাইল থেকে অ্যাকাউন্ট মুছে ফেলুন।", "Delete your account at any time from your profile."),
                L("পুশ নোটিফিকেশন চালু বা বন্ধ করুন; ছবি বা অবস্থান শেয়ার না করার সিদ্ধান্ত নিন (তাতে কিছু ফিচার কাজ নাও করতে পারে)।", "Turn push notifications on or off, and choose not to share photos or location (some features may then not work)."),
                L("আপনার তথ্যের কপি, সংশোধন বা আপত্তির জন্য আমাদের লিখুন; আমরা যুক্তিসঙ্গত সময়ের মধ্যে উত্তর দেব।", "Write to us to ask for a copy of your information, a correction, or to object to its use; we will reply within a reasonable time."),
              ]}
            />
          ),
        },
        {
          heading: L("শিশুদের গোপনীয়তা", "Children"),
          body: (
            <p>
              {L(
                "প্ল্যাটফর্ম ১৮ বছরের কম বয়সীদের জন্য নয়, যদি না অভিভাবক সম্মতি দেন। জেনেশুনে আমরা অভিভাবকের সম্মতি ছাড়া শিশুদের তথ্য সংগ্রহ করি না; এমন তথ্য পেলে মুছে ফেলি।",
                "The Platform is not intended for anyone under 18 without a parent’s or guardian’s consent. We do not knowingly collect children’s information without that consent, and we delete it if we find it.",
              )}
            </p>
          ),
        },
        {
          heading: L("দেশের বাইরে তথ্য স্থানান্তর", "International transfers"),
          body: (
            <p>
              {L(
                "আমাদের কিছু সেবা প্রদানকারী বাংলাদেশের বাইরে তথ্য সংরক্ষণ বা প্রক্রিয়া করে। সেক্ষেত্রেও আমরা এই নীতির মতো সুরক্ষা নিশ্চিত করার চেষ্টা করি।",
                "Some of our service providers store or process information outside Bangladesh. Where they do, we take steps to keep it protected as described in this Policy.",
              )}
            </p>
          ),
        },
        {
          heading: L("নীতির পরিবর্তন", "Changes to this Policy"),
          body: (
            <p>
              {L(
                "এই নীতি বদলালে নতুন সংস্করণ কার্যকর তারিখসহ এখানে প্রকাশ করা হবে, এবং বড় পরিবর্তন হলে অ্যাপে জানানো হবে।",
                "If we change this Policy, we will publish the new version here with its effective date and notify you in the app about significant changes.",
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
