export type PlannerPublication = { id: string; productName: string | null };
export type PlannerGroup = { id: string; name: string };
export type PlannerSettings = {
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  minIntervalMinutes: number;
  maxIntervalMinutes: number;
  productsPerDispatch: number;
  groupsPerDispatch: number;
  dailyMessageLimit: number;
};
const ZONE = "America/Recife";
function parts(date: Date) {
  const values = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => values.find(x => x.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { year: Number(get("year")), month: Number(get("month")), day: Number(get("day")), hour: Number(get("hour")), minute: Number(get("minute")), weekday };
}
function zonedDate(year: number, month: number, day: number, hour: number, minute: number) {
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const p = parts(new Date(guess));
    const represented = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    guess += target - represented;
  }
  return new Date(guess);
}
export function planAutomation(input: { now: Date; settings: PlannerSettings; publications: PlannerPublication[]; groups: PlannerGroup[] }) {
  const { now, settings, publications, groups } = input;
  if (!publications.length || !groups.length) return [];
  const groupBatchSize = Math.min(settings.groupsPerDispatch, groups.length);
  const messagesPerDispatch = Math.min(settings.productsPerDispatch, publications.length) * groupBatchSize;
  const maxDispatchesPerDay = Math.floor(settings.dailyMessageLimit / messagesPerDispatch);
  if (maxDispatchesPerDay < 1) return [];
  const interval = Math.round((settings.minIntervalMinutes + settings.maxIntervalMinutes) / 2);
  const [startHour, startMinute] = settings.startTime.split(":").map(Number);
  const [endHour, endMinute] = settings.endTime.split(":").map(Number);
  const plan: Array<{ scheduledAt: string; publicationIds: string[]; productNames: string[]; groups: PlannerGroup[]; messageCount: number }> = [];
  let cursor = 0;
  const today = parts(now);
  for (let offset = 0; offset < 14 && cursor < publications.length; offset++) {
    const calendar = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const year = calendar.getUTCFullYear(), month = calendar.getUTCMonth() + 1, day = calendar.getUTCDate();
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (!settings.daysOfWeek.includes(weekday)) continue;
    const dayStart = zonedDate(year, month, day, startHour, startMinute);
    const dayEnd = zonedDate(year, month, day, endHour, endMinute);
    let slot = new Date(Math.max(dayStart.getTime(), offset === 0 ? now.getTime() + 60_000 : dayStart.getTime()));
    if (offset === 0 && slot.getTime() > dayStart.getTime()) slot = new Date(Math.max(slot.getTime(), dayStart.getTime()));
    let dailyCount = 0;
    while (slot <= dayEnd && cursor < publications.length && dailyCount < maxDispatchesPerDay) {
      const batch = publications.slice(cursor, cursor + settings.productsPerDispatch);
      if (!batch.length) break;
      const groupOffset = (dailyCount * groupBatchSize) % groups.length;
      const selectedGroups = Array.from({ length: groupBatchSize }, (_, i) => groups[(groupOffset + i) % groups.length]);
      plan.push({ scheduledAt: slot.toISOString(), publicationIds: batch.map(x => x.id), productNames: batch.map(x => x.productName || "Publicação sem produto"), groups: selectedGroups, messageCount: batch.length * selectedGroups.length });
      cursor += batch.length;
      dailyCount++;
      slot = new Date(slot.getTime() + interval * 60_000);
    }
  }
  return plan;
}
