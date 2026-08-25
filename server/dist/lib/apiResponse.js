"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendData = sendData;
exports.sendError = sendError;
function sendData(res, status, data) {
    return res.status(status).json({ data });
}
function sendError(res, status, code, message) {
    return res.status(status).json({ error: { code, message } });
}
