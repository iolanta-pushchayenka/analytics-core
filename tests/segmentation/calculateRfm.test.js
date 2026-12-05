import { describe, it, expect } from "vitest";
import { calculateRfm } from "../../src/segmentation/calculateRfm.js";

const mapping = {
    customerId: "Customer ID",
    orderId: "Order ID"
};

// Create a normalized purchase record for tests.
function createRow({
    date = "2026-01-10",
    amount = "100",
    customerId = "C001",
    orderId = "O001",
    dateStatus = "valid",
    amountStatus = "valid"
} = {}) {
    return {
        date,
        amount,
        customerId,
        orderId,
        dateStatus,
        amountStatus,
        validForSales: true
    };
}

describe("calculateRfm", () => {
    it("calculates RFM features for each customer", () => {
        const rows = [
            createRow({
                date: "2026-01-01",
                amount: "100",
                orderId: "O001"
            }),
            createRow({
                date: "2026-01-05",
                amount: "200",
                orderId: "O002"
            }),
            createRow({
                date: "2026-01-10",
                amount: "300",
                customerId: "C002",
                orderId: "O003"
            })
        ];

        const result = calculateRfm(rows, mapping);

        expect(result.customers).toEqual([
            {
                customerId: "C001",
                recency: 5,
                frequency: 2,
                monetary: 300
            },
            {
                customerId: "C002",
                recency: 0,
                frequency: 1,
                monetary: 300
            }
        ]);

        expect(result.report.customerCount).toBe(2);
        expect(result.report.referenceDate).toBe("2026-01-10");
    });

    it("counts repeated order IDs only once", () => {
        const rows = [
            createRow({ amount: "100" }),
            createRow({ amount: "200" }),
            createRow({
                amount: "50",
                orderId: "O002"
            })
        ];

        const result = calculateRfm(rows, mapping);

        expect(result.customers[0].frequency).toBe(2);
        expect(result.customers[0].monetary).toBe(350);
    });

    it("excludes invalid and incomplete records", () => {
        const rows = [
            createRow(),
            createRow({ dateStatus: "invalid" }),
            createRow({ amountStatus: "invalid" }),
            createRow({ amount: "0" }),
            createRow({ amount: "-20", amountStatus: "negative" }),
            createRow({ customerId: null }),
            createRow({ orderId: null })
        ];

        const result = calculateRfm(rows, mapping);

        expect(result.report.totalRows).toBe(7);
        expect(result.report.eligibleRows).toBe(1);
        expect(result.report.excludedRows).toBe(6);

        expect(result.report.exclusions).toEqual({
            invalidDate: 1,
            invalidAmount: 2,
            nonPositiveAmount: 1,
            missingCustomerId: 1,
            missingOrderId: 1
        });

        expect(result.customers[0].monetary).toBe(100);
    });

    it("requires customer and order mappings", () => {
        const rows = [createRow()];

        expect(() => calculateRfm(rows, { customerId: "Customer ID" })).toThrow(
            "Customer ID and Order ID mappings are required"
        );
    });

    it("rejects datasets without eligible purchases", () => {
        const rows = [
            createRow({ customerId: null }),
            createRow({ amount: "0" })
        ];

        expect(() => calculateRfm(rows, mapping)).toThrow(
            "No eligible purchase records"
        );
    });

    it("uses only eligible purchases for reference date", () => {
        const rows = [
            createRow({
                date: "2026-01-10",
                customerId: "C001"
            }),
            createRow({
                date: "2026-02-01",
                customerId: null
            })
        ];

        const result = calculateRfm(rows, mapping);

        expect(result.report.referenceDate).toBe("2026-01-10");
        expect(result.customers[0].recency).toBe(0);
    });

    it("does not mutate prepared records", () => {
        const rows = [createRow()];
        const original = structuredClone(rows);

        calculateRfm(rows, mapping);

        expect(rows).toEqual(original);
    });
});
