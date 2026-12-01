import { expect, it } from "vitest";
import {
    calculateMonthlyKpiChanges,
    calculatePercentageChange,
    selectComparisonMonths
} from "../src/eda/calculateMonthlyKpiChanges.js";

const november = {
    date: "2025-11-25",
    dateStatus: "valid",
    amount: "10",
    orderId: "A",
    customerId: "1"
};

const december = {
    date: "2025-12-01",
    dateStatus: "valid",
    amount: "35",
    orderId: "B",
    customerId: "1"
};

const january = {
    date: "2026-01-02",
    dateStatus: "valid",
    amount: "1000",
    orderId: "D",
    customerId: "3"
};

const invalid = {
    date: "2099-01-01",
    dateStatus: "invalid",
    amount: "1000"
};

const mapping = {
    orderId: "Order",
    customerId: "Customer"
};

// Compare the latest dataset month with the previous calendar month.
it("selects January and December across a year boundary", () => {
    expect(
        selectComparisonMonths([december, invalid, january, november])
    ).toEqual({
        currentMonth: "2026-01",
        comparisonMonth: "2025-12",
        currentRows: [january],
        previousRows: [december]
    });
});

// Verify percentage changes for revenue, orders, customers, and AOV.
it("compares revenue, unique orders, customers, and average order value", () => {
    const rows = [
        december,
        { ...december, amount: "-5" },
        { ...december, amount: "0", orderId: "C", customerId: "2" },
        november
    ];

    expect(calculateMonthlyKpiChanges(rows, mapping)).toEqual({
        currentMonth: "2025-12",
        previousMonth: "2025-11",
        changes: {
            totalSales: "+200.0%",
            orders: "+100.0%",
            customers: "+100.0%",
            averageOrderValue: "+50.0%"
        }
    });

    expect(calculateMonthlyKpiChanges(rows, {}).changes).toEqual({
        totalSales: "+200.0%",
        orders: null,
        customers: null,
        averageOrderValue: null
    });
});

// Return unavailable changes when the previous calendar month has no data.
it("returns null changes when the previous month has no sales", () => {
    expect(calculateMonthlyKpiChanges([january, november], mapping)).toEqual({
        currentMonth: "2026-01",
        previousMonth: "2025-12",
        changes: null
    });
});

// Compare January and February when their revenue is equal.
it("returns zero revenue change for equal consecutive months", () => {
    const rows = [
        {
            date: "2026-01-01",
            dateStatus: "valid",
            amount: "100"
        },
        {
            date: "2026-01-02",
            dateStatus: "valid",
            amount: "200"
        },
        {
            date: "2026-02-01",
            dateStatus: "valid",
            amount: "300"
        }
    ];

    expect(calculateMonthlyKpiChanges(rows, {})).toEqual({
        currentMonth: "2026-02",
        previousMonth: "2026-01",
        changes: {
            totalSales: "0.0%",
            orders: null,
            customers: null,
            averageOrderValue: null
        }
    });
});

// Return null when no valid dates are available.
it("returns no comparison without valid dates", () => {
    expect(selectComparisonMonths([])).toBeNull();

    expect(
        calculateMonthlyKpiChanges(
            [invalid, { date: null, dateStatus: "missing" }],
            mapping
        )
    ).toBeNull();
});

// Verify percentage calculations and edge cases.
it.each([
    [2, 3, "-33.3%"],
    ["1.0005", "1", "+0.1%"],
    ["0.9999", "1", "0.0%"],
    ["0", "10", "-100.0%"],
    ["-5", "10", "-150.0%"],
    ["1", "0", null],
    ["1", "-1", null],
    [null, "1", null],
    ["1", null, null]
])(
    "calculates percentage change from %s against %s",
    (current, previous, expected) => {
        expect(calculatePercentageChange(current, previous)).toBe(expected);
    }
);
