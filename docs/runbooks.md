# Runbooks

**Status: the signup runbook is built,** in the side panel under **Work through a wave of signups**. It hasn't been tried on a real queue. Its steps come from the project owner. The format is still a proposal.

Pivot explains one item at a time. A runbook would go further: a short, ordered list of steps for a common situation, that Pivot helps the reviewer work through. It answers "what do I do with all this?"

## What a step can be

| Kind | Who does it | Example |
|---|---|---|
| Check | Pivot, with checks it already has | Look up the age of each email domain on the page |
| Open | The reviewer clicks, and Pivot builds the link | See a screenshot of the site on urlscan.io |
| Ask | The reviewer answers | Do these accounts post the same text? |
| Suggest | Pivot, from the answers so far | "Act on these 3 accounts. Nothing connects the other 37." |

## Rules

- **The reviewer decides.** A runbook never bans, blocks or reports. It ends with a suggestion and the reasons for it.
- **Nothing is sent without a clear yes.** Each step says what it sends and to whom before it runs.
- **It must be able to end in "leave it alone".** A runbook that always finds something is broken.
- **It says what was skipped.** An unfinished step is never counted as clean.
- **It works without AI.** The steps are plain data that anyone can read, edit and share.

## First runbook: a wave of similar signups

From [test case 3](test-cases.md#3-a-wave-of-signups-with-ordinary-email-addresses), which markers miss today.

**1. Is there a custom email domain or a website?**
Check how long ago it was registered. Under 30 days is suspicious.

**2. Is it a common email provider, such as Gmail or Proton?**
Look for throwaway patterns in the name, such as endings like 01, 02 and 03. Then look for other recent signups that start the same way, or differ by only a letter or two.

**3. What else signed up in the last 24 hours that looks the same?**
Compare IP address, browser details (user agent and headers), email address and website.

**4. Is the website on a service where anyone can publish, such as Canva?**
The service's age means nothing, so skip step 1 for it. Look for other recent signups that use the same service.

**Then suggest**, always with the reasons:

- **Several signals match:** treat those accounts as a group, and act on that group only.
- **Only one weak thing is shared,** such as the email provider, a mobile carrier or Canva itself: leave them alone, and watch what they do next.
- **Mixed:** act on the accounts with evidence, and note the rest.

### What Pivot can do for each step

| Step | On the page in front of the reviewer | Beyond that page |
|---|---|---|
| 1. Domain age | Yes, with the lookups it already has | |
| 2. Name patterns | Yes, by comparing the addresses shown | Needs the platform's own search |
| 3. Last 24 hours | Only what the page shows. Signup times and browser details count only if they're visible | Needs the platform's own search |
| 4. Same publishing service | Yes, by grouping links to the same service | Needs the platform's own search |

**Pivot can't see a platform's signup records,** only the page. So for steps 2 to 4 it should help in two ways:

1. **Compare everything on the page,** and say how many items it compared. "3 of the 50 accounts shown here" is honest. "3 recent signups" isn't.
2. **Open the team's own search.** A team can save a link such as `https://admin.example.com/signups?ip={ip}&since=24h`, and Pivot fills in the blank. It sends the item only to the team's own tool, and only on a click.

### How the suggestion is made

`src/lib/wave.js` treats each table row or list item as one account. It suggests a group only when at least two rows share two different signals: a new domain, a name pattern, an inbox or a small network. The reviewer's own answer about timing can be the second signal. Mobile carriers and publishing services never count, and unrelated groups stay separate. If the page isn't laid out in rows, Pivot can't tell which items belong together, so it falls back to single signals.

### Matching names without catching the innocent

The rule, in `src/lib/patterns.js`: start a group only when **three or more addresses are the same once dots, dashes and ending numbers are removed**. Then add names that differ from that group by one letter.

One number on the end is never a signal by itself, because plenty of ordinary people have one. Neither is one pair of similar names.

A quick simulation compared this with matching on small spelling differences alone. It used made-up ordinary names, plus a made-up wave of six:

| Rule | Wave caught | Innocent names caught per page of 200 |
|---|---|---|
| Any names one letter apart | 6 of 6 | 7.2 |
| Any names up to two letters apart | 6 of 6 | 19.4 |
| **Proposed rule** | 6 of 6 | 0.2 |

At 500 names on a page, even the proposed rule caught about 2 innocent names per page. Long lists need a second signal, such as signup time or IP address. Real names will behave differently, so check this on a real queue before trusting it.

## Where AI could fit

AI is an optional layer on top, never a requirement:

- **Filling in the "Ask" steps,** such as comparing posts for similar wording, with the reviewer confirming the answer.
- **Running a runbook from an AI assistant.** This is where MCP earns its place: Pivot's checks and runbooks would become tools the assistant can use.

Both would send page content to an AI provider, so they need the reviewer's own account, a clear opt-in, and their employer's approval.

## Building it in order

1. Done: name patterns and shared publishing services, the signup checklist, and links to a team's own search.
2. Try it on a real queue, and correct the rules.
3. Let teams add their own as files, as they can with [checks](adding-a-source.md).
4. Only then add AI.
