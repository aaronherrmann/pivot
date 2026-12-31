import test from "node:test";
import assert from "node:assert/strict";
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

test("links are reported only when something stands out", async () => {
  const { scanner } = setup();
  const links = await scanner.links(["https://form.jotform.com/1", "https://example.com/", "http://192.168.0.1/"]);
  assert.deepEqual(links.map((l) => l?.value), ["form.jotform.com", undefined, undefined]);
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
  assert.equal(item.combined, true);
  assert.match(item.background[0], /Wrapped inside a link to example\.com/);
  assert.match(item.text, /^paypal-login\.top\/ example\.com/);
  const [[quiet]] = await scanner.texts(["https://example.com/r?url=https%3A%2F%2Fexample.net"]);
  assert.deepEqual([quiet.item.value, quiet.item.reasons.length], ["example.com", 0]);
});

test("email links are checked too", async () => {
  const { scanner } = setup();
  const links = await scanner.links(["mailto:a@example.com,b%40mailinator.com?subject=hi", "mailto:a@example.com"]);
  assert.deepEqual(links.map((l) => l?.value), ["b@mailinator.com", undefined]);
});
