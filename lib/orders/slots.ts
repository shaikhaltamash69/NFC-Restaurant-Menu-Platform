const IST_OFFSET_MINUTES = 330;
const IST = "Asia/Kolkata";

export interface SlotSettings {
  openTime: string;
  closeTime: string;
  prepMinutes: number;
  slotMinutes: number;
  capacity: number;
}

function istParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const value = (name: string) => Number(parts.find((part) => part.type === name)?.value);
  return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour"), minute: value("minute") };
}

function istDate(year: number, month: number, day: number, minutes: number): Date {
  // UTC is earlier than IST by five hours and thirty minutes.
  const utc = Date.UTC(year, month - 1, day, 0, minutes - IST_OFFSET_MINUTES);
  return new Date(utc);
}

function parseTime(value: string): number {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) throw new RangeError("Ordering time must use HH:mm");
  return Number(match[1]) * 60 + Number(match[2]);
}

export function generatePickupSlots(
  settings: SlotSettings,
  now: Date = new Date(),
  activeOrderCounts: ReadonlyMap<string, number> = new Map(),
): Date[] {
  if (!Number.isInteger(settings.slotMinutes) || settings.slotMinutes < 1 || settings.slotMinutes > 120 ||
      !Number.isInteger(settings.prepMinutes) || settings.prepMinutes < 0 ||
      !Number.isInteger(settings.capacity) || settings.capacity < 1) throw new RangeError("Invalid pickup slot settings");

  const openMinute = parseTime(settings.openTime);
  const closeMinute = parseTime(settings.closeTime);
  const local = istParts(now);
  const localMinute = local.hour * 60 + local.minute;
  const crossesMidnight = closeMinute <= openMinute;
  let openDayOffset = 0;
  if (crossesMidnight && localMinute <= closeMinute) openDayOffset = -1;
  else if (!crossesMidnight && localMinute >= closeMinute) openDayOffset = 1;
  else if (localMinute < openMinute) openDayOffset = 0;

  const openDate = new Date(Date.UTC(local.year, local.month - 1, local.day + openDayOffset));
  const open = istDate(openDate.getUTCFullYear(), openDate.getUTCMonth() + 1, openDate.getUTCDate(), openMinute);
  const closeDayOffset = crossesMidnight ? openDayOffset + 1 : openDayOffset;
  const closeDate = new Date(Date.UTC(local.year, local.month - 1, local.day + closeDayOffset));
  const close = istDate(closeDate.getUTCFullYear(), closeDate.getUTCMonth() + 1, closeDate.getUTCDate(), closeMinute);
  const earliest = new Date(now.getTime() + settings.prepMinutes * 60_000);
  const firstOffset = Math.max(0, Math.ceil((earliest.getTime() - open.getTime()) / (settings.slotMinutes * 60_000)));
  const slots: Date[] = [];

  for (let offset = firstOffset; ; offset++) {
    const slot = new Date(open.getTime() + offset * settings.slotMinutes * 60_000);
    if (slot >= close) break;
    if ((activeOrderCounts.get(slot.toISOString()) ?? 0) < settings.capacity) slots.push(slot);
  }
  return slots;
}
