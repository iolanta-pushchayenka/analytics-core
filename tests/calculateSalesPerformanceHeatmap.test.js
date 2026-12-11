import { describe, it, expect } from "vitest";

import { calculateSalesPerformanceHeatmap } from "../src/eda/calculateSalesPerformanceHeatmap.js";

describe("calculateSalesPerformanceHeatmap", () => {
    it("groups daily revenue by year, month and weekday", () => {
        const dailySales = [
            { date: "2024-01-01", revenue: 100 },
            { date: "2024-01-08", revenue: 300 },
            { date: "2024-01-02", revenue: 200 }
        ];

        expect(calculateSalesPerformanceHeatmap(dailySales)).toEqual([
            {
                year: 2024,
                month: 1,
                weekdayIndex: 0,
                totalRevenue: 400,
                averageRevenue: 200,
                daysCount: 2
            },
            {
                year: 2024,
                month: 1,
                weekdayIndex: 1,
                totalRevenue: 200,
                averageRevenue: 200,
                daysCount: 1
            }
        ]);
    });

    it("keeps the same month in different years separate", () => {
        const result = calculateSalesPerformanceHeatmap([
            { date: "2024-01-01", revenue: 100 },
            { date: "2025-01-06", revenue: 500 }
        ]);

        expect(result).toHaveLength(2);
        expect(result[0].year).toBe(2024);
        expect(result[1].year).toBe(2025);
        expect(result[0].averageRevenue).toBe(100);
        expect(result[1].averageRevenue).toBe(500);
    });

    it("keeps different months separate", () => {
        const result = calculateSalesPerformanceHeatmap([
            { date: "2024-01-01", revenue: 100 },
            { date: "2024-02-05", revenue: 200 }
        ]);

        expect(result.map((item) => item.month)).toEqual([1, 2]);
    });

    it("uses Monday-first weekday indexing", () => {
        const result = calculateSalesPerformanceHeatmap([
            { date: "2024-01-07", revenue: 70 },
            { date: "2024-01-01", revenue: 10 }
        ]);

        expect(result.map((item) => item.weekdayIndex)).toEqual([0, 6]);
    });

    it("calculates the average per observed day", () => {
        const result = calculateSalesPerformanceHeatmap([
            { date: "2024-01-01", revenue: 100 },
            { date: "2024-01-08", revenue: 200 },
            { date: "2024-01-15", revenue: 600 }
        ]);

        expect(result[0]).toMatchObject({
            totalRevenue: 900,
            averageRevenue: 300,
            daysCount: 3
        });
    });

    it("preserves negative net revenue and decimal precision", () => {
        const result = calculateSalesPerformanceHeatmap([
            { date: "2024-01-01", revenue: 0.1 },
            { date: "2024-01-08", revenue: 0.2 },
            { date: "2024-01-15", revenue: -1 }
        ]);

        expect(result[0]).toMatchObject({
            totalRevenue: -0.7,
            averageRevenue: -0.233333,
            daysCount: 3
        });
    });

    it("does not invent missing days or empty cells", () => {
        const result = calculateSalesPerformanceHeatmap([
            { date: "2024-01-01", revenue: 100 },
            { date: "2024-01-15", revenue: 300 }
        ]);

        expect(result).toHaveLength(1);
        expect(result[0].daysCount).toBe(2);
        expect(result[0].averageRevenue).toBe(200);
    });

    it("counts observed days with zero revenue", () => {
        const result = calculateSalesPerformanceHeatmap([
            { date: "2024-01-01", revenue: 0 },
            { date: "2024-01-08", revenue: 100 }
        ]);

        expect(result[0]).toMatchObject({
            totalRevenue: 100,
            averageRevenue: 50,
            daysCount: 2
        });
    });

    it("returns an empty array for an empty dataset", () => {
        expect(calculateSalesPerformanceHeatmap([])).toEqual([]);
    });

    it("does not mutate the input records", () => {
        const dailySales = Object.freeze([
            Object.freeze({ date: "2024-01-08", revenue: 100 }),
            Object.freeze({ date: "2024-01-01", revenue: 200 })
        ]);

        const result = calculateSalesPerformanceHeatmap(dailySales);

        expect(dailySales[0].date).toBe("2024-01-08");
        expect(dailySales[1].date).toBe("2024-01-01");
        expect(result[0].totalRevenue).toBe(300);
    });
});
