import { describe, expect, it } from "vitest";

import {
    createEvaluationWindows,
    evaluateForecastPeriod
} from "../../src/index.js";

import {
    evaluateComparisonWindow,
    evaluateForecastComparison
} from "../../experiments/forecasting/evaluateForecastComparison.js";

// Build a chronological dataset with trend and weekday effects.
function createSeries(length = 56) {
    return Array.from({ length }, (_, i) => {
        const date = new Date(Date.UTC(2024, 0, 1 + i))
            .toISOString()
            .slice(0, 10);

        return {
            date,
            dailyRevenue: 100 + i * 2 + (i % 7) * 10
        };
    });
}

const START = 35;
const END = 48;
const LAMBDA = 0.1;

// Read only the prediction values for comparison.
function values(result, modelName) {
    return result[modelName].predictions.map((row) => row.predictedRevenue);
}

describe("evaluateForecastComparison", () => {
    it("evaluates all three models on identical dates", () => {
        const series = createSeries();

        const result = evaluateForecastComparison(
            series,
            START,
            END,
            series[0].date,
            LAMBDA
        );

        expect(result.totalDays).toBe(13);
        expect(result.evaluatedDays).toBe(13);
        expect(result.coverage).toBe(1);
        expect(result.windows).toHaveLength(2);

        expect(result.windows[0].horizon).toBe(7);
        expect(result.windows[1].horizon).toBe(6);

        for (const window of result.windows) {
            for (const modelName of ["ols", "ridge", "naive"]) {
                expect(
                    window[modelName].predictions.map((row) => row.date)
                ).toEqual(window.dates);

                expect(values(window, modelName).every(Number.isFinite)).toBe(
                    true
                );
            }
        }
    });

    it("matches the existing OLS and Naive evaluation", () => {
        const series = createSeries();
        const originDate = series[0].date;

        const oldResult = evaluateForecastPeriod(
            series,
            START,
            END,
            originDate
        );

        const comparison = evaluateForecastComparison(
            series,
            START,
            END,
            originDate,
            LAMBDA
        );

        expect(comparison.ols.metrics.mae).toBeCloseTo(
            oldResult.regression.metrics.mae,
            8
        );

        expect(comparison.ols.metrics.rmse).toBeCloseTo(
            oldResult.regression.metrics.rmse,
            8
        );

        expect(comparison.naive.metrics.mae).toBeCloseTo(
            oldResult.naive.metrics.mae,
            8
        );

        expect(comparison.naive.metrics.rmse).toBeCloseTo(
            oldResult.naive.metrics.rmse,
            8
        );
    });

    it("excludes missing actual revenue without zero-filling", () => {
        const series = createSeries();

        series[36].dailyRevenue = null;
        series[43].dailyRevenue = null;

        const result = evaluateForecastComparison(
            series,
            START,
            END,
            series[0].date,
            LAMBDA
        );

        expect(result.totalDays).toBe(13);
        expect(result.evaluatedDays).toBe(11);
        expect(result.coverage).toBeCloseTo(11 / 13, 10);

        for (const modelName of ["ols", "ridge", "naive"]) {
            expect(result[modelName].metrics.evaluatedCount).toBe(11);
        }
    });

    it("does not use future actuals when making the current forecast", () => {
        const original = createSeries();
        const changed = createSeries();

        // Change values inside the first forecast window.
        changed[35].dailyRevenue = 999999;
        changed[36].dailyRevenue = -50000;

        const originDate = original[0].date;

        const first = evaluateComparisonWindow(
            createEvaluationWindows(original, START, END)[0],
            originDate,
            LAMBDA
        );

        const second = evaluateComparisonWindow(
            createEvaluationWindows(changed, START, END)[0],
            originDate,
            LAMBDA
        );

        for (const modelName of ["ols", "ridge", "naive"]) {
            expect(values(first, modelName)).toEqual(values(second, modelName));
        }
    });

    it("allows past observations from earlier windows into later fits", () => {
        const original = createSeries();
        const changed = createSeries();

        changed[35].dailyRevenue = 999999;

        const originDate = original[0].date;

        const firstRun = evaluateForecastComparison(
            original,
            START,
            END,
            originDate,
            LAMBDA
        );

        const secondRun = evaluateForecastComparison(
            changed,
            START,
            END,
            originDate,
            LAMBDA
        );

        // The first window was forecast before day 35 became known.
        expect(values(firstRun.windows[0], "ridge")).toEqual(
            values(secondRun.windows[0], "ridge")
        );

        // By the second window, day 35 is part of known history.
        expect(values(firstRun.windows[1], "ridge")).not.toEqual(
            values(secondRun.windows[1], "ridge")
        );
    });

    it("supports windows with no observed actual revenue", () => {
        const series = createSeries();

        for (let i = START; i < START + 7; i++) {
            series[i].dailyRevenue = null;
        }

        const result = evaluateForecastComparison(
            series,
            START,
            END,
            series[0].date,
            LAMBDA
        );

        expect(result.windows[0].observedCount).toBe(0);
        expect(result.windows[0].coverage).toBe(0);

        for (const modelName of ["ols", "ridge", "naive"]) {
            expect(result.windows[0][modelName].metrics).toBeNull();
            expect(
                values(result.windows[0], modelName).every(Number.isFinite)
            ).toBe(true);
        }

        expect(result.evaluatedDays).toBe(6);
    });

    it("rejects a period without any observed actuals", () => {
        const series = createSeries();

        for (let i = START; i < END; i++) {
            series[i].dailyRevenue = null;
        }

        expect(() =>
            evaluateForecastComparison(
                series,
                START,
                END,
                series[0].date,
                LAMBDA
            )
        ).toThrow();
    });

    it("rejects invalid regularization settings", () => {
        const series = createSeries();

        for (const lambda of [0, -1, NaN, Infinity]) {
            expect(() =>
                evaluateForecastComparison(
                    series,
                    START,
                    END,
                    series[0].date,
                    lambda
                )
            ).toThrow();
        }
    });

    it("returns deterministic results without mutating input data", () => {
        const series = createSeries();
        const snapshot = structuredClone(series);

        const args = [series, START, END, series[0].date, LAMBDA];

        const first = evaluateForecastComparison(...args);
        const second = evaluateForecastComparison(...args);

        expect(first).toEqual(second);
        expect(series).toEqual(snapshot);
    });
});
