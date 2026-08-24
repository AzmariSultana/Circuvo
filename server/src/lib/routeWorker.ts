import { parentPort, workerData } from "node:worker_threads";
import { optimizeRoute } from "./routeOptimization";

if (!parentPort) {
  throw new Error("This file must be run as a worker thread.");
}

try {
  const result = optimizeRoute(workerData.stops, workerData.matrix);
  parentPort.postMessage({ success: true, result });
} catch (error) {
  parentPort.postMessage({ success: false, error: error instanceof Error ? error.message : String(error) });
}
