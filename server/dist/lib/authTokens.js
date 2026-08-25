"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RefreshTokenError = void 0;
exports.issueTokenPair = issueTokenPair;
exports.rotateRefreshToken = rotateRefreshToken;
exports.revokeRefreshToken = revokeRefreshToken;
const node_crypto_1 = require("node:crypto");
const prisma_1 = require("./prisma");
const jwt_1 = require("./jwt");
const hash_1 = require("./hash");
function hashRefreshToken(rawToken) {
    return (0, hash_1.sha256Hex)(rawToken);
}
async function issueTokenPair(user) {
    const accessToken = (0, jwt_1.signAccessToken)({ sub: user.id, role: user.role });
    const jti = (0, node_crypto_1.randomUUID)();
    const refreshToken = (0, jwt_1.signRefreshToken)({ sub: user.id, jti });
    await prisma_1.prisma.refreshToken.create({
        data: {
            id: jti,
            userId: user.id,
            tokenHash: hashRefreshToken(refreshToken),
            expiresAt: (0, jwt_1.decodeExpiry)(refreshToken),
        },
    });
    return { accessToken, refreshToken };
}
class RefreshTokenError extends Error {
}
exports.RefreshTokenError = RefreshTokenError;
async function rotateRefreshToken(rawToken) {
    let payload;
    try {
        payload = (0, jwt_1.verifyRefreshToken)(rawToken);
    }
    catch {
        throw new RefreshTokenError("Invalid or expired refresh token");
    }
    const tokenHash = hashRefreshToken(rawToken);
    const existing = await prisma_1.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!existing || existing.userId !== payload.sub) {
        throw new RefreshTokenError("Refresh token not recognized");
    }
    if (existing.revokedAt) {
        await prisma_1.prisma.refreshToken.updateMany({
            where: { userId: existing.userId, revokedAt: null },
            data: { revokedAt: new Date() },
        });
        throw new RefreshTokenError("Refresh token has already been used");
    }
    if (existing.expiresAt.getTime() < Date.now()) {
        throw new RefreshTokenError("Refresh token expired");
    }
    const user = await prisma_1.prisma.user.findUnique({ where: { id: existing.userId } });
    if (!user) {
        throw new RefreshTokenError("User no longer exists");
    }
    const newPair = await issueTokenPair(user);
    const newJti = (0, jwt_1.verifyRefreshToken)(newPair.refreshToken).jti;
    await prisma_1.prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date(), replacedByTokenId: newJti },
    });
    return newPair;
}
async function revokeRefreshToken(rawToken) {
    const tokenHash = hashRefreshToken(rawToken);
    await prisma_1.prisma.refreshToken
        .updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
    })
        .catch(() => undefined);
}
