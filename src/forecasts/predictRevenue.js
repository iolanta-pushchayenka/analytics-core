import { buildDateFeatures } from "./buildRegressionFeatures.js";

/**
 * Calculate predicted revenue from regression coefficients
 * and a numerical feature vector.
 */
export function predictFromFeatures(model, features) {
    if (
        !model ||
        !Number.isFinite(model.intercept) ||
        !Array.isArray(model.coefficients)
    ) {
        throw new Error("Invalid regression model");
    }

    if (
        !Array.isArray(features) ||
        features.length !== model.coefficients.length ||
        !features.every(Number.isFinite) ||
        !model.coefficients.every(Number.isFinite)
    ) {
        throw new Error("Invalid prediction features");
    }

    // Start with the intercept.
    let prediction = model.intercept;

    // Add each feature multiplied by its learned coefficient.
    for (let i = 0; i < features.length; i++) {
        prediction += features[i] * model.coefficients[i];
    }

    if (!Number.isFinite(prediction)) {
        throw new Error("Invalid prediction result");
    }

    return prediction;
}

/**
 * Predict daily revenue for the specified calendar dates.
 * Uses the same origin date as the training dataset.
 */
export function predictRevenue(model, dates, originDate) {
    if (!Array.isArray(dates)) {
        throw new Error("Prediction dates must be an array");
    }

    // Convert each date into the same features used during training.
    return dates.map((date) => {
        const features = buildDateFeatures(date, originDate);

        // Apply the trained regression coefficients.
        const predictedRevenue = predictFromFeatures(model, features);

        return {
            date,
            predictedRevenue
        };
    });
}
