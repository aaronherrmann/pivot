# Pivot

A Chrome extension that helps Trust & Safety reviewers understand the emails, IP addresses and domains in front of them, before they act.

Pivot marks each one on the page. An orange marker means **worth investigating**, and a small ring means nothing stood out. Click a marker to see why, then choose **Pivot** to dig deeper. A side panel explains, in plain language:

- **What this shows**
- **What it doesn't prove**
- **What to check next**

Pivot doesn't give verdicts or scores. Most tools like this are built for security analysts, and assume you already know what a signal is worth. Pivot is for the person deciding whether to ban, block or leave alone, where mistakes go both ways: banning people who happen to share a mobile address, or trusting a phishing form because it sits on a well-known site.

> **Early version.** It hasn't been tested with working reviewers yet, and it isn't in the Chrome Web Store.

## Try it

1. Download this repository, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the folder that contains `manifest.json`.
4. Click the Pivot icon, then **See an example review queue**.

To use it on your own tools, open the site, click the Pivot icon, and choose **Turn on here**. On any other page, select an item, right-click it, and choose **Explain with Pivot**.

It needs Chrome 119 or later. There's nothing to build, and no account or key to set up.

## What it checks

| Check | Applies to | Where the answer comes from | Used for markers |
|---|---|---|---|
| Lookalike names | Domains, emails | Worked out on your computer | Yes |
| What kind of service this is | Domains, emails | A list that ships with Pivot, plus the [Public Suffix List](https://publicsuffix.org/) | Yes |
| Throwaway email | Emails | [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains), ships with Pivot | Yes |
| Who runs this address | IP addresses | [ipverse](https://github.com/ipverse/as-ip-blocks) network data, ships with Pivot | Yes |
| Tor | IPv4 addresses | [Tor Project exit list](https://check.torproject.org/torbulkexitlist), downloaded up to once an hour | Yes |
| Domain ending | Domains, emails | A short list that ships with Pivot | Yes |
| Domain age and registrar | Domains, emails | Registry records through [rdap.org](https://about.rdap.org/) | Only if you turn on **Also flag new domains while marking** |

Pivot also points out connections on the page, such as several email addresses that lead to the same inbox, or three or more with nearly the same name.

**Work through a wave of signups** in the side panel turns those into a checklist, and ends with a suggestion, which can be to leave the accounts alone. It compares only what's on the page.

Under **Pivot further** you can save links to your team's own search tools, with `{ip}`, `{email}` or `{domain}` where the item goes. They stay on your computer.

## What leaves your browser

| When | What is sent | To whom |
|---|---|---|
| Pivot marks a page | Nothing from the page | |
| Pivot marks a page, with **Also flag new domains while marking** on (it starts off) | The registered domains you can see, such as example.com. Never the full link or the name in an email | rdap.org and each domain's registry |
| You open an item in the panel | The registered domain. Nothing for IP addresses, or for email addresses at big providers such as Gmail | rdap.org and the domain's registry |
| You press **Check domains** in the signup checklist | The registered domains named beside the button | rdap.org and each domain's registry |
| You open a **Pivot further** link | The item shown beside the link. For a web search on an email, that's the whole address | The site you open |

Pivot has no server of its own and collects nothing. Check your employer's rules before you look up user data with any outside tool.

## What it doesn't check

VPNs, home-connection proxies, phishing or malware reports, page content, and who owns a domain. The panel repeats this with every result, so "nothing found" isn't mistaken for "safe".

## Learn more

- [Scope](docs/scope.md): who Pivot is for, what it leaves out, and the decisions so far
- [Test cases](docs/test-cases.md): five cases from public incidents, and how Pivot does on each
- [Data sources](docs/data-sources.md): what Pivot uses, what it can't, and why
- [Runbooks](docs/runbooks.md): the signup checklist, how it decides, and where it goes next
- [Adding a source](docs/adding-a-source.md): each check is one small file

## Development

`npm test` runs the tests with Node 22 or later. There are no dependencies. [AGENTS.md](AGENTS.md) covers the layout and the rules, for people as well as AI coding tools.

## License

[MIT](LICENSE). Bundled data keeps its own terms: `src/data/public-suffixes.json` is derived from the Public Suffix List, under the [MPL 2.0](https://mozilla.org/MPL/2.0/). The network data and throwaway email list are public domain (CC0).
