// Whether an email domain is on a public list of throwaway inbox services.
const LIST =
  "https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf";

export default {
  id: "disposable-email",
  name: "Throwaway email",
  sends: "Nothing. The list is downloaded once a day and checked on your computer",

  applies: (i) => i.type === "email",

  async lookup(indicator, { net }) {
    const { entries } = await net.list(LIST, { maxAgeMs: 24 * 3_600_000, minEntries: 1000 });
    const labels = indicator.domain.split(".");
    const match = labels.map((_, i) => labels.slice(i).join(".")).find((d) => entries.has(d));

    if (match) {
      return {
        level: "notable",
        headline: `${match} offers throwaway inboxes`,
        shows:
          "This domain is on a public list of services that hand out temporary email addresses. The person may not be reachable here later.",
        doesntProve:
          "Many people use these to avoid marketing email or protect their privacy. It isn't evidence of abuse, and the list is kept by volunteers, so it can be wrong.",
        checkNext:
          "See whether many new accounts share this domain and behave alike. For a single account, ask for a lasting address before you restrict it.",
      };
    }
    return {
      level: "clear",
      headline: "Not on the throwaway email list",
      shows: `${indicator.domain} isn't one of the ${entries.size.toLocaleString("en")} domains on this list.`,
      doesntProve:
        "This says nothing about the person. Accounts made in bulk at big providers pass this check, and new throwaway services take time to be listed.",
      checkNext: "Compare signup times, name patterns and first actions with other recent accounts.",
    };
  },
};
