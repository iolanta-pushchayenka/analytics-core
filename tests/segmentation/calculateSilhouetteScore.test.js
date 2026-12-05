import { describe, it, expect } from "vitest";
import { calculateSilhouetteScore } from "../../src/segmentation/calculateSilhouetteScore.js";

// Create standardized customer records.
function createCustomers(values) {
    return values.map((value, index) => ({
        customerId: `C${index + 1}`,
        features: [value, 0, 0]
    }));
}

// Create cluster assignments in customer order.
function createAssignments(labels) {
    return labels.map((cluster, index) => ({
        customerId: `C${index + 1}`,
        cluster
    }));
}

describe("calculateSilhouetteScore", () => {
    it("returns a high score for well-separated clusters", () => {
        const customers = createCustomers([0, 1, 10, 11]);
        const assignments = createAssignments([0, 0, 1, 1]);

        const result = calculateSilhouetteScore(customers, assignments);

        expect(result.score).toBeGreaterThan(0.8);
        expect(result.score).toBeLessThanOrEqual(1);
        expect(result.customerScores).toHaveLength(4);
    });

    it("returns zero for singleton clusters", () => {
        const customers = createCustomers([0, 10, 11]);
        const assignments = createAssignments([0, 1, 1]);

        const result = calculateSilhouetteScore(customers, assignments);

        expect(result.customerScores[0].score).toBe(0);
        expect(result.perCluster[0]).toEqual({
            cluster: 0,
            size: 1,
            score: 0
        });
    });

    it("returns zero when all clusters are singletons", () => {
        const customers = createCustomers([0, 10]);
        const assignments = createAssignments([0, 1]);

        const result = calculateSilhouetteScore(customers, assignments);

        expect(result.score).toBe(0);
    });

    it("detects poor cluster assignments", () => {
        const customers = createCustomers([0, 1, 10, 11]);
        const assignments = createAssignments([0, 1, 0, 1]);

        const result = calculateSilhouetteScore(customers, assignments);

        expect(result.score).toBeLessThan(0);
    });

    it("calculates cluster sizes and average scores", () => {
        const customers = createCustomers([0, 1, 10, 11, 12]);
        const assignments = createAssignments([0, 0, 1, 1, 1]);

        const result = calculateSilhouetteScore(customers, assignments);

        expect(result.perCluster).toHaveLength(2);
        expect(result.perCluster[0].size).toBe(2);
        expect(result.perCluster[1].size).toBe(3);

        const weightedAverage =
            result.perCluster.reduce(
                (sum, cluster) => sum + cluster.score * cluster.size,
                0
            ) / customers.length;

        expect(result.score).toBeCloseTo(weightedAverage, 10);
    });

    it("is deterministic and does not mutate input", () => {
        const customers = createCustomers([0, 1, 10, 11]);
        const assignments = createAssignments([0, 0, 1, 1]);

        const originalCustomers = structuredClone(customers);
        const originalAssignments = structuredClone(assignments);

        const first = calculateSilhouetteScore(customers, assignments);
        const second = calculateSilhouetteScore(customers, assignments);

        expect(first).toEqual(second);
        expect(customers).toEqual(originalCustomers);
        expect(assignments).toEqual(originalAssignments);
    });

    it("rejects mismatched customer and assignment lengths", () => {
        const customers = createCustomers([0, 1, 10]);
        const assignments = createAssignments([0, 1]);

        expect(() => calculateSilhouetteScore(customers, assignments)).toThrow(
            "Customers and assignments must have matching lengths"
        );
    });

    it("rejects invalid cluster assignments", () => {
        const customers = createCustomers([0, 1, 10]);
        const assignments = createAssignments([0, 0, 1]);

        assignments[1].customerId = "WRONG";

        expect(() => calculateSilhouetteScore(customers, assignments)).toThrow(
            "Invalid cluster assignment"
        );
    });

    it("rejects a single cluster", () => {
        const customers = createCustomers([0, 1, 2]);
        const assignments = createAssignments([0, 0, 0]);

        expect(() => calculateSilhouetteScore(customers, assignments)).toThrow(
            "At least two clusters are required"
        );
    });
});
