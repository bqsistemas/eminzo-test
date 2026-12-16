import { formatDuration } from "../shared/duration.ts";

/** "Consultado hace 5 s": whole seconds, at least 1 s, never negative. */
export function formatStatusAge(elapsedMs: number): string {
  const seconds = Math.max(1, Math.floor(Math.max(0, elapsedMs) / 1000));
  return `Consultado hace ${formatDuration(seconds * 1000)}`;
}

/** Shows the element and rewrites its text every second from the clock; returns a stop function. */
export function showStatusAge(
  element: HTMLElement,
  checkedAt: number,
  now: () => number = Date.now,
): () => void {
  const write = (): void => {
    element.textContent = formatStatusAge(now() - checkedAt);
  };
  write();
  element.hidden = false;
  const timer = setInterval(write, 1000);
  return () => clearInterval(timer);
}
