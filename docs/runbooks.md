# Runbooks

**Status: a direction, not built yet.** The format below is a proposal.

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

## Example: a wave of similar signups

From [test case 3](test-cases.md#3-a-wave-of-signups-with-ordinary-email-addresses), which markers miss today.

1. **Check:** do any of these addresses lead to the same inbox, or come from the same small network?
2. **Check:** are any of the email domains new, throwaway or lookalikes?
3. **Ask:** did the accounts sign up close together, with similar names?
4. **Ask:** did they do the same thing first, such as post the same link or review?
5. **Suggest:**
   - Shared inbox, or the same first action: treat those accounts as a group, and act on that group only.
   - Only a shared provider or mobile carrier: leave them alone, and watch what they do next.
   - Mixed: act on the ones with evidence, and note the rest.

## Where AI could fit

AI is an optional layer on top, never a requirement:

- **Filling in the "Ask" steps,** such as comparing posts for similar wording, with the reviewer confirming the answer.
- **Running a runbook from an AI assistant.** This is where MCP earns its place: Pivot's checks and runbooks would become tools the assistant can use.

Both would send page content to an AI provider, so they need the reviewer's own account, a clear opt-in, and their employer's approval.

## Building it in order

1. Write three runbooks as text, from the test cases, and see whether the steps hold up on a real queue.
2. Put one in the side panel as a checklist, with Pivot running the "Check" steps.
3. Let teams add their own as files, as they can with [checks](adding-a-source.md).
4. Only then add AI.
