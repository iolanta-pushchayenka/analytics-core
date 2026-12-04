import { expect, it } from "vitest";
import {
    calculateTotalRevenue,
    calculateNumberOfOrders,
    calculateAverageOrderValue,
    calculateUniqueCustomers
} from "../src/eda/calculateKpis.js";

it("returns zero totals and an unavailable average for empty data", () => {
    expect(calculateTotalRevenue([])).toBe("0");
    expect(calculateNumberOfOrders([])).toBe(0);
    expect(calculateUniqueCustomers([])).toBe(0);
    expect(calculateAverageOrderValue([])).toBeNull();
});

it("counts distinct IDs and includes signed and zero sales", () => {
    const rows = [
        { amount: "8.125001", orderId: "A", customerId: "001" },
        { amount: "-1.125001", orderId: "A", customerId: "001" },
        { amount: "0", orderId: "B", customerId: "1" },
        { amount: "5", orderId: null, customerId: null }
    ];

    // An unlinked sale contributes to total revenue but not average order value.
    expect(calculateTotalRevenue(rows)).toBe("12");
    expect(calculateNumberOfOrders(rows)).toBe(2);
    expect(calculateUniqueCustomers(rows)).toBe(2);
    expect(calculateAverageOrderValue(rows)).toBe("3.50");
});

it("returns no average when every sale lacks an order ID", () => {
    expect(
        calculateAverageOrderValue([{ amount: "10", orderId: null }])
    ).toBeNull();
});

it.each([
    ["1.005", "1.01"],
    ["-1.005", "-1.01"],
    ["-0.004999", "0.00"]
])("rounds an order worth %s to %s", (amount, expected) => {
    const rows = [{ amount, orderId: "A" }];
    expect(calculateTotalRevenue(rows)).toBe(amount);
    expect(calculateAverageOrderValue(rows)).toBe(expected);
});

// Verify exact revenue for whole-number sales.
it("calculates total revenue for positive amounts", () => {
    const rows = [{ amount: "100" }, { amount: "200" }];

    expect(calculateTotalRevenue(rows)).toBe("300");
});

// Include negative amounts when calculating net revenue.
it("calculates net revenue with returns", () => {
    const rows = [{ amount: "100.50" }, { amount: "-20.25" }];

    expect(calculateTotalRevenue(rows)).toBe("80.25");
});

// Preserve decimal precision without floating-point errors.
it("calculates fractional revenue exactly", () => {
    const rows = [{ amount: "0.10" }, { amount: "0.20" }];

    expect(calculateTotalRevenue(rows)).toBe("0.3");
});

// Correctly aggregate multiple negative sales amounts.
it("calculates negative net revenue", () => {
    const rows = [{ amount: "-10.50" }, { amount: "-2.25" }];

    expect(calculateTotalRevenue(rows)).toBe("-12.75");
});

// Avoid negative zero when positive and negative sales cancel out.
it("returns zero when sales and returns cancel out", () => {
    const rows = [{ amount: "10.50" }, { amount: "-10.50" }];

    expect(calculateTotalRevenue(rows)).toBe("0");
});
