import { buildMlEligibility } from "../src/preparation/buildMlEligibility.js";
import { describe, expect, it } from "vitest";

// Generate consecutive ISO dates without depending on local timezone.
function makeDate(dayOffset) {
    return new Date(Date.UTC(2026, 0, 1 + dayOffset))
        .toISOString()
        .slice(0, 10);
}

// Create one normalized sales record, as produced by validateDataset.
function makeRow(index, overrides = {}) {
    return {
        recordNumber: index + 1,
        date: makeDate(index),
        amount: "100",
        dateStatus: "valid",
        amountStatus: "valid",
        validForSales: true,
        customerId: `C-${index + 1}`,
        orderId: `O-${index + 1}`,
        category: "Office Supplies",
        ...overrides
    };
}

// Generate records spanning the specified number of calendar days.
function makeDailyRows(days) {
    return Array.from({ length: days }, (_, index) => makeRow(index));
}

const FULL_MAPPING = {
    date: "Order Date",
    amount: "Sales",
    customerId: "Customer ID",
    orderId: "Order ID",
    category: "Category"
};

describe("buildMlEligibility — Sales Forecasting", () => {
    it("allows forecasting with 47 consecutive daily observations", () => {
        const result = buildMlEligibility(makeDailyRows(47), FULL_MAPPING);

        const forecast = result.salesForecasting;

        expect(forecast.status).toBe("available");
        expect(forecast.reason).toBeNull();

        expect(forecast.eligibleCount).toBe(47);
        expect(forecast.excludedCount).toBe(0);
        expect(forecast.dailyObservations).toBe(47);

        expect(forecast.trainDays).toBe(32);
        expect(forecast.validationDays).toBe(7);
        expect(forecast.testDays).toBe(8);
    });

    it("rejects a time series with only 46 days", () => {
        const result = buildMlEligibility(makeDailyRows(46), FULL_MAPPING);

        expect(result.salesForecasting.status).toBe("unavailable");
        expect(result.salesForecasting.reason).toBe(
            "forecast_preparation_failed"
        );
    });

    it("rejects a dataset without eligible sales records", () => {
        const rows = [
            makeRow(0, {
                date: null,
                dateStatus: "invalid",
                validForSales: false
            }),
            makeRow(1, {
                amount: null,
                amountStatus: "invalid",
                validForSales: false
            })
        ];

        const result = buildMlEligibility(rows, FULL_MAPPING);

        expect(result.salesForecasting.status).toBe("unavailable");
        expect(result.salesForecasting.reason).toBe("no_eligible_records");
        expect(result.salesForecasting.eligibleCount).toBe(0);
        expect(result.salesForecasting.excludedCount).toBe(2);
    });

    it("counts calendar days rather than individual sales rows", () => {
        const rows = makeDailyRows(47);

        const extraRows = makeDailyRows(47).map((row, index) => ({
            ...row,
            recordNumber: index + 48,
            customerId: `EXTRA-${index}`,
            orderId: `EXTRA-ORDER-${index}`
        }));

        const result = buildMlEligibility(
            [...rows, ...extraRows],
            FULL_MAPPING
        );

        expect(result.salesForecasting.status).toBe("available");
        expect(result.salesForecasting.eligibleCount).toBe(94);
        expect(result.salesForecasting.dailyObservations).toBe(47);
    });
});

describe("buildMlEligibility — Customer Segmentation", () => {
    it("rejects segmentation without Customer ID mapping", () => {
        const mapping = {
            ...FULL_MAPPING,
            customerId: null
        };

        const result = buildMlEligibility(makeDailyRows(47), mapping);

        expect(result.customerSegmentation.status).toBe("unavailable");
        expect(result.customerSegmentation.reason).toBe(
            "unmapped_required_fields"
        );
        expect(result.customerSegmentation.unmappedFields).toEqual([
            "customerId"
        ]);
    });

    it("rejects segmentation without Order ID mapping", () => {
        const mapping = {
            ...FULL_MAPPING,
            orderId: null
        };

        const result = buildMlEligibility(makeDailyRows(47), mapping);

        expect(result.customerSegmentation.status).toBe("unavailable");
        expect(result.customerSegmentation.unmappedFields).toEqual(["orderId"]);
    });

    it("rejects segmentation when there are no eligible purchases", () => {
        const rows = [
            makeRow(0, {
                amount: "0",
                amountStatus: "valid"
            }),
            makeRow(1, {
                amount: "-50",
                amountStatus: "negative"
            })
        ];

        const result = buildMlEligibility(rows, FULL_MAPPING);

        expect(result.customerSegmentation.status).toBe("unavailable");
        expect(result.customerSegmentation.reason).toBe(
            "no_eligible_purchases"
        );
    });

    it("rejects segmentation with only one customer", () => {
        const rows = [
            makeRow(0, {
                customerId: "C-1",
                orderId: "O-1"
            }),
            makeRow(1, {
                customerId: "C-1",
                orderId: "O-2"
            })
        ];

        const result = buildMlEligibility(rows, FULL_MAPPING);

        expect(result.customerSegmentation.status).toBe("unavailable");
        expect(result.customerSegmentation.reason).toBe(
            "insufficient_customers"
        );
        expect(result.customerSegmentation.customerCount).toBe(1);
    });

    it("rejects identical RFM feature vectors", () => {
        const rows = [
            makeRow(0, {
                customerId: "C-1",
                orderId: "O-1",
                amount: "100"
            }),
            makeRow(0, {
                recordNumber: 2,
                customerId: "C-2",
                orderId: "O-2",
                amount: "100"
            })
        ];

        const result = buildMlEligibility(rows, FULL_MAPPING);

        expect(result.customerSegmentation.status).toBe("unavailable");
        expect(result.customerSegmentation.reason).toBe(
            "insufficient_distinct_customers"
        );
        expect(result.customerSegmentation.customerCount).toBe(2);
    });

    it("allows segmentation when customer RFM values differ", () => {
        const rows = [
            makeRow(0, {
                customerId: "C-1",
                orderId: "O-1",
                amount: "100"
            }),
            makeRow(1, {
                customerId: "C-2",
                orderId: "O-2",
                amount: "250"
            })
        ];

        const result = buildMlEligibility(rows, FULL_MAPPING);

        expect(result.customerSegmentation.status).toBe("available");
        expect(result.customerSegmentation.reason).toBeNull();

        expect(result.customerSegmentation.customerCount).toBe(2);
        expect(result.customerSegmentation.distinctFeatureCount).toBe(2);
        expect(result.customerSegmentation.eligibleCount).toBe(2);
    });

    it("excludes non-positive amounts from segmentation eligibility", () => {
        const rows = [
            makeRow(0, {
                customerId: "C-1",
                amount: "100"
            }),
            makeRow(1, {
                customerId: "C-2",
                amount: "250"
            }),
            makeRow(2, {
                customerId: "C-3",
                amount: "0"
            }),
            makeRow(3, {
                customerId: "C-4",
                amount: "-10",
                amountStatus: "negative"
            })
        ];

        const result = buildMlEligibility(rows, FULL_MAPPING);

        expect(result.customerSegmentation.status).toBe("available");
        expect(result.customerSegmentation.customerCount).toBe(2);
        expect(result.customerSegmentation.eligibleCount).toBe(2);
        expect(result.customerSegmentation.excludedCount).toBe(2);
    });
});

describe("buildMlEligibility — Data Integrity", () => {
    it("does not mutate prepared records or column mapping", () => {
        const rows = makeDailyRows(47);
        const mapping = { ...FULL_MAPPING };

        const originalRows = structuredClone(rows);
        const originalMapping = structuredClone(mapping);

        buildMlEligibility(rows, mapping);

        expect(rows).toEqual(originalRows);
        expect(mapping).toEqual(originalMapping);
    });
});
