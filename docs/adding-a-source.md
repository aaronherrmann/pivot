# Adding a source

A source is one file in `src/sources/` that does a lookup and explains the answer. `tor-exit.js` is a good one to copy.

```js
export default {
  id: "my-source",
  name: "Shown at the top of the card",
  sends: "What leaves the browser, and who receives it",

  // Which selections this source can say something about.
  applies: (indicator) => indicator.type === "ip" && !indicator.reserved,

  async lookup(indicator, { net, domains }) {
    return {
      level: "notable", // or "context", "clear", "unknown"
      headline: "One sentence with the finding",
      shows: "What this signal shows",
      doesntProve: "What it doesn't prove",
      checkNext: "What to check next",
      facts: [{ label: "Optional", value: "detail" }],
    };
  },
};
```

Then:

1. Add it to the list in `src/sources/index.js`.
2. Add its web address to `host_permissions` in `manifest.json`.
3. Add tests to `test/sources.test.js` for a match, no match, and a broken response.
4. Add a row to the table in the README.

`src/lib/detect.js` describes what an indicator contains.

## Levels

| Level | Use it when |
|---|---|
| `notable` | The finding should change how someone reads the case, in either direction |
| `context` | It's useful background |
| `clear` | You checked a list and found no match |
| `unknown` | You couldn't check |

Return `null` if there's nothing worth saying. If the lookup fails, throw an error, and the panel will say that the check didn't happen. Never return `clear` for a lookup that didn't finish.

## Rules

- **Write for someone who isn't a security analyst.** No jargon, scores or verdicts.
- **`doesntProve` is required.** Name the innocent explanation, or the abuse this check would miss.
- **Use `net`, not `fetch`.** It handles timeouts, retries and saved lists.
- **Send as little as possible,** and describe it accurately in `sends`. Never send the part of an email before the @.
- **Check the terms.** A source that is on by default must be free to use at work and need no key. VirusTotal's public API and AbuseIPDB's free plan don't allow that, so they would have to be opt-in with the person's own key.
