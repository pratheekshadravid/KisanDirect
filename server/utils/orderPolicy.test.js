import test from "node:test";
import assert from "node:assert/strict";
import { addCalendarDays, canCancelOrder, dateIsAtLeastDaysAhead, validDateOnly } from "./orderPolicy.js";

test("validates real calendar dates, including leap days", () => {
  assert.equal(validDateOnly("2024-02-29"), true);
  assert.equal(validDateOnly("2025-02-29"), false);
  assert.equal(validDateOnly("2025-13-01"), false);
});

test("advances date-only values across month boundaries", () => {
  assert.equal(addCalendarDays("2026-02-27", 3), "2026-03-02");
});

test("enforces bulk delivery and advance booking minimum lead times", () => {
  const now = new Date("2026-03-01T10:00:00.000Z");
  assert.equal(dateIsAtLeastDaysAhead("2026-03-03", 3, now), false);
  assert.equal(dateIsAtLeastDaysAhead("2026-03-04", 3, now), true);
  assert.equal(dateIsAtLeastDaysAhead("2026-03-14", 14, now), false);
  assert.equal(dateIsAtLeastDaysAhead("2026-03-15", 14, now), true);
});

test("standard orders can be cancelled only within three hours", () => {
  const order = { status: "Pending", createdAt: new Date("2026-02-27T10:00:00.000Z") };
  assert.equal(canCancelOrder(order, new Date("2026-02-27T12:59:59.999Z")), true);
  assert.equal(canCancelOrder(order, new Date("2026-02-27T13:00:00.000Z")), false);
  assert.equal(canCancelOrder({ ...order, status: "Packed" }, new Date("2026-02-27T11:00:00.000Z")), false);
});

test("bulk orders can be cancelled through the day three days before delivery", () => {
  const order = {
    status: "Pending",
    bulkOrder: true,
    expectedDeliveryDate: "2026-03-10",
    createdAt: new Date("2026-02-27T10:00:00.000Z"),
  };
  assert.equal(canCancelOrder(order, new Date("2026-03-07T17:59:00.000Z")), true);
  assert.equal(canCancelOrder(order, new Date("2026-03-07T18:31:00.000Z")), false);
});
