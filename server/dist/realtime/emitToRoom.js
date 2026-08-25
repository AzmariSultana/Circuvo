"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emitToRoom = emitToRoom;
const socket_1 = require("./socket");
function emitToRoom(pickupRequestId, event, payload) {
    const emitter = (0, socket_1.getIO)().to((0, socket_1.pickupRoomName)(pickupRequestId));
    emitter.emit(event, payload);
}
