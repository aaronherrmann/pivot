// Finds domains, IP addresses and emails in selected text.
//
// An indicator is one of:
//   { type: "ip",     value, version: 4 | 6, reserved: boolean }
//   { type: "domain", value, registrable, path }
//   { type: "email",  value, domain, registrable }

const MAX = 10;

const URL_RE = /\bhttps?:\/\/[^\s<>"'`]+/gi;
const EMAIL_RE = /[\p{L}\p{N}._%+'-]+@((?:[\p{L}\p{N}-]+\.)+[\p{L}\p{N}-]{2,})/gu;
const IPV6_RE = /(?<![\w:.])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?:(?:\.\d{1,3}){3})?(?![\w:])/gi;
const IPV4_RE = /(?<![\w.])\d{1,3}(?:\.\d{1,3}){3}(?![\w]|\.\d)/g;
const HOST_RE = /(?<![\p{L}\p{N}@._-])((?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+[\p{L}\p{N}-]{2,})(?::\d+)?(\/[^\s<>"'`]*)?/gu;

const DEFANGED_RE =
  /\bhxxp(?=s?\b)|\[:\/\/\]|\[:\]|[[({]\s*(?:\.|dot)\s*[\])}]|[[({]\s*(?:@|at)\s*[\])}]/gi;

/**
 * People often share links in a "defanged" form such as hxxp://bad[.]com so nobody clicks them.
 * Returns the repaired text, and a function from a position in it to a position in the original.
 */
export function refang(original) {
  const shifts = []; // [position in the repaired text, how far the original is ahead from there on]
  let shift = 0;
  const text = original.replace(DEFANGED_RE, (match, offset) => {
    const plain = /^hxxp$/i.test(match) ? "http" : match === "[://]" ? "://" : match === "[:]" ? ":" : /@|at/i.test(match) ? "@" : ".";
    const end = offset - shift + plain.length;
    shift += match.length - plain.length;
    shifts.push([end, shift]);
    return plain;
  });
  const toOriginal = (position) => position + (shifts.findLast(([from]) => from <= position)?.[1] ?? 0);
  return { text, toOriginal };
}

// Real domain endings that are far more often file names when they appear in ordinary text.
const FILE_ENDINGS = new Set(["md", "rs", "sh", "py", "pl", "ps", "so", "zip", "mov", "cc", "js", "ai"]);

/** In running text, "README.md" and "end.Next" are probably not domains. */
function looksAccidental(match) {
  if (match.includes("/") || /^www\./i.test(match)) return false;
  const ending = match.split(":")[0].split(".").at(-1);
  return FILE_ENDINGS.has(ending.toLowerCase()) || (/^\p{Lu}\p{Ll}/u.test(ending));
}

function parseUrl(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function ipv4Reserved(ip) {
  const [a, b, c] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  );
}

// Public IPv6 addresses all sit in 2000::/3. 2001:db8::/32 inside it is for documentation.
const ipv6Reserved = (ip) => !/^[23][0-9a-f]{3}:/.test(ip) || ip.startsWith("2001:db8:");

function toIp(raw) {
  if (raw.includes(":")) {
    const host = parseUrl(`http://[${raw}]/`)?.hostname;
    if (!host) return null;
    const value = host.slice(1, -1);
    return { type: "ip", value, version: 6, reserved: ipv6Reserved(value) };
  }
  if (!raw.split(".").every((part) => Number(part) <= 255 && String(Number(part)) === part)) return null;
  return { type: "ip", value: raw, version: 4, reserved: ipv4Reserved(raw) };
}

function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Addresses wrapped inside another one, as in https://example.com/redirect?url=https%3A%2F%2Fexample.net */
function wrappedUrls(url) {
  const found = [];
  let rest = url.replace(/^https?:\/\//i, "");
  // Each layer of wrapping encodes the address inside it again.
  for (let layer = 0; layer < 3; layer++) {
    found.push(...rest.split(/(?=https?:\/\/)/i).filter((part) => /^https?:\/\//i.test(part)));
    rest = decode(rest);
  }
  return [...new Set(found.map((part) => part.replace(/[&"'<>\s].*$/s, "")))];
}

/**
 * Every indicator in the text with its position, in order. Repeats are included.
 * `inner` lists other addresses wrapped inside a link, which is where it really leads.
 * Pass { strict: true } for text nobody selected, to skip likely file names and typos.
 * @returns {{start: number, end: number, indicator: object, inner: object[]}[]}
 */
export function locate(input, domains, { strict = false } = {}) {
  const { text: repaired, toOriginal } = refang(input);
  let text = repaired;
  const found = [];

  // Blank out each match so that, say, the domain in an email isn't reported a second time.
  const consume = (re, handler) => {
    text = text.replace(re, (...args) => {
      const groups = typeof args.at(-1) === "object" ? args.slice(0, -1) : args;
      const index = groups.at(-2);
      const match = args[0].replace(/[.,;:!?)\]}]+$/, "");
      const indicator = handler(match, ...groups.slice(1, -2));
      if (indicator) {
        const inner = indicator.type === "email" ? [] : wrappedUrls(match).map(fromUrl).filter((i) => i && !sameSite(i, indicator));
        found.push({ start: toOriginal(index), end: toOriginal(index + match.length - 1) + 1, indicator, inner });
      }
      return " ".repeat(args[0].length);
    });
  };

  const toDomain = (rawHost, path) => {
    const host = parseUrl(`http://${rawHost}/`)?.hostname.replace(/\.$/, "");
    const registrable = host && domains.registrable(host);
    return registrable ? { type: "domain", value: host, registrable, path } : null;
  };

  const sameSite = (a, b) => (a.registrable ?? a.value) === (b.registrable ?? b.value);
  const fromUrl = (address) => {
    const url = parseUrl(address);
    if (!url) return null;
    const host = url.hostname;
    if (host.startsWith("[")) return toIp(host.slice(1, -1));
    if (/^\d+(\.\d+){3}$/.test(host)) return toIp(host);
    return toDomain(host, url.pathname);
  };

  consume(URL_RE, fromUrl);
  consume(EMAIL_RE, (match, rawDomain) => {
    const domain = toDomain(rawDomain, "/");
    if (!domain) return null;
    const local = match.slice(0, match.lastIndexOf("@"));
    return { type: "email", value: `${local}@${domain.value}`, domain: domain.value, registrable: domain.registrable };
  });
  consume(IPV6_RE, toIp);
  consume(IPV4_RE, toIp);
  consume(HOST_RE, (match, host, path) =>
    strict && looksAccidental(match) ? null : toDomain(host, path || "/"),
  );
  return found.sort((a, b) => a.start - b.start);
}

/** The unique indicators in text someone selected or typed. */
export function detect(input, domains) {
  const unique = new Map();
  for (const { indicator, inner } of locate(input, domains)) {
    for (const each of [indicator, ...inner]) {
      const key = `${each.type}:${each.value}`;
      if (!unique.has(key)) unique.set(key, each);
    }
  }
  return [...unique.values()].slice(0, MAX);
}
