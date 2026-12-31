import { detect } from "./lib/detect.js";
import { createDomainTools } from "./lib/domains.js";
import { createNet } from "./lib/net.js";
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
const suffixes = await (await fetch(chrome.runtime.getURL("src/data/public-suffixes.json"))).json();
const domains = createDomainTools(suffixes);
const net = createNet({ fetch: (...args) => fetch(...args), store: chrome.storage.local });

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

async function explain(indicator) {
  const run = ++currentRun;
  const active = sources.filter((s) => s.applies(indicator));
  const results = [];
  let done = 0;

  $("subject").textContent = indicator.value;
  $("cards").replaceChildren();
  $("gap-list").replaceChildren(...GAPS[indicator.type].map((text) => el("li", { textContent: text })));
  $("sent").replaceChildren(
    ...active.flatMap((s) => [
      el("dt", { textContent: s.name }),
      el("dd", { textContent: indicator.reserved ? "Nothing. Internal addresses are never looked up" : s.sends }),
    ]),
  );
  $("report").hidden = false;

  const showStatus = () => {
    $("status").textContent =
      done < active.length
        ? `Checking… ${done} of ${active.length} done`
        : "No single signal here settles the case. Read them together with what the account did.";
  };
  showStatus();

  await Promise.all(
    active.map(async (source, index) => {
      const result = await source.lookup(indicator, { net, domains }).catch((e) => failure(source, e));
      if (run !== currentRun) return; // The person has moved on to something else.
      done++;
      if (result) results.push({ source, result, index });
      results.sort((a, b) => LEVELS[a.result.level].order - LEVELS[b.result.level].order || a.index - b.index);
      $("cards").replaceChildren(...results.map((r) => card(r.source, r.result)));
      showStatus();
    }),
  );
}

function show(text) {
  const found = detect(text, domains);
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
    explain(indicator);
  };
  $("choices").replaceChildren(...buttons);
  select(found[0], buttons[0]);
}

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  show($("input").value);
});

// The request can arrive before or after this page loads, so handle both.
const { id: windowId } = await chrome.windows.getCurrent();
let lastRequest;
function handle(request) {
  if (!request || request.windowId !== windowId || request.id === lastRequest) return;
  lastRequest = request.id;
  show(request.text);
}
chrome.storage.session.onChanged.addListener((changes) => handle(changes.request?.newValue));
handle((await chrome.storage.session.get("request")).request);
