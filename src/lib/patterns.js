// Finds email addresses on one page that look like variations of a single name.
// docs/runbooks.md explains the rule, and how often it catches innocent people.
import { EMAIL_PROVIDERS, SAME_INBOX } from "../data/services.js";

const MIN_GROUP = 3;
const MIN_NAME = 5;
const MIN_NAME_WITH_TYPO = 6;
/** On longer lists, similar names turn up by chance too often to mean much alone. */
export const LONG_LIST = 300;

const split = (email) => {
  const at = email.lastIndexOf("@");
  return [email.slice(0, at).toLowerCase(), email.slice(at + 1).toLowerCase()];
};

/** The mailbox an address delivers to: "jo.smith+7@gmail.com" -> "josmith@gmail.com" */
export function inboxOf(email) {
  const [local, domain] = split(email);
  const rules = SAME_INBOX.get(domain);
  if (!rules) return `${local}@${domain}`;
  const name = local.split("+")[0];
  return `${rules.ignoresDots ? name.replaceAll(".", "") : name}@${rules.domain}`;
}

/** What's left of the name without its variations: "sunny.reviews-02@..." -> "sunnyreviews" */
export const baseName = (email) => split(email)[0].split("+")[0].replace(/[._-]/g, "").replace(/\d+$/, "");

/** True if one letter was added, removed or changed. */
export function oneLetterApart(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}

/**
 * Only looks at big email providers. Elsewhere, names such as info@ and support@ repeat for good reasons.
 * @returns {{compared: number, groups: {name: string, members: string[]}[]}}
 */
export function findSimilarNames(emails) {
  const unique = [...new Set(emails.map((email) => email.toLowerCase()))].filter((email) => EMAIL_PROVIDERS.has(split(email)[1]));
  const byName = new Map();
  for (const email of unique) {
    const name = baseName(email);
    if (name.length < MIN_NAME) continue;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(email);
  }

  // Several addresses for one inbox are a different signal, so they count once here.
  const inboxes = (members) => new Set(members.map(inboxOf)).size;
  const groups = [...byName]
    .filter(([, members]) => inboxes(members) >= MIN_GROUP)
    .map(([name, members]) => ({ name, members: [...members] }));
  const taken = new Set(groups.map((group) => group.name));
  for (const [name, members] of byName) {
    if (taken.has(name) || name.length < MIN_NAME_WITH_TYPO) continue;
    groups.find((group) => group.name.length >= MIN_NAME_WITH_TYPO && oneLetterApart(group.name, name))?.members.push(...members);
  }
  return { compared: unique.length, groups };
}
