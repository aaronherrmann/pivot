// Which organization runs the network an IP address belongs to.
// Uses Team Cymru's free IP-to-network records, read through Google's public DNS.
import { NETWORKS } from "../data/networks.js";

function reverseName(ip, version) {
  if (version === 4) return `${ip.split(".").reverse().join(".")}.origin.asn.cymru.com`;
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const middle = ip.includes("::") ? Array(8 - left.length - right.length).fill("0") : [];
  const groups = [...left, ...middle, ...right].map((g) => g.padStart(4, "0"));
  // The first 64 bits identify the network; the rest identifies a device, so it isn't sent.
  return `${groups.slice(0, 4).join("").split("").reverse().join(".")}.origin6.asn.cymru.com`;
}

async function txt(net, name) {
  const reply = await net.json(`https://dns.google/resolve?name=${name}&type=TXT`);
  if (reply.Status !== 0 && reply.Status !== 3) throw new Error("The network lookup failed");
  return (reply.Answer ?? [])
    .filter((a) => a.type === 16)
    .map((a) => a.data.replace(/^"|"$/g, "").split("|").map((part) => part.trim()));
}

// "GOOGLE - Google LLC, US" -> "Google LLC"
const cleanName = (raw) => raw.replace(/^\S.*? - /, "").replace(/, [A-Z]{2}$/, "");

function guessKind(name) {
  if (/mobil|cellular|wireless|gsm|telecom|telekom|broadband|cable/i.test(name)) return "provider";
  if (/hosting|cloud|server|data ?cent|\bvps\b/i.test(name)) return "hosting";
  return null;
}

const EXPLAIN = {
  mobile: (name) => ({
    level: "notable",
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
      "The name suggests a phone or internet provider, which is where ordinary people's connections come from. That's a guess from the name.",
    doesntProve:
      "It doesn't tell you how many people share this address. It could be one home, or thousands of mobile customers.",
    checkNext: "Before you block the address, check how many unrelated accounts have used it.",
  }),
  hosting: (name, guessed) => ({
    level: "notable",
    headline: `This address belongs to a hosting company: ${name}`,
    shows: `Servers live here, not home connections. A person arriving from here is probably using a VPN, a work network or an automated tool.${guessed ? " Pivot guessed this from the company's name." : ""}`,
    doesntProve:
      "Plenty of ordinary people use VPNs, and many good bots run on servers. It isn't evidence of abuse.",
    checkNext:
      "Look at the pace and pattern of activity. If it looks human, treat it like any other account. Many unrelated people may share this address.",
  }),
  relay: (name) => ({
    level: "notable",
    headline: `Possibly shared: this address belongs to ${name}`,
    shows:
      "This company sits between people and websites. Its addresses can carry privacy services used by many people, or belong to websites it protects.",
    doesntProve: "It doesn't identify one person, and it doesn't tell you who runs a website behind it.",
    checkNext: "Don't ban on this address alone. Rely on what the account did.",
  }),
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
  sends: "The IP address, to Google Public DNS and Team Cymru. For IPv6, only the network half",

  applies: (i) => i.type === "ip",

  async lookup(indicator, { net }) {
    if (indicator.reserved) {
      return {
        level: "context",
        headline: "This is an internal address",
        shows: "Addresses like this are reserved for private networks or special uses. They never identify someone on the public internet.",
        doesntProve: "It tells you nothing about the person, and the same address is reused in countless networks.",
        checkNext: "Ask whoever runs your logs for the public address. This one probably belongs to your own systems.",
      };
    }

    const routes = await txt(net, reverseName(indicator.value, indicator.version));
    if (!routes.length) {
      return {
        level: "unknown",
        headline: "No network is using this address right now",
        shows: "Pivot found no organization currently announcing this address on the internet.",
        doesntProve: "Someone may have used it in the past. Addresses change hands.",
        checkNext: "Check that the address was copied correctly, and when the activity happened.",
      };
    }
    // The most specific route wins.
    routes.sort((a, b) => Number(b[1].split("/")[1]) - Number(a[1].split("/")[1]));
    const asn = routes[0][0].split(" ")[0];
    const [record] = await txt(net, `AS${asn}.asn.cymru.com`);
    const known = NETWORKS[asn];
    const name = known?.name ?? (record?.[4] ? cleanName(record[4]) : `network ${asn}`);
    const guess = known ? null : guessKind(record?.[4] ?? "");
    return {
      ...EXPLAIN[known?.kind ?? guess ?? "other"](name, Boolean(guess)),
      facts: [{ label: "Network number", value: `AS${asn}` }],
    };
  },
};
