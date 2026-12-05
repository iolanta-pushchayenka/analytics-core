import { describe, it, expect } from "vitest";
import { validateDataset, calculateRfm } from "../../src/index.js";

const columns = ["Order Date", "Sales", "Customer ID", "Order ID"];

const mapping = {
    date: "Order Date",
    amount: "Sales",
    customerId: "Customer ID",
    orderId: "Order ID"
};

const formats = {
    date: "DMY_SLASH",
    amount: "dot",
    twoDigitYearCentury: 2000
};

// Create a raw CSV record before normalization.
function createRawRow(date, amount, customerId, orderId) {
    return {
        "Order Date": date,
        Sales: amount,
        "Customer ID": customerId,
        "Order ID": orderId
    };
}

describe("RFM preparation integration", () => {
    it("calculates RFM from raw CSV records", () => {
        const rows = [
            createRawRow("01/01/26", "100.50", "C001", "O001"),
            createRawRow("01/01/26", "200.00", "C001", "O001"),
            createRawRow("05/01/26", "300.00", "C001", "O002"),
            createRawRow("10/01/26", "150.00", "C002", "O003")
        ];

        const prepared = validateDataset(rows, columns, mapping, formats);

        const result = calculateRfm(prepared.preparedRows, mapping);

        expect(result.customers).toEqual([
            {
                customerId: "C001",
                recency: 5,
                frequency: 2,
                monetary: 600.5
            },
            {
                customerId: "C002",
                recency: 0,
                frequency: 1,
                monetary: 150
            }
        ]);

        expect(result.report.eligibleRows).toBe(4);
        expect(result.report.customerCount).toBe(2);
        expect(result.report.referenceDate).toBe("2026-01-10");
    });

    it("excludes rows rejected during preparation", () => {
        const rows = [
            createRawRow("01/01/26", "100", "C001", "O001"),
            createRawRow("invalid", "200", "C001", "O002"),
            createRawRow("05/01/26", "abc", "C001", "O003"),
            createRawRow("10/01/26", "50", "", "O004")
        ];

        const prepared = validateDataset(rows, columns, mapping, formats);

        const result = calculateRfm(prepared.preparedRows, mapping);

        expect(result.report.eligibleRows).toBe(1);
        expect(result.report.excludedRows).toBe(3);
        expect(result.customers[0].frequency).toBe(1);
        expect(result.customers[0].monetary).toBe(100);
    });

    it("does not modify prepared records", () => {
        const rows = [createRawRow("08/11/16", "261.96", "CG-12520", "O001")];

        const prepared = validateDataset(rows, columns, mapping, formats);

        const original = structuredClone(prepared.preparedRows);

        calculateRfm(prepared.preparedRows, mapping);

        expect(prepared.preparedRows).toEqual(original);
    });
});
