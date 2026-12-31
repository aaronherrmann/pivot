# Test cases

Five cases that Pivot should get right, each adapted from a publicly documented incident or pattern. Two tempt a reviewer to punish innocent people, and three tempt them to miss real abuse. The wording is ours, and the linked sources have the real facts.

They run automatically: `test/cases.json` holds each case as data, and `npm test` checks the marker and the explanation.

## How Pivot does today

| Case | The easy mistake | Marker on the page | Explanation in the panel |
|---|---|---|---|
| 1. News link | Punishing the innocent | Ring, correctly quiet | Partly helps. It says the domain isn't new, and to act on one page only |
| 2. Shared address | Punishing the innocent | Ring, correctly quiet | Helps. It names the mobile carrier and warns against a lasting block |
| 3. Bulk signups | Missing real abuse | Ring for one address. **Orange when three or more on the page have nearly the same name** | Partly helps. It warns that a normal address proves nothing, and the signup checklist compares accounts |
| 4. Lapsed domain | Missing real abuse | **Ring, so it's missed** | Helps, but only if the reviewer opens it |
| 5. Trusted form | Missing real abuse | Orange | Helps. It says the site's reputation isn't the page's |

**Markers catch one of the three cases of missed abuse from a single item.** The other two need more:

- **Case 3** is a pattern across many accounts. Pivot already links addresses that share an inbox or a small network. It also notices three or more similar names at common providers. A wave with unrelated names is still missed.
- **Case 4** needs the domain's age, which means a lookup. Marking a page sends nothing out, so the marker can't know. The card behind the ring could suggest checking the domain's age when an email uses its own domain.

These are descriptions of today's behavior, not goals. If a change improves a case, update the expected marker.

## 1. The news link flagged as a security risk

**Situation.** An automated system has flagged every link to a small local news site as a security risk. Users are complaining. Do you keep the block?

**A good explanation** says many people sharing one link quickly is normal for news, that an old domain can still be hacked, and to limit any action to the one page.

**What really happened.** In April 2024 Meta blocked links to the Kansas Reflector, a nonprofit newsroom, and later links to sites that reposted its article. Meta called it a mistake. The newsroom and its parent [concluded that an automated system had misclassified the article](https://www.techdirt.com/?p=436459). [Timeline](https://www.techdirt.com/2024/04/08/both-things-can-be-true-meta-can-be-evil-and-its-unlikely-that-the-company-deliberately-blocked-a-mildly-negative-article-about-it/).

## 2. Forty accounts on one IP address

**Situation.** One IP address, belonging to a mobile carrier in Ghana, created 40 accounts this month. Three posted spam. Do you block the address and suspend all 40?

**A good explanation** says carriers put many customers behind one address, so sharing it doesn't connect the accounts. Act on the three, and look for shared behavior among the rest.

**What really happens.** This is a pattern, not one incident. Wikimedia staff describe legitimate editors caught in proxy blocks, [especially in Ghana and Nigeria](https://meta.wikimedia.org/wiki/User:RAdimer-WMF/Proxy_blocks). Cloudflare found these shared addresses are [rate limited about three times as often](https://blog.cloudflare.com/detecting-cgn-to-reduce-collateral-damage/) as others, although typical bot traffic is about the same.

## 3. A wave of signups with ordinary email addresses

**Situation.** Hundreds of new accounts appeared this week. All use a well-known free email provider, and all confirmed their address. Is this normal growth?

**A good explanation** says a mainstream address proves nothing about the person, and to compare signup times, name patterns and first actions. It warns that blocking the provider locks out many real people.

**What really happened.** In June 2024 the Python Package Index (PyPI) faced mass bot signups from outlook.com and hotmail.com. One campaign involved more than 160 projects. Its throwaway email list didn't catch them, so it [stopped accepting new addresses from both domains](https://blog.pypi.org/posts/2024-06-16-prohibiting-msn-emails/), and said it hoped the change would be temporary.

## 4. A trusted user resets their password

**Situation.** A long-standing contributor resets their password by email, then replaces their old uploads. Do you leave it alone?

**A good explanation** says the domain behind the email address was registered days ago, so the account is older than the domain, and the address may now belong to someone else. Confirm who it is another way.

**What really happened.** In May 2022 someone re-registered the lapsed domain behind the email address of the owner of ctx, a PyPI project. They [reset the password about 12 minutes later](https://mail.python.org/archives/list/security-announce@python.org/thread/ICUPDFW4MJF4OATQJHRRNVMS4RCCITWY) and replaced the project's releases with malicious copies. PyPI now [checks for lapsed domains](https://blog.pypi.org/posts/2025-08-18-preventing-domain-resurrections/).

## 5. A report about a form on a trusted site

**Situation.** A user reports a link as phishing. It leads to an invoice form on a popular form-building service. Do you dismiss the report?

**A good explanation** says anyone can publish there, so the site's reputation isn't the page's. View the page safely, treat a request for a password as a strong warning, and don't block the whole service.

**What really happened.** Palo Alto Networks documented [credential-stealing pages built with form builders](https://unit42.paloaltonetworks.com/platform-abuse-phishing/), including one with an invoice lure. It sells security products, so treat its figures as a vendor's own.

## Things Pivot must leave alone

Too many orange markers would teach reviewers to ignore them. `leaveAlone` in `test/cases.json` lists ordinary items that must never turn orange: a personal email address, a mobile carrier address, a company's own site in another country, and a word that happens to contain a famous name.

One to watch: addresses of hosting companies turn orange, and people using a VPN often have one. If reviewers see too many, that check should become quiet.

As domain signals are added, these need tests too: an established site on a risky ending, and an honest business with a week-old domain. The second may turn orange, but its explanation has to say that new is normal for a new business.

## Testing with reviewers

Tests can check that the words are there, but only people can show that they help. This waits until the product is further along.

1. Read the reviewer the situation. Ask what they would do, and how sure they are from 1 to 5.
2. Show them the item in Pivot, marker first, then the panel.
3. Ask both questions again, then what was unclear or missing.
4. Only then tell them what really happened.

A good sign is that Pivot corrects a wrong decision, or makes someone rightly less certain, in at least two of the five cases for most reviewers. That bar is a starting guess. Use no real user data.

## Adding a case

1. Start from a public source, such as an incident report, a platform's own post or published research. Link it here.
2. Use reserved example names, unless the case depends on a real service or network. Never use a real person's details.
3. Add it to `test/cases.json`:
   - `select`: the text on the page
   - `marker`: `orange` or `ring`, as Pivot behaves today
   - `given.registered`: registration dates that the registry would return
   - `expect`: for each check, the level and a key phrase from each part of the explanation
4. Run `npm test`, and update the table at the top of this page.

Still missing: a well-sourced case from Reddit, X or Google, and one where a lookalike domain fooled reviewers.
