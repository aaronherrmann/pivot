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
