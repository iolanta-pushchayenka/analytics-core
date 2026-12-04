import { describe, expect, it } from "vitest";
import { runForecast } from "../../src/forecasts/runForecast.js";

describe("runForecast integration", () => {
    const startTimestamp = Date.UTC(2024, 0, 1);

    // Generate a valid ISO date from the calendar index.
    const getDate = (index) =>
        new Date(startTimestamp + index * 86400000).toISOString().slice(0, 10);

    // Generate 70 days of synthetic sales with a known relationship.
    // Two transactions per observed day test daily aggregation.
    const rows = Array.from({ length: 70 }, (_, index) => {
        // Leave two calendar days without transactions.
        if (index === 56 || index === 65) {
            return [];
        }

        const dailyRevenue =
            100 + 2 * index + [0, 10, -5, 8, 0, 12, 4][index % 7];

        return [
            { date: getDate(index), amount: "40.25" },
            {
                date: getDate(index),
                amount: (dailyRevenue - 40.25).toFixed(2)
            }
        ];
    }).flat();

    // Run the real pipeline from transactions to future predictions.
    it("runs the complete forecasting pipeline", () => {
        const result = runForecast(rows);

        // Verify calendar preparation and missing-day handling.
        expect(result.dataQuality.totalDays).toBe(70);
        expect(result.dataQuality.observedDays).toBe(68);
        expect(result.dataQuality.missingDays).toBe(2);

        // Verify chronological splitting covers all 70 days.
        expect(
            result.split.trainDays +
                result.split.validationDays +
                result.split.testDays
        ).toBe(70);

        // Verify that both evaluation periods return valid metrics.
        for (const period of [
            result.evaluation.validation,
            result.evaluation.test
        ]) {
            expect(Number.isFinite(period.regression.metrics.mae)).toBe(true);

            expect(Number.isFinite(period.naive.metrics.mae)).toBe(true);

            expect(period.coverage).toBeGreaterThan(0);
            expect(period.coverage).toBeLessThan(1);
        }

        // OLS should recover the synthetic linear relationship.
        expect(result.evaluation.validation.regression.metrics.mae).toBeCloseTo(
            0,
            6
        );

        expect(result.evaluation.test.regression.metrics.mae).toBeCloseTo(0, 6);

        // Verify the final seven-day forecast.
        expect(result.finalForecast.horizon).toBe(7);
        expect(result.finalForecast.regression).toHaveLength(7);
        expect(result.finalForecast.naive).toHaveLength(7);

        expect(result.finalForecast.regression[0].date).toBe(getDate(70));

        expect(result.finalForecast.regression[6].date).toBe(getDate(76));
    });

    // Reject invalid input before executing the forecasting pipeline.
    it("rejects empty sales data", () => {
        expect(() => runForecast([])).toThrow(
            "Forecast data must be a non-empty array"
        );
    });
});
