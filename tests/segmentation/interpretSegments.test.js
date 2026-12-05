import { describe, it, expect } from "vitest";
import { interpretSegments } from "../../src/segmentation/interpretSegments.js";

const profiles = [
    {
        cluster: 0,
        customerCount: 80,
        averageRecency: 30,
        averageFrequency: 8,
        averageMonetary: 4000
    },
    {
        cluster: 1,
        customerCount: 20,
        averageRecency: 400,
        averageFrequency: 2,
        averageMonetary: 500
    }
];

describe("interpretSegments", () => {
    it("calculates customer-weighted RFM averages", () => {
        const result = interpretSegments(profiles);

        expect(result.averages.recency).toBeCloseTo(104, 10);
        expect(result.averages.frequency).toBeCloseTo(6.8, 10);
        expect(result.averages.monetary).toBeCloseTo(3300, 10);
    });

    it("identifies high-value active customers", () => {
        const result = interpretSegments(profiles);

        expect(result.interpretations[0].label).toBe(
            "High-value active customers"
        );

        expect(result.interpretations[0].relativeRfm).toEqual({
            recency: "low",
            frequency: "high",
            monetary: "high"
        });
    });

    it("identifies less active customers", () => {
        const result = interpretSegments(profiles);

        expect(result.interpretations[1].label).toBe("Less active customers");

        expect(result.interpretations[1].relativeRfm).toEqual({
            recency: "high",
            frequency: "low",
            monetary: "low"
        });
    });

    it("returns descriptions for every cluster", () => {
        const result = interpretSegments(profiles);

        expect(result.interpretations).toHaveLength(2);

        for (const item of result.interpretations) {
            expect(item.description).toContain(
                "compared with the overall customer average"
            );
        }
    });

    it("handles identical RFM profiles", () => {
        const identical = [
            {
                cluster: 0,
                customerCount: 10,
                averageRecency: 0,
                averageFrequency: 3,
                averageMonetary: 100
            },
            {
                cluster: 1,
                customerCount: 20,
                averageRecency: 0,
                averageFrequency: 3,
                averageMonetary: 100
            }
        ];

        const result = interpretSegments(identical);

        expect(result.interpretations[0].relativeRfm).toEqual({
            recency: "average",
            frequency: "average",
            monetary: "average"
        });
    });

    it("produces reproducible results without modifying profiles", () => {
        const original = structuredClone(profiles);

        const first = interpretSegments(profiles);
        const second = interpretSegments(profiles);

        expect(first).toEqual(second);
        expect(profiles).toEqual(original);
    });

    it("rejects invalid profile values", () => {
        const invalid = [{ ...profiles[0], averageMonetary: NaN }, profiles[1]];

        expect(() => interpretSegments(invalid)).toThrow(
            "Invalid segment profile values"
        );
    });

    it("rejects duplicate cluster IDs", () => {
        const invalid = [profiles[0], { ...profiles[1], cluster: 0 }];

        expect(() => interpretSegments(invalid)).toThrow(
            "Invalid or duplicate cluster ID"
        );
    });

    it("rejects insufficient profiles", () => {
        expect(() => interpretSegments([profiles[0]])).toThrow(
            "At least two segment profiles are required"
        );
    });
});
