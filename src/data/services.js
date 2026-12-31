// Well-known services, checked by hand. Corrections welcome.

/** Free or mainstream email providers: domain -> name */
export const EMAIL_PROVIDERS = new Map([
  ["gmail.com", "Gmail"],
  ["googlemail.com", "Gmail"],
  ["outlook.com", "Outlook"],
  ["hotmail.com", "Hotmail"],
  ["live.com", "Outlook"],
  ["msn.com", "Outlook"],
  ["yahoo.com", "Yahoo"],
  ["ymail.com", "Yahoo"],
  ["aol.com", "AOL"],
  ["icloud.com", "iCloud"],
  ["me.com", "iCloud"],
  ["mac.com", "iCloud"],
  ["proton.me", "Proton Mail"],
  ["protonmail.com", "Proton Mail"],
  ["gmx.com", "GMX"],
  ["gmx.de", "GMX"],
  ["gmx.net", "GMX"],
  ["web.de", "WEB.DE"],
  ["mail.com", "mail.com"],
  ["zoho.com", "Zoho Mail"],
  ["yandex.ru", "Yandex"],
  ["yandex.com", "Yandex"],
  ["mail.ru", "Mail.ru"],
  ["qq.com", "QQ Mail"],
  ["163.com", "NetEase"],
  ["126.com", "NetEase"],
  ["naver.com", "Naver"],
]);

/**
 * Places anyone can publish a page, form or file. The Public Suffix List already covers
 * services that give each person a subdomain, such as github.io, so list the others here.
 */
export const PUBLISHING_SERVICES = [
  { domain: "docs.google.com", path: "/forms/", name: "Google Forms" },
  { domain: "docs.google.com", name: "Google Docs" },
  { domain: "drive.google.com", name: "Google Drive" },
  { domain: "sites.google.com", name: "Google Sites" },
  { domain: "forms.gle", name: "Google Forms" },
  { domain: "forms.office.com", name: "Microsoft Forms" },
  { domain: "forms.cloud.microsoft", name: "Microsoft Forms" },
  { domain: "jotform.com", name: "Jotform" },
  { domain: "typeform.com", name: "Typeform" },
  { domain: "surveymonkey.com", name: "SurveyMonkey" },
  { domain: "formstack.com", name: "Formstack" },
  { domain: "123formbuilder.com", name: "123FormBuilder" },
  { domain: "weebly.com", name: "Weebly" },
  { domain: "wixsite.com", name: "Wix" },
  { domain: "wordpress.com", name: "WordPress.com" },
  { domain: "tumblr.com", name: "Tumblr" },
  { domain: "medium.com", name: "Medium" },
  { domain: "substack.com", name: "Substack" },
  { domain: "notion.site", name: "Notion" },
  { domain: "carrd.co", name: "Carrd" },
  { domain: "linktr.ee", name: "Linktree" },
  { domain: "canva.site", name: "Canva" },
  { domain: "dropbox.com", name: "Dropbox" },
  { domain: "github.com", name: "GitHub" },
  { domain: "pastebin.com", name: "Pastebin" },
  { domain: "telegra.ph", name: "Telegraph" },
];

export const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "v.gd", "buff.ly",
  "rebrand.ly", "cutt.ly", "shorturl.at", "rb.gy", "t.ly", "lnkd.in",
]);
