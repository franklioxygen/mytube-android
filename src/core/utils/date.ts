/**
 * Epoch milliseconds of a backend date: `YYYYMMDD` (what the downloaders write to
 * `video.date`), an ISO string, or a timestamp already in milliseconds. Days without
 * a time are midnight UTC in both string forms. Null when it is not a valid date.
 */
export function parseDateMs(date: string | number | null | undefined): number | null {
  if (date == null || date === '') return null;
  if (typeof date === 'number') return Number.isFinite(date) ? date : null;
  const day = /^(\d{4})(\d{2})(\d{2})$/.exec(date);
  const ms = Date.parse(day ? `${day[1]}-${day[2]}-${day[3]}` : date);
  return Number.isNaN(ms) ? null : ms;
}
