// Opens the side panel, scans pages the person has turned Pivot on for, and keeps the two in step.
import { createContext } from "./lib/data.js";
import { createScanner } from "./lib/scan.js";
import { scannedPatterns } from "./lib/sites.js";

const MENU_ID = "pivot-explain";
const SCRIPT_ID = "pivot-markers";

let scanner;
const getScanner = () => (scanner ??= createContext().then(createScanner));

// Chrome only allows sidePanel.open() directly inside a click, so call this before any await.
function openPanel(windowId, request) {
  chrome.sidePanel.open({ windowId }).catch(console.error);
  // Session storage stays in memory and is cleared when the browser closes.
  // The id makes choosing the same item twice count as a new request.
  if (request) chrome.storage.session.set({ request: { id: crypto.randomUUID(), windowId, ...request } });
}

// Tells the panel which site is in front, so it can offer to turn markers on there.
// The address is only readable on sites the person allowed, or just after they click Pivot.
async function noteSite(tabId) {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (tab?.active) chrome.storage.session.set({ site: { windowId: tab.windowId, url: tab.url ?? null } });
}

async function updateMarkers() {
  const matches = await scannedPatterns();
  if (await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] }).then((s) => s.length)) {
    await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  }
  if (!matches.length) return;
  await chrome.scripting.registerContentScripts([
    { id: SCRIPT_ID, matches, js: ["src/content.js"], allFrames: true, matchOriginAsFallback: true, runAt: "document_idle" },
  ]);
  // Pages that are already open. The script ignores a second copy of itself.
  for (const tab of await chrome.tabs.query({ url: matches })) {
    chrome.scripting
      .executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["src/content.js"] })
      .catch(() => {}); // Some pages, such as the Chrome Web Store, never allow scripts.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() =>
    chrome.contextMenus.create({ id: MENU_ID, title: "Explain with Pivot", contexts: ["selection", "link"] }),
  );
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
  updateMarkers();
});
chrome.permissions.onAdded.addListener(updateMarkers);
chrome.permissions.onRemoved.addListener(updateMarkers);

chrome.action.onClicked.addListener((tab) => {
  openPanel(tab.windowId);
  noteSite(tab.id);
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  openPanel(tab.windowId, { text: info.selectionText || info.linkUrl || "" });
  noteSite(tab.id);
});

chrome.tabs.onActivated.addListener(({ tabId }) => noteSite(tabId));
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === "complete") noteSite(tabId);
});

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type === "pivot") {
    openPanel(sender.tab.windowId, { text: message.text, related: message.related });
    noteSite(sender.tab.id);
  } else if (message.type === "count") {
    chrome.action.setBadgeBackgroundColor({ color: "#8a4b00" });
    chrome.action.setBadgeText({ tabId: sender.tab.id, text: message.count ? String(message.count) : "" });
  } else if (message.type === "scan") {
    getScanner()
      .then(async (s) => reply({ texts: await s.texts(message.texts), links: await s.links(message.links) }))
      .catch((error) => {
        console.error("Pivot: scan failed", error);
        reply(null);
      });
    return true; // Keeps the channel open for the reply.
  }
});
