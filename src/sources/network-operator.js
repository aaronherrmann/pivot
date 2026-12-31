// Which organization runs the network an IP address belongs to.
// Uses data that ships with Pivot, from ipverse (public domain).
import { NETWORKS } from "../data/networks.js";

const KIND_OF_CATEGORY = {
  isp: "provider",
  hosting: "hosting",
  business: "workplace",
  education_research: "campus",
  government_admin: "government",
};

const organization = (what) => (name) => ({
  level: "context",
  headline: `Run by ${name}`,
  shows: `This looks like ${what}. Many people there may share a few addresses.`,
  doesntProve:
    "It doesn't tell you who used the address, or that the organization knew about the activity. Organizations are sorted automatically, so the type can be wrong.",
  checkNext: "Before you block the address, check how many unrelated accounts have used it.",
});

const EXPLAIN = {
  mobile: (name) => ({
    level: "notable",
    quiet: true, // A reason for care, not suspicion. Millions of ordinary people connect this way.
    headline: `Shared address: ${name} is a mobile carrier`,
    shows:
      "Carriers often put hundreds or thousands of customers behind one address, and move customers between addresses.",
    doesntProve: "Accounts sharing this address aren't necessarily connected to each other.",
    checkNext:
      "Act on the accounts you have evidence against. For the rest, look for matching text, links or timing. Avoid a lasting block on this address.",
  }),
  provider: (name) => ({
    level: "context",
    headline: `Run by ${name}`,
    shows:
      "This is a phone or internet provider, which is where ordinary people's connections come from.",
    doesntProve:
      "It doesn't tell you how many people share this address. It could be one home, or thousands of mobile customers.",
    checkNext: "Before you block the address, check how many unrelated accounts have used it.",
  }),
  hosting: (name) => ({
    level: "notable",
    headline: `Not a home connection: ${name} runs servers`,
    shows:
      "This company hosts servers or online services. A person arriving from here is probably using a VPN, a work network or an automated tool.",
    doesntProve:
      "Plenty of ordinary people use VPNs, and many good bots run on servers. It isn't evidence of abuse.",
    checkNext:
      "Look at the pace and pattern of activity. If it looks human, treat it like any other account. Many unrelated people may share this address.",
  }),
  relay: (name) => ({
    level: "notable",
    quiet: true, // A reason for care, not suspicion. Millions of ordinary people connect this way.
    headline: `Possibly shared: this address belongs to ${name}`,
    shows:
      "This company sits between people and websites. Its addresses can carry privacy services used by many people, or belong to websites it protects.",
    doesntProve: "It doesn't identify one person, and it doesn't tell you who runs a website behind it.",
    checkNext: "Don't ban on this address alone. Rely on what the account did.",
  }),
  workplace: organization("a company or nonprofit"),
  campus: organization("a school, university or research network"),
  government: organization("a government network"),
  other: (name) => ({
    level: "context",
    headline: `Run by ${name}`,
    shows: "This organization runs the network. Pivot doesn't know what kind of network it is.",
    doesntProve: "It doesn't tell you who used the address, or how many people share it.",
    checkNext: "Search for the organization's name. A school, office or phone company can mean many people share this address.",
  }),
};

export default {
  id: "network-operator",
  name: "Who runs this address",
  local: true,
  sends: "Nothing. This data comes with Pivot",

  applies: (i) => i.type === "ip",

  async lookup(indicator, { networks }) {
    if (indicator.reserved) {
      return {
        level: "context",
        headline: "This is an internal address",
        shows: "Addresses like this are reserved for private networks or special uses. They never identify someone on the public internet.",
        doesntProve: "It tells you nothing about the person, and the same address is reused in countless networks.",
        checkNext: "Ask whoever runs your logs for the public address. This one probably belongs to your own systems.",
      };
    }

    const network = networks.find(indicator);
    if (!network) {
      return {
        level: "unknown",
        headline: "No known network uses this address",
        shows: `Nobody was announcing this address on the internet when Pivot's data was made, on ${networks.date}.`,
        doesntProve: "It may have been in use before or since. Addresses change hands.",
        checkNext: "Check that the address was copied correctly, and when the activity happened.",
      };
    }
    const known = NETWORKS[network.asn];
    return {
      ...EXPLAIN[known?.kind ?? KIND_OF_CATEGORY[network.category] ?? "other"](known?.name ?? network.name),
      facts: [
        { label: "Network number", value: `AS${network.asn}` },
        { label: "Data from", value: networks.date },
      ],
    };
  },
};
