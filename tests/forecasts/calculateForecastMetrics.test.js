import { describe, expect, it } from "vitest";
import { calculateForecastMetrics } from "../../src/forecasts/calculateForecastMetrics.js";

describe("calculateForecastMetrics", () => {
    // Calculate MAE and RMSE from known forecast errors.
    it("calculates MAE and RMSE correctly", () => {
        const actual = [100, 200, 300];
        const predicted = [110, 180, 330];

        const result = calculateForecastMetrics(actual, predicted);

        expect(result.mae).toBeCloseTo(20, 6);
        expect(result.rmse).toBeCloseTo(Math.sqrt(1400 / 3), 6);
        expect(result.evaluatedCount).toBe(3);
    });

    // Both metrics should equal zero for perfect predictions.
    it("returns zero for perfect predictions", () => {
        const result = calculateForecastMetrics(
            [100, 200, 300],
            [100, 200, 300]
        );

        expect(result.mae).toBe(0);
        expect(result.rmse).toBe(0);
        expect(result.evaluatedCount).toBe(3);
    });

    // Exclude missing actual revenue without treating it as zero.
    it("skips missing actual values", () => {
        const result = calculateForecastMetrics(
            [100, null, 300],
            [110, 500, 330]
        );

        expect(result.mae).toBe(20);
        expect(result.rmse).toBeCloseTo(Math.sqrt(500), 6);
        expect(result.evaluatedCount).toBe(2);
    });

    // Support actual zero revenue as a real observation.
    it("includes zero revenue in evaluation", () => {
        const result = calculateForecastMetrics([0, 100], [10, 90]);

        expect(result.mae).toBe(10);
        expect(result.rmse).toBe(10);
        expect(result.evaluatedCount).toBe(2);
    });

    // Handle negative net revenue in forecast evaluation.
    it("supports negative actual revenue", () => {
        const result = calculateForecastMetrics([-100, 100], [-80, 120]);

        expect(result.mae).toBe(20);
        expect(result.rmse).toBe(20);
    });

    // Require equal lengths for matching actual and predicted values.
    it("rejects arrays with different lengths", () => {
        expect(() => calculateForecastMetrics([100, 200], [110])).toThrow(
            "Actual and predicted arrays must have equal length"
        );
    });

    // Reject invalid observed or predicted numeric values.
    it("rejects invalid metric values", () => {
        expect(() =>
            calculateForecastMetrics([100, Infinity], [110, 200])
        ).toThrow("Invalid forecast metric values");
    });

    // Reject evaluation when no observed targets are available.
    it("rejects datasets with only missing actual values", () => {
        expect(() =>
            calculateForecastMetrics([null, null], [100, 200])
        ).toThrow("No observed values available for evaluation");
    });

    // Require both inputs to be arrays.
    it("rejects non-array inputs", () => {
        expect(() => calculateForecastMetrics(null, [100])).toThrow(
            "Actual and predicted values must be arrays"
        );
    });

    // Reject empty arrays because there are no observations to score.
    it("rejects empty evaluation datasets", () => {
        expect(() => calculateForecastMetrics([], [])).toThrow(
            "No observed values available for evaluation"
        );
    });
});
