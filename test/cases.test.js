// Runs the documented test cases against the page markers and every check that applies.
// If one fails, decide whether the code or the case is wrong. See docs/test-cases.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { detect } from "../src/lib/detect.js";
import { createScanner } from "../src/lib/scan.js";
import { findSimilarNames } from "../src/lib/patterns.js";
import { sources } from "../src/sources/index.js";
import { domains, fakeNet, networks, throwawayEmail } from "./helpers.js";

const { cases, leaveAlone, pages } = JSON.parse(readFileSync(new URL("./cases.json", import.meta.url), "utf8"));
const now = Date.parse("2026-12-31T00:00:00Z");
const TOR = "https://check.torproject.org/torbulkexitlist";

function setup(registered = {}) {
  const routes = { [TOR]: { body: Array.from({ length: 200 }, (_, i) => `9.9.9.${i}`).join("\n") } };
  for (const [domain, date] of Object.entries(registered)) {
    routes[`https://rdap.org/domain/${domain}`] = {
      finalUrl: `https://registry.example/domain/${domain}`,
      body: { events: [{ eventAction: "registration", eventDate: `${date}T00:00:00Z` }] },
    };
  }
  const { net, calls } = fakeNet(routes);
  return { context: { net, domains, networks, throwawayEmail, now }, calls };
}

/** What the page shows before anyone clicks. */
async function markerFor(text) {
  const { context, calls } = setup();
  const [[found]] = await createScanner(context).texts([text]);
  assert.ok(calls.every((url) => url === TOR), `marking a page must send nothing about it: ${calls}`);
  return found.item.reasons.length ? "orange" : "ring";
}

for (const { id, title, select, marker, given, expect } of cases) {
  test(`case ${id}: ${title}`, async () => {
    assert.equal(await markerFor(select), marker, "marker");

    const [indicator] = detect(select, domains);
    const { context, calls } = setup(given?.registered);
    const results = {};
    for (const source of sources.filter((s) => s.applies(indicator))) {
      const result = await source.lookup(indicator, context);
      if (result) results[source.id] = result;
    }

    for (const { check, level, says, warns, next } of expect) {
      const result = results[check];
      assert.ok(result, `${check} should have something to say`);
      assert.equal(result.level, level, check);
      assert.ok(result.shows.includes(says), `${check} shows: ${result.shows}`);
      assert.ok(result.doesntProve.includes(warns), `${check} doesn't prove: ${result.doesntProve}`);
      assert.ok(result.checkNext.includes(next), `${check} check next: ${result.checkNext}`);
    }
    for (const [check, result] of Object.entries(results)) {
      assert.ok(result.doesntProve && result.checkNext, `${check} must give limits and a next step`);
    }
    if (indicator.type === "email") {
      const name = indicator.value.split("@")[0];
      assert.ok(!calls.some((url) => url.includes(name)), "checks must never send the part before the @");
    }
  });
}

test("ordinary items never get an orange marker", async () => {
  for (const { select, why } of leaveAlone) assert.equal(await markerFor(select), "ring", `${select}: ${why}`);
});

for (const { id, title, emails, orange } of pages) {
  test(`page ${id}: ${title}`, () => {
    const flagged = findSimilarNames(emails).groups.flatMap((group) => group.members);
    assert.equal(flagged.length, orange);
  });
}
