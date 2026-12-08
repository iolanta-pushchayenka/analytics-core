import { describe, expect, it } from "vitest";

import {
    runValidationGridSearch,
    selectBestLambda,
    selectValidationModel
} from "../../experiments/forecasting/runValidationGridSearch.js";

// Create a deterministic daily series with calendar effects.
function createSeries(length = 84) {
    return Array.from({ length }, (_, i) => ({
        date: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
        dailyRevenue: 200 + i * 3 + (i % 7) * 15
    }));
}

// Create a validation-only experiment configuration.
function createOptions(series = createSeries()) {
    return {
        series,
        startIndex: 49,
        endIndex: 70,
        featureOriginDate: series[0].date,
        lambdaGrid: [1, 0.01, 0.1]
    };
}

describe("Validation Grid Search", () => {
    it("evaluates every lambda on the same validation period", () => {
        const result = runValidationGridSearch(createOptions());

        expect(result.method).toBe("expanding_window_grid_search");
        expect(result.grid).toEqual([0.01, 0.1, 1]);
        expect(result.candidates).toHaveLength(3);
        expect(
            result.candidates.every(
                (candidate) => candidate.status === "success"
            )
        ).toBe(true);

        expect(result.validation.totalDays).toBe(21);
        expect(result.validation.evaluatedDays).toBe(21);
        expect(result.validation.windowCount).toBe(3);
    });

    it("chooses the smallest MAE, then RMSE, then lambda", () => {
        const candidates = [
            {
                lambda: 10,
                status: "success",
                metrics: { mae: 5, rmse: 8 }
            },
            {
                lambda: 1,
                status: "success",
                metrics: { mae: 4, rmse: 7 }
            },
            {
                lambda: 0.1,
                status: "success",
                metrics: { mae: 4, rmse: 6 }
            },
            {
                lambda: 0.01,
                status: "success",
                metrics: { mae: 4, rmse: 6 }
            }
        ];

        expect(selectBestLambda(candidates).lambda).toBe(0.01);
    });

    it("selects a model by validation error", () => {
        const selected = selectValidationModel({
            ols: { mae: 20, rmse: 25 },
            ridge: { mae: 15, rmse: 21 },
            naive: { mae: 40, rmse: 50 }
        });

        expect(selected.model).toBe("ridge");
    });

    it("prefers the simpler model when metrics tie", () => {
        const selected = selectValidationModel({
            ridge: { mae: 10, rmse: 15 },
            ols: { mae: 10, rmse: 15 },
            naive: { mae: 10, rmse: 15 }
        });

        expect(selected.model).toBe("naive");
    });

    it("does not use Test actuals to select lambda or model", () => {
        const original = createSeries();
        const changed = structuredClone(original);

        // These dates are after the end of Validation.
        for (let i = 70; i < changed.length; i++) {
            changed[i].dailyRevenue = 999999;
        }

        const first = runValidationGridSearch(createOptions(original));
        const second = runValidationGridSearch(createOptions(changed));

        expect(first).toEqual(second);
    });

    it("returns identical results after grid reordering", () => {
        const options = createOptions();

        const first = runValidationGridSearch(options);

        const second = runValidationGridSearch({
            ...options,
            lambdaGrid: [0.1, 1, 0.01]
        });

        expect(first).toEqual(second);
    });

    it("does not modify the source dataset", () => {
        const options = createOptions();
        const snapshot = structuredClone(options.series);

        runValidationGridSearch(options);

        expect(options.series).toEqual(snapshot);
    });

    it("rejects invalid grids", () => {
        const options = createOptions();

        for (const lambdaGrid of [[], [0], [-1], [NaN], [Infinity]]) {
            expect(() =>
                runValidationGridSearch({
                    ...options,
                    lambdaGrid
                })
            ).toThrow();
        }
    });

    it("rejects a selection with no successful candidates", () => {
        expect(() =>
            selectBestLambda([
                { lambda: 1, status: "failed" },
                { lambda: 10, status: "failed" }
            ])
        ).toThrow("No successful Ridge validation candidates");
    });
});
