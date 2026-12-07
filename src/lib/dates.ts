/** Ngày giờ theo múi giờ trường (mặc định Asia/Ho_Chi_Minh). Ngày được lưu dạng chuỗi YYYY-MM-DD. */
const TZ = process.env.TZ_SCHOOL ?? "Asia/Ho_Chi_Minh";

function parts(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    second: "2-digit", hour12: false,
  });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour === "24" ? "00" : p.hour}:${p.minute}:${p.second}` };
}

export const today = () => parts().date;
export const nowTime = () => parts().time;

/** 1 = Thứ 2 ... 7 = Chủ nhật */
export function isoWeekday(day: string) {
  const d = new Date(`${day}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Thứ 2 của tuần chứa ngày */
export function mondayOf(day: string) {
  return addDays(day, 1 - isoWeekday(day));
}

export function fmtDate(day: string | Date | null | undefined) {
  if (!day) return "";
  if (day instanceof Date) day = parts(day).date;
  const [y, m, d] = day.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function fmtDateTime(d: Date | string) {
  const x = typeof d === "string" ? new Date(d) : d;
  const p = parts(x);
  return `${p.time.slice(0, 5)} ${fmtDate(p.date)}`;
}

export function isValidDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}
