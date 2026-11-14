#!/usr/bin/env node
/**
 * Dependency-free load test for Circuvo's public, read-heavy endpoints.
 *
 *   node scripts/loadtest.mjs [baseUrl] [concurrency] [seconds]
 *   node scripts/loadtest.mjs https://api.staging.example 50 60
 *
 * Reports requests/second, latency percentiles and status codes per endpoint.
 * 429s mean the rate limiter is doing its job (all traffic comes from one IP);
 * for a capacity number, run it from several machines or raise the limits on staging.
 * Never point it at production without warning the team.
 */
const base = (process.argv[2] ?? "http://localhost:4000").replace(/\/$/, "");
const concurrency = Number(process.argv[3] ?? 20);
const seconds = Number(process.argv[4] ?? 20);

const endpoints = ["/health", "/health/ready", "/api/v1/landing/stats", "/api/v1/landing/market-prices", "/api/v1/catalog"];
const stats = new Map(endpoints.map((e) => [e, { latencies: [], codes: {}, errors: 0 }]));
const deadline = Date.now() + seconds * 1000;
let i = 0;

async function worker() {
  while (Date.now() < deadline) {
    const path = endpoints[i++ % endpoints.length];
    const s = stats.get(path);
    const t0 = performance.now();
    try {
      const res = await fetch(base + path, { headers: { accept: "application/json" } });
      await res.arrayBuffer();
      s.latencies.push(performance.now() - t0);
      s.codes[res.status] = (s.codes[res.status] ?? 0) + 1;
    } catch {
      s.errors += 1;
    }
  }
}

const pct = (arr, p) => (arr.length ? arr[Math.min(arr.length - 1, Math.floor((p / 100) * arr.length))] : 0);
const started = Date.now();
await Promise.all(Array.from({ length: concurrency }, worker));
const elapsed = (Date.now() - started) / 1000;

console.log(`\n${base}  ·  ${concurrency} concurrent  ·  ${elapsed.toFixed(1)} s\n`);
let total = 0;
for (const [path, s] of stats) {
  const sorted = s.latencies.sort((a, b) => a - b);
  total += sorted.length;
  console.log(
    `${path.padEnd(34)} ${String(sorted.length).padStart(6)} req  ` +
      `p50 ${pct(sorted, 50).toFixed(0).padStart(5)} ms  p95 ${pct(sorted, 95).toFixed(0).padStart(5)} ms  p99 ${pct(sorted, 99).toFixed(0).padStart(5)} ms  ` +
      `codes ${JSON.stringify(s.codes)}${s.errors ? `  errors ${s.errors}` : ""}`,
  );
}
console.log(`\nthroughput ≈ ${(total / elapsed).toFixed(0)} req/s\n`);
