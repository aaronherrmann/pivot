// When a domain was registered, from the public registry (RDAP, the replacement for WHOIS).
import { isUnder } from "../lib/domains.js";
import { EMAIL_PROVIDERS, PUBLISHING_SERVICES } from "../data/services.js";

const DAY = 86_400_000;
const NEW_DAYS = 90;

const formatDate = (date) =>
  date.toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

function describeAge(days) {
  if (days < 1) return "less than a day ago";
  if (days < 60) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 730) return `about ${Math.round(days / 30.4)} months ago`;
  return `about ${Math.floor(days / 365.25)} years ago`;
}

export default {
  id: "domain-age",
  name: "Domain age",
  sends: "The registered domain, to rdap.org and the domain's registry",

  // The age of gmail.com says nothing about the person using it.
  applies: (i) =>
    i.type === "domain" || (i.type === "email" && !EMAIL_PROVIDERS.has(i.domain)),

  async lookup(indicator, { net, domains, now = Date.now() }) {
    const domain = indicator.registrable;
    const response = await net.request(`https://rdap.org/domain/${encodeURIComponent(domain)}`);
    // rdap.org redirects to the registry. A 404 from rdap.org itself means it knows no registry
    // for this ending; a 404 from anywhere else means the registry has no such domain.
    const fromRegistry = response.url && new URL(response.url).hostname !== "rdap.org";

    if (response.status === 404 && !fromRegistry) {
      return {
        level: "unknown",
        headline: "This registry doesn't publish domain ages",
        shows: `Pivot found no public lookup service for .${domain.split(".").at(-1)} domains. Many country domains work this way.`,
        doesntProve: "This is a gap in the public data, not a sign that anything is wrong.",
        checkNext: "Look the domain up on the registry's own website if its age matters to your decision.",
      };
    }
    if (response.status === 404) {
      return {
        level: "notable",
        headline: `${domain} doesn't appear to be registered`,
        shows: "The registry has no record of this domain right now.",
        doesntProve:
          "It may be a typo, or a domain that has lapsed. It doesn't show that whoever used it was acting in bad faith.",
        checkNext:
          "Check the spelling. If an account relies on this domain for email, anyone who registers it could receive that account's password resets.",
      };
    }
    if (!response.ok) throw new Error(`The registry answered ${response.status}`);

    const record = await response.json();
    const eventDate = (action) => {
      const time = Date.parse(record.events?.find((e) => e.eventAction === action)?.eventDate);
      return Number.isNaN(time) ? null : new Date(time);
    };
    const registered = eventDate("registration");
    const reregistered = eventDate("reregistration");
    const start = reregistered ?? registered;
    if (!start) {
      return {
        level: "unknown",
        headline: "The registry didn't give a registration date",
        shows: `${domain} is registered, but the record has no start date.`,
        doesntProve: "A missing date isn't suspicious. Some registries leave it out.",
        checkNext: "Look for other signs of history, such as older posts that link to the site.",
      };
    }

    const days = Math.max(0, Math.floor((now - start.getTime()) / DAY));
    const facts = [{ label: reregistered ? "Registered again" : "Registered", value: formatDate(start) }];
    if (reregistered && registered) facts.push({ label: "First registered", value: formatDate(registered) });
    const expires = eventDate("expiration");
    if (expires) facts.push({ label: "Paid until", value: formatDate(expires) });

    if (days < NEW_DAYS) {
      return {
        level: "notable",
        headline: `${domain} was registered ${describeAge(days)}`,
        shows: "This is a new registration. Throwaway sites for scams and spam are often this new.",
        doesntProve:
          "Every honest new business, event or personal site starts out new too. It may also be an old domain that lapsed and was bought again, possibly by someone else.",
        checkNext:
          indicator.type === "email"
            ? "Compare this date with when the account was created. If the account is older than the domain, the email address may now belong to someone else, so confirm who you're dealing with another way."
            : "Look at what the site asks people to do, and whether the accounts posting it are also new.",
        facts,
      };
    }

    const shared =
      indicator.type === "domain" &&
      (domains.sharedSuffix(indicator.value) ||
        PUBLISHING_SERVICES.some((s) => isUnder(indicator.value, s.domain)));
    return {
      level: "context",
      headline: `${domain} was registered ${describeAge(days)}`,
      shows: shared
        ? "This is the age of the service that hosts it, not of the page you selected."
        : "The domain isn't new, so it wasn't set up just for this week's activity.",
      doesntProve:
        "Age doesn't make it safe. Old domains get hacked, sold, and used to host other people's content.",
      checkNext:
        indicator.type === "email"
          ? "Judge the account by what it has done. Domain age can't clear it."
          : "Judge the specific page, not the domain. If you act, prefer limiting that one page.",
      facts,
    };
  },
};
