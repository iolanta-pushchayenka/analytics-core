import { describe, expect, it } from "vitest";
import { calculateDailyRevenue } from "../../src/forecasts/calculateDailyRevenue.js";

describe("calculateDailyRevenue", () => {
    // Combine sales that belong to the same calendar day.
    it("aggregates multiple sales for the same date", () => {
        const rows = [
            { date: "2014-01-03", amount: "100.50" },
            { date: "2014-01-03", amount: "200.25" },
            { date: "2014-01-04", amount: "80.00" }
        ];

        expect(calculateDailyRevenue(rows)).toEqual([
            { date: "2014-01-03", dailyRevenue: 300.75 },
            { date: "2014-01-04", dailyRevenue: 80 }
        ]);
    });

    // Return daily totals in chronological order.
    it("sorts dates chronologically", () => {
        const rows = [
            { date: "2014-01-05", amount: "50" },
            { date: "2014-01-03", amount: "100" },
            { date: "2014-01-04", amount: "75" }
        ];

        expect(calculateDailyRevenue(rows).map((row) => row.date)).toEqual([
            "2014-01-03",
            "2014-01-04",
            "2014-01-05"
        ]);
    });

    // Include negative amounts when calculating net revenue.
    it("includes negative amounts", () => {
        const rows = [
            { date: "2014-01-03", amount: "100" },
            { date: "2014-01-03", amount: "-25.50" }
        ];

        expect(calculateDailyRevenue(rows)).toEqual([
            { date: "2014-01-03", dailyRevenue: 74.5 }
        ]);
    });

    // Return no daily totals when the input is empty.
    it("returns an empty array for an empty dataset", () => {
        expect(calculateDailyRevenue([])).toEqual([]);
    });

    // Sum decimal amounts without floating-point accumulation errors.
    it("preserves decimal precision when aggregating sales", () => {
        const rows = [
            { date: "2014-01-03", amount: "0.1" },
            { date: "2014-01-03", amount: "0.2" },
            { date: "2014-01-03", amount: "0.3" }
        ];

        expect(calculateDailyRevenue(rows)).toEqual([
            { date: "2014-01-03", dailyRevenue: 0.6 }
        ]);
    });
});
