import { predictFromFeatures } from "../forecasts/predictRevenue.js";

const FEATURE_COUNT = 7;

export const LINEAR_SHAP_FEATURE_NAMES = [
    "elapsed_calendar_days",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday"
];

// Validate the OLS model used for the SHAP explanation.
function validateModel(model) {
    if (
        !model ||
        model.method !== "OLS-SVD" ||
        model.featureCount !== FEATURE_COUNT ||
        !Number.isFinite(model.intercept) ||
        !Array.isArray(model.coefficients) ||
        model.coefficients.length !== FEATURE_COUNT ||
        !model.coefficients.every(Number.isFinite)
    ) {
        throw new Error("Invalid OLS model for Linear SHAP");
    }
}

// Validate a vector containing the seven calendar features.
function validateFeatureVector(features) {
    if (
        !Array.isArray(features) ||
        features.length !== FEATURE_COUNT ||
        !features.every(Number.isFinite)
    ) {
        throw new Error("Expected seven finite calendar features");
    }
}

// Calculate feature means using historical background observations only.
export function calculateBackgroundMeans(backgroundX) {
    if (!Array.isArray(backgroundX) || backgroundX.length === 0) {
        throw new Error("Background must be a non-empty feature matrix");
    }

    const means = Array(FEATURE_COUNT).fill(0);

    for (let i = 0; i < backgroundX.length; i++) {
        const row = backgroundX[i];

        validateFeatureVector(row);

        // Update each mean incrementally without modifying the input rows.
        for (let j = 0; j < FEATURE_COUNT; j++) {
            means[j] += (row[j] - means[j]) / (i + 1);
        }
    }

    if (!means.every(Number.isFinite)) {
        throw new Error("Background produced nonfinite feature means");
    }

    return means;
}

// Explain one OLS prediction using analytical interventional Linear SHAP.
export function calculateLinearShap(model, backgroundX, features) {
    validateModel(model);
    validateFeatureVector(features);

    // Background statistics must come from the model's training history.
    const backgroundMeans = calculateBackgroundMeans(backgroundX);

    // Model output at the mean background feature vector.
    const baseValue = predictFromFeatures(model, backgroundMeans);

    // Analytical SHAP contributions for the linear model.
    const contributions = features.map(
        (value, j) => model.coefficients[j] * (value - backgroundMeans[j])
    );

    const prediction = predictFromFeatures(model, features);

    const reconstructedPrediction =
        baseValue +
        contributions.reduce((sum, contribution) => sum + contribution, 0);

    if (
        !contributions.every(Number.isFinite) ||
        !Number.isFinite(reconstructedPrediction)
    ) {
        throw new Error("Linear SHAP produced nonfinite contributions");
    }

    // Allow only a small floating-point difference due to rounding.
    const tolerance =
        1e-9 *
        Math.max(1, Math.abs(prediction), Math.abs(reconstructedPrediction));

    if (Math.abs(prediction - reconstructedPrediction) > tolerance) {
        throw new Error("SHAP contributions do not reconstruct the prediction");
    }

    return {
        method: "interventional-linear-shap",
        featureNames: [...LINEAR_SHAP_FEATURE_NAMES],
        baseValue,
        prediction,
        backgroundSize: backgroundX.length,
        backgroundMeans,
        contributions
    };
}
