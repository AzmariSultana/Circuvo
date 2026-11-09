import { randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "./prisma";
import { sha256Hex } from "./hash";

/** A code is burned after this many wrong guesses — 5 tries at 1-in-a-million. */
export const MAX_CODE_ATTEMPTS = 5;
/** Minimum gap between two codes for one account: stops email bombing and caps email cost. */
export const CODE_RESEND_COOLDOWN_MS = 60 * 1000;

type CodeKind = "email" | "reset";

// Both tables share the same shape; pick the delegate by kind.
const table = (kind: CodeKind) =>
  (kind === "email" ? prisma.emailVerificationCode : prisma.passwordResetCode) as typeof prisma.emailVerificationCode;

/**
 * Creates a fresh 6-digit code and invalidates every older unused one, so at
 * most one code per account is ever guessable. Returns null (no code sent)
 * while the resend cooldown is active.
 */
export async function issueCode(kind: CodeKind, userId: string, ttlMs: number): Promise<string | null> {
  const recent = await table(kind).findFirst({
    where: { userId, createdAt: { gt: new Date(Date.now() - CODE_RESEND_COOLDOWN_MS) } },
    select: { id: true },
  });
  if (recent) return null;

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await prisma.$transaction([
    table(kind).updateMany({ where: { userId, consumedAt: null }, data: { consumedAt: new Date() } }),
    table(kind).create({ data: { userId, code: sha256Hex(code), expiresAt: new Date(Date.now() + ttlMs) } }),
  ]);
  return code;
}

/**
 * Checks a guess against the account's single live code. Wrong guesses are
 * counted on the code itself (not per IP), so rotating IPs doesn't help an
 * attacker. Returns true and consumes the code on success.
 */
export async function consumeCode(kind: CodeKind, userId: string, guess: string): Promise<boolean> {
  const live = await table(kind).findFirst({
    where: { userId, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!live) return false;

  const a = Buffer.from(sha256Hex(guess));
  const b = Buffer.from(live.code);
  if (a.length === b.length && timingSafeEqual(a, b)) {
    // Conditional update: two simultaneous correct submissions can't both win.
    const { count } = await table(kind).updateMany({
      where: { id: live.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    return count === 1;
  }

  const attempts = live.failedAttempts + 1;
  await table(kind).update({
    where: { id: live.id },
    data: { failedAttempts: { increment: 1 }, ...(attempts >= MAX_CODE_ATTEMPTS ? { consumedAt: new Date() } : {}) },
  });
  return false;
}
