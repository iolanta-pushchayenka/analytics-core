import { describe, it, expect } from "vitest";
import { evaluateClusterCounts } from "../../src/segmentation/evaluateClusterCounts.js";

const customers = [
    { customerId: "C001", features: [0, 0, 0] },
    { customerId: "C002", features: [0.1, 0.1, 0.1] },
    { customerId: "C003", features: [0.2, 0.2, 0.2] },
    { customerId: "C004", features: [5, 5, 5] },
    { customerId: "C005", features: [5.1, 5.1, 5.1] },
    { customerId: "C006", features: [5.2, 5.2, 5.2] },
    { customerId: "C007", features: [10, 10, 10] },
    { customerId: "C008", features: [10.1, 10.1, 10.1] },
    { customerId: "C009", features: [10.2, 10.2, 10.2] }
];

describe("evaluateClusterCounts", () => {
    it("evaluates the requested K values", () => {
        const result = evaluateClusterCounts(customers, {
            kValues: [2, 3, 4]
        });

        expect(result.evaluations.map((item) => item.k)).toEqual([2, 3, 4]);

        for (const item of result.evaluations) {
            expect(item.silhouetteScore).toBeGreaterThanOrEqual(-1);
            expect(item.silhouetteScore).toBeLessThanOrEqual(1);
            expect(item.inertia).toBeGreaterThanOrEqual(0);
        }
    });

    it("recommends three clusters for clearly separated groups", () => {
        const result = evaluateClusterCounts(customers, {
            kValues: [2, 3, 4],
            seed: 42
        });

        expect(result.recommendedK).toBe(3);
    });

    it("calculates cluster sizes correctly", () => {
        const result = evaluateClusterCounts(customers, {
            kValues: [2, 3]
        });

        for (const item of result.evaluations) {
            const total = item.clusterSizes.reduce(
                (sum, size) => sum + size,
                0
            );

            expect(total).toBe(customers.length);
            expect(item.clusterSizes).toHaveLength(item.k);
            expect(item.minClusterSize).toBe(Math.min(...item.clusterSizes));
            expect(item.minClusterPercentage).toBeCloseTo(
                (item.minClusterSize / customers.length) * 100,
                10
            );
        }
    });

    it("selects the highest score among converged candidates", () => {
        const result = evaluateClusterCounts(customers, {
            kValues: [2, 3, 4]
        });

        const converged = result.evaluations.filter((item) => item.converged);

        expect(converged.length).toBeGreaterThan(0);

        const highestScore = Math.max(
            ...converged.map((item) => item.silhouetteScore)
        );

        expect(result.recommendation.silhouetteScore).toBeCloseTo(
            highestScore,
            10
        );
    });

    it("produces reproducible results", () => {
        const options = { kValues: [2, 3, 4], seed: 42 };

        const first = evaluateClusterCounts(customers, options);
        const second = evaluateClusterCounts(customers, options);

        expect(first).toEqual(second);
    });

    it("does not mutate customer data", () => {
        const original = structuredClone(customers);

        evaluateClusterCounts(customers, {
            kValues: [2, 3]
        });

        expect(customers).toEqual(original);
    });

    it("rejects invalid and duplicate K values", () => {
        expect(() =>
            evaluateClusterCounts(customers, {
                kValues: [1, 2]
            })
        ).toThrow("Invalid K values");

        expect(() =>
            evaluateClusterCounts(customers, {
                kValues: [2, 2]
            })
        ).toThrow("Invalid K values");

        expect(() =>
            evaluateClusterCounts(customers, {
                kValues: [2, 10]
            })
        ).toThrow("Invalid K values");
    });

    it("rejects insufficient customers", () => {
        expect(() => evaluateClusterCounts([])).toThrow(
            "At least two standardized customers are required"
        );
    });
});
