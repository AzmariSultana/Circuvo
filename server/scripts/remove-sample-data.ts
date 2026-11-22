// Removes the sample rows the server used to create on its own (made-up collection programmes
// and one made-up "approved" recycler). Local dev runs pointed at the live database, so these
// ended up in real data. The code that created them is gone; this cleans up what is left.
//
// Safe by default:
// - Dry run unless you pass --apply. It lists what it found and changes nothing.
// - Matches only the exact sample rows: programmes by title + agency + description together,
//   the dealers by their ".demo" emails. Anything a person created is never touched.
// - Skips a row that real activity depends on (a programme with handovers linked, a dealer with
//   transactions or stock) and says so, so no real history is lost.
//
// Run from the server folder:
//   npx tsx scripts/remove-sample-data.ts            (dry run)
//   npx tsx scripts/remove-sample-data.ts --apply    (delete)
/* eslint-disable no-console -- a command-line script reports to the terminal */
import { PrismaClient } from "@prisma/client";

const SAMPLE_PROGRAMS = [
  {
    title: "Plastic Bottle Collection Drive, Mirpur",
    agency: "Dhaka North City Corporation (DNCC)",
    description: "Source-segregated PET & HDPE recovery campaign in Ward 6, 7 & 11 under Solid Waste Management Rules 2021.",
  },
  {
    title: "E-Waste Recovery Campaign, Gulshan / Banani",
    agency: "Department of Environment (DoE)",
    description: "Authorized collection of household electronics, circuit boards, and batteries for certified dismantling.",
  },
  {
    title: "Paper & Cardboard Drive, Dhanmondi",
    agency: "Dhaka South City Corporation (DSCC)",
    description: "Municipal paper, carton, and book recovery program in partnership with verified local collectors.",
  },
];
const SAMPLE_DEALER_EMAILS = ["dhaka.green.recycler@circuvo.demo", "buriganga.scrap.hub@circuvo.demo"];

const apply = process.argv.includes("--apply");
const prisma = new PrismaClient();

function hostOf(url: string | undefined): string {
  try {
    return url ? new URL(url).host : "(DATABASE_URL not set)";
  } catch {
    return "(unreadable DATABASE_URL)";
  }
}

async function main() {
  console.log(`Database: ${hostOf(process.env.DATABASE_URL)}`);
  console.log(apply ? "Mode: APPLY (rows will be deleted)\n" : "Mode: dry run (nothing will change; add --apply to delete)\n");

  // ---- Sample programmes ----
  const programs = await prisma.governmentProgram.findMany({
    where: { OR: SAMPLE_PROGRAMS.map((p) => ({ title: p.title, agency: p.agency, description: p.description })) },
    select: { id: true, title: true, cityCorporation: true, createdAt: true, _count: { select: { handovers: true } } },
    orderBy: { createdAt: "asc" },
  });
  const removablePrograms = programs.filter((p) => p._count.handovers === 0);
  const keptPrograms = programs.filter((p) => p._count.handovers > 0);

  console.log(`Sample programmes found: ${programs.length}`);
  for (const p of programs) {
    const note = p._count.handovers > 0 ? `  KEEP: ${p._count.handovers} handover(s) linked` : "";
    console.log(`  - ${p.title} [${p.cityCorporation ?? "national"}] created ${p.createdAt.toISOString().slice(0, 10)}${note}`);
  }

  // ---- Sample dealers ----
  const dealers = await prisma.user.findMany({
    where: { email: { in: SAMPLE_DEALER_EMAILS }, role: "DEALER" },
    select: {
      id: true,
      email: true,
      fullName: true,
      _count: { select: { dealerTransactionsAsDealer: true, dealerInventory: true } },
    },
  });
  const busy = (d: (typeof dealers)[number]) => d._count.dealerTransactionsAsDealer > 0 || d._count.dealerInventory > 0;
  const removableDealers = dealers.filter((d) => !busy(d));

  console.log(`\nSample dealers found: ${dealers.length}`);
  for (const d of dealers) {
    const note = busy(d)
      ? `  KEEP: ${d._count.dealerTransactionsAsDealer} transaction(s), ${d._count.dealerInventory} stock row(s). Real collectors dealt with it; remove it by hand after checking.`
      : "";
    console.log(`  - ${d.fullName} (${d.email})${note}`);
  }

  if (!apply) {
    console.log(`\nWould delete: ${removablePrograms.length} programme(s) and ${removableDealers.length} sample dealer(s).`);
    console.log("Run again with --apply to delete.");
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const deletedPrograms = removablePrograms.length
      ? await tx.governmentProgram.deleteMany({ where: { id: { in: removablePrograms.map((p) => p.id) } } })
      : { count: 0 };
    const ids = removableDealers.map((d) => d.id);
    await tx.dealerProfile.deleteMany({ where: { userId: { in: ids } } });
    const deletedDealers = ids.length ? await tx.user.deleteMany({ where: { id: { in: ids } } }) : { count: 0 };
    return { programs: deletedPrograms.count, dealers: deletedDealers.count };
  });

  console.log(`\nDeleted ${result.programs} programme(s) and ${result.dealers} sample dealer(s).`);
  if (keptPrograms.length) console.log(`Kept ${keptPrograms.length} programme(s) with handovers linked.`);
}

main()
  .catch((err) => {
    console.error("Cleanup failed; nothing was changed.", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
