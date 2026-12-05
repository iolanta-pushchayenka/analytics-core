import { describe, it, expect } from "vitest";
import { runKmeans } from "../../src/segmentation/runKmeans.js";

const customers = [
    { customerId: "C001", features: [0, 0, 0] },
    { customerId: "C002", features: [0, 1, 0] },
    { customerId: "C003", features: [10, 10, 10] },
    { customerId: "C004", features: [10, 11, 10] }
];

describe("runKmeans", () => {
    it("groups nearby customers into the same cluster", () => {
        const result = runKmeans(customers, { k: 2 });

        const labels = result.assignments.map((item) => item.cluster);

        expect(labels[0]).toBe(labels[1]);
        expect(labels[2]).toBe(labels[3]);
        expect(labels[0]).not.toBe(labels[2]);
        expect(result.centroids).toHaveLength(2);
    });

    it("produces reproducible results with the same seed", () => {
        const first = runKmeans(customers, { k: 2, seed: 42 });
        const second = runKmeans(customers, { k: 2, seed: 42 });

        expect(first).toEqual(second);
    });

    it("calculates inertia correctly", () => {
        const result = runKmeans(customers, { k: 2 });

        expect(result.inertia).toBeCloseTo(1, 10);
        expect(result.inertia).toBeGreaterThanOrEqual(0);
    });

    it("returns valid cluster assignments", () => {
        const result = runKmeans(customers, { k: 2 });

        expect(result.assignments).toHaveLength(customers.length);
        expect(result.converged).toBe(true);
        expect(result.iterations).toBeGreaterThan(0);
        expect(result.iterations).toBeLessThanOrEqual(100);

        for (const assignment of result.assignments) {
            expect(assignment.cluster).toBeGreaterThanOrEqual(0);
            expect(assignment.cluster).toBeLessThan(2);
        }
    });

    it("does not mutate customer data", () => {
        const original = structuredClone(customers);

        runKmeans(customers, { k: 2 });

        expect(customers).toEqual(original);
    });

    it("rejects invalid K values", () => {
        expect(() => runKmeans(customers, { k: 1 })).toThrow(
            "K must be between 2"
        );

        expect(() => runKmeans(customers, { k: 5 })).toThrow(
            "K must be between 2"
        );
    });

    it("rejects insufficient distinct points", () => {
        const identical = [
            { customerId: "C001", features: [1, 1, 1] },
            { customerId: "C002", features: [1, 1, 1] },
            { customerId: "C003", features: [2, 2, 2] }
        ];

        expect(() => runKmeans(identical, { k: 3 })).toThrow(
            "Not enough distinct points"
        );
    });

    it("rejects invalid numerical features", () => {
        const invalid = [
            ...customers,
            { customerId: "C005", features: [NaN, 1, 2] }
        ];

        expect(() => runKmeans(invalid, { k: 2 })).toThrow(
            "All customer features must be finite"
        );
    });

    it("rejects invalid algorithm settings", () => {
        expect(() => runKmeans(customers, { k: 2, maxIterations: 0 })).toThrow(
            "maxIterations must be a positive integer"
        );

        expect(() => runKmeans(customers, { k: 2, seed: -1 })).toThrow(
            "Seed must be an unsigned 32-bit integer"
        );

        expect(() => runKmeans(customers, { k: 2, tolerance: -1 })).toThrow(
            "Tolerance must be a non-negative number"
        );
    });

    it("creates non-empty clusters with repeated points", () => {
        const data = [
            { customerId: "C001", features: [0, 0, 0] },
            { customerId: "C002", features: [0, 0, 0] },
            { customerId: "C003", features: [5, 5, 5] },
            { customerId: "C004", features: [5, 5, 5] },
            { customerId: "C005", features: [10, 10, 10] },
            { customerId: "C006", features: [10, 10, 10] }
        ];

        const result = runKmeans(data, { k: 3 });

        const clusterSizes = Array(3).fill(0);

        for (const assignment of result.assignments) {
            clusterSizes[assignment.cluster]++;
        }

        expect(clusterSizes.every((size) => size > 0)).toBe(true);
        expect(result.inertia).toBeCloseTo(0, 10);
    });

    it("respects the maximum iteration limit", () => {
        const result = runKmeans(customers, {
            k: 2,
            maxIterations: 1,
            tolerance: 0
        });

        expect(result.iterations).toBe(1);
        expect(result.converged).toBe(false);
        expect(result.assignments).toHaveLength(4);
    });

    it("returns centroids matching assigned cluster means", () => {
        const result = runKmeans(customers, { k: 2 });

        for (let cluster = 0; cluster < result.k; cluster++) {
            const assigned = customers.filter(
                (customer) =>
                    result.assignments.find(
                        (item) => item.customerId === customer.customerId
                    ).cluster === cluster
            );

            expect(assigned.length).toBeGreaterThan(0);

            const expectedCentroid = [0, 1, 2].map(
                (feature) =>
                    assigned.reduce(
                        (sum, customer) => sum + customer.features[feature],
                        0
                    ) / assigned.length
            );

            result.centroids[cluster].forEach((value, feature) => {
                expect(value).toBeCloseTo(expectedCentroid[feature], 10);
            });
        }
    });
});
