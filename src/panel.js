import { detect } from "./lib/detect.js";
import { combine } from "./lib/combine.js";
import { createContext } from "./lib/data.js";
import { EVERY_SITE, patternFor, scannedPatterns } from "./lib/sites.js";
import { SEARCHES } from "./data/searches.js";
import { sources } from "./sources/index.js";

const LEVELS = {
  notable: { label: "Worth knowing", order: 0 },
  context: { label: "Background", order: 1 },
  clear: { label: "Nothing found", order: 2 },
  unknown: { label: "Couldn't check", order: 3 },
};

// Shown with every report, so a quiet result never reads as "safe".
const GAPS = {
  domain: [
    "What the page actually says or asks for",
    "Whether anyone has reported it for phishing or malware",
    "Who owns the domain",
  ],
  ip: [
    "Whether it's a VPN or a home-connection proxy",
    "Whether anyone has reported it for abuse",
    "How many people were sharing it at the time",
  ],
  email: [
    "Whether the mailbox exists, or who uses it",
    "Whether the address appeared in a data breach",
    "What else the person has signed up for",
  ],
};

const $ = (id) => document.getElementById(id);
const context = await createContext();

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function card(source, result) {
  const level = LEVELS[result.level];
  const node = el(
    "article",
    { className: "card" },
    el(
      "header",
      {},
      el("span", { textContent: source.name }),
      el("span", { className: `level ${result.level}`, textContent: level.label }),
    ),
    el("h2", { textContent: result.headline }),
    el("h3", { textContent: "What this shows" }),
    el("p", { textContent: result.shows }),
    el("h3", { textContent: "What it doesn't prove" }),
    el("p", { textContent: result.doesntProve }),
  );
  if (result.facts?.length) {
    const list = el("dl", { className: "facts" });
    for (const fact of result.facts) {
      list.append(el("dt", { textContent: fact.label }), el("dd", { textContent: fact.value }));
    }
    node.append(list);
  }
  if (result.items) node.append(el("div", { className: "items" }, ...result.items.map(itemButton)));
  node.append(
    el(
      "div",
      { className: "next" },
      el("h3", { textContent: "Check next" }),
      el("p", { textContent: result.checkNext }),
    ),
  );
  return node;
}

function itemButton(value) {
  const button = el("button", { type: "button", className: "quiet", textContent: value });
  button.addEventListener("click", () => show(value));
  return button;
}

// What connects the item to others on the page it came from.
const others = (n) => `${n} other address${n === 1 ? "" : "es"} on that page`;
const RELATED = {
  inbox: (n) => ({
    level: "notable",
    headline: `Same inbox as ${others(n)}`,
    shows: "These addresses look different but deliver to one mailbox, because the provider ignores dots or anything after a plus sign.",
    doesntProve: "People use this to sort their mail, or to keep a personal and a work account. Having two accounts may be allowed.",
    checkNext: "Compare what the accounts did. Look for them voting, reviewing or posting together, or one replacing another you banned.",
  }),
  domain: (n) => ({
    level: "context",
    headline: `Same email domain as ${others(n)}`,
    shows: "Whoever controls this domain can create as many addresses on it as they like.",
    doesntProve: "Coworkers, classmates and customers of the same provider share a domain too.",
    checkNext: "Find out what the domain is. A real company or school explains the match. A blank or brand-new site doesn't.",
  }),
  network: (n) => ({
    level: "context",
    headline: `Same small network as ${others(n)}`,
    shows: "These addresses sit next to each other, so they probably belong to the same provider and area.",
    doesntProve: "It doesn't mean the same person used them. Neighbors, and customers of one mobile carrier, look like this.",
    checkNext: "See who runs the address below. Then compare timing and behavior before you treat the accounts as connected.",
  }),
};

function failure(source, error) {
  console.warn(`Pivot: ${source.id} failed`, error);
  return {
    level: "unknown",
    headline: `${source.name}: the check didn't finish`,
    shows: "The service didn't answer, so Pivot has no result here.",
    doesntProve: "This isn't a clean result. The check simply didn't happen.",
    checkNext: "Select Explain to try again. If it keeps failing, decide without this signal.",
  };
}

let currentRun = 0;

async function explain(indicator, related = []) {
  const run = ++currentRun;
  const active = sources.filter((s) => s.applies(indicator));
  const results = related.map(({ kind, values }) => ({
    source: { name: "On that page" },
    result: { ...RELATED[kind](values.length), items: values.slice(0, 12) },
    index: -1,
  }));
  let done = 0;

  $("subject").textContent = indicator.value;
  $("gap-list").replaceChildren(...GAPS[indicator.type].map((text) => el("li", { textContent: text })));
  $("sent").replaceChildren(
    ...active.flatMap((s) => [
      el("dt", { textContent: s.name }),
      el("dd", { textContent: indicator.reserved ? "Nothing. Internal addresses are never looked up" : s.sends }),
    ]),
  );
  $("searches").replaceChildren(
    ...SEARCHES[indicator.type].map((make) => {
      const { name, finds, url, item } = make(indicator);
      return el(
        "li",
        {},
        el("a", { href: url, target: "_blank", rel: "noreferrer" }, name, el("span", { textContent: finds }), el("span", { textContent: `Sees: ${item}` })),
      );
    }),
  );
  $("further").hidden = Boolean(indicator.reserved);
  $("report").hidden = false;
  scrollTo(0, 0);

  const showCards = () => {
    results.sort((a, b) => LEVELS[a.result.level].order - LEVELS[b.result.level].order || a.index - b.index);
    const together = combine(results.map((r) => r.result));
    $("cards").replaceChildren(...(together ? [card({ name: "Taken together" }, together)] : []), ...results.map((r) => card(r.source, r.result)));
  };
  showCards();

  const showStatus = () => {
    $("status").textContent =
      done < active.length
        ? `Checking… ${done} of ${active.length} done`
        : "No single signal here settles the case. Read them together with what the account did.";
  };
  showStatus();

  await Promise.all(
    active.map(async (source, index) => {
      const result = await source.lookup(indicator, context).catch((e) => failure(source, e));
      if (run !== currentRun) return; // The person has moved on to something else.
      done++;
      if (result) results.push({ source, result, index });
      showCards();
      showStatus();
    }),
  );
}

function show(text, related) {
  const found = detect(text, context.domains);
  $("input").value = found.length === 1 ? found[0].value : text.trim().slice(0, 200);
  $("intro").hidden = true;
  $("choices").hidden = found.length < 2;

  if (!found.length) {
    currentRun++;
    $("report").hidden = true;
    $("intro").hidden = false;
    $("intro").replaceChildren(
      el("p", { textContent: "Pivot couldn't find a domain, IP address or email in that text." }),
      el("p", { textContent: "Try selecting just the item itself, for example example.com or name@example.com." }),
    );
    return;
  }

  const buttons = found.map((indicator) => {
    const button = el("button", { type: "button", textContent: indicator.value });
    button.addEventListener("click", () => select(indicator, button));
    return button;
  });
  const select = (indicator, button) => {
    for (const b of buttons) b.setAttribute("aria-pressed", String(b === button));
    explain(indicator, indicator === found[0] ? related : []);
  };
  $("choices").replaceChildren(...buttons);
  select(found[0], buttons[0]);
}

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  show($("input").value);
});

$("example").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("src/example.html") }));

// ---- Turning markers on and off. Chrome shows its own permission prompt.

const { id: windowId } = await chrome.windows.getCurrent();
let siteUrl = null;

function action(text, className, run) {
  const button = el("button", { type: "button", className, textContent: text });
  button.addEventListener("click", run);
  return button;
}

const ageBox = $("check-ages");
ageBox.checked = (await chrome.storage.local.get("checkAges")).checkAges === true;
ageBox.addEventListener("change", () => {
  chrome.storage.local.set({ checkAges: ageBox.checked });
  showSite();
});

async function turnOff(patterns) {
  await chrome.permissions.remove({ origins: patterns });
  for (const tab of await chrome.tabs.query({})) {
    chrome.tabs.sendMessage(tab.id, { type: "stop", patterns }).catch(() => {}); // No markers there.
  }
}

async function showSite() {
  const patterns = await scannedPatterns();
  const here = patternFor(siteUrl);
  const name = here && new URL(siteUrl).hostname;
  const ask = (origin) => () => chrome.permissions.request({ origins: [origin] });
  const set = (title, note, ...actions) => {
    $("site-title").textContent = title;
    $("site-note").textContent = note;
    $("site-actions").replaceChildren(...actions);
  };
  const privacy = ageBox.checked
    ? "Pages are read on your computer. Only the domains you can see are sent out, as described below."
    : "Pages are read on your computer. Nothing on them is sent anywhere.";

  if (patterns.includes(EVERY_SITE)) {
    set("Markers are on for every site", privacy, action("Turn off", "quiet", () => turnOff(patterns)));
  } else if (here && patterns.includes(here)) {
    set(`Markers are on for ${name}`, privacy, action("Turn off here", "quiet", () => turnOff([here])));
  } else {
    set(
      here ? `Markers are off for ${name}` : "Markers",
      here ? privacy : "Open the site you review on, then click the Pivot icon in the toolbar to turn markers on there.",
      ...(here ? [action("Turn on here", "", ask(here))] : []),
      action("Turn on for every site", "quiet", ask(EVERY_SITE)),
    );
  }
}

// ---- Messages from the background worker. They can arrive before or after this page loads.

let lastRequest;
function handleRequest(request) {
  if (!request || request.windowId !== windowId || request.id === lastRequest) return;
  lastRequest = request.id;
  show(request.text, request.related);
}
function handleSite(site) {
  if (!site || site.windowId !== windowId) return;
  siteUrl = site.url;
  showSite();
}
chrome.storage.session.onChanged.addListener((changes) => {
  handleRequest(changes.request?.newValue);
  handleSite(changes.site?.newValue);
});
chrome.permissions.onAdded.addListener(showSite);
chrome.permissions.onRemoved.addListener(showSite);

showSite();
const saved = await chrome.storage.session.get(["request", "site"]);
handleSite(saved.site);
handleRequest(saved.request);
