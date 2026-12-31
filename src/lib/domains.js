// Works out which part of a hostname someone actually registered, using the Public Suffix List.

/** @param {{icann: string[], private: string[]}} data */
export function createDomainTools(data) {
  const icann = new Set(data.icann);
  const priv = new Set(data.private);

  function matchSuffix(host, rules) {
    const labels = host.split(".");
    for (let i = 0; i < labels.length; i++) {
      const candidate = labels.slice(i).join(".");
      if (rules.has(`!${candidate}`)) return labels.slice(i + 1).join(".");
      if (rules.has(candidate)) return candidate;
      if (i + 1 < labels.length && rules.has(`*.${labels.slice(i + 1).join(".")}`)) return candidate;
    }
    return null;
  }

  return {
    /** "a.b.example.co.uk" -> "example.co.uk". Null if the ending isn't a real one. */
    registrable(host) {
      const suffix = matchSuffix(host, icann);
      if (!suffix || suffix === host) return null;
      const extra = host.slice(0, -suffix.length - 1).split(".");
      return `${extra.at(-1)}.${suffix}`;
    },
    /** "someone.github.io" -> "github.io", when the owner hands out subdomains to the public. */
    sharedSuffix(host) {
      return matchSuffix(host, priv);
    },
  };
}

/** True if host is the domain itself or a subdomain of it. */
export const isUnder = (host, domain) => host === domain || host.endsWith(`.${domain}`);
