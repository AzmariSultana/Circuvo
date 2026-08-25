"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMessagesQuerySchema = void 0;
const zod_1 = require("zod");
exports.getMessagesQuerySchema = zod_1.z.object({
    limit: zod_1.z.coerce.number().min(1).max(100).default(50),
    cursor: zod_1.z.string().optional(),
});
