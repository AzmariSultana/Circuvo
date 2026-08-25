"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pickupRoomName = pickupRoomName;
exports.userRoomName = userRoomName;
exports.createSocketServer = createSocketServer;
exports.getIO = getIO;
const socket_io_1 = require("socket.io");
const jwt_1 = require("../lib/jwt");
const cookies_1 = require("../lib/cookies");
const env_1 = require("../lib/env");
const logger_1 = require("../lib/logger");
function pickupRoomName(pickupRequestId) {
    return `pickup:${pickupRequestId}`;
}
function userRoomName(userId) {
    return `user:${userId}`;
}
function parseCookieHeader(header) {
    const cookies = {};
    if (!header)
        return cookies;
    for (const pair of header.split(";")) {
        const separatorIndex = pair.indexOf("=");
        if (separatorIndex === -1)
            continue;
        const name = pair.slice(0, separatorIndex).trim();
        const value = pair.slice(separatorIndex + 1).trim();
        if (!name)
            continue;
        try {
            cookies[name] = decodeURIComponent(value);
        }
        catch {
            cookies[name] = value;
        }
    }
    return cookies;
}
function authenticateSocket(socket, next) {
    const cookies = parseCookieHeader(socket.handshake.headers.cookie);
    const token = cookies[cookies_1.ACCESS_TOKEN_COOKIE];
    if (!token) {
        next(new Error("UNAUTHENTICATED"));
        return;
    }
    try {
        const payload = (0, jwt_1.verifyAccessToken)(token);
        socket.data.user = { id: payload.sub, role: payload.role };
        next();
    }
    catch {
        next(new Error("UNAUTHENTICATED"));
    }
}
let io;
function createSocketServer(httpServer) {
    if (io) {
        throw new Error("createSocketServer() was already called for this process.");
    }
    io = new socket_io_1.Server(httpServer, {
        cors: {
            origin: env_1.env.CLIENT_ORIGIN,
            credentials: true,
        },
    });
    io.use(authenticateSocket);
    io.on("connection", (socket) => {
        logger_1.logger.debug({ userId: socket.data.user.id, role: socket.data.user.role, socketId: socket.id }, "Socket connected");
        // Automatically join the personal user room to receive notifications
        void socket.join(userRoomName(socket.data.user.id));
        socket.on("disconnect", (reason) => {
            logger_1.logger.debug({ userId: socket.data.user.id, socketId: socket.id, reason }, "Socket disconnected");
        });
    });
    return io;
}
function getIO() {
    if (!io) {
        throw new Error("Socket.io server has not been initialized yet — call createSocketServer() first.");
    }
    return io;
}
