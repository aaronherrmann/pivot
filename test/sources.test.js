import test from "node:test";
import assert from "node:assert/strict";
import { detect } from "../src/lib/detect.js";
import { sources } from "../src/sources/index.js";
import { domains, fakeNet, networks, throwawayEmail } from "./helpers.js";

const TOR = "https://check.torproject.org/torbulkexitlist";
const now = Date.parse("2026-12-31T00:00:00Z");
const filler = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join("\n");

async function run(id, text, routes = {}) {
  const source = sources.find((s) => s.id === id);
  const [indicator] = detect(text, domains);
  if (!source.applies(indicator)) return { result: "skipped" };
  const { net, calls } = fakeNet(routes);
  return { result: await source.lookup(indicator, { net, domains, networks, throwawayEmail, now }), calls };
}

const rdap = (domain, events) => ({
  [`https://rdap.org/domain/${domain}`]: {
    finalUrl: `https://registry.example/domain/${domain}`,
    body: { events: Object.entries(events).map(([eventAction, eventDate]) => ({ eventAction, eventDate })) },
  },
});

test("domain age: new, old, and registered again", async () => {
  const fresh = await run("domain-age", "x.new-shop.com", rdap("new-shop.com", { registration: "2026-12-28T00:00:00Z" }));
  assert.equal(fresh.result.level, "notable");
  assert.match(fresh.result.headline, /new-shop\.com was registered 3 days ago/);

  const old = await run("domain-age", "old.com", rdap("old.com", { registration: "2001-01-01T00:00:00Z" }));
  assert.equal(old.result.level, "context");
  assert.match(old.result.headline, /25 years/);

  const form = await run("domain-age", "form.jotform.com", rdap("jotform.com", { registration: "2005-11-09" }));
  assert.match(form.result.shows, /not of the page/);

  const again = await run(
    "domain-age",
    "me@old.com",
    rdap("old.com", { registration: "2001-01-01T00:00:00Z", reregistration: "2026-12-25T00:00:00Z" }),
  );
  assert.equal(again.result.level, "notable");
  assert.match(again.result.checkNext, /older than the domain/);
});

test("domain age: a missing registry isn't confused with a missing domain", async () => {
  const url = "https://rdap.org/domain/thing.de";
  const noRegistry = await run("domain-age", "thing.de", { [url]: { status: 404 } });
  assert.equal(noRegistry.result.level, "unknown");
  const noDomain = await run("domain-age", "thing.de", {
    [url]: { status: 404, finalUrl: "https://registry.example/domain/thing.de" },
  });
  assert.match(noDomain.result.headline, /doesn't appear to be registered/);
});

test("domain age: sends only the registered domain, and skips mainstream email", async () => {
  const { calls } = await run("domain-age", "secret.name@mail.old.com", rdap("old.com", { registration: "2001-01-01" }));
  assert.deepEqual(calls, ["https://rdap.org/domain/old.com"]);
  assert.equal((await run("domain-age", "a@gmail.com")).result, "skipped");
});

test("Tor: listed, not listed, and never clean when the list is broken", async () => {
  const body = `${filler(200, (i) => `9.9.9.${i}`)}\n`;
  assert.equal((await run("tor-exit", "9.9.9.7", { [TOR]: { body } })).result.level, "notable");
  assert.equal((await run("tor-exit", "8.8.8.8", { [TOR]: { body } })).result.level, "clear");
  await assert.rejects(run("tor-exit", "8.8.8.8", { [TOR]: { body: "" } }), /incomplete/);
  assert.equal((await run("tor-exit", "2001:4860:4860::8888")).result.level, "unknown");
  assert.equal((await run("tor-exit", "10.0.0.1")).result, "skipped");
});

test("throwaway email: matches subdomains, and explains a clean result", async () => {
  assert.equal((await run("disposable-email", "a@eu.mailinator.com")).result.level, "notable");
  const clean = (await run("disposable-email", "a@outlook.com")).result;
  assert.equal(clean.level, "clear");
  assert.match(clean.doesntProve, /nothing about the person/);
});

test("network operator: names each kind of network without sending anything", async () => {
  const cases = {
    "172.58.0.1": /T-Mobile USA is a mobile carrier/,
    "197.251.128.1": /Run by Ghana Telecommunications/,
    "54.239.28.85": /Not a home connection: Amazon/,
    "2606:4700::1111": /Cloudflare/,
    "18.9.22.69": /Run by|Amazon/,
    "192.168.0.1": /internal address/,
  };
  for (const [ip, expected] of Object.entries(cases)) {
    const { result, calls } = await run("network-operator", ip);
    assert.match(result.headline, expected);
    assert.deepEqual(calls, []);
  }
});

test("lookalike: borrowed names count, the company's own and honest uses don't", async () => {
  const headline = async (text) => (await run("lookalike", text)).result?.headline;
  assert.match(await headline("paypal-login.com"), /PayPal's name/);
  assert.match(await headline("help@paypa1.com"), /PayPal's name/);
  assert.match(await headline("paypal.com.example.net"), /PayPal's name/);
  assert.match(await headline("microsoft-billing.weebly.com"), /Microsoft's name/);
  assert.match(await headline("xn--pple-43d.com"), /outside basic English/);
  for (const fine of ["www.paypal.com", "amazon.co.uk", "pineapple.com", "discord.example.com", "docs.google.com", "notpaypalish.com"]) {
    assert.equal(await headline(fine), undefined, fine);
  }
});

test("site service: form builders, shared hosting, shorteners, ordinary sites", async () => {
  const headline = async (text) => (await run("site-service", text)).result?.headline;
  assert.equal(await headline("https://docs.google.com/forms/d/1"), "Anyone can publish on Google Forms");
  assert.equal(await headline("https://form.jotform.com/1"), "Anyone can publish on Jotform");
  assert.equal(await headline("someone.github.io"), "Anyone can publish on github.io");
  assert.match(await headline("bit.ly/abc"), /shortener/);
  assert.match(await headline("a@outlook.com"), /ordinary Outlook/);
  assert.equal(await headline("example.com"), undefined);
});
