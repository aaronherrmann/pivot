// Whether a domain is a service where anyone can publish or sign up.
// A good reputation for the service says nothing about one person using it.
import { isUnder } from "../lib/domains.js";
import { EMAIL_PROVIDERS, PUBLISHING_SERVICES, SHORTENERS } from "../data/services.js";

export default {
  id: "site-service",
  name: "What kind of service this is",
  local: true,
  sends: "Nothing. This list comes with Pivot",

  applies: (i) => i.type === "domain" || i.type === "email",

  async lookup(indicator, { domains }) {
    if (indicator.type === "email") {
      const provider = EMAIL_PROVIDERS.get(indicator.domain);
      if (!provider) return null;
      return {
        level: "context",
        headline: `An ordinary ${provider} address`,
        shows: "Anyone can open an account here for free, and most people have one.",
        doesntProve:
          "A mainstream provider doesn't make the account trustworthy. People who create accounts in bulk use these providers too, and can pass email confirmation.",
        checkNext:
          "Judge the account by its behavior. Blocking the whole provider would lock out many real people.",
      };
    }

    const host = indicator.value;
    if (SHORTENERS.has(host)) {
      return {
        level: "notable",
        headline: `${host} is a link shortener`,
        shows: "The link leads somewhere else, and its address hides where.",
        doesntProve: "Shorteners are common in ordinary marketing and social posts.",
        checkNext: "Find out where the link ends up, using a safe viewer. Then check that destination in Pivot.",
      };
    }

    const service = PUBLISHING_SERVICES.find(
      (s) => isUnder(host, s.domain) && (!s.path || indicator.path.startsWith(s.path)),
    );
    const suffix = domains.sharedSuffix(host);
    if (!service && !suffix) return null;

    const name = service?.name ?? suffix;
    return {
      level: "notable",
      service: name,
      headline: `Anyone can publish on ${name}`,
      shows: `The reputation and age of ${service?.domain ?? suffix} belong to the service, not to whoever made this page.`,
      doesntProve:
        "Being here doesn't make the page harmful, and a well-known name in the address doesn't make it safe.",
      checkNext: `View the page safely. A request for a password, or another company's logo, is a strong warning. If it's harmful, report that page to ${name}. Don't block the whole service.`,
    };
  },
};
