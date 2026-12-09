export function indiaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function addCalendarDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function validDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function dateIsAtLeastDaysAhead(value, days, now = new Date()) {
  return validDateOnly(value) && value >= addCalendarDays(indiaDateString(now), days);
}

export function canCancelOrder(order, now = new Date()) {
  if (!["Pending", "Confirmed"].includes(order.status)) return false;
  if (order.bulkOrder) {
    if (!validDateOnly(order.expectedDeliveryDate)) return false;
    return indiaDateString(now) <= addCalendarDays(order.expectedDeliveryDate, -3);
  }
  return new Date(order.createdAt).getTime() + 3 * 60 * 60 * 1000 > now.getTime();
}
