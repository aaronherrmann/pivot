// Reads a domain's public registration record (RDAP, the replacement for WHOIS).

// The age and registrar checks need the same record at the same moment, so share one request.
// Answers are also kept until the browser closes, so no domain is asked about twice.
const remembered = new WeakMap(); // net -> Map of domain -> record

/** `turn` is awaited before a request goes out, but not when the answer is already known. */
export function registryRecord(domain, net, turn = async () => {}) {
  if (!remembered.has(net)) remembered.set(net, new Map());
  const records = remembered.get(net);
  if (!records.has(domain)) {
    const record = net.recall(`registry:${domain}`, async () => {
      await turn();
      return ask(domain, net);
    });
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
  if (!response.ok) {
    throw Object.assign(new Error(`The registry answered ${response.status}`), { tooFast: response.status === 429 });
  }
  const record = await response.json();
  const entity = record.entities?.find((e) => e.roles?.includes("registrar"));
  const name = entity?.vcardArray?.[1]?.find(([field]) => field === "fn")?.[3];
  const events = (record.events ?? []).map(({ eventAction, eventDate }) => ({ eventAction, eventDate }));
  return { found: true, knownRegistry: true, record: { events }, registrar: typeof name === "string" && name ? name : null };
}
