// The signup checklist: four checks on the page in front of the reviewer, one question, one suggestion.
// docs/runbooks.md has the steps. src/lib/wave.js does the comparing.
import { compare, suggest } from "./lib/wave.js";

const MAX_LOOKUPS = 24;

/** Asks every frame of the page what it shows, and gives them a moment to answer. */
async function readPage(tabId) {
  const id = crypto.randomUUID();
  const items = [];
  let answered = false;
  const collect = (message) => {
    if (message.type !== "summary" || message.id !== id) return;
    answered = true;
    items.push(...message.items);
  };
  chrome.runtime.onMessage.addListener(collect);
  await chrome.tabs.sendMessage(tabId, { type: "summarize", id }).catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 400));
  chrome.runtime.onMessage.removeListener(collect);
  return answered ? items : null;
}

export function createWaveView({ section, el, itemButton, getTabId, onShow }) {
  let items = [];
  let ages = {};
  let timing = "unsure";
  let looking = false;
  let session = 0;

  const text = (content, className = "") => el("p", { className, textContent: content });
  const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
  const step = (title, ...content) => el("li", { className: "step" }, el("h2", { textContent: title }), ...content);
  const groups = (list) =>
    list.map((group) =>
      el(
        "div",
        { className: "group" },
        el("strong", { textContent: group.label }),
        el("div", { className: "items" }, ...[...new Set(group.items.map((i) => i.text.replace(/\/$/, "")))].slice(0, 12).map(itemButton)),
      ),
    );

  async function lookUp(domains) {
    const mine = session;
    looking = true;
    render();
    for (let i = 0; i < domains.length && mine === session; i += 3) {
      const batch = domains.slice(i, i + 3);
      const answers = await chrome.runtime.sendMessage({ type: "ages", domains: batch });
      if (mine !== session) return;
      for (const domain of batch) ages[domain] = answers?.[domain] ?? { reasons: [], background: [`The age of ${domain} couldn't be checked`], failed: true };
      render();
    }
    if (mine !== session) return;
    looking = false;
    render();
  }

  function domainStep(result) {
    const title = "Are any email domains or websites new?";
    if (!result.domains.length) return step(title, text("No custom domains on this page. Everything uses a well-known service."));
    const waiting = result.domains.filter((domain) => !ages[domain]);
    const next = waiting.slice(0, MAX_LOOKUPS);
    const lines = Object.values(ages).flatMap((age) => [...age.reasons, ...age.background]);
    const button = el("button", { type: "button", textContent: `Check ${plural(next.length, "domain")}` });
    button.addEventListener("click", () => lookUp(next));
    return step(
      title,
      text("Under 30 days old is suspicious."),
      ...lines.map((line) => text(line)),
      ...(looking ? [text(`Checking… ${plural(waiting.length, "domain")} left`, "muted")] : []),
      ...(!looking && next.length
        ? [button, text(`Sends ${next.slice(0, 3).join(", ")}${next.length > 3 ? ` and ${next.length - 3} more` : ""} to rdap.org and their registries.`, "muted")]
        : []),
    );
  }

  function timingStep() {
    const options = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]].map(([value, label]) => {
      const input = el("input", { type: "radio", name: "timing", value, checked: timing === value });
      input.addEventListener("change", () => {
        timing = value;
        render();
        section.querySelector(`input[value=${value}]`).focus();
      });
      return el("label", {}, input, ` ${label}`);
    });
    return step(
      "Did the matching accounts sign up close together, or do the same thing first?",
      text("Pivot can't tell. Look at signup times, browser details and first actions in your own tool, including accounts that aren't on this page."),
      el("fieldset", { className: "answers", ariaLabel: "Your answer" }, ...options),
    );
  }

  function suggestion(result) {
    const { headline, text: advice, groups: matches, missing } = suggest(result, timing);
    return el(
      "article",
      { className: "card" },
      el("header", {}, el("span", { textContent: "Suggestion" })),
      el("h2", { textContent: headline }),
      text(advice),
      ...(matches.length ? [el("h3", { textContent: "Why" })] : []),
      ...matches.map(({ reasons, accounts }) =>
        el(
          "div",
          { className: "group" },
          ...reasons.map((reason) => text(reason)),
          el("div", { className: "items" }, ...accounts.slice(0, 30).map(itemButton)),
        ),
      ),
      ...(missing.length ? [el("h3", { textContent: "Still open" }), text(`${missing.join(", and ")}. That isn't a clean result.`)] : []),
      el("h3", { textContent: "Remember" }),
      text("This compares only what the page shows. You make the decision."),
    );
  }

  function render() {
    const result = compare(items, ages);
    const { emails, commonEmails, ips } = result.counts;
    section.replaceChildren(
      el("h1", { textContent: "A wave of similar signups" }),
      text(`Comparing ${plural(emails, "email address", "email addresses")} and ${plural(ips, "IP address", "IP addresses")} on this page. Pivot can't see signups that aren't shown here.`),
      el(
        "ol",
        {},
        domainStep(result),
        step(
          "Do the names follow a pattern?",
          ...(result.names.length
            ? groups(result.names)
            : [text(`No group of three or more similar names among ${plural(commonEmails, "address", "addresses")} at common providers.`)]),
          ...(commonEmails > 300 ? [text("This list is long, so a few names will match by chance.", "muted")] : []),
        ),
        step("Do they share an inbox or an IP address?", ...(result.sources.length ? groups(result.sources) : [text("Nothing shared on this page.")])),
        step(
          "Do their websites use the same publishing service?",
          ...(result.services.length
            ? [...groups(result.services), text("Common on its own. Compare what the pages say.", "muted")]
            : [text("No service is used by more than one link on this page.")]),
        ),
        timingStep(),
      ),
      suggestion(result),
    );
  }

  return {
    hide() {
      session++;
      section.hidden = true;
    },
    async show() {
      const mine = ++session;
      onShow();
      section.hidden = false;
      section.replaceChildren(text("Reading the page…"));
      const found = await readPage(getTabId());
      if (mine !== session) return;
      if (!found) {
        section.replaceChildren(
          el("h1", { textContent: "Pivot can't read this page yet" }),
          text("Turn markers on for this site first. If they're already on, refresh the page and try again."),
        );
        return;
      }
      items = found;
      ages = {};
      timing = "unsure";
      looking = false;
      render();
    },
  };
}
