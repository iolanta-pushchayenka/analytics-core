import { describe, expect, it } from "vitest";
import { trainRidgeRegression } from "../../experiments/forecasting/trainRidgeRegression.js";

// Build seven-feature vectors with a single varying feature.
function feature(value) {
    return [value, 0, 0, 0, 0, 0, 0];
}

// Calculate a prediction directly from the fitted coefficients.
function predict(model, row) {
    return (
        model.intercept +
        row.reduce((sum, value, j) => sum + value * model.coefficients[j], 0)
    );
}

describe("trainRidgeRegression", () => {
    it("fits a known numerical Ridge example", () => {
        const X = [feature(0), feature(2)];
        const y = [1, 3];

        const model = trainRidgeRegression(X, y, 1);

        expect(model.method).toBe("Ridge-SVD");
        expect(model.featureCount).toBe(7);
        expect(model.lambda).toBe(1);

        expect(model.intercept).toBeCloseTo(1.5, 8);
        expect(model.coefficients[0]).toBeCloseTo(0.5, 8);
        expect(predict(model, feature(0))).toBeCloseTo(1.5, 8);
        expect(predict(model, feature(2))).toBeCloseTo(2.5, 8);
    });

    it("does not penalize the intercept for constant targets", () => {
        const X = [feature(1), feature(2), feature(3)];
        const y = [50, 50, 50];

        const model = trainRidgeRegression(X, y, 100);

        expect(model.intercept).toBeCloseTo(50, 8);

        for (const row of X) {
            expect(predict(model, row)).toBeCloseTo(50, 8);
        }
    });

    it("preserves slopes when all target values are shifted", () => {
        const X = [feature(0), feature(1), feature(2), feature(3)];
        const y = [2, 4, 5, 9];

        const first = trainRidgeRegression(X, y, 0.1);
        const second = trainRidgeRegression(
            X,
            y.map((value) => value + 100),
            0.1
        );

        expect(second.intercept - first.intercept).toBeCloseTo(100, 8);

        for (let j = 0; j < 7; j++) {
            expect(second.coefficients[j]).toBeCloseTo(
                first.coefficients[j],
                8
            );
        }
    });

    it("handles constant features", () => {
        const X = Array.from({ length: 10 }, () => feature(5));
        const y = Array.from({ length: 10 }, (_, i) => i + 1);

        const model = trainRidgeRegression(X, y, 1);

        expect(model.intercept).toBeCloseTo(5.5, 8);
        expect(model.coefficients.every(Number.isFinite)).toBe(true);
        expect(predict(model, feature(5))).toBeCloseTo(5.5, 8);
    });

    it("handles collinear features", () => {
        const X = Array.from({ length: 12 }, (_, i) => [
            i,
            i * 2,
            0,
            0,
            0,
            0,
            0
        ]);

        const y = Array.from({ length: 12 }, (_, i) => i * 3);

        const model = trainRidgeRegression(X, y, 0.5);

        expect(Number.isFinite(model.intercept)).toBe(true);
        expect(model.coefficients.every(Number.isFinite)).toBe(true);
    });

    it("works with features on very different scales", () => {
        const X = Array.from({ length: 20 }, (_, i) => [
            100000 + i * 1000,
            i % 2,
            0,
            0,
            0,
            0,
            0
        ]);

        const y = X.map((row) => 10 + row[0] * 0.01 + row[1] * 5);

        const model = trainRidgeRegression(X, y, 0.1);

        expect(Number.isFinite(model.intercept)).toBe(true);
        expect(model.coefficients.every(Number.isFinite)).toBe(true);

        for (const row of X) {
            expect(Number.isFinite(predict(model, row))).toBe(true);
        }
    });

    it("approaches OLS when lambda is very small", () => {
        const X = Array.from({ length: 20 }, (_, i) => feature(i));
        const y = X.map((row) => 10 + 3 * row[0]);

        const model = trainRidgeRegression(X, y, 1e-10);

        expect(model.intercept).toBeCloseTo(10, 5);
        expect(model.coefficients[0]).toBeCloseTo(3, 5);
    });

    it("is deterministic and does not mutate inputs", () => {
        const X = [feature(1), feature(2), feature(3)];
        const y = [2, 5, 8];

        const originalX = structuredClone(X);
        const originalY = [...y];

        const first = trainRidgeRegression(X, y, 1);
        const second = trainRidgeRegression(X, y, 1);

        expect(first).toEqual(second);
        expect(X).toEqual(originalX);
        expect(y).toEqual(originalY);
    });

    it.each([0, -1, NaN, Infinity, -Infinity])(
        "rejects invalid lambda %s",
        (lambda) => {
            expect(() =>
                trainRidgeRegression([feature(1)], [2], lambda)
            ).toThrow();
        }
    );

    it("rejects mismatched and empty training data", () => {
        expect(() => trainRidgeRegression([], [], 1)).toThrow();

        expect(() => trainRidgeRegression([feature(1)], [1, 2], 1)).toThrow();
    });

    it("rejects invalid features and targets", () => {
        expect(() => trainRidgeRegression([[1, 2]], [5], 1)).toThrow();

        expect(() =>
            trainRidgeRegression([feature(Infinity)], [5], 1)
        ).toThrow();

        expect(() => trainRidgeRegression([feature(1)], [NaN], 1)).toThrow();
    });
});
