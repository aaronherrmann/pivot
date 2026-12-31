# Pivot

A Chrome extension that helps Trust & Safety reviewers understand a domain, IP address or email before they act on it.

Select one on any page, right-click, and choose **Explain with Pivot**. A side panel tells you, in plain language:

- **What this shows**
- **What it doesn't prove**
- **What to check next**

Pivot doesn't give verdicts or scores. Most tools like this are built for security analysts and assume you know what a signal is worth. Front-line reviewers get it wrong in both directions: banning people who share a mobile address, or trusting a phishing form because it sits on a well-known site.

## Try it

1. Download this repository, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the folder that contains `manifest.json`.

It needs Chrome 116 or later. There is nothing to build, and no account or key to set up.

## What it checks

| Check | Applies to | Source | What leaves your browser |
|---|---|---|---|
| What kind of service this is | Domains, emails | A list that ships with Pivot, plus the [Public Suffix List](https://publicsuffix.org/) | Nothing |
| Domain age | Domains, emails | Registry records (RDAP) through [rdap.org](https://about.rdap.org/) | The registered domain |
| Throwaway email | Emails | [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains) | Nothing, the list is downloaded |
| Who runs this address | IP addresses | [Team Cymru](https://team-cymru.com/ip-asn-mapping) through Google Public DNS | The IP address. For IPv6, only the network half |
| Tor | IPv4 addresses | [Tor Project exit list](https://check.torproject.org/torbulkexitlist) | Nothing, the list is downloaded |

The part of an email before the @ is never sent anywhere. Pivot reads only what you select, link to or type, and has no server of its own. Check your employer's rules before you look up user data with any outside tool.

## What it doesn't check

VPNs, home-connection proxies, phishing or malware reports, page content, and who owns a domain. The panel repeats this with every result, so "nothing found" isn't mistaken for "safe".

## Add a source

Each check is one small file. See [Adding a source](docs/adding-a-source.md).

## Development

`npm test` runs the tests with Node 22 or later. There are no dependencies. `npm run update-suffixes` refreshes the Public Suffix List data.

## License

[MIT](LICENSE). `src/data/public-suffixes.json` is derived from the Public Suffix List and is under the [MPL 2.0](https://mozilla.org/MPL/2.0/).
