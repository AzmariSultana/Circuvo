import { Bullets, InfoPage } from "@/components/public/InfoPage";
import { getServerL } from "@/lib/serverL";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Privacy policy", description: "What Circuvo collects, who can see it, and your choices." },
    bn: { title: "গোপনীয়তা নীতি", description: "সার্কুভো কী তথ্য সংগ্রহ করে, কে তা দেখতে পারে এবং আপনার কী কী বেছে নেওয়ার সুযোগ আছে।" },
  },
);

// Reflects how the app actually handles data (see server routes). Have a lawyer review before launch.
export default async function PrivacyPage() {
  const L = await getServerL();
  return (
    <InfoPage
      title={L("গোপনীয়তা নীতি", "Privacy Policy")}
      intro={L(
        "সার্কুভো আপনার কোন তথ্য রাখে, কে তা দেখতে পায় এবং আপনি কী করতে পারেন, সহজ ভাষায়।",
        "What Circuvo collects, who can see it, and what you can do, in plain words.",
      )}
      updated={L("সংস্করণ ২০২৬-১১", "Version 2026-11")}
      sections={[
        {
          heading: L("আমরা কী তথ্য রাখি", "What we collect"),
          body: (
            <Bullets
              items={[
                L("নাম, মোবাইল নম্বর, ইমেইল (দিলে) এবং পিন/পাসওয়ার্ড, পিন ও পাসওয়ার্ড এনক্রিপ্ট করে রাখা হয়, কেউ দেখতে পারে না।", "Name, mobile number, email (if given) and PIN/password, PINs and passwords are stored hashed; nobody can read them."),
                L("পিকআপের ঠিকানা ও ম্যাপের পিন, কী বিক্রি করছেন, ছবি (দিলে)।", "Pickup address and map pin, what you are selling, and photos (if you add them)."),
                L("ওজন, দাঁড়িপাল্লার ছবি, দাম, পরিশোধের ধরন ও লেনদেন নম্বর। কার্ড বা ব্যাংকের তথ্য আমরা রাখি না, তা পেমেন্ট গেটওয়ে রাখে।", "Weights, scale photos, prices, payment method and transaction reference. We do not store card or bank details, the payment gateway does."),
                L("রেটিং, অভিযোগ, চ্যাট ও সাপোর্টের বার্তা।", "Ratings, complaints, chat and support messages."),
                L("কালেক্টরদের জন্য: জাতীয় পরিচয়পত্র নম্বর, গাড়ি ও লাইসেন্সের তথ্য এবং যাচাইয়ের নথি, শুধু যাচাইয়ের জন্য।", "For collectors: national ID number, vehicle and licence details and verification documents, used only to verify you."),
                L("নিরাপত্তার জন্য লগ (যেমন IP ঠিকানা ও লগইনের সময়) এবং পুশ নোটিফিকেশনের জন্য ডিভাইসের সাবস্ক্রিপশন।", "Security logs (such as IP address and sign-in times) and a device subscription for push notifications."),
              ]}
            />
          ),
        },
        {
          heading: L("কে কী দেখতে পায়", "Who can see what"),
          body: (
            <Bullets
              items={[
                L("কালেক্টর কাজ নেওয়ার আগে শুধু এলাকা দেখেন; কাজ পাওয়ার পরই আপনার পুরো ঠিকানা ও ফোন নম্বর দেখেন।", "Collectors see only your general area before they are assigned; your full address and phone are shown only after assignment."),
                L("আপনি আপনার কালেক্টরের নাম, ফোন, গাড়ি ও রেটিং দেখেন।", "You see your collector's name, phone, vehicle and rating."),
                L("ডিলাররা যে কালেক্টরের কাছ থেকে কেনেন তার নাম ও ফোন দেখেন, কোনো পরিবারের তথ্য নয়।", "Dealers see the name and phone of collectors they buy from, never household details."),
                L("সিটি কর্পোরেশনের অনুমোদিত কর্মকর্তারা শুধু নিজের এলাকার সমষ্টিগত হিসাব দেখেন (যেমন মোট কেজি, এলাকাভিত্তিক সংখ্যা) এবং মাঠপর্যায়ের সমন্বয়ের জন্য কালেক্টরের নাম ও ফোন। পরিবারের নাম, ঠিকানা বা টাকার তথ্য তারা দেখেন না।", "Authorised city-corporation officials see only aggregate figures for their own area (total kg, counts by area) and collectors' names and phones for field coordination. They never see household names, addresses or payments."),
                L("সার্কুভোর অ্যাডমিনরা সহায়তা, যাচাই ও বিরোধ মেটাতে প্রয়োজনীয় তথ্য দেখেন; তাদের প্রতিটি কাজ অডিট লগে থাকে।", "Circuvo admins see what they need for support, verification and disputes; every admin action is recorded in an audit log."),
              ]}
            />
          ),
        },
        {
          heading: L("যেসব সেবা আমাদের হয়ে তথ্য প্রক্রিয়া করে", "Services that process data for us"),
          body: (
            <Bullets
              items={[
                L("হোস্টিং ও ডেটাবেস প্রদানকারী (অ্যাপ ও তথ্য রাখার জন্য)।", "Hosting and database providers (to run the app and store data)."),
                L("ছবি রাখার সেবা (Cloudinary)।", "Image storage (Cloudinary)."),
                L("ছবি দেখে জিনিস চেনার AI (Google Gemini), শুধু আপনি ছবি দিলে, সেই ছবি পাঠানো হয়।", "AI photo check (Google Gemini), only the photos you choose to add are sent."),
                L("অনলাইন পেমেন্ট গেটওয়ে (SSLCommerz)।", "Online payment gateway (SSLCommerz)."),
                L("ম্যাপ (OpenFreeMap), ম্যাপের ছবি আপনার ব্রাউজার সরাসরি আনে।", "Maps (OpenFreeMap), your browser loads the map tiles directly."),
                L("ইমেইল পাঠানোর সেবা, শুধু যাচাই কোড ও পাসওয়ার্ড রিসেট কোডের জন্য।", "Email delivery, only for verification and password-reset codes."),
                L("ব্রাউজারের পুশ সেবা (Google, Mozilla, Apple), নোটিফিকেশন পৌঁছাতে।", "Browser push services (Google, Mozilla, Apple), to deliver notifications."),
              ]}
            />
          ),
        },
        {
          heading: L("কতদিন রাখি", "How long we keep it"),
          body: (
            <p>
              {L(
                "অ্যাকাউন্ট চালু থাকা পর্যন্ত তথ্য থাকে। আপনি প্রোফাইল থেকে অ্যাকাউন্ট মুছলে নাম, ফোন ও ইমেইল মুছে দেওয়া হয়; তবে লেনদেনের হিসাব (ওজন, টাকা, তারিখ) হিসাবরক্ষণ ও আইনি প্রয়োজনে পরিচয়হীনভাবে রাখা হয়।",
                "We keep your data while your account is active. If you delete your account from your profile, your name, phone and email are removed; transaction records (weights, amounts, dates) are kept without your identity for accounting and legal needs.",
              )}
            </p>
          ),
        },
        {
          heading: L("আপনার অধিকার", "Your choices"),
          body: (
            <Bullets
              items={[
                L("প্রোফাইল থেকে নিজের তথ্য দেখুন ও ঠিক করুন।", "See and correct your details in your profile."),
                L("যেকোনো সময় অ্যাকাউন্ট মুছে ফেলুন।", "Delete your account at any time."),
                L("পুশ নোটিফিকেশন চালু বা বন্ধ করুন।", "Turn push notifications on or off."),
                L("আপনার তথ্যের কপি বা কোনো প্রশ্নের জন্য যোগাযোগ পাতায় লিখুন।", "Ask for a copy of your data, or anything else, through the contact page."),
              ]}
            />
          ),
        },
        {
          heading: L("নিরাপত্তা", "Security"),
          body: (
            <p>
              {L(
                "সব যোগাযোগ HTTPS দিয়ে এনক্রিপ্ট করা, পিন/পাসওয়ার্ড হ্যাশ করা, ভুল পিন বারবার দিলে অ্যাকাউন্ট সাময়িক বন্ধ হয়, এবং প্রতিটি ভূমিকা শুধু নিজের প্রয়োজনীয় তথ্য দেখে। কোনো ব্যবস্থাই শতভাগ নিরাপদ নয়, সন্দেহজনক কিছু দেখলে আমাদের জানান।",
                "All traffic is encrypted with HTTPS, PINs and passwords are hashed, repeated wrong PINs lock the account for a while, and each role sees only what it needs. No system is perfectly secure, tell us if you notice anything suspicious.",
              )}
            </p>
          ),
        },
        {
          heading: L("পরিবর্তন", "Changes"),
          body: <p>{L("এই নীতি বদলালে নতুন সংস্করণ এখানে প্রকাশ করা হবে এবং বড় পরিবর্তন হলে অ্যাপে জানানো হবে।", "If this policy changes we will publish the new version here and notify you in the app about significant changes.")}</p>,
        },
      ]}
    />
  );
}
