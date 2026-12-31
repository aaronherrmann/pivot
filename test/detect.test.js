import test from "node:test";
import assert from "node:assert/strict";
import { detect, locate } from "../src/lib/detect.js";
import { domains } from "./helpers.js";

const values = (text) => detect(text, domains).map((i) => `${i.type}:${i.value}`);

test("finds each type in ordinary text, in order", () => {
  assert.deepEqual(values("User bob@mail.example.com came from 8.8.8.8, posting https://Evil.example.co.uk/a?b=1."), [
    "email:bob@mail.example.com",
    "ip:8.8.8.8",
    "domain:evil.example.co.uk",
  ]);
});

test("understands defanged text", () => {
  assert.deepEqual(values("hxxps://bad[.]example[.]com/x 1[.]1[.]1[.]1 me[at]example(dot)com"), [
    "domain:bad.example.com",
    "ip:1.1.1.1",
    "email:me@example.com",
  ]);
});

test("ignores things that only look like indicators", () => {
  assert.deepEqual(values("report.pdf 999.1.1.1 12:30:45 v1.2.3 e.g. readme.txt co.uk"), []);
});

test("uses the real host when a link disguises it", () => {
  assert.deepEqual(values("https://google.com@evil.com/login"), ["domain:evil.com"]);
});

test("handles ports, IPv6 and IP links", () => {
  assert.deepEqual(values("8.8.4.4:443 2001:4860:4860::8888 http://9.9.9.9/x [2606:4700::1111]:80"), [
    "ip:8.8.4.4",
    "ip:2001:4860:4860::8888",
    "ip:9.9.9.9",
    "ip:2606:4700::1111",
  ]);
});

test("marks internal addresses", () => {
  for (const ip of ["10.0.0.1", "192.168.1.1", "100.64.0.1", "::1", "fe80::1", "2001:db8::1"]) {
    assert.equal(detect(ip, domains)[0]?.reserved, true, ip);
  }
  assert.equal(detect("172.32.0.1", domains)[0].reserved, false);
});

test("international domains become their registered form", () => {
  assert.deepEqual(values("bücher.de"), ["domain:xn--bcher-kva.de"]);
});

test("removes duplicates and keeps the path", () => {
  const found = detect("docs.google.com/forms/d/1 docs.google.com", domains);
  assert.equal(found.length, 1);
  assert.equal(found[0].path, "/forms/d/1");
});

test("separates the registered domain from shared hosting", () => {
  assert.equal(domains.registrable("a.b.example.co.uk"), "example.co.uk");
  assert.equal(domains.registrable("someone.github.io"), "github.io");
  assert.equal(domains.sharedSuffix("someone.github.io"), "github.io");
  assert.equal(domains.sharedSuffix("example.com"), null);
});

test("positions point at the original text, even when it was defanged", () => {
  const text = "see hxxps://bad[.]example[.]com/x, then 1[.]1[.]1[.]1 and me[at]example(dot)com.";
  assert.deepEqual(
    locate(text, domains).map(({ start, end }) => text.slice(start, end)),
    ["hxxps://bad[.]example[.]com/x", "1[.]1[.]1[.]1", "me[at]example(dot)com"],
  );
});

test("page scanning skips file names and missing spaces, but keeps real links", () => {
  const strict = (text) => locate(text, domains, { strict: true }).map((f) => f.indicator.value);
  assert.deepEqual(strict("Edit README.md and main.rs. It ended.Then example.com, www.rust.rs"), ["example.com", "www.rust.rs"]);
});

test("finds addresses wrapped inside other links", () => {
  assert.deepEqual(values("https://example.com/r?url=https%3A%2F%2Fwww.example.net%2Fa&x=1"), ["domain:example.com", "domain:www.example.net"]);
  assert.deepEqual(values("example.com/r?url=https%3A%2F%2Fexample.net"), ["domain:example.com", "domain:example.net"]);
  const twice = `https://example.com/?u=${encodeURIComponent(`https://example.org/?u=${encodeURIComponent("https://example.net/")}`)}`;
  assert.deepEqual(values(twice), ["domain:example.com", "domain:example.org", "domain:example.net"]);
  assert.deepEqual(values("https://login.example.com/?next=https%3A%2F%2Fwww.example.com%2Fhome"), ["domain:login.example.com"]);
  assert.deepEqual(values("https://example.com/100%/x"), ["domain:example.com"]);
});
