import { mountStatus } from "./status.ts";
import { renderVersion } from "./version.ts";

const container = document.getElementById("service-status");
if (container === null) throw new Error("the page has no #service-status region");
void mountStatus(container);

const version = document.getElementById("service-version");
if (version === null) throw new Error("the page has no #service-version element");
renderVersion(version);
