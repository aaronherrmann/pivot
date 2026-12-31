// Links to a team's own tools, saved by the reviewer. They stay on the reviewer's computer.
// An address holds a blank for the item, such as https://admin.example.com/signups?ip={ip}

const BLANK = /\{(ip|email|domain)\}/g;
const fill = (address, value) => address.replace(BLANK, (_, kind) => value(kind));

/** @returns {string | null} what's wrong with the link, or null if it's fine */
export function problemWith({ name, address }) {
  if (!name.trim()) return "Give the link a name.";
  if (!address.match(BLANK)) return "Put {ip}, {email} or {domain} where the item goes.";
  if (/\{(?!(ip|email|domain)\})/.test(address)) return "Only {ip}, {email} and {domain} can be filled in.";
  const [a, b] = ["a", "b"].map((letter) => {
    const filled = fill(address, () => letter);
    return URL.canParse(filled) ? new URL(filled) : null;
  });
  if (!a || !/^https?:$/.test(a.protocol)) return "Use a full web address that starts with https:// or http://.";
  // Otherwise the item could decide which site it gets sent to.
  if (a.origin !== b.origin || a.username !== b.username || a.password !== b.password) return "The blank can't be part of the site's name.";
  return null;
}

/** The saved links that fit this item, in the same form as src/data/searches.js. */
export function teamSearches(indicator, links) {
  const values = {
    ip: { ip: indicator.value },
    email: { email: indicator.value, domain: indicator.domain },
    domain: { domain: indicator.value },
  }[indicator.type];
  return links
    .filter((link) => !problemWith(link))
    .map(({ name, address }) => ({ name, address, kinds: [...address.matchAll(BLANK)].map(([, kind]) => kind) }))
    .filter(({ kinds }) => kinds.every((kind) => values[kind]))
    .map(({ name, address, kinds }) => ({
      name,
      finds: `Your team's own tool, at ${new URL(fill(address, () => "a")).host}`,
      url: fill(address, (kind) => encodeURIComponent(values[kind])),
      item: [...new Set(kinds.map((kind) => values[kind]))].join(", "),
    }));
}
