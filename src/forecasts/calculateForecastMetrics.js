/**
 * Calculate MAE and RMSE for matching actual and predicted values.
 * Missing actual revenue is excluded from evaluation.
 */
export function calculateForecastMetrics(actual, predicted) {
    if (!Array.isArray(actual) || !Array.isArray(predicted)) {
        throw new Error("Actual and predicted values must be arrays");
    }

    if (actual.length !== predicted.length) {
        throw new Error("Actual and predicted arrays must have equal length");
    }

    let absoluteErrorSum = 0;
    let squaredErrorSum = 0;
    let evaluatedCount = 0;

    for (let i = 0; i < actual.length; i++) {
        const actualValue = actual[i];
        const predictedValue = predicted[i];

        // Missing actual observations cannot be evaluated.
        if (actualValue === null) {
            continue;
        }

        if (!Number.isFinite(actualValue) || !Number.isFinite(predictedValue)) {
            throw new Error("Invalid forecast metric values");
        }

        const error = actualValue - predictedValue;

        absoluteErrorSum += Math.abs(error);
        squaredErrorSum += error ** 2;
        evaluatedCount++;
    }

    if (evaluatedCount === 0) {
        throw new Error("No observed values available for evaluation");
    }

    return {
        mae: absoluteErrorSum / evaluatedCount,
        rmse: Math.sqrt(squaredErrorSum / evaluatedCount),
        evaluatedCount
    };
}
