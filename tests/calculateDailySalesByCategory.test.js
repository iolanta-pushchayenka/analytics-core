import { describe, expect, it } from "vitest";
import { calculateDailySalesByCategory } from "../src/eda/calculateDailySalesByCategory.js";

describe("calculateDailySalesByCategory", () => {
    it("groups sales by date and category", () => {
        const rows = [
            { date: "2017-12-02", category: "Technology", amount: 40 },
            { date: "2017-12-01", category: "Furniture", amount: 100 },
            { date: "2017-12-01", category: "Furniture", amount: 25.5 },
            { date: "2017-12-01", category: "Technology", amount: 70 }
        ];

        expect(calculateDailySalesByCategory(rows)).toEqual([
            { date: "2017-12-01", category: "Furniture", revenue: 125.5 },
            { date: "2017-12-01", category: "Technology", revenue: 70 },
            { date: "2017-12-02", category: "Technology", revenue: 40 }
        ]);
    });

    it("does not generate missing days or categories", () => {
        const rows = [
            { date: "2017-12-01", category: "Furniture", amount: 100 },
            { date: "2017-12-03", category: "Technology", amount: 50 }
        ];

        expect(calculateDailySalesByCategory(rows)).toHaveLength(2);
    });

    it("excludes records without a valid date", () => {
        const rows = [
            { date: null, category: "Furniture", amount: 100 },
            { date: "invalid", category: "Furniture", amount: 200 },
            { date: "2017-12-01", category: "Furniture", amount: 50 }
        ];

        expect(calculateDailySalesByCategory(rows)).toEqual([
            { date: "2017-12-01", category: "Furniture", revenue: 50 }
        ]);
    });

    it("does not mutate source records", () => {
        const rows = [
            { date: "2017-12-01", category: "Furniture", amount: 100 }
        ];
        const original = structuredClone(rows);

        calculateDailySalesByCategory(rows);

        expect(rows).toEqual(original);
    });
});
