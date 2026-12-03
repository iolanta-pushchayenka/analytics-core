import { describe, expect, it } from "vitest";
import { prepareDailySeries } from "../../src/forecasts/prepareDailySeries.js";

describe("prepareDailySeries", () => {
    // Add missing calendar dates without inventing revenue.
    it("fills missing dates with null revenue", () => {
        const input = [
            { date: "2014-01-03", dailyRevenue: 300 },
            { date: "2014-01-05", dailyRevenue: 200 }
        ];

        expect(prepareDailySeries(input).series).toEqual([
            {
                date: "2014-01-03",
                dailyRevenue: 300,
                hasTransactions: true
            },
            {
                date: "2014-01-04",
                dailyRevenue: null,
                hasTransactions: false
            },
            {
                date: "2014-01-05",
                dailyRevenue: 200,
                hasTransactions: true
            }
        ]);
    });

    // Handle a transition between calendar months.
    it("handles transitions between months", () => {
        const input = [
            { date: "2014-01-31", dailyRevenue: 100 },
            { date: "2014-02-02", dailyRevenue: 200 }
        ];

        const result = prepareDailySeries(input);

        expect(result.series.map((row) => row.date)).toEqual([
            "2014-01-31",
            "2014-02-01",
            "2014-02-02"
        ]);
    });

    // Include February 29 in a leap year.
    it("handles leap years", () => {
        const input = [
            { date: "2016-02-28", dailyRevenue: 100 },
            { date: "2016-03-01", dailyRevenue: 200 }
        ];

        const result = prepareDailySeries(input);

        expect(result.series.map((row) => row.date)).toEqual([
            "2016-02-28",
            "2016-02-29",
            "2016-03-01"
        ]);
    });

    // Do not change the order of the original array.
    it("does not mutate the input", () => {
        const input = [
            { date: "2014-01-05", dailyRevenue: 200 },
            { date: "2014-01-03", dailyRevenue: 100 }
        ];

        prepareDailySeries(input);

        expect(input[0].date).toBe("2014-01-05");
    });

    // Return an empty series and zero coverage statistics.
    it("returns an empty series for empty input", () => {
        expect(prepareDailySeries([])).toEqual({
            series: [],
            summary: {
                totalDays: 0,
                observedDays: 0,
                missingDays: 0,
                missingPercentage: 0
            }
        });
    });

    // Reject invalid input types.
    it("rejects non-array input", () => {
        expect(() => prepareDailySeries(null)).toThrow(
            "Daily revenue must be an array"
        );
    });

    // Reject dates that do not exist in the calendar.
    it("rejects invalid calendar dates", () => {
        expect(() =>
            prepareDailySeries([{ date: "2014-02-30", dailyRevenue: 100 }])
        ).toThrow("Invalid calendar date");
    });

    // Reject dates with an unsupported format.
    it("rejects invalid date formats", () => {
        expect(() =>
            prepareDailySeries([{ date: "03/01/2014", dailyRevenue: 100 }])
        ).toThrow("Invalid date format");
    });

    // Prevent accidental overwriting of duplicated days.
    it("rejects duplicate dates", () => {
        expect(() =>
            prepareDailySeries([
                { date: "2014-01-03", dailyRevenue: 100 },
                { date: "2014-01-03", dailyRevenue: 200 }
            ])
        ).toThrow("Duplicate date in daily revenue");
    });

    // Prevent invalid numeric values from reaching the ML model.
    it("rejects invalid revenue values", () => {
        expect(() =>
            prepareDailySeries([{ date: "2014-01-03", dailyRevenue: NaN }])
        ).toThrow("Invalid daily revenue value");
    });

    // Report the proportion of missing calendar observations.
    it("calculates calendar coverage statistics", () => {
        const input = [
            { date: "2014-01-03", dailyRevenue: 300 },
            { date: "2014-01-06", dailyRevenue: 200 }
        ];

        const result = prepareDailySeries(input);

        expect(result.summary).toEqual({
            totalDays: 4,
            observedDays: 2,
            missingDays: 2,
            missingPercentage: 50
        });
    });
});
