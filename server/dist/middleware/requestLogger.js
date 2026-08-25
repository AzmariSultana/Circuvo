"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestLogger = void 0;
const node_crypto_1 = require("node:crypto");
const pino_http_1 = __importDefault(require("pino-http"));
const logger_1 = require("../lib/logger");
exports.requestLogger = (0, pino_http_1.default)({
    logger: logger_1.logger,
    genReqId: (req, res) => {
        const existing = req.headers["x-request-id"];
        const id = (Array.isArray(existing) ? existing[0] : existing) ?? (0, node_crypto_1.randomUUID)();
        res.setHeader("x-request-id", id);
        return id;
    },
    autoLogging: {
        ignore: (req) => req.url === "/health" || req.url === "/favicon.ico" || req.url === "/",
    },
    customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500)
            return "error";
        if (res.statusCode >= 400)
            return "warn";
        return "info";
    },
    serializers: {
        req: (req) => ({
            id: req.id,
            method: req.method,
            url: req.url,
            remoteAddress: req.remoteAddress,
        }),
        res: (res) => ({
            statusCode: res.statusCode,
        }),
    },
});
