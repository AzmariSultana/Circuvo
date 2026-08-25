"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isGoogleOAuthConfigured = isGoogleOAuthConfigured;
exports.buildGoogleAuthorizationUrl = buildGoogleAuthorizationUrl;
exports.exchangeGoogleCode = exchangeGoogleCode;
const env_1 = require("../env");
const AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo";
function isGoogleOAuthConfigured() {
    return Boolean(env_1.env.GOOGLE_CLIENT_ID && env_1.env.GOOGLE_CLIENT_SECRET && env_1.env.GOOGLE_CALLBACK_URL);
}
function buildGoogleAuthorizationUrl(state) {
    const params = new URLSearchParams({
        client_id: env_1.env.GOOGLE_CLIENT_ID,
        redirect_uri: env_1.env.GOOGLE_CALLBACK_URL,
        response_type: "code",
        scope: "openid email profile",
        state,
        prompt: "select_account",
    });
    return `${AUTHORIZATION_ENDPOINT}?${params.toString()}`;
}
async function exchangeGoogleCode(code) {
    const tokenRes = await fetch(TOKEN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            code,
            client_id: env_1.env.GOOGLE_CLIENT_ID,
            client_secret: env_1.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: env_1.env.GOOGLE_CALLBACK_URL,
            grant_type: "authorization_code",
        }),
    });
    if (!tokenRes.ok) {
        throw new Error("Google token exchange failed");
    }
    const tokenBody = (await tokenRes.json());
    const userInfoRes = await fetch(USERINFO_ENDPOINT, {
        headers: { Authorization: `Bearer ${tokenBody.access_token}` },
    });
    if (!userInfoRes.ok) {
        throw new Error("Google userinfo request failed");
    }
    const profile = (await userInfoRes.json());
    return {
        providerAccountId: profile.sub,
        email: profile.email ?? null,
        fullName: profile.name ?? profile.given_name ?? "Google User",
        avatarUrl: profile.picture,
    };
}
