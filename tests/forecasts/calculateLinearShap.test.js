import { describe, expect, it } from "vitest";

import {
    calculateBackgroundMeans,
    calculateLinearShap,
    LINEAR_SHAP_FEATURE_NAMES
} from "../../experiments/explainability/calculateLinearShap.js";

import { predictFromFeatures } from "../../src/forecasts/predictRevenue.js";

import { trainLinearRegression } from "../../src/forecasts/trainLinearRegression.js";

// Build a valid OLS model with known coefficients for mathematical tests.
function createModel(overrides = {}) {
    return {
        method: "OLS-SVD",
        featureCount: 7,
        intercept: 100,
        coefficients: [2, 10, -5, 0, 0, 0, 0],
        ...overrides
    };
}

// Create a small background matrix with all seven feature positions.
function createBackground() {
    return [
        [0, 0, 0, 0, 0, 0, 0],
        [2, 1, 0, 0, 0, 0, 0],
        [4, 0, 1, 0, 0, 0, 0]
    ];
}

// Reconstruct the prediction from the SHAP explanation.
function reconstruct(result) {
    return (
        result.baseValue +
        result.contributions.reduce((sum, value) => sum + value, 0)
    );
}

describe("calculateBackgroundMeans", () => {
    it("calculates the mean of each historical feature", () => {
        const means = calculateBackgroundMeans(createBackground());

        expect(means).toHaveLength(7);
        expect(means[0]).toBeCloseTo(2, 10);
        expect(means[1]).toBeCloseTo(1 / 3, 10);
        expect(means[2]).toBeCloseTo(1 / 3, 10);
        expect(means.slice(3)).toEqual([0, 0, 0, 0]);
    });

    it("rejects empty or invalid background data", () => {
        expect(() => calculateBackgroundMeans([])).toThrow();

        expect(() => calculateBackgroundMeans([[1, 2]])).toThrow();

        expect(() =>
            calculateBackgroundMeans([[1, 0, 0, 0, 0, 0, Infinity]])
        ).toThrow();
    });
});

describe("calculateLinearShap", () => {
    it("calculates known analytical SHAP values", () => {
        const features = [4, 1, 0, 0, 0, 0, 0];

        const result = calculateLinearShap(
            createModel(),
            createBackground(),
            features
        );

        expect(result.method).toBe("interventional-linear-shap");

        // Prediction = 100 + 2*4 + 10*1 = 118.
        expect(result.prediction).toBeCloseTo(118, 10);

        // Base = 100 + 2*2 + 10/3 - 5/3.
        expect(result.baseValue).toBeCloseTo(100 + 4 + 10 / 3 - 5 / 3, 10);

        expect(result.contributions[0]).toBeCloseTo(4, 10);
        expect(result.contributions[1]).toBeCloseTo(20 / 3, 10);
        expect(result.contributions[2]).toBeCloseTo(5 / 3, 10);
        expect(result.contributions.slice(3)).toEqual([0, 0, 0, 0]);

        expect(reconstruct(result)).toBeCloseTo(118, 10);
    });

    it("reconstructs the exact OLS prediction within tolerance", () => {
        const model = createModel();
        const features = [10, 0, 1, 0, 0, 0, 0];

        const result = calculateLinearShap(model, createBackground(), features);

        expect(reconstruct(result)).toBeCloseTo(
            predictFromFeatures(model, features),
            10
        );
    });

    it("produces zero contribution for zero-coefficient features", () => {
        const result = calculateLinearShap(
            createModel(),
            createBackground(),
            [4, 1, 0, 1, 1, 1, 1]
        );

        expect(result.contributions.slice(3)).toEqual([0, 0, 0, 0]);
    });

    it("supports positive and negative contributions", () => {
        const result = calculateLinearShap(
            createModel(),
            createBackground(),
            [0, 0, 1, 0, 0, 0, 0]
        );

        expect(result.contributions[0]).toBeLessThan(0);
        expect(result.contributions[1]).toBeLessThan(0);
        expect(result.contributions[2]).toBeLessThan(0);
    });

    it("has zero contributions at the background mean", () => {
        const background = createBackground();
        const means = calculateBackgroundMeans(background);

        const result = calculateLinearShap(createModel(), background, means);

        for (const contribution of result.contributions) {
            expect(contribution).toBeCloseTo(0, 10);
        }

        expect(result.prediction).toBeCloseTo(result.baseValue, 10);
    });

    it("is deterministic and does not mutate model or features", () => {
        const model = createModel();
        const background = createBackground();
        const features = [4, 1, 0, 0, 0, 0, 0];

        const modelSnapshot = structuredClone(model);
        const backgroundSnapshot = structuredClone(background);
        const featuresSnapshot = [...features];

        const first = calculateLinearShap(model, background, features);
        const second = calculateLinearShap(model, background, features);

        expect(first).toEqual(second);
        expect(model).toEqual(modelSnapshot);
        expect(background).toEqual(backgroundSnapshot);
        expect(features).toEqual(featuresSnapshot);
    });

    it("rejects invalid models and feature vectors", () => {
        expect(() =>
            calculateLinearShap(null, createBackground(), Array(7).fill(0))
        ).toThrow();

        expect(() =>
            calculateLinearShap(
                createModel({ method: "Ridge-SVD" }),
                createBackground(),
                Array(7).fill(0)
            )
        ).toThrow();

        expect(() =>
            calculateLinearShap(
                createModel({ coefficients: [1, 2] }),
                createBackground(),
                Array(7).fill(0)
            )
        ).toThrow();

        expect(() =>
            calculateLinearShap(createModel(), createBackground(), [1, 2])
        ).toThrow();
    });

    it("preserves the seven calendar feature names and order", () => {
        const result = calculateLinearShap(
            createModel(),
            createBackground(),
            [4, 1, 0, 0, 0, 0, 0]
        );

        expect(result.featureNames).toEqual(LINEAR_SHAP_FEATURE_NAMES);
        expect(result.featureNames).toHaveLength(7);
        expect(result.backgroundSize).toBe(3);
    });

    it("explains a model trained by the real OLS implementation", () => {
        // Use enough dates with weekday variation for full-rank OLS.
        const X = Array.from({ length: 28 }, (_, i) => [
            i,
            ...[1, 2, 3, 4, 5, 6].map((weekday) => (i % 7 === weekday ? 1 : 0))
        ]);

        const y = X.map(
            (row) =>
                200 +
                row[0] * 3 +
                row
                    .slice(1)
                    .reduce(
                        (sum, flag, index) => sum + flag * (index + 1) * 5,
                        0
                    )
        );

        const model = trainLinearRegression(X, y);
        const features = [29, 1, 0, 0, 0, 0, 0];

        const explanation = calculateLinearShap(model, X, features);

        const prediction = predictFromFeatures(model, features);

        expect(explanation.prediction).toBeCloseTo(prediction, 8);
        expect(reconstruct(explanation)).toBeCloseTo(prediction, 8);
        expect(explanation.contributions).toHaveLength(7);
    });
});
