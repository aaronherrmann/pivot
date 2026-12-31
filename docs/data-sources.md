# Data sources

Which sources Pivot uses, which it doesn't, and why. Terms were read on December 31, 2026. They change, so read them again before a release.

## The bar for a default source

A source can be on by default only if:

1. It needs no key or account.
2. Its terms allow use at work without payment.
3. Its facts change slowly, or it's a list Pivot can download whole.
4. It learns as little as possible about what the reviewer is looking at.

"Free" often fails the second test. Most Trust & Safety reviewers are using Pivot for their job, so a personal or non-commercial license doesn't cover them.

## In use

| Source | Used for | License or terms | Freshness |
|---|---|---|---|
| [ipverse as-ip-blocks](https://github.com/ipverse/as-ip-blocks) | Who runs an IP address | CC0 | Ships with Pivot. Update it with each release |
| [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains) | Throwaway inboxes | CC0 | Ships with Pivot. Update it with each release |
| [Public Suffix List](https://publicsuffix.org/) | Which part of an address someone registered, and shared hosting | MPL 2.0 | Ships with Pivot. Update it with each release |
| Hand-picked lists in `src/data/` | Mobile carriers, form builders, link shorteners, famous names | Part of Pivot | Changed by hand |
| [Tor Project exit list](https://check.torproject.org/torbulkexitlist) | Tor addresses | No terms checked | Downloaded up to once an hour |
| [rdap.org](https://about.rdap.org/) and domain registries | Domain age | No key. [Limited to 10 requests in 10 seconds](https://about.rdap.org/) | Live, only when a reviewer opens an item |

Known gaps:

- Some country domains, such as .de, don't publish an age.
- The hand-picked mobile carrier list is short. Other carriers show as ordinary internet providers, so the shared address warning is weaker for them.
- rdap.org asks organizations that depend on it to support it, and suggests that frequent users contact registries directly.
- **Check before a store release:** the Tor Project's and registries' terms for this use.

## Proposed: risky endings and registrars

Both would be short lists kept by hand in `src/data/`, each entry backed by a published figure. Rates matter more than totals: .com has the most phishing domains only because it's the biggest.

| Kind | Starting list | Evidence |
|---|---|---|
| Endings | .xin, .bond, .help, .win, .cfd | The five highest rates of phishing domains for their size, May 2024 to April 2025. [Interisle, 2025](https://domainnamewire.com/wp-content/Interisle_Phishing-Landscape-2025.pdf) |
| Endings | .top, .mobi | 35% and 63% of domains registered in 2025 were later blocklisted, against 4.9% for .com. [Interisle figures, reported in June 2026](https://domainnamewire.com/2026/06/01/what-percentage-of-new-domain-registrations-are-for-malicious-purposes/) |
| Registrars | NiceNic, MainReg, Aceville | 88%, 86% and 83% of domains registered in 2025 were later blocklisted. Same report |

- Review both lists with each release. Rankings move quickly: [Spamhaus counted](https://content.spamhaus.org/cafc21f6-5e93-4881-99f5-544a65d017c5.pdf) 279% more bad .cfd domains in the six months to March 2026, and 53% fewer .top ones.
- .xyz is left out for now. It's among the most common endings for new domains, but these sources don't give it a rate.
- [HaGeZi's list of abused endings](https://github.com/hagezi/dns-blocklists) covers over 400. That's too broad for orange markers, since it includes .africa and .asia. Its GPL-3.0 license also differs from Pivot's.

## New domains

Pivot learns a domain's age and registrar from its registry today, one at a time, when a reviewer opens it. To turn a marker orange, it would have to know without being asked.

| Choice | What leaves the browser | Good | Bad |
|---|---|---|---|
| **Look up when opened** (today) | The domain opened | Private and exact | A new domain looks ordinary until someone clicks |
| **Look up automatically,** if the reviewer turns it on (working choice, not built yet) | Domains on the page, to their registries | Exact age and registrar, with no list to maintain | Breaks "marking sends nothing". Needs caching and rate limits. Some country domains have no public lookup |
| **Download a daily list** | Nothing from the page | Private | No registrar, and a download of about 17 to 25 MB a day that someone has to build and host. The rights to the data are unclear |

If automatic lookups are built, they must:

- stay off until the reviewer turns them on, with a plain statement of what is sent and to whom
- send only the registered domain, never a full URL or the part of an email before the @
- skip well-known services, look each domain up once, and remember the answer
- stay within rdap.org's limit, or ask registries directly
- show a domain that couldn't be checked as unchecked, not as fine

The list estimate comes from [HaGeZi's lists](https://github.com/hagezi/nrd), which held 14.2 million domains from the last 28 days when checked. They're GPL-3.0, but the data comes from Stamus Networks, whose page doesn't give redistribution terms. The size assumes a compressed form that wrongly matches up to 1 in 100 domains, or 1 in 1,000 at the larger size.

## Only with the user's own key

| Source | Why it can't be a default |
|---|---|
| VirusTotal | The free API ["must not be used in business workflows that do not contribute new files"](https://docs.virustotal.com/reference/public-vs-premium-api), and is limited to 500 requests a day |
| AbuseIPDB | [Free plans can't be used for commercial purposes](https://abuseipdb.com/legal.html) |
| abuse.ch (URLhaus, ThreatFox) | [Needs a key](https://abuse.ch/blog/community-first/), and [commercial use may need a paid subscription](https://threatfox.abuse.ch/faq/) |

None of these is built yet. A key would stay on the reviewer's computer, and Pivot would send nothing to the provider until they click. Checking that their license covers their use is up to them.

VirusTotal also has [its own MCP server](https://github.com/VirusTotal/virustotal-mcp), which works with a free account. Its terms for use at work haven't been checked.

## Rejected

| Source | Reason |
|---|---|
| RIPEstat | Its terms bar commercial use without written permission |

## Research behind the explanations

| Topic | Source |
|---|---|
| Many people behind one IP address | [Cloudflare](https://blog.cloudflare.com/detecting-cgn-to-reduce-collateral-damage/), [Wikimedia staff notes on proxy blocks](https://meta.wikimedia.org/wiki/User:RAdimer-WMF/Proxy_blocks) |
| Blocking one address hits unrelated sites | [Cloudflare on a 2022 case in Austria](https://blog.cloudflare.com/consequences-of-ip-blocking) |
| Bulk signups through mainstream email | [PyPI, 2024](https://blog.pypi.org/posts/2024-06-16-prohibiting-msn-emails/) |
| Accounts stolen through lapsed domains | [PyPI, 2025](https://blog.pypi.org/posts/2025-08-18-preventing-domain-resurrections/) |
| Phishing on trusted platforms | [Palo Alto Networks](https://unit42.paloaltonetworks.com/platform-abuse-phishing/), a security vendor |
| How reviewers work | [GitLab's Trust & Safety handbook](https://handbook.gitlab.com/handbook/security/security-operations/trustandsafety/abuse-on-gitlab-com/), [Trust & Safety Professional Association curriculum](https://www.tspa.org/curriculum/ts-fundamentals/) |
