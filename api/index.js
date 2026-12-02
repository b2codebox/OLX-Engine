/*
  Vercel entry point.

  The whole application already lives in src/worker.js as one fetch handler:
  a URL and a Request in, a Response out. Vercel's Node runtime speaks plain
  Node request/response, so this file only translates between the two. No search
  or analysis logic is duplicated here, which is what keeps the two deployments
  from drifting apart.

  Why a different host: the app calls olx.ro on every search, and the preview
  runtime used during development has no outbound network at all — live listings
  could never be fetched there. Vercel functions do have network access.

  Static files are served by Vercel itself (outputDirectory in vercel.json), so
  this function is only reached for /api/*.
*/

import { createRequire } from "node:module";
import worker from "../src/worker.js";

// Keeps Node from tree-shaking the CJS interop away in some bundlers.
createRequire(import.meta.url);

/** Turn a Vercel function request into a standard Request. */
function toRequest(req) {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const url = new URL(req.url || "/", `${proto}://${host}`);

  // Some runtimes hand over a parsed query, others only the path.
  if (!url.search && req.query) {
    for (const [key, value] of Object.entries(req.query)) {
      if (value == null) continue;
      if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, String(v)));
      else url.searchParams.set(key, String(value));
    }
  }

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers || {})) {
    if (value == null) continue;
    if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
    else headers.set(key, String(value));
  }

  const method = req.method || "GET";
  const hasBody = method !== "GET" && method !== "HEAD";
  return new Request(url, { method, headers, body: hasBody ? req : undefined });
}

/** A Response body as text or bytes, whichever the runtime exposes. */
async function bodyOf(res) {
  if (typeof res.arrayBuffer === "function") return Buffer.from(await res.arrayBuffer());
  if (typeof res.text === "function") return await res.text();
  if (typeof res.json === "function") return JSON.stringify(await res.json());
  return "";
}

/**
 * The worker's last line is `env.ASSETS.fetch(request)`. Static files never
 * reach this function on Vercel, so the binding answers 404 rather than letting
 * the request blow up.
 */
const env = {
  ASSETS: {
    fetch: () =>
      new Response("Not found", {
        status: 404,
        headers: { "content-type": "text/plain; charset=utf-8" },
      }),
  },
};

export default async function handler(req, res) {
  try {
    const response = await worker.fetch(toRequest(req), env, {});
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      // Set by the platform; copying them would conflict with its own values.
      if (key === "content-encoding" || key === "content-length" || key === "transfer-encoding") {
        return;
      }
      res.setHeader(key, value);
    });
    res.end(await bodyOf(response));
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ ok: false, error: String((err && err.message) || err) }));
  }
}
