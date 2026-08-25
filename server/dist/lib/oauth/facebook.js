"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isFacebookOAuthConfigured = isFacebookOAuthConfigured;
exports.buildFacebookAuthorizationUrl = buildFacebookAuthorizationUrl;
exports.exchangeFacebookCode = exchangeFacebookCode;
const env_1 = require("../env");
const GRAPH_VERSION = "v19.0";
const AUTHORIZATION_ENDPOINT = `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`;
const TOKEN_ENDPOINT = `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`;
const PROFILE_ENDPOINT = `https://graph.facebook.com/${GRAPH_VERSION}/me`;
function isFacebookOAuthConfigured() {
    return Boolean(env_1.env.FACEBOOK_APP_ID && env_1.env.FACEBOOK_APP_SECRET && env_1.env.FACEBOOK_CALLBACK_URL);
}
function buildFacebookAuthorizationUrl(state) {
    const params = new URLSearchParams({
        client_id: env_1.env.FACEBOOK_APP_ID,
        redirect_uri: env_1.env.FACEBOOK_CALLBACK_URL,
        state,
        scope: "email,public_profile",
    });
    return `${AUTHORIZATION_ENDPOINT}?${params.toString()}`;
}
async function exchangeFacebookCode(code) {
    const tokenUrl = new URL(TOKEN_ENDPOINT);
    tokenUrl.search = new URLSearchParams({
        client_id: env_1.env.FACEBOOK_APP_ID,
        client_secret: env_1.env.FACEBOOK_APP_SECRET,
        redirect_uri: env_1.env.FACEBOOK_CALLBACK_URL,
        code,
    }).toString();
    const tokenRes = await fetch(tokenUrl);
    if (!tokenRes.ok) {
        throw new Error("Facebook token exchange failed");
    }
    const tokenBody = (await tokenRes.json());
    const profileUrl = new URL(PROFILE_ENDPOINT);
    profileUrl.search = new URLSearchParams({
        fields: "id,name,email,picture.type(large)",
        access_token: tokenBody.access_token,
    }).toString();
    const profileRes = await fetch(profileUrl);
    if (!profileRes.ok) {
        throw new Error("Facebook profile request failed");
    }
    const profile = (await profileRes.json());
    const avatarUrl = profile.picture?.data?.is_silhouette === false ? profile.picture.data.url : undefined;
    return {
        providerAccountId: profile.id,
        email: profile.email ?? null,
        fullName: profile.name ?? "Facebook User",
        avatarUrl,
    };
}
