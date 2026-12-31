import { readFileSync } from "node:fs";
import { createDomainTools } from "../src/lib/domains.js";
import { gunzipSync } from "node:zlib";
import { createNet } from "../src/lib/net.js";
import { createNetworks } from "../src/lib/networks.js";

export const domains = createDomainTools(
  JSON.parse(readFileSync(new URL("../src/data/public-suffixes.json", import.meta.url), "utf8")),
);

const data = (name) => readFileSync(new URL(`../src/data/${name}`, import.meta.url));
const blocks = gunzipSync(data("networks.bin.gz"));
export const networks = createNetworks(
  blocks.buffer.slice(blocks.byteOffset, blocks.byteOffset + blocks.length),
  JSON.parse(gunzipSync(data("networks.json.gz"))),
);
export const throwawayEmail = new Set(data("throwaway-email.txt").toString().split("\n").filter(Boolean));

/** Fake network: maps a URL to { status, body, finalUrl }. Unlisted URLs fail the test. */
export function fakeNet(routes) {
  const saved = {};
  const calls = [];
  const answers = {};
  const net = createNet({
    session: { get: async (k) => ({ [k]: answers[k] }), set: async (o) => void Object.assign(answers, o) },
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
