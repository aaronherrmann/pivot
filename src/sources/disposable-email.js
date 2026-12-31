// Whether an email domain is on a public list of throwaway inbox services.
export default {
  id: "disposable-email",
  name: "Throwaway email",
  local: true,
  sends: "Nothing. This list comes with Pivot",

  applies: (i) => i.type === "email",

  async lookup(indicator, { throwawayEmail }) {
    const labels = indicator.domain.split(".");
    const match = labels.map((_, i) => labels.slice(i).join(".")).find((d) => throwawayEmail.has(d));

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
      shows: `${indicator.domain} isn't one of the ${throwawayEmail.size.toLocaleString("en")} domains on this list.`,
      doesntProve:
        "This says nothing about the person. Accounts made in bulk at big providers pass this check, and new throwaway services take time to be listed.",
      checkNext: "Compare signup times, name patterns and first actions with other recent accounts.",
    };
  },
};
