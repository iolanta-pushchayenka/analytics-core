import { describe, it, expect } from "vitest";
import { runSegmentation } from "../../src/segmentation/runSegmentation.js";

const mapping = {
    customerId: "Customer ID",
    orderId: "Order ID"
};

// Create a prepared purchase record.
function createRow(customerId, orderId, date, amount) {
    return {
        customerId,
        orderId,
        date,
        amount: String(amount),
        dateStatus: "valid",
        amountStatus: "valid",
        validForSales: true
    };
}

const rows = [
    createRow("C001", "O001", "2026-01-01", 100),
    createRow("C002", "O002", "2026-01-02", 120),
    createRow("C003", "O003", "2026-01-08", 500),
    createRow("C003", "O004", "2026-01-09", 600),
    createRow("C004", "O005", "2026-01-10", 700),
    createRow("C004", "O006", "2026-01-10", 800),
    createRow("C005", "O007", "2026-01-10", 2000),
    createRow("C005", "O008", "2026-01-10", 2200),
    createRow("C005", "O009", "2026-01-10", 2300)
];

describe("runSegmentation", () => {
    it("runs the complete RFM and K-means pipeline", () => {
        const result = runSegmentation(rows, mapping, { k: 3 });

        expect(result.customers).toHaveLength(5);
        expect(result.centroids).toHaveLength(3);
        expect(result.clusterSizes).toHaveLength(3);
        expect(result.featureNames).toEqual([
            "recency",
            "frequency",
            "monetary"
        ]);

        expect(result.clusterSizes.reduce((sum, size) => sum + size, 0)).toBe(
            5
        );

        expect(result.metrics.inertia).toBeGreaterThanOrEqual(0);
    });

    it("preserves original RFM values", () => {
        const result = runSegmentation(rows, mapping, { k: 3 });

        const customer = result.customers.find(
            (item) => item.customerId === "C005"
        );

        expect(customer).toMatchObject({
            recency: 0,
            frequency: 3,
            monetary: 6500
        });

        expect(customer.cluster).toBeGreaterThanOrEqual(0);
        expect(customer.cluster).toBeLessThan(3);
    });

    it("produces reproducible segmentation results", () => {
        const first = runSegmentation(rows, mapping, {
            k: 3,
            seed: 42
        });

        const second = runSegmentation(rows, mapping, {
            k: 3,
            seed: 42
        });

        expect(first).toEqual(second);
    });

    it("returns data quality information", () => {
        const result = runSegmentation(rows, mapping, { k: 3 });

        expect(result.dataQuality.totalRows).toBe(9);
        expect(result.dataQuality.eligibleRows).toBe(9);
        expect(result.dataQuality.customerCount).toBe(5);
        expect(result.dataQuality.referenceDate).toBe("2026-01-10");
    });

    it("does not mutate prepared data", () => {
        const original = structuredClone(rows);

        runSegmentation(rows, mapping, { k: 3 });

        expect(rows).toEqual(original);
    });

    it("rejects a K larger than the customer count", () => {
        expect(() => runSegmentation(rows, mapping, { k: 6 })).toThrow(
            "K must be between 2"
        );
    });

    it("builds business profiles for each cluster", () => {
        const result = runSegmentation(rows, mapping, {
            mode: "manual",
            k: 3
        });

        expect(result.profiles).toHaveLength(3);

        expect(
            result.profiles.reduce(
                (sum, profile) => sum + profile.customerCount,
                0
            )
        ).toBe(5);

        expect(
            result.profiles.reduce(
                (sum, profile) => sum + profile.percentage,
                0
            )
        ).toBeCloseTo(100, 10);

        expect(
            result.profiles.reduce(
                (sum, profile) => sum + profile.totalMonetary,
                0
            )
        ).toBeCloseTo(6500 + 1500 + 1100 + 120 + 100, 10);
    });

    it("automatically selects K using Silhouette Score", () => {
        const result = runSegmentation(rows, mapping, {
            mode: "auto",
            seed: 42
        });

        expect(result.settings.mode).toBe("auto");
        expect(result.evaluation).not.toBeNull();
        expect(result.settings.k).toBe(result.evaluation.recommendedK);

        expect(result.evaluation.evaluations.map((item) => item.k)).toEqual([
            2, 3, 4, 5
        ]);

        expect(result.profiles).toHaveLength(result.settings.k);
        expect(result.metrics.silhouetteScore).toBeGreaterThanOrEqual(-1);
        expect(result.metrics.silhouetteScore).toBeLessThanOrEqual(1);
    });

    it("supports manual cluster count selection", () => {
        const result = runSegmentation(rows, mapping, {
            mode: "manual",
            k: 2
        });

        expect(result.settings.mode).toBe("manual");
        expect(result.settings.k).toBe(2);
        expect(result.profiles).toHaveLength(2);
        expect(result.evaluation).toBeNull();
    });

    it("uses automatic mode by default", () => {
        const result = runSegmentation(rows, mapping);

        expect(result.settings.mode).toBe("auto");
        expect(result.settings.k).toBe(result.evaluation.recommendedK);
    });

    it("rejects invalid segmentation mode settings", () => {
        expect(() =>
            runSegmentation(rows, mapping, { mode: "unknown" })
        ).toThrow("Segmentation mode must be auto or manual");

        expect(() =>
            runSegmentation(rows, mapping, { mode: "manual" })
        ).toThrow("Manual K must be between 2 and 5");

        expect(() =>
            runSegmentation(rows, mapping, { mode: "auto", k: 3 })
        ).toThrow("K cannot be provided in automatic mode");
    });

    it("adds business interpretations to segment profiles", () => {
        const result = runSegmentation(rows, mapping, {
            mode: "manual",
            k: 3
        });

        expect(result.profiles).toHaveLength(3);

        for (const profile of result.profiles) {
            expect(typeof profile.label).toBe("string");
            expect(profile.label.length).toBeGreaterThan(0);

            expect(profile.description).toContain(
                "compared with the overall customer average"
            );

            expect(["low", "average", "high"]).toContain(
                profile.relativeRfm.recency
            );

            expect(["low", "average", "high"]).toContain(
                profile.relativeRfm.frequency
            );

            expect(["low", "average", "high"]).toContain(
                profile.relativeRfm.monetary
            );
        }
    });

    it("generates interpretations in automatic mode", () => {
        const result = runSegmentation(rows, mapping, {
            mode: "auto",
            seed: 42
        });

        expect(result.profiles).toHaveLength(result.settings.k);

        for (const profile of result.profiles) {
            expect(profile.label).toBeTruthy();
            expect(profile.description).toBeTruthy();
            expect(profile.relativeRfm).toBeDefined();
        }
    });

    it("generates reproducible segment interpretations", () => {
        const options = { mode: "auto", seed: 42 };

        const first = runSegmentation(rows, mapping, options);
        const second = runSegmentation(rows, mapping, options);

        expect(first.profiles).toEqual(second.profiles);
    });
});
