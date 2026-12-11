import { describe, expect, it, vi } from "vitest";
import { calculateEda } from "../src/eda/calculateEda.js";

import { buildCorrelationAnalysis } from "../src/eda/buildCorrelationAnalysis.js";

// Replace data selectors with predictable test results.
vi.mock("../src/preparation/buildAnalysisEligibility.js", () => ({
    selectAnalysisRows: vi.fn((result, operation) => ({
        status: "available",
        rows: result[operation] ?? []
    }))
}));

// Replace KPI calculations with known values.
vi.mock("../src/eda/calculateKpis.js", () => ({
    calculateTotalRevenue: vi.fn(() => "600.00"),
    calculateNumberOfOrders: vi.fn(() => 3),
    calculateAverageOrderValue: vi.fn(() => "200.00"),
    calculateUniqueCustomers: vi.fn(() => 2)
}));

vi.mock("../src/eda/calculateMonthlyKpiChanges.js", () => ({
    calculateMonthlyKpiChanges: vi.fn(() => ({
        changes: { totalSales: 10 }
    }))
}));

vi.mock("../src/eda/calculateMonthlySales.js", () => ({
    calculateMonthlySales: vi.fn(() => [{ month: "2026-01", revenue: 600 }])
}));

vi.mock("../src/eda/calculateSalesByCategory.js", () => ({
    calculateSalesByCategory: vi.fn(() => [
        { category: "Furniture", revenue: 600 }
    ])
}));

vi.mock("../src/eda/calculateSalesDistribution.js", () => ({
    calculateSalesDistribution: vi.fn(() => [{ range: "100–300", count: 3 }])
}));

vi.mock("../src/eda/buildCorrelationAnalysis.js", () => ({
    buildCorrelationAnalysis: vi.fn(() => ({
        status: "available",
        columns: ["Sales", "Profit"],
        matrix: []
    }))
}));

describe("calculateEda", () => {
    it("returns all analytics results including daily sales and heatmap", () => {
        const eda = calculateEda({
            result: {
                overallNetSales: [{ amount: "100" }],
                customerLinkedSales: [{ customerId: "C1" }],
                dailySalesTrends: [
                    { date: "2026-01-05", amount: "100.25" },
                    { date: "2026-01-05", amount: "49.75" },
                    { date: "2026-01-12", amount: "200.00" },
                    { date: "2026-01-06", amount: "250.00" }
                ],
                salesByCategory: [{ category: "Furniture" }]
            },
            mapping: {
                amount: "Sales",
                orderId: "Order ID"
            },
            columns: ["Sales", "Profit"],
            fullRows: [{ Sales: "100", Profit: "20" }]
        });

        // Verify existing business KPIs.
        expect(eda.totalRevenue).toBe("600.00");
        expect(eda.numberOfOrders).toBe(3);
        expect(eda.averageOrderValue).toBe("200.00");
        expect(eda.uniqueCustomers).toBe(2);

        // Verify existing EDA calculations.
        expect(eda.monthlyChanges.changes.totalSales).toBe(10);

        expect(eda.monthlySales).toEqual([{ month: "2026-01", revenue: 600 }]);

        expect(eda.salesByCategory).toHaveLength(1);
        expect(eda.salesDistribution).toHaveLength(1);
        expect(eda.correlationAnalysis.status).toBe("available");

        // Verify real daily aggregation.
        expect(eda.dailySales).toEqual([
            { date: "2026-01-05", revenue: 150 },
            { date: "2026-01-06", revenue: 250 },
            { date: "2026-01-12", revenue: 200 }
        ]);

        // Verify real heatmap aggregation.
        expect(eda.salesPerformanceHeatmap).toEqual([
            {
                year: 2026,
                month: 1,
                weekdayIndex: 0,
                totalRevenue: 350,
                averageRevenue: 175,
                daysCount: 2
            },
            {
                year: 2026,
                month: 1,
                weekdayIndex: 1,
                totalRevenue: 250,
                averageRevenue: 250,
                daysCount: 1
            }
        ]);

        // Verify correlation analysis receives original CSV values.
        expect(buildCorrelationAnalysis).toHaveBeenCalledWith({
            columns: ["Sales", "Profit"],
            rows: [{ Sales: "100", Profit: "20" }],
            mapping: {
                amount: "Sales",
                orderId: "Order ID"
            }
        });
    });

    it("rejects missing validated data or mapping", () => {
        expect(() =>
            calculateEda({
                result: null,
                mapping: null
            })
        ).toThrow("Validated dataset and column mapping are required.");
    });

    it("does not calculate order KPIs without Order ID mapping", () => {
        const eda = calculateEda({
            result: {
                overallNetSales: [],
                customerLinkedSales: [],
                dailySalesTrends: [],
                salesByCategory: []
            },
            mapping: {
                amount: "Sales"
            }
        });

        expect(eda.numberOfOrders).toBeNull();
        expect(eda.averageOrderValue).toBeNull();

        // No dated sales means no daily observations or heatmap cells.
        expect(eda.dailySales).toEqual([]);
        expect(eda.salesPerformanceHeatmap).toEqual([]);
    });
});
