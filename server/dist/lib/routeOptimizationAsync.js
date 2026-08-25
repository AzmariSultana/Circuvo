"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.optimizeRouteAsync = optimizeRouteAsync;
const node_worker_threads_1 = require("node:worker_threads");
const node_path_1 = __importDefault(require("node:path"));
function optimizeRouteAsync(stops, matrix) {
    return new Promise((resolve, reject) => {
        // In development with `tsx`, we must use .ts and the tsx loader.
        // In production with compiled code, we use .js.
        const isTsNode = process.env.NODE_ENV !== "production";
        const extension = isTsNode ? "ts" : "js";
        const workerPath = node_path_1.default.resolve(__dirname, `./routeWorker.${extension}`);
        const worker = new node_worker_threads_1.Worker(workerPath, {
            workerData: { stops, matrix },
            // Pass the tsx loader to the worker if running in development
            execArgv: isTsNode ? ["--import", "tsx"] : [],
        });
        worker.on("message", (msg) => {
            if (msg.success) {
                resolve(msg.result);
            }
            else {
                reject(new Error(msg.error));
            }
        });
        worker.on("error", reject);
        worker.on("exit", (code) => {
            if (code !== 0) {
                reject(new Error(`Worker stopped with exit code ${code}`));
            }
        });
    });
}
