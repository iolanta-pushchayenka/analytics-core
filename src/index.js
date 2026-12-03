// Export CSV parsing.
export { parseCsv } from "./preparation/parseCsv.js";

// Export dataset validation and preparation.
export {
    validateDataset,
    validateMapping
} from "./preparation/validateDataset.js";

// Export date normalization.
export { normalizeDate, DATE_FORMATS } from "./preparation/normalizeDate.js";

// Export amount normalization.
export {
    normalizeAmount,
    AMOUNT_FORMATS
} from "./preparation/normalizeAmount.js";

// Export analysis eligibility.
export {
    buildAnalysisEligibility,
    selectAnalysisRows
} from "./preparation/buildAnalysisEligibility.js";

// Export Exploratory Data Analysis calculations.
export { calculateEda } from "./eda/calculateEda.js";

// Export automatic CSV column mapping.
export {
    COLUMN_ALIASES,
    normalizeColumnName,
    detectColumnMapping
} from "./preparation/columnMapping.js";

// Export raw dataset profiling.
export { profileDataset } from "./preparation/profileDataset.js";

export { detectDataFormats } from "./preparation/detectDataFormats.js";

// Forecasting data preparation.
export { calculateDailyRevenue } from "./forecasts/calculateDailyRevenue.js";
export { prepareDailySeries } from "./forecasts/prepareDailySeries.js";

export { splitTimeSeries } from "./forecasts/splitTimeSeries.js";

// Regression feature engineering.
export {
    buildDateFeatures,
    buildRegressionFeatures
} from "./forecasts/buildRegressionFeatures.js";

// Linear regression training.
export {
    validateRegressionData,
    trainLinearRegression
} from "./forecasts/trainLinearRegression.js";

// Linear regression predictions.
export {
    predictFromFeatures,
    predictRevenue
} from "./forecasts/predictRevenue.js";

// Naïve baseline forecasting.
export { calculateNaiveForecast } from "./forecasts/calculateNaiveForecast.js";

// Forecast quality metrics.
export { calculateForecastMetrics } from "./forecasts/calculateForecastMetrics.js";

// Forecast evaluation and rolling windows.
export {
    createForecastWindow,
    evaluateForecastWindow,
    createEvaluationWindows,
    evaluateForecastPeriod
} from "./forecasts/evaluateForecast.js";

// Full forecasting pipeline.
export {
    prepareForecastData,
    splitForecastData,
    evaluateForecastSplits,
    generateFinalForecast,
    runForecast
} from "./forecasts/runForecast.js";
