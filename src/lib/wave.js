// The checks and the suggestion behind the signup checklist in the side panel.
// Works only from what one page shows. It never knows what else happened on the platform.
import { findSimilarNames, inboxOf } from "./patterns.js";

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (key == null) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups];
}
const rowsOf = (items) => new Set(items.map((item) => item.row));
const connection = (item, kind) => item.connections.find((c) => c.kind === kind);

/**
 * @param items what the page scan found, each with the `row` (one account, if the page is a table or list) it sits in
 * @param ages answers from ages.js, by domain
 * A group is { kind, label, items, weak }. Weak means ordinary people often share it.
 */
export function compare(items, ages = {}) {
  const emails = items.filter((item) => item.type === "email");
  const ips = items.filter((item) => item.type === "ip");
  const similar = findSimilarNames(emails.map((item) => item.value));

  const names = similar.groups.map(({ name, members }) => ({
    kind: "name",
    label: `Names like “${name}”`,
    items: emails.filter((item) => members.includes(item.value.toLowerCase())),
  }));
  const inboxes = groupBy(emails, (item) => inboxOf(item.value))
    .filter(([, group]) => new Set(group.map((item) => item.value.toLowerCase())).size > 1)
    .map(([inbox, group]) => ({ kind: "inbox", label: `One inbox: ${inbox}`, items: group }));
  const networks = groupBy(ips, (item) => connection(item, "network")?.key)
    .filter(([, group]) => rowsOf(group).size > 1)
    .map(([, group]) => {
      const addresses = [...new Set(group.map((item) => item.value))];
      const weak = group.some((item) => item.shared);
      const label = addresses.length === 1 ? `Same IP address: ${addresses[0]}` : `Same small network: ${addresses.slice(0, 3).join(", ")}`;
      return { kind: "network", label: weak ? `${label} (shared by many ordinary people)` : label, items: group, weak };
    });
  const services = groupBy(items, (item) => connection(item, "service")?.name)
    .filter(([, group]) => new Set(group.map((item) => item.text)).size > 1)
    .map(([name, group]) => ({ kind: "service", label: `Pages on ${name}`, items: group, weak: true }));

  const domains = [...new Set(items.flatMap((item) => item.domains))];
  const fresh = items.filter((item) => item.domains.some((domain) => ages[domain]?.isNew));
  const newDomains = fresh.length ? [{ kind: "age", label: "Domains under 30 days old", items: fresh }] : [];

  return {
    domains,
    unchecked: domains.filter((domain) => !ages[domain] || ages[domain].failed),
    counts: { emails: new Set(emails.map((e) => e.value.toLowerCase())).size, commonEmails: similar.compared, ips: new Set(ips.map((i) => i.value)).size },
    newDomains,
    names,
    sources: [...inboxes, ...networks],
    services,
  };
}

/** @param sameTiming the reviewer's answer: "yes", "no" or "unsure" */
export function suggest(result, sameTiming) {
  const strong = [...result.newDomains, ...result.names, ...result.sources].filter((group) => !group.weak);
  // Each match ties some rows together for some reasons. Matches that share a row are one wave.
  let waves = [];
  const link = (rows, reasons) => {
    const joined = waves.filter((wave) => rows.some((row) => wave.rows.has(row)));
    waves = waves.filter((wave) => !joined.includes(wave));
    waves.push({
      rows: new Set([...joined.flatMap((wave) => [...wave.rows]), ...rows]),
      reasons: new Set([...joined.flatMap((wave) => [...wave.reasons]), ...reasons]),
    });
  };
  strong.forEach((a, i) => {
    const rows = rowsOf(a.items);
    if (sameTiming === "yes" && rows.size > 1) link([...rows], [a.label]);
    for (const b of strong.slice(i + 1)) {
      if (a.kind === b.kind) continue;
      const both = [...rowsOf(b.items)].filter((row) => rows.has(row));
      if (both.length > 1) link(both, [a.label, b.label]);
    }
  });

  const missing = [
    ...(result.unchecked.length ? [`${result.unchecked.length} domain age${result.unchecked.length === 1 ? "" : "s"} not checked`] : []),
    ...(sameTiming === "unsure" ? ["timing and first actions not compared"] : []),
  ];
  const everything = strong.flatMap((group) => group.items);
  const labelFor = (row) => {
    const here = everything.filter((item) => item.row === row);
    return (here.find((item) => item.type === "email") ?? here[0]).value;
  };

  if (waves.length) {
    const total = waves.reduce((sum, wave) => sum + wave.rows.size, 0);
    return {
      kind: "group",
      headline: `Several signals match for ${total} accounts${waves.length > 1 ? `, in ${waves.length} separate groups` : ""}`,
      text: `Treat ${waves.length > 1 ? "each as its own group, and act on those groups" : "these as one group, and act on this group"} only. Nothing here ties the other accounts to ${waves.length > 1 ? "them" : "it"}.`,
      groups: waves.map((wave) => ({
        reasons: [...wave.reasons, ...(sameTiming === "yes" ? ["You said they signed up close together, or did the same thing first"] : [])],
        accounts: [...wave.rows].map(labelFor),
      })),
      missing,
    };
  }
  if (strong.length) {
    return {
      kind: "mixed",
      headline: "One signal matches, which isn't enough alone",
      text: "Act only on accounts you have other evidence against. Note the rest, and watch what they do next.",
      groups: strong.map((group) => ({ reasons: [group.label], accounts: [...rowsOf(group.items)].map(labelFor) })),
      missing,
    };
  }
  const weak = [...result.sources, ...result.services].filter((group) => group.weak);
  return {
    kind: "leave",
    headline: missing.length ? "Nothing ties these accounts together so far" : "Nothing here ties these accounts together",
    text: weak.length
      ? "They share only things that many ordinary people share. Leave them alone, and watch what they do next."
      : "Leave them alone unless you have other evidence. This page can't show what else happened on your platform.",
    groups: weak.map((group) => ({ reasons: [group.label], accounts: [] })),
    missing,
  };
}
