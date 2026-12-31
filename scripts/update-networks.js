// Rebuilds src/data/networks.bin.gz and networks.json.gz, which say who runs every address block.
//
//   curl -LO https://github.com/ipverse/as-ip-blocks/releases/latest/download/as-ip-blocks.tar.gz
//   mkdir blocks && tar xzf as-ip-blocks.tar.gz -C blocks
//   node scripts/update-networks.js blocks/as 2026-12-31
//
// The data is public domain (CC0). src/lib/networks.js describes the output format.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { ipv4ToNumber, ipv6ToNumber } from "../src/lib/ip.js";

const [dir, date] = process.argv.slice(2);
if (!dir || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) throw new Error("Usage: update-networks.js <as folder> <date>");

const CATEGORIES = ["isp", "hosting", "business", "education_research", "government_admin"];
const owners = []; // [asn, name, category index or -1]
const v4 = [];
const v6 = [];

for (const folder of (await readdir(dir)).sort((a, b) => a - b)) {
  const { asn, metadata, prefixes } = JSON.parse(await readFile(join(dir, folder, "aggregated.json"), "utf8"));
  const owner = owners.push([
    asn,
    (metadata.description || metadata.handle || `network ${asn}`).slice(0, 80),
    CATEGORIES.indexOf(metadata.category),
  ]) - 1;
  const read = (list, out, toNumber, bits) => {
    for (const prefix of list ?? []) {
      const [ip, length] = prefix.split("/");
      if (+length > bits) continue; // Networks smaller than an IPv6 /48 aren't routed publicly.
      const start = toNumber(ip);
      out.push({ start, end: start + 2 ** (bits - length), owner });
    }
  };
  read(prefixes.ipv4, v4, ipv4ToNumber, 32);
  read(prefixes.ipv6, v6, ipv6ToNumber, 48);
}
if (owners.length < 50_000 || v4.length < 200_000) throw new Error("The data looks incomplete");

// Turns nested blocks into a flat list of "from here on, the owner is X". The smallest block wins.
function flatten(blocks) {
  blocks.sort((a, b) => a.start - b.start || b.end - a.end);
  const out = [];
  const mark = (at, owner) => {
    if (out.at(-1)?.[0] === at) out.pop();
    if (out.at(-1)?.[1] !== owner) out.push([at, owner]);
  };
  const open = [];
  const closeUntil = (limit) => {
    while (open.length && open.at(-1).end <= limit) {
      const { end } = open.pop();
      while (open.length && open.at(-1).end <= end) open.pop();
      mark(end, open.at(-1)?.owner ?? -1);
    }
  };
  for (const block of blocks) {
    closeUntil(block.start);
    open.push(block);
    mark(block.start, block.owner);
  }
  closeUntil(Infinity);
  return out;
}

function pack(list) {
  const starts = new Float64Array(list.length);
  const ids = new Int32Array(list.length);
  list.forEach(([start, owner], i) => {
    starts[i] = start - (i ? list[i - 1][0] : 0); // Differences compress much better.
    ids[i] = owner;
  });
  return [starts, ids].map((a) => Buffer.from(a.buffer));
}

const flat4 = flatten(v4);
const flat6 = flatten(v6);
const header = Buffer.from(new Float64Array([flat4.length, flat6.length]).buffer);
const out = new URL("../src/data/", import.meta.url);
await writeFile(new URL("networks.bin.gz", out), gzipSync(Buffer.concat([header, ...pack(flat4), ...pack(flat6)]), { level: 9 }));
await writeFile(new URL("networks.json.gz", out), gzipSync(JSON.stringify({ date, categories: CATEGORIES, owners }), { level: 9 }));
console.log(`${owners.length} networks, ${flat4.length} IPv4 and ${flat6.length} IPv6 ranges`);
