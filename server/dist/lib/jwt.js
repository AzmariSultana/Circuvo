"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signAccessToken = signAccessToken;
exports.verifyAccessToken = verifyAccessToken;
exports.signRefreshToken = signRefreshToken;
exports.verifyRefreshToken = verifyRefreshToken;
exports.decodeExpiry = decodeExpiry;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("./env");
const JWT_ALGORITHM = "HS256";
function signAccessToken(payload) {
    return jsonwebtoken_1.default.sign(payload, env_1.env.JWT_ACCESS_SECRET, {
        algorithm: JWT_ALGORITHM,
        expiresIn: env_1.env.JWT_ACCESS_EXPIRES_IN,
    });
}
function verifyAccessToken(token) {
    return jsonwebtoken_1.default.verify(token, env_1.env.JWT_ACCESS_SECRET, {
        algorithms: [JWT_ALGORITHM],
    });
}
function signRefreshToken(payload) {
    return jsonwebtoken_1.default.sign(payload, env_1.env.JWT_REFRESH_SECRET, {
        algorithm: JWT_ALGORITHM,
        expiresIn: env_1.env.JWT_REFRESH_EXPIRES_IN,
    });
}
function verifyRefreshToken(token) {
    return jsonwebtoken_1.default.verify(token, env_1.env.JWT_REFRESH_SECRET, {
        algorithms: [JWT_ALGORITHM],
    });
}
function decodeExpiry(token) {
    const decoded = jsonwebtoken_1.default.decode(token);
    if (!decoded?.exp) {
        throw new Error("Token has no exp claim");
    }
    return new Date(decoded.exp * 1000);
}
