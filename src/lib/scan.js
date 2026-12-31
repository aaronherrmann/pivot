// Looks through the text of a page and says which items deserve a second look.
// Uses only sources marked `local`, so nothing on the page is sent anywhere.
// ages.js holds the one exception, which stays off until the person turns it on.
import { locate } from "./detect.js";
import { warningSigns } from "./combine.js";
import { isUnder } from "./domains.js";
import { ipv4ToNumber, ipv6Groups } from "./ip.js";
import { BRANDS, EMAIL_PROVIDERS, PUBLISHING_SERVICES, SAME_INBOX, SHORTENERS } from "../data/services.js";
import { inboxOf } from "./patterns.js";
import { sources } from "../sources/index.js";

const localSources = sources.filter((s) => s.local);

/**
 * What connects this item to others on the same page. Items with the same key are connected,
 * and `member` is what makes two of them different.
 */
function connections(indicator, results) {
  const member = indicator.value.toLowerCase();
  if (indicator.type === "ip") {
    const network =
      indicator.version === 4
        ? Math.floor(ipv4ToNumber(indicator.value) / 256)
        : ipv6Groups(indicator.value).slice(0, 4).join(":");
    return [{ kind: "network", key: `network:${network}`, member }];
  }
  if (indicator.type === "email") {
    const out = [];
    if (SAME_INBOX.has(indicator.domain)) out.push({ kind: "inbox", key: `inbox:${inboxOf(indicator.value)}`, member });
    if (!EMAIL_PROVIDERS.has(indicator.domain)) out.push({ kind: "domain", key: `domain:${indicator.registrable}`, member });
    return out;
  }
  const name = results.find((r) => r?.service)?.service;
  return name ? [{ kind: "service", key: `service:${name}`, name, member: indicator.value + indicator.path }] : [];
}

const WELL_KNOWN = [
  ...EMAIL_PROVIDERS.keys(),
  ...PUBLISHING_SERVICES.map((s) => s.domain),
  ...SHORTENERS,
  ...[...BRANDS.values()].flatMap(([, official]) => official),
];

/** The registered domain whose age would tell us something, or null for well-known services. */
function domainToCheck(indicator, { domains }) {
  const host = indicator.domain ?? indicator.value;
  if (!indicator.registrable || domains.sharedSuffix(host)) return null;
  return WELL_KNOWN.some((known) => isUnder(known, indicator.registrable)) ? null : indicator.registrable;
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
    signs: warningSigns(results).length,
    domains: [domainToCheck(indicator, context)].filter(Boolean),
    connections: connections(indicator, results),
    shared: results.some((r) => r?.quiet), // Many ordinary people have this in common.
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

  /** One item for each place on the page. If a link wraps another address, show whichever stands out. */
  async function lookThrough({ indicator, inner }) {
    const outer = await look(indicator);
    const wrapped = await Promise.all(inner.filter((i) => !i.reserved).map(look));
    if (!wrapped.length) return outer;
    const main = wrapped.find((item) => item.reasons.length) ?? outer;
    const note = main === outer ? `Passes people on to ${wrapped.at(-1).value}` : `Wrapped inside a link to ${outer.value}`;
    const rest = [outer, ...wrapped].filter((item) => item !== main);
    return {
      ...main,
      text: [main, ...rest].map((item) => item.text).join(" "),
      background: [note, ...main.background],
      domains: [...new Set([main, ...rest].flatMap((item) => item.domains))],
    };
  }

  return {
    /** @returns one list of { start, end, item } for each text */
    texts: (texts) =>
      Promise.all(
        texts.map((text) =>
          Promise.all(
            locate(text, context.domains, { strict: true })
              .filter(({ indicator }) => !indicator.reserved)
              .map(async (found) => ({ start: found.start, end: found.end, item: await lookThrough(found) })),
          ),
        ),
      ),
    /** @returns for each link, the item that stands out, or else the first, or null */
    links: (links) =>
      Promise.all(
        links.map(async (link) => {
          // An email link can name several people.
          const text = link.startsWith("mailto:") ? link.replaceAll("%40", "@").replaceAll("%2C", ",") : link;
          const places = locate(text, context.domains).filter(({ indicator }) => !indicator.reserved);
          const items = await Promise.all(places.map(lookThrough));
          return items.find((item) => item.reasons.length) ?? items[0] ?? null;
        }),
      ),
  };
}
