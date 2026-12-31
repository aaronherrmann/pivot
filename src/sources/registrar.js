// Whether a domain was bought through a company whose customers are often reported for abuse.
import { registryRecord } from "../lib/registry.js";
import { EMAIL_PROVIDERS, RISKY_REGISTRARS } from "../data/services.js";

export default {
  id: "registrar",
  name: "Where it was registered",
  sends: "Nothing more. It uses the same record as domain age",

  applies: (i) => i.type === "domain" || (i.type === "email" && !EMAIL_PROVIDERS.has(i.domain)),

  async lookup(indicator, { net }) {
    // If the record can't be read, the domain age check already says so.
    const record = await registryRecord(indicator.registrable, net).catch(() => null);
    const words = record?.registrar?.toLowerCase().split(/[^a-z0-9]+/) ?? [];
    const name = words.map((word) => RISKY_REGISTRARS.get(word)).find(Boolean);
    if (!name) return null;
    return {
      level: "notable",
      signal: true,
      headline: `Registered through ${name}, which abusers often use`,
      shows: `A registrar is the company that sells a domain. Most domains bought through ${name} in 2025 later landed on a blocklist, according to one published study.`,
      doesntProve: "Its other customers did nothing wrong, and the owner may simply have picked a cheap seller.",
      checkNext: "Look at how old the domain is and what the site asks people to do before you act.",
    };
  },
};
