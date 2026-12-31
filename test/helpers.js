import { readFileSync } from "node:fs";
import { createDomainTools } from "../src/lib/domains.js";
import { createNet } from "../src/lib/net.js";

export const domains = createDomainTools(
  JSON.parse(readFileSync(new URL("../src/data/public-suffixes.json", import.meta.url), "utf8")),
);

/** Fake network: maps a URL to { status, body, finalUrl }. Unlisted URLs fail the test. */
export function fakeNet(routes) {
  const saved = {};
  const calls = [];
  const net = createNet({
    store: { get: async (k) => ({ [k]: saved[k] }), set: async (o) => void Object.assign(saved, o) },
    fetch: async (url) => {
      calls.push(url);
      const route = routes[url];
      if (!route) throw new Error(`Unexpected request: ${url}`);
      const { status = 200, body = "", finalUrl = url } = route;
      const text = typeof body === "string" ? body : JSON.stringify(body);
      return { status, ok: status < 300, url: finalUrl, text: async () => text, json: async () => JSON.parse(text) };
    },
  });
  return { net, calls };
}
