# Scope

What Pivot is for, what it leaves out, and how to decide when something new comes up. If code and this page disagree, one of them is a bug.

## Who it's for

Trust & Safety and anti-abuse reviewers on any platform with user-generated content or accounts. They decide whether to ban, block, remove or leave alone. They see links, domains, IP addresses and emails all day, but aren't trained to read them the way a security analyst is.

Security analysts are welcome to use it, but Pivot doesn't trade plain language for them.

## The problem

Mistakes go both ways, and both are costly:

- **Punishing the innocent.** A shared mobile address gets blocked, or a news site gets flagged as dangerous.
- **Missing real abuse.** A clean result on a well-known domain or email provider reads as "safe".

[Test cases](test-cases.md) has a public, sourced example of each.

## What counts as a domain

Any web address, in any form. Pivot takes the domain out of it and judges that.

| Where it appears | Example | Today |
|---|---|---|
| A full URL in the text | `https://shop.example.com/pay?id=1` | Handled |
| A bare domain, with or without a path or port | `shop.example.com/pay` | Handled |
| A defanged address | `hxxps://shop[.]example[.]com` | Handled |
| The part of an email after the @ | `billing@shop.example.com` | Handled, on the email's own marker |
| A link hidden behind other words | "Pay your invoice" | Handled. It gets a marker only when something stands out |
| An email link (`mailto:`) hidden behind other words | "Contact us" | **Not yet** |
| An address wrapped inside another | `https://example.com/redirect?url=https%3A%2F%2Fexample.net` | **Not yet.** Pivot sees only the outer domain |

Subdomains and paths matter for showing who controls a page. Age, ending and registrar belong to the registered domain, `example.com` here.

## What raises suspicion about a domain

| Signal | Rule | Can a marker use it? |
|---|---|---|
| New | Registered less than 30 days ago | Only if the reviewer turns on automatic lookups, once those are built. See [Data sources](data-sources.md#new-domains) |
| Risky ending | On Pivot's short list of endings with high published abuse rates | Yes, with nothing sent |
| Risky registrar | On Pivot's short list of registrars with high published abuse rates | The same. The registrar comes with the domain age lookup |
| Borrowed name | Uses a well-known company's name, but isn't theirs | Yes, already does |

Two of these together are a stronger reason to look than one, and the explanation should say so. None of them is proof. Every honest new business starts with a new domain, and most domains with a risky ending aren't reported for anything.

**Today:** a domain counts as new for 90 days, not 30, and endings and registrars aren't checked.

## How it works

1. **Mark.** Pivot reads the text and links on the page, and puts a small marker beside each domain, IP address and email. Orange means worth investigating. A ring means nothing stood out.
2. **Explain.** Clicking a marker says why, in a line or two.
3. **Pivot.** The **Pivot** button opens the full explanation, and links to deeper searches.

Orange means "worth a look". It never means "bad", and a ring never means "safe".

## Principles

1. **Explain, don't judge.** No scores, verdicts or red "malicious" labels. Every finding says what it shows, what it doesn't prove and what to check next.
2. **Never let quiet mean safe.** Say what wasn't checked. A failed check is reported as failed, never as clean.
3. **Marking a page sends nothing out.** Markers use only data that ships with Pivot, or lists it downloads whole. Looking up one item needs a click. The one planned exception is automatic domain lookups, which stay off until the reviewer turns them on.
4. **Prefer facts that change slowly.** "This network is a mobile carrier" stays true for years. Pivot's base version runs on facts like that, with no server, account or paid API.
5. **Use orange sparingly.** If everything turns orange, nothing stands out. Every new reason for orange needs a test for what it should leave alone.
6. **No single provider.** Each check is a separate file, and any of them can be removed.

## In scope

- Domains, IP addresses and emails that appear in a page as text or links
- Explaining what kind of thing each one is: a mobile carrier, a hosting company, a form builder, a throwaway inbox
- Connections between items on the same page, such as two addresses that lead to one inbox
- Links out to deeper searches the reviewer chooses to run
- Optional checks that use a reviewer's own key, off by default

## Out of scope

| Not doing | Why |
|---|---|
| Saying whether a specific link or address is malicious right now | That takes constantly updated data, which VirusTotal and others already do well |
| Banning, blocking or reporting for the reviewer | Pivot informs the decision and the reviewer makes it |
| Looking up who a person is, or their other accounts | It isn't needed to judge abuse, and it could enable harassment |
| Judging text, images or video | Other tools do this. ROOST keeps [a list of open source ones](https://github.com/roostorg/awesome-safety-tools) |
| A server, accounts or usage tracking | Teams handle sensitive user data, and none of this is needed |

File hashes, crypto wallets and vulnerability numbers are also left out for now. They matter more to security analysts than to this audience. They're a possible extension later, so recognizing a new kind of item should be as easy to add as a new check. Today it isn't: the kinds are fixed in `src/lib/detect.js`.

## How it differs

| Tool | What it does well | What Pivot does instead |
|---|---|---|
| [Mitaka](https://github.com/ninoseki/mitaka) | Open source, and opens a selected item in any of 65+ services | Points out what's worth checking, and explains what it means |
| [VT4Browsers](https://docs.virustotal.com/docs/vt4browsers) | Finds items on the page and shows VirusTotal detections beside them | Explains what kind of thing it is, without needing a key |

## Adding something new

Answer these before building:

1. Which [test case](test-cases.md) does it improve? If none, write one from a public source first.
2. Could it make a reviewer more confident than they should be?
3. Can it run from data that ships with Pivot? If not, what leaves the browser, and who gets it?
4. Do the source's terms allow use at work without payment? See [Data sources](data-sources.md).

## Decisions so far

| Date | Decision |
|---|---|
| 2026-12-31 | Built for Trust & Safety reviewers, not as another security product |
| 2026-12-31 | The base version uses slow-moving data and needs no API access |
| 2026-12-31 | Pivot marks the page itself, instead of waiting for someone to select text |
| 2026-12-31 | A domain means any URL: in a link, in plain text or in an email address |
| 2026-12-31 | Be especially suspicious of domains under 30 days old, and of low-trust endings and registrars |
| 2026-12-31 | The longer-term direction is guided workflows, not just explanations of single items |
| 2026-12-31 | VirusTotal is allowed only as an option, with the user's own suitably licensed key |

## Next, in suggested order

These are proposals, based on where [the test cases](test-cases.md) fall short today.

1. **Add the domain signals above:** the 30-day rule, risky endings, registrars, and the two missing URL forms.
2. **Notice patterns across a page,** such as many similar new accounts. No single item gives these away.
3. **Suggest checking domain age** when an email uses its own domain, since a lapsed domain can hand an account to a stranger.
4. **Cover more mobile carriers,** so the shared address warning appears wherever it should.
5. **Try it on real review tools,** and see how many markers turn orange on an ordinary page.

## Where this is heading

Pivot starts by explaining single items. The longer-term direction is guiding the whole review: runbooks that say "do all of these things", as a set of steps Pivot helps with, and possibly with AI. See [Runbooks](runbooks.md).

## Still open

- **Finding new domains while marking a page.** The working choice is an automatic lookup that is off until the reviewer turns it on. It isn't a settled decision yet. [Data sources](data-sources.md#new-domains) compares the choices.
- **MCP.** Checks call their sources directly today. The proposal is to offer the same checks through MCP later, so AI assistants can use them. [Runbooks](runbooks.md) are the likeliest reason to.
- **When to test with reviewers.** This waits until the product is further along. [Test cases](test-cases.md) has the script.
