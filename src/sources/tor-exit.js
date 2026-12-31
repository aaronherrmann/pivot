// Whether an IP address is a Tor exit, from the Tor Project's own list.
const LIST = "https://check.torproject.org/torbulkexitlist";

export default {
  id: "tor-exit",
  name: "Tor",
  local: true,
  sends: "Nothing. The list is downloaded once an hour and checked on your computer",

  applies: (i) => i.type === "ip" && !i.reserved,

  async lookup(indicator, { net }) {
    if (indicator.version === 6) {
      return {
        level: "unknown",
        headline: "Tor wasn't checked for this address",
        shows: "Pivot's Tor list only covers the older IPv4 style of address, and this one is IPv6.",
        doesntProve: "It could still be Tor. Pivot can't tell either way.",
        checkNext: "If your logs also have an IPv4 address for this session, check that one.",
      };
    }
    const { entries } = await net.list(LIST, { maxAgeMs: 3_600_000, minEntries: 100 });
    if (entries.has(indicator.value)) {
      return {
        level: "notable",
        headline: "This is a Tor exit address",
        shows:
          "Tor is a free privacy network. Everyone whose traffic leaves through this point appears to share this address, so it doesn't identify one person.",
        doesntProve:
          "Using Tor isn't abuse. Journalists, activists and people living under censorship rely on it, and so do people hiding harmful activity.",
        checkNext:
          "Judge the account by what it did. Don't link accounts to each other because they share this address, and don't ban on this alone.",
      };
    }
    return {
      level: "clear",
      headline: "Not a Tor exit right now",
      shows: "The address isn't on the Tor Project's current list.",
      doesntProve:
        "It may have been one when the activity happened, because the list changes often. It could also be a VPN or proxy, which Pivot doesn't check.",
      checkNext: "Note when the activity happened. The older it is, the less this result tells you.",
    };
  },
};
