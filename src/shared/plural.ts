/** Count plus the right form, such as "2 repositories". Pure; no Node or DOM APIs. */
export function pluralize(count: number, singular: string, plural: string): string {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new RangeError("count must be a safe integer >= 0");
  }
  return `${count} ${count === 1 ? singular : plural}`;
}
