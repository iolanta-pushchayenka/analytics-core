import { describe, expect, it } from "vitest";
import {
    predictFromFeatures,
    predictRevenue
} from "../../src/forecasts/predictRevenue.js";

describe("predictFromFeatures", () => {
    const model = {
        intercept: 100,
        coefficients: [2, 10, -5, 8, 0, 12, 4],
        featureCount: 7,
        method: "OLS-SVD"
    };

    // Calculate revenue using the intercept and feature coefficients.
    it("calculates a prediction correctly", () => {
        const features = [3, 1, 0, 0, 0, 0, 0];

        expect(predictFromFeatures(model, features)).toBe(116);
    });

    // Use the intercept when all feature values are zero.
    it("returns the intercept for zero features", () => {
        const features = [0, 0, 0, 0, 0, 0, 0];

        expect(predictFromFeatures(model, features)).toBe(100);
    });

    // Support negative contributions from learned coefficients.
    it("handles negative coefficients", () => {
        const features = [2, 0, 1, 0, 0, 0, 0];

        expect(predictFromFeatures(model, features)).toBe(99);
    });

    // Reject a missing regression model.
    it("rejects an invalid model", () => {
        expect(() => predictFromFeatures(null, [0, 0, 0, 0, 0, 0, 0])).toThrow(
            "Invalid regression model"
        );
    });

    // Reject an incorrect feature vector length.
    it("rejects mismatched feature dimensions", () => {
        expect(() => predictFromFeatures(model, [1, 0])).toThrow(
            "Invalid prediction features"
        );
    });

    // Reject non-finite feature values.
    it("rejects invalid feature values", () => {
        expect(() =>
            predictFromFeatures(model, [1, NaN, 0, 0, 0, 0, 0])
        ).toThrow("Invalid prediction features");
    });

    // Reject invalid coefficient values.
    it("rejects invalid coefficients", () => {
        const invalidModel = {
            ...model,
            coefficients: [2, Infinity, -5, 8, 0, 12, 4]
        };

        expect(() =>
            predictFromFeatures(invalidModel, [1, 0, 0, 0, 0, 0, 0])
        ).toThrow("Invalid prediction features");
    });
});

describe("predictRevenue", () => {
    const model = {
        intercept: 100,
        coefficients: [2, 10, -5, 8, 0, 12, 4],
        featureCount: 7,
        method: "OLS-SVD"
    };

    const originDate = "2024-01-01"; // Monday

    // Predict revenue for a known calendar date.
    it("predicts revenue for a specific date", () => {
        const result = predictRevenue(model, ["2024-01-02"], originDate);

        expect(result).toHaveLength(1);
        expect(result[0].date).toBe("2024-01-02");
        expect(result[0].predictedRevenue).toBe(112);
    });

    // Preserve the original calendar time index.
    it("uses the same origin date for later predictions", () => {
        const result = predictRevenue(model, ["2024-01-09"], originDate);

        // Tuesday, timeIndex = 8.
        // Revenue = 100 + 2 * 8 + 10 = 126.
        expect(result[0].predictedRevenue).toBe(126);
    });

    // Return one prediction for each requested day.
    it("generates predictions for seven consecutive days", () => {
        const dates = Array.from({ length: 7 }, (_, index) =>
            new Date(Date.UTC(2024, 0, 8 + index)).toISOString().slice(0, 10)
        );

        const result = predictRevenue(model, dates, originDate);

        expect(result).toHaveLength(7);
        expect(result.map((item) => item.date)).toEqual(dates);

        result.forEach((item) => {
            expect(Number.isFinite(item.predictedRevenue)).toBe(true);
        });
    });

    // Return no predictions when no dates are requested.
    it("returns an empty array for empty dates", () => {
        expect(predictRevenue(model, [], originDate)).toEqual([]);
    });

    // Reject a non-array dates argument.
    it("rejects invalid dates input", () => {
        expect(() => predictRevenue(model, "2024-01-02", originDate)).toThrow(
            "Prediction dates must be an array"
        );
    });

    // Reject impossible calendar dates.
    it("rejects an invalid calendar date", () => {
        expect(() =>
            predictRevenue(model, ["2024-02-30"], originDate)
        ).toThrow();
    });

    // Propagate errors when the regression model is invalid.
    it("rejects an invalid regression model", () => {
        expect(() => predictRevenue(null, ["2024-01-02"], originDate)).toThrow(
            "Invalid regression model"
        );
    });
});
