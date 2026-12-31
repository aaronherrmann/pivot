// Loads the data that ships with Pivot. Used by the background worker and the side panel.
import { createDomainTools } from "./domains.js";
import { createNet } from "./net.js";
import { createNetworks } from "./networks.js";

async function load(path) {
  const response = await fetch(chrome.runtime.getURL(`src/data/${path}`));
  if (!path.endsWith(".gz")) return response;
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip")));
}

/** Everything a source needs to do its work. See docs/adding-a-source.md. */
export async function createContext() {
  const [suffixes, blocks, owners, throwaway] = await Promise.all([
    load("public-suffixes.json").then((r) => r.json()),
    load("networks.bin.gz").then((r) => r.arrayBuffer()),
    load("networks.json.gz").then((r) => r.json()),
    load("throwaway-email.txt").then((r) => r.text()),
  ]);
  return {
    domains: createDomainTools(suffixes),
    networks: createNetworks(blocks, owners),
    throwawayEmail: new Set(throwaway.split("\n").filter(Boolean)),
    net: createNet({ fetch: (...args) => fetch(...args), store: chrome.storage.local, session: chrome.storage.session }),
  };
}
