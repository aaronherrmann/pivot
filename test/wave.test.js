import test from "node:test";
import assert from "node:assert/strict";
import { baseName, findSimilarNames, inboxOf, oneLetterApart } from "../src/lib/patterns.js";
import { createScanner } from "../src/lib/scan.js";
import { compare, suggest } from "../src/lib/wave.js";
import { domains, fakeNet, networks, throwawayEmail } from "./helpers.js";

const TOR = "https://check.torproject.org/torbulkexitlist";

/** Each string is one row of a page. */
async function page(...rows) {
  const { net } = fakeNet({ [TOR]: { body: Array.from({ length: 200 }, (_, i) => `9.9.9.${i}`).join("\n") } });
  const found = await createScanner({ net, domains, networks, throwawayEmail }).texts(rows);
  return found.flatMap((matches, row) => matches.map(({ item }) => ({ ...item, row })));
}

test("names are compared without dots, dashes, tags and ending numbers", () => {
  assert.equal(baseName("Sunny.Reviews-02+x@gmail.com"), "sunnyreviews");
  assert.equal(inboxOf("jo.smith+7@googlemail.com"), "josmith@gmail.com");
  assert.ok(oneLetterApart("sunny", "suny") && oneLetterApart("suny", "sunny") && oneLetterApart("sunny", "sunni"));
  assert.ok(!oneLetterApart("sunny", "sunny") && !oneLetterApart("sunny", "snuny"));
});

test("a wave is found across providers, with a misspelling added", () => {
  const { compared, groups } = findSimilarNames([
    "sunnyday01@gmail.com", "sunny.day02@outlook.com", "sunnyday03@proton.me", "sunyday04@gmail.com", "maria.lopez@gmail.com",
  ]);
  assert.equal(compared, 5);
  assert.deepEqual(groups.map((g) => g.members.length), [4]);
});

test("ordinary lists aren't a wave", () => {
  const none = (...emails) => assert.deepEqual(findSimilarNames(emails).groups, []);
  none("john.smith1@gmail.com", "johnsmith2@gmail.com"); // A pair is never enough.
  none("anna1@gmail.com", "anna2@gmail.com", "anna3@gmail.com"); // Too short to mean much.
  none("info@one.com", "info@two.com", "support@three.com", "info@four.com"); // Not personal addresses.
  none("maria1@gmail.com", "marie2@gmail.com", "mario3@gmail.com"); // Misspellings can't start a group.
  none("joan.smith@gmail.com", "joansmith+a@gmail.com", "joansmith+b@gmail.com"); // One inbox, flagged separately.
});

test("suggests acting on a group only when two signals agree about the same accounts", async () => {
  const result = compare(await page(
    "sunnyday01@gmail.com 54.239.30.11", "sunnyday02@outlook.com 54.239.30.12", "sunnyday03@proton.me 18.9.22.69", "maria.lopez@gmail.com 197.251.128.1",
  ));
  const { kind, groups: [{ accounts }], missing } = suggest(result, "no");
  assert.equal(kind, "group");
  assert.deepEqual(accounts, ["sunnyday01@gmail.com", "sunnyday02@outlook.com"]);
  assert.deepEqual(missing, []);
});

test("one signal alone isn't enough, until the reviewer adds a second", async () => {
  const result = compare(await page("sunnyday01@gmail.com", "sunnyday02@outlook.com", "sunnyday03@proton.me", "maria.lopez@gmail.com"));
  assert.equal(suggest(result, "no").kind, "mixed");
  const confirmed = suggest(result, "yes");
  assert.equal(confirmed.kind, "group");
  assert.equal(confirmed.groups[0].accounts.length, 3);
});

test("sharing a mobile carrier or a publishing service ends in leave them alone", async () => {
  const result = compare(await page("ann.berg@gmail.com 172.58.44.7 a.my.canva.site", "tom.reyes@gmail.com 172.58.44.90 b.my.canva.site"));
  assert.deepEqual([result.sources.length, result.services.length], [1, 1]);
  for (const answer of ["yes", "no", "unsure"]) assert.equal(suggest(result, answer).kind, "leave");
  assert.match(suggest(result, "no").text, /ordinary people share/);
});

test("unchecked or failed domains are never reported as clean", async () => {
  const items = await page("a@example.com", "b@example.org");
  assert.match(suggest(compare(items), "no").missing[0], /2 domain ages not checked/);
  const ages = { "example.com": { isNew: false }, "example.org": { failed: true } };
  assert.match(suggest(compare(items, ages), "no").missing[0], /1 domain age not checked/);
});

test("new domains count as a signal", async () => {
  const items = await page("a@example.com 54.239.30.11", "b@example.org 54.239.30.12", "c@example.net 18.9.22.69");
  const ages = { "example.com": { isNew: true }, "example.org": { isNew: true }, "example.net": { isNew: false } };
  assert.deepEqual(suggest(compare(items, ages), "no").groups[0].accounts, ["a@example.com", "b@example.org"]);
});

test("two unrelated waves stay separate", async () => {
  const result = compare(await page(
    "sunnyday01@gmail.com", "sunnyday02@gmail.com", "sunnyday03@gmail.com", "joan.smith@gmail.com", "joansmith+a@gmail.com",
  ));
  const { groups } = suggest(result, "yes");
  assert.deepEqual(groups.map((g) => g.accounts.length), [3, 2]);
});
