// Reads a domain's public registration record (RDAP, the replacement for WHOIS).

// The age and registrar checks need the same record, so ask for it only once.
const remembered = new WeakMap(); // net -> Map of domain -> record

export function registryRecord(domain, net) {
  if (!remembered.has(net)) remembered.set(net, new Map());
  const records = remembered.get(net);
  if (!records.has(domain)) {
    const record = ask(domain, net);
    records.set(domain, record);
    record.catch(() => records.delete(domain));
  }
  return records.get(domain);
}

async function ask(domain, net) {
  const response = await net.request(`https://rdap.org/domain/${encodeURIComponent(domain)}`);
  // rdap.org redirects to the registry. A 404 from rdap.org itself means it knows no registry
  // for this ending; a 404 from anywhere else means the registry has no such domain.
  if (response.status === 404) {
    const knownRegistry = Boolean(response.url) && new URL(response.url).hostname !== "rdap.org";
    return { found: false, knownRegistry };
  }
  if (!response.ok) throw new Error(`The registry answered ${response.status}`);
  const record = await response.json();
  const entity = record.entities?.find((e) => e.roles?.includes("registrar"));
  const name = entity?.vcardArray?.[1]?.find(([field]) => field === "fn")?.[3];
  return { found: true, knownRegistry: true, record, registrar: typeof name === "string" && name ? name : null };
}
