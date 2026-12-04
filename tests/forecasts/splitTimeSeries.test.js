import { describe, expect, it } from "vitest";
import { splitTimeSeries } from "../../src/forecasts/splitTimeSeries.js";

describe("splitTimeSeries", () => {
    // Split 100 chronological days into 70/15/15.
    it("splits data into train, validation and test", () => {
        const series = Array.from({ length: 100 }, (_, index) => ({
            date: new Date(Date.UTC(2020, 0, index + 1))
                .toISOString()
                .slice(0, 10),
            dailyRevenue: index + 1,
            hasTransactions: true
        }));

        const result = splitTimeSeries(series);

        expect(result.train).toHaveLength(70);
        expect(result.validation).toHaveLength(15);
        expect(result.test).toHaveLength(15);
    });

    // Preserve chronological ordering across the three subsets.
    it("keeps the original order without overlapping records", () => {
        const series = Array.from({ length: 100 }, (_, index) => ({
            date: new Date(Date.UTC(2020, 0, index + 1))
                .toISOString()
                .slice(0, 10),
            dailyRevenue: index + 1,
            hasTransactions: true
        }));

        const result = splitTimeSeries(series);

        expect(result.train.at(-1).date).toBe("2020-03-10");
        expect(result.validation[0].date).toBe("2020-03-11");
        expect(result.test[0].date).toBe("2020-03-26");
    });

    // Preserve missing observations instead of replacing their revenue.
    it("keeps missing calendar observations", () => {
        const series = Array.from({ length: 100 }, (_, index) => ({
            date: new Date(Date.UTC(2020, 0, index + 1))
                .toISOString()
                .slice(0, 10),
            dailyRevenue: index === 10 ? null : index + 1,
            hasTransactions: index !== 10
        }));

        const result = splitTimeSeries(series);

        expect(result.train[10].dailyRevenue).toBeNull();
        expect(result.train[10].hasTransactions).toBe(false);
    });

    // Reject invalid input.
    it("rejects non-array input", () => {
        expect(() => splitTimeSeries(null)).toThrow(
            "Time series must be an array"
        );
    });

    // Reject empty data.
    it("rejects empty series", () => {
        expect(() => splitTimeSeries([])).toThrow(
            "Time series cannot be empty"
        );
    });

    // Reject an unsorted time series.
    it("rejects dates in the wrong order", () => {
        const series = [
            { date: "2020-01-03", dailyRevenue: 300 },
            { date: "2020-01-01", dailyRevenue: 100 },
            { date: "2020-01-02", dailyRevenue: 200 }
        ];

        expect(() => splitTimeSeries(series)).toThrow(
            "Time series must be sorted chronologically without duplicate dates"
        );
    });

    // Reject duplicate calendar dates.
    it("rejects duplicate dates", () => {
        const series = [
            { date: "2020-01-01", dailyRevenue: 100 },
            { date: "2020-01-01", dailyRevenue: 200 }
        ];

        expect(() => splitTimeSeries(series)).toThrow(
            "Time series must be sorted chronologically without duplicate dates"
        );
    });

    // Reject datasets too short for a 7-day forecast evaluation.
    it("rejects a time series with insufficient days", () => {
        const series = Array.from({ length: 30 }, (_, index) => ({
            date: new Date(Date.UTC(2020, 0, index + 1))
                .toISOString()
                .slice(0, 10),
            dailyRevenue: index + 1,
            hasTransactions: true
        }));

        expect(() => splitTimeSeries(series)).toThrow(
            "Time series is too short for a 7-day forecast evaluation"
        );
    });

    // Accept the minimum calendar length for 70/15/15 splitting.
    it("accepts 47 calendar days", () => {
        const series = Array.from({ length: 47 }, (_, index) => ({
            date: new Date(Date.UTC(2020, 0, index + 1))
                .toISOString()
                .slice(0, 10),
            dailyRevenue: index + 1,
            hasTransactions: true
        }));

        const result = splitTimeSeries(series);

        expect(result.train).toHaveLength(32);
        expect(result.validation).toHaveLength(7);
        expect(result.test).toHaveLength(8);
    });
});
