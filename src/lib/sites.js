// Which sites the person has let Pivot scan. Chrome's own permission list is the only record.

export const EVERY_SITE = "*://*/*";

/** "https://queue.example.com/x" -> "*://queue.example.com/*". Null for pages Chrome won't let us read. */
export function patternFor(url) {
  const { protocol, hostname } = URL.canParse(url ?? "") ? new URL(url) : {};
  return protocol === "http:" || protocol === "https:" ? `*://${hostname}/*` : null;
}

export async function scannedPatterns() {
  const fixed = new Set(chrome.runtime.getManifest().host_permissions);
  const { origins = [] } = await chrome.permissions.getAll();
  return origins.filter((origin) => !fixed.has(origin));
}
