// Whether a domain borrows a famous name, or uses letters that can imitate one.
import { isUnder } from "../lib/domains.js";
import { BRANDS, PUBLISHING_SERVICES } from "../data/services.js";

// paypa1 -> paypal, micr0soft -> microsoft
const undisguise = (word) =>
  word.replace(/[01345]/g, (digit) => ({ 0: "o", 1: "l", 3: "e", 4: "a", 5: "s" })[digit]);

function borrowedName(host, registrable, domains) {
  const ownName = registrable.split(".")[0];
  // Look at the part someone chose. Plenty of honest sites use discord.example.com for their
  // Discord page, so other parts only count on shared hosting or when they spell out a real
  // address, as in paypal.com.example.net.
  const chosen = domains.sharedSuffix(host) || PUBLISHING_SERVICES.some((s) => isUnder(host, s.domain));
  const spelledOut = [...BRANDS.values()].some(([, official]) => official.some((d) => `.${host}`.includes(`.${d}.`)));
  const words = (chosen || spelledOut ? host : ownName).split(/[.-]/);

  for (const word of words) {
    for (const spelling of [word, undisguise(word)]) {
      const brand = BRANDS.get(spelling);
      if (!brand) continue;
      const [name, official] = brand;
      if (official.some((domain) => isUnder(host, domain))) return null;
      // amazon.co.uk and google.de are run by the companies themselves.
      if (ownName === spelling && word === spelling) return null;
      return { name, official: official[0], disguised: word !== spelling, word };
    }
  }
  return null;
}

export default {
  id: "lookalike",
  name: "Lookalike names",
  local: true,
  sends: "Nothing. This is worked out on your computer",

  applies: (i) => i.type === "domain" || i.type === "email",

  async lookup(indicator, { domains }) {
    const host = indicator.domain ?? indicator.value;
    const borrowed = borrowedName(host, indicator.registrable, domains);
    if (borrowed) {
      const { name, official, disguised, word } = borrowed;
      return {
        level: "notable",
        signal: true,
        headline: `Uses ${name}'s name, but isn't ${official}`,
        shows: disguised
          ? `"${word}" swaps digits for letters to look like ${name}. Fake sign-in pages often do this.`
          : `The name ${name} appears in this address, but the site is ${indicator.registrable}. Fake sign-in and support pages often do this.`,
        doesntProve: `${name} may own other domains, and fans, resellers and critics use the name too.`,
        checkNext: `Look for a link to this address on ${official}. View the page safely and see whether it asks for a password or payment.`,
      };
    }
    if (host.split(".").some((label) => label.startsWith("xn--"))) {
      return {
        level: "notable",
        headline: "Uses letters from outside basic English",
        shows: `The address is stored as ${host}. Some of these letters look the same as English ones, which can disguise a fake site.`,
        doesntProve: "Most of these addresses are simply written in the owner's own language.",
        checkNext: "Read the name closely. Be wary if it looks like a well-known company, and check whether its language fits the site.",
      };
    }
    return null;
  },
};
