import test from "node:test";
import assert from "node:assert/strict";
import { detect } from "../src/lib/detect.js";
import { problemWith, teamSearches } from "../src/lib/team-links.js";
import { domains } from "./helpers.js";

const link = (address) => ({ name: "Signups", address });
const urls = (text, ...addresses) => teamSearches(detect(text, domains)[0], addresses.map(link)).map((s) => s.url);

test("fills in the blank, and only for items that fit", () => {
  const ip = "https://admin.example.com/signups?ip={ip}&since=24h";
  const email = "https://admin.example.com/find/{email}";
  const domain = "http://tools.example.com:8080/#d={domain}";
  assert.deepEqual(urls("8.8.8.8", ip, email, domain), ["https://admin.example.com/signups?ip=8.8.8.8&since=24h"]);
  assert.deepEqual(urls("a+b&c@example.org", ip, email, domain).slice(-1), ["http://tools.example.com:8080/#d=example.org"]);
  assert.deepEqual(urls("shop.example.org", ip, email, domain), ["http://tools.example.com:8080/#d=shop.example.org"]);
});

test("the item can't break out of its place in the address", () => {
  assert.deepEqual(urls("a+b%26@example.org", "https://admin.example.com/?q={email}&x=1"), ["https://admin.example.com/?q=a%2Bb%2526%40example.org&x=1"]);
});

test("refuses addresses that are unsafe or can't work", () => {
  for (const bad of [
    "https://admin.example.com/", "javascript:alert('{ip}')", "file:///{ip}", "admin.example.com/{ip}",
    "https://{domain}/x", "https://{domain}.example.com/", "https://admin.example.com{domain}/", "https://{email}@example.com/", "https://admin.example.com/{user}?{ip}",
  ]) assert.ok(problemWith(link(bad)), bad);
  assert.ok(problemWith({ name: " ", address: "https://a.example.com/{ip}" }));
  assert.equal(problemWith(link("https://admin.example.com/{ip}")), null);
});
