// Looks up domain ages while a page is being marked. Off unless the person turns it on,
// because it sends the registered domains on their screen to rdap.org and the registries.
import domainAge from "../sources/domain-age.js";
import registrar from "../sources/registrar.js";
import { warningSigns } from "./combine.js";
import { registryRecord } from "./registry.js";

// rdap.org allows 10 requests in 10 seconds. Stay below that, to leave room for the side panel.
const LIMIT = { requests: 8, perMs: 10_500, backOffMs: 10_000 };

export function createAgeChecker(context, limit = LIMIT) {
  const starts = []; // When each of the latest requests went out, or will.
  let pausedUntil = 0;
  const turn = async () => {
    const free = starts.length < limit.requests ? 0 : starts.shift() + limit.perMs;
    const start = Math.max(Date.now(), free, pausedUntil);
    starts.push(start);
    if (start > Date.now()) await new Promise((resolve) => setTimeout(resolve, start - Date.now()));
  };

  async function check(domain) {
    const indicator = { type: "domain", value: domain, registrable: domain, path: "/" };
    try {
      await registryRecord(domain, context.net, turn);
      const results = (await Promise.all([domainAge, registrar].map((s) => s.lookup(indicator, context)))).filter(Boolean);
      const headlines = (notable) => results.filter((r) => (r.level === "notable") === notable).map((r) => r.headline);
      return { reasons: headlines(true), background: headlines(false), signs: warningSigns(results).length, isNew: results.some((r) => r.isNew) };
    } catch (error) {
      if (error.tooFast) pausedUntil = Date.now() + limit.backOffMs;
      return { reasons: [], background: [`The age of ${domain} couldn't be checked`], signs: 0, failed: true };
    }
  }

  /** @returns {Promise<Record<string, {reasons: string[], background: string[], signs: number}>>} */
  return async (domains) =>
    Object.fromEntries(await Promise.all(domains.map(async (domain) => [domain, await check(domain)])));
}
