// Places to look further. Pivot only builds the links, and nothing is sent until someone opens one.
// `item` is what the site will see.
const q = encodeURIComponent;
const site = (i) => i.domain ?? i.value;
const search = (text) => `https://www.google.com/search?q=${q(`"${text}"`)}`;

const reputation = (i) => ({
  name: "VirusTotal",
  finds: "Whether security companies have flagged it",
  url: `https://www.virustotal.com/gui/${i.type === "ip" ? "ip-address" : "domain"}/${q(site(i))}`,
  item: site(i),
});
const scans = (i) => ({
  name: "urlscan.io",
  finds: "Screenshots and past scans, without opening the site yourself",
  url: `https://urlscan.io/${i.type === "ip" ? "ip" : "domain"}/${q(site(i))}`,
  item: site(i),
});
const archive = (i) => ({
  name: "Wayback Machine",
  finds: "What the site looked like before",
  url: `https://web.archive.org/web/*/${site(i)}`,
  item: site(i),
});
const registry = (i) => ({
  name: "ICANN Lookup",
  finds: "The full registration record",
  url: `https://lookup.icann.org/en/lookup?name=${q(i.registrable)}`,
  item: i.registrable,
});
const web = (i) => ({
  name: "Web search",
  finds: "Where else this exact text appears",
  url: search(i.value),
  item: i.value,
});

export const SEARCHES = {
  domain: [scans, reputation, archive, registry, web],
  email: [web, reputation, registry],
  ip: [reputation, scans, web],
};
