"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_worker_threads_1 = require("node:worker_threads");
const routeOptimization_1 = require("./routeOptimization");
if (!node_worker_threads_1.parentPort) {
    throw new Error("This file must be run as a worker thread.");
}
try {
    const result = (0, routeOptimization_1.optimizeRoute)(node_worker_threads_1.workerData.stops, node_worker_threads_1.workerData.matrix);
    node_worker_threads_1.parentPort.postMessage({ success: true, result });
}
catch (error) {
    node_worker_threads_1.parentPort.postMessage({ success: false, error: error instanceof Error ? error.message : String(error) });
}
