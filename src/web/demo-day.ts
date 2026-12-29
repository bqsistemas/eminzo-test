import "./theme.ts";

const FORMAT = new Intl.DateTimeFormat("es", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Short Spanish message with the local date of `now`. */
export function formatToday(now: Date): string {
  return `Hoy es ${FORMAT.format(now)}. ¡Feliz Demo Day!`;
}

/** Writes the message as text only. */
export function renderDemoDay(container: HTMLElement, now: Date): void {
  container.textContent = formatToday(now);
}

const target = document.querySelector<HTMLElement>("#demo-day-date");
if (target !== null) renderDemoDay(target, new Date());
