import { describe, expect, it } from "vitest";
import {
    buildDateFeatures,
    buildRegressionFeatures
} from "../../src/forecasts/buildRegressionFeatures.js";

describe("buildDateFeatures", () => {
    // Calculate the number of days from the common origin.
    it("calculates timeIndex correctly", () => {
        expect(buildDateFeatures("2014-01-09", "2014-01-06")).toEqual([
            3, 0, 0, 1, 0, 0, 0
        ]);
    });

    // Encode Monday as the reference category.
    it("encodes Monday with six zeros", () => {
        expect(buildDateFeatures("2014-01-06", "2014-01-06")).toEqual([
            0, 0, 0, 0, 0, 0, 0
        ]);
    });

    // Encode Sunday using the final weekday indicator.
    it("encodes Sunday correctly", () => {
        expect(buildDateFeatures("2014-01-12", "2014-01-06")).toEqual([
            6, 0, 0, 0, 0, 0, 1
        ]);
    });

    // Keep the same origin across different dataset splits.
    it("preserves the time scale across splits", () => {
        const originDate = "2014-01-06";

        const lastTrain = buildDateFeatures("2014-01-10", originDate);
        const firstValidation = buildDateFeatures("2014-01-11", originDate);

        expect(lastTrain[0]).toBe(4);
        expect(firstValidation[0]).toBe(5);
    });

    // Handle leap-day transitions using calendar days.
    it("handles leap years", () => {
        const result = buildDateFeatures("2016-03-01", "2016-02-28");

        expect(result[0]).toBe(2);
    });

    // Reject dates that cannot be parsed.
    it("rejects invalid date strings", () => {
        expect(() => buildDateFeatures("invalid", "2014-01-06")).toThrow(
            "Invalid date for regression features"
        );
    });

    // Reject dates that do not exist in the calendar.
    it("rejects nonexistent calendar dates", () => {
        expect(() => buildDateFeatures("2014-02-30", "2014-01-01")).toThrow(
            "Invalid date for regression features"
        );
    });

    // Reject unsupported date formats.
    it("rejects unsupported date formats", () => {
        expect(() => buildDateFeatures("03/01/2014", "2014-01-01")).toThrow(
            "Invalid date for regression features"
        );
    });

    // Validate the shared origin date as well.
    it("rejects an invalid origin date", () => {
        expect(() => buildDateFeatures("2014-01-03", "2014-02-30")).toThrow(
            "Invalid date for regression features"
        );
    });
});

describe("buildRegressionFeatures", () => {
    // Build a feature matrix and target vector from observed sales.
    it("creates X, y and dates correctly", () => {
        const series = [
            { date: "2014-01-06", dailyRevenue: 100, hasTransactions: true },
            { date: "2014-01-07", dailyRevenue: 150, hasTransactions: true }
        ];

        const result = buildRegressionFeatures(series, "2014-01-06");

        expect(result).toEqual({
            X: [
                [0, 0, 0, 0, 0, 0, 0],
                [1, 1, 0, 0, 0, 0, 0]
            ],
            y: [100, 150],
            dates: ["2014-01-06", "2014-01-07"]
        });
    });

    // Exclude missing targets without shifting calendar time.
    it("skips null revenue while preserving timeIndex", () => {
        const series = [
            { date: "2014-01-06", dailyRevenue: 100 },
            { date: "2014-01-07", dailyRevenue: null },
            { date: "2014-01-08", dailyRevenue: 200 }
        ];

        const result = buildRegressionFeatures(series, "2014-01-06");

        expect(result.X.map((row) => row[0])).toEqual([0, 2]);
        expect(result.y).toEqual([100, 200]);
        expect(result.dates).toEqual(["2014-01-06", "2014-01-08"]);
    });

    // Use the same origin when transforming later dates.
    it("preserves the shared origin for validation data", () => {
        const series = [{ date: "2014-01-16", dailyRevenue: 250 }];

        const result = buildRegressionFeatures(series, "2014-01-06");

        expect(result.X[0][0]).toBe(10);
    });

    // Reject invalid target values.
    it("rejects NaN revenue", () => {
        const series = [{ date: "2014-01-06", dailyRevenue: NaN }];

        expect(() => buildRegressionFeatures(series, "2014-01-06")).toThrow(
            "Invalid regression target"
        );
    });

    // Reject an invalid input collection.
    it("rejects non-array input", () => {
        expect(() => buildRegressionFeatures(null, "2014-01-06")).toThrow(
            "Time series must be an array"
        );
    });

    // Return empty arrays when there are no observed sales.
    it("handles an empty series", () => {
        expect(buildRegressionFeatures([], "2014-01-06")).toEqual({
            X: [],
            y: [],
            dates: []
        });
    });

    // Exclude all dates when none has an observed revenue value.
    it("handles a series with only missing revenue", () => {
        const series = [
            { date: "2014-01-06", dailyRevenue: null },
            { date: "2014-01-07", dailyRevenue: null }
        ];

        expect(buildRegressionFeatures(series, "2014-01-06")).toEqual({
            X: [],
            y: [],
            dates: []
        });
    });
});
