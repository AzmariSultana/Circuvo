import { randomUUID } from "node:crypto";
import type { User } from "@prisma/client";
import { isAuthorizedAdminAccount } from "./adminEmail";
import { prisma } from "./prisma";
import { signAccessToken, signRefreshToken, verifyRefreshToken, decodeExpiry } from "./jwt";
import { sha256Hex } from "./hash";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

function hashRefreshToken(rawToken: string): string {
  return sha256Hex(rawToken);
}

export function requiresEmailVerification(
  user: Pick<User, "role" | "email" | "isEmailVerified" | "pinHash">,
): boolean {
  if (!user.email || user.isEmailVerified) return false;
  if (user.role === "USER" && Boolean(user.pinHash)) return false;
  return true;
}

export type TokenUser = Pick<
  User,
  "id" | "role" | "cityCorporation" | "email" | "isEmailVerified" | "pinHash" | "mustChangePassword"
>;

export function signAccessTokenFor(user: TokenUser): string {
  return signAccessToken({
    sub: user.id,
    role: user.role,
    cityCorporation: user.cityCorporation || undefined,
    ev: !requiresEmailVerification(user),
    pwc: user.mustChangePassword,
  });
}

export async function issueTokenPair(user: TokenUser): Promise<TokenPair> {
  const accessToken = signAccessTokenFor(user);

  const jti = randomUUID();
  const refreshToken = signRefreshToken({ sub: user.id, jti });

  await prisma.refreshToken.create({
    data: {
      id: jti,
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: decodeExpiry(refreshToken),
    },
  });

  return { accessToken, refreshToken };
}

const REFRESH_REUSE_GRACE_MS = 30_000;

export class RefreshTokenError extends Error { }

export async function rotateRefreshToken(rawToken: string): Promise<TokenPair> {
  let payload;
  try {
    payload = verifyRefreshToken(rawToken);
  } catch {
    throw new RefreshTokenError("Invalid or expired refresh token");
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!existing || existing.userId !== payload.sub) {
    throw new RefreshTokenError("Refresh token not recognized");
  }

  if (existing.revokedAt) {
    // Two tabs (or app + widget) refreshing at the same instant both present
    // the same token; the loser arrives a moment after the winner rotated it.
    // That is not theft, let it through within a short grace window.
    const isConcurrentRefresh =
      existing.replacedByTokenId !== null && Date.now() - existing.revokedAt.getTime() < REFRESH_REUSE_GRACE_MS;
    if (isConcurrentRefresh) {
      const user = await prisma.user.findUnique({ where: { id: existing.userId } });
      if (!user || user.isBanned || !isAuthorizedAdminAccount(user)) {
        throw new RefreshTokenError("Session no longer valid");
      }
      return issueTokenPair(user);
    }
    // Genuine reuse of an old token = likely stolen: revoke the whole family.
    await prisma.refreshToken.updateMany({
      where: { userId: existing.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new RefreshTokenError("Refresh token has already been used");
  }

  if (existing.expiresAt.getTime() < Date.now()) {
    throw new RefreshTokenError("Refresh token expired");
  }

  const user = await prisma.user.findUnique({ where: { id: existing.userId } });
  if (!user) {
    throw new RefreshTokenError("User no longer exists");
  }
  if (user.isBanned) {
    throw new RefreshTokenError("This account has been banned");
  }
  if (!isAuthorizedAdminAccount(user)) {
    throw new RefreshTokenError("Session no longer valid");
  }

  const newPair = await issueTokenPair(user);
  const newJti = verifyRefreshToken(newPair.refreshToken).jti;

  await prisma.refreshToken.updateMany({
    where: { id: existing.id, revokedAt: null },
    data: { revokedAt: new Date(), replacedByTokenId: newJti },
  });

  return newPair;
}

export async function revokeRefreshToken(rawToken: string): Promise<void> {
  const tokenHash = hashRefreshToken(rawToken);
  await prisma.refreshToken
    .updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    .catch(() => undefined);
}
