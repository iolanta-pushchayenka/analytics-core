import { LINEAR_SHAP_FEATURE_NAMES } from "./calculateLinearShap.js";

const FEATURE_COUNT = LINEAR_SHAP_FEATURE_NAMES.length;

// Check that an explanation contains valid, aligned SHAP contributions.
function validateExplanation(explanation) {
    if (
        !explanation ||
        explanation.method !== "interventional-linear-shap" ||
        !Array.isArray(explanation.featureNames) ||
        explanation.featureNames.length !== FEATURE_COUNT ||
        !explanation.featureNames.every(
            (name, index) => name === LINEAR_SHAP_FEATURE_NAMES[index]
        ) ||
        !Array.isArray(explanation.contributions) ||
        explanation.contributions.length !== FEATURE_COUNT ||
        !explanation.contributions.every(Number.isFinite) ||
        !Number.isFinite(explanation.baseValue) ||
        !Number.isFinite(explanation.prediction) ||
        !Array.isArray(explanation.backgroundMeans) ||
        explanation.backgroundMeans.length !== FEATURE_COUNT ||
        !explanation.backgroundMeans.every(Number.isFinite) ||
        !Number.isInteger(explanation.backgroundSize) ||
        explanation.backgroundSize <= 0
    ) {
        throw new Error("Invalid Linear SHAP explanation");
    }

    const reconstructed =
        explanation.baseValue +
        explanation.contributions.reduce(
            (sum, contribution) => sum + contribution,
            0
        );

    const tolerance =
        1e-9 *
        Math.max(1, Math.abs(explanation.prediction), Math.abs(reconstructed));

    if (
        !Number.isFinite(reconstructed) ||
        Math.abs(explanation.prediction - reconstructed) > tolerance
    ) {
        throw new Error("SHAP explanation does not reconstruct prediction");
    }
}

// Compare floating-point values using a scale-relative tolerance.
function sameNumber(first, second) {
    const tolerance = 1e-12 * Math.max(1, Math.abs(first), Math.abs(second));

    return Math.abs(first - second) <= tolerance;
}

// Calculate global importance across predictions explained with one background.
export function calculateFeatureImportance(explanations) {
    if (!Array.isArray(explanations) || explanations.length === 0) {
        throw new Error("At least one SHAP explanation is required");
    }

    explanations.forEach(validateExplanation);

    const reference = explanations[0];

    // All predictions must be explained using the same background.
    for (const explanation of explanations.slice(1)) {
        if (
            explanation.backgroundSize !== reference.backgroundSize ||
            !sameNumber(explanation.baseValue, reference.baseValue) ||
            !explanation.backgroundMeans.every((mean, index) =>
                sameNumber(mean, reference.backgroundMeans[index])
            )
        ) {
            throw new Error("SHAP explanations use different backgrounds");
        }
    }

    const sampleCount = explanations.length;

    const features = LINEAR_SHAP_FEATURE_NAMES.map((feature, index) => {
        let absoluteTotal = 0;
        let signedTotal = 0;

        for (const explanation of explanations) {
            const contribution = explanation.contributions[index];

            absoluteTotal += Math.abs(contribution);
            signedTotal += contribution;
        }

        const meanAbsoluteShap = absoluteTotal / sampleCount;
        const meanSignedShap = signedTotal / sampleCount;

        if (
            !Number.isFinite(meanAbsoluteShap) ||
            !Number.isFinite(meanSignedShap)
        ) {
            throw new Error("Feature importance produced nonfinite values");
        }

        return {
            feature,
            index,
            meanAbsoluteShap,
            meanSignedShap
        };
    });

    // Rank by mean absolute contribution, preserving feature order on ties.
    features.sort(
        (first, second) =>
            second.meanAbsoluteShap - first.meanAbsoluteShap ||
            first.index - second.index
    );

    return {
        method: "mean-absolute-linear-shap",
        sampleCount,
        backgroundSize: reference.backgroundSize,
        features
    };
}
