import { calculateDailyRevenue } from "./calculateDailyRevenue.js";
import { prepareDailySeries } from "./prepareDailySeries.js";
import { splitTimeSeries } from "./splitTimeSeries.js";
import { evaluateForecastPeriod } from "./evaluateForecast.js";
import {
    buildDateFeatures,
    buildRegressionFeatures
} from "./buildRegressionFeatures.js";
import { trainLinearRegression } from "./trainLinearRegression.js";
import { predictRevenue } from "./predictRevenue.js";
import { calculateNaiveForecast } from "./calculateNaiveForecast.js";
// Calculate local SHAP explanations for OLS forecasts.
import { calculateLinearShap } from "../explainability/calculateLinearShap.js";

// Calculate feature importance across forecast explanations.
import { calculateFeatureImportance } from "../explainability/calculateFeatureImportance.js";

/**
 * Prepare a continuous daily revenue series for forecasting.
 * Expects normalized sales rows that have already passed
 * the relevant data-quality and eligibility checks.
 */
export function prepareForecastData(preparedRows) {
    if (!Array.isArray(preparedRows) || preparedRows.length === 0) {
        throw new Error("Forecast data must be a non-empty array");
    }

    // Aggregate individual sales into daily revenue.
    const dailyRevenue = calculateDailyRevenue(preparedRows);

    // Build a continuous calendar without inventing missing sales.
    const { series, summary } = prepareDailySeries(dailyRevenue);

    return {
        series,
        summary
    };
}

/**
 * Split the continuous daily series chronologically
 * into training, validation, and test datasets.
 */
export function splitForecastData(series) {
    return splitTimeSeries(series);
}

/**
 * Evaluate regression and baseline on validation and test periods.
 * Both periods use expanding-window evaluation.
 */
export function evaluateForecastSplits(series, split, featureOriginDate) {
    if (
        !Array.isArray(series) ||
        !split ||
        !Array.isArray(split.train) ||
        !Array.isArray(split.validation) ||
        !Array.isArray(split.test)
    ) {
        throw new Error("Invalid forecast split");
    }

    const validationStart = split.train.length;
    const testStart = validationStart + split.validation.length;
    const testEnd = testStart + split.test.length;

    // Ensure the split covers the complete calendar series.
    if (
        validationStart === 0 ||
        split.validation.length === 0 ||
        split.test.length === 0 ||
        testEnd !== series.length
    ) {
        throw new Error("Invalid forecast split boundaries");
    }

    // Evaluate validation using only previously available history.
    const validation = evaluateForecastPeriod(
        series,
        validationStart,
        testStart,
        featureOriginDate
    );

    // Evaluate test with the same fixed forecasting procedure.
    const test = evaluateForecastPeriod(
        series,
        testStart,
        testEnd,
        featureOriginDate
    );

    return {
        validation,
        test
    };
}

/**
 * Train the final OLS model using all available historical data.
 * Generate OLS and naïve forecasts for the next seven calendar days.
 */
export function generateFinalForecast(series, featureOriginDate) {
    if (!Array.isArray(series) || series.length === 0) {
        throw new Error("Forecast series must be a non-empty array");
    }

    // Build regression features from observed historical revenue.
    const { X, y } = buildRegressionFeatures(series, featureOriginDate);

    // Train the final model on all available observations.
    const model = trainLinearRegression(X, y);

    // Determine the last calendar day in the historical series.
    const lastDate = series[series.length - 1].date;

    const [year, month, day] = lastDate.split("-").map(Number);
    const lastTimestamp = Date.UTC(year, month - 1, day);

    // Generate the next seven calendar dates using UTC.
    const futureDates = Array.from({ length: 7 }, (_, index) =>
        new Date(lastTimestamp + (index + 1) * 86400000)
            .toISOString()
            .slice(0, 10)
    );

    // Predict revenue using the trained regression model.
    const regressionForecast = predictRevenue(
        model,
        futureDates,
        featureOriginDate
    );

    // Calculate the same dates using the naïve baseline.
    const naiveForecast = calculateNaiveForecast(series, futureDates);

    // Explain each future prediction using the final OLS training data.
    const shapForecasts = regressionForecast.map((forecast) => {
        const features = buildDateFeatures(forecast.date, featureOriginDate);

        const explanation = calculateLinearShap(model, X, features);

        return {
            date: forecast.date,
            ...explanation
        };
    });

    // Rank feature contributions across the seven forecast dates.
    const featureImportance = calculateFeatureImportance(shapForecasts);

    return {
        model,
        horizon: 7,
        regression: regressionForecast,
        naive: naiveForecast,
        explainability: {
            method: "interventional-linear-shap",
            backgroundSource: "final_ols_training_features",
            forecasts: shapForecasts,
            featureImportance
        }
    };
}

/**
 * Run the complete daily revenue forecasting pipeline.
 * Prepares data, evaluates both models, and predicts the next seven days.
 */
export function runForecast(preparedRows) {
    // Aggregate sales and build a continuous calendar.
    const { series, summary } = prepareForecastData(preparedRows);

    // Split the calendar chronologically.
    const split = splitForecastData(series);

    // Keep the same time origin throughout training and prediction.
    const featureOriginDate = series[0].date;

    // Evaluate OLS and naïve baseline on Validation and Test.
    const evaluation = evaluateForecastSplits(series, split, featureOriginDate);

    // Train the final model and forecast the next seven days.
    const finalForecast = generateFinalForecast(series, featureOriginDate);

    return {
        dataQuality: summary,
        split: {
            trainDays: split.train.length,
            validationDays: split.validation.length,
            testDays: split.test.length
        },
        evaluation,
        finalForecast
    };
}
