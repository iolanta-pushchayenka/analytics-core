import {
    createEvaluationWindows,
    buildRegressionFeatures,
    trainLinearRegression,
    predictRevenue,
    calculateNaiveForecast,
    calculateForecastMetrics
} from "../../src/index.js";

import { trainRidgeRegression } from "./trainRidgeRegression.js";

// Require all models to predict the exact same dates with finite values.
function validatePredictions(predictions, dates, modelName) {
    if (!Array.isArray(predictions) || predictions.length !== dates.length) {
        throw new Error(`${modelName}: prediction count does not match dates`);
    }

    for (let i = 0; i < dates.length; i++) {
        const prediction = predictions[i];

        if (
            !prediction ||
            prediction.date !== dates[i] ||
            !Number.isFinite(prediction.predictedRevenue)
        ) {
            throw new Error(`${modelName}: invalid or misaligned prediction`);
        }
    }

    return predictions.map((row) => row.predictedRevenue);
}

// Calculate metrics for one window, allowing windows without observed sales.
function calculateWindowMetrics(actual, predicted) {
    const observedCount = actual.filter((value) => value !== null).length;

    return observedCount === 0
        ? null
        : calculateForecastMetrics(actual, predicted);
}

// Train and evaluate all three methods using one fixed forecast window.
export function evaluateComparisonWindow(window, featureOriginDate, lambda) {
    if (
        !window ||
        !Array.isArray(window.history) ||
        !Array.isArray(window.dates) ||
        !Array.isArray(window.actual) ||
        window.dates.length === 0 ||
        window.dates.length !== window.actual.length
    ) {
        throw new Error("Invalid comparison window");
    }

    const { X, y } = buildRegressionFeatures(window.history, featureOriginDate);

    const olsModel = trainLinearRegression(X, y);
    const ridgeModel = trainRidgeRegression(X, y, lambda);

    const olsPredictions = predictRevenue(
        olsModel,
        window.dates,
        featureOriginDate
    );

    const ridgePredictions = predictRevenue(
        ridgeModel,
        window.dates,
        featureOriginDate
    );

    const naivePredictions = calculateNaiveForecast(
        window.history,
        window.dates
    );

    const olsValues = validatePredictions(olsPredictions, window.dates, "OLS");

    const ridgeValues = validatePredictions(
        ridgePredictions,
        window.dates,
        "Ridge"
    );

    const naiveValues = validatePredictions(
        naivePredictions,
        window.dates,
        "Naive"
    );

    const observedCount = window.actual.filter(
        (value) => value !== null
    ).length;

    return {
        originDate: window.originDate,
        horizon: window.dates.length,
        dates: [...window.dates],
        actual: [...window.actual],
        observedCount,
        coverage: observedCount / window.dates.length,
        ols: {
            predictions: olsPredictions,
            metrics: calculateWindowMetrics(window.actual, olsValues)
        },
        ridge: {
            predictions: ridgePredictions,
            metrics: calculateWindowMetrics(window.actual, ridgeValues)
        },
        naive: {
            predictions: naivePredictions,
            metrics: calculateWindowMetrics(window.actual, naiveValues)
        }
    };
}

// Evaluate OLS, Ridge and Naive on identical chronological windows.
export function evaluateForecastComparison(
    series,
    startIndex,
    endIndex,
    featureOriginDate,
    lambda,
    horizon = 7
) {
    if (!Number.isFinite(lambda) || lambda <= 0) {
        throw new RangeError("Lambda must be a positive finite number");
    }

    const windows = createEvaluationWindows(
        series,
        startIndex,
        endIndex,
        horizon
    );

    const allActual = [];
    const allOlsPredicted = [];
    const allRidgePredicted = [];
    const allNaivePredicted = [];
    const windowResults = [];

    for (const window of windows) {
        const result = evaluateComparisonWindow(
            window,
            featureOriginDate,
            lambda
        );

        allActual.push(...result.actual);

        allOlsPredicted.push(
            ...result.ols.predictions.map((row) => row.predictedRevenue)
        );

        allRidgePredicted.push(
            ...result.ridge.predictions.map((row) => row.predictedRevenue)
        );

        allNaivePredicted.push(
            ...result.naive.predictions.map((row) => row.predictedRevenue)
        );

        windowResults.push(result);
    }

    // Pool date-level errors instead of averaging window-level errors.
    const olsMetrics = calculateForecastMetrics(allActual, allOlsPredicted);

    const ridgeMetrics = calculateForecastMetrics(allActual, allRidgePredicted);

    const naiveMetrics = calculateForecastMetrics(allActual, allNaivePredicted);

    const totalDays = allActual.length;
    const evaluatedDays = olsMetrics.evaluatedCount;

    if (
        ridgeMetrics.evaluatedCount !== evaluatedDays ||
        naiveMetrics.evaluatedCount !== evaluatedDays
    ) {
        throw new Error("Model evaluation counts do not match");
    }

    return {
        startDate: windows[0].dates[0],
        endDate: windows.at(-1).dates.at(-1),
        horizon,
        lambda,
        totalDays,
        evaluatedDays,
        coverage: evaluatedDays / totalDays,
        windows: windowResults,
        ols: {
            metrics: olsMetrics
        },
        ridge: {
            metrics: ridgeMetrics
        },
        naive: {
            metrics: naiveMetrics
        }
    };
}
