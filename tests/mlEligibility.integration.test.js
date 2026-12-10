import { describe, expect, it } from "vitest";
import { validateDataset } from "../src/preparation/validateDataset.js";

const columns = ["Order Date", "Sales", "Customer ID", "Order ID", "Category"];

const mapping = {
    date: "Order Date",
    amount: "Sales",
    customerId: "Customer ID",
    orderId: "Order ID",
    category: "Category"
};

const formats = {
    date: "YMD_DASH",
    amount: "dot",
    twoDigitYearCentury: 2000
};

// Generate raw CSV records with consecutive dates.
function makeDataset(days) {
    return Array.from({ length: days }, (_, i) => ({
        "Order Date": new Date(Date.UTC(2026, 0, i + 1))
            .toISOString()
            .slice(0, 10),
        Sales: String(100 + i),
        "Customer ID": `C-${i + 1}`,
        "Order ID": `O-${i + 1}`,
        Category: "Office Supplies"
    }));
}

describe("ML eligibility integration", () => {
    it("includes five EDA and two ML operations", () => {
        const result = validateDataset(
            makeDataset(47),
            columns,
            mapping,
            formats
        );

        expect(Object.keys(result.analysisEligibility)).toHaveLength(7);

        expect(result.analysisEligibility).toHaveProperty("overallNetSales");
        expect(result.analysisEligibility).toHaveProperty("dailySalesTrends");
        expect(result.analysisEligibility).toHaveProperty("salesByCategory");
        expect(result.analysisEligibility).toHaveProperty(
            "customerLinkedSales"
        );
        expect(result.analysisEligibility).toHaveProperty(
            "customerSalesByDate"
        );
        expect(result.analysisEligibility).toHaveProperty("salesForecasting");
        expect(result.analysisEligibility).toHaveProperty(
            "customerSegmentation"
        );
    });

    it("marks forecasting and segmentation available for a valid dataset", () => {
        const result = validateDataset(
            makeDataset(47),
            columns,
            mapping,
            formats
        );

        expect(result.integrity.status).toBe("passed");
        expect(result.analysisEligibility.salesForecasting.status).toBe(
            "available"
        );
        expect(result.analysisEligibility.customerSegmentation.status).toBe(
            "available"
        );
    });

    it("preserves EDA when forecasting is unavailable", () => {
        const result = validateDataset(
            makeDataset(10),
            columns,
            mapping,
            formats
        );

        expect(result.analysisEligibility.salesForecasting.status).toBe(
            "unavailable"
        );

        expect(result.analysisEligibility.overallNetSales.status).toBe(
            "available"
        );
        expect(result.analysisEligibility.dailySalesTrends.status).toBe(
            "available"
        );
    });

    it("disables segmentation without customer and order mappings", () => {
        const limitedMapping = {
            ...mapping,
            customerId: null,
            orderId: null
        };

        const result = validateDataset(
            makeDataset(47),
            columns,
            limitedMapping,
            formats
        );

        expect(result.analysisEligibility.customerSegmentation.status).toBe(
            "unavailable"
        );

        expect(result.analysisEligibility.salesForecasting.status).toBe(
            "available"
        );
    });

    it("does not mutate the original CSV records", () => {
        const rows = makeDataset(47);
        const original = structuredClone(rows);

        validateDataset(rows, columns, mapping, formats);

        expect(rows).toEqual(original);
    });
});
