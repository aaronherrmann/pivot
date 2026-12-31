// Looks through the text of a page and says which items deserve a second look.
// Uses only sources marked `local`, so nothing on the page is ever sent anywhere.
import { locate } from "./detect.js";
import { ipv4ToNumber, ipv6Groups } from "./ip.js";
import { EMAIL_PROVIDERS, SAME_INBOX } from "../data/services.js";
import { sources } from "../sources/index.js";

const localSources = sources.filter((s) => s.local);

/** What connects this item to others on the same page. */
function connections(indicator) {
  if (indicator.type === "ip") {
    if (indicator.reserved) return [];
    const network =
      indicator.version === 4
        ? Math.floor(ipv4ToNumber(indicator.value) / 256)
        : ipv6Groups(indicator.value).slice(0, 4).join(":");
    return [{ kind: "network", key: `network:${network}` }];
  }
  if (indicator.type === "email") {
    const out = [];
    const rules = SAME_INBOX.get(indicator.domain);
    if (rules) {
      let local = indicator.value.slice(0, indicator.value.lastIndexOf("@")).toLowerCase().split("+")[0];
      if (rules.ignoresDots) local = local.replaceAll(".", "");
      out.push({ kind: "inbox", key: `inbox:${local}@${rules.domain}` });
    }
    if (!EMAIL_PROVIDERS.has(indicator.domain)) out.push({ kind: "domain", key: `domain:${indicator.registrable}` });
    return out;
  }
  return [];
}

async function glance(indicator, context) {
  const results = await Promise.all(
    localSources
      .filter((s) => s.applies(indicator))
      .map((s) => Promise.resolve(s.lookup(indicator, context)).catch(() => null)),
  );
  const stands = (r) => r.level === "notable" && !r.quiet;
  const shown = results.filter((r) => r?.level === "notable" || r?.level === "context");
  return {
    type: indicator.type,
    value: indicator.value,
    text: indicator.type === "domain" ? indicator.value + indicator.path : indicator.value,
    reasons: shown.filter(stands).map((r) => r.headline),
    background: shown.filter((r) => !stands(r)).map((r) => r.headline),
    connections: connections(indicator),
  };
}

export function createScanner(context) {
  const remembered = new Map();
  const look = (indicator) => {
    // The path matters because it tells a form on docs.google.com from a document.
    const key = `${indicator.type}:${indicator.value}:${indicator.path ?? ""}`;
    if (!remembered.has(key)) {
      if (remembered.size > 5000) remembered.clear();
      remembered.set(key, glance(indicator, context));
    }
    return remembered.get(key);
  };

  return {
    /** @returns one list of { start, end, item } for each text */
    texts: (texts) =>
      Promise.all(
        texts.map((text) =>
          Promise.all(
            locate(text, context.domains, { strict: true })
              .filter(({ indicator }) => !indicator.reserved)
              .map(async ({ start, end, indicator }) => ({ start, end, item: await look(indicator) })),
          ),
        ),
      ),
    /** Links are only reported when something stands out. @returns one item or null for each link */
    links: (links) =>
      Promise.all(
        links.map(async (link) => {
          const [first] = locate(link, context.domains);
          if (!first || first.indicator.reserved) return null;
          const item = await look(first.indicator);
          return item.reasons.length ? item : null;
        }),
      ),
  };
}
