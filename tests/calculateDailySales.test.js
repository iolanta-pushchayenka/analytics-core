import { describe, it, expect } from "vitest";
import { calculateDailySales } from "../src/eda/calculateDailySales.js";

describe("calculateDailySales", () => {
    it("aggregates sales amounts for the same date", () => {
        const rows = [
            { date: "2016-03-01", amount: "100.25" },
            { date: "2016-03-01", amount: "50.75" },
            { date: "2016-03-02", amount: "200.00" }
        ];

        expect(calculateDailySales(rows)).toEqual([
            { date: "2016-03-01", revenue: 151 },
            { date: "2016-03-02", revenue: 200 }
        ]);
    });

    it("sorts daily totals chronologically", () => {
        const rows = [
            { date: "2017-01-02", amount: "30" },
            { date: "2016-12-31", amount: "10" },
            { date: "2017-01-01", amount: "20" }
        ];

        expect(calculateDailySales(rows)).toEqual([
            { date: "2016-12-31", revenue: 10 },
            { date: "2017-01-01", revenue: 20 },
            { date: "2017-01-02", revenue: 30 }
        ]);
    });

    it("includes negative amounts in daily net revenue", () => {
        const rows = [
            { date: "2016-06-10", amount: "150.00" },
            { date: "2016-06-10", amount: "-40.50" },
            { date: "2016-06-11", amount: "-20" }
        ];

        expect(calculateDailySales(rows)).toEqual([
            { date: "2016-06-10", revenue: 109.5 },
            { date: "2016-06-11", revenue: -20 }
        ]);
    });

    it("uses exact decimal aggregation before converting to numbers", () => {
        const rows = [
            { date: "2016-07-01", amount: "0.1" },
            { date: "2016-07-01", amount: "0.2" },
            { date: "2016-07-01", amount: "0.000001" }
        ];

        expect(calculateDailySales(rows)).toEqual([
            { date: "2016-07-01", revenue: 0.300001 }
        ]);
    });

    it("returns an empty array for an empty dataset", () => {
        expect(calculateDailySales([])).toEqual([]);
    });

    it("does not invent zero-sales days that are absent from the dataset", () => {
        const rows = [
            { date: "2016-08-01", amount: "100" },
            { date: "2016-08-03", amount: "200" }
        ];

        expect(calculateDailySales(rows)).toEqual([
            { date: "2016-08-01", revenue: 100 },
            { date: "2016-08-03", revenue: 200 }
        ]);
    });

    it("does not mutate the input records", () => {
        const rows = [
            Object.freeze({ date: "2016-09-02", amount: "75.5" }),
            Object.freeze({ date: "2016-09-01", amount: "24.5" })
        ];

        const originalOrder = [...rows];

        calculateDailySales(Object.freeze(rows));

        expect(rows).toEqual(originalOrder);
    });
});
