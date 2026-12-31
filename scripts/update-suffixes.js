// Refreshes src/data/public-suffixes.json. Run with: npm run update-suffixes
import { writeFile } from "node:fs/promises";
import { domainToASCII } from "node:url";

const SOURCE = "https://raw.githubusercontent.com/publicsuffix/list/main/public_suffix_list.dat";

// Accepts a local copy as an argument, for machines that can't reach the source directly.
const file = process.argv[2];
const text = file
  ? await (await import("node:fs/promises")).readFile(file, "utf8")
  : await (await fetch(SOURCE)).text();

const out = { license: "Derived from the Public Suffix List, MPL-2.0. https://publicsuffix.org/list/", icann: [], private: [] };
let section = null;
for (const line of text.split("\n").map((l) => l.trim())) {
  if (line.includes("BEGIN ICANN")) section = out.icann;
  else if (line.includes("BEGIN PRIVATE")) section = out.private;
  else if (line && !line.startsWith("//")) {
    const [, prefix, name] = line.match(/^(!|\*\.)?(.+)$/);
    section.push((prefix ?? "") + domainToASCII(name));
  }
}
if (out.icann.length < 5000 || out.private.length < 1000) throw new Error("The list looks incomplete");
await writeFile(new URL("../src/data/public-suffixes.json", import.meta.url), JSON.stringify(out));
console.log(`${out.icann.length} registry endings, ${out.private.length} shared services`);
