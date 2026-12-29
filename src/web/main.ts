import { mountStatus } from "./status.ts";
import { showStatusAge } from "./status-age.ts";
import "./theme.ts";
import { renderVersion } from "./version.ts";

const container = document.getElementById("service-status");
if (container === null) throw new Error("the page has no #service-status region");
const age = document.getElementById("status-age");
if (age === null) throw new Error("the page has no #status-age element");
void mountStatus(container).then(() => showStatusAge(age, Date.now()));

const version = document.getElementById("service-version");
if (version === null) throw new Error("the page has no #service-version element");
renderVersion(version);
