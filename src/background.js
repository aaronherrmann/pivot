// Opens the side panel and hands it whatever the person selected.

const MENU_ID = "pivot-explain";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Explain with Pivot",
    contexts: ["selection", "link"],
  });
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  // Chrome only allows open() directly inside the click, so nothing may be awaited before it.
  chrome.sidePanel.open({ windowId: tab.windowId }).catch(console.error);
  // Session storage stays in memory and is cleared when the browser closes.
  // The id makes selecting the same text twice count as a new request.
  chrome.storage.session.set({
    request: {
      id: crypto.randomUUID(),
      windowId: tab.windowId,
      text: info.selectionText || info.linkUrl || "",
    },
  });
});
