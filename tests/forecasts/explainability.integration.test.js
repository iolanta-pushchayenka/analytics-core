import { describe, expect, it } from "vitest";

import { parseCsv } from "../../src/preparation/parseCsv.js";
import { validateDataset } from "../../src/preparation/validateDataset.js";
import { selectAnalysisRows } from "../../src/preparation/buildAnalysisEligibility.js";

import {
    prepareForecastData,
    generateFinalForecast
} from "../../src/forecasts/runForecast.js";

import { calculateSuperstoreExplainability } from "../../experiments/runSuperstoreExplainability.js";
import { runForecast } from "../../src/forecasts/runForecast.js";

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

// Generate synthetic sales with a trend and weekly variation.
function createCsv(dayCount = 56) {
    const lines = ["Order Date,Sales,Customer ID,Order ID,Category"];

    for (let i = 0; i < dayCount; i++) {
        const date = new Date(Date.UTC(2024, 0, 1 + i));

        const day = String(date.getUTCDate()).padStart(2, "0");
        const month = String(date.getUTCMonth() + 1).padStart(2, "0");
        const year = date.getUTCFullYear();

        const sales = 200 + i * 3 + (i % 7) * 12;

        lines.push(
            [
                `${day}/${month}/${year}`,
                sales.toFixed(2),
                `CUSTOMER-${i}`,
                `ORDER-${i}`,
                "Office Supplies"
            ].join(",")
        );
    }

    return lines.join("\n");
}

// Prepare sales using the real CSV validation pipeline.
async function prepareFixture() {
    const { rows, columns } = await parseCsv(createCsv());

    const preparation = validateDataset(rows, columns, mapping, formats);

    const selected = selectAnalysisRows(preparation, "dailySalesTrends");

    expect(selected.rows).toHaveLength(56);

    return selected.rows;
}

// Sum the base value and all feature contributions.
function reconstruct(explanation) {
    return (
        explanation.baseValue +
        explanation.contributions.reduce((sum, value) => sum + value, 0)
    );
}

describe("MAX-06 Explainability Integration", () => {
    it("runs the complete CSV-to-SHAP pipeline", async () => {
        const preparedRows = await prepareFixture();

        const result = calculateSuperstoreExplainability(preparedRows, {
            name: "Synthetic Fixture",
            inputRows: 56
        });

        expect(result.schemaVersion).toBe(1);
        expect(result.dataset.inputRows).toBe(56);
        expect(result.dataset.observedDays).toBe(56);

        expect(result.forecasts).toHaveLength(7);
        expect(result.featureImportance.sampleCount).toBe(7);
        expect(result.featureImportance.features).toHaveLength(7);
        expect(result.explainability.backgroundSize).toBe(56);
    });

    it("reconstructs the production OLS forecasts", async () => {
        const preparedRows = await prepareFixture();

        const { series } = prepareForecastData(preparedRows);

        const original = generateFinalForecast(series, series[0].date);

        const explained = calculateSuperstoreExplainability(preparedRows);

        for (let i = 0; i < 7; i++) {
            const explanation = explained.forecasts[i];
            const forecast = original.regression[i];

            expect(explanation.date).toBe(forecast.date);

            expect(explanation.prediction).toBeCloseTo(
                forecast.predictedRevenue,
                8
            );

            expect(reconstruct(explanation)).toBeCloseTo(
                forecast.predictedRevenue,
                8
            );
        }
    });

    it("uses only training observations for background", async () => {
        const preparedRows = await prepareFixture();

        const result = calculateSuperstoreExplainability(preparedRows);

        expect(result.explainability.backgroundSize).toBe(
            result.model.trainingObservations
        );

        expect(result.model.trainingObservations).toBe(
            result.dataset.observedDays
        );

        const lastHistoricalDate = "2024-02-25";

        expect(
            result.forecasts.every(
                (forecast) => forecast.date > lastHistoricalDate
            )
        ).toBe(true);
    });

    it("does not include customer or order identifiers", async () => {
        const preparedRows = await prepareFixture();

        const result = calculateSuperstoreExplainability(preparedRows);

        const json = JSON.stringify(result);

        expect(json).not.toContain("CUSTOMER-");
        expect(json).not.toContain("ORDER-");
        expect(json).not.toContain("Office Supplies");
    });

    it("is deterministic and does not mutate prepared data", async () => {
        const preparedRows = await prepareFixture();
        const snapshot = structuredClone(preparedRows);

        const first = calculateSuperstoreExplainability(preparedRows);

        const second = calculateSuperstoreExplainability(preparedRows);

        expect(first).toEqual(second);
        expect(preparedRows).toEqual(snapshot);
    });

    it("includes SHAP explanations in the complete forecasting result", async () => {
        const preparedRows = await prepareFixture();

        const result = runForecast(preparedRows);
        const { finalForecast } = result;

        expect(finalForecast.explainability.method).toBe(
            "interventional-linear-shap"
        );

        expect(finalForecast.explainability.backgroundSource).toBe(
            "final_ols_training_features"
        );

        expect(finalForecast.explainability.forecasts).toHaveLength(7);
        expect(
            finalForecast.explainability.featureImportance.features
        ).toHaveLength(7);
        expect(finalForecast.explainability.featureImportance.sampleCount).toBe(
            7
        );

        // Check that every SHAP explanation matches its OLS prediction.
        for (let i = 0; i < 7; i++) {
            const explanation = finalForecast.explainability.forecasts[i];
            const forecast = finalForecast.regression[i];

            expect(explanation.date).toBe(forecast.date);

            expect(explanation.prediction).toBeCloseTo(
                forecast.predictedRevenue,
                8
            );

            expect(reconstruct(explanation)).toBeCloseTo(
                forecast.predictedRevenue,
                8
            );
        }
    });

    it("uses the same historical background for all final forecasts", async () => {
        const preparedRows = await prepareFixture();

        const result = runForecast(preparedRows);
        const explanations = result.finalForecast.explainability.forecasts;

        const first = explanations[0];

        expect(first.backgroundSize).toBe(56);

        for (const explanation of explanations) {
            expect(explanation.backgroundSize).toBe(first.backgroundSize);
            expect(explanation.backgroundMeans).toEqual(first.backgroundMeans);
            expect(explanation.baseValue).toBeCloseTo(first.baseValue, 8);
        }
    });
});
