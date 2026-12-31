// Every check Pivot runs. To add one, write a file like the others and list it here.
// See docs/adding-a-source.md.
import domainAge from "./domain-age.js";
import siteService from "./site-service.js";
import disposableEmail from "./disposable-email.js";
import torExit from "./tor-exit.js";
import networkOperator from "./network-operator.js";

export const sources = [siteService, domainAge, disposableEmail, networkOperator, torExit];
