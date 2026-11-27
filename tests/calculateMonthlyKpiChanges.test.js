import { expect, it } from "vitest";
import {
  calculateMonthlyKpiChanges,
  calculatePercentageChange,
  selectComparisonMonths,
} from "../src/eda/calculateMonthlyKpiChanges.js";

const november = { date: "2025-11-25", dateStatus: "valid", amount: "10", orderId: "A", customerId: "1" };
const december = { date: "2025-12-01", dateStatus: "valid", amount: "35", orderId: "B", customerId: "1" };
const january = { date: "2026-01-02", dateStatus: "valid", amount: "1000", orderId: "D", customerId: "3" };
const invalid = { date: "2099-01-01", dateStatus: "invalid", amount: "1000" };
const mapping = { orderId: "Order", customerId: "Customer" };

it("selects the two calendar months before the latest valid month across a year boundary", () => {
  expect(selectComparisonMonths([december, invalid, january, november])).toEqual({
    currentMonth: "2025-12",
    comparisonMonth: "2025-11",
    currentRows: [december],
    previousRows: [november],
  });
});

it("compares revenue, unique orders, customers, and average order value", () => {
  const rows = [
    january,
    december,
    { ...december, amount: "-5" },
    { ...december, amount: "0", orderId: "C", customerId: "2" },
    november,
  ];

  expect(calculateMonthlyKpiChanges(rows, mapping)).toEqual({
    currentMonth: "2025-12",
    previousMonth: "2025-11",
    changes: {
      totalSales: "+200.0%",
      orders: "+100.0%",
      customers: "+100.0%",
      averageOrderValue: "+50.0%",
    },
  });
  expect(calculateMonthlyKpiChanges(rows, {}).changes).toEqual({
    totalSales: "+200.0%",
    orders: null,
    customers: null,
    averageOrderValue: null,
  });
});

it("returns null changes when a comparison month has no sales", () => {
  expect(calculateMonthlyKpiChanges([january, november], mapping)).toEqual({
    currentMonth: "2025-12",
    previousMonth: "2025-11",
    changes: null,
  });
});

it("returns no comparison without valid dates", () => {
  expect(selectComparisonMonths([])).toBeNull();
  expect(calculateMonthlyKpiChanges([invalid, { date: null, dateStatus: "missing" }], mapping)).toBeNull();
});

it.each([
  [2, 3, "-33.3%"],
  ["1.0005", "1", "+0.1%"],
  ["0.9999", "1", "0.0%"],
  ["0", "10", "-100.0%"],
  ["-5", "10", "-150.0%"],
  ["1", "0", null],
  ["1", "-1", null],
  [null, "1", null],
  ["1", null, null],
])("calculates percentage change from %s against %s", (current, previous, expected) => {
  expect(calculatePercentageChange(current, previous)).toBe(expected);
});
