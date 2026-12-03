import { buildRegressionFeatures } from "./buildRegressionFeatures.js";
import { trainLinearRegression } from "./trainLinearRegression.js";
import { predictRevenue } from "./predictRevenue.js";
import { calculateNaiveForecast } from "./calculateNaiveForecast.js";
import { calculateForecastMetrics } from "./calculateForecastMetrics.js";

/**
 * Create a seven-day evaluation window without future data leakage.
 * The origin index is the last day available for training.
 */
export function createForecastWindow(series, originIndex, horizon = 7) {
    if (!Array.isArray(series) || series.length === 0) {
        throw new Error("Forecast series must be a non-empty array");
    }

    if (
        !Number.isInteger(originIndex) ||
        originIndex < 0 ||
        originIndex >= series.length
    ) {
        throw new Error("Invalid forecast origin index");
    }

    if (!Number.isInteger(horizon) || horizon <= 0) {
        throw new Error("Invalid forecast horizon");
    }

    const forecastEnd = originIndex + 1 + horizon;

    if (forecastEnd > series.length) {
        throw new Error("Not enough future days for evaluation");
    }

    // Only past and current observations are available for training.
    const history = series.slice(0, originIndex + 1);

    // Future values are reserved for prediction and evaluation.
    const future = series.slice(originIndex + 1, forecastEnd);

    return {
        originDate: history[history.length - 1].date,
        history,
        dates: future.map((row) => row.date),
        actual: future.map((row) => row.dailyRevenue)
    };
}

/**
 * Evaluate OLS and naïve forecasts on the same future dates.
 * Train only on observations available at the forecast origin.
 */
export function evaluateForecastWindow(
    series,
    originIndex,
    featureOriginDate,
    horizon = 7
) {
    // Separate known history from future evaluation targets.
    const window = createForecastWindow(series, originIndex, horizon);

    // Build training features using only historical observations.
    const { X, y } = buildRegressionFeatures(window.history, featureOriginDate);

    // Train OLS without using future actual revenue.
    const model = trainLinearRegression(X, y);

    // Generate both forecasts for exactly the same dates.
    const regressionForecast = predictRevenue(
        model,
        window.dates,
        featureOriginDate
    );

    const naiveForecast = calculateNaiveForecast(window.history, window.dates);

    // Extract the predictions in matching date order.
    const regressionValues = regressionForecast.map(
        (row) => row.predictedRevenue
    );

    const naiveValues = naiveForecast.map((row) => row.predictedRevenue);

    // Check whether the window contains observed revenue values.
    const observedCount = window.actual.filter(
        (value) => value !== null
    ).length;

    // Calculate metrics only when actual observations are available.
    const regressionMetrics =
        observedCount > 0
            ? calculateForecastMetrics(window.actual, regressionValues)
            : null;

    const naiveMetrics =
        observedCount > 0
            ? calculateForecastMetrics(window.actual, naiveValues)
            : null;

    return {
        originDate: window.originDate,
        horizon,
        regression: {
            predictions: regressionForecast,
            metrics: regressionMetrics
        },
        naive: {
            predictions: naiveForecast,
            metrics: naiveMetrics
        },
        coverage: observedCount / horizon
    };
}

/**
 * Create consecutive, non-overlapping forecast windows
 * within a specified evaluation period.
 * startIndex is inclusive; endIndex is exclusive.
 */
export function createEvaluationWindows(
    series,
    startIndex,
    endIndex,
    horizon = 7
) {
    if (
        !Array.isArray(series) ||
        !Number.isInteger(startIndex) ||
        !Number.isInteger(endIndex) ||
        startIndex < 1 ||
        endIndex > series.length ||
        startIndex >= endIndex
    ) {
        throw new Error("Invalid evaluation period");
    }

    if (!Number.isInteger(horizon) || horizon <= 0) {
        throw new Error("Invalid forecast horizon");
    }

    const windows = [];

    // Move forward without overlapping prediction dates.
    for (
        let nextStart = startIndex;
        nextStart < endIndex;
        nextStart += horizon
    ) {
        const windowHorizon = Math.min(horizon, endIndex - nextStart);

        const window = createForecastWindow(
            series,
            nextStart - 1,
            windowHorizon
        );

        windows.push(window);
    }

    return windows;
}

/**
 * Evaluate OLS and naïve baseline over an entire time period.
 * Uses expanding, non-overlapping forecast windows.
 */
export function evaluateForecastPeriod(
    series,
    startIndex,
    endIndex,
    featureOriginDate,
    horizon = 7
) {
    // Split the evaluation period into consecutive windows.
    const windows = createEvaluationWindows(
        series,
        startIndex,
        endIndex,
        horizon
    );

    const allActual = [];
    const allRegressionPredicted = [];
    const allNaivePredicted = [];
    const windowResults = [];

    let nextStart = startIndex;

    for (const window of windows) {
        const windowHorizon = window.dates.length;

        // Train and evaluate both models at the current forecast origin.
        const result = evaluateForecastWindow(
            series,
            nextStart - 1,
            featureOriginDate,
            windowHorizon
        );

        // Collect actual revenue and corresponding predictions.
        allActual.push(...window.actual);

        allRegressionPredicted.push(
            ...result.regression.predictions.map((row) => row.predictedRevenue)
        );

        allNaivePredicted.push(
            ...result.naive.predictions.map((row) => row.predictedRevenue)
        );

        windowResults.push(result);

        // Advance to the next non-overlapping forecast window.
        nextStart += windowHorizon;
    }

    // Calculate metrics across all evaluated dates.
    const regressionMetrics = calculateForecastMetrics(
        allActual,
        allRegressionPredicted
    );

    const naiveMetrics = calculateForecastMetrics(allActual, allNaivePredicted);

    const totalDays = allActual.length;
    const evaluatedDays = regressionMetrics.evaluatedCount;

    return {
        startDate: windows[0].dates[0],
        endDate: windows.at(-1).dates.at(-1),
        horizon,
        totalDays,
        evaluatedDays,
        coverage: evaluatedDays / totalDays,
        windows: windowResults,
        regression: {
            metrics: regressionMetrics
        },
        naive: {
            metrics: naiveMetrics
        }
    };
}
