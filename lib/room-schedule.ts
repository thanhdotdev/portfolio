export type Activity = "sleep" | "balcony" | "coffee" | "work" | "read";
export const roomSchedule: { start: number; end: number; activity: Activity; label: string; time: string }[] = [
  { start: 0, end: 360, activity: "sleep", label: "Đang ngủ", time: "23:00–06:00" },
  { start: 360, end: 420, activity: "balcony", label: "Đón nắng sáng", time: "06:00–07:00" },
  { start: 420, end: 480, activity: "coffee", label: "Ăn sáng, uống cà phê", time: "07:00–08:00" },
  { start: 480, end: 720, activity: "work", label: "Đang làm việc", time: "08:00–12:00" },
  { start: 720, end: 780, activity: "coffee", label: "Nghỉ trưa", time: "12:00–13:00" },
  { start: 780, end: 1080, activity: "work", label: "Đang làm việc", time: "13:00–18:00" },
  { start: 1080, end: 1140, activity: "balcony", label: "Nghỉ ngơi ở ban công", time: "18:00–19:00" },
  { start: 1140, end: 1200, activity: "coffee", label: "Ăn tối", time: "19:00–20:00" },
  { start: 1200, end: 1380, activity: "read", label: "Đọc sách, nghỉ ngơi", time: "20:00–23:00" },
  { start: 1380, end: 1440, activity: "sleep", label: "Đang ngủ", time: "23:00–06:00" },
];

// A fixed UTC+7 offset: independent of the visitor's timezone and daylight saving.
export function vietnamClock(date: Date) {
  const local = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const hour = local.getUTCHours();
  const minute = local.getUTCMinutes();
  return { hour, minute, minuteOfDay: hour * 60 + minute, text: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
}
export function activityAt(minuteOfDay: number) {
  const minute = ((minuteOfDay % 1440) + 1440) % 1440;
  return roomSchedule.find((item) => minute >= item.start && minute < item.end)!;
}
export function roomPeriod(minuteOfDay: number) {
  if (minuteOfDay < 360 || minuteOfDay >= 1140) return "night";
  if (minuteOfDay < 480) return "dawn";
  if (minuteOfDay >= 1020) return "sunset";
  return "day";
}

// Each scheduled activity resolves to an available still, including time-of-day variants.
export function roomSceneAt(minuteOfDay: number) {
  const entry = activityAt(minuteOfDay);
  if (entry.activity === "balcony") return entry.start < 720 ? "balcony-morning" : "balcony-evening";
  if (entry.activity === "coffee") return entry.start >= 1140 ? "dinner" : "coffee";
  return entry.activity;
}
