import { useFormatter, useNow } from "next-intl";

/** The API sends some timestamps without an offset; they are UTC. */
export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const iso = value.length <= 10 ? `${value}T00:00:00` : value;
  return new Date(hasZone || value.length <= 10 ? iso : `${iso}Z`);
}

/** Locale-aware formatting helpers, all in the region's time zone set by next-intl. */
export function useFmt() {
  const f = useFormatter();
  const now = useNow({ updateInterval: 30_000 });
  const d = (v: string | Date | null | undefined) => toDate(v);
  return {
    time: (v: string | Date | null | undefined) => {
      const x = d(v);
      return x ? f.dateTime(x, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "—";
    },
    timeSec: (v: string | Date | null | undefined) => {
      const x = d(v);
      return x
        ? f.dateTime(x, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
        : "—";
    },
    date: (v: string | Date | null | undefined) => {
      const x = d(v);
      return x ? f.dateTime(x, { day: "numeric", month: "short" }) : "—";
    },
    dateLong: (v: string | Date | null | undefined) => {
      const x = d(v);
      return x ? f.dateTime(x, { day: "numeric", month: "long", year: "numeric" }) : "—";
    },
    dateTime: (v: string | Date | null | undefined) => {
      const x = d(v);
      return x
        ? f.dateTime(x, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        : "—";
    },
    relative: (v: string | Date | null | undefined) => {
      const x = d(v);
      return x ? f.relativeTime(x, now) : "—";
    },
    number: (n: number | null | undefined, digits = 0) =>
      n == null ? "—" : f.number(n, { maximumFractionDigits: digits, minimumFractionDigits: digits }),
    daysLeft: (v: string | null | undefined) => {
      const x = d(v);
      if (!x) return null;
      return Math.ceil((x.getTime() - now.getTime()) / 86_400_000);
    },
    minutesSince: (v: string | Date | null | undefined) => {
      const x = d(v);
      return x ? Math.max(0, Math.round((now.getTime() - x.getTime()) / 60_000)) : null;
    },
  };
}
