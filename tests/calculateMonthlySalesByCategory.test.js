import { describe, expect, it } from "vitest";
import { calculateMonthlySalesByCategory } from "../src/eda/calculateMonthlySalesByCategory.js";

describe("calculateMonthlySalesByCategory", () => {
    it("groups sales by month and category and includes negative amounts", () => {
        const rows = [
            { date: "2017-12-01", category: "Technology", amount: "20" },
            { date: "2017-11-02", category: "Technology", amount: "10.10" },
            { date: "2017-11-14", category: "Technology", amount: "-0.20" },
            { date: "2017-11-10", category: "Furniture", amount: "5" },
            { date: null, category: "Technology", amount: "100" },
            { date: "2017-11-22", category: null, amount: "200" }
        ];

        expect(calculateMonthlySalesByCategory(rows)).toEqual([
            { month: "2017-11", category: "Furniture", revenue: 5 },
            { month: "2017-11", category: "Technology", revenue: 9.9 },
            { month: "2017-12", category: "Technology", revenue: 20 }
        ]);
    });

    it("returns no points for an empty dataset", () => {
        expect(calculateMonthlySalesByCategory([])).toEqual([]);
    });
});
