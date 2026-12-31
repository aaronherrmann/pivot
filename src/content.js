// Puts a small marker beside each email, IP address and domain on the page.
//
// Markers float above the page in their own layer. The page's own elements are never changed,
// so copying text still works and sites built with frameworks such as React don't break.
// The text goes to Pivot's background worker, never to the network. If the person turns on automatic
// age checks, the registered domains that are visible on screen are looked up too.
(() => {
  if (globalThis.pivotMarkers) return;
  globalThis.pivotMarkers = true;

  const MAX_MARKERS = 1000;
  const BATCH = 400;
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION", "TEMPLATE", "SVG", "CANVAS"]);
  const MIGHT_MATCH = /[\p{L}\p{N}\]][.:@[({][\p{L}\p{N}.:[\]({@]|:\/\//u;

  const TITLES = { email: "email address", ip: "IP address", domain: "domain" };
  const RELATED = {
    inbox: (n) => `Same inbox as ${n} other address${n === 1 ? "" : "es"} on this page`,
    domain: (n) => `${n} other address${n === 1 ? "" : "es"} on this page use${n === 1 ? "s" : ""} the same domain`,
    service: (n, name) => `${n} other link${n === 1 ? "" : "s"} on this page use${n === 1 ? "s" : ""} ${name}`,
    network: (n) => `${n} other address${n === 1 ? "" : "es"} on this page ${n === 1 ? "is" : "are"} in the same small network`,
  };

  const host = document.createElement("pivot-markers");
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none";
  const layer = host.attachShadow({ mode: "closed" });
  layer.innerHTML = `<style>
    :host { color-scheme: light dark; }
    button { font: inherit; cursor: pointer; }
    .mark { position: absolute; left: 0; top: 0; width: 20px; height: 20px; padding: 0; border: 0; background: none;
      display: grid; place-items: center; pointer-events: auto; }
    .mark[hidden], .card[hidden] { display: none; }
    .mark::before { content: ""; width: 7px; height: 7px; box-sizing: border-box; border-radius: 50%;
      border: 1.5px solid #5f7a72; background: #fff; }
    .mark.notable::before { content: "!"; width: 14px; height: 14px; border: 1px solid #fff; background: #b35f00; color: #fff;
      font: 700 10px/12px system-ui, sans-serif; text-align: center; }
    .mark:hover::before, .mark[aria-expanded=true]::before { outline: 2px solid #1d5c4d; }
    :focus-visible { outline: 2px solid #1d5c4d; outline-offset: 1px; border-radius: 6px; }
    .card { position: absolute; z-index: 1; width: 270px; box-sizing: border-box; padding: 12px; pointer-events: auto;
      background: light-dark(#fff, #212524); color: light-dark(#1c2321, #e9eceb); border: 1px solid light-dark(#cdd4d0, #454d4a);
      border-radius: 8px; box-shadow: 0 6px 24px #0003; font: 13px/1.45 system-ui, sans-serif; }
    .card strong { display: block; overflow-wrap: anywhere; }
    .card small { color: light-dark(#59635f, #a3ada9); font-size: 12px; }
    .card ul { margin: 8px 0; padding: 0; list-style: none; }
    .card li { margin: 4px 0; padding-left: 16px; position: relative; overflow-wrap: anywhere; }
    .card li::before { content: ""; position: absolute; left: 2px; top: 6px; width: 7px; height: 7px; border-radius: 50%; background: #8b9994; }
    .card li.notable::before { background: #b35f00; }
    .card button { width: 100%; margin-top: 10px; padding: 7px; border: 0; border-radius: 6px; background: #1d5c4d; color: #fff; font-weight: 600;
      display: flex; align-items: center; justify-content: center; gap: 6px; }
    .card svg { width: 16px; height: 16px; }
  </style><div class="card" role="dialog" aria-label="Pivot" hidden></div>`;
  const card = layer.querySelector(".card");
  const logo = document.createElement("template");
  logo.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5 6.5 12 19 19" fill="none" stroke="#fff" stroke-width="2.5"/>
    <circle cx="6.5" cy="12" r="4.5" fill="#f0b35e"/><circle cx="19" cy="5" r="3" fill="#fff"/><circle cx="19" cy="19" r="3" fill="#fff"/></svg>`;

  /** Text node or link element -> its marks: { item, box(), button } */
  const marksOf = new Map();
  const seenText = new WeakMap();
  const groups = new Map(); // Connection key -> the different items that share it.
  let openMark = null;
  let stopped = false;

  // ---- Finding things to check

  const pendingText = new Set();
  const pendingLinks = new Set();
  let scanTimer;
  let scanning = false;

  function collect(root) {
    if (root === host) return;
    if (root.nodeType === Node.TEXT_NODE) {
      const parent = root.parentElement;
      if (parent && !SKIP.has(parent.tagName.toUpperCase()) && !parent.isContentEditable) pendingText.add(root);
      return;
    }
    if (root.nodeType === Node.ELEMENT_NODE) {
      if (SKIP.has(root.tagName.toUpperCase())) return;
      if (root.tagName === "A") pendingLinks.add(root);
      const shadow = globalThis.chrome?.dom?.openOrClosedShadowRoot?.(root) ?? root.shadowRoot;
      if (shadow) {
        observer.observe(shadow, WATCH);
        collect(shadow);
      }
    }
    for (const child of root.childNodes) collect(child);
  }

  function scanSoon() {
    if (stopped || scanTimer || scanning) return;
    scanTimer = setTimeout(scan, 200);
  }

  const take = (set, count) => {
    const taken = [...set].slice(0, count);
    for (const entry of taken) set.delete(entry);
    return taken;
  };

  async function scan() {
    scanTimer = null;
    scanning = true;
    const nodes = take(pendingText, BATCH).filter((node) => {
      const text = node.data;
      if (!node.isConnected || seenText.get(node) === text) return false;
      seenText.set(node, text);
      forget(node);
      return text.length < 50_000 && MIGHT_MATCH.test(text);
    });
    const links = take(pendingLinks, BATCH).filter(
      (link) => link.isConnected && /^(https?|mailto):$/.test(link.protocol) && link.hostname !== location.hostname,
    );
    if (nodes.length || links.length) {
      const texts = nodes.map((node) => node.data);
      const found = await send({ type: "scan", texts, links: links.map((link) => link.href) });
      if (stopped) return;
      found?.texts.forEach((matches, i) => {
        // Skip text that changed while we waited. The observer has already queued it again.
        if (nodes[i].isConnected && nodes[i].data === texts[i]) matches.forEach((match) => addText(nodes[i], match));
      });
      found?.links.forEach((item, i) => {
        const link = links[i];
        forget(link);
        // A link whose own text already carries a marker doesn't need a second one.
        const marked = [...marksOf.keys()].some((node) => node !== link && link.contains(node));
        if (item && link.isConnected && !marked) addMark(link, item, () => link.getClientRects(), { onlyIfNotable: true });
      });
      refresh();
    }
    scanning = false;
    if (pendingText.size || pendingLinks.size) scanSoon();
  }

  async function send(message) {
    try {
      return await chrome.runtime.sendMessage(message);
    } catch {
      stop(); // Pivot was updated or removed while this page stayed open.
      return null;
    }
  }

  // ---- Markers

  function addText(node, { start, end, item }) {
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    addMark(node, item, () => range.getClientRects());
  }

  function addMark(owner, item, rects, { onlyIfNotable = false } = {}) {
    if (layer.childElementCount > MAX_MARKERS) return;
    const button = document.createElement("button");
    button.className = "mark";
    button.hidden = true;
    const mark = { item, rects, button, onlyIfNotable, element: owner.nodeType === Node.TEXT_NODE ? owner.parentElement : owner };
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      openMark === mark ? closeCard() : openCard(mark);
    });
    layer.append(button);
    if (!marksOf.has(owner)) marksOf.set(owner, []);
    marksOf.get(owner).push(mark);
  }

  function forget(owner) {
    for (const mark of marksOf.get(owner) ?? []) {
      mark.button.remove();
      if (openMark === mark) closeCard();
    }
    marksOf.delete(owner);
  }

  const relatedTo = (item) =>
    [
      ...item.connections.map(({ kind, key, member, name }) => ({
        kind,
        name,
        values: [...(groups.get(key) ?? [])].filter((v) => v !== member),
      })),
      ...similarTo(item),
    ].filter(({ values }) => values.length);

  // ---- Emails that look like variations of one name

  const LONG_LIST = 300; // Keep in step with src/lib/patterns.js.
  let similar = { compared: 0, groups: [] };
  let comparedEmails = "";

  function similarTo(item) {
    if (item.type !== "email") return [];
    const own = item.value.toLowerCase();
    return similar.groups
      .filter(({ members }) => members.includes(own))
      .map(({ members }) => ({ kind: "name", of: similar.compared, values: members.filter((m) => m !== own) }));
  }

  async function compareNames(marks) {
    const emails = [...new Set(marks.filter(({ item }) => item.type === "email").map(({ item }) => item.value.toLowerCase()))].sort();
    const key = emails.join(" ");
    if (key === comparedEmails) return;
    comparedEmails = key;
    const found = await send({ type: "names", emails });
    if (!found || stopped || key !== comparedEmails) return;
    similar = found;
    refresh();
  }

  const similarText = ({ values, of }) =>
    `Similar name to ${values.length} other${values.length === 1 ? "" : "s"}, of ${of} common email addresses on this page`;
  const isReason = (r) => r.kind === "inbox" || (r.kind === "name" && r.of <= LONG_LIST);
  const describe = (r) => (r.kind === "name" ? similarText(r) : RELATED[r.kind](r.values.length, r.name));

  const agesFor = (item) => item.domains.map((domain) => ages.get(domain)).filter(Boolean);
  const signsFor = (item) => agesFor(item).reduce((total, age) => total + age.signs, item.signs);

  const reasonsFor = (item) => [
    ...item.reasons,
    ...agesFor(item).flatMap((age) => age.reasons),
    ...relatedTo(item).filter(isReason).map(describe),
  ];

  // ---- Automatic age checks, off unless the person turned them on

  const ages = new Map(); // Registered domain -> { reasons, background, signs }
  let checkAges = false;
  let checking = false;

  async function checkVisibleAges() {
    if (!checkAges || checking || stopped) return;
    const wanted = new Set();
    for (const { item, visible } of [...marksOf.values()].flat()) {
      if (!visible) continue;
      for (const domain of item.domains) {
        const ownSite = location.hostname === domain || location.hostname.endsWith(`.${domain}`);
        if (!ages.has(domain) && !ownSite) wanted.add(domain);
      }
    }
    if (!wanted.size) return;
    checking = true;
    const batch = [...wanted].slice(0, 3); // Small batches, so markers update as answers arrive.
    const answers = await send({ type: "ages", domains: batch });
    checking = false;
    if (!answers) return; // Turned off meanwhile, or failed. Try again when the page next moves.
    for (const domain of batch) ages.set(domain, answers[domain]);
    refresh();
  }

  const useSetting = (value) => {
    checkAges = value === true;
    checkVisibleAges();
  };
  chrome.storage.local.get("checkAges").then((saved) => useSetting(saved.checkAges));
  chrome.storage.local.onChanged.addListener((changes) => {
    if (changes.checkAges && !stopped) useSetting(changes.checkAges.newValue);
  });

  // ---- Colors and counts

  let lastCount = 0;
  function refresh() {
    for (const owner of marksOf.keys()) if (!owner.isConnected) forget(owner);
    groups.clear();
    const marks = [...marksOf.values()].flat();
    for (const { item } of marks) {
      for (const { key, member } of item.connections) {
        if (!groups.has(key)) groups.set(key, new Set());
        groups.get(key).add(member);
      }
    }
    compareNames(marks);
    const notable = new Set();
    for (const mark of marks) {
      const { item, button } = mark;
      const stands = reasonsFor(item).length > 0;
      mark.shown = stands || !mark.onlyIfNotable;
      if (stands) notable.add(item.value);
      button.classList.toggle("notable", stands);
      button.tabIndex = stands ? 0 : -1;
      button.setAttribute("aria-label", `${stands ? "Worth investigating" : "Look into"}: ${item.value}`);
    }
    if (window === top && notable.size !== lastCount) {
      lastCount = notable.size;
      send({ type: "count", count: lastCount });
    }
    place();
  }

  // ---- Keeping markers beside their text

  let frame;
  const placeSoon = () => (frame ??= requestAnimationFrame(place));

  /** Is this spot scrolled out of its container, or behind a dialog or sticky header? */
  function covered(element, x, y) {
    for (let el = element; el && el !== document.body; el = el.parentElement) {
      if (getComputedStyle(el).overflow === "visible") continue;
      const box = el.getBoundingClientRect();
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) return true;
    }
    const hit = document.elementFromPoint(x, y);
    if (!hit || hit === host || hit.contains(element) || element.contains(hit)) return false;
    for (let el = hit; el && !el.contains(element); el = el.parentElement) {
      if (getComputedStyle(el).position !== "static" && getComputedStyle(el).position !== "relative") return true;
    }
    return false;
  }

  function place() {
    cancelAnimationFrame(frame);
    frame = null;
    // Read every position first and write afterwards, so the browser lays the page out only once.
    const moves = [...marksOf.values()].flat().map((mark) => {
      const box = [...mark.rects()].at(-1);
      const inView = box?.width && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
      const visible =
        inView &&
        mark.element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        !covered(mark.element, (box.left + box.right) / 2, (box.top + box.bottom) / 2);
      return { mark, box: visible ? box : null };
    });
    for (const { mark, box } of moves) {
      mark.visible = Boolean(box);
      mark.button.hidden = !box || !mark.shown;
      if (box) mark.button.style.transform = `translate(${Math.min(box.right - 8, innerWidth - 20)}px, ${Math.max(box.top - 11, 0)}px)`;
    }
    if (openMark) openMark.button.hidden ? closeCard() : placeCard();
    checkVisibleAges();
  }

  // ---- The card behind each marker

  function openCard(mark) {
    closeCard();
    openMark = mark;
    const { item } = mark;
    const related = relatedTo(item);
    const reasons = reasonsFor(item);
    const unasked = item.domains.some((domain) => !ages.has(domain));
    const quiet = [
      ...item.background,
      ...agesFor(item).flatMap((age) => age.background),
      ...(unasked ? ["Domain age not checked yet"] : []),
      ...related.filter((r) => !isReason(r)).map(describe),
    ];

    const make = (tag, text, className = "") => Object.assign(document.createElement(tag), { textContent: text, className });
    const list = make("ul", "");
    list.append(...reasons.map((r) => make("li", r, "notable")), ...quiet.map((r) => make("li", r)));
    const pivot = make("button", "Pivot");
    pivot.prepend(logo.content.cloneNode(true));
    pivot.addEventListener("click", () => {
      send({ type: "pivot", text: item.text, related });
      closeCard();
    });
    card.replaceChildren(
      make("small", reasons.length ? "Worth investigating" : `Nothing stands out in this ${TITLES[item.type]} itself`),
      make("strong", item.value),
      ...(list.childElementCount ? [list] : []),
      make("small", signsFor(item) > 1 ? "Together, a stronger reason to look. Still not proof." : reasons.length ? "A reason to look, not proof of abuse." : "That's not a clean bill of health."),
      pivot,
    );
    card.hidden = false;
    mark.button.setAttribute("aria-expanded", "true");
    placeCard();
    pivot.focus({ preventScroll: true });
  }

  function placeCard() {
    const at = openMark.button.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = card;
    const below = at.bottom + 4;
    card.style.left = `${Math.max(8, Math.min(at.left, innerWidth - width - 8))}px`;
    card.style.top = `${below + height < innerHeight ? below : Math.max(8, at.top - height - 4)}px`;
  }

  function closeCard() {
    openMark?.button.removeAttribute("aria-expanded");
    openMark = null;
    card.hidden = true;
  }

  // ---- Following the page

  const WATCH = { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open", "href"] };
  const observer = new MutationObserver((changes) => {
    let gone = false;
    for (const change of changes) {
      if (change.target === host) continue;
      if (change.type === "childList") {
        change.addedNodes.forEach(collect);
        gone ||= change.removedNodes.length > 0;
      } else if (change.type === "characterData") collect(change.target);
      else if (change.attributeName === "href") pendingLinks.add(change.target);
    }
    if (pendingText.size || pendingLinks.size) scanSoon();
    if (gone && [...marksOf.keys()].some((owner) => !owner.isConnected)) refresh();
    if (!host.isConnected && !stopped) document.documentElement.append(host);
    placeSoon();
  });

  const ends = new AbortController();
  const listen = (target, type, handler) => target.addEventListener(type, handler, { capture: true, passive: true, signal: ends.signal });
  for (const type of ["scroll", "load", "transitionend", "animationend"]) listen(document, type, placeSoon);
  listen(window, "resize", placeSoon);
  listen(document, "pointerdown", (event) => event.target !== host && closeCard());
  listen(document, "keydown", (event) => event.key === "Escape" && closeCard());

  function stop() {
    stopped = true;
    globalThis.pivotMarkers = false;
    ends.abort();
    observer.disconnect();
    clearTimeout(scanTimer);
    cancelAnimationFrame(frame);
    host.remove();
  }

  /** What this frame shows, for the checklist in the side panel. A row usually means one account. */
  function summarize() {
    const rows = new Map();
    return [...marksOf.values()].flat().map(({ item, element }) => {
      const row = element.closest("tr, [role=row], li, article") ?? element;
      if (!rows.has(row)) rows.set(row, `${frameId}:${rows.size}`);
      return { ...item, row: rows.get(row) };
    });
  }
  const frameId = Math.random().toString(36).slice(2);

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "summarize" && !stopped) send({ type: "summary", id: message.id, items: summarize() });
    if (message.type !== "stop" || stopped) return;
    // Frames built from inline HTML have no address of their own, but share their page's origin.
    const site = URL.canParse(origin) ? new URL(origin).hostname : null;
    if (message.patterns.some((p) => p === "*://*/*" || p === `*://${site}/*`)) {
      if (window === top) send({ type: "count", count: 0 });
      stop();
    }
  });

  document.documentElement.append(host);
  observer.observe(document.documentElement, WATCH);
  collect(document.body);
  scanSoon();
})();
