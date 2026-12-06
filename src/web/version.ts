import { SERVICE_VERSION } from "../shared/version.ts";

/** Writes the service version the panel was built with, as text only. */
export function renderVersion(container: HTMLElement): void {
  container.textContent = `Service version: ${SERVICE_VERSION}`;
}
