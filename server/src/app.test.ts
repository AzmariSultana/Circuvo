import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import type { Server } from "node:http";
// Importing the app registers every route, so an invalid route path fails here
// instead of crashing the server at startup.
import { app } from "./app";

let server: Server;
let base: string;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

test("app boots and answers the health check", async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
});

test("city routes exist for households and collectors only", async () => {
  const patch = (kind: string) => fetch(`${base}/api/v1/admin/${kind}/abc/city`, { method: "PATCH" });
  assert.equal((await patch("households")).status, 401);
  assert.equal((await patch("collectors")).status, 401);
  assert.equal((await patch("dealers")).status, 404);
});
