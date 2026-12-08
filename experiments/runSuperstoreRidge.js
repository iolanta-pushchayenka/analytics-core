import { resolve } from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { parseCsv } from "../src/preparation/parseCsv.js";
import { validateDataset } from "../src/preparation/validateDataset.js";
import { selectAnalysisRows } from "../src/preparation/buildAnalysisEligibility.js";
import {
    prepareForecastData,
    splitForecastData
} from "../src/forecasts/runForecast.js";

import {
    runValidationGridSearch,
    RIDGE_LAMBDA_GRID
} from "./forecasting/runValidationGridSearch.js";

import { evaluateForecastComparison } from "./forecasting/evaluateForecastComparison.js";

const HORIZON = 7;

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

// Keep aggregate metrics and dates, without individual predictions.
function summarizePeriod(result) {
    return {
        startDate: result.startDate,
        endDate: result.endDate,
        horizon: result.horizon,
        totalDays: result.totalDays,
        evaluatedDays: result.evaluatedDays,
        coverage: result.coverage,
        lambda: result.lambda,
        ols: result.ols,
        ridge: result.ridge,
        naive: result.naive,
        windows: result.windows.map((window) => ({
            originDate: window.originDate,
            startDate: window.dates[0],
            endDate: window.dates.at(-1),
            horizon: window.horizon,
            observedCount: window.observedCount,
            coverage: window.coverage,
            ols: window.ols.metrics,
            ridge: window.ridge.metrics,
            naive: window.naive.metrics
        }))
    };
}

// Execute chronological selection followed by locked Test evaluation.
export function calculateRidgeComparison(preparedRows, metadata = {}) {
    const { series } = prepareForecastData(preparedRows);

    const observedDays = series.filter(
        (row) => row.dailyRevenue !== null
    ).length;

    const missingDays = series.length - observedDays;
    const split = splitForecastData(series);

    const trainDays = split.train.length;
    const validationDays = split.validation.length;
    const testDays = split.test.length;

    const validationStart = trainDays;
    const testStart = trainDays + validationDays;
    const testEnd = series.length;
    const featureOriginDate = series[0].date;

    // Select lambda and model using Validation only.
    const search = runValidationGridSearch({
        series,
        startIndex: validationStart,
        endIndex: testStart,
        featureOriginDate,
        lambdaGrid: RIDGE_LAMBDA_GRID,
        horizon: HORIZON
    });

    // Freeze the selected configuration before evaluating Test.
    const selectedLambda = search.selectedLambda;
    const selectedModel = search.selectedModel;

    const test = evaluateForecastComparison(
        series,
        testStart,
        testEnd,
        featureOriginDate,
        selectedLambda,
        HORIZON
    );

    return {
        schemaVersion: 1,
        experiment: "Sample Superstore Ridge Model Comparison",
        dataset: {
            name: metadata.name ?? "Sample Superstore",
            sha256: metadata.sha256 ?? null,
            inputRows: metadata.inputRows ?? null,
            eligibleRows: preparedRows.length,
            calendarDays: series.length,
            observedDays,
            missingDays
        },
        preprocessing: {
            mapping,
            formats,
            featureOriginDate,
            features: [
                "elapsed_calendar_days",
                "tuesday",
                "wednesday",
                "thursday",
                "friday",
                "saturday",
                "sunday"
            ],
            missingDayPolicy:
                "Keep missing calendar dates; exclude null actuals from training and scoring",
            ridgeScaling:
                "Training-only standardization at each forecast origin",
            ridgeObjective:
                "Mean squared error plus lambda times squared standardized slopes"
        },
        split: {
            train: {
                days: trainDays,
                startDate: split.train[0].date,
                endDate: split.train.at(-1).date
            },
            validation: {
                days: validationDays,
                startDate: split.validation[0].date,
                endDate: split.validation.at(-1).date
            },
            test: {
                days: testDays,
                startDate: split.test[0].date,
                endDate: split.test.at(-1).date
            }
        },
        validation: search,
        modelSelection: {
            selectedModel,
            selectedLambda,
            selectedOn: "validation",
            primaryMetric: "pooled_mae",
            secondaryMetric: "pooled_rmse",
            reason: search.selectionReason,
            productionModelChanged: false
        },
        test: summarizePeriod(test)
    };
}

// Verify that the new evaluator preserves the original baselines.
function verifyBaselineParity(comparison) {
    const previousPath = new URL(
        "./results/superstore-forecast.json",
        import.meta.url
    );

    const previous = JSON.parse(readFileSync(previousPath, "utf8"));

    for (const periodName of ["validation", "test"]) {
        const original = previous.forecasting.evaluation[periodName];

        const current =
            periodName === "validation"
                ? {
                      ols: {
                          metrics: comparison.validation.modelMetrics.ols
                      },
                      naive: {
                          metrics: comparison.validation.modelMetrics.naive
                      }
                  }
                : comparison.test;

        for (const [oldName, newName] of [
            ["regression", "ols"],
            ["naive", "naive"]
        ]) {
            for (const metric of ["mae", "rmse", "evaluatedCount"]) {
                const expected = original[oldName].metrics[metric];
                const actual = current[newName].metrics[metric];

                assert.ok(
                    Number.isFinite(actual) &&
                        Math.abs(actual - expected) < 1e-6,
                    `${periodName} ${newName} ${metric} differs from original`
                );
            }
        }
    }

    console.log("Original OLS and Naive metrics verified.");
}

// Load Sample Superstore, execute the comparison and save its summary.
export async function runSuperstoreRidgeExperiment() {
    const inputPath = new URL("./data/Sample_Superstore.csv", import.meta.url);

    const csvBuffer = readFileSync(inputPath);
    const csvText = csvBuffer.toString("utf8");

    const sha256 = createHash("sha256").update(csvBuffer).digest("hex");

    const { columns, rows } = await parseCsv(csvText);

    const preparation = validateDataset(rows, columns, mapping, formats);

    const selection = selectAnalysisRows(preparation, "dailySalesTrends");

    if (selection.status !== "available" || selection.rows.length === 0) {
        throw new Error("No eligible sales data for forecasting");
    }

    const comparison = calculateRidgeComparison(selection.rows, {
        name: "Sample Superstore",
        inputRows: rows.length,
        sha256
    });

    // Detect accidental changes to the existing evaluation protocol.
    verifyBaselineParity(comparison);

    const outputPath = new URL(
        "./results/superstore-ridge-comparison.json",
        import.meta.url
    );

    mkdirSync(new URL("./results/", import.meta.url), {
        recursive: true
    });

    writeFileSync(
        outputPath,
        JSON.stringify(comparison, null, 2) + "\n",
        "utf8"
    );

    console.log("\nMAX-02 — Ridge Grid Search");
    console.log("--------------------------");
    console.log("Dataset rows:", comparison.dataset.inputRows);
    console.log("Lambda candidates:", comparison.validation.grid);

    console.table(
        comparison.validation.candidates.map((candidate) => ({
            Lambda: candidate.lambda,
            Status: candidate.status,
            MAE: candidate.metrics?.mae ?? null,
            RMSE: candidate.metrics?.rmse ?? null
        }))
    );

    console.log("Selected lambda:", comparison.modelSelection.selectedLambda);
    console.log("Selected model:", comparison.modelSelection.selectedModel);

    console.log("\nValidation model metrics:");
    console.table(
        Object.entries(comparison.validation.modelMetrics).map(
            ([model, metrics]) => ({
                Model: model,
                MAE: metrics.mae,
                RMSE: metrics.rmse
            })
        )
    );

    console.log("\nTest model metrics:");
    console.table(
        ["ols", "ridge", "naive"].map((model) => ({
            Model: model,
            MAE: comparison.test[model].metrics.mae,
            RMSE: comparison.test[model].metrics.rmse,
            ScoredDays: comparison.test[model].metrics.evaluatedCount
        }))
    );

    console.log("\nComparison JSON saved successfully.");

    return comparison;
}
// Execute the experiment only when launched directly.
if (
    process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    runSuperstoreRidgeExperiment().catch((error) => {
        console.error("Ridge experiment failed:", error.message);
        process.exitCode = 1;
    });
}
