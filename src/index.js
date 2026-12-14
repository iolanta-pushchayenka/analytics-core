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
export { calculateRevenueConcentration } from "./eda/calculateRevenueConcentration.js";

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

/* Customer segmentation: RFM feature calculation. */
export { calculateRfm } from "./segmentation/calculateRfm.js";

// Export RFM feature standardization.
export { standardizeRfm } from "./segmentation/standardizeRfm.js";

// Export K-means customer clustering.
export { runKmeans } from "./segmentation/runKmeans.js";

// Export the complete customer segmentation pipeline.
export { runSegmentation } from "./segmentation/runSegmentation.js";

// Export customer clustering quality evaluation.
export { calculateSilhouetteScore } from "./segmentation/calculateSilhouetteScore.js";

// Export comparison of K-means cluster counts.
export { evaluateClusterCounts } from "./segmentation/evaluateClusterCounts.js";

// Export customer segment business profiles.
export { buildSegmentProfiles } from "./segmentation/buildSegmentProfiles.js";

// Export rule-based customer segment interpretation.
export { interpretSegments } from "./segmentation/interpretSegments.js";

// Export analytical Linear SHAP explanations for OLS forecasts.
export {
    LINEAR_SHAP_FEATURE_NAMES,
    calculateBackgroundMeans,
    calculateLinearShap
} from "./explainability/calculateLinearShap.js";

// Export global feature importance across SHAP explanations.
export { calculateFeatureImportance } from "./explainability/calculateFeatureImportance.js";
