import { describe, expect, it } from "vitest";

import { parseCsv } from "../../src/preparation/parseCsv.js";
import { validateDataset } from "../../src/preparation/validateDataset.js";
import { selectAnalysisRows } from "../../src/preparation/buildAnalysisEligibility.js";

import {
    prepareForecastData,
    splitForecastData
} from "../../src/forecasts/runForecast.js";

import { evaluateForecastPeriod } from "../../src/forecasts/evaluateForecast.js";

import { calculateRidgeComparison } from "../../experiments/runSuperstoreRidge.js";

const mapping = {
    date: "Order Date",
    amount: "Sales",
    customerId: "Customer ID",
    orderId: "Order ID",
    category: "Category"
};

const formats = {
    date: "DMY_SLASH",
    amount: "dot",
    twoDigitYearCentury: 2000
};

// Generate deterministic CSV sales with trend and weekday effects.
function createCsv(dayCount = 112, changeTest = false) {
    const lines = ["Order Date,Sales,Customer ID,Order ID,Category"];

    for (let i = 0; i < dayCount; i++) {
        const date = new Date(Date.UTC(2024, 0, 1 + i));

        const day = String(date.getUTCDate()).padStart(2, "0");
        const month = String(date.getUTCMonth() + 1).padStart(2, "0");
        const year = date.getUTCFullYear();

        const weekday = date.getUTCDay();

        let sales = 200 + i * 2 + weekday * 12 + (i % 5) * 7;

        // Only change dates belonging to the chronological Test period.
        if (changeTest && i >= 94) {
            sales += 1000;
        }

        lines.push(
            [
                `${day}/${month}/${year}`,
                sales.toFixed(2),
                `CUST-${i}`,
                `ORDER-${i}`,
                "Office Supplies"
            ].join(",")
        );
    }

    return lines.join("\n");
}

// Prepare a synthetic CSV using the real shared preparation pipeline.
async function prepareFixtureRows(changeTest = false) {
    const csv = createCsv(112, changeTest);

    const { rows, columns } = await parseCsv(csv);

    const preparation = validateDataset(rows, columns, mapping, formats);

    const selected = selectAnalysisRows(preparation, "dailySalesTrends");

    expect(selected.rows).toHaveLength(112);

    return selected.rows;
}

// Compare the main numeric forecasting metrics.
function expectSameMetrics(actual, expected) {
    expect(actual.evaluatedCount).toBe(expected.evaluatedCount);
    expect(actual.mae).toBeCloseTo(expected.mae, 6);
    expect(actual.rmse).toBeCloseTo(expected.rmse, 6);
}

describe("MAX-02 Ridge experiment integration", () => {
    it("runs preparation, Grid Search and Test comparison", async () => {
        const preparedRows = await prepareFixtureRows();

        const result = calculateRidgeComparison(preparedRows, {
            name: "Synthetic Integration Fixture",
            inputRows: 112
        });

        expect(result.schemaVersion).toBe(1);

        expect(result.dataset.inputRows).toBe(112);
        expect(result.dataset.eligibleRows).toBe(112);
        expect(result.dataset.calendarDays).toBe(112);
        expect(result.dataset.observedDays).toBe(112);
        expect(result.dataset.missingDays).toBe(0);

        expect(result.validation.candidates).toHaveLength(7);
        expect(
            result.validation.candidates.every(
                (candidate) => candidate.status === "success"
            )
        ).toBe(true);

        expect(result.validation.validation.totalDays).toBe(16);
        expect(result.test.totalDays).toBe(18);
        expect(result.test.evaluatedDays).toBe(18);

        expect(result.validation.grid).toContain(
            result.modelSelection.selectedLambda
        );

        expect(["ols", "ridge", "naive"]).toContain(
            result.modelSelection.selectedModel
        );

        for (const model of ["ols", "ridge", "naive"]) {
            expect(Number.isFinite(result.test[model].metrics.mae)).toBe(true);

            expect(Number.isFinite(result.test[model].metrics.rmse)).toBe(true);

            expect(result.test[model].metrics.evaluatedCount).toBe(18);
        }
    });

    it("preserves the original OLS and Naive evaluation", async () => {
        const preparedRows = await prepareFixtureRows();

        const { series } = prepareForecastData(preparedRows);
        const split = splitForecastData(series);

        const validationStart = split.train.length;
        const testStart = validationStart + split.validation.length;

        const oldTest = evaluateForecastPeriod(
            series,
            testStart,
            series.length,
            series[0].date
        );

        const comparison = calculateRidgeComparison(preparedRows);

        expectSameMetrics(
            comparison.test.ols.metrics,
            oldTest.regression.metrics
        );

        expectSameMetrics(comparison.test.naive.metrics, oldTest.naive.metrics);
    });

    it("does not use Test sales to select lambda or model", async () => {
        const originalRows = await prepareFixtureRows();
        const changedRows = await prepareFixtureRows(true);

        const original = calculateRidgeComparison(originalRows);

        const changed = calculateRidgeComparison(changedRows);

        // Validation must be completely unaffected by Test changes.
        expect(changed.validation).toEqual(original.validation);

        expect(changed.modelSelection).toEqual(original.modelSelection);

        // Test actuals have changed, so evaluation errors can change.
        expect(changed.test.ols.metrics.mae).not.toBeCloseTo(
            original.test.ols.metrics.mae,
            6
        );
    });

    it("does not store individual CSV records or customer IDs", async () => {
        const preparedRows = await prepareFixtureRows();

        const result = calculateRidgeComparison(preparedRows);

        const json = JSON.stringify(result);

        expect(json).not.toContain("CUST-");
        expect(json).not.toContain("ORDER-");
        expect(json).not.toContain("Office Supplies");
        expect(json).not.toContain("password_hash");

        expect(result.dataset.eligibleRows).toBe(112);
        expect(result.test.windows.length).toBeGreaterThan(0);
    });

    it("is deterministic and does not mutate prepared data", async () => {
        const preparedRows = await prepareFixtureRows();
        const snapshot = structuredClone(preparedRows);

        const first = calculateRidgeComparison(preparedRows);

        const second = calculateRidgeComparison(preparedRows);

        expect(first).toEqual(second);
        expect(preparedRows).toEqual(snapshot);
    });
});
