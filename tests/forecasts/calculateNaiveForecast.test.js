import { describe, expect, it } from "vitest";
import { calculateNaiveForecast } from "../../src/forecasts/calculateNaiveForecast.js";

describe("calculateNaiveForecast", () => {
    // Repeat the last observed revenue for every forecast date.
    it("uses the last observed revenue", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: 800 },
            { date: "2024-01-02", dailyRevenue: 950 },
            { date: "2024-01-03", dailyRevenue: 1100 }
        ];

        const dates = ["2024-01-04", "2024-01-05"];

        expect(calculateNaiveForecast(history, dates)).toEqual([
            { date: "2024-01-04", predictedRevenue: 1100 },
            { date: "2024-01-05", predictedRevenue: 1100 }
        ]);
    });

    // Skip missing values at the end of the history.
    it("ignores missing revenue values", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: 800 },
            { date: "2024-01-02", dailyRevenue: 950 },
            { date: "2024-01-03", dailyRevenue: null }
        ];

        const result = calculateNaiveForecast(history, ["2024-01-04"]);

        expect(result[0].predictedRevenue).toBe(950);
    });

    // Treat zero revenue as a valid observation.
    it("accepts zero revenue", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: 800 },
            { date: "2024-01-02", dailyRevenue: 0 }
        ];

        const result = calculateNaiveForecast(history, ["2024-01-03"]);

        expect(result[0].predictedRevenue).toBe(0);
    });

    // Preserve negative net revenue when returns exceed sales.
    it("accepts negative revenue", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: 500 },
            { date: "2024-01-02", dailyRevenue: -100 }
        ];

        const result = calculateNaiveForecast(history, ["2024-01-03"]);

        expect(result[0].predictedRevenue).toBe(-100);
    });

    // Reject empty historical datasets.
    it("rejects empty history", () => {
        expect(() => calculateNaiveForecast([], ["2024-01-03"])).toThrow(
            "Forecast history must be a non-empty array"
        );
    });

    // Reject history without any observed revenue.
    it("rejects history with only missing values", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: null },
            { date: "2024-01-02", dailyRevenue: null }
        ];

        expect(() => calculateNaiveForecast(history, ["2024-01-03"])).toThrow(
            "No observed revenue available"
        );
    });

    // Reject an invalid observed revenue value.
    it("rejects non-finite observed revenue", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: 500 },
            { date: "2024-01-02", dailyRevenue: Infinity }
        ];

        expect(() => calculateNaiveForecast(history, ["2024-01-03"])).toThrow(
            "Invalid observed revenue"
        );
    });

    // Require forecast dates to be an array.
    it("rejects invalid forecast dates", () => {
        const history = [{ date: "2024-01-01", dailyRevenue: 500 }];

        expect(() => calculateNaiveForecast(history, "2024-01-02")).toThrow(
            "Forecast dates must be an array"
        );
    });

    // Reject historical observations in the wrong order.
    it("rejects unsorted history", () => {
        const history = [
            { date: "2024-01-03", dailyRevenue: 1100 },
            { date: "2024-01-01", dailyRevenue: 800 }
        ];

        expect(() => calculateNaiveForecast(history, ["2024-01-04"])).toThrow(
            "Forecast history must be sorted by date"
        );
    });

    // Reject duplicate dates in the historical series.
    it("rejects duplicate history dates", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: 800 },
            { date: "2024-01-01", dailyRevenue: 950 }
        ];

        expect(() => calculateNaiveForecast(history, ["2024-01-02"])).toThrow(
            "Forecast history must be sorted by date"
        );
    });

    // Prevent using future observations to predict the past.
    it("rejects forecast dates inside historical period", () => {
        const history = [
            { date: "2024-01-01", dailyRevenue: 800 },
            { date: "2024-01-05", dailyRevenue: 1500 }
        ];

        expect(() => calculateNaiveForecast(history, ["2024-01-04"])).toThrow(
            "Forecast dates must be after history"
        );
    });

    // Reject forecast dates that are not in chronological order.
    it("rejects unsorted forecast dates", () => {
        const history = [{ date: "2024-01-01", dailyRevenue: 800 }];

        const dates = ["2024-01-04", "2024-01-03"];

        expect(() => calculateNaiveForecast(history, dates)).toThrow(
            "Forecast dates must be sorted by date"
        );
    });

    // Reject duplicate forecast dates.
    it("rejects duplicate forecast dates", () => {
        const history = [{ date: "2024-01-01", dailyRevenue: 800 }];

        const dates = ["2024-01-02", "2024-01-02"];

        expect(() => calculateNaiveForecast(history, dates)).toThrow(
            "Forecast dates must be sorted by date"
        );
    });

    // Reject impossible calendar dates in the history.
    it("rejects invalid calendar dates", () => {
        const history = [{ date: "2024-02-30", dailyRevenue: 800 }];

        expect(() => calculateNaiveForecast(history, ["2024-03-01"])).toThrow();
    });
});
