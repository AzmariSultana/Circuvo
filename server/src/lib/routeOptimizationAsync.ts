import { Worker } from "node:worker_threads";
import path from "node:path";
import type { OptimizedStop, RouteStopCandidate } from "./routeOptimization";
import type { RoutingMatrix } from "./osrmClient";

export function optimizeRouteAsync(stops: RouteStopCandidate[], matrix: RoutingMatrix): Promise<OptimizedStop[]> {
  return new Promise((resolve, reject) => {
    // In development with `tsx`, we must use .ts and the tsx loader.
    // In production with compiled code, we use .js.
    const isTsNode = process.env.NODE_ENV !== "production";
    const extension = isTsNode ? "ts" : "js";
    const workerPath = path.resolve(__dirname, `./routeWorker.${extension}`);
    
    const worker = new Worker(workerPath, {
      workerData: { stops, matrix },
      // Pass the tsx loader to the worker if running in development
      execArgv: isTsNode ? ["--import", "tsx"] : [],
    });

    worker.on("message", (msg) => {
      if (msg.success) {
        resolve(msg.result);
      } else {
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
