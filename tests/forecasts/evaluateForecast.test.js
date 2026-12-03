import { describe, expect, it } from "vitest";
import {
    createForecastWindow,
    evaluateForecastWindow,
    createEvaluationWindows,
    evaluateForecastPeriod
} from "../../src/forecasts/evaluateForecast.js";

describe("createForecastWindow", () => {
    // Generate a continuous daily series for evaluation tests.
    const series = Array.from({ length: 20 }, (_, index) => {
        const date = new Date(Date.UTC(2024, 0, index + 1))
            .toISOString()
            .slice(0, 10);

        return {
            date,
            dailyRevenue: (index + 1) * 100
        };
    });

    // Separate historical observations from the next seven days.
    it("creates a seven-day forecast window", () => {
        const result = createForecastWindow(series, 6);

        expect(result.originDate).toBe("2024-01-07");
        expect(result.history).toHaveLength(7);
        expect(result.dates).toHaveLength(7);
        expect(result.actual).toHaveLength(7);

        expect(result.dates[0]).toBe("2024-01-08");
        expect(result.dates[6]).toBe("2024-01-14");
    });

    // Ensure future actual values are excluded from history.
    it("does not include future observations in history", () => {
        const result = createForecastWindow(series, 6);

        expect(result.history.at(-1).dailyRevenue).toBe(700);
        expect(result.actual[0]).toBe(800);
        expect(result.history.some((row) => row.date >= "2024-01-08")).toBe(
            false
        );
    });

    // Preserve missing actual values for later metric filtering.
    it("preserves missing future observations", () => {
        const withMissing = series.map((row) => ({ ...row }));
        withMissing[8].dailyRevenue = null;

        const result = createForecastWindow(withMissing, 6);

        expect(result.actual[1]).toBe(null);
        expect(result.dates[1]).toBe("2024-01-09");
    });

    // Accept a shorter evaluation horizon when requested.
    it("supports a custom forecast horizon", () => {
        const result = createForecastWindow(series, 6, 3);

        expect(result.dates).toHaveLength(3);
        expect(result.actual).toEqual([800, 900, 1000]);
    });

    // Reject empty time series.
    it("rejects empty series", () => {
        expect(() => createForecastWindow([], 0)).toThrow(
            "Forecast series must be a non-empty array"
        );
    });

    // Reject an invalid origin index.
    it("rejects invalid origin index", () => {
        expect(() => createForecastWindow(series, -1)).toThrow(
            "Invalid forecast origin index"
        );

        expect(() => createForecastWindow(series, 20)).toThrow(
            "Invalid forecast origin index"
        );
    });

    // Reject invalid forecast horizon values.
    it("rejects invalid horizon", () => {
        expect(() => createForecastWindow(series, 6, 0)).toThrow(
            "Invalid forecast horizon"
        );
    });

    // Reject windows extending beyond the available evaluation data.
    it("rejects insufficient future observations", () => {
        expect(() => createForecastWindow(series, 16, 7)).toThrow(
            "Not enough future days for evaluation"
        );
    });
});

describe("evaluateForecastWindow", () => {
    const originDate = "2024-01-01"; // Monday

    // Generate 35 days with a known trend and weekday effects.
    const series = Array.from({ length: 35 }, (_, index) => {
        const date = new Date(Date.UTC(2024, 0, index + 1))
            .toISOString()
            .slice(0, 10);

        const weekdayEffects = [0, 10, -5, 8, 0, 12, 4];
        const weekdayEffect = weekdayEffects[index % 7];

        return {
            date,
            dailyRevenue: 100 + 2 * index + weekdayEffect
        };
    });

    // Compare both models on exactly the same seven dates.
    it("evaluates OLS and baseline on matching dates", () => {
        const result = evaluateForecastWindow(series, 27, originDate);

        expect(result.originDate).toBe("2024-01-28");
        expect(result.horizon).toBe(7);

        expect(result.regression.predictions).toHaveLength(7);
        expect(result.naive.predictions).toHaveLength(7);

        expect(result.regression.predictions.map((row) => row.date)).toEqual(
            result.naive.predictions.map((row) => row.date)
        );

        expect(result.regression.metrics.evaluatedCount).toBe(7);
        expect(result.naive.metrics.evaluatedCount).toBe(7);
        expect(result.coverage).toBe(1);
    });

    // OLS should recover the known trend and weekday effects.
    it("produces accurate OLS predictions for synthetic data", () => {
        const result = evaluateForecastWindow(series, 27, originDate);

        expect(result.regression.metrics.mae).toBeCloseTo(0, 6);
        expect(result.regression.metrics.rmse).toBeCloseTo(0, 6);

        expect(result.naive.metrics.mae).toBeGreaterThan(0);
        expect(result.regression.metrics.mae).toBeLessThan(
            result.naive.metrics.mae
        );
    });

    // Future actual values must not affect model predictions.
    it("does not use future actual revenue during training", () => {
        const modifiedSeries = series.map((row) => ({ ...row }));

        // Change only future observations, after the forecast origin.
        for (let i = 28; i < modifiedSeries.length; i++) {
            modifiedSeries[i].dailyRevenue += 1000;
        }

        const original = evaluateForecastWindow(series, 27, originDate);

        const modified = evaluateForecastWindow(modifiedSeries, 27, originDate);

        expect(modified.regression.predictions).toEqual(
            original.regression.predictions
        );

        expect(modified.naive.predictions).toEqual(original.naive.predictions);

        // Evaluation changes because actual future revenue changed.
        expect(modified.regression.metrics.mae).toBeGreaterThan(
            original.regression.metrics.mae
        );
    });

    // Exclude missing future observations from both metric calculations.
    it("calculates coverage when future values are missing", () => {
        const withMissing = series.map((row) => ({ ...row }));

        withMissing[30].dailyRevenue = null;

        const result = evaluateForecastWindow(withMissing, 27, originDate);

        expect(result.regression.predictions).toHaveLength(7);
        expect(result.naive.predictions).toHaveLength(7);

        expect(result.regression.metrics.evaluatedCount).toBe(6);
        expect(result.naive.metrics.evaluatedCount).toBe(6);

        expect(result.coverage).toBeCloseTo(6 / 7, 6);
    });

    // Handle a forecast window with no observed actual revenue.
    it("handles a forecast window without observations", () => {
        const withMissing = series.map((row) => ({ ...row }));

        // Mark all seven future days as missing.
        for (let index = 28; index < 35; index++) {
            withMissing[index].dailyRevenue = null;
        }

        const result = evaluateForecastWindow(withMissing, 27, originDate);

        // Both models must still generate seven predictions.
        expect(result.regression.predictions).toHaveLength(7);
        expect(result.naive.predictions).toHaveLength(7);

        // Metrics cannot be calculated without observed values.
        expect(result.regression.metrics).toBeNull();
        expect(result.naive.metrics).toBeNull();

        // None of the seven forecast days can be evaluated.
        expect(result.coverage).toBe(0);
    });
});

describe("createEvaluationWindows", () => {
    // Generate 30 consecutive days for rolling evaluation.
    const series = Array.from({ length: 30 }, (_, index) => {
        const date = new Date(Date.UTC(2024, 0, index + 1))
            .toISOString()
            .slice(0, 10);

        return {
            date,
            dailyRevenue: (index + 1) * 100
        };
    });

    // Create consecutive evaluation windows of seven days.
    it("creates consecutive seven-day windows", () => {
        const windows = createEvaluationWindows(series, 7, 28);

        expect(windows).toHaveLength(3);

        expect(windows[0].dates).toHaveLength(7);
        expect(windows[1].dates).toHaveLength(7);
        expect(windows[2].dates).toHaveLength(7);

        expect(windows[0].dates[0]).toBe("2024-01-08");
        expect(windows[1].dates[0]).toBe("2024-01-15");
        expect(windows[2].dates[0]).toBe("2024-01-22");
    });

    // Include completed previous windows in the next training history.
    it("expands history for each new window", () => {
        const windows = createEvaluationWindows(series, 7, 28);

        expect(windows[0].history).toHaveLength(7);
        expect(windows[1].history).toHaveLength(14);
        expect(windows[2].history).toHaveLength(21);

        expect(windows[0].originDate).toBe("2024-01-07");
        expect(windows[1].originDate).toBe("2024-01-14");
        expect(windows[2].originDate).toBe("2024-01-21");
    });

    // Ensure every evaluation date appears in exactly one window.
    it("does not overlap forecast dates", () => {
        const windows = createEvaluationWindows(series, 7, 28);

        const allDates = windows.flatMap((window) => window.dates);

        expect(allDates).toHaveLength(21);
        expect(new Set(allDates).size).toBe(21);
    });

    // Preserve remaining days when the evaluation period is not divisible by seven.
    it("supports a partial final window", () => {
        const windows = createEvaluationWindows(series, 7, 24);

        expect(windows).toHaveLength(3);

        expect(windows.map((window) => window.dates.length)).toEqual([7, 7, 3]);

        expect(windows[2].dates).toEqual([
            "2024-01-22",
            "2024-01-23",
            "2024-01-24"
        ]);
    });

    // Keep future observations outside the history of the same window.
    it("does not include current window actuals in its history", () => {
        const windows = createEvaluationWindows(series, 7, 28);

        for (const window of windows) {
            const lastHistoryDate = window.history.at(-1).date;
            const firstForecastDate = window.dates[0];

            expect(lastHistoryDate < firstForecastDate).toBe(true);
        }
    });

    // Reject invalid evaluation boundaries.
    it("rejects invalid evaluation periods", () => {
        expect(() => createEvaluationWindows(series, 0, 14)).toThrow(
            "Invalid evaluation period"
        );

        expect(() => createEvaluationWindows(series, 14, 14)).toThrow(
            "Invalid evaluation period"
        );

        expect(() => createEvaluationWindows(series, 7, 31)).toThrow(
            "Invalid evaluation period"
        );
    });

    // Require a positive integer forecast horizon.
    it("rejects invalid forecast horizons", () => {
        expect(() => createEvaluationWindows(series, 7, 28, 0)).toThrow(
            "Invalid forecast horizon"
        );

        expect(() => createEvaluationWindows(series, 7, 28, 2.5)).toThrow(
            "Invalid forecast horizon"
        );
    });
});

/**
 * Evaluate OLS and naïve baseline over an entire time period.
 * Uses expanding, non-overlapping forecast windows.
 */
export function evaluateForecastPeriod(
    series,
    startIndex,
    endIndex,
    featureOriginDate,
    horizon = 7
) {
    // Split the evaluation period into consecutive windows.
    const windows = createEvaluationWindows(
        series,
        startIndex,
        endIndex,
        horizon
    );

    const allActual = [];
    const allRegressionPredicted = [];
    const allNaivePredicted = [];
    const windowResults = [];

    let nextStart = startIndex;

    for (const window of windows) {
        const windowHorizon = window.dates.length;

        // Train and evaluate both models at the current forecast origin.
        const result = evaluateForecastWindow(
            series,
            nextStart - 1,
            featureOriginDate,
            windowHorizon
        );

        // Collect actual revenue and corresponding predictions.
        allActual.push(...window.actual);

        allRegressionPredicted.push(
            ...result.regression.predictions.map((row) => row.predictedRevenue)
        );

        allNaivePredicted.push(
            ...result.naive.predictions.map((row) => row.predictedRevenue)
        );

        windowResults.push(result);

        // Advance to the next non-overlapping forecast window.
        nextStart += windowHorizon;
    }

    // Calculate metrics across all evaluated dates.
    const regressionMetrics = calculateForecastMetrics(
        allActual,
        allRegressionPredicted
    );

    const naiveMetrics = calculateForecastMetrics(allActual, allNaivePredicted);

    const totalDays = allActual.length;
    const evaluatedDays = regressionMetrics.evaluatedCount;

    return {
        startDate: windows[0].dates[0],
        endDate: windows.at(-1).dates.at(-1),
        horizon,
        totalDays,
        evaluatedDays,
        coverage: evaluatedDays / totalDays,
        windows: windowResults,
        regression: {
            metrics: regressionMetrics
        },
        naive: {
            metrics: naiveMetrics
        }
    };
}

describe("evaluateForecastPeriod", () => {
    const originDate = "2024-01-01"; // Monday

    // Generate 70 days with a known linear trend and weekday effects.
    const series = Array.from({ length: 70 }, (_, index) => {
        const date = new Date(Date.UTC(2024, 0, index + 1))
            .toISOString()
            .slice(0, 10);

        const weekdayEffects = [0, 10, -5, 8, 0, 12, 4];

        return {
            date,
            dailyRevenue: 100 + 2 * index + weekdayEffects[index % 7]
        };
    });

    // Evaluate consecutive windows over the entire period.
    it("evaluates multiple forecast windows", () => {
        const result = evaluateForecastPeriod(series, 35, 56, originDate);

        expect(result.startDate).toBe("2024-02-05");
        expect(result.endDate).toBe("2024-02-25");

        expect(result.totalDays).toBe(21);
        expect(result.evaluatedDays).toBe(21);
        expect(result.windows).toHaveLength(3);

        expect(result.coverage).toBe(1);
    });

    // OLS should fit the known linear relationship.
    it("calculates accurate aggregated metrics", () => {
        const result = evaluateForecastPeriod(series, 35, 56, originDate);

        expect(result.regression.metrics.mae).toBeCloseTo(0, 6);
        expect(result.regression.metrics.rmse).toBeCloseTo(0, 6);

        expect(result.naive.metrics.mae).toBeGreaterThan(0);
        expect(result.naive.metrics.rmse).toBeGreaterThan(0);

        expect(result.regression.metrics.evaluatedCount).toBe(21);
        expect(result.naive.metrics.evaluatedCount).toBe(21);
    });

    // Include a shorter final window when necessary.
    it("supports a partial final evaluation window", () => {
        const result = evaluateForecastPeriod(series, 35, 52, originDate);

        expect(result.windows).toHaveLength(3);

        expect(result.windows.map((window) => window.horizon)).toEqual([
            7, 7, 3
        ]);

        expect(result.totalDays).toBe(17);
        expect(result.endDate).toBe("2024-02-21");
    });

    // Exclude missing targets from MAE, RMSE, and coverage.
    it("calculates coverage for missing observations", () => {
        const withMissing = series.map((row) => ({ ...row }));

        withMissing[38].dailyRevenue = null;
        withMissing[45].dailyRevenue = null;
        withMissing[51].dailyRevenue = null;

        const result = evaluateForecastPeriod(withMissing, 35, 52, originDate);

        expect(result.totalDays).toBe(17);
        expect(result.evaluatedDays).toBe(14);
        expect(result.coverage).toBeCloseTo(14 / 17, 6);

        expect(result.regression.metrics.evaluatedCount).toBe(14);
        expect(result.naive.metrics.evaluatedCount).toBe(14);
    });

    // Changing future targets must not change earlier predictions.
    it("prevents future data leakage between windows", () => {
        const modified = series.map((row) => ({ ...row }));

        // Change revenue only in the second evaluation window.
        for (let index = 42; index < 49; index++) {
            modified[index].dailyRevenue += 1000;
        }

        const originalResult = evaluateForecastPeriod(
            series,
            35,
            56,
            originDate
        );

        const modifiedResult = evaluateForecastPeriod(
            modified,
            35,
            56,
            originDate
        );

        // First-window predictions must stay unchanged.
        expect(modifiedResult.windows[0].regression.predictions).toEqual(
            originalResult.windows[0].regression.predictions
        );

        expect(modifiedResult.windows[0].naive.predictions).toEqual(
            originalResult.windows[0].naive.predictions
        );

        // Changes to the second week's actuals are available
        // when training for the third window.
        expect(modifiedResult.windows[2].regression.predictions).not.toEqual(
            originalResult.windows[2].regression.predictions
        );
    });

    // Keep period metrics valid when one forecast window has no observations.
    it("aggregates metrics when an evaluation window is empty", () => {
        const withMissing = series.map((row) => ({ ...row }));

        // Remove observations from the second evaluation window.
        for (let index = 42; index < 49; index++) {
            withMissing[index].dailyRevenue = null;
        }

        const result = evaluateForecastPeriod(withMissing, 35, 56, originDate);

        expect(result.windows).toHaveLength(3);

        // The middle window has no actual values to evaluate.
        expect(result.windows[1].coverage).toBe(0);
        expect(result.windows[1].regression.metrics).toBeNull();
        expect(result.windows[1].naive.metrics).toBeNull();

        // Other windows still contribute to the overall metrics.
        expect(result.totalDays).toBe(21);
        expect(result.evaluatedDays).toBe(14);
        expect(result.coverage).toBeCloseTo(14 / 21, 6);

        expect(result.regression.metrics.evaluatedCount).toBe(14);
        expect(result.naive.metrics.evaluatedCount).toBe(14);

        expect(Number.isFinite(result.regression.metrics.mae)).toBe(true);
        expect(Number.isFinite(result.naive.metrics.mae)).toBe(true);
    });
});
