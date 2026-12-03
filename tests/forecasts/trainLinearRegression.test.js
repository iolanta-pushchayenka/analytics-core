import { describe, expect, it } from "vitest";
import {
    validateRegressionData,
    trainLinearRegression
} from "../../src/forecasts/trainLinearRegression.js";

import { buildDateFeatures } from "../../src/forecasts/buildRegressionFeatures.js";

describe("validateRegressionData", () => {
    // Accept a valid feature matrix and target vector.
    it("accepts valid regression data", () => {
        const X = [
            [0, 0, 0, 0, 0, 0, 0],
            [1, 1, 0, 0, 0, 0, 0]
        ];
        const y = [100, 150];

        expect(() => validateRegressionData(X, y)).not.toThrow();
    });

    // Reject non-array inputs.
    it("rejects non-array inputs", () => {
        expect(() => validateRegressionData(null, [])).toThrow(
            "X and y must be arrays"
        );
    });

    // Reject empty training data.
    it("rejects empty training data", () => {
        expect(() => validateRegressionData([], [])).toThrow(
            "Training data cannot be empty"
        );
    });

    // Require one target for every feature row.
    it("rejects mismatched row counts", () => {
        const X = [[0, 0, 0, 0, 0, 0, 0]];
        const y = [100, 200];

        expect(() => validateRegressionData(X, y)).toThrow(
            "X and y must have the same number of rows"
        );
    });

    // Reject rows with an unexpected number of features.
    it("rejects incorrect feature dimensions", () => {
        const X = [[0, 1, 0]];
        const y = [100];

        expect(() => validateRegressionData(X, y)).toThrow(
            "Invalid regression features"
        );
    });

    // Reject non-finite feature values.
    it("rejects invalid feature values", () => {
        const X = [[0, 1, 0, NaN, 0, 0, 0]];
        const y = [100];

        expect(() => validateRegressionData(X, y)).toThrow(
            "Invalid regression features"
        );
    });

    // Reject non-finite target values.
    it("rejects invalid targets", () => {
        const X = [[0, 0, 0, 0, 0, 0, 0]];
        const y = [Infinity];

        expect(() => validateRegressionData(X, y)).toThrow(
            "Invalid regression targets"
        );
    });
});

describe("trainLinearRegression", () => {
    // Recover known regression coefficients from synthetic data.
    it("learns the correct OLS coefficients", () => {
        const originDate = "2024-01-01"; // Monday
        const weekdayEffects = [10, -5, 8, 0, 12, 4];

        // Generate three weeks of daily observations.
        const X = Array.from({ length: 21 }, (_, index) => {
            const date = new Date(Date.UTC(2024, 0, index + 1))
                .toISOString()
                .slice(0, 10);

            return buildDateFeatures(date, originDate);
        });

        // Generate revenue using known coefficients.
        const y = X.map((features) => {
            const timeIndex = features[0];

            const weekdayEffect = features
                .slice(1)
                .reduce(
                    (sum, value, index) => sum + value * weekdayEffects[index],
                    0
                );

            return 100 + 2 * timeIndex + weekdayEffect;
        });

        const model = trainLinearRegression(X, y);

        expect(model.intercept).toBeCloseTo(100, 6);
        expect(model.coefficients[0]).toBeCloseTo(2, 6);

        weekdayEffects.forEach((effect, index) => {
            expect(model.coefficients[index + 1]).toBeCloseTo(effect, 6);
        });
    });

    // Return the expected structure of the trained model.
    it("returns model metadata and coefficients", () => {
        const originDate = "2024-01-01";

        const X = Array.from({ length: 21 }, (_, index) => {
            const date = new Date(Date.UTC(2024, 0, index + 1))
                .toISOString()
                .slice(0, 10);

            return buildDateFeatures(date, originDate);
        });

        const y = X.map((row) => 100 + 2 * row[0]);

        const model = trainLinearRegression(X, y);

        expect(model.featureCount).toBe(7);
        expect(model.coefficients).toHaveLength(7);
        expect(model.method).toBe("OLS-SVD");
        expect(Number.isFinite(model.intercept)).toBe(true);
    });

    // Reject training sets with fewer observations than parameters.
    it("rejects insufficient training observations", () => {
        const X = Array.from({ length: 5 }, (_, index) => [
            index,
            0,
            0,
            0,
            0,
            0,
            0
        ]);

        const y = [100, 110, 120, 130, 140];

        expect(() => trainLinearRegression(X, y)).toThrow(
            "Insufficient observations for linear regression"
        );
    });

    // Reject feature matrices without full column rank.
    it("rejects linearly dependent regression features", () => {
        const X = Array.from({ length: 21 }, (_, index) => [
            index * 7,
            0,
            0,
            0,
            0,
            0,
            0
        ]);

        const y = X.map((row) => 100 + 2 * row[0]);

        expect(() => trainLinearRegression(X, y)).toThrow(
            "Regression features are linearly dependent"
        );
    });
});
