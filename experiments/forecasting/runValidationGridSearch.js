import { evaluateForecastComparison } from "./evaluateForecastComparison.js";

// Use a fixed search space for reproducible experiments.
export const RIDGE_LAMBDA_GRID = [0.0001, 0.001, 0.01, 0.1, 1, 10, 100];

const TIE_TOLERANCE = 1e-10;

// Compare metrics with a small relative floating-point tolerance.
function compareNumbers(a, b) {
    const tolerance = TIE_TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b));

    if (Math.abs(a - b) <= tolerance) return 0;
    return a < b ? -1 : 1;
}

// Compare validation quality: MAE first, then RMSE.
function compareMetrics(first, second) {
    const maeComparison = compareNumbers(first.mae, second.mae);

    if (maeComparison !== 0) return maeComparison;

    return compareNumbers(first.rmse, second.rmse);
}

// Validate and sort the user-independent experimental grid.
function normalizeGrid(lambdaGrid) {
    if (
        !Array.isArray(lambdaGrid) ||
        lambdaGrid.length === 0 ||
        lambdaGrid.some((lambda) => !Number.isFinite(lambda) || lambda <= 0)
    ) {
        throw new RangeError("Invalid Ridge lambda grid");
    }

    return [...new Set(lambdaGrid)].sort((a, b) => a - b);
}

// Select the best lambda using validation metrics only.
export function selectBestLambda(candidates) {
    const eligible = candidates.filter(
        (candidate) =>
            candidate.status === "success" &&
            Number.isFinite(candidate.metrics?.mae) &&
            Number.isFinite(candidate.metrics?.rmse)
    );

    if (eligible.length === 0) {
        throw new Error("No successful Ridge validation candidates");
    }

    return eligible.reduce((best, candidate) => {
        const comparison = compareMetrics(candidate.metrics, best.metrics);

        if (comparison < 0) return candidate;

        if (comparison === 0 && candidate.lambda < best.lambda) {
            return candidate;
        }

        return best;
    });
}

// Choose the final experimental model from validation results.
export function selectValidationModel(metricsByModel) {
    const priority = {
        naive: 0,
        ols: 1,
        ridge: 2
    };

    const candidates = Object.entries(metricsByModel).map(
        ([model, metrics]) => {
            if (
                !Object.hasOwn(priority, model) ||
                !Number.isFinite(metrics?.mae) ||
                !Number.isFinite(metrics?.rmse)
            ) {
                throw new Error("Invalid model comparison metrics");
            }

            return { model, metrics };
        }
    );

    if (candidates.length !== 3) {
        throw new Error("Three models are required for comparison");
    }

    return candidates.reduce((best, candidate) => {
        const comparison = compareMetrics(candidate.metrics, best.metrics);

        if (comparison < 0) return candidate;

        if (
            comparison === 0 &&
            priority[candidate.model] < priority[best.model]
        ) {
            return candidate;
        }

        return best;
    });
}

// Evaluate lambda candidates on chronological validation windows only.
export function runValidationGridSearch({
    series,
    startIndex,
    endIndex,
    featureOriginDate,
    lambdaGrid = RIDGE_LAMBDA_GRID,
    horizon = 7
}) {
    const grid = normalizeGrid(lambdaGrid);
    const candidates = [];

    let baselineMetrics = null;
    let validationInfo = null;

    for (const lambda of grid) {
        try {
            const result = evaluateForecastComparison(
                series,
                startIndex,
                endIndex,
                featureOriginDate,
                lambda,
                horizon
            );

            if (baselineMetrics === null) {
                baselineMetrics = {
                    ols: result.ols.metrics,
                    naive: result.naive.metrics
                };

                validationInfo = {
                    startDate: result.startDate,
                    endDate: result.endDate,
                    totalDays: result.totalDays,
                    evaluatedDays: result.evaluatedDays,
                    coverage: result.coverage,
                    windowCount: result.windows.length
                };
            } else if (
                result.evaluatedDays !== validationInfo.evaluatedDays ||
                result.totalDays !== validationInfo.totalDays ||
                result.startDate !== validationInfo.startDate ||
                result.endDate !== validationInfo.endDate ||
                compareMetrics(result.ols.metrics, baselineMetrics.ols) !== 0 ||
                compareMetrics(result.naive.metrics, baselineMetrics.naive) !==
                    0
            ) {
                throw new Error(
                    "Validation protocol changed between candidates"
                );
            }

            candidates.push({
                lambda,
                status: "success",
                metrics: result.ridge.metrics
            });
        } catch (error) {
            candidates.push({
                lambda,
                status: "failed",
                errorType: error?.name ?? "Error"
            });
        }
    }

    const best = selectBestLambda(candidates);

    const modelMetrics = {
        ols: baselineMetrics.ols,
        ridge: best.metrics,
        naive: baselineMetrics.naive
    };

    const selected = selectValidationModel(modelMetrics);

    return {
        method: "expanding_window_grid_search",
        objective: "validation_mae",
        tieBreakers: ["rmse", "smaller_lambda"],
        grid,
        validation: validationInfo,
        candidates,
        selectedLambda: best.lambda,
        modelMetrics,
        selectedModel: selected.model,
        selectionReason:
            "Lowest pooled Validation MAE; RMSE and model simplicity resolve ties. Test data was not used for selection."
    };
}
