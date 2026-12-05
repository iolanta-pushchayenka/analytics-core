import { describe, it, expect } from "vitest";
import { standardizeRfm } from "../../src/segmentation/standardizeRfm.js";

const customers = [
    {
        customerId: "C001",
        recency: 10,
        frequency: 2,
        monetary: 100
    },
    {
        customerId: "C002",
        recency: 20,
        frequency: 4,
        monetary: 200
    },
    {
        customerId: "C003",
        recency: 30,
        frequency: 6,
        monetary: 300
    }
];

describe("standardizeRfm", () => {
    it("calculates mean and standard deviation", () => {
        const result = standardizeRfm(customers);

        expect(result.statistics.recency.mean).toBe(20);
        expect(result.statistics.frequency.mean).toBe(4);
        expect(result.statistics.monetary.mean).toBe(200);

        expect(result.statistics.recency.std).toBeCloseTo(
            Math.sqrt(200 / 3),
            8
        );

        expect(result.statistics.frequency.std).toBeCloseTo(
            Math.sqrt(8 / 3),
            8
        );
    });

    it("standardizes features to mean 0 and variance 1", () => {
        const result = standardizeRfm(customers);

        for (let featureIndex = 0; featureIndex < 3; featureIndex++) {
            const values = result.standardizedCustomers.map(
                (customer) => customer.features[featureIndex]
            );

            const mean =
                values.reduce((sum, value) => sum + value, 0) / values.length;

            const variance =
                values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
                values.length;

            expect(mean).toBeCloseTo(0, 10);
            expect(variance).toBeCloseTo(1, 10);
        }
    });

    it("preserves customer order and feature order", () => {
        const result = standardizeRfm(customers);

        expect(result.featureNames).toEqual([
            "recency",
            "frequency",
            "monetary"
        ]);

        expect(
            result.standardizedCustomers.map((customer) => customer.customerId)
        ).toEqual(["C001", "C002", "C003"]);

        expect(result.standardizedCustomers[0].features).toEqual(
            expect.arrayContaining([expect.any(Number)])
        );

        expect(result.standardizedCustomers[0].features).toHaveLength(3);

        expect(result.standardizedCustomers[0].features[0]).toBeCloseTo(
            -Math.sqrt(1.5),
            8
        );
    });

    it("handles a constant feature without division by zero", () => {
        const data = [
            { customerId: "C001", recency: 10, frequency: 1, monetary: 100 },
            { customerId: "C002", recency: 20, frequency: 1, monetary: 200 }
        ];

        const result = standardizeRfm(data);

        expect(result.statistics.frequency.std).toBe(0);
        expect(
            result.standardizedCustomers.map((customer) => customer.features[1])
        ).toEqual([0, 0]);
    });

    it("does not mutate original customers", () => {
        const original = structuredClone(customers);

        standardizeRfm(customers);

        expect(customers).toEqual(original);
    });

    it("rejects empty input", () => {
        expect(() => standardizeRfm([])).toThrow(
            "RFM customers must be a non-empty array"
        );
    });

    it("rejects invalid numerical features", () => {
        const invalid = [
            {
                customerId: "C001",
                recency: 10,
                frequency: NaN,
                monetary: 100
            }
        ];

        expect(() => standardizeRfm(invalid)).toThrow(
            "Invalid RFM feature: frequency"
        );
    });

    it("rejects duplicate customer identifiers", () => {
        const duplicates = [customers[0], customers[0]];

        expect(() => standardizeRfm(duplicates)).toThrow(
            "Duplicate customer ID"
        );
    });
});
