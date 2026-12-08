import { describe, expect, it } from "vitest";

import { calculateFeatureImportance } from "../../experiments/explainability/calculateFeatureImportance.js";

import {
    calculateLinearShap,
    LINEAR_SHAP_FEATURE_NAMES
} from "../../experiments/explainability/calculateLinearShap.js";

// Create a valid explanation with manually controlled feature contributions.
function createExplanation(contributions) {
    const baseValue = 100;

    return {
        method: "interventional-linear-shap",
        featureNames: [...LINEAR_SHAP_FEATURE_NAMES],
        baseValue,
        prediction:
            baseValue + contributions.reduce((sum, value) => sum + value, 0),
        backgroundSize: 10,
        backgroundMeans: Array(7).fill(0),
        contributions: [...contributions]
    };
}

// Return importance information for a named feature.
function getFeature(result, name) {
    return result.features.find((item) => item.feature === name);
}

describe("calculateFeatureImportance", () => {
    it("calculates mean absolute SHAP values correctly", () => {
        const explanations = [
            createExplanation([100, -20, 0, 0, 0, 0, 0]),
            createExplanation([-50, 40, 0, 0, 0, 0, 0]),
            createExplanation([150, 0, 0, 0, 0, 0, 0])
        ];

        const result = calculateFeatureImportance(explanations);

        expect(result.method).toBe("mean-absolute-linear-shap");
        expect(result.sampleCount).toBe(3);

        expect(
            getFeature(result, "elapsed_calendar_days").meanAbsoluteShap
        ).toBeCloseTo(100, 10);

        expect(getFeature(result, "tuesday").meanAbsoluteShap).toBeCloseTo(
            20,
            10
        );
    });

    it("preserves signed contributions separately", () => {
        const explanations = [
            createExplanation([100, -20, 0, 0, 0, 0, 0]),
            createExplanation([-50, 40, 0, 0, 0, 0, 0]),
            createExplanation([150, 0, 0, 0, 0, 0, 0])
        ];

        const result = calculateFeatureImportance(explanations);

        expect(
            getFeature(result, "elapsed_calendar_days").meanSignedShap
        ).toBeCloseTo(200 / 3, 10);

        expect(getFeature(result, "tuesday").meanSignedShap).toBeCloseTo(
            20 / 3,
            10
        );
    });

    it("sorts features from most important to least important", () => {
        const result = calculateFeatureImportance([
            createExplanation([10, 30, 20, 0, 0, 0, 0])
        ]);

        expect(result.features.slice(0, 3).map((item) => item.feature)).toEqual(
            ["tuesday", "wednesday", "elapsed_calendar_days"]
        );
    });

    it("preserves original feature order when importance ties", () => {
        const result = calculateFeatureImportance([
            createExplanation([10, -10, 0, 0, 0, 0, 0])
        ]);

        expect(result.features[0].feature).toBe("elapsed_calendar_days");

        expect(result.features[1].feature).toBe("tuesday");
    });

    it("handles all-zero contributions", () => {
        const result = calculateFeatureImportance([
            createExplanation(Array(7).fill(0))
        ]);

        expect(result.features).toHaveLength(7);

        expect(
            result.features.every(
                (item) =>
                    item.meanAbsoluteShap === 0 && item.meanSignedShap === 0
            )
        ).toBe(true);
    });

    it("supports a single explained forecast", () => {
        const result = calculateFeatureImportance([
            createExplanation([5, -2, 0, 0, 0, 0, 0])
        ]);

        expect(result.sampleCount).toBe(1);
        expect(result.features[0].meanAbsoluteShap).toBe(5);
    });

    it("rejects empty and malformed explanation arrays", () => {
        expect(() => calculateFeatureImportance([])).toThrow();
        expect(() => calculateFeatureImportance(null)).toThrow();

        expect(() =>
            calculateFeatureImportance([createExplanation([1, 2])])
        ).toThrow();

        expect(() =>
            calculateFeatureImportance([
                {
                    ...createExplanation(Array(7).fill(0)),
                    method: "unknown"
                }
            ])
        ).toThrow();
    });

    it("rejects explanations that do not reconstruct predictions", () => {
        const explanation = createExplanation([10, 0, 0, 0, 0, 0, 0]);

        explanation.prediction += 5;

        expect(() => calculateFeatureImportance([explanation])).toThrow(
            "SHAP explanation does not reconstruct prediction"
        );
    });

    it("rejects explanations using different backgrounds", () => {
        const first = createExplanation(Array(7).fill(0));
        const second = createExplanation(Array(7).fill(0));

        second.backgroundMeans[0] = 100;

        expect(() => calculateFeatureImportance([first, second])).toThrow(
            "SHAP explanations use different backgrounds"
        );
    });

    it("is deterministic and does not mutate explanations", () => {
        const explanations = [
            createExplanation([10, -2, 0, 0, 0, 0, 0]),
            createExplanation([-3, 7, 0, 0, 0, 0, 0])
        ];

        const snapshot = structuredClone(explanations);

        const first = calculateFeatureImportance(explanations);
        const second = calculateFeatureImportance(explanations);

        expect(first).toEqual(second);
        expect(explanations).toEqual(snapshot);
    });

    it("aggregates real analytical Linear SHAP explanations", () => {
        const model = {
            method: "OLS-SVD",
            featureCount: 7,
            intercept: 100,
            coefficients: [2, 10, -5, 0, 0, 0, 0]
        };

        const background = [
            [0, 0, 0, 0, 0, 0, 0],
            [2, 1, 0, 0, 0, 0, 0],
            [4, 0, 1, 0, 0, 0, 0]
        ];

        const explanations = [
            calculateLinearShap(model, background, [5, 1, 0, 0, 0, 0, 0]),
            calculateLinearShap(model, background, [6, 0, 1, 0, 0, 0, 0])
        ];

        const result = calculateFeatureImportance(explanations);

        expect(result.sampleCount).toBe(2);
        expect(result.backgroundSize).toBe(3);
        expect(result.features).toHaveLength(7);

        expect(
            result.features.every(
                (item) =>
                    Number.isFinite(item.meanAbsoluteShap) &&
                    item.meanAbsoluteShap >= 0
            )
        ).toBe(true);
    });
});
