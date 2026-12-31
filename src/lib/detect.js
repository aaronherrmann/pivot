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

/** People often share links in a "defanged" form such as hxxp://bad[.]com so nobody clicks them. */
export function refang(text) {
  return text
    .replace(/\bhxxp(s?)\b/gi, "http$1")
    .replace(/\[:\/\/\]/g, "://")
    .replace(/\[:\]/g, ":")
    .replace(/[[({]\s*(?:\.|dot)\s*[\])}]/gi, ".")
    .replace(/[[({]\s*(?:@|at)\s*[\])}]/gi, "@");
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

/** @returns {object[]} unique indicators, in the order they appear */
export function detect(input, domains) {
  let text = refang(input);
  const found = [];

  const add = (index, indicator) => indicator && found.push({ index, indicator });
  // Blank out each match so that, say, the domain in an email isn't reported a second time.
  const consume = (re, handler) => {
    text = text.replace(re, (...args) => {
      const groups = typeof args.at(-1) === "object" ? args.slice(0, -1) : args;
      add(groups.at(-2), handler(...groups.slice(0, -2)));
      return " ".repeat(args[0].length);
    });
  };

  const toDomain = (rawHost, path) => {
    const host = parseUrl(`http://${rawHost}/`)?.hostname.replace(/\.$/, "");
    const registrable = host && domains.registrable(host);
    return registrable ? { type: "domain", value: host, registrable, path } : null;
  };

  consume(URL_RE, (match) => {
    const url = parseUrl(match.replace(/[.,;:!?)\]}]+$/, ""));
    if (!url) return null;
    const host = url.hostname;
    if (host.startsWith("[")) return toIp(host.slice(1, -1));
    if (/^\d+(\.\d+){3}$/.test(host)) return toIp(host);
    return toDomain(host, url.pathname);
  });
  consume(EMAIL_RE, (match, rawDomain) => {
    const domain = toDomain(rawDomain, "/");
    if (!domain) return null;
    const local = match.slice(0, match.lastIndexOf("@"));
    return { type: "email", value: `${local}@${domain.value}`, domain: domain.value, registrable: domain.registrable };
  });
  consume(IPV6_RE, toIp);
  consume(IPV4_RE, toIp);
  consume(HOST_RE, (match, host, path) => toDomain(host, path || "/"));

  const seen = new Set();
  return found
    .sort((a, b) => a.index - b.index)
    .map((f) => f.indicator)
    .filter((i) => {
      const key = `${i.type}:${i.value}`;
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, MAX);
}
