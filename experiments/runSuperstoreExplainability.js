import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseCsv } from "../src/preparation/parseCsv.js";
import { validateDataset } from "../src/preparation/validateDataset.js";
import { selectAnalysisRows } from "../src/preparation/buildAnalysisEligibility.js";

import {
    prepareForecastData,
    generateFinalForecast
} from "../src/forecasts/runForecast.js";

import {
    buildDateFeatures,
    buildRegressionFeatures
} from "../src/forecasts/buildRegressionFeatures.js";

import { calculateLinearShap } from "./explainability/calculateLinearShap.js";
import { calculateFeatureImportance } from "./explainability/calculateFeatureImportance.js";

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

// Check whether two calculated values agree within floating-point tolerance.
function assertClose(actual, expected) {
    const tolerance = 1e-9 * Math.max(1, Math.abs(actual), Math.abs(expected));

    assert.ok(
        Number.isFinite(actual) &&
            Number.isFinite(expected) &&
            Math.abs(actual - expected) <= tolerance,
        "SHAP explanation differs from the original OLS forecast"
    );
}

// Explain the final seven-day OLS forecast using its training features.
export function calculateSuperstoreExplainability(preparedRows, metadata = {}) {
    const { series } = prepareForecastData(preparedRows);

    const featureOriginDate = series[0].date;

    // Build the historical training matrix used by the final OLS model.
    const { X, y } = buildRegressionFeatures(series, featureOriginDate);

    // Reuse the production forecasting function without changing it.
    const finalForecast = generateFinalForecast(series, featureOriginDate);

    const { model, regression } = finalForecast;

    const explanations = regression.map((forecast) => {
        const features = buildDateFeatures(forecast.date, featureOriginDate);

        const explanation = calculateLinearShap(model, X, features);

        // Verify that the explanation matches the existing OLS prediction.
        assertClose(explanation.prediction, forecast.predictedRevenue);

        return {
            date: forecast.date,
            ...explanation
        };
    });

    // Aggregate the seven local explanations into a global ranking.
    const featureImportance = calculateFeatureImportance(explanations);

    return {
        schemaVersion: 1,
        experiment: "Sample Superstore OLS Explainability",
        dataset: {
            name: metadata.name ?? "Sample Superstore",
            sha256: metadata.sha256 ?? null,
            inputRows: metadata.inputRows ?? null,
            eligibleRows: preparedRows.length,
            calendarDays: series.length,
            observedDays: y.length,
            missingDays: series.length - y.length
        },
        model: {
            method: model.method,
            featureCount: model.featureCount,
            intercept: model.intercept,
            coefficients: [...model.coefficients],
            featureOriginDate,
            trainingObservations: X.length
        },
        explainability: {
            method: "interventional-linear-shap",
            backgroundSource: "final_ols_training_features",
            backgroundSize: X.length,
            backgroundAssumption: "Interventional marginal feature baseline",
            forecastHorizon: regression.length
        },
        forecasts: explanations,
        featureImportance
    };
}

// Parse Sample Superstore and save reproducible explanation results.
export async function runSuperstoreExplainabilityExperiment() {
    const inputPath = new URL("./data/Sample_Superstore.csv", import.meta.url);

    const csvBuffer = readFileSync(inputPath);
    const sha256 = createHash("sha256").update(csvBuffer).digest("hex");

    const { columns, rows } = await parseCsv(csvBuffer.toString("utf8"));

    const preparation = validateDataset(rows, columns, mapping, formats);

    const selection = selectAnalysisRows(preparation, "dailySalesTrends");

    if (!Array.isArray(selection.rows) || selection.rows.length === 0) {
        throw new Error("No eligible sales records for forecasting");
    }

    const result = calculateSuperstoreExplainability(selection.rows, {
        name: "Sample Superstore",
        inputRows: rows.length,
        sha256
    });

    const outputPath = new URL(
        "./results/superstore-explainability.json",
        import.meta.url
    );

    mkdirSync(new URL("./results/", import.meta.url), {
        recursive: true
    });

    writeFileSync(outputPath, JSON.stringify(result, null, 2) + "\n", "utf8");

    console.log("\nMAX-06 — OLS Explainability");
    console.log("---------------------------");
    console.log("Input rows:", result.dataset.inputRows);
    console.log("Observed days:", result.dataset.observedDays);
    console.log("Background size:", result.explainability.backgroundSize);

    console.log("\nSeven-day SHAP explanations:");
    console.table(
        result.forecasts.map((item) => ({
            Date: item.date,
            BaseValue: item.baseValue,
            Prediction: item.prediction,
            ShapTotal: item.contributions.reduce((sum, value) => sum + value, 0)
        }))
    );

    console.log("\nGlobal Feature Importance:");
    console.table(
        result.featureImportance.features.map((item) => ({
            Feature: item.feature,
            MeanAbsoluteSHAP: item.meanAbsoluteShap,
            MeanSignedSHAP: item.meanSignedShap
        }))
    );

    console.log("\nExplainability JSON saved successfully.");

    return result;
}

// Run only when the file is executed directly by Node.js.
if (
    process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    runSuperstoreExplainabilityExperiment().catch((error) => {
        console.error("Explainability experiment failed:", error.message);
        process.exitCode = 1;
    });
}
