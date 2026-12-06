/** Short English text for a duration in milliseconds. Pure; no Node or DOM APIs. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) {
    throw new RangeError("ms must be a finite number >= 0");
  }
  if (ms < 1000) {
    const rounded = Math.round(ms);
    return rounded >= 1000 ? "1 s" : `${rounded} ms`;
  }
  if (ms < 60000) {
    const seconds = Math.round(ms / 100) / 10;
    return seconds >= 60 ? "1 min 0 s" : `${seconds} s`;
  }
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)} min ${total % 60} s`;
}
