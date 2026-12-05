import { describe, it, expect } from "vitest";
import { buildSegmentProfiles } from "../../src/segmentation/buildSegmentProfiles.js";

const customers = [
    {
        customerId: "C001",
        recency: 10,
        frequency: 2,
        monetary: 100,
        cluster: 0
    },
    {
        customerId: "C002",
        recency: 20,
        frequency: 4,
        monetary: 300,
        cluster: 0
    },
    {
        customerId: "C003",
        recency: 5,
        frequency: 6,
        monetary: 1000,
        cluster: 1
    },
    {
        customerId: "C004",
        recency: 7,
        frequency: 8,
        monetary: 2000,
        cluster: 1
    }
];

describe("buildSegmentProfiles", () => {
    it("calculates RFM averages for each cluster", () => {
        const profiles = buildSegmentProfiles(customers, 2);

        expect(profiles).toEqual([
            {
                cluster: 0,
                customerCount: 2,
                percentage: 50,
                averageRecency: 15,
                averageFrequency: 3,
                averageMonetary: 200,
                totalMonetary: 400
            },
            {
                cluster: 1,
                customerCount: 2,
                percentage: 50,
                averageRecency: 6,
                averageFrequency: 7,
                averageMonetary: 1500,
                totalMonetary: 3000
            }
        ]);
    });

    it("calculates percentages and totals", () => {
        const data = [
            ...customers,
            {
                customerId: "C005",
                recency: 30,
                frequency: 1,
                monetary: 50,
                cluster: 0
            }
        ];

        const profiles = buildSegmentProfiles(data, 2);

        expect(profiles[0].customerCount).toBe(3);
        expect(profiles[0].percentage).toBeCloseTo(60, 10);
        expect(profiles[0].totalMonetary).toBe(450);

        expect(profiles[1].percentage).toBeCloseTo(40, 10);

        expect(
            profiles.reduce((sum, item) => sum + item.percentage, 0)
        ).toBeCloseTo(100, 10);
    });

    it("returns profiles in cluster order", () => {
        const reversed = [...customers].reverse();
        const profiles = buildSegmentProfiles(reversed, 2);

        expect(profiles.map((profile) => profile.cluster)).toEqual([0, 1]);
    });

    it("does not mutate customer data", () => {
        const original = structuredClone(customers);

        buildSegmentProfiles(customers, 2);

        expect(customers).toEqual(original);
    });

    it("rejects invalid RFM values", () => {
        const invalid = [
            { ...customers[0], monetary: NaN },
            ...customers.slice(1)
        ];

        expect(() => buildSegmentProfiles(invalid, 2)).toThrow(
            "Invalid customer RFM values"
        );
    });

    it("rejects invalid cluster assignments", () => {
        const invalid = [
            { ...customers[0], cluster: 3 },
            ...customers.slice(1)
        ];

        expect(() => buildSegmentProfiles(invalid, 2)).toThrow(
            "Invalid customer cluster"
        );
    });

    it("rejects duplicate customers", () => {
        const duplicates = [
            customers[0],
            { ...customers[0], cluster: 1 },
            ...customers.slice(1)
        ];

        expect(() => buildSegmentProfiles(duplicates, 2)).toThrow(
            "Customer IDs must be unique"
        );
    });

    it("rejects empty clusters", () => {
        const oneCluster = customers.map((customer) => ({
            ...customer,
            cluster: 0
        }));

        expect(() => buildSegmentProfiles(oneCluster, 2)).toThrow(
            "Empty clusters cannot be profiled"
        );
    });
});
