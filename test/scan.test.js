import test from "node:test";
import assert from "node:assert/strict";
import { createAgeChecker } from "../src/lib/ages.js";
import { createScanner } from "../src/lib/scan.js";
import { domains, fakeNet, networks, throwawayEmail } from "./helpers.js";

const TOR = "https://check.torproject.org/torbulkexitlist";
const setup = () => {
  const body = Array.from({ length: 200 }, (_, i) => `9.9.9.${i}`).join("\n");
  const { net, calls } = fakeNet({ [TOR]: { body } });
  return { scanner: createScanner({ net, domains, networks, throwawayEmail }), calls };
};

test("scanning a page contacts nobody except to download the Tor list once", async () => {
  const { scanner, calls } = setup();
  const [found] = await scanner.texts(["9.9.9.7 8.8.8.8 a@mailinator.com paypal-login.com example.com 10.0.0.1"]);
  assert.deepEqual(found.map((f) => f.item.value), ["9.9.9.7", "8.8.8.8", "a@mailinator.com", "paypal-login.com", "example.com"]);
  assert.deepEqual(found.map((f) => f.item.reasons.length > 0), [true, true, true, true, false]);
  assert.deepEqual(calls, [TOR]);
});

test("addresses that share an inbox share a key, and different ones don't", async () => {
  const { scanner } = setup();
  const [found] = await scanner.texts(["jo.smith@gmail.com josmith+2@googlemail.com jo.smith@outlook.com josmith@outlook.com a+1@corp.com a@corp.com"]);
  const inbox = found.map((f) => f.item.connections.find((c) => c.kind === "inbox")?.key);
  assert.equal(inbox[0], inbox[1]);
  assert.notEqual(inbox[2], inbox[3]);
  assert.equal(inbox[4], undefined);
});

test("links say whether anything stands out", async () => {
  const { scanner } = setup();
  const links = await scanner.links(["https://form.jotform.com/1", "https://example.com/", "http://192.168.0.1/"]);
  assert.deepEqual(links.map((l) => l?.value), ["form.jotform.com", "example.com", undefined]);
  assert.deepEqual(links.map((l) => l?.reasons.length), [1, 0, undefined]);
  assert.equal(links[0].text, "form.jotform.com/1");
});

test("a mobile carrier is explained but never raises a warning marker", async () => {
  const { scanner } = setup();
  const [[{ item }]] = await scanner.texts(["172.58.0.1"]);
  assert.deepEqual(item.reasons, []);
  assert.match(item.background[0], /mobile carrier/);
});

test("a wrapped link shows the address that stands out, and both reach the panel", async () => {
  const { scanner } = setup();
  const wrapped = "https://example.com/r?url=https%3A%2F%2Fpaypal-login.top%2F";
  const [[{ item }]] = await scanner.texts([wrapped]);
  assert.equal(item.value, "paypal-login.top");
  assert.equal(item.signs, 2);
  assert.match(item.background[0], /Wrapped inside a link to example\.com/);
  assert.match(item.text, /^paypal-login\.top\/ example\.com/);
  const [[quiet]] = await scanner.texts(["https://example.com/r?url=https%3A%2F%2Fexample.net"]);
  assert.deepEqual([quiet.item.value, quiet.item.reasons.length], ["example.com", 0]);
});

test("email links are checked too", async () => {
  const { scanner } = setup();
  const links = await scanner.links(["mailto:a@example.com,b%40mailinator.com?subject=hi", "mailto:a@example.com"]);
  assert.deepEqual(links.map((l) => l?.value), ["b@mailinator.com", "a@example.com"]);
});

test("only registered domains that could tell us something are offered for age checks", async () => {
  const { scanner } = setup();
  const [found] = await scanner.texts(["https://pay.example.com/x?id=7 a.person@corp.example.org b@gmail.com docs.google.com someone.github.io bit.ly/x 8.8.8.8"]);
  assert.deepEqual(found.map((f) => f.item.domains), [["example.com"], ["example.org"], [], [], [], [], []]);
});

test("age checks ask once per domain, and a failure is shown as unchecked", async () => {
  const day = 86_400_000;
  const registered = (ms) => ({ finalUrl: "https://registry.example/", body: { events: [{ eventAction: "registration", eventDate: new Date(ms).toISOString() }] } });
  const { net, calls } = fakeNet({
    "https://rdap.org/domain/new.com": registered(Date.now() - 3 * day),
    "https://rdap.org/domain/old.com": registered(Date.now() - 3000 * day),
    "https://rdap.org/domain/busy.com": { status: 429 },
  });
  const check = createAgeChecker({ net, domains }, { requests: 10, perMs: 0, backOffMs: 0 });
  const first = await check(["new.com", "old.com", "busy.com"]);
  assert.match(first["new.com"].reasons[0], /registered 3 days ago/);
  assert.equal(first["new.com"].signs, 1);
  assert.deepEqual([first["old.com"].reasons.length, first["old.com"].background.length], [0, 1]);
  assert.match(first["busy.com"].background[0], /couldn't be checked/);
  await check(["new.com", "old.com"]);
  assert.equal(calls.length, 3);
});

test("age checks stay within the registry service's limit", async () => {
  const sent = [];
  const answer = { status: 404, ok: false, url: "https://registry.example/" };
  const net = { recall: (key, ask) => ask(), request: async () => (sent.push(Date.now()), answer) };
  await createAgeChecker({ net, domains }, { requests: 3, perMs: 60, backOffMs: 0 })(
    Array.from({ length: 7 }, (_, i) => `site${i}.com`),
  );
  for (let i = 3; i < sent.length; i++) assert.ok(sent[i] - sent[i - 3] >= 58, `${sent[i] - sent[i - 3]}`);
});
