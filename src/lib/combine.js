// Says when several warning signs about one domain appear together.
// A source marks a finding as a warning sign by adding `signal: true` to its result.

export const warningSigns = (results) => results.filter((r) => r?.signal);

/** @returns a result to show above the others, or null */
export function combine(results) {
  const signs = warningSigns(results);
  if (signs.length < 2) return null;
  return {
    level: "notable",
    headline: `${signs.length} warning signs about this domain at once`,
    shows: `Each is weak alone, but they're a stronger reason to look when they appear together: ${signs.map((s) => s.headline).join(". ")}.`,
    doesntProve: "It still isn't proof. An honest new business can pick a cheap ending and a budget registrar in its first week.",
    checkNext: "Put this one near the top of your list. View the site safely, and see what the accounts sharing it have in common.",
  };
}
