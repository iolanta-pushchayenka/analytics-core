import { describe, expect, it, vi, beforeEach } from "vitest";
import {
    prepareForecastData,
    splitForecastData,
    evaluateForecastSplits,
    generateFinalForecast,
    runForecast
} from "../../src/forecasts/runForecast.js";
import { calculateDailyRevenue } from "../../src/forecasts/calculateDailyRevenue.js";
import { prepareDailySeries } from "../../src/forecasts/prepareDailySeries.js";
import { splitTimeSeries } from "../../src/forecasts/splitTimeSeries.js";
import { evaluateForecastPeriod } from "../../src/forecasts/evaluateForecast.js";

vi.mock("../../src/forecasts/calculateDailyRevenue.js", () => ({
    calculateDailyRevenue: vi.fn()
}));

vi.mock("../../src/forecasts/prepareDailySeries.js", () => ({
    prepareDailySeries: vi.fn()
}));

vi.mock("../../src/forecasts/splitTimeSeries.js", () => ({
    splitTimeSeries: vi.fn()
}));

vi.mock("../../src/forecasts/evaluateForecast.js", () => ({
    evaluateForecastPeriod: vi.fn()
}));

describe("prepareForecastData", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // Reject empty input before running the forecasting pipeline.
    it("rejects empty prepared data", () => {
        expect(() => prepareForecastData([])).toThrow(
            "Forecast data must be a non-empty array"
        );

        expect(calculateDailyRevenue).not.toHaveBeenCalled();
    });

    // Reject input that is not an array.
    it("rejects invalid prepared data", () => {
        expect(() => prepareForecastData(null)).toThrow(
            "Forecast data must be a non-empty array"
        );
    });

    // Connect daily aggregation with calendar preparation.
    it("returns a continuous series and its summary", () => {
        const preparedRows = [{ id: 1 }, { id: 2 }];

        const dailyRevenue = [
            { date: "2024-01-01", dailyRevenue: 100 },
            { date: "2024-01-03", dailyRevenue: 200 }
        ];

        const series = [
            { date: "2024-01-01", dailyRevenue: 100, hasTransactions: true },
            { date: "2024-01-02", dailyRevenue: null, hasTransactions: false },
            { date: "2024-01-03", dailyRevenue: 200, hasTransactions: true }
        ];

        const summary = {
            totalDays: 3,
            observedDays: 2,
            missingDays: 1,
            missingPercentage: 100 / 3
        };

        calculateDailyRevenue.mockReturnValue(dailyRevenue);
        prepareDailySeries.mockReturnValue({ series, summary });

        const result = prepareForecastData(preparedRows);

        expect(calculateDailyRevenue).toHaveBeenCalledWith(preparedRows);

        expect(prepareDailySeries).toHaveBeenCalledWith(dailyRevenue);

        expect(result).toEqual({ series, summary });
    });
});

describe("splitForecastData", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // Pass the prepared calendar series to the splitting function.
    it("calls splitTimeSeries with the provided series", () => {
        const series = [
            { date: "2024-01-01", dailyRevenue: 100 },
            { date: "2024-01-02", dailyRevenue: 200 }
        ];

        splitTimeSeries.mockReturnValue({
            train: [series[0]],
            validation: [],
            test: [series[1]]
        });

        splitForecastData(series);

        expect(splitTimeSeries).toHaveBeenCalledOnce();
        expect(splitTimeSeries).toHaveBeenCalledWith(series);
    });

    // Return the chronological split produced by splitTimeSeries.
    it("returns train, validation and test datasets", () => {
        const split = {
            train: [{ date: "2024-01-01", dailyRevenue: 100 }],
            validation: [{ date: "2024-01-02", dailyRevenue: 200 }],
            test: [{ date: "2024-01-03", dailyRevenue: 300 }]
        };

        splitTimeSeries.mockReturnValue(split);

        const result = splitForecastData([
            ...split.train,
            ...split.validation,
            ...split.test
        ]);

        expect(result).toEqual(split);
        expect(result.train).toHaveLength(1);
        expect(result.validation).toHaveLength(1);
        expect(result.test).toHaveLength(1);
    });

    // Propagate validation errors from the existing splitting module.
    it("propagates errors from splitTimeSeries", () => {
        splitTimeSeries.mockImplementation(() => {
            throw new Error("Insufficient time series length");
        });

        expect(() => splitForecastData([])).toThrow(
            "Insufficient time series length"
        );
    });

    describe("evaluateForecastSplits", () => {
        beforeEach(() => {
            vi.resetAllMocks();
        });

        const series = Array.from({ length: 100 }, (_, index) => ({
            date: `day-${index}`,
            dailyRevenue: index * 10
        }));

        const split = {
            train: series.slice(0, 70),
            validation: series.slice(70, 85),
            test: series.slice(85, 100)
        };

        const featureOriginDate = "2024-01-01";

        // Evaluate validation and test using the correct boundaries.
        it("uses correct validation and test indices", () => {
            evaluateForecastPeriod
                .mockReturnValueOnce({ period: "validation" })
                .mockReturnValueOnce({ period: "test" });

            const result = evaluateForecastSplits(
                series,
                split,
                featureOriginDate
            );

            expect(evaluateForecastPeriod).toHaveBeenCalledTimes(2);

            expect(evaluateForecastPeriod).toHaveBeenNthCalledWith(
                1,
                series,
                70,
                85,
                featureOriginDate
            );

            expect(evaluateForecastPeriod).toHaveBeenNthCalledWith(
                2,
                series,
                85,
                100,
                featureOriginDate
            );

            expect(result).toEqual({
                validation: { period: "validation" },
                test: { period: "test" }
            });
        });

        // Reject invalid split structures.
        it("rejects invalid forecast splits", () => {
            expect(() =>
                evaluateForecastSplits(series, null, featureOriginDate)
            ).toThrow("Invalid forecast split");

            expect(() =>
                evaluateForecastSplits(
                    series,
                    { train: [], validation: [], test: [] },
                    featureOriginDate
                )
            ).toThrow("Invalid forecast split boundaries");

            expect(evaluateForecastPeriod).not.toHaveBeenCalled();
        });

        // Reject splits that do not cover the complete series.
        it("rejects inconsistent split boundaries", () => {
            const invalidSplit = {
                train: series.slice(0, 70),
                validation: series.slice(70, 85),
                test: series.slice(85, 95)
            };

            expect(() =>
                evaluateForecastSplits(series, invalidSplit, featureOriginDate)
            ).toThrow("Invalid forecast split boundaries");

            expect(evaluateForecastPeriod).not.toHaveBeenCalled();
        });
    });
});

describe("generateFinalForecast", () => {
    const originDate = "2024-01-01"; // Monday

    // Generate 35 days with a known trend and weekday effects.
    const series = Array.from({ length: 35 }, (_, index) => {
        const date = new Date(Date.UTC(2024, 0, index + 1))
            .toISOString()
            .slice(0, 10);

        const weekdayEffects = [0, 10, -5, 8, 0, 12, 4];

        return {
            date,
            dailyRevenue: 100 + 2 * index + weekdayEffects[index % 7]
        };
    });

    // Generate forecasts for exactly seven future calendar days.
    it("generates seven future dates", () => {
        const result = generateFinalForecast(series, originDate);

        expect(result.horizon).toBe(7);
        expect(result.regression).toHaveLength(7);
        expect(result.naive).toHaveLength(7);

        expect(result.regression[0].date).toBe("2024-02-05");
        expect(result.regression[6].date).toBe("2024-02-11");

        expect(result.regression.map((row) => row.date)).toEqual(
            result.naive.map((row) => row.date)
        );
    });

    // Recover the known relationship and predict future revenue.
    it("produces accurate regression forecasts", () => {
        const result = generateFinalForecast(series, originDate);

        expect(result.model.intercept).toBeCloseTo(100, 6);
        expect(result.model.coefficients[0]).toBeCloseTo(2, 6);

        // Monday, timeIndex = 35, weekday effect = 0.
        expect(result.regression[0].predictedRevenue).toBeCloseTo(170, 6);

        // Tuesday, timeIndex = 36, weekday effect = 10.
        expect(result.regression[1].predictedRevenue).toBeCloseTo(182, 6);
    });

    // Use the last observed revenue for every naïve prediction.
    it("uses the last observed value for the baseline", () => {
        const result = generateFinalForecast(series, originDate);

        const lastRevenue = series.at(-1).dailyRevenue;

        expect(
            result.naive.every((row) => row.predictedRevenue === lastRevenue)
        ).toBe(true);
    });

    // Skip missing revenue at the end without inventing zero sales.
    it("handles missing revenue on the last calendar day", () => {
        const withMissing = series.map((row) => ({ ...row }));
        withMissing[34].dailyRevenue = null;

        const result = generateFinalForecast(withMissing, originDate);

        const lastObservedRevenue = withMissing[33].dailyRevenue;

        expect(result.naive[0].predictedRevenue).toBe(lastObservedRevenue);

        // The forecast starts after the last calendar day,
        // not after the last observed transaction.
        expect(result.regression[0].date).toBe("2024-02-05");
    });

    // Reject empty data before attempting model training.
    it("rejects empty historical series", () => {
        expect(() => generateFinalForecast([], originDate)).toThrow(
            "Forecast series must be a non-empty array"
        );
    });
});

describe("runForecast", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    // Run all forecasting stages and return their combined results.
    it("runs the complete forecasting pipeline", () => {
        const preparedRows = [{ id: 1 }, { id: 2 }];

        const series = Array.from({ length: 35 }, (_, index) => {
            const date = new Date(Date.UTC(2024, 0, index + 1))
                .toISOString()
                .slice(0, 10);

            return {
                date,
                dailyRevenue:
                    100 + 2 * index + [0, 10, -5, 8, 0, 12, 4][index % 7]
            };
        });

        const summary = {
            totalDays: 3,
            observedDays: 3,
            missingDays: 0,
            missingPercentage: 0
        };

        const split = {
            train: series.slice(0, 25),
            validation: series.slice(25, 30),
            test: series.slice(30, 35)
        };

        const evaluation = {
            validation: { regression: { metrics: { mae: 10 } } },
            test: { regression: { metrics: { mae: 15 } } }
        };

        const finalForecast = {
            horizon: 7,
            regression: [],
            naive: []
        };

        calculateDailyRevenue.mockReturnValue([]);
        prepareDailySeries.mockReturnValue({ series, summary });
        splitTimeSeries.mockReturnValue(split);

        evaluateForecastPeriod
            .mockReturnValueOnce(evaluation.validation)
            .mockReturnValueOnce(evaluation.test);

        const result = runForecast(preparedRows);

        expect(calculateDailyRevenue).toHaveBeenCalledWith(preparedRows);

        expect(splitTimeSeries).toHaveBeenCalledWith(series);

        expect(evaluateForecastPeriod).toHaveBeenNthCalledWith(
            1,
            series,
            25,
            30,
            "2024-01-01"
        );

        expect(evaluateForecastPeriod).toHaveBeenNthCalledWith(
            2,
            series,
            30,
            35,
            "2024-01-01"
        );

        expect(result.dataQuality).toEqual(summary);

        expect(result.split).toEqual({
            trainDays: 25,
            validationDays: 5,
            testDays: 5
        });

        expect(result.evaluation).toEqual(evaluation);
        expect(result.finalForecast.horizon).toBe(7);
        expect(result.finalForecast.regression).toHaveLength(7);
        expect(result.finalForecast.naive).toHaveLength(7);
    });

    // Stop the pipeline when data preparation fails.
    it("propagates data preparation errors", () => {
        expect(() => runForecast([])).toThrow(
            "Forecast data must be a non-empty array"
        );

        expect(splitTimeSeries).not.toHaveBeenCalled();
        expect(evaluateForecastPeriod).not.toHaveBeenCalled();
    });

    // Stop evaluation when chronological splitting fails.
    it("propagates time series splitting errors", () => {
        calculateDailyRevenue.mockReturnValue([]);
        prepareDailySeries.mockReturnValue({
            series: [{ date: "2024-01-01", dailyRevenue: 100 }],
            summary: {}
        });

        splitTimeSeries.mockImplementation(() => {
            throw new Error("Insufficient time series length");
        });

        expect(() => runForecast([{ id: 1 }])).toThrow(
            "Insufficient time series length"
        );

        expect(evaluateForecastPeriod).not.toHaveBeenCalled();
    });
});
