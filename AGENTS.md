# Working on Pivot

Pivot is a Chrome extension that marks emails, IP addresses and domains on a page, and explains them in plain language to Trust & Safety reviewers. Read [docs/scope.md](docs/scope.md) before you add a feature.

## Commands

```sh
npm test                               # Everything. Needs Node 22+, no install step
node --test test/cases.test.js         # Only the documented cases
npm run update-suffixes                # Refresh the Public Suffix List
sh scripts/update-throwaway-email.sh   # Refresh the throwaway email list
```

`scripts/update-networks.js` rebuilds the network data. Its header has the steps.

There is no build step, linter or dependency. To try a change, load the folder at `chrome://extensions` with Developer mode on, and reload it after each edit. **See an example review queue** in the side panel opens `src/example.html`, a made-up page to test on.

## Rules that must not break

1. **Marking a page sends nothing about it.** Only sources with `local: true` may run during a scan, and they never put anything from the page in a request. The one exception is automatic domain lookups in `src/lib/ages.js`, off by default. See [new domains](docs/data-sources.md#new-domains).
2. **The part of an email before the @ is never sent by a check.** The one exception is the web search link, which sends it only when the reviewer opens that link.
3. **A failed check is never a clean result.** Throw an error, or return `unknown`.
4. **Every finding has `shows`, `doesntProve` and `checkNext`.** No scores, and never call something "malicious" or "safe".
5. **An orange marker means suspicion, not information.** If ordinary people often match, such as mobile customers, return `quiet: true`.
6. **Never change the page.** Markers sit in their own layer, so other people's tools keep working.
7. **No key, account or server for anything that's on by default.** Check a source's terms against [docs/data-sources.md](docs/data-sources.md) first.
8. **Ask for as few permissions as possible.** Access to a site stays optional, and off until the reviewer turns it on.

## Where things are

| Path | What it does |
|---|---|
| `src/content.js` | Finds text and links on the page, and draws markers and their cards |
| `src/background.js` | Runs scans, opens the side panel, and registers markers on allowed sites |
| `src/panel.js`, `src/panel.html` | The side panel, including "Pivot further" and what wasn't checked |
| `src/lib/detect.js` | Finds emails, IP addresses and domains in text, including forms such as `bad[.]com` |
| `src/lib/scan.js` | Decides which markers are orange, and what connects items on a page |
| `src/lib/ages.js`, `registry.js` | Domain age and registrar lookups, and the limits on them |
| `src/lib/combine.js` | Says when several warning signs appear together |
| `src/lib/patterns.js`, `wave.js`, `src/wave-view.js` | Similar names, the signup checklist's logic, and how it looks |
| `src/lib/team-links.js` | Saved links to a team's own tools |
| `src/lib/data.js` | Loads the bundled data |
| `src/lib/net.js` | The only way a source may use the network |
| `src/sources/` | One file for each check, listed in `index.js` |
| `src/data/` | Bundled lists, plus the "Pivot further" links in `searches.js` |
| `test/cases.json` | The documented cases, as data |

## Common tasks

- **Add a check:** follow [docs/adding-a-source.md](docs/adding-a-source.md).
- **Add a test case:** follow the last section of [docs/test-cases.md](docs/test-cases.md).
- **Change wording:** run the cases afterwards. They look for key phrases. If one fails, decide whether the new wording still makes the point, then update the case.
- **Change what gets sent, or a permission:** update `manifest.json`, the source's `sends` text and the README tables together.

## Writing for reviewers

Assume a smart reader who isn't a security analyst. Use short sentences, and no words like IOC, ASN or RDAP in anything they see. Say "worth investigating", not "suspicious". Always give the innocent explanation, or name the abuse a check would miss.

## Test data

Use reserved names (`example.com`, `example.org`, `example.net`), addresses of large public networks, or public services. Never put a real person's details in the repository, or name a real site as abusive.

## Before you finish

- `npm test` passes.
- You loaded the extension in Chrome if you changed `content.js`, `background.js` or the panel. The tests don't cover those files.
- The README, scope and data source pages still match the code.
- Anything you didn't test is written down.
