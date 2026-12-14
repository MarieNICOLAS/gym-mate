export type DateFilter = "all" | "today" | "tomorrow" | "weekend";

const days: Record<string, number[]> = {
  "Tous les jours": [0, 1, 2, 3, 4, 5, 6],
  "Lundi à vendredi": [1, 2, 3, 4, 5],
  "Samedi et dimanche": [6, 0],
  Samedi: [6],
  Dimanche: [0],
};

// Only recognise opening ranges from the catalogue. Unknown formats give no suggestions.
function openingRanges(hours: string) {
  return hours.split("·").flatMap((part) => {
    const match = part.trim().match(/^([^,]+), (\d{1,2}) h(?: (\d{2}))? [–-] (\d{1,2}) h(?: (\d{2}))?(?:\..*)?$/);
    if (!match) return [];
    const [, label, h, m = "0", endH, endM = "0"] = match;
    const weekdays = days[label];
    if (!Array.isArray(weekdays) || +h > 23 || +endH > 23 || +m > 59 || +endM > 59) return [];
    return [{ weekdays, start: +h * 60 + +m, end: +endH * 60 + +endM }];
  });
}

function clock(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export function suggestedSlots(hours: string | undefined, filter: DateFilter, now: Date) {
  if (!hours) return [];
  const ranges = openingRanges(hours);
  // Calendar arithmetic in Paris wall time, independent of the device time zone.
  const parts = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris", year: "numeric", month: "numeric", day: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const number = (key: string) => Number(parts.find((p) => p.type === key)?.value);
  const today = Date.UTC(number("year"), number("month") - 1, number("day"));
  const next = Math.floor((number("hour") * 60 + number("minute")) / 30 + 1) * 30;
  const slots: string[] = [];
  for (let offset = 0; offset < 7 && slots.length < 3; offset++) {
    const date = new Date(today + offset * 86400000);
    const day = date.getUTCDay();
    if (filter === "today" && offset !== 0) continue;
    if (filter === "tomorrow" && offset !== 1) continue;
    if (filter === "weekend" && day !== 6 && day !== 0) continue;
    const label = date.toLocaleDateString("fr-FR", {
      timeZone: "UTC", weekday: "short", day: "numeric", month: "short",
    });
    for (const range of ranges) {
      if (!range.weekdays.includes(day)) continue;
      const start = Math.max(range.start, offset === 0 ? next : 0);
      for (let t = start; t + 60 <= range.end && slots.length < 3; t += 60) {
        slots.push(label + " · " + clock(t) + " – " + clock(t + 60));
      }
    }
  }
  return slots;
}
