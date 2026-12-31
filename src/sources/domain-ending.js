// Whether a domain's ending, such as .top, is one that abusers favor.
import { RISKY_ENDINGS } from "../data/services.js";

export default {
  id: "domain-ending",
  name: "Domain ending",
  local: true,
  sends: "Nothing. This list comes with Pivot",

  applies: (i) => i.type === "domain" || i.type === "email",

  async lookup(indicator) {
    const ending = indicator.registrable.split(".").at(-1);
    if (!RISKY_ENDINGS.has(ending)) return null;
    return {
      level: "notable",
      signal: true,
      headline: `.${ending} addresses are misused more than most`,
      shows: `Published studies found an unusually high share of .${ending} domains used for phishing or other abuse, for the number that exist.`,
      doesntProve: `It says nothing about this one. Honest sites use .${ending} too, often because it's cheap or the .com was taken.`,
      checkNext: "Check how old the domain is. A site that has been running for years matters more than its ending.",
    };
  },
};
