import type { CityCorporation } from "@prisma/client";

// Thana / neighbourhood names that sit wholly in one city corporation. Border areas whose wards
// are split (e.g. Moghbazar, Banasree) are left out on purpose: no guess beats a wrong guess.
// shortcut: name matching, not ward polygons; upgrade to DNCC/DSCC ward GeoJSON when per-ward reports are needed.
const AREAS: Record<CityCorporation, string[]> = {
  DNCC: [
    "uttara", "mirpur", "pallabi", "kafrul", "gulshan", "banani", "baridhara", "badda", "rampura", "mohakhali",
    "tejgaon", "mohammadpur", "adabor", "shyamoli", "agargaon", "sher-e-bangla", "karwan bazar", "kawran bazar",
    "farmgate", "khilkhet", "bashundhara", "vatara", "bhatara", "dakshinkhan", "uttarkhan", "turag", "aftabnagar",
    "kuril", "nadda", "niketan", "kalshi", "darus salam", "darussalam",
    "উত্তরা", "মিরপুর", "পল্লবী", "কাফরুল", "গুলশান", "বনানী", "বারিধারা", "বাড্ডা", "রামপুরা", "মহাখালী", "তেজগাঁও",
    "মোহাম্মদপুর", "আদাবর", "শ্যামলী", "আগারগাঁও", "শেরেবাংলা", "কারওয়ান বাজার", "ফার্মগেট", "খিলক্ষেত", "বসুন্ধরা",
    "ভাটারা", "দক্ষিণখান", "উত্তরখান", "তুরাগ", "আফতাবনগর", "কুড়িল", "নদ্দা", "নিকেতন", "দারুস সালাম",
  ],
  DSCC: [
    "dhanmondi", "lalbagh", "chawkbazar", "chowkbazar", "bangshal", "kotwali", "sutrapur", "wari", "gendaria",
    "jatrabari", "demra", "shyampur", "kadamtali", "motijheel", "paltan", "ramna", "shahbag", "kamrangirchar",
    "hazaribagh", "azimpur", "khilgaon", "sabujbagh", "mugda", "basabo", "malibagh", "shantinagar", "kalabagan",
    "new market", "elephant road", "old dhaka", "puran dhaka", "sadarghat", "jigatola", "rayer bazar", "segunbagicha",
    "ধানমন্ডি", "লালবাগ", "চকবাজার", "বংশাল", "কোতোয়ালি", "সূত্রাপুর", "ওয়ারী", "গেন্ডারিয়া", "যাত্রাবাড়ী", "ডেমরা",
    "শ্যামপুর", "কদমতলী", "মতিঝিল", "পল্টন", "রমনা", "শাহবাগ", "কামরাঙ্গীরচর", "হাজারীবাগ", "আজিমপুর", "খিলগাঁও",
    "সবুজবাগ", "মুগদা", "বাসাবো", "মালিবাগ", "শান্তিনগর", "কলাবাগান", "নিউ মার্কেট", "পুরান ঢাকা", "সদরঘাট", "জিগাতলা",
    "রায়েরবাজার", "সেগুনবাগিচা",
  ],
};

// "Mirpur Road" runs through Dhanmondi: a road named after an area says nothing about where you are.
const STREET = /\b(road|rd|street|st|avenue|ave|lane|sarani|sarak|highway)\b|রোড|সড়ক|সরণি|লেন|এভিনিউ/i;

/**
 * Best guess of a Dhaka address's city corporation, or null when unknown, outside Dhaka,
 * or ambiguous (areas from both). The household confirms it; this only pre-fills the choice.
 */
export function guessCityCorporation(address: string | null | undefined): CityCorporation | null {
  if (!address) return null;
  const text = address.toLowerCase();
  if (/dhaka north|dncc|ঢাকা উত্তর/.test(text)) return "DNCC";
  if (/dhaka south|dscc|ঢাকা দক্ষিণ/.test(text)) return "DSCC";
  const segments = text.split(/[,،।\n]+/).map((s) => s.trim()).filter((s) => s && !STREET.test(s));
  const found = new Set<CityCorporation>();
  for (const seg of segments) {
    for (const cc of ["DNCC", "DSCC"] as const) {
      if (AREAS[cc].some((a) => seg.includes(a))) found.add(cc);
    }
  }
  return found.size === 1 ? [...found][0] : null;
}
