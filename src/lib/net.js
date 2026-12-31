// Network helpers passed to every source. Sources never call fetch() themselves,
// which keeps timeouts and caching in one place and makes sources easy to test.

const TIMEOUT_MS = 12_000;

export function createNet({ fetch, store }) {
  async function request(url) {
    const once = () =>
      fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), credentials: "omit", referrerPolicy: "no-referrer" });
    const response = await once();
    return response.status >= 500 ? once() : response;
  }

  // A page can hold hundreds of addresses, so remember each list for a while.
  const recent = new Map();

  return {
    request,

    /**
     * Download a one-entry-per-line list and keep it for maxAgeMs.
     * A list shorter than minEntries is treated as a failure, because an empty
     * download would otherwise make everything look clean.
     */
    list(url, options) {
      const last = recent.get(url);
      if (last && Date.now() - last.at < 5 * 60_000) return last.result;
      const result = downloadList(url, options);
      recent.set(url, { at: Date.now(), result });
      // Allow another try soon after a failure.
      result.catch(() => setTimeout(() => recent.delete(url), 10_000));
      return result;
    },
  };

  async function downloadList(url, { maxAgeMs, minEntries }) {
    const key = `list:${url}`;
    const saved = (await store.get(key))[key];
    if (saved && Date.now() - saved.at < maxAgeMs) return { entries: new Set(saved.entries), at: saved.at };

    const response = await request(url);
    if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
    const entries = (await response.text())
      .split("\n")
      .map((line) => line.trim().toLowerCase())
      .filter((line) => line && !line.startsWith("#"));
    if (entries.length < minEntries) throw new Error("The list came back incomplete");
    const at = Date.now();
    await store.set({ [key]: { at, entries } });
    return { entries: new Set(entries), at };
  }
}
